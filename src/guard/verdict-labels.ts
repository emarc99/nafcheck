import type { VerificationVerdict } from "../types/verification";

const VERDICT_LABELS: Record<VerificationVerdict, string> = {
  REGISTRY_VERIFIED: "Registry match",
  CLONED_NUMBER_SUSPECTED: "Do not buy",
  EXPIRED_OR_DATE_ANOMALY: "Expired batch",
  INACTIVE_REGISTRATION: "Inactive licence",
  FORMAT_INVALID: "Invalid format",
  UNVERIFIED_NUMBER: "Not in local index"
};

/** Maps internal verification verdict enums to concise everyday shopper labels. */
export function formatVerdictLabel(verdict: VerificationVerdict): string {
  return VERDICT_LABELS[verdict];
}
