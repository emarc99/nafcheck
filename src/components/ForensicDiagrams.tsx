import { useState } from "react";

export function NafCheckMarkSvg({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={className}
      fill="none"
      role="img"
      aria-label="NafCheck Pharmacopoeia Seal"
    >
      <polygon
        points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.4"
      />
      <line x1="18" y1="6" x2="18" y2="10" stroke="var(--line)" strokeWidth="1.2" />
      <line x1="18" y1="26" x2="18" y2="30" stroke="var(--line)" strokeWidth="1.2" />
      <line x1="6" y1="18" x2="10" y2="18" stroke="var(--line)" strokeWidth="1.2" />
      <line x1="26" y1="18" x2="30" y2="18" stroke="var(--line)" strokeWidth="1.2" />
      <path
        d="M18 11.5 V24.5 M11.5 18 H24.5"
        stroke="var(--line)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M11.5 18.5 L16 23 L25 13"
        stroke="var(--pop)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SpecimenCase {
  id: string;
  tabLabel: string;
  status: string;
  tone: "danger" | "ok";
  brand: string;
  actives: string;
  nrn: string;
  exp: string;
  guardTitle: string;
  guardDetail: string;
}

const SPECIMENS: readonly SpecimenCase[] = [
  {
    id: "sample-yoghurt-prefix",
    tabLabel: "01-8842 · Yoghurt",
    status: "PREFIX MISMATCH",
    tone: "danger",
    brand: "Co-Malaria Plus",
    actives: "Artemether 20 / Lumefantrine 120",
    nrn: "01-8842",
    exp: "08/2029",
    guardTitle: "Category Prefix 01- Flagged",
    guardDetail: "Prefix 01- = Food / Yoghurt — not a human pharmaceutical."
  },
  {
    id: "sample-counterfeit-cloned",
    tabLabel: "A4-5363 · Clone",
    status: "ACTIVE MISMATCH",
    tone: "danger",
    brand: "Lonart-DS Antimalarial",
    actives: "Artemether 80 / Lumefantrine 480",
    nrn: "A4-5363",
    exp: "02/2029",
    guardTitle: "Stolen Paracetamol NRN",
    guardDetail: "NRN #A4-5363 belongs to Zapar Extra (Paracetamol)."
  },
  {
    id: "real-emcap-500",
    tabLabel: "04-0261 · Emcap",
    status: "VERIFIED ACTIVE",
    tone: "ok",
    brand: "Emcap Paracetamol",
    actives: "Paracetamol 500 mg",
    nrn: "04-0261",
    exp: "CRIMP CHECK",
    guardTitle: "Active Greenbook #nafdac-7355",
    guardDetail: "Matches Active Greenbook #04-0261 · Emzor Pharmaceutical."
  }
];

export function ForensicPipelineDiagram({
  onInspectSample
}: {
  onInspectSample?: (sampleId: string) => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const spec = SPECIMENS[activeIdx] ?? SPECIMENS[0];
  const isOk = spec.tone === "ok";
  const accentColor = isOk ? "var(--ok)" : "var(--danger)";
  const accentSoft = isOk ? "var(--ok-soft)" : "var(--danger-soft)";

  const rulerTicks = [0, 10, 20, 30, 40, 50];

  return (
    <div className="nc-card nc-lab-grid w-full overflow-hidden">
      {/* Interactive Specimen Switcher Strip */}
      <div
        className="grid grid-cols-1 gap-1 p-2 sm:grid-cols-3"
        style={{ background: "var(--surface)", borderBottom: "1px solid var(--line)" }}
        role="tablist"
        aria-label="Hero forensic specimens"
      >
        {SPECIMENS.map((item, idx) => {
          const selected = idx === activeIdx;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveIdx(idx)}
              className="flex-1 cursor-pointer rounded-full px-2.5 py-1.5 font-mono-code text-[11px] whitespace-nowrap transition-colors"
              style={{
                background: selected ? "var(--pop-soft)" : "transparent",
                color: selected ? "var(--pop)" : "var(--ink-muted)",
                fontWeight: selected ? 600 : 500,
                border: selected ? "1px solid var(--pop)" : "1px solid transparent"
              }}
            >
              {item.tabLabel}
            </button>
          );
        })}
      </div>

      {/* Millimeter Calibration Ruler Bar */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-1.5"
        style={{
          background: "var(--surface-alt)",
          borderBottom: "1px solid var(--line)"
        }}
      >
        <svg viewBox="0 0 260 22" className="h-5 w-52 shrink-0" aria-hidden="true">
          <line x1="6" y1="20" x2="254" y2="20" stroke="var(--line)" strokeWidth="1" />
          {rulerTicks.map((mm, i) => {
            const x = 10 + i * 48;
            return (
              <g key={mm}>
                <line x1={x} y1="12" x2={x} y2="20" stroke="var(--ink-muted)" strokeWidth="1" />
                {i < rulerTicks.length - 1 && (
                  <>
                    <line x1={x + 16} y1="16" x2={x + 16} y2="20" stroke="var(--line)" strokeWidth="1" />
                    <line x1={x + 32} y1="16" x2={x + 32} y2="20" stroke="var(--line)" strokeWidth="1" />
                  </>
                )}
                <text
                  x={x + 3}
                  y="11"
                  fontSize="8"
                  fill="var(--ink-muted)"
                  fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
                >
                  {mm}
                  {mm === 50 ? " mm" : ""}
                </text>
              </g>
            );
          })}
        </svg>

        <span
          className="rounded-full px-2.5 py-0.5 font-mono-code text-[10px] font-semibold"
          style={{ background: accentSoft, color: accentColor }}
        >
          {spec.status}
        </span>
      </div>

      {/* Technical Blueprint Pack & Foil Blister Vector Plate */}
      <div className="px-4 py-3">
        <svg
          viewBox="0 0 440 170"
          className="block h-auto w-full"
          role="img"
          aria-label={`Optical inspection blueprint for ${spec.brand} (${spec.nrn})`}
        >
          {/* Outer Laboratory Frame */}
          <rect
            x="10"
            y="8"
            width="420"
            height="154"
            rx="12"
            fill="var(--surface)"
            stroke="var(--ink)"
            strokeWidth="1.25"
          />

          {/* Holographic Security Seal & Foil Strip (Left Panel) */}
          <rect
            x="24"
            y="22"
            width="64"
            height="126"
            rx="7"
            fill="var(--surface-alt)"
            stroke="var(--line)"
            strokeWidth="1"
          />
          <g stroke="var(--line)" strokeWidth="0.9" opacity="0.75">
            <line x1="24" y1="44" x2="88" y2="26" />
            <line x1="24" y1="62" x2="88" y2="44" />
            <line x1="24" y1="80" x2="88" y2="62" />
            <line x1="24" y1="98" x2="88" y2="80" />
            <line x1="24" y1="116" x2="88" y2="98" />
            <line x1="24" y1="134" x2="88" y2="116" />
          </g>
          <polygon
            points="56,64 70,72 70,88 56,96 42,88 42,72"
            fill="var(--surface)"
            stroke="var(--pop)"
            strokeWidth="1.3"
          />
          <circle cx="56" cy="80" r="3" fill="var(--pop)" />

          {/* Carton Typography Fields (Center) */}
          <text
            x="106"
            y="36"
            fontSize="8.5"
            fontWeight="600"
            letterSpacing="1.3"
            fill="var(--ink-muted)"
            fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
          >
            CLAIMED BRAND
          </text>
          <text
            x="106"
            y="56"
            fontSize="16"
            fontWeight="600"
            fill="var(--ink)"
            fontFamily="Iowan Old Style, Palatino Linotype, Georgia, serif"
          >
            {spec.brand}
          </text>

          <text
            x="106"
            y="74"
            fontSize="10.5"
            fill="var(--ink-muted)"
            fontFamily="Segoe UI, system-ui, sans-serif"
          >
            {spec.actives}
          </text>

          {/* Dashed Optical NRN Crop Reticle + L-Brackets */}
          <rect
            x="106"
            y="90"
            width="162"
            height="46"
            rx="6"
            fill={accentSoft}
            stroke={accentColor}
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <g stroke={accentColor} strokeWidth="1.5" fill="none">
            <path d="M102,100 L102,86 L116,86" />
            <path d="M258,86 L272,86 L272,100" />
            <path d="M102,126 L102,140 L116,140" />
            <path d="M258,140 L272,140 L272,126" />
          </g>
          <text
            x="116"
            y="104"
            fontSize="8"
            fontWeight="600"
            letterSpacing="1.1"
            fill={accentColor}
            fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
          >
            NAFDAC REG NO
          </text>
          <text
            x="116"
            y="125"
            fontSize="17"
            fontWeight="700"
            fill="var(--ink)"
            fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
          >
            {spec.nrn}
          </text>

          {/* Overlapping Embossed Blister Corner Schematic (Right) */}
          <rect
            x="292"
            y="74"
            width="124"
            height="76"
            rx="10"
            fill="var(--surface-alt)"
            stroke="var(--ink)"
            strokeWidth="1.15"
          />
          <rect
            x="306"
            y="88"
            width="42"
            height="20"
            rx="10"
            fill="var(--surface)"
            stroke="var(--line)"
            strokeWidth="1.2"
          />
          <rect
            x="358"
            y="88"
            width="42"
            height="20"
            rx="10"
            fill="var(--surface)"
            stroke="var(--line)"
            strokeWidth="1.2"
          />
          <text
            x="306"
            y="128"
            fontSize="8"
            fontWeight="600"
            fill="var(--ink-muted)"
            fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
          >
            STAMP: {spec.exp}
          </text>
          <text
            x="306"
            y="140"
            fontSize="8"
            fontWeight="600"
            fill="var(--ok)"
            fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
          >
            LOCAL OCR · 0 KB
          </text>

          {/* Animated Optical Laser Scan Line */}
          <line
            x1="20"
            y1="24"
            x2="420"
            y2="24"
            stroke="var(--pop)"
            strokeWidth="1.5"
            className="anim-scan-beam"
          />
        </svg>
      </div>

      {/* Live Split Forensic Diff Strip (Crisp Native DOM) */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2"
        style={{ background: "var(--surface)", borderTop: "1px solid var(--line)" }}
      >
        <div className="p-3.5" style={{ borderBottom: "1px solid var(--line)" }}>
          <div
            className="font-mono-code text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--ink-muted)" }}
          >
            Pack Claims
          </div>
          <div className="mt-1 text-xs font-semibold" style={{ color: "var(--ink)" }}>
            {spec.brand} · <span className="font-mono-code">{spec.nrn}</span>
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {spec.actives} · EXP {spec.exp}
          </div>
        </div>

        <div
          className="p-3.5 sm:border-l"
          style={{ borderColor: "var(--line)", borderBottom: "1px solid var(--line)" }}
        >
          <div
            className="flex items-center gap-1.5 font-mono-code text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: accentColor }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: accentColor }} />
            Code Guard Verdict
          </div>
          <div className="mt-1 text-xs font-semibold" style={{ color: "var(--ink)" }}>
            {spec.guardTitle}
          </div>
          <div className="mt-0.5 text-[11px] leading-snug" style={{ color: "var(--ink-muted)" }}>
            {spec.guardDetail}
          </div>
        </div>
      </div>

      {/* Bottom Provenance & Deep-Link Action */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[11px]"
        style={{ background: "var(--surface-alt)", color: "var(--ink-muted)" }}
      >
        <span className="font-mono-code">
          Chrome Gemini Nano · 0 KB Uploaded · Deterministic TypeScript
        </span>
        {onInspectSample && (
          <button
            type="button"
            onClick={() => onInspectSample(spec.id)}
            className="cursor-pointer font-semibold underline"
            style={{ color: "var(--pop)" }}
          >
            Open in Scanner →
          </button>
        )}
      </div>
    </div>
  );
}

function StageVisionSvg() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" aria-hidden="true">
      <path d="M4 10 V6 H8 M24 6 H28 V10 M4 22 V26 H8 M24 26 H28 V22" stroke="var(--ok)" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="9" y="10" width="14" height="12" rx="2.5" stroke="var(--ink)" strokeWidth="1.3" fill="var(--surface)" />
      <line x1="12" y1="14" x2="20" y2="14" stroke="var(--ok)" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="12" y1="18" x2="17" y2="18" stroke="var(--ink-muted)" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function StageVaultSvg() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M16 4 L26 8 V15 C26 21.5 21.6 26.2 16 28 C10.4 26.2 6 21.5 6 15 V8 L16 4 Z"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <rect x="12" y="15" width="8" height="6" rx="1.5" stroke="var(--ok)" strokeWidth="1.4" />
      <path d="M13.5 15 V13 A2.5 2.5 0 0 1 18.5 13 V15" stroke="var(--ink)" strokeWidth="1.2" />
    </svg>
  );
}

