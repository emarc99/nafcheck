import type { RegNormalizationResult } from "../types/verification";

const INGREDIENT_ALIASES: Record<string, string> = {
  acetaminophen: "paracetamol",
  apap: "paracetamol",
  amoxycillin: "amoxicillin",
  "clavulanic acid": "clavulanic acid",
  clavulanate: "clavulanic acid",
  "potassium clavulanate": "clavulanic acid",
  chlorphenamine: "chlorpheniramine",
  aciclovir: "acyclovir",
  coartem: "artemether/lumefantrine",
  lonart: "artemether/lumefantrine",
  cyanocobalamin: "vitamin b12",
  hemoglobin: "haemoglobin",
  "vitamin b 12": "vitamin b12"
};

const SALT_SUFFIXES = [
  "hydrochloride",
  "trihydrate",
  "dihydrate",
  "monohydrate",
  "anhydrous",
  "stearate",
  "estolate",
  "ethylsuccinate",
  "bp",
  "usp",
  "tablets",
  "tablet",
  "capsules",
  "capsule",
  "syrup",
  "sodium",
  "potassium",
  "calcium",
  "maleate",
  "tartrate",
  "succinate",
  "fumarate",
  "besylate",
  "mesylate",
  "sulfate",
  "sulphate",
  "phosphate",
  "citrate",
  "acetate"
];

function applyNumericOcrFix(segment: string, corrections: string[], label: string): string {
  const map: Record<string, string> = { O: "0", I: "1", L: "1", S: "5", Z: "2" };
  let out = "";
  let changed = false;
  for (const ch of segment) {
    if (map[ch]) {
      out += map[ch];
      changed = true;
    } else {
      out += ch;
    }
  }
  if (changed) {
    corrections.push(`Normalized OCR letter/digit lookalikes in ${label} (${segment} -> ${out})`);
  }
  return out;
}

