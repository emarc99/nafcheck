import { describe, expect, it } from "vitest";
import {
  compareIngredientLists,
  evaluateDates,
  normalizeIngredient,
  normalizeRegNumber,
  parsePackDate,
  validateRegFormat
} from "../src/guard/nafdac-rules";

describe("normalizeRegNumber", () => {
  it("strips NAFDAC label prefixes and fixes numeric OCR lookalikes", () => {
    const res = normalizeRegNumber("NAFDAC Reg No: B4-O262");
    expect(res.normalized).toBe("B4-0262");
    expect(res.corrections.length).toBeGreaterThanOrEqual(2);
  });

  it("inserts missing hyphen for 2-char and 3-char NAFDAC prefixes", () => {
    expect(normalizeRegNumber("049927").normalized).toBe("04-9927");
    expect(normalizeRegNumber("A11100261").normalized).toBe("A11-100261");
    expect(normalizeRegNumber("O4-9927").normalized).toBe("04-9927");
  });

  it("normalizes US FDA NDC strings cleanly", () => {
    expect(normalizeRegNumber("NDC: 5OO9O-OOO5").normalized).toBe("50090-0005");
  });
});

describe("validateRegFormat", () => {
  it("accepts standard NAFDAC pharmaceutical prefixes and US NDC", () => {
    expect(validateRegFormat("04-9927")).toMatchObject({
      valid: true,
      registryType: "NAFDAC",
      prefixCategoryMismatch: false
    });
    expect(validateRegFormat("A11-100344")).toMatchObject({
      valid: true,
      registryType: "NAFDAC",
      prefixCategoryMismatch: false
    });
    expect(validateRegFormat("50090-0005")).toMatchObject({
      valid: true,
      registryType: "US_NDC",
      prefixCategoryMismatch: false
    });
  });

  it("flags food/water NAFDAC prefixes placed on pharmaceutical boxes", () => {
    const res = validateRegFormat("01-4821");
    expect(res.prefixCategoryMismatch).toBe(true);
    expect(res.warning).toContain("Food/Water/Cosmetics");
  });

  it("rejects malformed or empty registration strings", () => {
    expect(validateRegFormat("FAKE-99").valid).toBe(false);
    expect(validateRegFormat("").valid).toBe(false);
  });
});

describe("evaluateDates", () => {
  const fixedNow = new Date("2026-11-20T12:00:00Z");

  it("accepts valid manufacturing and future expiry dates", () => {
    const res = evaluateDates("10/2025", "10/2028", fixedNow);
    expect(res.valid).toBe(true);
    expect(res.expired).toBe(false);
    expect(res.impossibleOrder).toBe(false);
    expect(res.implausibleShelfLife).toBe(false);
  });

  it("detects expired batches", () => {
    const res = evaluateDates("06/2022", "05/2024", fixedNow);
    expect(res.valid).toBe(false);
    expect(res.expired).toBe(true);
  });

  it("detects impossible MFG > EXP ordering and implausible > 5-year shelf life", () => {
    const reversed = evaluateDates("12/2028", "01/2027", fixedNow);
    expect(reversed.valid).toBe(false);
    expect(reversed.impossibleOrder).toBe(true);

    const tooLong = evaluateDates("01/2020", "01/2029", fixedNow);
    expect(tooLong.valid).toBe(false);
    expect(tooLong.implausibleShelfLife).toBe(true);
  });

  it("parses space-separated M&B stamps and named-month De-Deon stamps cleanly", () => {
    expect(parsePackDate("12 2029", "end")?.toISOString().slice(0, 10)).toBe("2029-12-31");
    expect(parsePackDate("MAY 2026", "start")?.toISOString().slice(0, 10)).toBe("2026-05-01");
    expect(parsePackDate("APR 2029", "end")?.toISOString().slice(0, 10)).toBe("2029-04-30");
  });

  it("flags expiringSoon within 30 days on Erixyn 11/2026 and expired after Nov 30", () => {
    const nov21 = new Date("2026-11-21T12:00:00Z");
    const nearExpiry = evaluateDates("12/2023", "11/2026", nov21);
    expect(nearExpiry.valid).toBe(true);
    expect(nearExpiry.expired).toBe(false);
    expect(nearExpiry.expiringSoon).toBe(true);

    const dec12 = new Date("2026-12-12T12:00:00Z");
    const pastExpiry = evaluateDates("12/2023", "11/2026", dec12);
    expect(pastExpiry.valid).toBe(false);
    expect(pastExpiry.expired).toBe(true);
  });
});

describe("normalizeIngredient & compareIngredientLists", () => {
  it("strips parenthetical salt names and aligns British/US synonyms", () => {
    expect(normalizeIngredient("Acetaminophen")).toBe("paracetamol");
    expect(normalizeIngredient("Amoxicillin (Amoxicillin Trihydrate)")).toBe("amoxicillin");
    expect(normalizeIngredient("Chlorphenamine Maleate")).toBe("chlorpheniramine");

    const cmp = compareIngredientLists(["Acetaminophen"], ["Paracetamol"]);
    expect(cmp.overlapCount).toBe(1);
    expect(cmp.hasMismatch).toBe(false);
  });

  it("normalizes French accents, stearate/BP suffixes, and Cyanocobalamin (Vitamin B12)", () => {
    expect(normalizeIngredient("Paracétamol")).toBe("paracetamol");
    expect(normalizeIngredient("Erythromycin Stearate BP")).toBe("erythromycin");
    expect(normalizeIngredient("Cyanocobalamin (Vitamin B12)")).toBe("vitamin b12");
  });
});