function StageRadarPinSvg() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="12" stroke="var(--line)" strokeWidth="1.2" strokeDasharray="3 3" />
      <path
        d="M16 7 C12.2 7 9.5 9.8 9.5 13.4 C9.5 18 16 25 16 25 C16 25 22.5 18 22.5 13.4 C22.5 9.8 19.8 7 16 7 Z"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <circle cx="16" cy="13.5" r="2.2" fill="var(--pop)" />
    </svg>
  );
}

function StageReceiptSvg() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M8 5 H24 V27 L21 24.5 L18.5 27 L16 24.5 L13.5 27 L11 24.5 L8 27 V5 Z"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <line x1="11.5" y1="10.5" x2="20.5" y2="10.5" stroke="var(--pop)" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="11.5" y1="14.5" x2="18.5" y2="14.5" stroke="var(--ink-muted)" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="11.5" y1="18.5" x2="20.5" y2="18.5" stroke="var(--ok)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function HybridTopologyDiagram() {
  return (
    <div
      className="grid gap-5 lg:grid-cols-2"
      role="region"
      aria-label="Split hybrid boundary between on-device Chrome Gemini Nano and Firebase AI Logic cloud"
    >
      {/* Left Domain: Local On-Device */}
      <div className="nc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--ok)" }} />
            <span
              className="font-mono-code text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--ok)" }}
            >
              LOCAL ON YOUR DEVICE · 0 KB CLOUD EGRESS
            </span>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-semibold"
            style={{ background: "var(--ok-soft)", color: "var(--ok)" }}
          >
            Offline First
          </span>
        </div>

        <div className="space-y-3">
          <div className="nc-card-alt flex items-start gap-3.5 p-4">
            <StageVisionSvg />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
                  01 · Pack Vision &amp; Code Guard
                </div>
                <span
                  className="rounded-full px-2 py-0.5 font-mono-code text-[10px] font-semibold"
                  style={{ background: "var(--surface)", color: "var(--ok)", border: "1px solid var(--line)" }}
                >
                  PREFER_ON_DEVICE
                </span>
              </div>
              <p className="mt-1 m-0 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                Chrome Nano reads 1 or 2 pack faces offline; deterministic TypeScript normalizes OCR
                and checks 291 official NAFDAC/OpenFDA rows, escalating to Cloud Vision only on foil
                glare.
              </p>
            </div>
          </div>

          <div className="nc-card-alt flex items-start gap-3.5 p-4">
            <StageVaultSvg />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
                  02 · Private Prescription Vault
                </div>
                <span
                  className="rounded-full px-2 py-0.5 font-mono-code text-[10px] font-semibold"
                  style={{ background: "var(--surface)", color: "var(--ok)", border: "1px solid var(--line)" }}
                >
                  ONLY_ON_DEVICE
                </span>
              </div>
              <p className="mt-1 m-0 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                Personal medications and allergies stay strictly inside IndexedDB and screen against
                13 clinical rules in English, Nigerian Pidgin &amp; Yoruba.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Domain: Firebase AI Logic Cloud */}
      <div className="nc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--pop)" }} />
            <span
              className="font-mono-code text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--pop)" }}
            >
              FIREBASE AI LOGIC · WHEN SIGNAL RETURNS
            </span>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-semibold"
            style={{ background: "var(--pop-soft)", color: "var(--pop)" }}
          >
            Cloud Escalation
          </span>
        </div>

        <div className="space-y-3">
          <div className="nc-card-alt flex items-start gap-3.5 p-4">
            <StageRadarPinSvg />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
                  03 · Live Recalls &amp; Licensed Maps
                </div>
                <span
                  className="rounded-full px-2 py-0.5 font-mono-code text-[10px] font-semibold"
                  style={{ background: "var(--surface)", color: "var(--pop)", border: "1px solid var(--line)" }}
                >
                  ONLY_IN_CLOUD
                </span>
              </div>
              <p className="mt-1 m-0 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                Google Search recall grounding &amp; interactive Google Maps pharmacy locator,
                falling back cleanly offline or on Spark free tier to 25 FDA recalls &amp;
                PCN/NAFDAC directories.
              </p>
            </div>
          </div>

          <div className="nc-card-alt flex items-start gap-3.5 p-4">
            <StageReceiptSvg />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
                  04 · Counter Proof Slip &amp; NAFDAC Queue
                </div>
                <span
                  className="rounded-full px-2 py-0.5 font-mono-code text-[10px] font-semibold"
                  style={{ background: "var(--surface)", color: "var(--danger)", border: "1px solid var(--line)" }}
                >
                  PREFER_IN_CLOUD
                </span>
              </div>
              <p className="mt-1 m-0 text-xs leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                Multi-pack verification slip for pharmacists/suppliers + plain-text{" "}
                <span className="font-mono-code">sf.alerts@nafdac.gov.ng</span> drafts synced via
                Firestore offline cache.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