export function normalizeRegNumber(rawInput: string): RegNormalizationResult {
  const original = String(rawInput ?? "").trim();
  const corrections: string[] = [];

  if (!original) {
    return { original: "", normalized: "", corrections: [] };
  }

  let working = original.toUpperCase();
  const prefixStrip = working.replace(
    /^(NAFDAC\s*(REG\.?\s*NO\.?|NRN|NO\.?)?|REG\.?\s*NO\.?|NRN|NDC)\s*[:#-]?\s*/i,
    ""
  );
  if (prefixStrip !== working) {
    corrections.push("Stripped registry label prefix");
    working = prefixStrip;
  }

  working = working.replace(/\s+/g, "").replace(/[._]/g, "-");

  // Detect probable US NDC (digits / 4-5 chars - 3-4 chars [- 1-2 chars])
  const parts = working.split("-").filter(Boolean);
  if (parts.length >= 2 && parts[0].length >= 4 && !/^[A-Z]\d{1,2}$/.test(parts[0])) {
    const fixedParts = parts.map((p, idx) =>
      /^[0-9OILSZ]{2,5}$/.test(p) ? applyNumericOcrFix(p, corrections, `NDC segment ${idx + 1}`) : p
    );
    return {
      original,
      normalized: fixedParts.join("-"),
      corrections
    };
  }

  // Missing hyphen on NAFDAC reg number (e.g., B40262, A11100261, 049927, O49927)
  let candidate = working;
  if (!candidate.includes("-")) {
    const match3 = candidate.match(/^([A-Z]\d{2})([0-9OILSZ]{4,6}[A-Z]?)$/);
    const match2 = candidate.match(/^([A-Z0OILSZ]\d)([0-9OILSZ]{4,6}[A-Z]?)$/);
    const m = match3 ?? match2;
    if (m) {
      candidate = `${m[1]}-${m[2]}`;
      corrections.push(`Inserted missing hyphen (${working} -> ${candidate})`);
    }
  }

  const dashIdx = candidate.indexOf("-");
  if (dashIdx > 0) {
    let prefix = candidate.slice(0, dashIdx);
    const suffix = candidate.slice(dashIdx + 1);

    // Fix O->0 in leading numeric prefix like O4 -> 04, keep A4/B4/A11 intact
    if (/^[OILSZ]\d$/.test(prefix)) {
      prefix = applyNumericOcrFix(prefix, corrections, "prefix");
    } else if (/^[A-Z][OILSZ]+$/.test(prefix)) {
      prefix = prefix[0] + applyNumericOcrFix(prefix.slice(1), corrections, "prefix digits");
    }

    // Preserve optional single trailing batch letter if suffix has 4+ digits + 1 letter like 1234A
    let normalizedSuffix = suffix;
    const trailingLetterMatch = suffix.match(/^([0-9OILSZ]{4,6})([A-Z])$/);
    if (trailingLetterMatch && !["O", "I", "L", "S", "Z"].includes(trailingLetterMatch[2])) {
      normalizedSuffix =
        applyNumericOcrFix(trailingLetterMatch[1], corrections, "number body") + trailingLetterMatch[2];
    } else {
      normalizedSuffix = applyNumericOcrFix(suffix, corrections, "number body");
    }

    candidate = `${prefix}-${normalizedSuffix}`;
  }

  return {
    original,
    normalized: candidate,
    corrections
  };
}

export interface RegFormatValidation {
  valid: boolean;
  registryType: "NAFDAC" | "US_NDC" | "INVALID";
  categoryHint: string;
  prefixCategoryMismatch: boolean;
  warning: string | null;
}

export function validateRegFormat(normalized: string): RegFormatValidation {
  if (!normalized) {
    return {
      valid: false,
      registryType: "INVALID",
      categoryHint: "Missing registration number",
      prefixCategoryMismatch: false,
      warning: "No NAFDAC registration number or US NDC was detected."
    };
  }

  if (/^\d{4,5}-\d{3,4}(-\d{1,2})?$/.test(normalized)) {
    return {
      valid: true,
      registryType: "US_NDC",
      categoryHint: "US FDA National Drug Code (NDC)",
      prefixCategoryMismatch: false,
      warning: null
    };
  }

  const nafdacMatch = normalized.match(/^([A-Z]\d{1,2}|\d{2})-(\d{4,6}[A-Z]?)$/);
  if (!nafdacMatch) {
    return {
      valid: false,
      registryType: "INVALID",
      categoryHint: "Unrecognized format",
      prefixCategoryMismatch: false,
      warning: `"${normalized}" does not match valid NAFDAC (e.g. 04-9927, B4-0262, A11-100344) or US NDC patterns.`
    };
  }

  const prefix = nafdacMatch[1];

  if (/^(01|A1|B1|C1|D1|02|A2|B2)$/.test(prefix)) {
    return {
      valid: true,
      registryType: "NAFDAC",
      categoryHint: "Food / Bottled Water / Cosmetic category prefix",
      prefixCategoryMismatch: true,
      warning: `Prefix "${prefix}" in NAFDAC number "${normalized}" corresponds to Food/Water/Cosmetics, NOT orthodox human pharmaceuticals (04/A4/B4/A11).`
    };
  }

  if (/^(07|A7|B7)$/.test(prefix)) {
    return {
      valid: true,
      registryType: "NAFDAC",
      categoryHint: "Herbal / Nutraceutical Listing (not full orthodox drug dossier)",
      prefixCategoryMismatch: false,
      warning: `Prefix "${prefix}" indicates a listed herbal/nutraceutical product rather than an orthodox prescription/OTC drug.`
    };
  }

  return {
    valid: true,
    registryType: "NAFDAC",
    categoryHint: "Human Pharmaceutical / Drug Prefix",
    prefixCategoryMismatch: false,
    warning: null
  };
}

const MONTH_MAP: Record<string, number> = {
  JAN: 0,
  FEB: 1,
  MAR: 2,
  APR: 3,
  MAY: 4,
  JUN: 5,
  JUL: 6,
  AUG: 7,
  SEP: 8,
  SEPT: 8,
  OCT: 9,
  NOV: 10,
  DEC: 11
};

export function parsePackDate(raw?: string, boundary: "start" | "end" = "end"): Date | null {
  const s = String(raw ?? "").trim().toUpperCase();
  if (!s) return null;

  // YYYY-MM-DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;
    return new Date(Date.UTC(year, month, day, boundary === "end" ? 23 : 0, 59, 59));
  }

  // DD/MM/YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    const year = Number(m[3]);
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;
    return new Date(Date.UTC(year, month, day, boundary === "end" ? 23 : 0, 59, 59));
  }

  // MM/YYYY, MM-YYYY, MM.YYYY, or MM YYYY
  m = s.match(/^(\d{1,2})[\s./-]+(\d{4})$/);
  if (m) {
    const month = Number(m[1]) - 1;
    const year = Number(m[2]);
    if (month < 0 || month > 11) return null;
    return boundary === "end"
      ? new Date(Date.UTC(year, month + 1, 0, 23, 59, 59))
      : new Date(Date.UTC(year, month, 1, 0, 0, 0));
  }

  // YYYY-MM, YYYY/MM, YYYY.MM, or YYYY MM
  m = s.match(/^(\d{4})[\s./-]+(\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    if (month < 0 || month > 11) return null;
    return boundary === "end"
      ? new Date(Date.UTC(year, month + 1, 0, 23, 59, 59))
      : new Date(Date.UTC(year, month, 1, 0, 0, 0));
  }

  // MMM YYYY or MMM-YYYY or MMM/YY
  m = s.match(/^([A-Z]{3,4})[\s/-]+(\d{2,4})$/);
  if (m && MONTH_MAP[m[1]] !== undefined) {
    const month = MONTH_MAP[m[1]];
    const rawYear = Number(m[2]);
    const year = m[2].length === 2 ? 2000 + rawYear : rawYear;
    return boundary === "end"
      ? new Date(Date.UTC(year, month + 1, 0, 23, 59, 59))
      : new Date(Date.UTC(year, month, 1, 0, 0, 0));
  }

  return null;
}

