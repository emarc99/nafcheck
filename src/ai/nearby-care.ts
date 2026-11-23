import { getGenerativeModel, InferenceMode } from "firebase/ai";
import fallbackDirectory from "../data/pharmacies-fallback.json";
import type { GroundingLink, PharmacySearchOutput } from "../types/verification";
import { getConfiguredCloudModel, getFirebaseAI } from "./firebase";

export function getFallbackDirectories() {
  return fallbackDirectory.directories;
}

export async function findNearbyVerifiedPharmacies(params: {
  latitude: number;
  longitude: number;
  queryContext?: string;
  simulateOffline?: boolean;
}): Promise<PharmacySearchOutput> {
  const { latitude, longitude, queryContext = "licensed pharmacy", simulateOffline = false } = params;
  const t0 = performance.now();
  const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
  const ai = getFirebaseAI();

  if (simulateOffline || !isOnline || !ai) {
    return {
      summary:
        "Showing verified offline pharmacy licensing directories & official regulatory portals. (Informational pharmacy lookup only — not emergency medical triage.)",
      provenance: "OFFLINE_LOCAL_INDEX",
      inferenceSource: "LOCAL_DETERMINISTIC",
      latencyMs: Math.round(performance.now() - t0),
      queryCoords: { latitude, longitude },
      mapChunks: [],
      fallbackDirectories: fallbackDirectory.directories,
      notice: simulateOffline
        ? "Offline blackout simulated — Google Maps Grounding deferred until online."
        : "Firebase .env.local unconfigured or browser offline — showing official PCN / NAFDAC / DailyMed directories."
    };
  }

  const cloudModel = getConfiguredCloudModel(
    "nafcheck_grounding_cloud_model",
    "gemini-3.8-flash"
  );

  try {
    const pharmacyMapsModel = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: cloudModel,
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: { latitude, longitude },
            languageCode: "en-US"
          }
        }
      }
    });

    const prompt = [
      `List up to 5 established, licensed community pharmacies or hospital outpatient pharmacies near latitude ${latitude.toFixed(4)}, longitude ${longitude.toFixed(4)} (${queryContext}) where a patient can verify or source regulated medication.`,
      "Informational pharmacy lookup only; do not offer emergency medical dispatch or triage instructions."
    ].join(" ");

    const result = await pharmacyMapsModel.generateContent(prompt);
    const grounding = result.response.candidates?.[0]?.groundingMetadata;
    const mapChunks: GroundingLink[] = (grounding?.groundingChunks ?? [])
      .map((chunk) => chunk.maps)
      .filter((m): m is { uri?: string; title?: string; placeId?: string } => Boolean(m))
      .map((m) => ({
        title: m.title ?? "Google Maps Place",
        uri: m.uri ?? "https://maps.google.com/",
        placeId: m.placeId
      }));

    return {
      summary: result.response.text().replace(/\*\*/g, "").trim(),
      provenance: "CLOUD_GROUNDED",
      inferenceSource: "IN_CLOUD",
      latencyMs: Math.round(performance.now() - t0),
      queryCoords: { latitude, longitude },
      mapChunks,
      fallbackDirectories: fallbackDirectory.directories,
      notice:
        "Google Maps Grounding place links & interactive map card (contextual Maps JS widget tokens were deprecated in Firebase SDK v13.0.0)."
    };
  } catch (err) {
    return {
      summary:
        "Google Maps Grounding is inactive on this tier or unavailable right now. Use the verified PCN / NAFDAC / FDA directories below to confirm a licensed premises.",
      provenance: "FREE_TIER_FALLBACK",
      inferenceSource: "LOCAL_DETERMINISTIC",
      latencyMs: Math.round(performance.now() - t0),
      queryCoords: { latitude, longitude },
      mapChunks: [],
      fallbackDirectories: fallbackDirectory.directories,
      notice: `Maps Grounding fallback active (${err instanceof Error ? err.message : "billing/quota required"}).`
    };
  }
}
