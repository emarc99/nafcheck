/// <reference types="vite/client" />

interface ChromeLanguageModelDownloadMonitor {
  addEventListener: (
    eventType: "downloadprogress",
    listener: (e: { loaded: number }) => void
  ) => void;
}

interface ChromeLanguageModelSession {
  prompt: (
    input: Array<{
      role: "system" | "user" | "assistant";
      content: Array<{ type: "text" | "image"; value: string | ImageBitmapSource }>;
    }>,
    options?: { responseConstraint?: object }
  ) => Promise<string>;
  destroy: () => void;
}

interface ChromeLanguageModelAPI {
  availability: (options?: {
    expectedInputs?: Array<{ type: "text" | "image" | "audio"; languages?: string[] }>;
  }) => Promise<"available" | "downloadable" | "downloading" | "unavailable">;
  create: (options?: {
    expectedInputs?: Array<{ type: "text" | "image" | "audio"; languages?: string[] }>;
    expectedOutputs?: Array<{ type: "text"; languages?: string[] }>;
    monitor?: (monitor: ChromeLanguageModelDownloadMonitor) => void;
  }) => Promise<ChromeLanguageModelSession>;
}

interface Window {
  LanguageModel?: ChromeLanguageModelAPI;
}
