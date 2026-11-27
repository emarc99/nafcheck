export function NafCheckMarkSvg({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={className}
      fill="none"
      role="img"
      aria-label="NafCheck Optical Reticle Mark"
    >
      <circle cx="18" cy="18" r="14.5" stroke="var(--ink)" strokeWidth="1.4" />
      <line x1="18" y1="1.5" x2="18" y2="5.5" stroke="var(--ink)" strokeWidth="1.2" opacity="0.6" />
      <line x1="18" y1="30.5" x2="18" y2="34.5" stroke="var(--ink)" strokeWidth="1.2" opacity="0.6" />
      <line x1="1.5" y1="18" x2="5.5" y2="18" stroke="var(--ink)" strokeWidth="1.2" opacity="0.6" />
      <line x1="30.5" y1="18" x2="34.5" y2="18" stroke="var(--ink)" strokeWidth="1.2" opacity="0.6" />
      <rect
        x="10.5"
        y="13"
        width="15"
        height="10"
        rx="5"
        stroke="var(--ink)"
        strokeWidth="1.4"
        fill="var(--surface)"
      />
      <line x1="18" y1="13" x2="18" y2="23" stroke="var(--line)" strokeWidth="1.2" />
      <circle cx="14.5" cy="18" r="2.2" fill="var(--pop)" />
    </svg>
  );
}

