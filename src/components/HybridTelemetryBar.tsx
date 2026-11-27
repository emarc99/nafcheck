import { RefreshCw } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import { formatVerdictLabel } from "../guard/verdict-labels";
import type { InferenceTelemetry, RoutingMode, VerificationVerdict } from "../types/verification";

interface HybridTelemetryBarProps {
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
  const verdictDotColor =
    activeVerdict === "REGISTRY_VERIFIED"
      ? "var(--ok)"
      : activeVerdict === "CLONED_NUMBER_SUSPECTED" || activeVerdict === "FORMAT_INVALID"
        ? "var(--danger)"
        : "var(--warn)";

  const nanoDotColor =
    nanoStatus === "available"
      ? "var(--ok)"
      : nanoStatus === "downloadable" || nanoStatus === "downloading"
        ? "var(--warn)"
        : "var(--ink-muted)";

  return (
    <div
      style={{
        background: "var(--surface)",
        borderBottom: "1px solid var(--line)"
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2 text-xs sm:px-6">
        {/* Left: Quiet Active Pack & On-Device Status */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {activePackLabel ? (
            <span
              className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-2.5 py-0.5 font-mono-code text-xs"
              style={{
                background: "var(--surface-alt)",
                border: "1px solid var(--line)",
                color: "var(--ink)"
              }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: verdictDotColor }}
              />
              <span className="truncate font-semibold">Active Pack: {activePackLabel}</span>
              {activeVerdict && (
                <span style={{ color: "var(--ink-muted)" }}>
                  · {formatVerdictLabel(activeVerdict)}
                </span>
              )}
            </span>
          ) : (
            <span style={{ color: "var(--ink-muted)" }}>
              No active pack yet — pick a sample or upload photos below.
            </span>
          )}

          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono-code text-[11px]"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              color: "var(--ink-muted)"
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: nanoDotColor }} />
            Nano: {nanoStatus}
          </span>

          <button
            type="button"
            onClick={onRefreshNano}
            title="Re-check Chrome LanguageModel.availability()"
            className="inline-flex cursor-pointer items-center justify-center rounded-full p-1 transition-colors"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              color: "var(--ink-muted)"
            }}
          >
            <RefreshCw className="h-3 w-3" />
          </button>

          {nanoStatus !== "available" && (
            <button
              type="button"
              onClick={onWarmUp}
              disabled={warmingUp || nanoStatus === "unavailable"}
              className="nc-btn-primary cursor-pointer px-2.5 py-0.5 text-[11px] disabled:opacity-45"
            >
              {warmingUp
                ? `Warming${downloadProgress !== null ? ` (${downloadProgress}%)` : "…"}`
                : "Warm Up Nano"}
            </button>
          )}
        </div>

        {/* Right: Segmented Routing Switch + Quiet Telemetry Readout */}
        <div className="flex flex-wrap items-center gap-2.5">
          {lastTelemetry && (
            <span
              className="hidden font-mono-code text-[11px] md:inline"
              style={{ color: "var(--ink-muted)" }}
            >
              {lastTelemetry.inferenceSource} ·{" "}
              {lastTelemetry.cloudBytesSent === 0
                ? "0 KB"
                : `${(lastTelemetry.cloudBytesSent / 1024).toFixed(1)} KB`}{" "}
              · {lastTelemetry.latencyMs} ms
            </span>
          )}

          <span
            className="hidden font-mono-code text-[11px] sm:inline"
            style={{ color: "var(--ink-muted)" }}
          >
            {firebaseReady ? "Firebase Ready" : "Local Only"}
          </span>

          <div
            className="inline-flex rounded-full p-0.5 text-xs"
            style={{ background: "var(--surface-alt)", border: "1px solid var(--line)" }}
            role="group"
            aria-label="Hybrid AI Routing Mode"
          >
            {(
              [
                ["auto", "Auto"],
                ["blackout", "Offline 0 KB"],
                ["cloud", "Force Cloud"]
              ] as const
            ).map(([mode, label]) => {
              const active = routingMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeRoutingMode(mode)}
                  className="cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] transition-colors"
                  style={{
                    background: active ? "var(--surface)" : "transparent",
                    color: active
                      ? mode === "blackout"
                        ? "var(--danger)"
                        : mode === "cloud"
                          ? "var(--pop)"
                          : "var(--ink)"
                      : "var(--ink-muted)",
                    fontWeight: active ? 600 : 500,
                    border: active ? "1px solid var(--line)" : "1px solid transparent"
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
