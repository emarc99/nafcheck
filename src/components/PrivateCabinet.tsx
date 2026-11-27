import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { PrivacyGuardOutput } from "../ai/privacy-guard";
import type { CabinetItem, VerificationLanguage } from "../types/verification";

interface PrivateCabinetProps {
  cabinetItems: CabinetItem[];
  extractedIngredients: string[];
  activeBrandName?: string;
  guardOutput: PrivacyGuardOutput | null;
  checking: boolean;
  showTechnicalChecks?: boolean;
  onAddItem: (item: { name: string; kind: CabinetItem["kind"] }) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onRunPrivacyCheck: () => void;
  onOpenScanner?: () => void;
}

const PRESETS: Array<{ name: string; kind: CabinetItem["kind"] }> = [
  { name: "Warfarin 5mg", kind: "medication" },
  { name: "Penicillin allergy", kind: "allergy" },
  { name: "Azithromycin 500mg", kind: "medication" },
  { name: "Atazanavir (HIV)", kind: "medication" },
  { name: "Lisinopril 10mg", kind: "medication" },
  { name: "Tylenol 500mg", kind: "medication" }
];

export function PrivateCabinet({
  cabinetItems,
  extractedIngredients,
  activeBrandName,
  guardOutput,
  checking,
  showTechnicalChecks = false,
  onAddItem,
  onRemoveItem,
  onClearAll,
  onRunPrivacyCheck,
  onOpenScanner
}: PrivateCabinetProps) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CabinetItem["kind"]>("medication");
  const [lang, setLang] = useState<VerificationLanguage>("en");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAddItem({ name: trimmed, kind });
    setName("");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-2.5">
        <h1 className="font-display t-h1 font-normal" style={{ color: "var(--ink)" }}>
          My meds and allergies
        </h1>
        <p className="max-w-[62ch] t-body" style={{ color: "var(--ink-muted)" }}>
          Allergies, HIV, blood pressure, or daily prescriptions stay strictly on this device. Nothing
          is uploaded to the cloud when checking clashes.
        </p>
        <div className="flex items-center gap-2 t-sm font-medium" style={{ color: "var(--ok)" }}>
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--ok)" }}
          />
          <span>Private on this device. 0 KB uploaded.</span>
        </div>
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-12">
        {/* Left 5 Columns: Personal Health List */}
        <section className="space-y-5 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="t-h2 font-normal" style={{ color: "var(--ink)" }}>
              What I take or avoid
            </h2>
            {cabinetItems.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="cursor-pointer t-sm font-medium hover:underline"
                style={{ color: "var(--danger)" }}
              >
                Clear all
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Add medicine or allergy..."
                className="nc-input min-w-0 flex-1 px-3.5 py-2 t-body"
              />
              <button
                type="submit"
                className="nc-btn-primary nc-ui-shift cursor-pointer px-4 py-2 t-body"
              >
                Add
              </button>
            </div>

            <div className="nc-segment t-sm" role="group" aria-label="Entry category">
              {(
                [
                  ["medication", "Medicine"],
                  ["allergy", "Allergy"],
                  ["condition", "Condition"]
                ] as const
              ).map(([k, label]) => {
                const active = kind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className="nc-ui-shift cursor-pointer px-3.5 py-1.5"
                    style={{
                      backgroundColor: active ? "var(--wash)" : "transparent",
                      color: active ? "var(--ink)" : "var(--ink-muted)",
                      fontWeight: active ? 600 : 400
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </form>

          <div className="divide-y border-y" style={{ borderColor: "var(--line)" }}>
            {cabinetItems.length === 0 ? (
              <div className="py-4 t-body" style={{ color: "var(--ink-muted)" }}>
                Empty list. Add Warfarin, Penicillin allergy, or an HIV/BP drug below to check clashes
                locally.
              </div>
            ) : (
              cabinetItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2.5 t-body"
                >
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <strong className="truncate" style={{ color: "var(--ink)" }}>
                      {item.name}
                    </strong>
                    <span
                      className="t-sm shrink-0"
                      style={{ color: item.kind === "allergy" ? "var(--danger)" : "var(--ink-muted)" }}
                    >
                      {item.kind === "allergy"
                        ? "Allergy"
                        : item.kind === "condition"
                          ? "Condition"
                          : "Medicine"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="cursor-pointer p-1"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-1.5 t-sm">
            <div className="font-medium" style={{ color: "var(--ink-muted)" }}>
              Quick add examples:
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => onAddItem(preset)}
                  className="cursor-pointer font-medium hover:underline"
                  style={{ color: "var(--pop)" }}
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right 7 Columns: Multilingual Local Interaction Check */}
        <section
          className="space-y-5 lg:col-span-7 lg:border-l lg:pl-8"
          style={{ borderColor: "var(--line)" }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
            style={{ borderColor: "var(--line)" }}
          >
            <div>
              <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
                Checking against your private list
              </div>
              <h2 className="t-h2 font-semibold mt-0.5" style={{ color: "var(--ink)" }}>
                {activeBrandName || "No active pack selected"}{" "}
                {extractedIngredients.length > 0 && (
                  <span className="t-sm font-normal" style={{ color: "var(--ink-muted)" }}>
                    ({extractedIngredients.join(", ")})
                  </span>
                )}
              </h2>
            </div>

            <div className="nc-segment t-sm" role="group" aria-label="Safety warning language">
              {(
                [
                  ["en", "English"],
                  ["pcm", "Pidgin"],
                  ["yo", "Yoruba"]
                ] as const
              ).map(([code, label]) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className="nc-ui-shift cursor-pointer px-3.5 py-1.5"
                    style={{
                      backgroundColor: active ? "var(--wash)" : "transparent",
                      color: active ? "var(--ink)" : "var(--ink-muted)",
                      fontWeight: active ? 600 : 400
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {extractedIngredients.length === 0 ? (
            <div className="space-y-3 t-body" style={{ color: "var(--ink-muted)" }}>
              <p>Select or scan a medicine pack first so NafCheck can screen its active ingredients.</p>
              {onOpenScanner && (
                <button
                  type="button"
                  onClick={onOpenScanner}
                  className="nc-btn-primary nc-ui-shift cursor-pointer px-5 py-2.5 t-body"
                >
                  Check a medicine pack
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {guardOutput ? (
                <>
                  {guardOutput.matches.length === 0 ? (
                    <div
                      className="space-y-2 rounded-lg p-5"
                      style={{
                        backgroundColor: "var(--ok-wash)",
                        borderLeft: "3px solid var(--ok)"
                      }}
                    >
                      <div className="t-body font-semibold" style={{ color: "var(--ok)" }}>
                        No known interaction matched in local rules
                      </div>
                      <p className="max-w-[65ch] t-body" style={{ color: "var(--ink)" }}>
                        {guardOutput.canonicalEnglishSummary}
                      </p>
                      <div className="t-sm font-medium" style={{ color: "var(--ok)" }}>
                        Checked locally. 0 KB uploaded.
                      </div>
                    </div>
                  ) : (
                    guardOutput.matches.map((match) => {
                      const localizedText =
                        lang === "pcm"
                          ? match.pidginWarning
                          : lang === "yo"
                            ? match.yorubaWarning
                            : match.englishWarning;
                      const isMajor = match.severity === "major";
                      const ink = isMajor ? "var(--danger)" : "var(--warn)";
                      const wash = isMajor ? "var(--danger-wash)" : "var(--warn-wash)";

                      return (
                        <div
                          key={`${match.ruleId}-${match.matchedCabinetItem}`}
                          className="space-y-2.5 rounded-lg p-5"
                          style={{ backgroundColor: wash, borderLeft: `3px solid ${ink}` }}
                        >
                          <div className="t-body font-semibold" style={{ color: ink }}>
                            {match.title}
                          </div>
                          <p className="max-w-[65ch] t-body" style={{ color: "var(--ink)" }}>
                            {localizedText}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 t-sm">
                            <span className="font-medium" style={{ color: "var(--ok)" }}>
                              Checked locally. 0 KB uploaded.
                            </span>
                            <span style={{ color: "var(--ink-muted)" }}>
                              Matched: {match.matchedCabinetItem}
                              {showTechnicalChecks ? ` (${match.ruleId})` : ""}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              ) : null}

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={onRunPrivacyCheck}
                  disabled={checking}
                  className="nc-btn-primary nc-ui-shift cursor-pointer px-5 py-2.5 t-body disabled:opacity-50"
                >
                  {checking ? "Checking on device..." : "Re-check on device (0 KB)"}
                </button>
                {showTechnicalChecks && guardOutput && (
                  <span className="num-tabular t-sm" style={{ color: "var(--ink-muted)" }}>
                    {guardOutput.telemetry.inferenceSource} · {guardOutput.telemetry.latencyMs} ms
                  </span>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
