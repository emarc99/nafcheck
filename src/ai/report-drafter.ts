import { getGenerativeModel, InferenceMode, InferenceSource } from "firebase/ai";
import type {
  InferenceTelemetry,
  PackExtraction,
  ProvenVerificationReport
} from "../types/verification";
import { getConfiguredCloudModel, getFirebaseAI } from "./firebase";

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
}): Promise<{ draftBody: string; telemetry: InferenceTelemetry }> {
  const { extraction, report, marketLocation, simulateOffline = false } = params;
  const fallbackDraft = buildDeterministicReport(extraction, report, marketLocation);
  const t0 = performance.now();

  const prompt = [
    "Draft a concise, formal pharmacovigilance alert email addressed to NAFDAC Med Safety (sf.alerts@nafdac.gov.ng) based ONLY on the verified pack facts below.",
    "Do NOT fabricate patient details or batch numbers not listed below.",
    "",
    fallbackDraft
  ].join("\n");

  const ai = getFirebaseAI();
  const cloudModelName = getConfiguredCloudModel(
    "nafcheck_grounding_cloud_model",
    "gemini-3.8-flash"
  );

  if (ai && !simulateOffline) {
    try {
      const model = getGenerativeModel(ai, {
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
      const text = result.response.text().trim();
      if (!text || text.includes("On-device model is not available")) {
        throw new Error("On-device model stub unavailable");
      }
      const latencyMs = Math.round(performance.now() - t0);
      const onDevice = result.response.inferenceSource === InferenceSource.ON_DEVICE;

      return {
        draftBody: text,
        telemetry: {
          feature: "Med Safety Report Drafter",
          mode: "PREFER_IN_CLOUD",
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

  if (typeof window !== "undefined" && window.LanguageModel) {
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
          const text = (
            await session.prompt([{ role: "user", content: [{ type: "text", value: prompt }] }])
          ).trim();
          if (text && !text.includes("On-device model is not available")) {
            return {
              draftBody: text,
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
