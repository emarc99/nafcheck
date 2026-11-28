export type TrustPillKind = "offline" | "cloud" | "private";

const COPY: Record<TrustPillKind, string> = {
  offline: "Checked offline · 0 KB uploaded",
  cloud: "Live recall check · Cloud",
  private: "Checked offline · 0 KB uploaded"
};

interface TrustPillProps {
  kind: TrustPillKind;
  /** Optional override when a precise status needs a slight variant (still keep the same structure). */
  label?: string;
  className?: string;
}

/** Single shopper-facing trust line used across scan, verdict, meds, and slip. */
export function TrustPill({ kind, label, className = "" }: TrustPillProps) {
  const isCloud = kind === "cloud";
  const color = isCloud ? "var(--cloud)" : "var(--ok)";
  return (
    <div
      className={`inline-flex items-center gap-2 t-sm font-semibold ${className}`.trim()}
      style={{ color }}
    >
      <span
        className="inline-block h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden
      />
      <span>{label ?? COPY[kind]}</span>
    </div>
  );
}

/** Map scan / routing telemetry to the default-path trust pill. */
export function trustPillForScan(params: {
  routingMode: "auto" | "blackout" | "cloud";
  inferenceSource?: string | null;
}): { kind: TrustPillKind; label?: string } {
  const { routingMode, inferenceSource } = params;
  if (inferenceSource === "IN_CLOUD" || routingMode === "cloud") {
    return { kind: "cloud", label: "Cloud clarity scan · Online" };
  }
  if (routingMode === "blackout") {
    return { kind: "offline", label: "Checked offline · 0 KB uploaded" };
  }
  return { kind: "offline" };
}

/** Map recall provenance to the live-recall trust pill. */
export function trustPillForRecall(params: {
  inferenceSource?: string | null;
  provenance?: string | null;
  loading?: boolean;
}): { kind: TrustPillKind; label?: string } {
  if (params.loading) {
    return { kind: "cloud", label: "Live recall check · Cloud…" };
  }
  if (params.inferenceSource === "IN_CLOUD") {
    if (params.provenance === "CLOUD_GROUNDED") {
      return { kind: "cloud" };
    }
    return { kind: "cloud", label: "Live recall check · Cloud (local snapshot fallback)" };
  }
  return { kind: "offline", label: "Checked offline · 0 KB uploaded" };
}