export function ForensicPipelineDiagram() {
  return (
    <svg
      viewBox="0 0 460 400"
      className="w-full max-w-md"
      role="img"
      aria-label="Optical medicine verification reticle and baseline wave diagram"
    >
      <defs>
        <radialGradient id="ncHeroGlowGrad" cx="50%" cy="48%" r="50%">
          <stop offset="0%" stopColor="var(--pop)" stopOpacity="0.2" />
          <stop offset="60%" stopColor="var(--ok)" stopOpacity="0.07" />
          <stop offset="100%" stopColor="var(--pop)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="230" cy="192" r="185" fill="url(#ncHeroGlowGrad)" />

      {/* Concentric hairline calibration rings */}
      <circle
        cx="230"
        cy="192"
        r="172"
        fill="none"
        stroke="var(--line)"
        strokeWidth="1"
        strokeDasharray="4 6"
      />
      <circle
        cx="230"
        cy="192"
        r="144"
        fill="none"
        stroke="var(--pop)"
        strokeWidth="1.2"
        opacity="0.35"
        className="anim-reticle-pulse"
      />
      <circle
        cx="230"
        cy="192"
        r="112"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="1"
        opacity="0.16"
      />

      {/* Optical rangefinder corner brackets & crosshair ticks */}
      <g stroke="var(--ink)" strokeWidth="1.4" opacity="0.45" fill="none">
        <path d="M88,108 L88,92 L104,92" />
        <path d="M356,92 L372,92 L372,108" />
        <path d="M88,268 L88,284 L104,284" />
        <path d="M356,284 L372,284 L372,268" />
        <line x1="68" y1="188" x2="96" y2="188" />
        <line x1="364" y1="188" x2="392" y2="188" />
      </g>

      {/* Precision pack & blister inspection plate */}
      <rect
        x="116"
        y="114"
        width="228"
        height="148"
        rx="14"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.4"
      />

      {/* Left blister capsule wells */}
      <rect
        x="134"
        y="134"
        width="54"
        height="30"
        rx="15"
        fill="var(--pop-soft)"
        stroke="var(--pop)"
        strokeWidth="1.3"
      />
      <line x1="161" y1="134" x2="161" y2="164" stroke="var(--pop)" strokeWidth="1" opacity="0.6" />

      <rect
        x="134"
        y="173"
        width="54"
        height="30"
        rx="15"
        fill="none"
        stroke="var(--line)"
        strokeWidth="1.3"
      />
      <line x1="161" y1="173" x2="161" y2="203" stroke="var(--line)" strokeWidth="1" />

      <rect
        x="134"
        y="212"
        width="54"
        height="30"
        rx="15"
        fill="none"
        stroke="var(--line)"
        strokeWidth="1.3"
      />
      <line x1="161" y1="212" x2="161" y2="242" stroke="var(--line)" strokeWidth="1" />

      {/* Center fine divider */}
      <line x1="204" y1="130" x2="204" y2="246" stroke="var(--line)" strokeWidth="1" />

      {/* Right NAFDAC optical crop & verification status */}
      <text
        x="218"
        y="146"
        fontSize="9"
        fontWeight="600"
        letterSpacing="1.4"
        fill="var(--ink-muted)"
        fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
      >
        NAFDAC NRN
      </text>

      <rect
        x="218"
        y="156"
        width="108"
        height="34"
        rx="7"
        fill="var(--danger-soft)"
        stroke="var(--danger)"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      <text
        x="272"
        y="178"
        textAnchor="middle"
        fontSize="15"
        fontWeight="700"
        fill="var(--ink)"
        fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
      >
        01-8842
      </text>

      <text
        x="218"
        y="210"
        fontSize="9"
        fontWeight="700"
        letterSpacing="0.9"
        fill="var(--danger)"
        fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
      >
        PREFIX MISMATCH
      </text>
      <text
        x="218"
        y="224"
        fontSize="10"
        fill="var(--ink-muted)"
        fontFamily="Segoe UI, system-ui, sans-serif"
      >
        Yoghurt prefix on drug
      </text>

      <circle cx="222" cy="242" r="3" fill="var(--ok)" />
      <text
        x="230"
        y="245"
        fontSize="9"
        fontWeight="600"
        letterSpacing="1"
        fill="var(--ok)"
        fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
      >
        0 KB CLOUD
      </text>

      {/* Calm verification signal baseline curve */}
      <path
        d="M55,342 C115,342 135,310 185,310 C235,310 250,358 300,358 C345,358 365,332 405,332"
        fill="none"
        stroke="var(--ok)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="185" cy="310" r="4" fill="var(--pop)" />
      <circle cx="300" cy="358" r="4" fill="var(--danger)" />
    </svg>
  );
}

export function HybridTopologyDiagram() {
  return (
    <svg
      viewBox="0 0 1120 230"
      className="w-full"
      role="img"
      aria-label="4-stage hybrid verification architecture diagram"
    >
      {/* Subtle horizontal dashed connectors */}
      <path
        d="M245,88 C268,88 274,88 295,88"
        fill="none"
        stroke="var(--pop)"
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />
      <path
        d="M520,88 C542,88 548,88 570,88"
        fill="none"
        stroke="var(--ok)"
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />
      <path
        d="M795,88 C818,88 824,88 845,88"
        fill="none"
        stroke="var(--pop)"
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />

      {/* 01 On-Device Vision */}
      <g transform="translate(20,20)">
        <rect
          x="0"
          y="0"
          width="225"
          height="190"
          rx="16"
          fill="var(--bg)"
          stroke="var(--line)"
          strokeWidth="1.2"
        />
        <circle cx="32" cy="32" r="13" fill="var(--pop-soft)" />
        <text
          x="32"
          y="36"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="var(--pop)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          01
        </text>
        <text
          x="206"
          y="35"
          textAnchor="end"
          fontSize="9"
          fontWeight="600"
          fill="var(--ink-muted)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          PREFER_ON_DEVICE
        </text>
        <rect
          x="74"
          y="56"
          width="76"
          height="42"
          rx="8"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.3"
        />
        <line x1="86" y1="71" x2="122" y2="71" stroke="var(--pop)" strokeWidth="2" strokeLinecap="round" />
        <line x1="86" y1="83" x2="138" y2="83" stroke="var(--line)" strokeWidth="1.6" strokeLinecap="round" />
        <text x="20" y="132" fontSize="15" fontWeight="600" fill="var(--ink)">
          On-Device Vision
        </text>
        <text x="20" y="154" fontSize="12" fill="var(--ink-muted)">
          Chrome Nano reads packs
        </text>
        <text x="20" y="172" fontSize="12" fill="var(--ink-muted)">
          offline; escalates on glare.
        </text>
      </g>

      {/* 02 Private Health Vault */}
      <g transform="translate(295,20)">
        <rect
          x="0"
          y="0"
          width="225"
          height="190"
          rx="16"
          fill="var(--bg)"
          stroke="var(--line)"
          strokeWidth="1.2"
        />
        <circle cx="32" cy="32" r="13" fill="var(--ok-soft)" />
        <text
          x="32"
          y="36"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="var(--ok)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          02
        </text>
        <text
          x="206"
          y="35"
          textAnchor="end"
          fontSize="9"
          fontWeight="600"
          fill="var(--ink-muted)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          ONLY_ON_DEVICE
        </text>
        <circle cx="112" cy="76" r="22" fill="none" stroke="var(--line)" strokeWidth="1.3" />
        <rect
          x="101"
          y="74"
          width="22"
          height="16"
          rx="4"
          fill="var(--surface)"
          stroke="var(--ok)"
          strokeWidth="1.5"
        />
        <path
          d="M106,74 V68 A6,6 0 0 1 118,68 V74"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1.4"
        />
        <text x="20" y="132" fontSize="15" fontWeight="600" fill="var(--ink)">
          Private Health Vault
        </text>
        <text x="20" y="154" fontSize="12" fill="var(--ink-muted)">
          Local interaction check in
        </text>
        <text x="20" y="172" fontSize="12" fill="var(--ink-muted)">
          EN, Pidgin &amp; Yoruba · 0 KB.
        </text>
      </g>

      {/* 03 Recalls & Pharmacies */}
      <g transform="translate(570,20)">
        <rect
          x="0"
          y="0"
          width="225"
          height="190"
          rx="16"
          fill="var(--bg)"
          stroke="var(--line)"
          strokeWidth="1.2"
        />
        <circle cx="32" cy="32" r="13" fill="var(--pop-soft)" />
        <text
          x="32"
          y="36"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="var(--pop)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          03
        </text>
        <text
          x="206"
          y="35"
          textAnchor="end"
          fontSize="9"
          fontWeight="600"
          fill="var(--ink-muted)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          ONLY_IN_CLOUD
        </text>
        <circle cx="112" cy="76" r="22" fill="none" stroke="var(--pop)" strokeWidth="1.2" strokeDasharray="3 3" />
        <path
          d="M112,59 C104,59 99,65 99,72 C99,81 112,94 112,94 C112,94 125,81 125,72 C125,65 120,59 112,59 Z"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.4"
        />
        <circle cx="112" cy="72" r="3.5" fill="var(--pop)" />
        <text x="20" y="132" fontSize="15" fontWeight="600" fill="var(--ink)">
          Recalls &amp; Pharmacies
        </text>
        <text x="20" y="154" fontSize="12" fill="var(--ink-muted)">
          Live NAFDAC/FDA recall
        </text>
        <text x="20" y="172" fontSize="12" fill="var(--ink-muted)">
          grounding &amp; verified maps.
        </text>
      </g>

      {/* 04 Counter Proof Slip */}
      <g transform="translate(845,20)">
        <rect
          x="0"
          y="0"
          width="255"
          height="190"
          rx="16"
          fill="var(--bg)"
          stroke="var(--line)"
          strokeWidth="1.2"
        />
        <circle cx="32" cy="32" r="13" fill="var(--danger-soft)" />
        <text
          x="32"
          y="36"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="var(--danger)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          04
        </text>
        <text
          x="236"
          y="35"
          textAnchor="end"
          fontSize="9"
          fontWeight="600"
          fill="var(--ink-muted)"
          fontFamily="Cascadia Mono, Consolas, ui-monospace, monospace"
        >
          PREFER_IN_CLOUD
        </text>
        <rect
          x="84"
          y="58"
          width="20"
          height="32"
          rx="3"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.2"
        />
        <rect x="110" y="58" width="20" height="32" rx="3" fill="var(--pop)" />
        <rect
          x="136"
          y="58"
          width="20"
          height="32"
          rx="3"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.2"
        />
        <rect x="162" y="58" width="20" height="32" rx="3" fill="var(--danger)" />
        <text x="20" y="132" fontSize="15" fontWeight="600" fill="var(--ink)">
          Counter Proof Slip
        </text>
        <text x="20" y="154" fontSize="12" fill="var(--ink-muted)">
          Multi-pack basket slip &amp;
        </text>
        <text x="20" y="172" fontSize="12" fill="var(--ink-muted)">
          queued NAFDAC alert draft.
        </text>
      </g>
    </svg>
  );
}
