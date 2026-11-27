import { useState } from "react";
import { ArrowLeft, Check, CloudUpload, Copy, FileText, Lock, Mail, Send } from "lucide-react";
import type { InferenceTelemetry, QueuedAlertReport } from "../types/verification";

interface ReportDrafterPanelProps {
  draftBody: string;
  telemetry: InferenceTelemetry | null;
  drafting: boolean;
  canDraft: boolean;
  marketLocation: string;
  queuedReports: QueuedAlertReport[];
  onLocationChange: (loc: string) => void;
  onDraftReport: () => void;
  onQueueAlert: () => void;
  onFlushQueue: () => void;
  onOpenScanner?: () => void;
}

export function ReportDrafterPanel({
  draftBody,
  telemetry,
  drafting,
  canDraft,
  marketLocation,
  queuedReports,
  onLocationChange,
  onDraftReport,
  onQueueAlert,
  onFlushQueue,
  onOpenScanner
}: ReportDrafterPanelProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!draftBody) return;
    await navigator.clipboard.writeText(draftBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const unsyncedCount = queuedReports.filter((r) => !r.synced).length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* Left 7 Columns: Plain-Text Pharmacovigilance Alert Composer */}
      <section className="nc-card p-5 lg:col-span-7">
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-3.5"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <h2
              className="flex items-center gap-1.5 text-sm font-semibold tracking-tight"
              style={{ color: "var(--ink)" }}
            >
              <FileText className="h-4 w-4" style={{ color: "var(--pop)" }} />
              Med Safety Alert Composer
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
              Plain-text report for{" "}
              <span className="font-mono-code font-semibold" style={{ color: "var(--ink)" }}>
                sf.alerts@nafdac.gov.ng
              </span>{" "}
              (personal cabinet strictly excluded).
            </p>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono-code text-xs font-semibold"
            style={{ background: "var(--surface-alt)", border: "1px solid var(--line)", color: "var(--ink)" }}
          >
            PREFER_IN_CLOUD
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={marketLocation}
            onChange={(e) => onLocationChange(e.target.value)}
            placeholder="Purchase market / pharmacy area…"
            className="nc-input min-w-[200px] flex-1 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={onDraftReport}
            disabled={!canDraft || drafting}
            className="nc-btn-primary cursor-pointer px-4 py-2 text-xs disabled:opacity-45"
          >
            {drafting ? "Drafting…" : "Draft Plain-Text Report"}
          </button>
          {!canDraft && onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Scan Pack First
            </button>
          )}
        </div>

        {draftBody ? (
          <div className="mt-4 space-y-2">
            {telemetry && (
              <div className="font-mono-code text-xs" style={{ color: "var(--ink-muted)" }}>
                {telemetry.inferenceSource} · {telemetry.latencyMs} ms ({telemetry.modelName})
              </div>
            )}
            <pre
              className="nc-card-alt min-h-[260px] max-h-[380px] overflow-auto whitespace-pre-wrap p-4 font-mono-code text-xs leading-relaxed"
              style={{ color: "var(--ink)" }}
            >
              {draftBody}
            </pre>
          </div>
        ) : (
          <div
            className="mt-4 flex min-h-[240px] items-center justify-center rounded-xl p-6 text-center text-xs"
            style={{
              background: "var(--surface-alt)",
              border: "1px dashed var(--line)",
              color: "var(--ink-muted)"
            }}
          >
            Click <strong style={{ color: "var(--ink)" }}>Draft Plain-Text Report</strong> above to
            generate a clean submission email with zero Markdown formatting (prefers Cloud Gemini,
            falls back offline to Chrome Nano or template).
          </div>
        )}

        <div
          className="mt-4 flex flex-wrap items-center gap-2 pt-4"
          style={{ borderTop: "1px solid var(--line)" }}
        >
          <button
            type="button"
            onClick={handleCopy}
            disabled={!draftBody}
            className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-45"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" style={{ color: "var(--ok)" }} />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy Text"}
          </button>

          <a
            href={`mailto:sf.alerts@nafdac.gov.ng?subject=${encodeURIComponent(
              "Suspected Counterfeit / Substandard Medicine Alert (NafCheck)"
            )}&body=${encodeURIComponent(draftBody || "Draft report first.")}`}
            className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs no-underline"
          >
            <Mail className="h-3.5 w-3.5" /> Open Email Client
          </a>

          <button
            type="button"
            onClick={onQueueAlert}
            disabled={!draftBody}
            className="nc-btn-primary inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-xs disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            Queue &amp; Sync Alert
          </button>
        </div>
      </section>

      {/* Right 5 Columns: Offline-First Firestore Persistence Queue */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="nc-card p-5">
          <div
            className="flex items-center justify-between gap-2 pb-3"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <div>
              <h3 className="text-sm font-semibold tracking-tight" style={{ color: "var(--ink)" }}>
                Offline Firestore Sync Queue
              </h3>
              <p className="mt-0.5 font-mono-code text-xs" style={{ color: "var(--ink-muted)" }}>
                {queuedReports.length} saved · {unsyncedCount} pending sync
              </p>
            </div>
            {unsyncedCount > 0 && (
              <button
                type="button"
                onClick={onFlushQueue}
                className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs"
              >
                <CloudUpload className="h-3.5 w-3.5" /> Sync Pending
              </button>
            )}
          </div>

          {queuedReports.length === 0 ? (
            <div
              className="mt-4 rounded-xl p-5 text-center text-xs"
              style={{
                background: "var(--surface-alt)",
                border: "1px dashed var(--line)",
                color: "var(--ink-muted)"
              }}
            >
              No queued alerts yet. Queue an anonymous counterfeit report on the left — stored
              locally in IndexedDB if offline and synced to Firestore when reconnected.
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {queuedReports.map((rep) => (
                <div key={rep.id} className="nc-card-alt p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 font-mono-code">
                    <span className="truncate font-semibold" style={{ color: "var(--ink)" }}>
                      {rep.regNumber || rep.claimedBrand}
                    </span>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        background: rep.synced ? "var(--ok-soft)" : "var(--warn-soft)",
                        color: rep.synced ? "var(--ok)" : "var(--warn)"
                      }}
                    >
                      {rep.synced ? "Synced" : "Local Queue"}
                    </span>
                  </div>
                  <div className="mt-1 truncate" style={{ color: "var(--ink-muted)" }}>
                    {rep.claimedBrand} · {rep.verdict}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="nc-card-alt p-4 text-xs" style={{ color: "var(--ink-muted)" }}>
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: "var(--ink)" }}>
            <Lock className="h-3.5 w-3.5" style={{ color: "var(--ok)" }} />
            Zero Health History Leakage
          </div>
          <p className="mt-1 leading-relaxed">
            Alert drafts and Firestore documents contain only packaging identifiers, batch numbers,
            and deterministic verification checks — never your personal cabinet items.
          </p>
        </div>
      </aside>
    </div>
  );
}
