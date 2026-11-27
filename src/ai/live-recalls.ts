import { getGenerativeModel, InferenceMode } from "firebase/ai";
import recallsJson from "../data/recalls-verified.json";
import type {
  GroundingLink,
  PackExtraction,
  RecallRecord,
  RecallSearchOutput
} from "../types/verification";
import { getConfiguredCloudModel, getFirebaseAI } from "./firebase";

function cleanRecallMarkdown(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*\*\s+/gm, "- ")
    .replace(/`/g, "")
    .replace(/\u2014/g, ", ")
    .trim();
}

export function searchLocalRecalls(queryTerms: string[]): RecallRecord[] {
  const cleanTerms = queryTerms
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 3);
  const recalls = recallsJson.recalls as RecallRecord[];

  if (cleanTerms.length === 0) return recalls.slice(0, 5);

  const hits = recalls.filter((rec) => {
    const haystack = `${rec.productDescription} ${rec.reasonForRecall} ${rec.recallingFirm} ${rec.recallNumber}`.toLowerCase();
    return cleanTerms.some((term) => haystack.includes(term));
  });

  return hits.length > 0 ? hits.slice(0, 6) : recalls.slice(0, 4);
}

export function getRecallReferencePortals() {
  return recallsJson.referencePortals;
}

export async function checkLiveRecalls(params: {
  extraction: PackExtraction;
  normalizedRegNumber: string;
  simulateOffline?: boolean;
}): Promise<RecallSearchOutput> {
  const { extraction, normalizedRegNumber, simulateOffline = false } = params;
  const searchTerms = [
    extraction.brandName,
    normalizedRegNumber,
    ...extraction.genericIngredients
  ].filter(Boolean);
  const localMatches = searchLocalRecalls(searchTerms);

  const t0 = performance.now();
  const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
  const ai = getFirebaseAI();

  if (simulateOffline || !isOnline || !ai) {
    return {
      summary: simulateOffline
        ? "Offline mode active: skipped cloud recall search (0 KB sent) and checked bundled recall snapshots on this device."
        : !isOnline
          ? "Device is currently offline: showing bundled local recall snapshots and official regulator portal links."
          : "Cloud recall search is unconfigured: showing bundled local recall snapshots and official regulator portal links.",
      provenance: "OFFLINE_LOCAL_INDEX",
      inferenceSource: "LOCAL_DETERMINISTIC",
      latencyMs: Math.round(performance.now() - t0),
      links: recallsJson.referencePortals.map((p) => ({ title: p.name, uri: p.url })),
      localMatches
    };
  }

  const cloudModel = getConfiguredCloudModel(
    "nafcheck_grounding_cloud_model",
    "gemini-3.8-flash"
  );

  const prompt = [
    `Search official NAFDAC (nafdac.gov.ng), WHO SF alerts, and FDA drug recall notices for any recalls or counterfeit alerts involving:`,
    `Brand: ${extraction.brandName || "Unknown"}`,
    `Registration / NDC: ${normalizedRegNumber || extraction.nafdacRegNumber || "Unknown"}`,
    `Ingredients: ${extraction.genericIngredients.join(", ") || "Unknown"}`,
    `Batch: ${extraction.batchNumber || "Unspecified"}`,
    `Manufacturer: ${extraction.manufacturerName || "Unknown"}`,
    `Summarize any verified public recall or safety notice concisely and state clearly if no specific recall notice is found.`
  ].join("\n");

  // Attempt ONLY_IN_CLOUD with Google Search Grounding (works when billed Sprint quota is active)
  try {
    const recallSearchModel = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: cloudModel,
        tools: [{ googleSearch: {} }]
      }
    });

    const result = await recallSearchModel.generateContent(prompt);
    const candidate = result.response.candidates?.[0];
    const grounding = candidate?.groundingMetadata;
    const links: GroundingLink[] = (grounding?.groundingChunks ?? [])
      .map((chunk) => chunk.web)
      .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
      .map((w) => ({
        title: w.title ?? w.uri,
        uri: w.uri
      }));

    return {
      summary: cleanRecallMarkdown(result.response.text()),
      provenance: "CLOUD_GROUNDED",
      inferenceSource: "IN_CLOUD",
      latencyMs: Math.round(performance.now() - t0),
      searchEntryPointHtml: grounding?.searchEntryPoint?.renderedContent,
      links: links.length > 0 ? links : recallsJson.referencePortals.map((p) => ({ title: p.name, uri: p.url })),
      localMatches,
      notice: "Grounded live via Gemini Search Grounding (ONLY_IN_CLOUD)."
    };
  } catch (err) {
    // Graceful post-Sprint free-tier fallback when Search tool requires billing
    try {
      const freeTierCloudModel = getGenerativeModel(ai, {
        mode: InferenceMode.ONLY_IN_CLOUD,
        inCloudParams: {
          model: cloudModel
        }
      });
      const fallbackPrompt = [
        prompt,
        "\nSearch Grounding billing quota is currently inactive. Based strictly on the local verified OpenFDA/NAFDAC ongoing recall snapshot below (do not invent unverified recalls), provide a brief risk guidance note:",
        JSON.stringify(localMatches.slice(0, 3))
      ].join("\n");

      const fallbackRes = await freeTierCloudModel.generateContent(fallbackPrompt);
      return {
        summary: cleanRecallMarkdown(fallbackRes.response.text()),
        provenance: "FREE_TIER_FALLBACK",
        inferenceSource: "IN_CLOUD",
        latencyMs: Math.round(performance.now() - t0),
        links: recallsJson.referencePortals.map((p) => ({ title: p.name, uri: p.url })),
        localMatches,
        notice: `Billed Google Search Grounding inactive (${err instanceof Error ? err.message : "quota/free-tier"}); switched seamlessly to free-tier ${cloudModel} + local recall snapshot.`
      };
    } catch {
      return {
        summary: `Cloud recall check unavailable (${err instanceof Error ? err.message : "offline"}). Showing bundled ongoing OpenFDA recalls and official NAFDAC/WHO links.`,
        provenance: "OFFLINE_LOCAL_INDEX",
        inferenceSource: "LOCAL_DETERMINISTIC",
        latencyMs: Math.round(performance.now() - t0),
        links: recallsJson.referencePortals.map((p) => ({ title: p.name, uri: p.url })),
        localMatches
      };
    }
  }
}
