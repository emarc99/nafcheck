import { useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Cloud, ExternalLink, FileWarning } from "lucide-react";
import type { PackExtraction, ProvenVerificationReport } from "../types/verification";

interface VerificationCardProps {
  extraction: PackExtraction;
  report: ProvenVerificationReport | null;
  canEscalateToCloud?: boolean;
  escalating?: boolean;
  onEscalateToCloud?: () => void;
  onDraftReport: () => void;
}

export function VerificationCard({
  extraction,
  report,
  canEscalateToCloud = false,
  escalating = false,
  onEscalateToCloud,
  onDraftReport
}: VerificationCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!report) {
    return (
      <section
        id="step-verdict"
        className="rounded-xl border-[1.5px] border-[#09090B] bg-white p-5 text-xs text-slate-600"
      >
        <div className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
          02 · Pack-vs-Registry Forensic Verdict
        </div>
        <p className="mt-2">
          Pick one of the 4 sample packs or upload/crop a medicine carton to view side-by-side NAFDAC Greenbook &amp; OpenFDA forensics.
        </p>
      </section>
    );
  }

  const isCloned = report.verdict === "CLONED_NUMBER_SUSPECTED";
  const isVerified = report.verdict === "REGISTRY_VERIFIED";
  const bannerBg = isCloned ? "bg-[#E60023]" : isVerified ? "bg-[#00B85C]" : "bg-[#D97706]";
  const statusPillBg = isCloned ? "bg-[#E60023]" : isVerified ? "bg-[#00B85C]" : "bg-[#D97706]";
  const statusTag = isCloned ? "MISMATCH" : isVerified ? "MATCH" : "FLAG";

  return (
    <section
      id="step-verdict"
      className="overflow-hidden rounded-xl border-[1.5px] border-[#09090B] bg-white"
    >
      {/* Solid Bauhaus Signal Header */}
      <div className={`${bannerBg} px-4 py-3 text-white`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isCloned ? (
              <AlertOctagon className="h-5 w-5 shrink-0" />
            ) : isVerified ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            )}
            <span className="text-sm font-extrabold tracking-tight">{report.headline}</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono-code text-xs font-bold">
            <span className="rounded bg-black/25 px-2 py-0.5">{report.verdict}</span>
            <span className="rounded bg-white px-2 py-0.5 text-[#09090B]">CODE_VERIFIED</span>
          </div>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-white/95">{report.summary}</p>
      </div>

      {/* Pack-vs-Registry Comparison Matrix */}
      <div className="p-4">
        {canEscalateToCloud && (report.verdict === "FORMAT_INVALID" || !report.normalizedReg.normalized) && onEscalateToCloud && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border-[1.5px] border-[#0038FF] bg-blue-50/80 px-3 py-2.5 text-xs">
            <div className="min-w-0 flex-1 text-[#09090B]">
              <div className="font-extrabold text-[#0038FF]">
                Adaptive Hybrid Escalation · Low-Confidence Local OCR
              </div>
              <div className="mt-0.5 text-slate-700">
                On-device Gemini Nano (0 KB sent) hit tiny print or foil glare — escalate this frame to Cloud Vision (~2s), or drag a tight crop box on the scanner for a 0 KB offline retry.
              </div>
            </div>
            <button
              type="button"
              onClick={onEscalateToCloud}
              disabled={escalating}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0038FF] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#0029CC] disabled:opacity-50"
            >
              <Cloud className="h-3.5 w-3.5" />
              {escalating ? "Escalating…" : "Escalate Frame to Cloud Vision (~2s)"}
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-[1.5px] border-[#09090B] font-mono-code text-xs uppercase text-slate-500">
                <th className="pb-2 pr-3 font-bold">Field</th>
                <th className="pb-2 pr-3 font-bold">Pack Claimed</th>
                <th className="pb-2 pr-3 font-bold">Official Registry Record</th>
                <th className="pb-2 text-right font-bold">Guard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-600">Reg / NDC</td>
                <td className="py-2.5 pr-3 font-mono-code font-bold text-[#09090B]">
                  {report.normalizedReg.normalized || extraction.nafdacRegNumber || "—"}
                  {report.normalizedReg.corrections.length > 0 && (
                    <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs text-[#0038FF]">
                      from {report.normalizedReg.original}
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-3 font-mono-code text-[#09090B]">
                  {report.matchedRecord ? (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <span>{report.matchedRecord.regNumber}</span>
                      <a
                        href={report.matchedRecord.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 font-bold text-[#0038FF] underline"
                      >
                        {report.matchedRecord.registry === "NAFDAC_GREENBOOK" ? "Greenbook" : "OpenFDA"}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </span>
                  ) : (
                    <span className="text-slate-400">No offline match</span>
                  )}
                </td>
                <td className="py-2.5 text-right">
                  <span className={`inline-block rounded px-2 py-0.5 font-mono-code text-xs font-bold text-white ${statusPillBg}`}>
                    {statusTag}
                  </span>
                </td>
              </tr>

              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-600">Brand &amp; Active</td>
                <td className="py-2.5 pr-3 text-[#09090B]">
                  <div className="font-bold">{extraction.brandName || "—"}</div>
                  <div className="text-slate-600">{extraction.genericIngredients.join(", ") || "—"}</div>
                </td>
                <td className="py-2.5 pr-3 text-[#09090B]">
                  <div className="font-bold">{report.matchedRecord?.brandName ?? "—"}</div>
                  <div className="text-slate-600">
                    {report.matchedRecord?.genericIngredients.join(", ") ?? "—"}
                  </div>
                </td>
                <td className="py-2.5 text-right font-mono-code text-xs font-bold text-[#09090B]">
                  {isCloned ? "DIFF!" : isVerified ? "OK" : "CHECK"}
                </td>
              </tr>

              <tr>
                <td className="py-2.5 pr-3 font-semibold text-slate-600">Expiry / Status</td>
                <td className="py-2.5 pr-3 font-mono-code text-[#09090B]">
                  EXP {extraction.expiryDate || "—"} ({extraction.dosageStrength || "—"})
                </td>
                <td className="py-2.5 pr-3 text-slate-700">
                  {report.matchedRecord
                    ? `${report.matchedRecord.status} · ${report.matchedRecord.manufacturer}`
                    : "Verify live on Greenbook"}
                </td>
                <td className="py-2.5 text-right font-mono-code text-xs font-bold text-slate-600">
                  Guard
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Actions + Collapsible Forensic Checks / JSON */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#09090B] hover:text-[#0038FF]"
          >
            {detailsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {detailsOpen
              ? "Hide Check Trace & Schema JSON"
              : `Inspect ${report.checks.length} Code Checks & Schema JSON`}
          </button>

          {!report.isSafeToTrust && (
            <button
              type="button"
              onClick={onDraftReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0029CC]"
            >
              <FileWarning className="h-3.5 w-3.5" />
              Draft NAFDAC Alert →
            </button>
          )}
        </div>

        {detailsOpen && (
          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
            {report.checks.map((chk) => (
              <div
                key={chk.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-bold text-[#09090B]">{chk.label}</div>
                  <div className="text-slate-600">{chk.detail}</div>
                </div>
                <span className="shrink-0 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono-code text-xs font-bold">
                  {chk.status} · {chk.provenance}
                </span>
              </div>
            ))}

            {report.aiObservations.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-bold">Unverified AI_OBSERVATION notes: </span>
                {report.aiObservations.map((o) => o.detail).join(" · ")}
              </div>
            )}

            <pre className="overflow-auto rounded-lg bg-[#09090B] p-3 font-mono-code text-xs text-slate-200">
              {JSON.stringify(extraction, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
