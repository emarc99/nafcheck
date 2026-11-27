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

  const summaryBadge = (() => {
    switch (summary.recommendation) {
      case "HOLD_PAYMENT":
        return {
          text: `HOLD PAYMENT · ${summary.flagged} Flagged`,
          cls: "bg-[#E60023] text-white"
        };
      case "VERIFY_BEFORE_PAYING":
        return {
          text: `VERIFY FIRST · ${summary.caution} Caution`,
          cls: "bg-amber-500 text-white"
        };
      case "ALL_VERIFIED":
        return {
          text: `ALL VERIFIED · ${summary.verified} Safe`,
          cls: "bg-[#00B85C] text-white"
        };
      default:
        return {
          text: "Empty",
          cls: "bg-slate-100 text-slate-600"
        };
    }
  })();

  function getVerdictBadgeCls(item: CounterBasketItem): string {
    if (item.verdict === "REGISTRY_VERIFIED") {
      return "border-[#00B85C]/30 bg-[#ECFDF5] text-[#065F46]";
    }
    if (
      item.verdict === "CLONED_NUMBER_SUSPECTED" ||
      item.verdict === "EXPIRED_OR_DATE_ANOMALY" ||
      item.verdict === "FORMAT_INVALID"
    ) {
      return "border-red-200 bg-red-50 text-[#E60023]";
    }
    return "border-amber-200 bg-amber-50 text-amber-900";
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
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
          <ShoppingBag className="h-4 w-4 text-[#0038FF]" />
          Counter Check Basket
        </h2>
        <span className={`rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-bold ${summaryBadge.cls}`}>
          {summaryBadge.text}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-3.5 text-xs">
          <p className="leading-relaxed text-slate-600">
            Every pack you scan or verify logs here into one counter slip — built for checking
            multiple medicines at a pharmacy or supermarket counter before paying.
          </p>
          <button
            type="button"
            onClick={onLoadPharmacyCounterDemo}
            className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-[#0038FF] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC]"
          >
            Load 4-Pack Pharmacy Counter Demo
          </button>
        </div>
      ) : (
        <>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {summary.verified} Verified · {summary.flagged} Flagged · {summary.caution} Caution
            </span>
            <button
              type="button"
              onClick={onLoadPharmacyCounterDemo}
              className="font-semibold text-[#0038FF] underline hover:text-[#0029CC]"
            >
              Load 4-Pack Pharmacy Counter Demo
            </button>
          </div>

          <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
            {items.map((item) => {
              const isSelected = activeItemId === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                    isSelected
                      ? "border-[#0038FF] bg-blue-50/50"
                      : "border-slate-200 bg-[#F8FAFC] hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#09090B]">
                        {item.brandName || "Unlabeled Pack"}
                      </div>
                      <div className="truncate font-mono-code text-[11px] text-slate-500">
                        {item.normalizedReg || "Missing NRN"}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${getVerdictBadgeCls(item)}`}
                    >
                      {formatVerdictLabel(item.verdict)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.brandName || "pack"} from basket`}
                    title="Remove from basket"
                    className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-[#09090B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleCopySlip}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#0038FF]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied Proof Slip" : "Copy Pharmacist Proof Slip"}
            </button>

            <button
              type="button"
              onClick={handleDownloadSlip}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download .txt
            </button>

            <button
              type="button"
              onClick={onClearBasket}
              aria-label="Clear counter basket"
              title="Clear counter basket"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-red-300 hover:bg-red-50 hover:text-[#E60023]"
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
