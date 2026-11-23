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
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
            <Lock className="h-4 w-4 text-[#00B85C]" />
            Personal Health Vault
          </h2>
          <span className="rounded bg-[#09090B] px-2.5 py-0.5 font-mono-code text-xs font-bold text-[#00E676]">
            ONLY_ON_DEVICE · 0 KB
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
          Your personal medications and allergies stay strictly inside browser IndexedDB — never
          uploaded to Cloud Gemini or Firestore.
        </p>

        {/* Quick-Add Presets */}
        <div className="mt-4">
          <div className="mb-1.5 font-mono-code text-[11px] font-bold uppercase text-slate-400">
            Quick Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => onAddItem(preset)}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#09090B] transition hover:border-[#09090B]"
              >
                <Plus className="h-3 w-3 text-[#00B85C]" />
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
            className="min-w-[140px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as CabinetItem["kind"])}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            <option value="medication">Med</option>
            <option value="allergy">Allergy</option>
            <option value="condition">Cond.</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-[#09090B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0038FF]"
          >
            Add
          </button>
        </form>

        {/* Saved Items List */}
        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono-code text-[11px] font-bold uppercase text-slate-500">
              Stored Locally ({cabinetItems.length})
            </span>
            {cabinetItems.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#E60023]"
              >
                <Trash2 className="h-3 w-3" /> Wipe All
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {cabinetItems.length === 0 ? (
              <span className="text-xs text-slate-400">
                Empty cabinet — add Warfarin 5mg, Azithromycin 500mg, or Penicillin allergy to test.
              </span>
            ) : (
              cabinetItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#09090B]"
                >
                  <span>{item.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="text-slate-400 hover:text-[#E60023]"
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
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
              Local Interaction Screening (INT-001 – INT-013)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {activeBrandName
                ? `Comparing against scanned medicine: ${activeBrandName}`
                : "Select or scan a pack first to populate active ingredients."}
            </p>
          </div>

          <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-slate-50 p-0.5 text-xs font-bold">
            {(
              [
                ["en", "EN"],
                ["pcm", "Pidgin"],
                ["yo", "Yoruba"]
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-md px-3 py-1 transition ${
                  lang === code ? "bg-[#09090B] text-white shadow-xs" : "text-slate-700 hover:text-[#09090B]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Pack Ingredients + Run CTA */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-code text-xs font-bold text-slate-500">Pack Actives:</span>
            {extractedIngredients.length > 0 ? (
              extractedIngredients.map((ing) => (
                <span
                  key={ing}
                  className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 font-mono-code text-xs font-bold text-[#09090B]"
                >
                  {ing}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-500">None extracted yet</span>
            )}
          </div>

          {extractedIngredients.length > 0 ? (
            <button
              type="button"
              onClick={onRunPrivacyCheck}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00B85C] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#059669] disabled:opacity-45"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {checking ? "Checking Locally…" : "Check Interactions (0 KB)"}
            </button>
          ) : (
            onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0038FF]"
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
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-[#09090B]">
              <div className="mb-1.5 flex items-center justify-between font-mono-code text-xs text-slate-500">
                <span>{guardOutput.telemetry.inferenceSource} · Canonical Summary</span>
                <span>0 KB cloud data · {guardOutput.telemetry.latencyMs} ms</span>
              </div>
              <p className="leading-relaxed sm:text-sm">{guardOutput.canonicalEnglishSummary}</p>
            </div>

            {guardOutput.matches.length === 0 ? (
              <div className="rounded-lg border border-[#00B85C]/30 bg-[#ECFDF5] p-3.5 text-xs font-semibold text-[#065F46]">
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

                return (
                  <div
                    key={`${match.ruleId}-${match.matchedCabinetItem}`}
                    className={`rounded-lg border p-3.5 text-xs ${
                      match.severity === "major"
                        ? "border-red-300 bg-red-50 text-red-950"
                        : "border-amber-300 bg-amber-50 text-amber-950"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
                      <span className="text-sm">{match.title}</span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono-code text-xs">
                        {match.ruleId} · {lang.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed sm:text-sm">{localizedText}</p>
                    <div className="mt-2 font-mono-code text-[11px] opacity-80">{match.citation}</div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
            Add medications or allergies on the left, then click{" "}
            <strong>Check Interactions (0 KB)</strong> to run on-device clinical screening with static
            English, Nigerian Pidgin, or Yoruba safety alerts.
          </div>
        )}
      </section>
    </div>
  );
}
