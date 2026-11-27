import type { CounterBasketItem } from "../types/verification";
import { formatVerdictLabel } from "./verdict-labels";

export type CounterBasketRecommendation =
  | "EMPTY"
  | "HOLD_PAYMENT"
  | "VERIFY_BEFORE_PAYING"
  | "ALL_VERIFIED";

export interface CounterBasketSummary {
  total: number;
  verified: number;
  flagged: number;
  caution: number;
  recommendation: CounterBasketRecommendation;
}

/** Summarizes counter basket counts and derives a deterministic purchase recommendation. */
export function summarizeCounterBasket(items: CounterBasketItem[]): CounterBasketSummary {
  let verified = 0;
  let flagged = 0;
  let caution = 0;

  for (const item of items) {
    if (item.verdict === "REGISTRY_VERIFIED") {
      verified += 1;
    } else if (
      item.verdict === "CLONED_NUMBER_SUSPECTED" ||
      item.verdict === "EXPIRED_OR_DATE_ANOMALY" ||
      item.verdict === "FORMAT_INVALID"
    ) {
      flagged += 1;
    } else {
      caution += 1;
    }
  }

  const total = items.length;
  let recommendation: CounterBasketRecommendation = "ALL_VERIFIED";
  if (total === 0) {
    recommendation = "EMPTY";
  } else if (flagged > 0) {
    recommendation = "HOLD_PAYMENT";
  } else if (caution > 0) {
    recommendation = "VERIFY_BEFORE_PAYING";
  }

  return { total, verified, flagged, caution, recommendation };
}

function getRecommendationLine(summary: CounterBasketSummary): string {
  switch (summary.recommendation) {
    case "HOLD_PAYMENT":
      return `HOLD PAYMENT: ${summary.flagged} of ${summary.total} pack${summary.total === 1 ? "" : "s"} failed label verification`;
    case "VERIFY_BEFORE_PAYING":
      return `CHECK CLOSER BEFORE PAYING: ${summary.caution} of ${summary.total} pack${summary.total === 1 ? "" : "s"} need Greenbook confirmation`;
    case "ALL_VERIFIED":
      return `ALL REGISTRY MATCH: ${summary.verified} of ${summary.total} pack${summary.total === 1 ? "" : "s"} matched active label records (verify physical seals)`;
    default:
      return "NO PACKS CHECKED YET";
  }
}

/** Formats a clean plain-text supplier/pharmacist proof slip with 0 KB personal health data. */
export function formatCounterProofSlip(
  items: CounterBasketItem[],
  pointOfPurchase?: string
): string {
  const summary = summarizeCounterBasket(items);
  const locationText = pointOfPurchase?.trim() || "Pharmacy / Retail Counter";
  const generatedAt = new Date().toISOString();

  const packLines =
    items.length > 0
      ? items.map((item, idx) => {
          const brand = item.brandName || "Unlabeled Product";
          const reg = item.normalizedReg || "Missing NRN";
          const label = formatVerdictLabel(item.verdict);
          return `${idx + 1}. ${brand} | ${reg} | ${label} | ${item.summary}`;
        })
      : ["No medicine packs checked yet."];

  return [
    "NAFCHECK COUNTER VERIFICATION SLIP",
    `Generated: ${generatedAt}`,
    `Point of Purchase: ${locationText}`,
    `Recommendation: ${getRecommendationLine(summary)}`,
    `Breakdown: ${summary.verified} Registry match, ${summary.flagged} Do not buy, ${summary.caution} Check closer`,
    "",
    "Pack Evidence:",
    ...packLines,
    "",
    "Note: Registry match verifies printed label records only, not chemical tablet contents.",
    "0 KB personal health data included. Official NAFDAC Greenbook & US OpenFDA cross-check. Report counterfeits to sf.alerts@nafdac.gov.ng"
  ].join("\n");
}