export interface DateEvaluationResult {
  valid: boolean;
  expired: boolean;
  expiringSoon: boolean;
  impossibleOrder: boolean;
  implausibleShelfLife: boolean;
  parsedMfg: string | null;
  parsedExp: string | null;
  message: string;
}

export function evaluateDates(
  mfgRaw?: string,
  expRaw?: string,
  now: Date = new Date()
): DateEvaluationResult {
  const mfg = parsePackDate(mfgRaw, "start");
  const exp = parsePackDate(expRaw, "end");

  if (!exp) {
    return {
      valid: false,
      expired: false,
      expiringSoon: false,
      impossibleOrder: false,
      implausibleShelfLife: false,
      parsedMfg: mfg ? mfg.toISOString().slice(0, 10) : null,
      parsedExp: null,
      message: expRaw
        ? `Could not parse expiry date "${expRaw}". Inspect the physical foil/carton stamp carefully.`
        : "Expiry date was not extracted. Inspect printed expiry before use."
    };
  }

  const msRemaining = exp.getTime() - now.getTime();
  const expired = msRemaining < 0;
  const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
  const expiringSoon = !expired && msRemaining <= 30 * 24 * 60 * 60 * 1000;
  const impossibleOrder = Boolean(mfg && mfg.getTime() > exp.getTime());
  const yearsDiff = mfg ? (exp.getTime() - mfg.getTime()) / (1000 * 60 * 60 * 24 * 365.25) : 0;
  const implausibleShelfLife = Boolean(mfg && yearsDiff > 5.25);

  const issues: string[] = [];
  if (expired) issues.push(`Batch expired on ${exp.toISOString().slice(0, 10)}`);
  if (impossibleOrder) issues.push("Manufacturing date is later than Expiry date (impossible)");
  if (implausibleShelfLife) {
    issues.push(`Shelf life is ${yearsDiff.toFixed(1)} years (> 5-year pharmaceutical norm)`);
  }

  return {
    valid: issues.length === 0,
    expired,
    expiringSoon,
    impossibleOrder,
    implausibleShelfLife,
    parsedMfg: mfg ? mfg.toISOString().slice(0, 10) : null,
    parsedExp: exp.toISOString().slice(0, 10),
    message:
      issues.length > 0
        ? issues.join("; ")
        : expiringSoon
          ? `Batch expires soon on ${exp.toISOString().slice(0, 10)} (${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining). Inspect before purchase.`
          : `Expiry ${exp.toISOString().slice(0, 10)} is valid and within normal shelf life.`
  };
}

