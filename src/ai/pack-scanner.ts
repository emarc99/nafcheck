import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  Schema,
  type Part
} from "firebase/ai";
import type { InferenceTelemetry, PackExtraction, RoutingMode, ScanImageInput } from "../types/verification";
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

const SINGLE_SIDE_PROMPT = [
  "Inspect this medicine packaging image carefully and return structured JSON.",
  "Read NAFDAC Reg No or US NDC character-by-character without guessing missing digits.",
  'Return empty string "" for any field that is not literally legible in pixels. NEVER invent placeholder strings like 00/00/00 or guess dates/numbers not visible.',
  "Use empty array when ingredients or anomalies are absent."
].join(" ");

const MULTI_SIDE_PROMPT = [
  "Inspect ALL attached sides of this same physical medicine carton and merge all visible text into ONE JSON object",
  "(combine Brand, Active Ingredients, and NAFDAC Reg No / US NDC from one side with Batch No, MFG Date, EXP Date, and Manufacturer from the other side).",
  "Read digits character-by-character without guessing missing digits.",
  'Return empty string "" for any field that is not literally legible in pixels on any side. NEVER invent placeholder strings like 00/00/00 or guess dates/numbers not visible.',
  "Use empty array when ingredients or anomalies are absent."
].join(" ");

function stripPlaceholderDate(val: string): string {
  return /^0+[/-]0+([/-]0+)?$/.test(val) ? "" : val;
}

function stripPlaceholderReg(val: string): string {
  return /^0{5,}$/.test(val.replace(/[\s/-]/g, "")) ? "" : val;
}

function sanitizeExtraction(raw: Partial<PackExtraction>): PackExtraction {
  return {
    brandName: String(raw.brandName ?? "").trim(),
    genericIngredients: Array.isArray(raw.genericIngredients)
      ? raw.genericIngredients.map((s) => String(s).trim()).filter(Boolean)
      : [],
    dosageStrength: String(raw.dosageStrength ?? "").trim(),
    nafdacRegNumber: stripPlaceholderReg(String(raw.nafdacRegNumber ?? "").trim()),
    batchNumber: String(raw.batchNumber ?? "").trim(),
    manufacturingDate: stripPlaceholderDate(String(raw.manufacturingDate ?? "").trim()),
    expiryDate: stripPlaceholderDate(String(raw.expiryDate ?? "").trim()),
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
  images?: ScanImageInput[];
  base64Data?: string;
  mimeType?: "image/jpeg" | "image/png";
  simulateOffline?: boolean;
  routingMode?: RoutingMode;
}): Promise<{ extraction: PackExtraction; telemetry: InferenceTelemetry }> {
  const { images, base64Data, mimeType, simulateOffline = false, routingMode } = params;
  const imageList: ScanImageInput[] =
    images && images.length > 0
      ? images
      : base64Data
        ? [{ base64Data, mimeType: mimeType ?? "image/jpeg" }]
        : [];
  if (imageList.length === 0) {
    throw new Error("No pack image supplied for scanning.");
  }

  const promptText = imageList.length > 1 ? MULTI_SIDE_PROMPT : SINGLE_SIDE_PROMPT;
  const totalBytes = imageList.reduce(
    (sum, img) => sum + Math.round((img.base64Data.length * 3) / 4),
    0
  );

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

    const model =
      effectiveMode === "cloud"
        ? getGenerativeModel(ai, {
            mode,
            inCloudParams: {
              model: cloudModelName,
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema: packExtractSchema
              }
            }
          })
        : getGenerativeModel(ai, {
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
      promptText,
      ...imageList.map(
        (img) =>
          ({
            type: "inlineData",
            inlineData: {
              data: img.base64Data,
              mimeType: img.mimeType
            }
          }) as Part
      )
    ];

    const result = await model.generateContent(parts);
    const latencyMs = Math.round(performance.now() - t0);
    const onDevice = result.response.inferenceSource === InferenceSource.ON_DEVICE;
    const extraction = parseJsonResponse(result.response.text());

    return {
      extraction,
      telemetry: {
        feature: `Pack Forensics Scanner (${imageList.length} ${imageList.length > 1 ? "sides" : "side"})`,
        mode:
          effectiveMode === "blackout"
            ? "ONLY_ON_DEVICE (Blackout)"
            : effectiveMode === "cloud"
              ? "ONLY_IN_CLOUD (Simulated Non-Nano)"
              : "PREFER_ON_DEVICE",
        inferenceSource: onDevice ? "ON_DEVICE" : "IN_CLOUD",
        modelName: onDevice ? "chrome-gemini-nano" : cloudModelName,
        latencyMs,
        cloudBytesSent: onDevice ? 0 : totalBytes,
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

  const bitmaps = await Promise.all(
    imageList.map(async (img) => {
      const res = await fetch(`data:${img.mimeType};base64,${img.base64Data}`);
      const blob = await res.blob();
      return createImageBitmap(blob);
    })
  );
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
            { type: "text", value: promptText },
            ...bitmaps.map((bitmap) => ({ type: "image" as const, value: bitmap }))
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
        feature: `Pack Forensics Scanner (${imageList.length} ${imageList.length > 1 ? "sides" : "side"})`,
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
    bitmaps.forEach((b) => b.close());
  }
}
