import { useState } from "react";
import { ArrowLeft, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { summarizeCounterBasket } from "../guard/counter-basket";
import { formatVerdictLabel } from "../guard/verdict-labels";
import type {
  CounterBasketItem,
  InferenceTelemetry,
  PackExtraction,
  ProvenVerificationReport,
  RecallSearchOutput,
  RoutingMode
} from "../types/verification";
import { RecallGrounding } from "./RecallGrounding";
import { TrustPill, trustPillForScan } from "./TrustPill";

interface VerificationCardProps {
  extraction: PackExtraction;
  report: ProvenVerificationReport | null;
  lastTelemetry: InferenceTelemetry | null;
  routingMode: RoutingMode;
  basketItems: CounterBasketItem[];
  recallOutput: RecallSearchOutput | null;
  checkingRecalls: boolean;
  showTechnicalChecks: boolean;
  canEscalateToCloud?: boolean;
  escalating?: boolean;
  onEscalateToCloud?: () => void;
  onCheckRecalls: () => void;
  onDraftReport: () => void;
  onOpenSlip: () => void;
  onBackToScanner: () => void;
  onOpenPrivateGuard: () => void;
  onOpenPharmacyFallback: () => void;
}

export function VerificationCard({
  extraction,
  report,
  lastTelemetry,
  routingMode,
  basketItems,
  recallOutput,
  checkingRecalls,
  showTechnicalChecks,
  canEscalateToCloud = false,
  escalating = false,
  onEscalateToCloud,
  onCheckRecalls,
  onDraftReport,
  onOpenSlip,
  onBackToScanner,
  onOpenPrivateGuard,
  onOpenPharmacyFallback
}: VerificationCardProps) {
  const [jsonOpen, setJsonOpen] = useState(false);

  if (!report) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-12 text-center">
        <h1 className="font-display t-h1 font-normal" style={{ color: "var(--ink)" }}>
          No pack checked yet.
        </h1>
        <p className="t-body" style={{ color: "var(--ink-muted)" }}>
          Snap a pack photo or enter a printed NAFDAC number with the product name to inspect the label story.
        </p>
        <div>
          <button
            type="button"
            onClick={onBackToScanner}
            className="nc-btn-primary nc-ui-shift inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 t-body"
          >
            <ArrowLeft className="h-4 w-4" />
            Go to Check pack
          </button>
        </div>
      </div>
    );
  }

  const isStop =
    report.verdict === "CLONED_NUMBER_SUSPECTED" ||
    report.verdict === "EXPIRED_OR_DATE_ANOMALY" ||
    report.verdict === "FORMAT_INVALID";
  const isMatch = report.verdict === "REGISTRY_VERIFIED";
  const accentColor = isStop ? "var(--danger)" : isMatch ? "var(--ok)" : "var(--warn)";
  const washBg = isStop ? "var(--danger-wash)" : isMatch ? "var(--ok-wash)" : "var(--warn-wash)";

  const isInstantCounterDemo =
    lastTelemetry?.modelName === "nafdac-local-rules" ||
    lastTelemetry?.feature?.toLowerCase().includes("4-pack") === true;
  const scanTrust = trustPillForScan({
    routingMode,
    inferenceSource: lastTelemetry?.inferenceSource
  });

  const basketSummary = summarizeCounterBasket(basketItems);
  const summaryParts: string[] = [];
  if (basketSummary.verified > 0) summaryParts.push(`${basketSummary.verified} registry match`);
  if (basketSummary.flagged > 0) summaryParts.push(`${basketSummary.flagged} do not buy`);
  if (basketSummary.caution > 0) summaryParts.push(`${basketSummary.caution} check closer`);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Progressive Counter Visit Bar: shown automatically once 2+ packs exist in visit */}
      {basketItems.length >= 2 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 t-sm"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="num-tabular" style={{ color: "var(--ink)" }}>
            <strong>Counter visit ({basketSummary.total} checked):</strong>{" "}
            {summaryParts.join(", ")}.
          </div>
          <button
            type="button"
            onClick={onOpenSlip}
            className="cursor-pointer font-semibold hover:underline"
            style={{ color: "var(--pop)" }}
          >
            View counter proof slip →
          </button>
        </div>
      ) : (
        <div>
          <button
            type="button"
            onClick={onBackToScanner}
            className="inline-flex cursor-pointer items-center gap-1.5 t-sm font-medium hover:underline"
            style={{ color: "var(--ink-muted)" }}
          >
            <ArrowLeft className="h-4 w-4" />
            Check another pack
          </button>
        </div>
      )}

      {/* Flat Architectural Verdict Sheet */}
      <section
        className="overflow-hidden rounded-lg border"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--line)",
          borderTop: `4px solid ${accentColor}`
        }}
      >
        <div
          className="space-y-3 border-b px-6 py-5"
          style={{ backgroundColor: washBg, borderColor: "var(--line)" }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="font-display t-h2 font-semibold sm:text-[1.75rem]" style={{ color: accentColor }}>
              {report.headline}
            </h1>
            <TrustPill kind={scanTrust.kind} label={scanTrust.label} />
          </div>

          <p className="max-w-[65ch] t-body" style={{ color: "var(--ink)" }}>
            {report.summary}
          </p>

          <p className="max-w-[65ch] t-sm" style={{ color: "var(--ink-muted)" }}>
            <strong>Scope limit:</strong> Proves printed label records against NAFDAC or OpenFDA data, not
            chemical tablet contents. Always check the tamper seal and expiry crimp.
          </p>

          {isInstantCounterDemo && (
            <p
              className="max-w-[65ch] rounded-md border px-3 py-2 t-sm"
              style={{
                borderColor: "var(--line)",
                backgroundColor: "var(--surface)",
                color: "var(--ink-muted)"
              }}
            >
              <strong style={{ color: "var(--ink)" }}>Instant counter demo.</strong> These four packs
              used local registry rules so the slip loads fast. For the Firebase hybrid handoff, scan one
              real pack photo (or open Judge → Offline 0 KB / Cloud), then tap{" "}
              <strong style={{ color: "var(--ink)" }}>Check live recalls</strong> to show{" "}
              <strong style={{ color: "var(--ink)" }}>Live recall check · Cloud</strong> on the default
              path.
            </p>
          )}
        </div>

        <div className="space-y-6 p-6">
          {/* Glare Cloud Clarity Helper (only when local OCR hit low confidence) */}
          {canEscalateToCloud &&
            (report.verdict === "FORMAT_INVALID" || !report.normalizedReg.normalized) &&
            onEscalateToCloud && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b pb-4 t-sm"
                style={{ borderColor: "var(--line)" }}
              >
                <span style={{ color: "var(--ink-muted)" }}>
                  Foil glare or tiny print hid digits offline. Escalate this single frame to Cloud Vision?
                </span>
                <button
                  type="button"
                  onClick={onEscalateToCloud}
                  disabled={escalating}
                  className="cursor-pointer font-semibold underline disabled:opacity-50"
                  style={{ color: "var(--cloud)" }}
                >
                  {escalating ? "Re-scanning in cloud..." : "Re-scan frame with cloud clarity →"}
                </button>
              </div>
            )}

          {/* Side-by-Side Hairline Comparison */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2.5 t-body">
              <h2
                className="border-b pb-2 t-sm font-semibold"
                style={{ borderColor: "var(--line)", color: "var(--ink-muted)" }}
              >
                Printed on box
              </h2>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Product:{" "}
                </span>
                <strong style={{ color: "var(--ink)" }}>
                  {extraction.brandName || "Not printed"}
                </strong>
              </div>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Active ingredients:{" "}
                </span>
                <span style={{ color: "var(--ink)" }}>
                  {extraction.genericIngredients.join(", ") || "Not extracted"}
                </span>
              </div>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Registration no.:{" "}
                </span>
                <strong className="num-tabular" style={{ color: "var(--ink)" }}>
                  {report.normalizedReg.normalized || extraction.nafdacRegNumber || "Missing"}
                </strong>
              </div>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Expiry and batch:{" "}
                </span>
                <span className="num-tabular" style={{ color: "var(--ink)" }}>
                  {extraction.expiryDate || "Not readable"}
                  {extraction.batchNumber ? ` (Batch ${extraction.batchNumber})` : ""}
                </span>
              </div>
            </div>

            <div
              className="space-y-2.5 t-body sm:border-l sm:pl-6"
              style={{ borderColor: "var(--line)" }}
            >
              <h2
                className="border-b pb-2 t-sm font-semibold"
                style={{ borderColor: "var(--line)", color: "var(--ink-muted)" }}
              >
                Official NAFDAC / OpenFDA record
              </h2>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Registered product:{" "}
                </span>
                <strong style={{ color: "var(--ink)" }}>
                  {report.matchedRecord?.brandName ?? "No offline match"}
                </strong>
              </div>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Registered actives:{" "}
                </span>
                <span style={{ color: "var(--ink)" }}>
                  {report.matchedRecord?.genericIngredients.join(", ") ?? "Verify online on Greenbook"}
                </span>
              </div>
              <div>
                <span className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  Result:{" "}
                </span>
                <strong style={{ color: accentColor }}>{formatVerdictLabel(report.verdict)}</strong>
              </div>
              {report.matchedRecord && (
                <div>
                  <a
                    href={report.matchedRecord.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 t-sm font-semibold underline"
                    style={{ color: "var(--pop)" }}
                  >
                    Inspect{" "}
                    {report.matchedRecord.registry === "NAFDAC_GREENBOOK"
                      ? "NAFDAC Greenbook"
                      : "OpenFDA"}{" "}
                    source
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Judge Mode Technical Internals (Hidden by default from shoppers) */}
          {showTechnicalChecks && (
            <div className="space-y-3 border-t pt-5" style={{ borderColor: "var(--line)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="t-sm font-semibold" style={{ color: "var(--ink-muted)" }}>
                  Deterministic checks ({report.checks.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setJsonOpen((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 t-sm font-semibold hover:underline"
                  style={{ color: "var(--pop)" }}
                >
                  {jsonOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  {jsonOpen ? "Hide raw JSON" : "Show raw JSON"}
                </button>
              </div>

              <div className="divide-y border-y t-sm" style={{ borderColor: "var(--line)" }}>
                {report.checks.map((chk) => (
                  <div key={chk.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                    <div>
                      <strong style={{ color: "var(--ink)" }}>{chk.label}: </strong>
                      <span style={{ color: "var(--ink-muted)" }}>{chk.detail}</span>
                    </div>
                    <span
                      className="font-semibold"
                      style={{
                        color:
                          chk.status === "FAIL"
                            ? "var(--danger)"
                            : chk.status === "PASS"
                              ? "var(--ok)"
                              : "var(--warn)"
                      }}
                    >
                      {chk.status} ({chk.provenance})
                    </span>
                  </div>
                ))}
              </div>

              {report.aiObservations.length > 0 && (
                <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
                  <strong>Unverified visual notes: </strong>
                  {report.aiObservations.map((o) => o.detail).join(". ")}
                </div>
              )}

              {jsonOpen && (
                <pre
                  className="num-tabular max-h-60 overflow-auto rounded-lg p-3.5 t-sm"
                  style={{ backgroundColor: "var(--wash)", color: "var(--ink)" }}
                >
                  {JSON.stringify(extraction, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* Single Primary CTA + Calm Typographic Secondary Links */}
          <div
            className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-5"
            style={{ borderColor: "var(--line)" }}
          >
            <button
              type="button"
              onClick={onBackToScanner}
              className="nc-btn-primary nc-ui-shift cursor-pointer px-5 py-2.5 t-body"
            >
              Check another pack
            </button>
            <button
              type="button"
              onClick={onOpenPrivateGuard}
              className="cursor-pointer t-body font-medium hover:underline"
              style={{ color: "var(--ink)" }}
            >
              Check against My meds
            </button>
            <button
              type="button"
              onClick={onCheckRecalls}
              disabled={checkingRecalls}
              className="cursor-pointer t-body font-medium hover:underline disabled:opacity-50"
              style={{ color: "var(--pop)" }}
            >
              {checkingRecalls
                ? "Checking live recalls..."
                : recallOutput
                  ? "Re-check live recalls"
                  : "Check live recalls"}
            </button>
            <button
              type="button"
              onClick={onDraftReport}
              className="cursor-pointer t-body font-medium hover:underline"
              style={{ color: "var(--ink-muted)" }}
            >
              Counter slip and NAFDAC alert
            </button>
            {!report.labelMatchesRegistry && (
              <button
                type="button"
                onClick={onOpenPharmacyFallback}
                className="cursor-pointer t-sm font-medium hover:underline"
                style={{ color: "var(--ink-muted)" }}
              >
                Pack failed? Find a licensed pharmacy →
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Default-Path Live Hybrid Recall Check Inline */}
      <RecallGrounding
        output={recallOutput}
        loading={checkingRecalls}
        activePackTitle={`${extraction.brandName || "Pack"} (${report.normalizedReg.normalized || "No NRN"})`}
      />
    </div>
  );
}
