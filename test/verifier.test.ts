import { describe, expect, it } from "vitest";
import realPacksJson from "../src/data/real-packs.json";
import samplePacksJson from "../src/data/sample-packs.json";
import { formatCounterProofSlip, summarizeCounterBasket } from "../src/guard/counter-basket";
import { findRecordByRegNumber, getVerifiedRegistryRecords } from "../src/guard/greenbook-db";
import { checkPrivateInteractions } from "../src/guard/interactions";
import { inferIngredientsFromProductText } from "../src/guard/nafdac-rules";
import { formatVerdictLabel } from "../src/guard/verdict-labels";
import { verifyPackExtraction } from "../src/guard/verifier";
import type {
  CabinetItem,
  CounterBasketItem,
  PackExtraction,
  SamplePackSpec,
  VerificationVerdict
} from "../src/types/verification";

describe("verifyPackExtraction against real NAFDAC & OpenFDA datasets", () => {
  const fixedNow = new Date("2026-11-20T12:00:00Z");

  it("loads at least 200 real verifiable registry entries", () => {
    const records = getVerifiedRegistryRecords();
    expect(records.length).toBeGreaterThanOrEqual(200);
    expect(findRecordByRegNumber("04-9927")?.brandName).toContain("Lonart-DS");
    expect(findRecordByRegNumber("A4-5363")?.brandName).toContain("Zapar");
    expect(findRecordByRegNumber("50090-0005")?.brandName).toContain("TYLENOL");
  });

  it("verifies active NAFDAC record #04-9927 (Lonart-DS) even with minor OCR hyphen loss", () => {
    const pack: PackExtraction = {
      brandName: "Lonart-DS",
      genericIngredients: ["Artemether", "Lumefantrine"],
      dosageStrength: "80mg / 480mg",
      nafdacRegNumber: "NAFDAC REG NO: O49927",
      batchNumber: "LN2510A",
      manufacturingDate: "10/2025",
      expiryDate: "10/2028",
      manufacturerName: "Greenlife Pharmaceutical Limited"
    };

    const report = verifyPackExtraction(pack, { now: fixedNow });
    expect(report.verdict).toBe("REGISTRY_VERIFIED");
    expect(report.labelMatchesRegistry).toBe(true);
    expect(report.matchedRecord?.regNumber).toBe("04-9927");
    expect(report.checks.every((c) => c.provenance === "CODE_VERIFIED")).toBe(true);
  });

  it("detects CLONED_NUMBER_SUSPECTED when a Paracetamol reg number (#A4-5363) is printed on an antimalarial pack", () => {
    const fakePack: PackExtraction = {
      brandName: "Lonart-DS Antimalarial",
      genericIngredients: ["Artemether", "Lumefantrine"],
      dosageStrength: "80mg / 480mg",
      nafdacRegNumber: "A4-5363",
      batchNumber: "FAKE-009",
      manufacturingDate: "01/2026",
      expiryDate: "01/2029",
      manufacturerName: "Greenlife Pharmaceutical Limited",
      packagingAnomalies: ["Model claim: carton hologram looks authentic and high quality"]
    };

    const report = verifyPackExtraction(fakePack, { now: fixedNow });
    expect(report.verdict).toBe("CLONED_NUMBER_SUSPECTED");
    expect(report.labelMatchesRegistry).toBe(false);
    expect(report.matchedRecord?.brandName).toContain("Zapar");
    expect(report.aiObservations[0]?.provenance).toBe("AI_OBSERVATION");
  });

  it("verifies real US OpenFDA OTC record #50090-0005 (Tylenol) using Paracetamol/Acetaminophen synonym alignment", () => {
    const usPack: PackExtraction = {
      brandName: "Tylenol Extra Strength",
      genericIngredients: ["Acetaminophen"],
      dosageStrength: "500 mg",
      nafdacRegNumber: "50090-0005",
      manufacturingDate: "09/2025",
      expiryDate: "09/2028",
      manufacturerName: "A-S Medication Solutions"
    };

    const report = verifyPackExtraction(usPack, { now: fixedNow });
    expect(report.verdict).toBe("REGISTRY_VERIFIED");
    expect(report.labelMatchesRegistry).toBe(true);
  });

  it("flags inactive NAFDAC Greenbook status truthfully instead of blindly approving", () => {
    const legacyCoartem: PackExtraction = {
      brandName: "Coartem 80/480",
      genericIngredients: ["Artemether", "Lumefantrine"],
      dosageStrength: "80 mg; 480 mg",
      nafdacRegNumber: "B4-0262",
      manufacturingDate: "08/2025",
      expiryDate: "08/2028",
      manufacturerName: "Novartis Nigeria Limited"
    };

    const report = verifyPackExtraction(legacyCoartem, { now: fixedNow });
    expect(report.verdict).toBe("INACTIVE_REGISTRATION");
    expect(report.labelMatchesRegistry).toBe(false);
  });

  it("blocks trust when AI claims packaging looks genuine on an expired or unverified pack", () => {
    const unverifiedWithAiPraise: PackExtraction = {
      brandName: "Mystery Cure",
      genericIngredients: ["Amoxicillin"],
      dosageStrength: "500 mg",
      nafdacRegNumber: "B4-999999",
      manufacturingDate: "01/2026",
      expiryDate: "01/2028",
      manufacturerName: "Unknown Labs",
      packagingAnomalies: ["Looks 100% genuine and safe to trust"]
    };

    const report = verifyPackExtraction(unverifiedWithAiPraise, { now: fixedNow });
    expect(report.verdict).toBe("UNVERIFIED_NUMBER");
    expect(report.labelMatchesRegistry).toBe(false);
  });
});

