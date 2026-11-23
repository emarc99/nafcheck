import { Activity, Cloud, CloudOff, Cpu, ExternalLink, RefreshCw } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import type { InferenceTelemetry, RoutingMode, VerificationVerdict } from "../types/verification";

interface HybridTelemetryBarProps {
  pageTitle: string;
  activePackLabel?: string | null;
  activeVerdict?: VerificationVerdict | null;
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
  pageTitle,
  activePackLabel,
  activeVerdict,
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
      ? "border-[#00B85C]/40 bg-[#ECFDF5] text-[#065F46]"
      : nanoStatus === "downloadable" || nanoStatus === "downloading"
        ? "border-amber-300 bg-amber-50 text-amber-900"
        : "border-slate-200 bg-slate-100 text-slate-600";

  const telemetryBadgeStyle =
    lastTelemetry?.inferenceSource === "ON_DEVICE"
      ? "bg-[#00B85C] text-white"
      : lastTelemetry?.inferenceSource === "IN_CLOUD"
        ? "bg-[#0038FF] text-white"
        : "bg-[#09090B] text-[#00E676]";

  const verdictDotCls =
    activeVerdict === "REGISTRY_VERIFIED"
      ? "bg-[#00B85C]"
      : activeVerdict === "CLONED_NUMBER_SUSPECTED"
        ? "bg-[#E60023]"
        : "bg-amber-500";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      {/* Slim Primary Top Bar */}
      <div className="mx-auto flex min-h-14 max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-sm font-extrabold tracking-tight text-[#09090B]">{pageTitle}</h1>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-code text-xs font-bold ${nanoBadgeCls}`}
          >
            <Cpu className="h-3 w-3" />
            Nano: {nanoStatus}
          </span>

          <button
            type="button"
            onClick={onRefreshNano}
            title="Re-check Chrome LanguageModel.availability()"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-slate-500 transition hover:border-slate-300 hover:text-[#09090B]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              firebaseReady
                ? "border-blue-200 bg-blue-50/70 text-blue-900"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }`}
          >
            {firebaseReady ? (
              <Cloud className="h-3 w-3 text-[#0038FF]" />
            ) : (
              <CloudOff className="h-3 w-3" />
            )}
            {firebaseReady ? "Firebase" : "Local-Only"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 3-Way Hybrid Routing Simulator Switch */}
          <div
            className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-slate-50 p-0.5 text-xs font-bold"
            role="group"
            aria-label="Hybrid AI Routing Mode"
          >
            {(
              [
                ["auto", "Auto"],
                ["blackout", "Blackout 0 KB"],
                ["cloud", "Force Cloud"]
              ] as const
            ).map(([mode, label]) => {
              const active = routingMode === mode;
              const activeCls =
                mode === "blackout"
                  ? "bg-[#E60023] text-white shadow-xs"
                  : mode === "cloud"
                    ? "bg-[#0038FF] text-white shadow-xs"
                    : "bg-[#09090B] text-white shadow-xs";
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeRoutingMode(mode)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    active ? activeCls : "text-slate-700 hover:text-[#09090B]"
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
                ? `Warming${downloadProgress !== null ? ` (${downloadProgress}%)` : "…"}`
                : "Warm Up Nano"}
            </button>
          )}

          <a
            href="/nano-benchmark.html"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-code text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#09090B]"
          >
            Bench <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Quiet Context & Live Telemetry Secondary Strip */}
      <div className="border-t border-slate-100 bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            {activePackLabel ? (
              <span className="inline-flex items-center gap-1.5 truncate rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono-code text-xs font-semibold text-[#09090B]">
                <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${verdictDotCls}`} />
                <span className="truncate">Active Pack: {activePackLabel}</span>
                {activeVerdict && (
                  <span className="text-slate-500">· {activeVerdict}</span>
                )}
              </span>
            ) : (
              <span className="text-slate-500">
                No active pack yet — pick a test pack or upload photos on Scan Pack.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {lastTelemetry ? (
              <>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-bold ${telemetryBadgeStyle}`}
                >
                  <Activity className="h-3 w-3" />
                  {lastTelemetry.inferenceSource} ·{" "}
                  {lastTelemetry.cloudBytesSent === 0
                    ? "0 KB"
                    : `${(lastTelemetry.cloudBytesSent / 1024).toFixed(1)} KB`}
                </span>
                <span className="font-mono-code text-[11px] text-slate-600">
                  {lastTelemetry.latencyMs} ms · {lastTelemetry.modelName}
                </span>
              </>
            ) : (
              <span className="font-mono-code text-[11px] text-slate-400">
                Ready for local or cloud telemetry
              </span>
            )}

            {downloadProgress !== null && warmingUp && (
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-[#00B85C] transition-all"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
                <span className="font-mono-code text-[11px] font-bold text-[#09090B]">
                  {downloadProgress}%
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
