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
import { formatVerdictLabel } from "../guard/verdict-labels";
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
      <section className="nc-card p-8 text-center">
        <div className="mx-auto max-w-md space-y-3">
          <div
            className="font-mono-code text-xs font-semibold uppercase tracking-widest"
            style={{ color: "var(--ink-muted)" }}
          >
            Forensic Pack Diff
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            Select or scan a medicine carton or blister strip on{" "}
            <strong style={{ color: "var(--ink)" }}>Scan Pack</strong> to view the deterministic
            side-by-side NAFDAC Greenbook &amp; OpenFDA verification diff.
          </p>
          {onBackToScanner && (
            <button
              type="button"
              onClick={onBackToScanner}
              className="nc-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-5 py-2 text-xs"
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
  const accentColor = isCloned ? "var(--danger)" : isVerified ? "var(--ok)" : "var(--warn)";
  const accentSoft = isCloned ? "var(--danger-soft)" : isVerified ? "var(--ok-soft)" : "var(--warn-soft)";
  const statusTag = isCloned ? "MISMATCH" : isVerified ? "MATCH" : "FLAG";

  return (
    <div className="space-y-6">
      <section className="nc-card overflow-hidden">
        {/* Calm Editorial Verdict Header with Hairline Accent Stripe */}
        <div
          className="px-5 py-4"
          style={{
            background: accentSoft,
            borderTop: `3px solid ${accentColor}`,
            borderBottom: "1px solid var(--line)"
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5" style={{ color: accentColor }}>
              {isCloned ? (
                <AlertOctagon className="h-5 w-5 shrink-0" />
              ) : isVerified ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0" />
              )}
              <span className="font-serif-ed text-lg font-semibold tracking-tight sm:text-xl">
                {report.headline}
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono-code text-xs font-semibold">
              <span
                className="rounded-full px-2.5 py-0.5"
                style={{ background: accentColor, color: "var(--pop-contrast)" }}
              >
                {formatVerdictLabel(report.verdict)}
              </span>
              <span
                className="rounded-full px-2.5 py-0.5"
                style={{
                  background: "var(--surface)",
                  color: "var(--ink)",
                  border: "1px solid var(--line)"
                }}
              >
                CODE_VERIFIED
              </span>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed sm:text-sm" style={{ color: "var(--ink)" }}>
            {report.summary}
          </p>
        </div>

        <div className="space-y-5 p-5">
          {/* Validation-Gated Cloud Escalation Banner */}
          {canEscalateToCloud &&
            (report.verdict === "FORMAT_INVALID" || !report.normalizedReg.normalized) &&
            onEscalateToCloud && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
                style={{
                  background: "var(--pop-soft)",
                  border: "1px solid var(--pop)"
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold" style={{ color: "var(--pop)" }}>
                    Adaptive Hybrid Escalation · Low-Confidence Local OCR
                  </div>
                  <div className="mt-0.5" style={{ color: "var(--ink-muted)" }}>
                    On-device Gemini Nano (0 KB sent) hit tiny print or foil glare — escalate this
                    frame to Cloud Vision (~2s), or drag a tight crop box on the scanner for a 0 KB
                    offline retry.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onEscalateToCloud}
                  disabled={escalating}
                  className="nc-btn-primary inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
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
                <tr
                  className="font-mono-code text-xs uppercase"
                  style={{ borderBottom: "1px solid var(--line)", color: "var(--ink-muted)" }}
                >
                  <th className="pb-2.5 pr-4 font-semibold">Field</th>
                  <th className="pb-2.5 pr-4 font-semibold">Pack Claimed</th>
                  <th className="pb-2.5 pr-4 font-semibold">Official Registry Record</th>
                  <th className="pb-2.5 text-right font-semibold">Guard</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                <tr style={{ borderBottom: "1px solid var(--line)" }}>
                  <td className="py-3 pr-4 font-semibold" style={{ color: "var(--ink-muted)" }}>
                    Reg / NDC
                  </td>
                  <td className="py-3 pr-4 font-mono-code font-semibold" style={{ color: "var(--ink)" }}>
                    {report.normalizedReg.normalized || extraction.nafdacRegNumber || "—"}
                    {report.normalizedReg.corrections.length > 0 && (
                      <span
                        className="ml-2 rounded-full px-2 py-0.5 text-xs"
                        style={{ background: "var(--pop-soft)", color: "var(--pop)" }}
                      >
                        from {report.normalizedReg.original}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-mono-code" style={{ color: "var(--ink)" }}>
                    {report.matchedRecord ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{report.matchedRecord.regNumber}</span>
                        <a
                          href={report.matchedRecord.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold underline"
                          style={{ color: "var(--pop)" }}
                        >
                          {report.matchedRecord.registry === "NAFDAC_GREENBOOK"
                            ? "Greenbook"
                            : "OpenFDA"}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </span>
                    ) : (
                      <span style={{ color: "var(--ink-muted)" }}>No offline match</span>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 font-mono-code text-xs font-semibold"
                      style={{ background: accentSoft, color: accentColor }}
                    >
                      {statusTag}
                    </span>
                  </td>
                </tr>

                <tr style={{ borderBottom: "1px solid var(--line)" }}>
                  <td className="py-3 pr-4 font-semibold" style={{ color: "var(--ink-muted)" }}>
                    Brand &amp; Active
                  </td>
                  <td className="py-3 pr-4" style={{ color: "var(--ink)" }}>
                    <div className="font-semibold">{extraction.brandName || "—"}</div>
                    <div className="mt-0.5" style={{ color: "var(--ink-muted)" }}>
                      {extraction.genericIngredients.join(", ") || "—"}
                    </div>
                  </td>
                  <td className="py-3 pr-4" style={{ color: "var(--ink)" }}>
                    <div className="font-semibold">{report.matchedRecord?.brandName ?? "—"}</div>
                    <div className="mt-0.5" style={{ color: "var(--ink-muted)" }}>
                      {report.matchedRecord?.genericIngredients.join(", ") ?? "—"}
                    </div>
                  </td>
                  <td
                    className="py-3 text-right font-mono-code text-xs font-semibold"
                    style={{ color: accentColor }}
                  >
                    {isCloned ? "DIFF!" : isVerified ? "OK" : "CHECK"}
                  </td>
                </tr>

                <tr>
                  <td className="py-3 pr-4 font-semibold" style={{ color: "var(--ink-muted)" }}>
                    Expiry / Status
                  </td>
                  <td className="py-3 pr-4 font-mono-code" style={{ color: "var(--ink)" }}>
                    EXP {extraction.expiryDate || "—"} ({extraction.dosageStrength || "—"})
                  </td>
                  <td className="py-3 pr-4" style={{ color: "var(--ink-muted)" }}>
                    {report.matchedRecord
                      ? `${report.matchedRecord.status} · ${report.matchedRecord.manufacturer}`
                      : "Verify live on Greenbook"}
                  </td>
                  <td
                    className="py-3 text-right font-mono-code text-xs font-semibold"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    Guard
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Deterministic Code Checks Expanded By Default */}
          <div className="pt-4" style={{ borderTop: "1px solid var(--line)" }}>
            <div className="mb-3 flex items-center justify-between">
              <h3
                className="font-mono-code text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--ink-muted)" }}
              >
                Deterministic Code Checks ({report.checks.length})
              </h3>
              <button
                type="button"
                onClick={() => setJsonOpen((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold"
                style={{ color: "var(--pop)" }}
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
                const badgeStyle =
                  chk.status === "PASS"
                    ? { bg: "var(--ok-soft)", color: "var(--ok)" }
                    : chk.status === "FAIL"
                      ? { bg: "var(--danger-soft)", color: "var(--danger)" }
                      : chk.status === "WARN"
                        ? { bg: "var(--warn-soft)", color: "var(--warn)" }
                        : { bg: "var(--surface)", color: "var(--ink-muted)" };

                return (
                  <div key={chk.id} className="nc-card-alt flex flex-col justify-between gap-2 p-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold" style={{ color: "var(--ink)" }}>
                        {chk.label}
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 font-mono-code text-[11px] font-semibold"
                        style={{ background: badgeStyle.bg, color: badgeStyle.color }}
                      >
                        {chk.status} · {chk.provenance}
                      </span>
                    </div>
                    <div className="leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                      {chk.detail}
                    </div>
                  </div>
                );
              })}
            </div>

            {report.aiObservations.length > 0 && (
              <div
                className="nc-card-alt mt-3 px-3.5 py-2.5 text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                <span className="font-semibold" style={{ color: "var(--ink)" }}>
                  Unverified AI_OBSERVATION notes:{" "}
                </span>
                {report.aiObservations.map((o) => o.detail).join(" · ")}
              </div>
            )}

            {jsonOpen && (
              <pre
                className="nc-card-alt mt-3 overflow-auto p-3.5 font-mono-code text-xs"
                style={{ color: "var(--ink)" }}
              >
                {JSON.stringify(extraction, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Workflow Handoff Bar */}
      <div className="nc-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          {onBackToScanner && (
            <button
              type="button"
              onClick={onBackToScanner}
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs"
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
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Lock className="h-3.5 w-3.5" style={{ color: "var(--ok)" }} />
              Check Private Guard (0 KB)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}

          {onOpenCloudGrounding && (
            <button
              type="button"
              onClick={onOpenCloudGrounding}
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Globe className="h-3.5 w-3.5" style={{ color: "var(--pop)" }} />
              Recalls &amp; Pharmacy Map
            </button>
          )}

          {!report.isSafeToTrust && (
            <button
              type="button"
              onClick={onDraftReport}
              className="nc-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs"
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