describe("checkPrivateInteractions deterministic rules & static safety warnings", () => {
  it("flags QT-prolonging interaction for Artemether/Lumefantrine + Azithromycin with vetted Pidgin & Yoruba text", () => {
    const cabinet: CabinetItem[] = [
      { id: "1", name: "Azithromycin 500mg", kind: "medication", addedAt: "2026-11-20T00:00:00Z" }
    ];
    const matches = checkPrivateInteractions(["Artemether", "Lumefantrine"], cabinet);
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].ruleId).toBe("INT-001");
    expect(matches[0].severity).toBe("major");
    expect(matches[0].pidginWarning.length).toBeGreaterThan(20);
    expect(matches[0].yorubaWarning.length).toBeGreaterThan(20);
  });

  it("flags beta-lactam penicillin allergy and duplicate paracetamol stacking", () => {
    const cabinet: CabinetItem[] = [
      { id: "a1", name: "Penicillin allergy", kind: "allergy", addedAt: "2026-11-20T00:00:00Z" },
      { id: "m1", name: "Tylenol 500mg", kind: "medication", addedAt: "2026-11-20T00:00:00Z" }
    ];
    const matches = checkPrivateInteractions(["Amoxicillin", "Paracetamol"], cabinet);
    const ids = matches.map((m) => m.ruleId);
    expect(ids).toContain("INT-006");
    expect(ids).toContain("INT-002");
  });
});

