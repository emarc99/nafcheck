import { Activity, Cloud, CloudOff, Cpu, ExternalLink, RefreshCw } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import type { InferenceTelemetry, RoutingMode } from "../types/verification";

interface HybridTelemetryBarProps {
  nanoStatus: NanoAvailability;
  downloadProgress: number | null;
  warmingUp: boolean;
  routingMode: RoutingMode;
  firebaseReady: boolean;
  lastTelemetry: InferenceTelemetry | null;
  onWarmUp: () => void;
  onRefreshNano: () => void;
  onChangeRoutingMode: (mode: RoutingMode) => void;
}

export function HybridTelemetryBar({
  nanoStatus,
  downloadProgress,
  warmingUp,
  routingMode,
  firebaseReady,
  lastTelemetry,
  onWarmUp,
  onRefreshNano,
  onChangeRoutingMode
}: HybridTelemetryBarProps) {
  const nanoBadgeCls =
    nanoStatus === "available"
      ? "border-[#00B85C] bg-[#ECFDF5] text-[#065F46]"
      : nanoStatus === "downloadable" || nanoStatus === "downloading"
        ? "border-amber-400 bg-amber-50 text-amber-900"
        : "border-slate-300 bg-slate-100 text-slate-700";

  const telemetryBadgeStyle =
    lastTelemetry?.inferenceSource === "ON_DEVICE"
      ? "bg-[#00B85C] text-white"
      : lastTelemetry?.inferenceSource === "IN_CLOUD"
        ? "bg-[#0038FF] text-white"
        : "bg-[#09090B] text-[#00E676]";

  return (
    <header className="sticky top-0 z-30 border-b-[1.5px] border-[#09090B] bg-white">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-2.5 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold tracking-tight text-[#09090B]">
                NafCheck · Pack-vs-Registry Forensics
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono-code text-xs font-bold ${nanoBadgeCls}`}
              >
                <Cpu className="h-3.5 w-3.5" />
                Nano: {nanoStatus}
              </span>
              <button
                type="button"
                onClick={onRefreshNano}
                title="Re-check Chrome LanguageModel.availability()"
                className="inline-flex items-center justify-center rounded border border-[#CBD5E1] bg-white p-1 text-slate-600 hover:border-[#09090B] hover:text-[#09090B]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  firebaseReady
                    ? "border-blue-200 bg-blue-50 text-blue-900"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {firebaseReady ? <Cloud className="h-3.5 w-3.5 text-[#0038FF]" /> : <CloudOff className="h-3.5 w-3.5" />}
                {firebaseReady ? "Firebase Ready" : "Local-Only"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3-Way Hybrid Routing Simulator Switch */}
            <div
              className="inline-flex overflow-hidden rounded-lg border-[1.5px] border-[#09090B] bg-white text-xs font-bold"
              role="group"
              aria-label="Hybrid AI Routing Mode"
            >
              {(
                [
                  ["auto", "Auto (ON_DEVICE)"],
                  ["blackout", "Blackout 0 KB"],
                  ["cloud", "Force Cloud"]
                ] as const
              ).map(([mode, label]) => {
                const active = routingMode === mode;
                const activeCls =
                  mode === "blackout"
                    ? "bg-[#E60023] text-white"
                    : mode === "cloud"
                      ? "bg-[#0038FF] text-white"
                      : "bg-[#09090B] text-white";
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeRoutingMode(mode)}
                    className={`px-2.5 py-1.5 transition ${
                      active ? activeCls : "bg-white text-[#09090B] hover:bg-slate-100"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {nanoStatus !== "available" && (
              <button
                type="button"
                onClick={onWarmUp}
                disabled={warmingUp || nanoStatus === "unavailable"}
                className="rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0038FF] disabled:opacity-45"
              >
                {warmingUp
                  ? `Warming Nano${downloadProgress !== null ? ` (${downloadProgress}%)` : "…"}`
                  : "Warm Up Nano"}
              </button>
            )}

            <a
              href="/nano-benchmark.html"
              className="inline-flex items-center gap-1 rounded-lg border border-[#09090B] bg-white px-2.5 py-1.5 font-mono-code text-xs font-bold text-[#09090B] hover:bg-slate-100"
            >
              Bench <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Telemetry Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-[#09090B]">
              <Activity className="h-3.5 w-3.5 text-[#00B85C]" />
              Telemetry:
            </span>
            {lastTelemetry ? (
              <>
                <span className={`rounded-full px-2.5 py-0.5 font-mono-code text-xs font-bold ${telemetryBadgeStyle}`}>
                  {lastTelemetry.inferenceSource} ·{" "}
                  {lastTelemetry.cloudBytesSent === 0
                    ? "0 KB CLOUD DATA"
                    : `${(lastTelemetry.cloudBytesSent / 1024).toFixed(1)} KB SENT`}
                </span>
                <span className="font-mono-code text-xs text-slate-700">
                  [{lastTelemetry.feature}] · {lastTelemetry.mode} · {lastTelemetry.latencyMs} ms ({lastTelemetry.modelName})
                </span>
              </>
            ) : (
              <span className="text-slate-500">
                Select a sample pack or crop a photo to verify live latency and routing.
              </span>
            )}
          </div>

          {downloadProgress !== null && warmingUp && (
            <div className="flex items-center gap-2">
              <div className="h-2 w-36 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-[#00B85C] transition-all"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>
              <span className="font-mono-code text-xs font-bold text-[#09090B]">{downloadProgress}%</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
