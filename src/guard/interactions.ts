import vettedData from "../data/interactions-vetted.json";
import type {
  CabinetItem,
  InteractionMatch,
  InteractionRule
} from "../types/verification";
import { normalizeIngredient } from "./nafdac-rules";

const BRAND_TO_ACTIVE: Record<string, string[]> = {
  coartem: ["artemether", "lumefantrine"],
  lonart: ["artemether", "lumefantrine"],
  amartem: ["artemether", "lumefantrine"],
  augmentin: ["amoxicillin", "clavulanic acid"],
  amoxil: ["amoxicillin"],
  flagyl: ["metronidazole"],
  cipro: ["ciprofloxacin"],
  ciprotab: ["ciprofloxacin"],
  tylenol: ["paracetamol"],
  panadol: ["paracetamol"],
  advil: ["ibuprofen"],
  motrin: ["ibuprofen"],
  piriton: ["chlorpheniramine"],
  benadryl: ["diphenhydramine"],
  "penicillin allergy": ["penicillin", "penicillin allergy"],
  "sulfa allergy": ["sulfamethoxazole"]
};

function expandTerms(rawNames: string[]): string[] {
  const expanded = new Set<string>();
  for (const raw of rawNames) {
    const trimmed = String(raw ?? "").trim().toLowerCase();
    if (!trimmed) continue;

    let mapped = false;
    for (const [brand, actives] of Object.entries(BRAND_TO_ACTIVE)) {
      if (trimmed === brand || trimmed.includes(brand)) {
        for (const a of actives) expanded.add(normalizeIngredient(a));
        mapped = true;
      }
    }
    const norm = normalizeIngredient(raw);
    if (norm && !mapped) {
      expanded.add(norm);
    } else if (norm) {
      expanded.add(norm);
    }
  }
  return Array.from(expanded);
}

function listMatchesDrugSet(normalizedTerms: string[], drugSet: string[]): string | null {
  const setNorm = drugSet.map((d) => d.toLowerCase());
  for (const t of normalizedTerms) {
    if (setNorm.some((d) => t === d || t.includes(d) || d.includes(t))) {
      return t;
    }
  }
  return null;
}

export function getInteractionRules(): InteractionRule[] {
  return vettedData.rules as InteractionRule[];
}

export function checkPrivateInteractions(
  extractedIngredients: string[],
  cabinetItems: CabinetItem[]
): InteractionMatch[] {
  const packTerms = expandTerms(extractedIngredients);
  if (packTerms.length === 0 || cabinetItems.length === 0) return [];

  const rules = getInteractionRules();
  const matches: InteractionMatch[] = [];
  const seenRules = new Set<string>();

  for (const item of cabinetItems) {
    const itemTerms = expandTerms([item.name]);

    for (const rule of rules) {
      if (seenRules.has(`${rule.ruleId}::${item.id}`)) continue;

      const packHitA = listMatchesDrugSet(packTerms, rule.drugsA);
      const cabHitB = listMatchesDrugSet(itemTerms, rule.drugsB);
      const packHitB = listMatchesDrugSet(packTerms, rule.drugsB);
      const cabHitA = listMatchesDrugSet(itemTerms, rule.drugsA);

      if ((packHitA && cabHitB) || (packHitB && cabHitA)) {
        seenRules.add(`${rule.ruleId}::${item.id}`);
        matches.push({
          ruleId: rule.ruleId,
          severity: rule.severity,
          title: rule.title,
          matchedPackIngredient: packHitA ?? packHitB ?? extractedIngredients[0] ?? "Pack ingredient",
          matchedCabinetItem: item.name,
          citation: rule.citation,
          englishWarning: rule.englishWarning,
          pidginWarning: rule.pidginWarning,
          yorubaWarning: rule.yorubaWarning,
          provenance: "CODE_VERIFIED"
        });
      }
    }
  }

  return matches.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "major" ? -1 : 1));
}