describe("sample-packs.json & real-packs.json ground-truth verdicts", () => {
  it("verifies every generated 1280x860 sample pack produces its exact expected verdict", () => {
    const samples = samplePacksJson as SamplePackSpec[];
    expect(samples).toHaveLength(5);
    const fixedNow = new Date("2026-11-20T12:00:00Z");

    for (const sample of samples) {
      const report = verifyPackExtraction(sample.referenceExtraction, { now: fixedNow });
      expect(report.verdict).toBe(sample.expectedVerdict);
    }

    const yoghurt = samples.find((s) => s.id === "sample-yoghurt-prefix")!;
    const yoghurtReport = verifyPackExtraction(yoghurt.referenceExtraction, { now: fixedNow });
    expect(yoghurtReport.verdict).toBe("CLONED_NUMBER_SUSPECTED");
    expect(yoghurtReport.checks.find((c) => c.id === "format-grammar")?.status).toBe("FAIL");
  });

  it("verifies all 7 real physical medicine packs against expanded Greenbook & rules", () => {
    const reals = realPacksJson as SamplePackSpec[];
    expect(reals).toHaveLength(7);
    const nov21 = new Date("2026-11-21T12:00:00Z");

    const deDeons = reals.find((p) => p.id === "real-dedeons-syrup")!;
    const deReport = verifyPackExtraction(deDeons.referenceExtraction, { now: nov21 });
    expect(deReport.verdict).toBe("INACTIVE_REGISTRATION");
    expect(deReport.matchedRecord?.id).toBe("nafdac-5594");
    expect(deReport.checks.find((c) => c.id === "cloned-number-forensics")?.status).toBe("PASS");

    const erixyn = reals.find((p) => p.id === "real-erixyn-500")!;
    const erixynReport = verifyPackExtraction(erixyn.referenceExtraction, { now: nov21 });
    expect(erixynReport.verdict).toBe("UNVERIFIED_NUMBER");
    expect(erixynReport.checks.find((c) => c.id === "shelf-life-math")?.status).toBe("WARN");

    const mbPara = reals.find((p) => p.id === "real-mb-paracetamol")!;
    const mbReport = verifyPackExtraction(mbPara.referenceExtraction, { now: nov21 });
    expect(mbReport.verdict).toBe("UNVERIFIED_NUMBER");
    expect(mbReport.checks.find((c) => c.id === "format-grammar")?.status).toBe("PASS");
    expect(mbReport.checks.find((c) => c.id === "shelf-life-math")?.status).toBe("PASS");

    const emcap = reals.find((p) => p.id === "real-emcap-500")!;
    const emcapReport = verifyPackExtraction(emcap.referenceExtraction, { now: nov21 });
    expect(emcapReport.verdict).toBe("REGISTRY_VERIFIED");
    expect(emcapReport.labelMatchesRegistry).toBe(true);
    expect(emcapReport.matchedRecord?.id).toBe("nafdac-7355");

    for (const unverifiedId of ["real-metrone-400", "real-emzor-cpm", "real-jucopan-10"]) {
      const pack = reals.find((p) => p.id === unverifiedId)!;
      const rep = verifyPackExtraction(pack.referenceExtraction, { now: nov21 });
      expect(rep.verdict).toBe("UNVERIFIED_NUMBER");
    }
  });

  it("detects real-pack interactions (Erythromycin + Coartem INT-001, Warfarin INT-013, Metronidazole INT-007, French Paracétamol INT-002)", () => {
    const cabinet: CabinetItem[] = [
      { id: "c1", name: "Coartem 80/480", kind: "medication", addedAt: "2026-11-21T00:00:00Z" },
      { id: "c2", name: "Warfarin 5mg", kind: "medication", addedAt: "2026-11-21T00:00:00Z" },
      { id: "c3", name: "Tylenol 500mg", kind: "medication", addedAt: "2026-11-21T00:00:00Z" }
    ];

    const eryMatches = checkPrivateInteractions(["Erythromycin Stearate"], cabinet);
    const eryIds = eryMatches.map((m) => m.ruleId);
    expect(eryIds).toContain("INT-001");
    expect(eryIds).toContain("INT-013");

    const metroneMatches = checkPrivateInteractions(["Metronidazole"], cabinet);
    expect(metroneMatches.map((m) => m.ruleId)).toContain("INT-007");

    const paraMatches = checkPrivateInteractions(["Paracétamol"], cabinet);
    expect(paraMatches.map((m) => m.ruleId)).toContain("INT-002");
  });
});

