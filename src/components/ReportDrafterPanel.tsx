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
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
              <FileText className="h-4 w-4 text-[#0038FF]" />
              Med Safety Alert Composer
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Plain-text report for{" "}
              <span className="font-mono-code font-semibold text-[#09090B]">
                sf.alerts@nafdac.gov.ng
              </span>{" "}
              (personal cabinet strictly excluded).
            </p>
          </div>
          <span className="rounded-md border border-slate-300 bg-[#F8FAFC] px-2.5 py-0.5 font-mono-code text-xs font-bold text-[#09090B]">
            PREFER_IN_CLOUD
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={marketLocation}
            onChange={(e) => onLocationChange(e.target.value)}
            placeholder="Purchase market / pharmacy area…"
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={onDraftReport}
            disabled={!canDraft || drafting}
            className="rounded-lg bg-[#09090B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#0038FF] disabled:opacity-45"
          >
            {drafting ? "Drafting…" : "Draft Plain-Text Report"}
          </button>
          {!canDraft && onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#09090B] hover:border-[#09090B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Scan Pack First
            </button>
          )}
        </div>

        {draftBody ? (
          <div className="mt-4 space-y-2">
            {telemetry && (
              <div className="font-mono-code text-xs text-slate-500">
                {telemetry.inferenceSource} · {telemetry.latencyMs} ms ({telemetry.modelName})
              </div>
            )}
            <pre className="min-h-[260px] max-h-[380px] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 font-mono-code text-xs leading-relaxed text-[#09090B]">
              {draftBody}
            </pre>
          </div>
        ) : (
          <div className="mt-4 flex min-h-[240px] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
            Click <strong>Draft Plain-Text Report</strong> above to generate a clean submission email
            with zero Markdown formatting (prefers Cloud Gemini, falls back offline to Chrome Nano
            or template).
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!draftBody}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] disabled:opacity-45"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#00B85C]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy Text"}
          </button>

          <a
            href={`mailto:sf.alerts@nafdac.gov.ng?subject=${encodeURIComponent(
              "Suspected Counterfeit / Substandard Medicine Alert (NafCheck)"
            )}&body=${encodeURIComponent(draftBody || "Draft report first.")}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#09090B]"
          >
            <Mail className="h-3.5 w-3.5" /> Open Email Client
          </a>

          <button
            type="button"
            onClick={onQueueAlert}
            disabled={!draftBody}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0038FF] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            Queue &amp; Sync Alert
          </button>
        </div>
      </section>

      {/* Right 5 Columns: Offline-First Firestore Persistence Queue */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
                Offline Firestore Sync Queue
              </h3>
              <p className="mt-0.5 font-mono-code text-xs text-slate-500">
                {queuedReports.length} saved · {unsyncedCount} pending sync
              </p>
            </div>
            {unsyncedCount > 0 && (
              <button
                type="button"
                onClick={onFlushQueue}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#09090B] hover:border-[#09090B] hover:bg-slate-50"
              >
                <CloudUpload className="h-3.5 w-3.5" /> Sync Pending
              </button>
            )}
          </div>

          {queuedReports.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-5 text-center text-xs text-slate-500">
              No queued alerts yet. Queue an anonymous counterfeit report on the left — stored
              locally in IndexedDB if offline and synced to Firestore when reconnected.
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {queuedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-mono-code">
                    <span className="truncate font-bold text-[#09090B]">
                      {rep.regNumber || rep.claimedBrand}
                    </span>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-bold ${
                        rep.synced
                          ? "bg-[#ECFDF5] text-[#065F46]"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {rep.synced ? "Synced" : "Local Queue"}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-slate-600">
                    {rep.claimedBrand} · {rep.verdict}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-600">
          <div className="flex items-center gap-1.5 font-bold text-[#09090B]">
            <Lock className="h-3.5 w-3.5 text-[#00B85C]" />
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
