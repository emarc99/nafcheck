import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  Schema,
  type Part
} from "firebase/ai";
import type { InferenceTelemetry, PackExtraction, RoutingMode } from "../types/verification";
import { getConfiguredCloudModel, getFirebaseAI } from "./firebase";

export const packExtractSchema = Schema.object({
  properties: {
    brandName: Schema.string(),
    genericIngredients: Schema.array({ items: Schema.string() }),
    dosageStrength: Schema.string(),
    nafdacRegNumber: Schema.string(),
    batchNumber: Schema.string(),
    manufacturingDate: Schema.string(),
    expiryDate: Schema.string(),
    manufacturerName: Schema.string(),
    packagingAnomalies: Schema.array({ items: Schema.string() })
  },
  optionalProperties: ["batchNumber", "manufacturingDate", "packagingAnomalies"]
});

const CHROME_JSON_CONSTRAINT = {
  type: "object",
  additionalProperties: false,
  properties: {
    brandName: { type: "string" },
    genericIngredients: { type: "array", items: { type: "string" } },
    dosageStrength: { type: "string" },
    nafdacRegNumber: { type: "string" },
    batchNumber: { type: "string" },
    manufacturingDate: { type: "string" },
    expiryDate: { type: "string" },
    manufacturerName: { type: "string" },
    packagingAnomalies: { type: "array", items: { type: "string" } }
  },
  required: [
    "brandName",
    "genericIngredients",
    "dosageStrength",
    "nafdacRegNumber",
    "expiryDate",
    "manufacturerName"
  ]
};

const EXTRACTION_PROMPT = [
  "Inspect this medicine packaging image carefully and return structured JSON.",
  "Read NAFDAC Reg No or US NDC character-by-character without guessing missing digits.",
  "Use empty string when a text field is not visible and empty array when ingredients or anomalies are absent."
].join(" ");

function sanitizeExtraction(raw: Partial<PackExtraction>): PackExtraction {
  return {
    brandName: String(raw.brandName ?? "").trim(),
    genericIngredients: Array.isArray(raw.genericIngredients)
      ? raw.genericIngredients.map((s) => String(s).trim()).filter(Boolean)
      : [],
    dosageStrength: String(raw.dosageStrength ?? "").trim(),
    nafdacRegNumber: String(raw.nafdacRegNumber ?? "").trim(),
    batchNumber: String(raw.batchNumber ?? "").trim(),
    manufacturingDate: String(raw.manufacturingDate ?? "").trim(),
    expiryDate: String(raw.expiryDate ?? "").trim(),
    manufacturerName: String(raw.manufacturerName ?? "").trim(),
    packagingAnomalies: Array.isArray(raw.packagingAnomalies)
      ? raw.packagingAnomalies.map((s) => String(s).trim()).filter(Boolean)
      : []
  };
}

function parseJsonResponse(rawText: string): PackExtraction {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as Partial<PackExtraction>;
  return sanitizeExtraction(parsed);
}

export async function scanPackWithHybridAI(params: {
  base64Data: string;
  mimeType: "image/jpeg" | "image/png";
  simulateOffline?: boolean;
  routingMode?: RoutingMode;
}): Promise<{ extraction: PackExtraction; telemetry: InferenceTelemetry }> {
  const { base64Data, mimeType, simulateOffline = false, routingMode } = params;
  const effectiveMode: RoutingMode = routingMode ?? (simulateOffline ? "blackout" : "auto");
  const ai = getFirebaseAI();
  const cloudModelName = getConfiguredCloudModel(
    "nafcheck_scanner_cloud_model",
    "gemini-3.5-flash-lite"
  );

  const t0 = performance.now();

  if (effectiveMode === "cloud" && !ai) {
    throw new Error(
      "Force Cloud Fallback requires Firebase .env.local configuration and internet access."
    );
  }

  if (ai) {
    const mode =
      effectiveMode === "blackout"
        ? InferenceMode.ONLY_ON_DEVICE
        : effectiveMode === "cloud"
          ? InferenceMode.ONLY_IN_CLOUD
          : InferenceMode.PREFER_ON_DEVICE;

    const model = getGenerativeModel(ai, {
      mode,
      inCloudParams: {
        model: cloudModelName,
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: packExtractSchema
        }
      },
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "image" }, { type: "text" }],
          expectedOutputs: [{ type: "text", languages: ["en"] }]
        },
        promptOptions: {
          responseConstraint: packExtractSchema
        }
      }
    });

    const parts: Array<string | Part> = [
      EXTRACTION_PROMPT,
      {
        type: "inlineData",
        inlineData: {
          data: base64Data,
          mimeType
        }
      }
    ];

    const result = await model.generateContent(parts);
    const latencyMs = Math.round(performance.now() - t0);
    const onDevice = result.response.inferenceSource === InferenceSource.ON_DEVICE;
    const extraction = parseJsonResponse(result.response.text());

    return {
      extraction,
      telemetry: {
        feature: "Pack Forensics Scanner",
        mode:
          effectiveMode === "blackout"
            ? "ONLY_ON_DEVICE (Blackout)"
            : effectiveMode === "cloud"
              ? "ONLY_IN_CLOUD (Simulated Non-Nano)"
              : "PREFER_ON_DEVICE",
        inferenceSource: onDevice ? "ON_DEVICE" : "IN_CLOUD",
        modelName: onDevice ? "chrome-gemini-nano" : cloudModelName,
        latencyMs,
        cloudBytesSent: onDevice ? 0 : Math.round((base64Data.length * 3) / 4),
        timestamp: new Date().toISOString()
      }
    };
  }

  // Pre-quota / no-.env.local direct Chrome Gemini Nano multimodal execution
  if (typeof window === "undefined" || !window.LanguageModel) {
    throw new Error(
      "Neither Chrome Gemini Nano nor Firebase AI Logic (.env.local) is active in this browser. Enable Chrome Nano or use Manual Extraction below."
    );
  }

  const avail = await window.LanguageModel.availability({
    expectedInputs: [{ type: "image" }, { type: "text" }]
  });
  if (avail === "unavailable") {
    throw new Error(
      "Chrome multimodal Gemini Nano is unavailable (enable chrome://flags/#prompt-api-multimodal-input) and Firebase .env.local is not configured."
    );
  }

  const res = await fetch(`data:${mimeType};base64,${base64Data}`);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  const session = await window.LanguageModel.create({
    expectedInputs: [{ type: "image" }, { type: "text" }],
    expectedOutputs: [{ type: "text", languages: ["en"] }]
  });

  try {
    const rawText = await session.prompt(
      [
        {
          role: "user",
          content: [
            { type: "text", value: EXTRACTION_PROMPT },
            { type: "image", value: bitmap }
          ]
        }
      ],
      { responseConstraint: CHROME_JSON_CONSTRAINT }
    );
    const latencyMs = Math.round(performance.now() - t0);
    const extraction = parseJsonResponse(rawText);

    return {
      extraction,
      telemetry: {
        feature: "Pack Forensics Scanner",
        mode: simulateOffline ? "ONLY_ON_DEVICE (Blackout)" : "PREFER_ON_DEVICE (Direct Chrome Nano)",
        inferenceSource: "ON_DEVICE",
        modelName: "chrome-gemini-nano",
        latencyMs,
        cloudBytesSent: 0,
        timestamp: new Date().toISOString()
      }
    };
  } finally {
    session.destroy();
    bitmap.close();
  }
}
