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

  if (normalizedReg.corrections.length > 0) {
    checks.push({
      id: "ocr-normalizer",
      label: "OCR character normalization",
      status: "INFO",
      detail: `Normalized "${normalizedReg.original}" to "${normalizedReg.normalized}" (${normalizedReg.corrections.join("; ")}).`,
      provenance: "CODE_VERIFIED"
    });
  }

  checks.push({
    id: "format-grammar",
    label: "Registration prefix and format",
    status: !format.valid || format.prefixCategoryMismatch ? "FAIL" : format.warning ? "WARN" : "PASS",
    detail: format.warning ?? `${format.categoryHint} (${normalizedReg.normalized}).`,
    provenance: "CODE_VERIFIED"
  });

  let clonedDetected = false;
  let inactiveRecord = false;

  if (matchedRecord) {
    checks.push({
      id: "registry-lookup",
      label: "Official registry lookup",
      status: matchedRecord.status === "Active" ? "PASS" : "WARN",
      detail: `Matched ${matchedRecord.registry} #${matchedRecord.regNumber}: ${matchedRecord.brandName} (${matchedRecord.manufacturer}, Status: ${matchedRecord.status}).`,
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
        label: "Cloned-number and ingredient cross-check",
        status: "FAIL",
        detail: `Cloned number detected: box claims [${extraction.genericIngredients.join(", ")}], whereas official #${matchedRecord.regNumber} belongs to ${matchedRecord.brandName} [${matchedRecord.genericIngredients.join(", ")}].`,
        provenance: "CODE_VERIFIED"
      });
    } else if (ingCmp.packNormalized.length === 0) {
      checks.push({
        id: "cloned-number-forensics",
        label: "Active ingredient cross-check",
        status: "WARN",
        detail: `Official #${matchedRecord.regNumber} covers [${matchedRecord.genericIngredients.join(", ")}]. Confirm this matches what is printed on the box.`,
        provenance: "CODE_VERIFIED"
      });
    } else {
      checks.push({
        id: "cloned-number-forensics",
        label: "Active ingredient cross-check",
        status: "PASS",
        detail: `Box ingredients [${extraction.genericIngredients.join(", ")}] align with official registry record.`,
        provenance: "CODE_VERIFIED"
      });

      const strengthCmp = compareStrengthNumbers(
        extraction.dosageStrength,
        matchedRecord.strength
      );
      checks.push({
        id: "strength-check",
        label: "Dosage strength check",
        status: strengthCmp.compatible ? "PASS" : "WARN",
        detail: strengthCmp.detail,
        provenance: "CODE_VERIFIED"
      });
    }
  } else if (format.valid) {
    checks.push({
      id: "registry-lookup",
      label: "Offline official registry index",
      status: "WARN",
      detail: `Number "${normalizedReg.normalized}" passes syntax checks but does not appear in the bundled offline NAFDAC/OpenFDA subset. Confirm via online Greenbook or live recalls.`,
      provenance: "CODE_VERIFIED"
    });
  }

  checks.push({
    id: "shelf-life-math",
    label: "Expiry and shelf-life check",
    status: dateEval.expired || dateEval.impossibleOrder || dateEval.implausibleShelfLife
      ? "FAIL"
      : !dateEval.valid || dateEval.expiringSoon
        ? "WARN"
        : "PASS",
    detail: dateEval.message,
    provenance: "CODE_VERIFIED"
  });

  const aiObservations: ForensicCheck[] = (extraction.packagingAnomalies ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item, idx) => ({
      id: `ai-obs-${idx + 1}`,
      label: "Visual packaging note (unverified)",
      status: "INFO",
      detail: item,
      provenance: "AI_OBSERVATION"
    }));

  let verdict: VerificationVerdict;
  let headline: string;
  let summary: string;

  if (clonedDetected || format.prefixCategoryMismatch) {
    verdict = "CLONED_NUMBER_SUSPECTED";
    headline = format.prefixCategoryMismatch
      ? "Do not buy. Food or non-drug NAFDAC prefix."
      : "Do not buy. Number exists, but belongs to a different medicine.";
    summary = format.prefixCategoryMismatch
      ? format.warning!
      : `Registration #${matchedRecord!.regNumber} belongs to ${matchedRecord!.brandName} (${matchedRecord!.genericIngredients.join(" + ")}), not ${extraction.brandName || "this product"} (${extraction.genericIngredients.join(" + ") || "unlisted"}).`;
  } else if (!format.valid) {
    verdict = "FORMAT_INVALID";
    headline = "Invalid NAFDAC registration number.";
    summary = format.warning ?? "Registration string failed deterministic format checks.";
  } else if (dateEval.expired || dateEval.impossibleOrder || dateEval.implausibleShelfLife) {
    verdict = "EXPIRED_OR_DATE_ANOMALY";
    headline = dateEval.expired
      ? "Do not buy. Expired batch."
      : "Do not buy. Impossible or forged date stamp.";
    summary = dateEval.message;
  } else if (!matchedRecord) {
    verdict = "UNVERIFIED_NUMBER";
    headline = "Check closer. Valid format, absent from local index.";
    summary = `Registration #${normalizedReg.normalized} passes format checks but is not inside the bundled ${records.length}-record NAFDAC/OpenFDA subset. Confirm online on NAFDAC Greenbook before paying.`;
  } else if (inactiveRecord) {
    verdict = "INACTIVE_REGISTRATION";
    headline = "Check closer. Greenbook licence listed as Inactive.";
    summary = `Matches ${matchedRecord.brandName} (#${matchedRecord.regNumber}), whose public NAFDAC Greenbook record currently lists "${matchedRecord.status}". Confirm renewal status with the pharmacist before paying.`;
  } else {
    verdict = "REGISTRY_VERIFIED";
    headline = "Registry match. Label matches official record.";
    const resolvedExpiry = dateEval.parsedExp ?? extraction.expiryDate;
    const registryLabel =
      matchedRecord.registry === "NAFDAC_GREENBOOK" ? "NAFDAC Greenbook" : "US OpenFDA NDC";
    summary = resolvedExpiry
      ? `Matches active ${registryLabel} record #${matchedRecord.regNumber} (${matchedRecord.brandName}), active ingredients align, and expiry (${resolvedExpiry}) is valid. Verifies printed label records only, not chemical tablet contents.`
      : `Matches active ${registryLabel} record #${matchedRecord.regNumber} (${matchedRecord.brandName}) and active ingredients align; inspect the physical tamper seal and outer expiry crimp before taking.`;
  }

  return {
    verdict,
    labelMatchesRegistry: verdict === "REGISTRY_VERIFIED",
    headline,
    summary,
    normalizedReg,
    matchedRecord,
    checks,
    aiObservations,
    evaluatedAt: now.toISOString()
  };
}
