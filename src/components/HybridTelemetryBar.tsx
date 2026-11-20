import { Activity, Cloud, CloudOff, Cpu, ExternalLink, RefreshCw, ShieldCheck, WifiOff } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import type { InferenceTelemetry } from "../types/verification";

interface HybridTelemetryBarProps {
  nanoStatus: NanoAvailability;
  downloadProgress: number | null;
  warmingUp: boolean;
  simulateOffline: boolean;
  firebaseReady: boolean;
  lastTelemetry: InferenceTelemetry | null;
  onWarmUp: () => void;
  onRefreshNano: () => void;
  onToggleOffline: () => void;
}

export function HybridTelemetryBar({
  nanoStatus,
  downloadProgress,
  warmingUp,
  simulateOffline,
  firebaseReady,
  lastTelemetry,
  onWarmUp,
  onRefreshNano,
  onToggleOffline
}: HybridTelemetryBarProps) {
  const statusStyles =
    nanoStatus === "available"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : nanoStatus === "downloadable" || nanoStatus === "downloading"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">NafCheck</span>
                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono-code text-[11px] font-semibold text-slate-700">
                  Pack-vs-Registry Forensics
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Hybrid Chrome Gemini Nano + Deterministic Greenbook/OpenFDA Guard
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles}`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Chrome Nano: <strong className="font-mono-code">{nanoStatus}</strong>
            </span>

            <button
              type="button"
              onClick={onRefreshNano}
              title="Re-check LanguageModel.availability()"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onWarmUp}
              disabled={warmingUp || nanoStatus === "unavailable"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {warmingUp
                ? `Preparing Nano${downloadProgress !== null ? ` (${downloadProgress}%)` : "…"}`
                : nanoStatus === "available"
                  ? "Re-verify On-Device Model"
                  : "Warm Up On-Device Model"}
            </button>

            <button
              type="button"
              onClick={onToggleOffline}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                simulateOffline
                  ? "border-red-300 bg-red-600 text-white hover:bg-red-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <WifiOff className="h-3.5 w-3.5" />
              {simulateOffline ? "Market Blackout: ON (Offline)" : "Simulate Market Blackout"}
            </button>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                firebaseReady
                  ? "border-blue-200 bg-blue-50 text-blue-800"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {firebaseReady ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              {firebaseReady ? "Firebase AI Ready" : "Local-Only (.env unconfigured)"}
            </span>

            <a
              href="/nano-benchmark.html"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              CPU Bench
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <Activity className="h-3.5 w-3.5 text-emerald-600" />
            <span className="font-medium text-slate-800">Live Telemetry:</span>
            {lastTelemetry ? (
              <span className="font-mono-code text-[11px] text-slate-700">
                [{lastTelemetry.feature}] · mode={lastTelemetry.mode} · inferenceSource=
                <strong className="text-slate-900">{lastTelemetry.inferenceSource}</strong> ·{" "}
                {lastTelemetry.cloudBytesSent === 0
                  ? "0 KB cloud data"
                  : `${(lastTelemetry.cloudBytesSent / 1024).toFixed(1)} KB sent`}{" "}
                · {lastTelemetry.latencyMs} ms ({lastTelemetry.modelName})
              </span>
            ) : (
              <span className="text-slate-500">
                Select a sample pack or crop a photo to inspect real latency and routing.
              </span>
            )}
          </div>

          {downloadProgress !== null && warmingUp && (
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>
              <span className="font-mono-code text-[11px] text-slate-600">{downloadProgress}%</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
