import { useState } from "react";
import { ExternalLink, RefreshCw, Search, X } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import type {
  InferenceTelemetry,
  RegistryRecord,
  RoutingMode
} from "../types/verification";

interface JudgeModeDrawerProps {
  open: boolean;
  nanoStatus: NanoAvailability;
  downloadProgress: number | null;
  warmingUp: boolean;
  routingMode: RoutingMode;
  firebaseReady: boolean;
  lastTelemetry: InferenceTelemetry | null;
  showTechnicalChecks: boolean;
  registryTotal: number;
  registryFetchedAt: string;
  registryCounts: {
    total: number;
    nafdacGreenbook: number;
    openfdaNdc: number;
  };
  registryPreview: RegistryRecord[];
  registryQuery: string;
  registryFilter: "ALL" | "NAFDAC_GREENBOOK" | "OPENFDA_NDC";
  onClose: () => void;
  onWarmUp: () => void;
  onRefreshNano: () => void;
  onChangeRoutingMode: (mode: RoutingMode) => void;
  onToggleTechnicalChecks: () => void;
  onChangeRegistryQuery: (q: string) => void;
  onChangeRegistryFilter: (filter: "ALL" | "NAFDAC_GREENBOOK" | "OPENFDA_NDC") => void;
}

export function JudgeModeDrawer({
  open,
  nanoStatus,
  downloadProgress,
  warmingUp,
  routingMode,
  firebaseReady,
  lastTelemetry,
  showTechnicalChecks,
  registryTotal,
  registryFetchedAt,
  registryCounts,
  registryPreview,
  registryQuery,
  registryFilter,
  onClose,
  onWarmUp,
  onRefreshNano,
  onChangeRoutingMode,
  onToggleTechnicalChecks,
  onChangeRegistryQuery,
  onChangeRegistryFilter
}: JudgeModeDrawerProps) {
  const [registryModalOpen, setRegistryModalOpen] = useState(false);

  if (!open) return null;

  const nanoDotColor =
    nanoStatus === "available"
      ? "var(--ok)"
      : nanoStatus === "downloadable" || nanoStatus === "downloading"
        ? "var(--warn)"
        : "var(--ink-muted)";

  return (
    <>
      <aside
        className="w-full shrink-0 border-t p-5 lg:w-80 lg:border-l lg:border-t-0"
        style={{ backgroundColor: "var(--drawer)", borderColor: "var(--line)" }}
        aria-label="Judge mode inspector"
      >
        <div
          className="flex items-start justify-between gap-2 border-b pb-3"
          style={{ borderColor: "var(--line)" }}
        >
          <div>
            <div className="t-body font-semibold" style={{ color: "var(--ink)" }}>
              Judge mode inspector
            </div>
            <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
              Controls hidden from everyday shoppers
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close judge mode inspector"
            className="cursor-pointer p-1"
            style={{ color: "var(--ink-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Hybrid AI Routing Mode */}
          <div className="space-y-2">
            <div className="t-sm font-semibold" style={{ color: "var(--ink-muted)" }}>
              Live AI routing
            </div>
            <div
              className="flex w-full overflow-hidden rounded-lg border t-sm"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
              role="group"
              aria-label="Hybrid AI routing mode"
            >
              {(
                [
                  ["auto", "Auto"],
                  ["blackout", "Offline 0 KB"],
                  ["cloud", "Cloud"]
                ] as const
              ).map(([mode, label], idx) => {
                const active = routingMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeRoutingMode(mode)}
                    className="nc-ui-shift flex-1 cursor-pointer px-2 py-2 text-center whitespace-nowrap"
                    style={{
                      borderLeft: idx > 0 ? "1px solid var(--line)" : undefined,
                      backgroundColor: active ? "var(--pop)" : "transparent",
                      color: active ? "var(--pop-contrast)" : "var(--ink-muted)",
                      fontWeight: active ? 600 : 400
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chrome Gemini Nano Status & Warm-up */}
          <div
            className="flex items-center justify-between gap-2 border-y py-3.5 t-sm"
            style={{ borderColor: "var(--line)" }}
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2 font-semibold" style={{ color: "var(--ink)" }}>
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: nanoDotColor }}
                />
                <span>Chrome Gemini Nano</span>
              </div>
              <div className="num-tabular" style={{ color: "var(--ink-muted)" }}>
                Status: {nanoStatus} ({firebaseReady ? "Firebase ready" : "Local only"})
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onRefreshNano}
                title="Re-check Chrome LanguageModel.availability()"
                className="nc-btn-outline nc-ui-shift cursor-pointer p-2"
                style={{ color: "var(--ink-muted)" }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              {nanoStatus !== "available" && (
                <button
                  type="button"
                  onClick={onWarmUp}
                  disabled={warmingUp || nanoStatus === "unavailable"}
                  className="nc-btn-outline nc-ui-shift cursor-pointer px-2.5 py-1.5 t-sm disabled:opacity-45"
                >
                  {warmingUp
                    ? `${downloadProgress !== null ? `${downloadProgress}%` : "Loading"}`
                    : "Warm up"}
                </button>
              )}
            </div>
          </div>

          {/* Last Action Telemetry */}
          <div className="space-y-2">
            <div className="t-sm font-semibold" style={{ color: "var(--ink-muted)" }}>
              Last action telemetry
            </div>
            {lastTelemetry ? (
              <div
                className="num-tabular divide-y border-y t-sm"
                style={{ borderColor: "var(--line)" }}
              >
                <div className="flex items-center justify-between gap-2 py-2">
                  <span style={{ color: "var(--ink-muted)" }}>Feature</span>
                  <strong className="truncate" style={{ color: "var(--ink)" }}>
                    {lastTelemetry.feature}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 py-2">
                  <span style={{ color: "var(--ink-muted)" }}>Source</span>
                  <strong style={{ color: "var(--pop)" }}>{lastTelemetry.inferenceSource}</strong>
                </div>
                <div className="flex items-center justify-between gap-2 py-2">
                  <span style={{ color: "var(--ink-muted)" }}>Payload</span>
                  <strong style={{ color: "var(--ink)" }}>
                    {lastTelemetry.cloudBytesSent === 0
                      ? "0 KB"
                      : `${(lastTelemetry.cloudBytesSent / 1024).toFixed(1)} KB`}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 py-2">
                  <span style={{ color: "var(--ink-muted)" }}>Latency</span>
                  <strong style={{ color: "var(--ink)" }}>{lastTelemetry.latencyMs} ms</strong>
                </div>
                <div className="flex items-center justify-between gap-2 py-2">
                  <span style={{ color: "var(--ink-muted)" }}>Model</span>
                  <strong className="truncate" style={{ color: "var(--ink)" }}>
                    {lastTelemetry.modelName}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="border-y py-3 t-sm" style={{ borderColor: "var(--line)", color: "var(--ink-muted)" }}>
                Run a scan, check, or recall query to inspect telemetry.
              </div>
            )}
          </div>

          {/* Internals & Links */}
          <div className="space-y-3 t-sm">
            <button
              type="button"
              onClick={onToggleTechnicalChecks}
              className="flex w-full cursor-pointer items-center justify-between border-b pb-2.5 text-left"
              style={{ borderColor: "var(--line)" }}
            >
              <span style={{ color: "var(--ink)" }}>Show deterministic checks and JSON</span>
              <strong style={{ color: "var(--pop)" }}>{showTechnicalChecks ? "On" : "Off"}</strong>
            </button>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setRegistryModalOpen(true)}
                className="cursor-pointer text-left font-semibold hover:underline"
                style={{ color: "var(--pop)" }}
              >
                Browse {registryTotal} official registry rows →
              </button>
              <a
                href="/nano-benchmark.html"
                className="inline-flex items-center gap-1 font-medium underline"
                style={{ color: "var(--ink-muted)" }}
              >
                Chrome Nano benchmark
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </aside>

      {/* Clean Hairline Official Registry Explorer Modal */}
      {registryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(11, 19, 21, 0.72)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Offline Official Registry Explorer"
        >
          <div
            className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-lg border p-6"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div
              className="flex flex-wrap items-start justify-between gap-3 border-b pb-4"
              style={{ borderColor: "var(--line)" }}
            >
              <div>
                <h2 className="t-h2 font-normal" style={{ color: "var(--ink)" }}>
                  Offline official registry ({registryCounts.total} rows)
                </h2>
                <p className="mt-1 t-sm" style={{ color: "var(--ink-muted)" }}>
                  Fetched via scripts/fetch-registry.mjs on {registryFetchedAt.slice(0, 10)}. Zero synthetic rows.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRegistryModalOpen(false)}
                className="cursor-pointer p-1"
                style={{ color: "var(--ink-muted)" }}
                aria-label="Close registry explorer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="nc-segment t-sm">
                {(
                  [
                    ["ALL", `All (${registryCounts.total})`],
                    ["NAFDAC_GREENBOOK", `NAFDAC (${registryCounts.nafdacGreenbook})`],
                    ["OPENFDA_NDC", `OpenFDA (${registryCounts.openfdaNdc})`]
                  ] as const
                ).map(([key, label]) => {
                  const active = registryFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChangeRegistryFilter(key)}
                      className="nc-ui-shift num-tabular cursor-pointer px-3.5 py-2"
                      style={{
                        backgroundColor: active ? "var(--wash)" : "transparent",
                        color: active ? "var(--ink)" : "var(--ink-muted)",
                        fontWeight: active ? 600 : 400
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                  style={{ color: "var(--ink-muted)" }}
                />
                <input
                  type="text"
                  value={registryQuery}
                  onChange={(e) => onChangeRegistryQuery(e.target.value)}
                  placeholder="Search NAFDAC, NDC, or brand..."
                  className="nc-input w-full py-2 pl-9 pr-3 t-sm"
                />
              </div>
            </div>

            <div className="mt-4 flex-1 overflow-auto border-y" style={{ borderColor: "var(--line)" }}>
              <table className="w-full text-left t-sm">
                <thead style={{ backgroundColor: "var(--wash)", color: "var(--ink-muted)" }}>
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Registration</th>
                    <th className="px-3 py-2.5 font-semibold">Product</th>
                    <th className="px-3 py-2.5 font-semibold">Active ingredients</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--line)" }}>
                  {registryPreview.map((r) => (
                    <tr key={r.id}>
                      <td
                        className="num-tabular px-3 py-2.5 font-semibold"
                        style={{ color: "var(--ink)" }}
                      >
                        {r.regNumber}
                      </td>
                      <td className="px-3 py-2.5 font-semibold" style={{ color: "var(--ink)" }}>
                        {r.brandName}
                      </td>
                      <td className="px-3 py-2.5" style={{ color: "var(--ink-muted)" }}>
                        {r.genericIngredients.join(", ")}
                      </td>
                      <td
                        className="px-3 py-2.5 font-semibold"
                        style={{ color: r.status === "Active" ? "var(--ok)" : "var(--warn)" }}
                      >
                        {r.status}
                      </td>
                      <td className="px-3 py-2.5">
                        <a
                          href={r.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold underline"
                          style={{ color: "var(--pop)" }}
                        >
                          {r.registry === "NAFDAC_GREENBOOK" ? "Greenbook" : "OpenFDA"}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
