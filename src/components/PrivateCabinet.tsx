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
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Lock className="h-4 w-4 text-emerald-600" />
            3. Zero-Leak Private Health Cabinet{" "}
            <span className="font-mono-code text-xs font-normal text-slate-500">(ONLY_ON_DEVICE)</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Stored strictly in browser IndexedDB. Never uploaded to cloud Gemini, Firestore, or recall endpoints.
          </p>
        </div>

        {cabinetItems.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Wipe Cabinet
          </button>
        )}
      </div>

      {/* Quick Presets */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => onAddItem(preset)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
          >
            <Plus className="h-3 w-3 text-emerald-600" />
            {preset.name}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add personal med or allergy (e.g. Ciprofloxacin, Penicillin allergy)"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as CabinetItem["kind"])}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="medication">Medication</option>
          <option value="allergy">Allergy</option>
          <option value="condition">Condition</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Save Locally
        </button>
      </form>

      {/* Saved Items */}
      <div className="mt-3 flex flex-wrap gap-2">
        {cabinetItems.length === 0 ? (
          <span className="text-xs text-slate-400">
            Cabinet empty. Add Azithromycin or Penicillin allergy to test interaction detection.
          </span>
        ) : (
          cabinetItems.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
            >
              <span className="font-mono-code text-[10px] uppercase text-slate-500">{item.kind}</span>
              <span className="font-medium text-slate-800">{item.name}</span>
              <button
                type="button"
                onClick={() => onRemoveItem(item.id)}
                className="text-slate-400 hover:text-red-600"
                aria-label={`Remove ${item.name}`}
              >
                ×
              </button>
            </span>
          ))
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onRunPrivacyCheck}
          disabled={checking || extractedIngredients.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          {checking ? "Running ONLY_ON_DEVICE Check…" : "Check Interactions Locally (0 KB Cloud Data)"}
        </button>

        {/* Deterministic Language Toggle (static vetted warnings mapped by ruleId) */}
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
          {(
            [
              ["en", "English"],
              ["pcm", "Nigerian Pidgin"],
              ["yo", "Yoruba"]
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`rounded-md px-2.5 py-1 transition ${
                lang === code ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {guardOutput && (
        <div className="mt-3 space-y-2.5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
            <div className="mb-1 flex items-center justify-between font-mono-code text-[10px] text-slate-500">
              <span>CANONICAL ENGLISH SUMMARY ({guardOutput.telemetry.inferenceSource})</span>
              <span>0 KB cloud data · {guardOutput.telemetry.latencyMs} ms</span>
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
                className={`rounded-lg border p-3 text-xs ${
                  match.severity === "major"
                    ? "border-red-200 bg-red-50 text-red-950"
                    : "border-amber-200 bg-amber-50 text-amber-950"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    {match.title} ({match.matchedPackIngredient} × {match.matchedCabinetItem})
                  </span>
                  <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono-code text-[10px] font-bold uppercase">
                    {match.ruleId} · Static Vetted ({lang.toUpperCase()})
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed">{localizedText}</p>
                <div className="mt-1 font-mono-code text-[10px] opacity-75">
                  Source: {match.citation}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
