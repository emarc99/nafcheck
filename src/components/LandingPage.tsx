import { ArrowRight, Cpu, Moon, ShieldCheck, Sun } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import { ForensicPipelineDiagram, HybridTopologyDiagram } from "./ForensicDiagrams";

export type ShellTheme = "obsidian" | "light";

interface LandingPageProps {
  theme: ShellTheme;
  nanoStatus: NanoAvailability;
  firebaseReady: boolean;
  registryCounts: {
    total: number;
    nafdacGreenbook: number;
    openfdaNdc: number;
  };
  onToggleTheme: () => void;
  onEnterWorkbench: (stepId?: string) => void;
  onTryClonedDemo: () => void;
}

export function LandingPage({
  theme,
  nanoStatus,
  firebaseReady,
  registryCounts,
  onToggleTheme,
  onEnterWorkbench,
  onTryClonedDemo
}: LandingPageProps) {
  const isObsidian = theme === "obsidian";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#09090B] grid grid-cols-1 lg:grid-cols-[188px_1fr]">
      {/* Slim Left Bauhaus Anchor Rail (Obsidian III <-> White I) */}
      <aside
        className={`flex flex-col justify-between gap-6 p-4 ${
          isObsidian
            ? "bg-[#09090B] text-white border-b-[1.5px] lg:border-b-0 border-[#27272A]"
            : "bg-white text-[#09090B] border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-[#09090B]"
        }`}
      >
        <div>
          <div
            className={`flex items-center gap-2.5 pb-4 border-b ${
              isObsidian ? "border-[#27272A]" : "border-[#E2E8F0]"
            }`}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded bg-[#0038FF] font-mono-code text-xs font-extrabold text-white">
              N
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">NAFCHECK</div>
              <div className={`text-xs ${isObsidian ? "text-slate-400" : "text-slate-500"}`}>
                Pack Forensics
              </div>
            </div>
          </div>

          <nav className="mt-4 flex flex-wrap lg:flex-col gap-1.5 text-xs font-bold">
            <div className="rounded-lg bg-[#0038FF] px-3 py-2 text-white">
              <div className="font-mono-code opacity-80">00</div>
              <div>Overview</div>
            </div>
            {[
              ["01", "Scan Pack", "step-scanner"],
              ["02", "Forensic Diff", "step-verdict"],
              ["03", "Private 0 KB", "step-private"],
              ["04", "Recalls & Maps", "step-cloud"],
              ["05", "Alert Draft", "step-report"]
            ].map(([num, label, target]) => (
              <button
                key={num}
                type="button"
                onClick={() => onEnterWorkbench(target)}
                className={`rounded-lg px-3 py-2 text-left transition border ${
                  isObsidian
                    ? "border-[#27272A] bg-[#18181B]/60 text-slate-200 hover:border-white/40"
                    : "border-[#09090B] bg-white text-[#09090B] hover:bg-slate-50"
                }`}
              >
                <div className="font-mono-code opacity-70">{num}</div>
                <div>{label}</div>
              </button>
            ))}
          </nav>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className={`w-full inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
              isObsidian
                ? "border-[#27272A] bg-[#18181B] text-white hover:border-white/40"
                : "border-[#09090B] bg-[#F8FAFC] text-[#09090B] hover:bg-slate-100"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {isObsidian ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              {isObsidian ? "Light Rail (I)" : "Obsidian (III)"}
            </span>
          </button>

          <div
            className={`rounded-lg border p-3 text-xs ${
              isObsidian
                ? "border-[#27272A] bg-[#18181B] text-slate-300"
                : "border-[#09090B] bg-[#F8FAFC] text-slate-700"
            }`}
          >
            <div className="font-mono-code font-bold text-[#00B85C]">{registryCounts.total} REAL ROWS</div>
            <div className="mt-0.5 leading-snug">
              {registryCounts.nafdacGreenbook} NAFDAC Greenbook + {registryCounts.openfdaNdc} OpenFDA NDC
            </div>
          </div>
        </div>
      </aside>

      {/* Main Editorial Content */}
      <div className="flex flex-col">
        {/* Hero Band (Dark Obsidian in III / Crisp White in I) */}
        <section
          className={`border-b-[1.5px] border-[#09090B] px-6 py-10 sm:px-10 ${
            isObsidian ? "bg-[#09090B] text-white" : "bg-white text-[#09090B]"
          }`}
        >
          <div className="mx-auto max-w-6xl">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E60023] px-3 py-1 font-mono-code text-xs font-bold text-white">
                COUNTERFEIT FORENSICS · ZERO SIGNAL SAFE
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-code">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                    nanoStatus === "available"
                      ? "border-[#00B85C] bg-[#00B85C]/15 text-[#00B85C]"
                      : isObsidian
                        ? "border-slate-700 bg-slate-900 text-slate-300"
                        : "border-slate-300 bg-slate-100 text-slate-700"
                  }`}
                >
                  <Cpu className="h-3.5 w-3.5" />
                  Chrome Nano: {nanoStatus}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                    isObsidian
                      ? "border-slate-700 bg-slate-900 text-slate-300"
                      : "border-slate-300 bg-slate-100 text-slate-700"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0038FF]" />
                  {firebaseReady ? "Firebase AI Ready" : "Offline Local Mode"}
                </span>
              </div>
            </div>

            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl leading-[1.12]">
                  Catch cloned NAFDAC numbers before you pay at the counter.
                </h1>
                <p
                  className={`text-sm sm:text-base leading-relaxed ${
                    isObsidian ? "text-slate-300" : "text-slate-600"
                  }`}
                >
                  Counterfeit malaria cartons can carry real registration numbers stolen from paracetamol—or even food products—and dense market stalls kill mobile signal when you need to check. NafCheck extracts packaging labels offline via Chrome Gemini Nano, then deterministic TypeScript verifies every registration number, active ingredient, and private interaction locally with <strong>0 KB uploaded</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onEnterWorkbench()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0038FF] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#0029CC]"
                  >
                    Open Forensic Workbench
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTryClonedDemo}
                    className={`inline-flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-bold transition ${
                      isObsidian
                        ? "border-white/30 bg-[#18181B] text-white hover:bg-[#27272A]"
                        : "border-[#09090B] bg-white text-[#09090B] hover:bg-slate-100"
                    }`}
                  >
                    Inspect Cloned #A4-5363 Case
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <ForensicPipelineDiagram dark={isObsidian} />
              </div>
            </div>
          </div>
        </section>

        {/* Hybrid 4-Mode Vector Topology & Verifiable Provenance */}
        <section className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
                Four Firebase AI Logic Inference Modes · One Verifiable Workflow
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Built around &ldquo;The model speaks, code checks&rdquo; so small quantized models never hallucinate authenticity or medical safety translations.
              </p>
            </div>
            <a
              href="/nano-benchmark.html"
              className="rounded-lg border border-[#09090B] bg-white px-3 py-1.5 font-mono-code text-xs font-bold text-[#09090B] hover:bg-slate-100"
            >
              Open Nano Benchmark ↗
            </a>
          </div>

          <HybridTopologyDiagram />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [
                `${registryCounts.nafdacGreenbook} NAFDAC`,
                "Official Greenbook rows queried live via reproducible fetch scripts"
              ],
              [
                `${registryCounts.openfdaNdc} OpenFDA NDC`,
                "Verified US OTC directory records for cross-region desk testing"
              ],
              [
                "25 Live Recalls",
                "Ongoing FDA enforcement snapshots paired with NAFDAC & WHO portals"
              ],
              [
                "12 Vetted Rules",
                "Deterministic interaction checks with static EN, Pidgin & Yoruba alerts"
              ]
            ].map(([stat, desc]) => (
              <div
                key={stat}
                className="rounded-xl border-[1.5px] border-[#09090B] bg-white p-4"
              >
                <div className="font-mono-code text-base font-extrabold text-[#09090B]">{stat}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-auto border-t-[1.5px] border-[#09090B] bg-white px-6 py-4 text-center text-xs text-slate-600">
          NafCheck is an educational verification and counterfeit-awareness aid, not medical advice, emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. · Apache-2.0 Open Source
        </footer>
      </div>
    </div>
  );
}
