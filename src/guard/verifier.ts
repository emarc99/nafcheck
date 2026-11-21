import type {
  ForensicCheck,
  PackExtraction,
  ProvenVerificationReport,
  RegistryRecord,
  VerificationVerdict
} from "../types/verification";
import { findRecordByRegNumber, getVerifiedRegistryRecords } from "./greenbook-db";
import {
  compareIngredientLists,
  compareStrengthNumbers,
  evaluateDates,
  normalizeRegNumber,
  validateRegFormat
} from "./nafdac-rules";

export function verifyPackExtraction(
  extraction: PackExtraction,
  options?: {
    records?: RegistryRecord[];
    now?: Date;
  }
): ProvenVerificationReport {
  const now = options?.now ?? new Date();
  const records = options?.records ?? getVerifiedRegistryRecords();

  const normalizedReg = normalizeRegNumber(extraction.nafdacRegNumber);
  const format = validateRegFormat(normalizedReg.normalized);
  const dateEval = evaluateDates(extraction.manufacturingDate, extraction.expiryDate, now);
  const matchedRecord = format.valid
    ? findRecordByRegNumber(normalizedReg.normalized, records)
    : null;

  const checks: ForensicCheck[] = [];

  // Check 1: OCR normalization & format grammar
  if (normalizedReg.corrections.length > 0) {
    checks.push({
      id: "ocr-normalizer",
      label: "OCR Character Normalization",
      status: "INFO",
      detail: `Normalized "${normalizedReg.original}" to "${normalizedReg.normalized}" (${normalizedReg.corrections.join("; ")}).`,
      provenance: "CODE_VERIFIED"
    });
  }

  checks.push({
    id: "format-grammar",
    label: "Registration Prefix & Format",
    status: !format.valid || format.prefixCategoryMismatch ? "FAIL" : format.warning ? "WARN" : "PASS",
    detail: format.warning ?? `${format.categoryHint} (${normalizedReg.normalized}).`,
    provenance: "CODE_VERIFIED"
  });

  // Check 2 & 3: Registry lookup & Cloned-Number Forensics
  let clonedDetected = false;
  let inactiveRecord = false;

  if (matchedRecord) {
    checks.push({
      id: "registry-lookup",
      label: "Official Registry Match",
      status: matchedRecord.status === "Active" ? "PASS" : "WARN",
      detail: `Matched ${matchedRecord.registry} #${matchedRecord.regNumber} — ${matchedRecord.brandName} (${matchedRecord.manufacturer}, Status: ${matchedRecord.status}).`,
      provenance: "CODE_VERIFIED"
    });

    if (matchedRecord.status !== "Active") {
      inactiveRecord = true;
    }

    const ingCmp = compareIngredientLists(
      extraction.genericIngredients,
      matchedRecord.genericIngredients
    );

    if (ingCmp.hasMismatch) {
      clonedDetected = true;
      checks.push({
        id: "cloned-number-forensics",
        label: "Cloned-Number / Active Ingredient Forensics",
        status: "FAIL",
        detail: `CLONED NUMBER DETECTED: Pack claims [${extraction.genericIngredients.join(", ")}], whereas official #${matchedRecord.regNumber} is registered to ${matchedRecord.brandName} [${matchedRecord.genericIngredients.join(", ")}].`,
        provenance: "CODE_VERIFIED"
      });
    } else if (ingCmp.packNormalized.length === 0) {
      checks.push({
        id: "cloned-number-forensics",
        label: "Active Ingredient Cross-Check",
        status: "WARN",
        detail: `Official #${matchedRecord.regNumber} requires [${matchedRecord.genericIngredients.join(", ")}], but no active ingredients were extracted from the image.`,
        provenance: "CODE_VERIFIED"
      });
    } else {
      checks.push({
        id: "cloned-number-forensics",
        label: "Active Ingredient Cross-Check",
        status: "PASS",
        detail: `Extracted ingredients [${extraction.genericIngredients.join(", ")}] align with official registry record.`,
        provenance: "CODE_VERIFIED"
      });

      const strengthCmp = compareStrengthNumbers(
        extraction.dosageStrength,
        matchedRecord.strength
      );
      checks.push({
        id: "strength-check",
        label: "Dosage Strength Alignment",
        status: strengthCmp.compatible ? "PASS" : "WARN",
        detail: strengthCmp.detail,
        provenance: "CODE_VERIFIED"
      });
    }
  } else if (format.valid) {
    checks.push({
      id: "registry-lookup",
      label: "Local Verified Registry Index",
      status: "WARN",
      detail: `Number "${normalizedReg.normalized}" is syntactically valid but not inside the bundled offline Greenbook/OpenFDA subset. Confirm via live NAFDAC Greenbook or Cloud Recall check.`,
      provenance: "CODE_VERIFIED"
    });
  }

  // Check 4: Date & Shelf-life Math
  checks.push({
    id: "shelf-life-math",
    label: "Expiry & Shelf-Life Forensics",
    status: dateEval.expired || dateEval.impossibleOrder || dateEval.implausibleShelfLife
      ? "FAIL"
      : !dateEval.valid || dateEval.expiringSoon
        ? "WARN"
        : "PASS",
    detail: dateEval.message,
    provenance: "CODE_VERIFIED"
  });

  // Unverified AI packaging observations stay strictly isolated
  const aiObservations: ForensicCheck[] = (extraction.packagingAnomalies ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item, idx) => ({
      id: `ai-obs-${idx + 1}`,
      label: "Visual Packaging Observation (Unverified)",
      status: "INFO",
      detail: item,
      provenance: "AI_OBSERVATION"
    }));

  // Determine canonical Verdict cleanly
  let verdict: VerificationVerdict;
  let headline: string;
  let summary: string;

  if (clonedDetected || format.prefixCategoryMismatch) {
    verdict = "CLONED_NUMBER_SUSPECTED";
    headline = "CLONED NUMBER DETECTED — DO NOT CONSUME";
    summary = format.prefixCategoryMismatch
      ? format.warning!
      : `Registration #${matchedRecord!.regNumber} belongs to ${matchedRecord!.brandName} (${matchedRecord!.genericIngredients.join(" + ")}), NOT ${extraction.brandName || "this product"} (${extraction.genericIngredients.join(" + ") || "unlisted"}).`;
  } else if (!format.valid) {
    verdict = "FORMAT_INVALID";
    headline = "INVALID REGISTRATION NUMBER FORMAT";
    summary = format.warning ?? "Registration string failed deterministic grammar checks.";
  } else if (dateEval.expired || dateEval.impossibleOrder || dateEval.implausibleShelfLife) {
    verdict = "EXPIRED_OR_DATE_ANOMALY";
    headline = dateEval.expired
      ? "EXPIRED BATCH DETECTED"
      : "IMPOSSIBLE OR FORGED DATE STAMP";
    summary = dateEval.message;
  } else if (!matchedRecord) {
    verdict = "UNVERIFIED_NUMBER";
    headline = "VALID FORMAT — NOT IN OFFLINE SUBSET";
    summary = `Registration #${normalizedReg.normalized} passes syntax checks but is absent from the bundled ${records.length}-record NAFDAC/OpenFDA subset. Verify online on Greenbook.`;
  } else if (inactiveRecord) {
    verdict = "INACTIVE_REGISTRATION";
    headline = "INACTIVE / LEGACY GREENBOOK STATUS";
    summary = `Matched ${matchedRecord.brandName} (#${matchedRecord.regNumber}), whose public NAFDAC Greenbook status currently lists "${matchedRecord.status}". Confirm current batch renewal with NAFDAC before dispensing.`;
  } else {
    verdict = "REGISTRY_VERIFIED";
    headline = "VERIFIED BY CODE AGAINST OFFICIAL REGISTRY";
    const resolvedExpiry = dateEval.parsedExp ?? extraction.expiryDate;
    summary = resolvedExpiry
      ? `Matches active ${matchedRecord.registry === "NAFDAC_GREENBOOK" ? "NAFDAC Greenbook" : "US OpenFDA NDC"} record #${matchedRecord.regNumber} (${matchedRecord.brandName}), active ingredients align, and expiry (${resolvedExpiry}) is valid.`
      : `Matches active ${matchedRecord.registry === "NAFDAC_GREENBOOK" ? "NAFDAC Greenbook" : "US OpenFDA NDC"} record #${matchedRecord.regNumber} (${matchedRecord.brandName}) and active ingredients align; no expiry stamp was visible in frame — check the physical blister crimp before use.`;
  }

  return {
    verdict,
    isSafeToTrust: verdict === "REGISTRY_VERIFIED",
    headline,
    summary,
    normalizedReg,
    matchedRecord,
    checks,
    aiObservations,
    evaluatedAt: now.toISOString()
  };
}
