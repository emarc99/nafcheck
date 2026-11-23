import { ArrowRight, Cpu, Moon, ShieldCheck, Sun } from "lucide-react";
import type { NanoAvailability } from "../ai/device-init";
import { ForensicPipelineDiagram, HybridTopologyDiagram } from "./ForensicDiagrams";

export type ShellTheme = "obsidian" | "light";
export type WorkbenchRoute = "scan" | "verdict" | "private" | "grounding" | "report" | "registry";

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
  onEnterWorkbench: (page?: WorkbenchRoute) => void;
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
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#09090B]">
      {/* Clean Sticky 64px Full-Width Header Bar (No Left Sidebar on Landing) */}
      <header
        className={`sticky top-0 z-30 h-16 border-b transition-colors ${
          isObsidian
            ? "border-[#27272A] bg-[#09090B]/95 text-white backdrop-blur"
            : "border-slate-200 bg-white/95 text-[#09090B] backdrop-blur"
        }`}
      >
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0038FF] font-mono-code text-xs font-extrabold text-white">
              N
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm font-extrabold tracking-tight">NAFCHECK</span>
              <span
                className={`hidden text-xs sm:inline ${
                  isObsidian ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Pack-vs-Registry Forensics
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/nano-benchmark.html"
              className={`hidden rounded-lg border px-3 py-1.5 font-mono-code text-xs font-semibold transition sm:inline-flex ${
                isObsidian
                  ? "border-[#27272A] bg-[#18181B] text-slate-200 hover:border-white/40"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              Nano Benchmark ↗
            </a>

            <button
              type="button"
              onClick={onToggleTheme}
              title="Toggle Landing Obsidian / Light Theme"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isObsidian
                  ? "border-[#27272A] bg-[#18181B] text-white hover:border-white/40"
                  : "border-slate-200 bg-white text-[#09090B] hover:bg-slate-50"
              }`}
            >
              {isObsidian ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-700" />
              )}
              <span className="hidden sm:inline">{isObsidian ? "Light (I)" : "Obsidian (III)"}</span>
            </button>

            <button
              type="button"
              onClick={() => onEnterWorkbench("scan")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#0029CC]"
            >
              Open Scanner
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Spacious Editorial Hero Section */}
      <section
        className={`border-b px-6 py-12 sm:px-8 lg:py-16 ${
          isObsidian
            ? "border-[#27272A] bg-[#09090B] text-white"
            : "border-slate-200 bg-white text-[#09090B]"
        }`}
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E60023] px-3 py-1 font-mono-code text-xs font-bold text-white">
              COUNTERFEIT FORENSICS · ZERO SIGNAL SAFE
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono-code text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                  nanoStatus === "available"
                    ? "border-[#00B85C] bg-[#00B85C]/15 text-[#00B85C]"
                    : isObsidian
                      ? "border-[#27272A] bg-[#18181B] text-slate-300"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                Chrome Nano: {nanoStatus}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                  isObsidian
                    ? "border-[#27272A] bg-[#18181B] text-slate-300"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#0038FF]" />
                {firebaseReady ? "Firebase AI Ready" : "Offline Local Mode"}
              </span>
            </div>
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
                Catch cloned NAFDAC numbers before you pay at the counter.
              </h1>
              <p
                className={`text-sm leading-relaxed sm:text-base ${
                  isObsidian ? "text-slate-300" : "text-slate-600"
                }`}
              >
                Counterfeit malaria cartons can print real registration numbers stolen from
                paracetamol—and dense market stalls kill mobile signal when you need to check.
                NafCheck reads carton faces and foil strips locally via Chrome Gemini Nano, then
                deterministic TypeScript verifies every number, active ingredient, and private drug
                interaction with <strong>0 KB uploaded</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onEnterWorkbench("scan")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0038FF] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#0029CC]"
                >
                  Open Forensic Scanner
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onTryClonedDemo}
                  className={`inline-flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-bold transition ${
                    isObsidian
                      ? "border-[#27272A] bg-[#18181B] text-white hover:border-white/40 hover:bg-[#27272A]"
                      : "border-slate-300 bg-white text-[#09090B] hover:border-[#09090B] hover:bg-slate-50"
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

      {/* Hybrid 4-Mode Vector Topology & Verifiable Datasets */}
      <section className="mx-auto w-full max-w-6xl space-y-8 px-6 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
              Four Firebase AI Logic Inference Modes · One Verifiable Workflow
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Built around &ldquo;The model speaks, code checks&rdquo; so compact local models
              never hallucinate registry authenticity or medical warnings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onEnterWorkbench("registry")}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono-code text-xs font-bold text-[#09090B] shadow-xs transition hover:border-[#09090B] hover:bg-slate-50"
          >
            Browse {registryCounts.total} Registry Rows →
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <HybridTopologyDiagram />
        </div>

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
              "13 Vetted Rules",
              "Deterministic interaction checks with static EN, Pidgin & Yoruba alerts"
            ]
          ].map(([stat, desc]) => (
            <div
              key={stat}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="font-mono-code text-base font-extrabold text-[#09090B]">{stat}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200 bg-white px-6 py-5 text-center text-xs text-slate-600">
        NafCheck is an educational verification and counterfeit-awareness aid, not medical advice,
        emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. · Apache-2.0
        Open Source
      </footer>
    </div>
  );
}
