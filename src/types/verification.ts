export type ProvenanceTag =
  | "CODE_VERIFIED"
  | "AI_OBSERVATION"
  | "CLOUD_GROUNDED"
  | "FREE_TIER_FALLBACK"
  | "OFFLINE_LOCAL_INDEX";

export type InferenceSourceTag =
  | "ON_DEVICE"
  | "IN_CLOUD"
  | "LOCAL_DETERMINISTIC"
  | "MANUAL_INSPECTOR";

export type VerificationVerdict =
  | "REGISTRY_VERIFIED"
  | "CLONED_NUMBER_SUSPECTED"
  | "EXPIRED_OR_DATE_ANOMALY"
  | "INACTIVE_REGISTRATION"
  | "FORMAT_INVALID"
  | "UNVERIFIED_NUMBER";

export type VerificationLanguage = "en" | "pcm" | "yo";

export type RoutingMode = "auto" | "blackout" | "cloud";

export interface PackExtraction {
  brandName: string;
  genericIngredients: string[];
  dosageStrength: string;
  nafdacRegNumber: string;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate: string;
  manufacturerName: string;
  packagingAnomalies?: string[];
}

export interface RegistryRecord {
  id: string;
  registry: "NAFDAC_GREENBOOK" | "OPENFDA_NDC";
  regNumber: string;
  brandName: string;
  genericIngredients: string[];
  strength: string;
  dosageForm: string;
  manufacturer: string;
  status: string;
  approvalDate: string;
  sourceUrl: string;
}

export interface RecallRecord {
  recallNumber: string;
  status: string;
  classification: string;
  recallingFirm: string;
  productDescription: string;
  reasonForRecall: string;
  reportDate: string;
  codeInfo: string;
  sourceUrl: string;
}

export interface ForensicCheck {
  id: string;
  label: string;
  status: "PASS" | "WARN" | "FAIL" | "INFO";
  detail: string;
  provenance: ProvenanceTag;
}

export interface RegNormalizationResult {
  original: string;
  normalized: string;
  corrections: string[];
}

export interface ProvenVerificationReport {
  verdict: VerificationVerdict;
  /** True only when printed label fields match an active registry row — not chemical authenticity. */
  labelMatchesRegistry: boolean;
  headline: string;
  summary: string;
  normalizedReg: RegNormalizationResult;
  matchedRecord: RegistryRecord | null;
  checks: ForensicCheck[];
  aiObservations: ForensicCheck[];
  evaluatedAt: string;
}

export interface CabinetItem {
  id: string;
  name: string;
  kind: "medication" | "allergy" | "condition";
  addedAt: string;
}

export interface InteractionRule {
  ruleId: string;
  severity: "major" | "moderate";
  title: string;
  drugsA: string[];
  drugsB: string[];
  citation: string;
  englishWarning: string;
  pidginWarning: string;
  yorubaWarning: string;
}

export interface InteractionMatch {
  ruleId: string;
  severity: "major" | "moderate";
  title: string;
  matchedPackIngredient: string;
  matchedCabinetItem: string;
  citation: string;
  englishWarning: string;
  pidginWarning: string;
  yorubaWarning: string;
  provenance: ProvenanceTag;
}

export interface InferenceTelemetry {
  feature: string;
  mode: string;
  inferenceSource: InferenceSourceTag;
  modelName: string;
  latencyMs: number;
  cloudBytesSent: number;
  timestamp: string;
  note?: string;
}

export interface GroundingLink {
  title: string;
  uri: string;
  placeId?: string;
}

export interface RecallSearchOutput {
  summary: string;
  provenance: ProvenanceTag;
  inferenceSource: InferenceSourceTag;
  latencyMs: number;
  searchEntryPointHtml?: string;
  links: GroundingLink[];
  localMatches: RecallRecord[];
  notice?: string;
}

export interface PharmacySearchOutput {
  summary: string;
  provenance: ProvenanceTag;
  inferenceSource: InferenceSourceTag;
  latencyMs: number;
  queryCoords?: { latitude: number; longitude: number };
  mapChunks: GroundingLink[];
  fallbackDirectories: Array<{
    name: string;
    region: string;
    category: string;
    address: string;
    url: string;
    notes: string;
  }>;
  notice?: string;
}

export interface ScanImageInput {
  base64Data: string;
  mimeType: "image/jpeg" | "image/png";
  label?: string;
}

export interface SamplePackSpec {
  id: string;
  title: string;
  subtitle: string;
  expectedVerdict: VerificationVerdict;
  imagePath: string;
  secondaryImagePath?: string;
  lightingVariants?: { shade: string; sunlight: string };
  isRealPhoto?: boolean;
  notes: string;
  referenceExtraction: PackExtraction;
}

export interface QueuedAlertReport {
  id: string;
  regNumber: string;
  claimedBrand: string;
  verdict: VerificationVerdict;
  reportBody: string;
  createdAt: string;
  synced: boolean;
  firestoreDocId?: string;
}

export interface CounterBasketItem {
  id: string;
  scannedAt: string;
  brandName: string;
  normalizedReg: string;
  verdict: VerificationVerdict;
  labelMatchesRegistry: boolean;
  headline: string;
  summary: string;
  inferenceSource: InferenceSourceTag;
  cloudBytesSent: number;
  extraction: PackExtraction;
  report: ProvenVerificationReport;
}
