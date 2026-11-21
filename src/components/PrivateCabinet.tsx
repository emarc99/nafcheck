import { useState, type FormEvent } from "react";
import { Lock, Plus, ShieldAlert, Trash2 } from "lucide-react";
import type { PrivacyGuardOutput } from "../ai/privacy-guard";
import type { CabinetItem, VerificationLanguage } from "../types/verification";

interface PrivateCabinetProps {
  cabinetItems: CabinetItem[];
  extractedIngredients: string[];
  guardOutput: PrivacyGuardOutput | null;
  checking: boolean;
  onAddItem: (item: { name: string; kind: CabinetItem["kind"] }) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onRunPrivacyCheck: () => void;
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
  guardOutput,
  checking,
  onAddItem,
  onRemoveItem,
  onClearAll,
  onRunPrivacyCheck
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
    <section
      id="step-private"
      className="flex h-full flex-col justify-between rounded-xl border-[1.5px] border-[#09090B] bg-white p-4"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
            <Lock className="h-4 w-4 text-[#00B85C]" />
            03 · Private Guard
          </h2>
          <span className="rounded bg-[#09090B] px-2 py-0.5 font-mono-code text-xs font-bold text-[#00E676]">
            ONLY_ON_DEVICE · 0 KB
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Personal meds &amp; allergies stay in browser IndexedDB — never sent to Cloud Gemini or Firestore.
        </p>

        {/* Presets */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onAddItem(preset)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#09090B]"
            >
              <Plus className="h-3 w-3 text-[#00B85C]" />
              {preset.name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-2.5 flex flex-wrap gap-1.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add med or allergy…"
            className="min-w-[140px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as CabinetItem["kind"])}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="medication">Med</option>
            <option value="allergy">Allergy</option>
            <option value="condition">Cond.</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0038FF]"
          >
            Add
          </button>
        </form>

        {/* Saved Items */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {cabinetItems.length === 0 ? (
            <span className="text-xs text-slate-400">
              Empty cabinet — add Azithromycin or Penicillin allergy to test.
            </span>
          ) : (
            <>
              {cabinetItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded border border-[#09090B] bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold"
                >
                  <span>{item.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="text-slate-500 hover:text-[#E60023]"
                    aria-label={`Remove ${item.name}`}
                  >
                    ×
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#E60023]"
              >
                <Trash2 className="h-3 w-3" /> Wipe
              </button>
            </>
          )}
        </div>

        {/* Result Area */}
        {guardOutput && (
          <div className="mt-3 space-y-2">
            <div className="rounded-lg border border-slate-300 bg-[#F8FAFC] p-2.5 text-xs text-[#09090B]">
              <div className="mb-1 flex items-center justify-between font-mono-code text-xs text-slate-500">
                <span>{guardOutput.telemetry.inferenceSource}</span>
                <span>0 KB · {guardOutput.telemetry.latencyMs} ms</span>
              </div>
              <p className="leading-relaxed">{guardOutput.canonicalEnglishSummary}</p>
            </div>

            {guardOutput.matches.map((match) => {
              const localizedText =
                lang === "pcm"
                  ? match.pidginWarning
                  : lang === "yo"
                    ? match.yorubaWarning
                    : match.englishWarning;

              return (
                <div
                  key={`${match.ruleId}-${match.matchedCabinetItem}`}
                  className={`rounded-lg border p-2.5 text-xs ${
                    match.severity === "major"
                      ? "border-[#E60023] bg-red-50 text-red-950"
                      : "border-amber-400 bg-amber-50 text-amber-950"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 font-bold">
                    <span>{match.title}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono-code text-xs">
                      {match.ruleId} · {lang.toUpperCase()}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed">{localizedText}</p>
                  <div className="mt-1 font-mono-code text-xs opacity-75">{match.citation}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <button
          type="button"
          onClick={onRunPrivacyCheck}
          disabled={checking || extractedIngredients.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00B85C] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#059669] disabled:opacity-45"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          {checking ? "Checking Locally…" : "Check Interactions (0 KB)"}
        </button>

        <div className="inline-flex overflow-hidden rounded border border-[#09090B] text-xs font-bold">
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
              className={`px-2.5 py-1 transition ${
                lang === code ? "bg-[#09090B] text-white" : "bg-white text-[#09090B] hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
