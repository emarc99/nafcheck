import { getGenerativeModel, InferenceMode } from "firebase/ai";
import { getConfiguredCloudModel, getFirebaseAI } from "./firebase";

export type NanoAvailability = "available" | "downloadable" | "downloading" | "unavailable";

export async function getChromeNanoAvailability(): Promise<NanoAvailability> {
  if (typeof window === "undefined" || !window.LanguageModel) {
    return "unavailable";
  }

  try {
    const res = await window.LanguageModel.availability({
      expectedInputs: [{ type: "image" }, { type: "text" }]
    });
    return res as NanoAvailability;
  } catch {
    try {
      const textAvail = await window.LanguageModel.availability();
      return textAvail as NanoAvailability;
    } catch {
      return "unavailable";
    }
  }
}

export async function warmUpOnDeviceModel(
  onProgress?: (pct: number) => void
): Promise<NanoAvailability> {
  if (typeof window === "undefined" || !window.LanguageModel) {
    throw new Error("Chrome LanguageModel API is unavailable in this browser.");
  }

  const ai = getFirebaseAI();
  if (ai) {
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: {
        model: getConfiguredCloudModel("nafcheck_scanner_cloud_model", "gemini-3.5-flash-lite")
      },
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "image" }, { type: "text" }],
          expectedOutputs: [{ type: "text", languages: ["en"] }]
        }
      }
    });
    await model.initializeDeviceModel((progressValue) => {
      onProgress?.(Math.round(progressValue * 100));
    });
    return getChromeNanoAvailability();
  }

  // Pre-quota direct Chrome Prompt API warm-up when Firebase .env.local isn't configured yet
  const session = await window.LanguageModel.create({
    expectedInputs: [{ type: "image" }, { type: "text" }],
    expectedOutputs: [{ type: "text", languages: ["en"] }],
    monitor(m) {
      m.addEventListener("downloadprogress", (e) => {
        onProgress?.(Math.round((e.loaded ?? 0) * 100));
      });
    }
  });
  session.destroy();
  onProgress?.(100);
  return getChromeNanoAvailability();
}
