import type { VerificationVerdict } from "../types/verification";

const VERDICT_LABELS: Record<VerificationVerdict, string> = {
  REGISTRY_VERIFIED: "Verified Active",
  CLONED_NUMBER_SUSPECTED: "Cloned Number Alert",
  EXPIRED_OR_DATE_ANOMALY: "Expired / Bad Date",
  INACTIVE_REGISTRATION: "Inactive Registration",
  FORMAT_INVALID: "Invalid NRN Format",
  UNVERIFIED_NUMBER: "Not in Offline Index"
};

/** Maps internal verification verdict enums to concise human-facing labels. */
export function formatVerdictLabel(verdict: VerificationVerdict): string {
  return VERDICT_LABELS[verdict];
}
