import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { AgentPlatformBackend, getAI, GoogleAIBackend, type AI } from "firebase/ai";
import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider
} from "firebase/app-check";
import { fetchAndActivate, getRemoteConfig, getString } from "firebase/remote-config";

const PLACEHOLDER_RE = /^(your-|000000|placeholder|$)/i;

function getFirebaseConfig() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? ""
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = getFirebaseConfig();
  return (
    Boolean(cfg.apiKey && cfg.projectId && cfg.appId) &&
    !PLACEHOLDER_RE.test(cfg.apiKey) &&
    !PLACEHOLDER_RE.test(cfg.projectId)
  );
}

let appCheckInitialized = false;
let aiInstance: AI | null = null;
let remoteConfigLoaded = false;
const remoteModelOverrides: Record<string, string> = {};

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  const cfg = getFirebaseConfig();
  const app = getApps().length > 0 ? getApp() : initializeApp(cfg);

  if (!appCheckInitialized && typeof window !== "undefined") {
    const isLocalhost =
      window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    const rawDebugToken = String(import.meta.env.VITE_APPCHECK_DEBUG_TOKEN ?? "").trim();
    const isLocalDebug = Boolean(rawDebugToken) && isLocalhost;

    if (isLocalDebug) {
      (
        window as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }
      ).FIREBASE_APPCHECK_DEBUG_TOKEN = rawDebugToken === "true" ? true : rawDebugToken;
    }

    const siteKey = String(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY ?? "").trim();
    const hasSiteKey = Boolean(siteKey) && !PLACEHOLDER_RE.test(siteKey);

    if (hasSiteKey || isLocalDebug) {
      try {
        const provider = hasSiteKey
          ? new ReCaptchaEnterpriseProvider(siteKey)
          : new CustomProvider({
              getToken: () => Promise.reject(new Error("App Check debug mode only"))
            });
        initializeAppCheck(app, {
          provider,
          isTokenAutoRefreshEnabled: true
        });
        appCheckInitialized = true;
      } catch (err) {
        console.warn("[NafCheck AppCheck] Skipping auto-init:", err);
      }
    }
  }

  return app;
}

export function getFirebaseAI(): AI | null {
  if (aiInstance) return aiInstance;
  const app = getFirebaseApp();
  if (!app) return null;
  const backend =
    import.meta.env.VITE_FIREBASE_AI_BACKEND === "agentplatform"
      ? new AgentPlatformBackend()
      : new GoogleAIBackend();
  aiInstance = getAI(app, { backend });
  return aiInstance;
}

export async function refreshRemoteModelConfig(): Promise<void> {
  if (remoteConfigLoaded) return;
  remoteConfigLoaded = true;
  const app = getFirebaseApp();
  if (!app || (typeof navigator !== "undefined" && !navigator.onLine)) return;

  try {
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = 3600_000;
    rc.defaultConfig = {
      nafcheck_scanner_cloud_model: "gemini-3.5-flash-lite",
      nafcheck_grounding_cloud_model: "gemini-3.8-flash"
    };
    await fetchAndActivate(rc);
    remoteModelOverrides.nafcheck_scanner_cloud_model = getString(
      rc,
      "nafcheck_scanner_cloud_model"
    );
    remoteModelOverrides.nafcheck_grounding_cloud_model = getString(
      rc,
      "nafcheck_grounding_cloud_model"
    );
  } catch {
    // Silent fallback to built-in free-tier defaults when offline or unprovisioned
  }
}

export function getConfiguredCloudModel(
  key: "nafcheck_scanner_cloud_model" | "nafcheck_grounding_cloud_model",
  fallback: string
): string {
  const val = remoteModelOverrides[key];
  return val && val.trim() ? val.trim() : fallback;
}
