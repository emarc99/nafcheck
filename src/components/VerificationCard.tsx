import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  ExternalLink,
  FileWarning,
  Globe,
  Lock
} from "lucide-react";
import type { PackExtraction, ProvenVerificationReport } from "../types/verification";

interface VerificationCardProps {
  extraction: PackExtraction;
  report: ProvenVerificationReport | null;
  canEscalateToCloud?: boolean;
  escalating?: boolean;
  onEscalateToCloud?: () => void;
  onDraftReport: () => void;
  onBackToScanner?: () => void;
  onOpenPrivateGuard?: () => void;
  onOpenCloudGrounding?: () => void;
}

export function VerificationCard({
  extraction,
  report,
  canEscalateToCloud = false,
  escalating = false,
  onEscalateToCloud,
  onDraftReport,
  onBackToScanner,
  onOpenPrivateGuard,
  onOpenCloudGrounding
}: VerificationCardProps) {
  const [jsonOpen, setJsonOpen] = useState(false);

  if (!report) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto max-w-md space-y-3">
          <div className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
            02 · Pack-vs-Registry Forensic Diff
          </div>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            Select or scan a medicine carton or blister strip on <strong>Scan Pack</strong> to view
            the deterministic side-by-side NAFDAC Greenbook &amp; OpenFDA verification diff.
          </p>
          {onBackToScanner && (
            <button
              type="button"
              onClick={onBackToScanner}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Go to 01 · Scan Pack
            </button>
          )}
        </div>
      </section>
    );
  }

  const isCloned = report.verdict === "CLONED_NUMBER_SUSPECTED";
  const isVerified = report.verdict === "REGISTRY_VERIFIED";
  const bannerBg = isCloned ? "bg-[#E60023]" : isVerified ? "bg-[#00B85C]" : "bg-[#D97706]";
  const statusPillBg = isCloned ? "bg-[#E60023]" : isVerified ? "bg-[#00B85C]" : "bg-[#D97706]";
  const statusTag = isCloned ? "MISMATCH" : isVerified ? "MATCH" : "FLAG";

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Signal Verdict Banner */}
        <div className={`${bannerBg} px-5 py-4 text-white`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {isCloned ? (
                <AlertOctagon className="h-5 w-5 shrink-0" />
              ) : isVerified ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0" />
              )}
              <span className="text-base font-extrabold tracking-tight">{report.headline}</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono-code text-xs font-bold">
              <span className="rounded bg-black/25 px-2.5 py-0.5">{report.verdict}</span>
              <span className="rounded bg-white px-2.5 py-0.5 text-[#09090B]">CODE_VERIFIED</span>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-white/95 sm:text-sm">{report.summary}</p>
        </div>

        <div className="space-y-5 p-5">
          {/* Validation-Gated Cloud Escalation Banner */}
          {canEscalateToCloud &&
            (report.verdict === "FORMAT_INVALID" || !report.normalizedReg.normalized) &&
            onEscalateToCloud && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#0038FF]/40 bg-blue-50/70 px-4 py-3 text-xs">
                <div className="min-w-0 flex-1 text-[#09090B]">
                  <div className="font-extrabold text-[#0038FF]">
                    Adaptive Hybrid Escalation · Low-Confidence Local OCR
                  </div>
                  <div className="mt-0.5 text-slate-700">
                    On-device Gemini Nano (0 KB sent) hit tiny print or foil glare — escalate this
                    frame to Cloud Vision (~2s), or drag a tight crop box on the scanner for a 0 KB
                    offline retry.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onEscalateToCloud}
                  disabled={escalating}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0038FF] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC] disabled:opacity-50"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  {escalating ? "Escalating…" : "Escalate Frame to Cloud Vision (~2s)"}
                </button>
              </div>
            )}

          {/* Pack-vs-Registry Comparison Matrix */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 font-mono-code text-xs uppercase text-slate-500">
                  <th className="pb-2.5 pr-4 font-bold">Field</th>
                  <th className="pb-2.5 pr-4 font-bold">Pack Claimed</th>
                  <th className="pb-2.5 pr-4 font-bold">Official Registry Record</th>
                  <th className="pb-2.5 text-right font-bold">Guard</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-600">Reg / NDC</td>
                  <td className="py-3 pr-4 font-mono-code font-bold text-[#09090B]">
                    {report.normalizedReg.normalized || extraction.nafdacRegNumber || "—"}
                    {report.normalizedReg.corrections.length > 0 && (
                      <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-xs text-[#0038FF]">
                        from {report.normalizedReg.original}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-mono-code text-[#09090B]">
                    {report.matchedRecord ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <span className="font-bold">{report.matchedRecord.regNumber}</span>
                        <a
                          href={report.matchedRecord.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#0038FF] underline"
                        >
                          {report.matchedRecord.registry === "NAFDAC_GREENBOOK"
                            ? "Greenbook"
                            : "OpenFDA"}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </span>
                    ) : (
                      <span className="text-slate-400">No offline match</span>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className={`inline-block rounded px-2 py-0.5 font-mono-code text-xs font-bold text-white ${statusPillBg}`}
                    >
                      {statusTag}
                    </span>
                  </td>
                </tr>

                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-600">Brand &amp; Active</td>
                  <td className="py-3 pr-4 text-[#09090B]">
                    <div className="font-bold">{extraction.brandName || "—"}</div>
                    <div className="mt-0.5 text-slate-600">
                      {extraction.genericIngredients.join(", ") || "—"}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-[#09090B]">
                    <div className="font-bold">{report.matchedRecord?.brandName ?? "—"}</div>
                    <div className="mt-0.5 text-slate-600">
                      {report.matchedRecord?.genericIngredients.join(", ") ?? "—"}
                    </div>
                  </td>
                  <td className="py-3 text-right font-mono-code text-xs font-bold text-[#09090B]">
                    {isCloned ? "DIFF!" : isVerified ? "OK" : "CHECK"}
                  </td>
                </tr>

                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-600">Expiry / Status</td>
                  <td className="py-3 pr-4 font-mono-code text-[#09090B]">
                    EXP {extraction.expiryDate || "—"} ({extraction.dosageStrength || "—"})
                  </td>
                  <td className="py-3 pr-4 text-slate-700">
                    {report.matchedRecord
                      ? `${report.matchedRecord.status} · ${report.matchedRecord.manufacturer}`
                      : "Verify live on Greenbook"}
                  </td>
                  <td className="py-3 text-right font-mono-code text-xs font-bold text-slate-600">
                    Guard
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Deterministic Code Checks Expanded By Default */}
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Deterministic Code Checks ({report.checks.length})
              </h3>
              <button
                type="button"
                onClick={() => setJsonOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-[#0038FF]"
              >
                {jsonOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                {jsonOpen ? "Hide Raw Schema JSON" : "Show Raw Schema JSON"}
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {report.checks.map((chk) => {
                const chkBadge =
                  chk.status === "PASS"
                    ? "border-[#00B85C]/30 bg-[#ECFDF5] text-[#065F46]"
                    : chk.status === "FAIL"
                      ? "border-red-200 bg-red-50 text-[#E60023]"
                      : chk.status === "WARN"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-slate-200 bg-slate-100 text-slate-700";

                return (
                  <div
                    key={chk.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-[#09090B]">{chk.label}</div>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 font-mono-code text-[11px] font-bold ${chkBadge}`}
                      >
                        {chk.status} · {chk.provenance}
                      </span>
                    </div>
                    <div className="leading-relaxed text-slate-600">{chk.detail}</div>
                  </div>
                );
              })}
            </div>

            {report.aiObservations.length > 0 && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <span className="font-bold">Unverified AI_OBSERVATION notes: </span>
                {report.aiObservations.map((o) => o.detail).join(" · ")}
              </div>
            )}

            {jsonOpen && (
              <pre className="mt-3 overflow-auto rounded-lg bg-[#09090B] p-3.5 font-mono-code text-xs text-slate-200">
                {JSON.stringify(extraction, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Workflow Handoff Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          {onBackToScanner && (
            <button
              type="button"
              onClick={onBackToScanner}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Scan Another Pack
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenPrivateGuard && (
            <button
              type="button"
              onClick={onOpenPrivateGuard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#00B85C] hover:bg-[#ECFDF5]"
            >
              <Lock className="h-3.5 w-3.5 text-[#00B85C]" />
              Check Private Guard (0 KB)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}

          {onOpenCloudGrounding && (
            <button
              type="button"
              onClick={onOpenCloudGrounding}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#0038FF] hover:bg-blue-50"
            >
              <Globe className="h-3.5 w-3.5 text-[#0038FF]" />
              Recalls &amp; Pharmacy Map
            </button>
          )}

          {!report.isSafeToTrust && (
            <button
              type="button"
              onClick={onDraftReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC]"
            >
              <FileWarning className="h-3.5 w-3.5" />
              Draft NAFDAC Alert →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
