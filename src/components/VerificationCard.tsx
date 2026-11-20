import { useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, FileWarning, Info } from "lucide-react";
import type { PackExtraction, ProvenVerificationReport } from "../types/verification";

interface VerificationCardProps {
  extraction: PackExtraction;
  report: ProvenVerificationReport | null;
  onDraftReport: () => void;
}

export function VerificationCard({ extraction, report, onDraftReport }: VerificationCardProps) {
  const [showJson, setShowJson] = useState(false);

  if (!report) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
        Select a sample pack or capture/upload an image to inspect the Pack-vs-Registry Forensics breakdown.
      </section>
    );
  }

  const bannerTheme =
    report.verdict === "CLONED_NUMBER_SUSPECTED"
      ? {
          wrap: "border-red-300 bg-red-50 text-red-950",
          icon: <AlertOctagon className="h-5 w-5 text-red-600" />,
          pill: "bg-red-600 text-white"
        }
      : report.verdict === "REGISTRY_VERIFIED"
        ? {
            wrap: "border-emerald-300 bg-emerald-50 text-emerald-950",
            icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
            pill: "bg-emerald-600 text-white"
          }
        : {
            wrap: "border-amber-300 bg-amber-50 text-amber-950",
            icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
            pill: "bg-amber-600 text-white"
          };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">2. Forensic Verdict &amp; Registry Diff</h2>
        {!report.isSafeToTrust && (
          <button
            type="button"
            onClick={onDraftReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            <FileWarning className="h-3.5 w-3.5" />
            Draft NAFDAC Med Safety Alert (PREFER_IN_CLOUD)
          </button>
        )}
      </div>

      {/* Verdict Banner */}
      <div className={`mt-3 rounded-lg border p-3.5 ${bannerTheme.wrap}`}>
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0">{bannerTheme.icon}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-0.5 font-mono-code text-[11px] font-bold ${bannerTheme.pill}`}>
                {report.verdict}
              </span>
              <span className="rounded border border-current/20 bg-white/70 px-2 py-0.5 font-mono-code text-[10px] font-semibold uppercase">
                CODE_VERIFIED
              </span>
            </div>
            <h3 className="mt-1.5 text-sm font-bold">{report.headline}</h3>
            <p className="mt-1 text-xs leading-relaxed opacity-90">{report.summary}</p>
          </div>
        </div>
      </div>

      {/* Side-by-Side Forensic Table */}
      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2 font-semibold">Field</th>
              <th className="px-3 py-2 font-semibold">Extracted Pack Claim</th>
              <th className="px-3 py-2 font-semibold">Official Registry Record</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="px-3 py-2 font-medium text-slate-600">Reg / NDC No</td>
              <td className="px-3 py-2 font-mono-code font-semibold text-slate-900">
                {report.normalizedReg.normalized || extraction.nafdacRegNumber || "—"}
                {report.normalizedReg.corrections.length > 0 && (
                  <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-800">
                    from {report.normalizedReg.original}
                  </span>
                )}
              </td>
              <td className="px-3 py-2 font-mono-code text-slate-800">
                {report.matchedRecord ? (
                  <span className="inline-flex items-center gap-1.5">
                    {report.matchedRecord.regNumber} ({report.matchedRecord.registry})
                    <a
                      href={report.matchedRecord.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-blue-700 underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </span>
                ) : (
                  <span className="text-slate-400">No offline match</span>
                )}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-slate-600">Brand Name</td>
              <td className="px-3 py-2 text-slate-900">{extraction.brandName || "—"}</td>
              <td className="px-3 py-2 text-slate-800">{report.matchedRecord?.brandName ?? "—"}</td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-slate-600">Active Ingredients</td>
              <td className="px-3 py-2 text-slate-900">
                {extraction.genericIngredients.join(", ") || "—"}
              </td>
              <td className="px-3 py-2 font-semibold text-slate-900">
                {report.matchedRecord?.genericIngredients.join(", ") ?? "—"}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-slate-600">Strength / Status</td>
              <td className="px-3 py-2 font-mono-code text-slate-900">
                {extraction.dosageStrength || "—"} · EXP {extraction.expiryDate || "—"}
              </td>
              <td className="px-3 py-2 text-slate-800">
                {report.matchedRecord
                  ? `${report.matchedRecord.strength} · Status: ${report.matchedRecord.status}`
                  : "—"}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-medium text-slate-600">Manufacturer</td>
              <td className="px-3 py-2 text-slate-900">{extraction.manufacturerName || "—"}</td>
              <td className="px-3 py-2 text-slate-800">{report.matchedRecord?.manufacturer ?? "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Deterministic Code Checks */}
      <div className="mt-4 space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Deterministic Guard Checks (Code-Verified)
        </div>
        {report.checks.map((chk) => {
          const pill =
            chk.status === "PASS"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : chk.status === "FAIL"
                ? "bg-red-50 text-red-800 border-red-200"
                : chk.status === "WARN"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-blue-50 text-blue-800 border-blue-200";
          return (
            <div key={chk.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{chk.label}</div>
                <div className="mt-0.5 text-slate-600">{chk.detail}</div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className={`rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${pill}`}>
                  {chk.status}
                </span>
                <span className="font-mono-code text-[10px] text-slate-400">{chk.provenance}</span>
              </div>
            </div>
          );
        })}

        {report.aiObservations.length > 0 && (
          <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <Info className="h-3.5 w-3.5 text-slate-500" />
              Model Notes (AI_OBSERVATION — never approves verdict)
            </div>
            <ul className="mt-1 list-disc pl-4 text-slate-600">
              {report.aiObservations.map((obs) => (
                <li key={obs.id}>{obs.detail}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Collapsible JSON */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          {showJson ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {showJson ? "Hide Structured Schema JSON" : "Inspect Structured Schema JSON"}
        </button>
        {showJson && (
          <pre className="mt-2 overflow-auto rounded-lg bg-slate-950 p-3 font-mono-code text-[11px] text-slate-200">
            {JSON.stringify(extraction, null, 2)}
          </pre>
        )}
      </div>
    </section>
  );
}
