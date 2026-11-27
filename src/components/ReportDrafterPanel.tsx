import { useState } from "react";
import { Check, CloudUpload, Copy, Mail, Send } from "lucide-react";
import type { InferenceTelemetry, QueuedAlertReport } from "../types/verification";

interface ReportDrafterPanelProps {
  draftBody: string;
  telemetry: InferenceTelemetry | null;
  drafting: boolean;
  canDraft: boolean;
  marketLocation: string;
  queuedReports: QueuedAlertReport[];
  showTechnicalChecks?: boolean;
  hasFlaggedPacks?: boolean;
  onLocationChange: (loc: string) => void;
  onDraftReport: () => void;
  onQueueAlert: () => void;
  onFlushQueue: () => void;
  onOpenScanner?: () => void;
  onOpenPharmacyFallback?: () => void;
}

export function ReportDrafterPanel({
  draftBody,
  telemetry,
  drafting,
  canDraft,
  marketLocation,
  queuedReports,
  showTechnicalChecks = false,
  hasFlaggedPacks = false,
  onLocationChange,
  onDraftReport,
  onQueueAlert,
  onFlushQueue,
  onOpenScanner,
  onOpenPharmacyFallback
}: ReportDrafterPanelProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!draftBody) return;
    await navigator.clipboard.writeText(draftBody);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  const unsyncedCount = queuedReports.filter((r) => !r.synced).length;

  return (
    <section
      className="space-y-5 lg:col-span-5 lg:border-l lg:pl-8"
      style={{ borderColor: "var(--line)" }}
    >
      <div className="space-y-1">
        <h2 className="t-h2 font-normal" style={{ color: "var(--ink)" }}>
          Report flagged packs
        </h2>
        <p className="t-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
          Anonymous alert for NAFDAC (sf.alerts@nafdac.gov.ng). Sends only box numbers and shop area,
          never personal medications.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="market-area-input" className="block t-sm font-medium" style={{ color: "var(--ink)" }}>
          Pharmacy or market area (optional)
        </label>
        <input
          id="market-area-input"
          type="text"
          value={marketLocation}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="e.g. Idumota Market or Ikeja, Lagos"
          className="nc-input w-full px-3.5 py-2 t-body"
        />
      </div>

      {!canDraft ? (
        <div className="space-y-2 t-sm" style={{ color: "var(--ink-muted)" }}>
          <p>Check at least one pack first to prepare an anonymous NAFDAC report.</p>
          {onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="cursor-pointer font-semibold underline"
              style={{ color: "var(--pop)" }}
            >
              Go to Check pack →
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {!draftBody ? (
            <button
              type="button"
              onClick={onDraftReport}
              disabled={drafting}
              className="nc-btn-outline nc-ui-shift w-full cursor-pointer py-2.5 t-body font-semibold disabled:opacity-50"
            >
              {drafting ? "Preparing plain-text alert..." : "Prepare plain-text alert"}
            </button>
          ) : (
            <>
              <div className="space-y-1.5 rounded-lg p-3.5" style={{ backgroundColor: "var(--wash)" }}>
                <div className="flex items-center justify-between gap-2 t-sm">
                  <span className="font-semibold" style={{ color: "var(--ink-muted)" }}>
                    Alert preview
                  </span>
                  {showTechnicalChecks && telemetry && (
                    <span className="num-tabular" style={{ color: "var(--ink-muted)" }}>
                      {telemetry.inferenceSource} ({telemetry.latencyMs} ms)
                    </span>
                  )}
                </div>
                <pre
                  className="max-h-56 overflow-auto whitespace-pre-wrap t-sm leading-relaxed m-0"
                  style={{ color: "var(--ink)", fontFamily: "inherit" }}
                >
                  {draftBody}
                </pre>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onQueueAlert}
                  className="nc-btn-outline nc-ui-shift inline-flex flex-1 cursor-pointer items-center justify-center gap-2 px-4 py-2.5 t-body font-semibold"
                >
                  <Send className="h-4 w-4" />
                  Save and send alert
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex cursor-pointer items-center gap-1 t-sm font-medium hover:underline"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>

                <a
                  href={`mailto:sf.alerts@nafdac.gov.ng?subject=${encodeURIComponent(
                    "Suspected Counterfeit / Substandard Medicine Alert (NafCheck)"
                  )}&body=${encodeURIComponent(draftBody)}`}
                  className="inline-flex items-center gap-1 t-sm font-medium underline"
                  style={{ color: "var(--pop)" }}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </a>
              </div>
            </>
          )}
        </div>
      )}

      {/* Sync Queue Summary */}
      <div className="border-t pt-4 space-y-2 t-sm" style={{ borderColor: "var(--line)" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="num-tabular" style={{ color: "var(--ink-muted)" }}>
            Saved alerts: {queuedReports.length} ({unsyncedCount} waiting for signal)
          </span>
          {unsyncedCount > 0 && (
            <button
              type="button"
              onClick={onFlushQueue}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold underline"
              style={{ color: "var(--pop)" }}
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Sync now
            </button>
          )}
        </div>

        {queuedReports.slice(0, 3).map((rep) => (
          <div key={rep.id} className="flex items-center justify-between gap-2">
            <span className="truncate font-medium" style={{ color: "var(--ink)" }}>
              {rep.claimedBrand} ({rep.regNumber || "Unlisted"})
            </span>
            <span
              className="shrink-0 font-semibold"
              style={{ color: rep.synced ? "var(--ok)" : "var(--warn)" }}
            >
              {rep.synced ? "Sent" : "Saved offline"}
            </span>
          </div>
        ))}
      </div>

      {hasFlaggedPacks && onOpenPharmacyFallback && (
        <div className="border-t pt-3 t-sm" style={{ borderColor: "var(--line)" }}>
          <button
            type="button"
            onClick={onOpenPharmacyFallback}
            className="cursor-pointer font-medium hover:underline"
            style={{ color: "var(--pop)" }}
          >
            Need a safer backup? Find a licensed pharmacy nearby →
          </button>
        </div>
      )}
    </section>
  );
}
