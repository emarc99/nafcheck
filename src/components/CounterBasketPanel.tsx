import { useState } from "react";
import { Check, Copy, Download, Trash2, X } from "lucide-react";
import { formatCounterProofSlip, summarizeCounterBasket } from "../guard/counter-basket";
import { formatVerdictLabel } from "../guard/verdict-labels";
import type { CounterBasketItem } from "../types/verification";

interface CounterBasketPanelProps {
  items: CounterBasketItem[];
  activeItemId?: string | null;
  pointOfPurchase: string;
  onSelectItem: (item: CounterBasketItem) => void;
  onRemoveItem: (id: string) => void;
  onClearBasket: () => void;
  onLoadPharmacyCounterDemo: () => void;
  onCheckAnother: () => void;
}

export function CounterBasketPanel({
  items,
  activeItemId,
  pointOfPurchase,
  onSelectItem,
  onRemoveItem,
  onClearBasket,
  onLoadPharmacyCounterDemo,
  onCheckAnother
}: CounterBasketPanelProps) {
  const [copied, setCopied] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const summary = summarizeCounterBasket(items);

  const statusMeta = (() => {
    switch (summary.recommendation) {
      case "HOLD_PAYMENT":
        return {
          text: `Hold payment: ${summary.flagged} pack${summary.flagged === 1 ? "" : "s"} failed label checks`,
          color: "var(--danger)"
        };
      case "VERIFY_BEFORE_PAYING":
        return {
          text: `Check closer: ${summary.caution} pack${summary.caution === 1 ? "" : "s"} need confirmation`,
          color: "var(--warn)"
        };
      case "ALL_VERIFIED":
        return {
          text: `All ${summary.verified} pack${summary.verified === 1 ? "" : "s"} match official label records`,
          color: "var(--ok)"
        };
      default:
        return {
          text: "No packs checked in this visit yet",
          color: "var(--ink-muted)"
        };
    }
  })();

  function getVerdictInk(item: CounterBasketItem): string {
    if (item.verdict === "REGISTRY_VERIFIED") return "var(--ok)";
    if (
      item.verdict === "CLONED_NUMBER_SUSPECTED" ||
      item.verdict === "EXPIRED_OR_DATE_ANOMALY" ||
      item.verdict === "FORMAT_INVALID"
    ) {
      return "var(--danger)";
    }
    return "var(--warn)";
  }

  async function handleCopySlip() {
    if (items.length === 0) return;
    const slip = formatCounterProofSlip(items, pointOfPurchase);
    try {
      await navigator.clipboard.writeText(slip);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context; user can use Download .txt
    }
  }

  function handleDownloadSlip() {
    if (items.length === 0) return;
    const slip = formatCounterProofSlip(items, pointOfPurchase);
    const blob = new Blob([slip], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nafcheck-counter-slip.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <section className="space-y-5 lg:col-span-7">
      <div className="space-y-2">
        <h1 className="font-display t-h1 font-normal" style={{ color: "var(--ink)" }}>
          Counter proof slip
        </h1>
        <div className="t-h2 font-medium" style={{ color: statusMeta.color }}>
          {statusMeta.text}
        </div>
        <div className="flex items-center gap-2 t-sm font-medium" style={{ color: "var(--ok)" }}>
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--ok)" }}
          />
          <span>On-device slip. 0 KB uploaded. Zero personal health details included.</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div
          className="space-y-4 border-y py-8"
          style={{ borderColor: "var(--line)" }}
        >
          <p className="max-w-[58ch] t-body" style={{ color: "var(--ink-muted)" }}>
            Every pack you check during a counter visit is added here so a buyer or chemist can review
            all packs together before paying.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={onCheckAnother}
              className="nc-btn-primary nc-ui-shift cursor-pointer px-5 py-2.5 t-body"
            >
              Check a medicine pack
            </button>
            <button
              type="button"
              onClick={onLoadPharmacyCounterDemo}
              className="cursor-pointer t-body font-semibold hover:underline"
              style={{ color: "var(--pop)" }}
            >
              Try 4-pack counter visit →
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="divide-y border-y" style={{ borderColor: "var(--line)" }}>
            {items.map((item) => {
              const isSelected = activeItemId === item.id;
              const verdictInk = getVerdictInk(item);
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 py-3.5"
                  style={{
                    backgroundColor: isSelected ? "var(--wash)" : "transparent",
                    paddingLeft: isSelected ? "12px" : "0px",
                    paddingRight: isSelected ? "12px" : "0px"
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="min-w-0 flex-1 cursor-pointer space-y-1 text-left"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 t-body">
                      <span className="font-semibold" style={{ color: verdictInk }}>
                        {formatVerdictLabel(item.verdict)}
                      </span>
                      <strong style={{ color: "var(--ink)" }}>
                        {item.brandName || "Unlabeled pack"}
                      </strong>
                      <span className="num-tabular t-sm" style={{ color: "var(--ink-muted)" }}>
                        {item.normalizedReg || "Missing NAFDAC no."}
                      </span>
                    </div>
                    <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
                      {item.summary}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.brandName || "pack"} from slip`}
                    title="Remove pack"
                    className="shrink-0 cursor-pointer p-1"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <p className="t-sm" style={{ color: "var(--ink-muted)" }}>
            <strong>Note:</strong> Registry match verifies printed label records only, not chemical
            tablet contents.
          </p>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
            <button
              type="button"
              onClick={handleCopySlip}
              className="nc-btn-primary nc-ui-shift inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 t-body"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied counter slip" : "Copy slip for WhatsApp"}
            </button>

            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="cursor-pointer t-body font-medium hover:underline"
              style={{ color: "var(--ink)" }}
            >
              Show fullscreen to pharmacist
            </button>

            <button
              type="button"
              onClick={handleDownloadSlip}
              className="inline-flex cursor-pointer items-center gap-1 t-sm font-medium hover:underline"
              style={{ color: "var(--ink-muted)" }}
            >
              <Download className="h-3.5 w-3.5" />
              Save .txt
            </button>

            <button
              type="button"
              onClick={onCheckAnother}
              className="cursor-pointer t-sm font-semibold hover:underline"
              style={{ color: "var(--pop)" }}
            >
              + Check another pack
            </button>

            <button
              type="button"
              onClick={onClearBasket}
              className="inline-flex cursor-pointer items-center gap-1 t-sm hover:underline"
              style={{ color: "var(--ink-muted)" }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </>
      )}

      {/* Fullscreen Calm Pharmacist View */}
      {fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(11, 19, 21, 0.72)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Pharmacist counter summary"
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-lg border p-6"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display t-h2 font-semibold" style={{ color: "var(--ink)" }}>
                Pharmacist counter summary
              </h2>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                className="cursor-pointer p-1"
                style={{ color: "var(--ink-muted)" }}
                aria-label="Close fullscreen summary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="rounded-lg p-3.5 t-body font-semibold"
              style={{
                backgroundColor: summary.flagged > 0 ? "var(--danger-wash)" : "var(--ok-wash)",
                color: statusMeta.color
              }}
            >
              {statusMeta.text}
            </div>

            <div className="max-h-72 divide-y overflow-auto border-y" style={{ borderColor: "var(--line)" }}>
              {items.map((item) => (
                <div key={item.id} className="space-y-1 py-3 t-sm">
                  <div className="font-semibold" style={{ color: "var(--ink)" }}>
                    {item.brandName || "Unlabeled pack"} (
                    <span className="num-tabular">{item.normalizedReg || "Missing"}</span>):{" "}
                    <span style={{ color: getVerdictInk(item) }}>
                      {formatVerdictLabel(item.verdict)}
                    </span>
                  </div>
                  <div style={{ color: "var(--ink-muted)" }}>{item.summary}</div>
                </div>
              ))}
            </div>

            <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
              Zero personal health details included. Cross-checked locally against official NAFDAC
              Greenbook records.
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
