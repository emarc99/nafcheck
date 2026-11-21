import { useState } from "react";
import { Check, CloudUpload, Copy, FileText, Mail, Send } from "lucide-react";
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
  onFlushQueue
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
    <section
      id="step-report"
      className="flex h-full flex-col justify-between rounded-xl border-[1.5px] border-[#09090B] bg-white p-4"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
            <FileText className="h-4 w-4 text-[#09090B]" />
            05 · Alert Draft
          </h2>
          <span className="rounded border border-[#09090B] px-2 py-0.5 font-mono-code text-xs font-bold text-[#09090B]">
            PREFER_IN_CLOUD
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Plain-text report for <span className="font-mono-code font-semibold">sf.alerts@nafdac.gov.ng</span> (cabinet excluded).
        </p>

        <div className="mt-3 flex gap-1.5">
          <input
            type="text"
            value={marketLocation}
            onChange={(e) => onLocationChange(e.target.value)}
            placeholder="Purchase market / area…"
            className="min-w-[140px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={onDraftReport}
            disabled={!canDraft || drafting}
            className="rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0038FF] disabled:opacity-45"
          >
            {drafting ? "Drafting…" : "Draft"}
          </button>
        </div>

        {draftBody ? (
          <div className="mt-3 space-y-2">
            {telemetry && (
              <div className="font-mono-code text-xs text-slate-500">
                {telemetry.inferenceSource} · {telemetry.latencyMs} ms ({telemetry.modelName})
              </div>
            )}
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-300 bg-[#F8FAFC] p-2.5 font-mono-code text-xs leading-relaxed text-[#09090B]">
              {draftBody}
            </pre>
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-500">
            Click <strong>Draft</strong> to compose a clean plain-text pharmacovigilance alert (prefers Cloud Gemini, falls back offline to Chrome Nano).
          </div>
        )}

        {queuedReports.length > 0 && (
          <div className="mt-3 rounded-lg border border-slate-300 bg-[#F8FAFC] p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 font-bold text-[#09090B]">
              <span>
                Queue: {queuedReports.length} saved ({unsyncedCount} pending)
              </span>
              {unsyncedCount > 0 && (
                <button
                  type="button"
                  onClick={onFlushQueue}
                  className="inline-flex items-center gap-1 rounded border border-[#09090B] bg-white px-2 py-0.5 font-bold hover:bg-slate-100"
                >
                  <CloudUpload className="h-3 w-3" /> Sync
                </button>
              )}
            </div>
            <div className="mt-1.5 space-y-1">
              {queuedReports.slice(0, 2).map((rep) => (
                <div key={rep.id} className="flex items-center justify-between gap-2 font-mono-code text-xs">
                  <span className="truncate text-slate-700">{rep.regNumber || rep.claimedBrand}</span>
                  <span className={rep.synced ? "font-bold text-[#00B85C]" : "font-bold text-amber-700"}>
                    {rep.synced ? "Synced" : "Local Queue"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-3">
        <button
          type="button"
          onClick={handleCopy}
          disabled={!draftBody}
          className="inline-flex items-center gap-1 rounded-lg border border-[#09090B] bg-white px-2.5 py-2 text-xs font-bold text-[#09090B] hover:bg-slate-100 disabled:opacity-45"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#00B85C]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>

        <a
          href={`mailto:sf.alerts@nafdac.gov.ng?subject=${encodeURIComponent(
            "Suspected Counterfeit / Substandard Medicine Alert (NafCheck)"
          )}&body=${encodeURIComponent(draftBody || "Draft report first.")}`}
          className="inline-flex items-center gap-1 rounded-lg border border-[#09090B] bg-white px-2.5 py-2 text-xs font-bold text-[#09090B] hover:bg-slate-100"
        >
          <Mail className="h-3.5 w-3.5" /> Email
        </a>

        <button
          type="button"
          onClick={onQueueAlert}
          disabled={!draftBody}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0038FF] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#0029CC] disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" />
          Queue Alert
        </button>
      </div>
    </section>
  );
}
