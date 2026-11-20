import { getGenerativeModel, InferenceMode } from "firebase/ai";
import type {
  CabinetItem,
  InferenceTelemetry,
  InteractionMatch
} from "../types/verification";
import { checkPrivateInteractions } from "../guard/interactions";
import { getFirebaseAI } from "./firebase";

export interface PrivacyGuardOutput {
  matches: InteractionMatch[];
  canonicalEnglishSummary: string;
  telemetry: InferenceTelemetry;
}

function buildDeterministicSummary(
  matches: InteractionMatch[],
  cabinetCount: number
): string {
  if (cabinetCount === 0) {
    return "Your local IndexedDB health cabinet is empty. Add your personal medications or allergies on-device to run a zero-leak interaction screen.";
  }
  if (matches.length === 0) {
    return `Checked against ${cabinetCount} local IndexedDB cabinet item(s): zero known interaction conflicts detected in our verified rule matrix. Still verify with a pharmacist for unlisted conditions.`;
  }
  const top = matches[0];
  return `${matches.length} interaction alert(s) found on-device. Highest severity (${top.severity.toUpperCase()}): ${top.title} — ${top.englishWarning}`;
}

export async function runPrivateInteractionGuard(params: {
  extractedIngredients: string[];
  cabinetItems: CabinetItem[];
}): Promise<PrivacyGuardOutput> {
  const { extractedIngredients, cabinetItems } = params;
  const matches = checkPrivateInteractions(extractedIngredients, cabinetItems);
  const t0 = performance.now();

  if (matches.length === 0 || cabinetItems.length === 0) {
    return {
      matches,
      canonicalEnglishSummary: buildDeterministicSummary(matches, cabinetItems.length),
      telemetry: {
        feature: "Private Interaction Guard",
        mode: "ONLY_ON_DEVICE",
        inferenceSource: "LOCAL_DETERMINISTIC",
        modelName: "deterministic-interaction-matrix",
        latencyMs: Math.round(performance.now() - t0),
        cloudBytesSent: 0,
        timestamp: new Date().toISOString(),
        note: "Health cabinet stays 100% local in IndexedDB."
      }
    };
  }

  const prompt = [
    "Summarize the following VERIFIED drug interaction alerts in 2 concise plain-English sentences for a patient.",
    "Do not invent extra drug risks or translate out of English:",
    JSON.stringify(
      matches.map((m) => ({
        severity: m.severity,
        title: m.title,
        packIngredient: m.matchedPackIngredient,
        cabinetItem: m.matchedCabinetItem,
        citation: m.citation
      }))
    )
  ].join("\n");

  const ai = getFirebaseAI();
  if (ai) {
    try {
      const privateModel = getGenerativeModel(ai, {
        mode: InferenceMode.ONLY_ON_DEVICE,
        onDeviceParams: {
          createOptions: {
            expectedInputs: [{ type: "text" }],
            expectedOutputs: [{ type: "text", languages: ["en"] }]
          }
        }
      });
      const result = await privateModel.generateContent(prompt);
      const text = result.response.text().trim();
      if (!text || text.includes("On-device model is not available")) {
        throw new Error("On-device model stub unavailable");
      }
      const latencyMs = Math.round(performance.now() - t0);
      return {
        matches,
        canonicalEnglishSummary: text,
        telemetry: {
          feature: "Private Interaction Guard",
          mode: "ONLY_ON_DEVICE",
          inferenceSource: "ON_DEVICE",
          modelName: "chrome-gemini-nano",
          latencyMs,
          cloudBytesSent: 0,
          timestamp: new Date().toISOString(),
          note: "Health cabinet strictly enforced via InferenceMode.ONLY_ON_DEVICE."
        }
      };
    } catch {
      // Never escalate private health records to cloud — fall back cleanly to deterministic text
    }
  } else if (typeof window !== "undefined" && window.LanguageModel) {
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
              matches,
              canonicalEnglishSummary: text,
              telemetry: {
                feature: "Private Interaction Guard",
                mode: "ONLY_ON_DEVICE (Direct Chrome Nano)",
                inferenceSource: "ON_DEVICE",
                modelName: "chrome-gemini-nano",
                latencyMs: Math.round(performance.now() - t0),
                cloudBytesSent: 0,
                timestamp: new Date().toISOString(),
                note: "Zero bytes left the browser."
              }
            };
          }
        } finally {
          session.destroy();
        }
      }
    } catch {
      // Deterministic summary fallback
    }
  }

  return {
    matches,
    canonicalEnglishSummary: buildDeterministicSummary(matches, cabinetItems.length),
    telemetry: {
      feature: "Private Interaction Guard",
      mode: "ONLY_ON_DEVICE",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "deterministic-interaction-matrix",
      latencyMs: Math.round(performance.now() - t0),
      cloudBytesSent: 0,
      timestamp: new Date().toISOString(),
      note: "Chrome Nano offline/unavailable — served verified local English warning without touching cloud."
    }
  };
}