export function normalizeIngredient(raw: string): string {
  let clean = String(raw ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ") // strip "(Amoxicillin Trihydrate)" or "(Vitamin B12)"
    .replace(/[^a-z0-9\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const suffix of SALT_SUFFIXES) {
    clean = clean.replace(new RegExp(`\\b${suffix}\\b`, "g"), " ").replace(/\s+/g, " ").trim();
  }

  if (INGREDIENT_ALIASES[clean]) {
    return INGREDIENT_ALIASES[clean];
  }
  return clean;
}

export function compareIngredientLists(
  packIngredients: string[],
  registryIngredients: string[]
): {
  overlapCount: number;
  packNormalized: string[];
  registryNormalized: string[];
  hasMismatch: boolean;
} {
  const packNormalized = Array.from(
    new Set(packIngredients.map(normalizeIngredient).filter(Boolean))
  );
  const registryNormalized = Array.from(
    new Set(registryIngredients.map(normalizeIngredient).filter(Boolean))
  );

  if (packNormalized.length === 0 || registryNormalized.length === 0) {
    return {
      overlapCount: 0,
      packNormalized,
      registryNormalized,
      hasMismatch: false
    };
  }

  let overlapCount = 0;
  for (const p of packNormalized) {
    if (registryNormalized.some((r) => r === p || r.includes(p) || p.includes(r))) {
      overlapCount += 1;
    }
  }

  return {
    overlapCount,
    packNormalized,
    registryNormalized,
    hasMismatch: overlapCount === 0
  };
}

export function compareStrengthNumbers(packStrength: string, registryStrength: string): {
  compatible: boolean;
  detail: string;
} {
  const numsA = Array.from(new Set(String(packStrength ?? "").match(/\d+(?:\.\d+)?/g) ?? []));
  const numsB = Array.from(new Set(String(registryStrength ?? "").match(/\d+(?:\.\d+)?/g) ?? []));
  if (numsA.length === 0 || numsB.length === 0) {
    return { compatible: true, detail: "Strength digits not both present for numeric comparison." };
  }
  const shared = numsA.filter((n) => numsB.includes(n));
  if (shared.length === 0) {
    return {
      compatible: false,
      detail: `Pack strength (${packStrength}) does not match registered strength (${registryStrength}).`
    };
  }
  return {
    compatible: true,
    detail: `Strength matches registered dosage (${registryStrength}).`
  };
}

const PRODUCT_HINT_MAP: Array<[RegExp, string[]]> = [
  [/\b(lonart|coartem|amartem|co-?malaria|antimalarial|malaria|artemether|lumefantrine)\b/i, ["Artemether", "Lumefantrine"]],
  [/\b(paracetamol|acetaminophen|emcap|panadol|tylenol|zapar|p\s*&\s*b|m&b paracetamol)\b/i, ["Paracetamol"]],
  [/\b(augmentin|amoxil|amoxicillin|clavulan)\b/i, ["Amoxicillin", "Clavulanic Acid"]],
  [/\b(metrone|flagyl|metronidazole)\b/i, ["Metronidazole"]],
  [/\b(erixyn|erythromycin)\b/i, ["Erythromycin"]],
  [/\b(cipro|ciprofloxacin)\b/i, ["Ciprofloxacin"]],
  [/\b(ibuprofen|advil|motrin)\b/i, ["Ibuprofen"]],
  [/\b(piriton|chlorpheniramine)\b/i, ["Chlorpheniramine"]],
  [/\b(jucopan|hyoscine)\b/i, ["Hyoscine Butylbromide"]],
  [/\b(de-?deon|haemoglobin)\b/i, ["Haemoglobin", "Vitamin B12"]]
];

/** Maps a typed product name or active list from the counter box into comparable ingredients. */
export function inferIngredientsFromProductText(productText: string): string[] {
  const trimmed = String(productText ?? "").trim();
  if (!trimmed) return [];

  const matched = new Set<string>();
  for (const [pattern, ingredients] of PRODUCT_HINT_MAP) {
    if (pattern.test(trimmed)) {
      for (const ing of ingredients) matched.add(ing);
    }
  }
  if (matched.size > 0) {
    return Array.from(matched);
  }

  return trimmed
    .split(/[,/;+]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
