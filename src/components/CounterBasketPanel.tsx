import { useState } from "react";
import { Check, Copy, Download, ShoppingBag, Trash2, X } from "lucide-react";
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
}

export function CounterBasketPanel({
  items,
  activeItemId,
  pointOfPurchase,
  onSelectItem,
  onRemoveItem,
  onClearBasket,
  onLoadPharmacyCounterDemo
}: CounterBasketPanelProps) {
  const [copied, setCopied] = useState(false);
  const summary = summarizeCounterBasket(items);

  const summaryStyle = (() => {
    switch (summary.recommendation) {
      case "HOLD_PAYMENT":
        return {
          text: `HOLD PAYMENT · ${summary.flagged} Flagged`,
          bg: "var(--danger-soft)",
          color: "var(--danger)"
        };
      case "VERIFY_BEFORE_PAYING":
        return {
          text: `VERIFY FIRST · ${summary.caution} Caution`,
          bg: "var(--warn-soft)",
          color: "var(--warn)"
        };
      case "ALL_VERIFIED":
        return {
          text: `ALL VERIFIED · ${summary.verified} Safe`,
          bg: "var(--ok-soft)",
          color: "var(--ok)"
        };
      default:
        return {
          text: "Empty",
          bg: "var(--surface-alt)",
          color: "var(--ink-muted)"
        };
    }
  })();

  function getVerdictStyle(item: CounterBasketItem): { bg: string; color: string } {
    if (item.verdict === "REGISTRY_VERIFIED") {
      return { bg: "var(--ok-soft)", color: "var(--ok)" };
    }
    if (
      item.verdict === "CLONED_NUMBER_SUSPECTED" ||
      item.verdict === "EXPIRED_OR_DATE_ANOMALY" ||
      item.verdict === "FORMAT_INVALID"
    ) {
      return { bg: "var(--danger-soft)", color: "var(--danger)" };
    }
    return { bg: "var(--warn-soft)", color: "var(--warn)" };
  }

  async function handleCopySlip() {
    if (items.length === 0) return;
    const slip = formatCounterProofSlip(items, pointOfPurchase);
    try {
      await navigator.clipboard.writeText(slip);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback handled by Download .txt button if clipboard API is blocked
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
    <section className="nc-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className="flex items-center gap-1.5 text-sm font-semibold tracking-tight"
          style={{ color: "var(--ink)" }}
        >
          <ShoppingBag className="h-4 w-4" style={{ color: "var(--pop)" }} />
          Counter Check Basket
        </h2>
        <span
          className="rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-semibold"
          style={{ background: summaryStyle.bg, color: summaryStyle.color }}
        >
          {summaryStyle.text}
        </span>
      </div>

      {items.length === 0 ? (
        <div
          className="mt-3 rounded-xl p-3.5 text-xs"
          style={{ background: "var(--surface-alt)", border: "1px dashed var(--line)" }}
        >
          <p className="leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            Every pack you scan or verify logs here into one counter slip — built for checking
            multiple medicines at a pharmacy or supermarket counter before paying.
          </p>
          <button
            type="button"
            onClick={onLoadPharmacyCounterDemo}
            className="nc-btn-primary mt-3 inline-flex w-full cursor-pointer items-center justify-center px-3.5 py-2 text-xs"
          >
            Load 4-Pack Pharmacy Counter Demo
          </button>
        </div>
      ) : (
        <>
          <div
            className="mt-2 flex items-center justify-between gap-2 text-[11px]"
            style={{ color: "var(--ink-muted)" }}
          >
            <span>
              {summary.verified} Verified · {summary.flagged} Flagged · {summary.caution} Caution
            </span>
            <button
              type="button"
              onClick={onLoadPharmacyCounterDemo}
              className="cursor-pointer font-semibold underline"
              style={{ color: "var(--pop)" }}
            >
              Load 4-Pack Pharmacy Counter Demo
            </button>
          </div>

          <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
            {items.map((item) => {
              const isSelected = activeItemId === item.id;
              const badgeStyle = getVerdictStyle(item);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors"
                  style={{
                    background: isSelected ? "var(--pop-soft)" : "var(--surface-alt)",
                    border: `1px solid ${isSelected ? "var(--pop)" : "var(--line)"}`
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold" style={{ color: "var(--ink)" }}>
                        {item.brandName || "Unlabeled Pack"}
                      </div>
                      <div
                        className="truncate font-mono-code text-[11px]"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {item.normalizedReg || "Missing NRN"}
                      </div>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 font-mono-code text-[10px] font-semibold"
                      style={{ background: badgeStyle.bg, color: badgeStyle.color }}
                    >
                      {formatVerdictLabel(item.verdict)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.brandName || "pack"} from basket`}
                    title="Remove from basket"
                    className="shrink-0 cursor-pointer rounded-full p-1 transition-colors"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div
            className="mt-3 flex flex-wrap items-center gap-1.5 pt-3"
            style={{ borderTop: "1px solid var(--line)" }}
          >
            <button
              type="button"
              onClick={handleCopySlip}
              className="nc-btn-primary inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 py-2 text-xs"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied Proof Slip" : "Copy Pharmacist Proof Slip"}
            </button>

            <button
              type="button"
              onClick={handleDownloadSlip}
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1 px-3 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Download .txt
            </button>

            <button
              type="button"
              onClick={onClearBasket}
              aria-label="Clear counter basket"
              title="Clear counter basket"
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2.5 py-2 text-xs"
              style={{ color: "var(--ink-muted)" }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </>
      )}
    </section>
  );
}
