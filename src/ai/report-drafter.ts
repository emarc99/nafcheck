import { getGenerativeModel, InferenceMode, InferenceSource } from "firebase/ai";
import type {
  InferenceTelemetry,
  PackExtraction,
  ProvenVerificationReport,
  RoutingMode
} from "../types/verification";
import { getConfiguredCloudModel, getFirebaseAI } from "./firebase";

function sanitizePlainText(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/`/g, "")
    .replace(/\u2014/g, ", ")
    .trim();
}

function buildDeterministicReport(
  extraction: PackExtraction,
  report: ProvenVerificationReport,
  marketLocation: string
): string {
  const failedChecks = report.checks
    .filter((c) => c.status === "FAIL" || c.status === "WARN")
    .map((c) => `- ${c.label}: ${c.detail}`)
    .join("\n");

  return [
    "Subject: Suspected Substandard / Falsified Medicine Pack Report (NafCheck Client)",
    "To: sf.alerts@nafdac.gov.ng",
    "",
    `Verdict Flagged: ${report.verdict} (${report.headline})`,
    `Product Brand Claimed: ${extraction.brandName || "Not printed"}`,
    `Active Ingredients Claimed: ${extraction.genericIngredients.join(", ") || "Not visible"}`,
    `Dosage Strength: ${extraction.dosageStrength || "Not visible"}`,
    `Printed Registration No (Normalized): ${report.normalizedReg.normalized || extraction.nafdacRegNumber || "Missing"}`,
    `Batch No: ${extraction.batchNumber || "Unreadable"} | MFG: ${extraction.manufacturingDate || "?"} | EXP: ${extraction.expiryDate || "?"}`,
    `Manufacturer Listed: ${extraction.manufacturerName || "Not visible"}`,
    `Point of Purchase / Market Area: ${marketLocation || "Not specified"}`,
    "",
    "Deterministic Code-Verified Findings:",
    failedChecks || `- ${report.summary}`,
    "",
    "Submitted anonymously from NafCheck without personal health history."
  ].join("\n");
}

export async function draftMedSafetyReport(params: {
  extraction: PackExtraction;
  report: ProvenVerificationReport;
  marketLocation: string;
  simulateOffline?: boolean;
  routingMode?: RoutingMode;
}): Promise<{ draftBody: string; telemetry: InferenceTelemetry }> {
  const { extraction, report, marketLocation, simulateOffline = false, routingMode } = params;
  const effectiveMode: RoutingMode = routingMode ?? (simulateOffline ? "blackout" : "auto");
  const fallbackDraft = buildDeterministicReport(extraction, report, marketLocation);
  const t0 = performance.now();

  const prompt = [
    "Draft a concise, formal pharmacovigilance alert email addressed to NAFDAC Med Safety (sf.alerts@nafdac.gov.ng) based ONLY on the verified pack facts below.",
    "Write clean plain text email prose only. Do NOT use Markdown formatting, bold asterisks (**), or backticks.",
    "Do NOT fabricate patient details or batch numbers not listed below.",
    "",
    fallbackDraft
  ].join("\n");

  const ai = getFirebaseAI();
  const cloudModelName = getConfiguredCloudModel(
    "nafcheck_grounding_cloud_model",
    "gemini-3.8-flash"
  );

  if (ai && effectiveMode !== "blackout") {
    try {
      const model =
        effectiveMode === "cloud"
          ? getGenerativeModel(ai, {
              mode: InferenceMode.ONLY_IN_CLOUD,
              inCloudParams: { model: cloudModelName }
            })
          : getGenerativeModel(ai, {
              mode: InferenceMode.PREFER_IN_CLOUD,
              inCloudParams: { model: cloudModelName },
              onDeviceParams: {
                createOptions: {
                  expectedInputs: [{ type: "text" }],
                  expectedOutputs: [{ type: "text", languages: ["en"] }]
                }
              }
            });

      const result = await model.generateContent(prompt);
      const rawText = result.response.text().trim();
      if (!rawText || rawText.includes("On-device model is not available")) {
        throw new Error("On-device model stub unavailable");
      }
      const text = sanitizePlainText(rawText);
      const latencyMs = Math.round(performance.now() - t0);
      const onDevice = result.response.inferenceSource === InferenceSource.ON_DEVICE;

      return {
        draftBody: text,
        telemetry: {
          feature: "Med Safety Report Drafter",
          mode: effectiveMode === "cloud" ? "ONLY_IN_CLOUD" : "PREFER_IN_CLOUD",
          inferenceSource: onDevice ? "ON_DEVICE" : "IN_CLOUD",
          modelName: onDevice ? "chrome-gemini-nano" : cloudModelName,
          latencyMs,
          cloudBytesSent: onDevice ? 0 : new TextEncoder().encode(prompt).length,
          timestamp: new Date().toISOString()
        }
      };
    } catch {
      // Fall through cleanly to direct Chrome Nano or deterministic template
    }
  }

  if (effectiveMode !== "cloud" && typeof window !== "undefined" && window.LanguageModel) {
    try {
      const avail = await window.LanguageModel.availability({
        expectedInputs: [{ type: "text" }]
      });
      if (avail === "available") {
        const session = await window.LanguageModel.create({
          expectedInputs: [{ type: "text" }],
          expectedOutputs: [{ type: "text", languages: ["en"] }]
        });
        try {
          const rawText = (
            await session.prompt([{ role: "user", content: [{ type: "text", value: prompt }] }])
          ).trim();
          if (rawText && !rawText.includes("On-device model is not available")) {
            return {
              draftBody: sanitizePlainText(rawText),
              telemetry: {
                feature: "Med Safety Report Drafter",
                mode: "PREFER_IN_CLOUD -> ON_DEVICE Fallback",
                inferenceSource: "ON_DEVICE",
                modelName: "chrome-gemini-nano",
                latencyMs: Math.round(performance.now() - t0),
                cloudBytesSent: 0,
                timestamp: new Date().toISOString()
              }
            };
          }
        } finally {
          session.destroy();
        }
      }
    } catch {
      // Deterministic template fallback
    }
  }

  return {
    draftBody: fallbackDraft,
    telemetry: {
      feature: "Med Safety Report Drafter",
      mode: "PREFER_IN_CLOUD -> Deterministic Template",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "deterministic-template",
      latencyMs: Math.round(performance.now() - t0),
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    }
  };
}
