import { useState, type FormEvent } from "react";
import { ArrowLeft, Lock, Plus, ShieldAlert, Trash2 } from "lucide-react";
import type { PrivacyGuardOutput } from "../ai/privacy-guard";
import type { CabinetItem, VerificationLanguage } from "../types/verification";

interface PrivateCabinetProps {
  cabinetItems: CabinetItem[];
  extractedIngredients: string[];
  activeBrandName?: string;
  guardOutput: PrivacyGuardOutput | null;
  checking: boolean;
  onAddItem: (item: { name: string; kind: CabinetItem["kind"] }) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onRunPrivacyCheck: () => void;
  onOpenScanner?: () => void;
}

const PRESETS: Array<{ name: string; kind: CabinetItem["kind"] }> = [
  { name: "Azithromycin 500mg", kind: "medication" },
  { name: "Penicillin allergy", kind: "allergy" },
  { name: "Warfarin 5mg", kind: "medication" },
  { name: "Tylenol 500mg", kind: "medication" },
  { name: "Lisinopril 10mg", kind: "medication" }
];

export function PrivateCabinet({
  cabinetItems,
  extractedIngredients,
  activeBrandName,
  guardOutput,
  checking,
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
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* Left 5 Columns: Local IndexedDB Meds & Allergies Vault */}
      <section className="nc-card p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className="flex items-center gap-1.5 text-sm font-semibold tracking-tight"
            style={{ color: "var(--ink)" }}
          >
            <Lock className="h-4 w-4" style={{ color: "var(--ok)" }} />
            Personal Health Vault
          </h2>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono-code text-xs font-semibold"
            style={{ background: "var(--ok-soft)", color: "var(--ok)" }}
          >
            ONLY_ON_DEVICE · 0 KB
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
          Your personal medications and allergies stay strictly inside browser IndexedDB — never
          uploaded to Cloud Gemini or Firestore.
        </p>

        {/* Quick-Add Presets */}
        <div className="mt-4">
          <div
            className="mb-1.5 font-mono-code text-[11px] font-semibold uppercase"
            style={{ color: "var(--ink-muted)" }}
          >
            Quick Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => onAddItem(preset)}
                className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs"
              >
                <Plus className="h-3 w-3" style={{ color: "var(--ok)" }} />
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        {/* Manual Entry Form */}
        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap gap-1.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add med or allergy…"
            className="nc-input min-w-[140px] flex-1 px-3 py-2 text-xs"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as CabinetItem["kind"])}
            className="nc-input px-2.5 py-2 text-xs"
          >
            <option value="medication">Med</option>
            <option value="allergy">Allergy</option>
            <option value="condition">Cond.</option>
          </select>
          <button type="submit" className="nc-btn-primary cursor-pointer px-4 py-2 text-xs">
            Add
          </button>
        </form>

        {/* Saved Items List */}
        <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--line)" }}>
          <div className="mb-2 flex items-center justify-between">
            <span
              className="font-mono-code text-[11px] font-semibold uppercase"
              style={{ color: "var(--ink-muted)" }}
            >
              Stored Locally ({cabinetItems.length})
            </span>
            {cabinetItems.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold"
                style={{ color: "var(--danger)" }}
              >
                <Trash2 className="h-3 w-3" /> Wipe All
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {cabinetItems.length === 0 ? (
              <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Empty cabinet — add Warfarin 5mg, Azithromycin 500mg, or Penicillin allergy to test.
              </span>
            ) : (
              cabinetItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                  style={{
                    background: "var(--surface-alt)",
                    border: "1px solid var(--line)",
                    color: "var(--ink)"
                  }}
                >
                  <span>{item.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="cursor-pointer font-bold"
                    style={{ color: "var(--ink-muted)" }}
                    aria-label={`Remove ${item.name}`}
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Right 7 Columns: On-Device Screening Controls & Multilingual Safety Cards */}
      <section className="nc-card p-5 lg:col-span-7">
        <div
          className="flex flex-wrap items-center justify-between gap-3 pb-4"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <h2 className="text-sm font-semibold tracking-tight" style={{ color: "var(--ink)" }}>
              Local Interaction Screening (INT-001 – INT-013)
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
              {activeBrandName
                ? `Comparing against scanned medicine: ${activeBrandName}`
                : "Select or scan a pack first to populate active ingredients."}
            </p>
          </div>

          <div
            className="inline-flex rounded-full p-1 text-xs"
            style={{ background: "var(--surface-alt)", border: "1px solid var(--line)" }}
          >
            {(
              [
                ["en", "EN"],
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
                  className="cursor-pointer rounded-full px-3 py-1 transition-colors"
                  style={{
                    background: active ? "var(--surface)" : "transparent",
                    color: active ? "var(--ink)" : "var(--ink-muted)",
                    fontWeight: active ? 600 : 500,
                    border: active ? "1px solid var(--line)" : "1px solid transparent"
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Pack Ingredients + Run CTA */}
        <div className="nc-card-alt mt-4 flex flex-wrap items-center justify-between gap-3 p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="font-mono-code text-xs font-semibold"
              style={{ color: "var(--ink-muted)" }}
            >
              Pack Actives:
            </span>
            {extractedIngredients.length > 0 ? (
              extractedIngredients.map((ing) => (
                <span
                  key={ing}
                  className="rounded-full px-2.5 py-0.5 font-mono-code text-xs font-semibold"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    color: "var(--ink)"
                  }}
                >
                  {ing}
                </span>
              ))
            ) : (
              <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                None extracted yet
              </span>
            )}
          </div>

          {extractedIngredients.length > 0 ? (
            <button
              type="button"
              onClick={onRunPrivacyCheck}
              disabled={checking}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-45"
              style={{ background: "var(--ok)", color: "var(--pop-contrast)" }}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {checking ? "Checking Locally…" : "Check Interactions (0 KB)"}
            </button>
          ) : (
            onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="nc-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Pick Pack to Check
              </button>
            )
          )}
        </div>

        {/* Output Area */}
        {guardOutput ? (
          <div className="mt-4 space-y-3">
            <div className="nc-card-alt p-3.5 text-xs" style={{ color: "var(--ink)" }}>
              <div
                className="mb-1.5 flex items-center justify-between font-mono-code text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                <span>{guardOutput.telemetry.inferenceSource} · Canonical Summary</span>
                <span>0 KB cloud data · {guardOutput.telemetry.latencyMs} ms</span>
              </div>
              <p className="leading-relaxed sm:text-sm">{guardOutput.canonicalEnglishSummary}</p>
            </div>

            {guardOutput.matches.length === 0 ? (
              <div
                className="rounded-xl p-3.5 text-xs font-semibold"
                style={{
                  background: "var(--ok-soft)",
                  border: "1px solid var(--ok)",
                  color: "var(--ok)"
                }}
              >
                No known major/moderate interactions matched between these active ingredients and
                your stored cabinet items in the vetted 13-rule matrix.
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

                return (
                  <div
                    key={`${match.ruleId}-${match.matchedCabinetItem}`}
                    className="rounded-xl p-4 text-xs"
                    style={{
                      background: isMajor ? "var(--danger-soft)" : "var(--warn-soft)",
                      border: `1px solid ${isMajor ? "var(--danger)" : "var(--warn)"}`,
                      color: "var(--ink)"
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                      <span className="text-sm" style={{ color: isMajor ? "var(--danger)" : "var(--warn)" }}>
                        {match.title}
                      </span>
                      <span
                        className="rounded-full px-2.5 py-0.5 font-mono-code text-xs"
                        style={{
                          background: "var(--surface)",
                          border: "1px solid var(--line)",
                          color: "var(--ink)"
                        }}
                      >
                        {match.ruleId} · {lang.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed sm:text-sm">{localizedText}</p>
                    <div
                      className="mt-2 font-mono-code text-[11px]"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      {match.citation}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div
            className="mt-4 rounded-xl p-6 text-center text-xs"
            style={{
              background: "var(--surface-alt)",
              border: "1px dashed var(--line)",
              color: "var(--ink-muted)"
            }}
          >
            Add medications or allergies on the left, then click{" "}
            <strong style={{ color: "var(--ink)" }}>Check Interactions (0 KB)</strong> to run
            on-device clinical screening with static English, Nigerian Pidgin, or Yoruba safety
            alerts.
          </div>
        )}
      </section>
    </div>
  );
}