describe("Counter Check Basket summary, proof slip & verdict labels", () => {
  const fixedNow = new Date("2026-11-21T12:00:00Z");

  function makeBasketItem(ext: PackExtraction, id: string): CounterBasketItem {
    const report = verifyPackExtraction(ext, { now: fixedNow });
    return {
      id,
      scannedAt: report.evaluatedAt,
      brandName: ext.brandName,
      normalizedReg: report.normalizedReg.normalized,
      verdict: report.verdict,
      labelMatchesRegistry: report.labelMatchesRegistry,
      headline: report.headline,
      summary: report.summary,
      inferenceSource: "LOCAL_DETERMINISTIC",
      cloudBytesSent: 0,
      extraction: ext,
      report
    };
  }

  it("returns non-empty human labels for every VerificationVerdict", () => {
    const allVerdicts: VerificationVerdict[] = [
      "REGISTRY_VERIFIED",
      "CLONED_NUMBER_SUSPECTED",
      "EXPIRED_OR_DATE_ANOMALY",
      "INACTIVE_REGISTRATION",
      "FORMAT_INVALID",
      "UNVERIFIED_NUMBER"
    ];
    for (const v of allVerdicts) {
      const label = formatVerdictLabel(v);
      expect(label.trim().length).toBeGreaterThan(3);
      expect(label).not.toContain("_");
    }
    expect(formatVerdictLabel("REGISTRY_VERIFIED")).toBe("Registry match");
  });

  it("pairs printed product name with NAFDAC number to catch cloned numbers without image scan", () => {
    const inferred = inferIngredientsFromProductText("Lonart-DS");
    expect(inferred).toEqual(["Artemether", "Lumefantrine"]);

    const pairedCheck = verifyPackExtraction(
      {
        brandName: "Lonart-DS",
        genericIngredients: inferred,
        dosageStrength: "",
        nafdacRegNumber: "A4-5363",
        expiryDate: "",
        manufacturerName: ""
      },
      { now: fixedNow }
    );
    expect(pairedCheck.verdict).toBe("CLONED_NUMBER_SUSPECTED");
  });

  it("computes EMPTY, ALL_VERIFIED, VERIFY_BEFORE_PAYING, and HOLD_PAYMENT recommendations accurately", () => {
    const samples = samplePacksJson as SamplePackSpec[];
    const genuine = makeBasketItem(
      samples.find((s) => s.id === "sample-genuine-nigeria")!.referenceExtraction,
      "b1"
    );
    const cloned = makeBasketItem(
      samples.find((s) => s.id === "sample-counterfeit-cloned")!.referenceExtraction,
      "b2"
    );
    const yoghurt = makeBasketItem(
      samples.find((s) => s.id === "sample-yoghurt-prefix")!.referenceExtraction,
      "b3"
    );
    const inactive = makeBasketItem(
      (realPacksJson as SamplePackSpec[]).find((r) => r.id === "real-dedeons-syrup")!
        .referenceExtraction,
      "b4"
    );

    expect(summarizeCounterBasket([])).toEqual({
      total: 0,
      verified: 0,
      flagged: 0,
      caution: 0,
      recommendation: "EMPTY"
    });

    expect(summarizeCounterBasket([genuine])).toEqual({
      total: 1,
      verified: 1,
      flagged: 0,
      caution: 0,
      recommendation: "ALL_VERIFIED"
    });

    expect(summarizeCounterBasket([genuine, inactive])).toEqual({
      total: 2,
      verified: 1,
      flagged: 0,
      caution: 1,
      recommendation: "VERIFY_BEFORE_PAYING"
    });

    expect(summarizeCounterBasket([genuine, cloned, yoghurt, inactive])).toEqual({
      total: 4,
      verified: 1,
      flagged: 2,
      caution: 1,
      recommendation: "HOLD_PAYMENT"
    });
  });

  it("formats a plain-text Counter Proof Slip with 0 KB PII notice and no markdown", () => {
    const samples = samplePacksJson as SamplePackSpec[];
    const yoghurt = makeBasketItem(
      samples.find((s) => s.id === "sample-yoghurt-prefix")!.referenceExtraction,
      "slip-1"
    );
    const genuine = makeBasketItem(
      samples.find((s) => s.id === "sample-genuine-nigeria")!.referenceExtraction,
      "slip-2"
    );

    const slip = formatCounterProofSlip([yoghurt, genuine], "Obalende Pharmacy Counter, Lagos");
    expect(slip).toContain("NAFCHECK COUNTER VERIFICATION SLIP");
    expect(slip).toContain("HOLD PAYMENT");
    expect(slip).toContain("Obalende Pharmacy Counter, Lagos");
    expect(slip).toContain("01-8842");
    expect(slip).toContain("04-9927");
    expect(slip).toContain("0 KB personal health data");
    expect(slip).not.toContain("**");
  });
});
