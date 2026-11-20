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
    setTimeout(() => setCopied(false), 1600);
  }

  const unsyncedCount = queuedReports.filter((r) => !r.synced).length;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileText className="h-4 w-4 text-slate-700" />
            6. NAFDAC Med Safety Alert Drafter{" "}
            <span className="font-mono-code text-xs font-normal text-slate-500">
              (PREFER_IN_CLOUD + Firestore Offline Queue)
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Prepares an anonymous pharmacovigilance alert for <code>sf.alerts@nafdac.gov.ng</code> — personal cabinet data is strictly excluded.
          </p>
        </div>

        <button
          type="button"
          onClick={onDraftReport}
          disabled={!canDraft || drafting}
          className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45"
        >
          {drafting ? "Drafting Alert…" : "Generate Med Safety Draft"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={marketLocation}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="Optional purchase area / market name (e.g. Idumota Market, Lagos)"
          className="min-w-[240px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
      </div>

      {draftBody && (
        <div className="mt-3 space-y-2">
          {telemetry && (
            <div className="font-mono-code text-[11px] text-slate-500">
              Generated via {telemetry.mode} ({telemetry.inferenceSource} · {telemetry.latencyMs} ms)
            </div>
          )}
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono-code text-xs text-slate-800">
            {draftBody}
          </pre>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy Report"}
            </button>

            <a
              href={`mailto:sf.alerts@nafdac.gov.ng?subject=${encodeURIComponent(
                "Suspected Counterfeit / Substandard Pack Alert (NafCheck)"
              )}&body=${encodeURIComponent(draftBody)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5" />
              Open Email to NAFDAC
            </a>

            <button
              type="button"
              onClick={onQueueAlert}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Send className="h-3.5 w-3.5" />
              Queue Anonymous Alert (Offline-Safe)
            </button>
          </div>
        </div>
      )}

      {queuedReports.length > 0 && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-800">
              Alert Queue ({queuedReports.length} saved · {unsyncedCount} pending Firestore sync)
            </span>
            {unsyncedCount > 0 && (
              <button
                type="button"
                onClick={onFlushQueue}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <CloudUpload className="h-3 w-3" />
                Retry Sync Now
              </button>
            )}
          </div>
          <div className="mt-2 space-y-1">
            {queuedReports.slice(0, 4).map((rep) => (
              <div key={rep.id} className="flex items-center justify-between gap-2 font-mono-code text-[11px] text-slate-600">
                <span className="truncate">
                  {rep.regNumber || "No-NRN"} · {rep.claimedBrand} ({rep.verdict})
                </span>
                <span className={rep.synced ? "text-emerald-700" : "text-amber-700"}>
                  {rep.synced ? "Synced to Firestore" : "Queued locally (IndexedDB)"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
