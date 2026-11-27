import type { NanoAvailability } from "../ai/device-init";
import { ForensicPipelineDiagram, HybridTopologyDiagram, NafCheckMarkSvg } from "./ForensicDiagrams";
import { ThemeSwitcher, type ShellTheme } from "./ThemeSwitcher";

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
  onSelectTheme: (next: ShellTheme) => void;
  onEnterWorkbench: (page?: WorkbenchRoute) => void;
  onTryClonedDemo: () => void;
  onTrySample?: (sampleId: string) => void;
}

export function LandingPage({
  theme,
  nanoStatus,
  firebaseReady,
  registryCounts,
  onSelectTheme,
  onEnterWorkbench,
  onTryClonedDemo,
  onTrySample
}: LandingPageProps) {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean Sticky 64px Top Header — No Workbench Links on Landing */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md"
        style={{
          background: "color-mix(in srgb, var(--bg) 88%, transparent)",
          borderBottom: "1px solid var(--line)"
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <NafCheckMarkSvg className="h-7 w-7" />
            <span
              className="font-serif-ed text-lg font-semibold tracking-tight"
              style={{ color: "var(--ink)" }}
            >
              NAFCHECK
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeSwitcher theme={theme} onSelectTheme={onSelectTheme} />
            <button
              type="button"
              onClick={() => onEnterWorkbench("scan")}
              className="nc-btn-primary cursor-pointer px-4 py-1.5 text-xs"
            >
              Open Scanner →
            </button>
          </div>
        </div>
      </header>

      {/* Balanced 6/6 Hero: Editorial Narrative Left + Interactive Specimen Plate Right */}
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 pt-12 pb-14 lg:grid-cols-12 lg:pt-16 lg:pb-18">
          <div className="space-y-6 lg:col-span-6">
            <div
              className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-code text-xs font-medium"
              style={{ background: "var(--pop-soft)", color: "var(--pop)" }}
            >
              <span>Offline Counterfeit Forensics · NAFDAC &amp; OpenFDA</span>
            </div>

            <h1 className="font-serif-ed m-0 text-4xl font-normal leading-[1.12] tracking-tight sm:text-5xl">
              Verify every medicine pack before you pay — even with zero signal.
            </h1>

            <p
              className="m-0 max-w-xl text-base leading-relaxed sm:text-lg"
              style={{ color: "var(--ink-muted)" }}
            >
              Even trusted pharmacies and major supermarkets have been hit with counterfeit packs —
              including malaria drugs wearing a yoghurt&apos;s NAFDAC number. NafCheck reads cartons
              and foil strips locally with Chrome Gemini Nano, proves cloned numbers and private
              drug interactions in deterministic code with{" "}
              <strong style={{ color: "var(--ink)", fontWeight: 600 }}>0 KB uploaded</strong>, and
              builds a counter proof slip before you pay.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onEnterWorkbench("scan")}
                className="nc-btn-primary cursor-pointer px-6 py-3 text-sm"
              >
                Open Counter Scanner →
              </button>
              <button
                type="button"
                onClick={onTryClonedDemo}
                className="nc-btn-secondary cursor-pointer px-6 py-3 text-sm"
              >
                Try Cloned #A4-5363 Case
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-code text-xs"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  color: "var(--ink-muted)"
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    background: nanoStatus === "available" ? "var(--ok)" : "var(--warn)"
                  }}
                />
                Chrome Nano: {nanoStatus}
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-code text-xs"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  color: "var(--ink-muted)"
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    background: firebaseReady ? "var(--pop)" : "var(--ink-muted)"
                  }}
                />
                {firebaseReady ? "Firebase AI Ready" : "Offline Local Mode"}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ForensicPipelineDiagram onInspectSample={onTrySample} />
          </div>
        </section>

        {/* Split Hybrid Boundary Showcase */}
        <section
          className="py-12"
          style={{
            background: "var(--surface)",
            borderTop: "1px solid var(--line)",
            borderBottom: "1px solid var(--line)"
          }}
        >
          <div className="mx-auto max-w-6xl space-y-6 px-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div
                  className="font-mono-code text-xs uppercase tracking-widest"
                  style={{ color: "var(--pop)" }}
                >
                  SPLIT HYBRID BOUNDARY
                </div>
                <h2 className="font-serif-ed m-0 mt-1 text-2xl font-normal">
                  Private checks stay on your phone. Live recalls use the cloud.
                </h2>
              </div>

              <button
                type="button"
                onClick={() => onEnterWorkbench("registry")}
                className="nc-btn-secondary cursor-pointer self-start px-3.5 py-1.5 font-mono-code text-xs sm:self-auto"
              >
                Browse {registryCounts.total} Registry Rows →
              </button>
            </div>

            <HybridTopologyDiagram />

            <div className="grid grid-cols-1 gap-6 pt-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [
                  `${registryCounts.nafdacGreenbook} NAFDAC Greenbook`,
                  "Official pharmaceutical rows queried live via reproducible fetch scripts."
                ],
                [
                  `${registryCounts.openfdaNdc} OpenFDA NDC`,
                  "Verified US OTC directory records for cross-region desk testing."
                ],
                [
                  "25 Live Recalls",
                  "Ongoing FDA enforcement snapshots paired with NAFDAC & WHO portals."
                ],
                [
                  "13 Vetted Rules",
                  "Deterministic interaction checks with static English, Pidgin & Yoruba alerts."
                ]
              ].map(([title, desc]) => (
                <div key={title} className="space-y-1.5">
                  <div className="text-sm font-semibold">{title}</div>
                  <p className="m-0 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer
        className="mt-auto px-6 py-5 text-center text-xs"
        style={{ color: "var(--ink-muted)" }}
      >
        NafCheck is an educational verification and counterfeit-awareness aid, not medical advice,
        emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. · Apache-2.0
        Open Source ·{" "}
        <a
          href="/nano-benchmark.html"
          className="font-mono-code underline"
          style={{ color: "var(--ink)" }}
        >
          Chrome Nano Benchmark ↗
        </a>
      </footer>
    </div>
  );
}
