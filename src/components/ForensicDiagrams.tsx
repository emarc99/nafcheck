export function ForensicPipelineDiagram({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? "#FFFFFF" : "#09090B";
  const subText = dark ? "#CBD5E1" : "#475569";
  const cardBg = dark ? "#111827" : "#FFFFFF";
  const faintBg = dark ? "#1E293B" : "#F8FAFC";

  return (
    <svg
      viewBox="0 0 620 260"
      className="h-auto w-full"
      role="img"
      aria-label="Pack-vs-Registry Forensics Vector Schematic"
    >
      {/* Step 1: Optical Crop */}
      <rect
        x="8"
        y="24"
        width="164"
        height="176"
        rx="8"
        fill={cardBg}
        stroke={stroke}
        strokeWidth="2"
      />
      <text
        x="20"
        y="46"
        fontSize="12"
        fontWeight="700"
        fill={stroke}
        fontFamily="ui-monospace, monospace"
      >
        01 OPTICAL CROP
      </text>
      <rect
        x="24"
        y="64"
        width="132"
        height="84"
        rx="4"
        fill={faintBg}
        stroke="#00B85C"
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <text
        x="34"
        y="96"
        fontSize="13"
        fontWeight="700"
        fill={stroke}
        fontFamily="system-ui, sans-serif"
      >
        Lonart-DS
      </text>
      <text
        x="34"
        y="116"
        fontSize="12"
        fill={subText}
        fontFamily="ui-monospace, monospace"
      >
        NRN: A4-5363
      </text>
      <text
        x="34"
        y="136"
        fontSize="12"
        fill={subText}
        fontFamily="ui-monospace, monospace"
      >
        EXP: 02/2029
      </text>
      <rect x="24" y="160" width="132" height="24" rx="4" fill="#00B85C" />
      <text
        x="90"
        y="176"
        textAnchor="middle"
        fontSize="12"
        fontWeight="700"
        fill="#FFFFFF"
        fontFamily="ui-monospace, monospace"
      >
        0 KB UPLOADED
      </text>

      {/* Arrow 1 */}
      <line x1="176" y1="112" x2="212" y2="112" stroke={stroke} strokeWidth="2" />
      <polygon points="212,107 222,112 212,117" fill={stroke} />

      {/* Step 2: Code Guard */}
      <rect
        x="226"
        y="24"
        width="170"
        height="176"
        rx="8"
        fill={cardBg}
        stroke="#0038FF"
        strokeWidth="2.5"
      />
      <rect x="226" y="24" width="170" height="30" rx="6" fill="#0038FF" />
      <text
        x="238"
        y="44"
        fontSize="12"
        fontWeight="700"
        fill="#FFFFFF"
        fontFamily="ui-monospace, monospace"
      >
        02 CODE GUARD
      </text>
      <text
        x="240"
        y="78"
        fontSize="12"
        fontWeight="700"
        fill={stroke}
        fontFamily="system-ui, sans-serif"
      >
        Greenbook Lookup
      </text>
      <text
        x="240"
        y="98"
        fontSize="12"
        fill={subText}
        fontFamily="ui-monospace, monospace"
      >
        #A4-5363 -&gt; Zapar
      </text>
      <text
        x="240"
        y="116"
        fontSize="12"
        fill={subText}
        fontFamily="ui-monospace, monospace"
      >
        Active: Paracetamol
      </text>
      <line x1="240" y1="130" x2="382" y2="130" stroke="#94A3B8" strokeWidth="1" strokeOpacity="0.4" />
      <text
        x="240"
        y="150"
        fontSize="12"
        fontWeight="700"
        fill={stroke}
        fontFamily="system-ui, sans-serif"
      >
        Prefix &amp; Date Math
      </text>
      <text
        x="240"
        y="170"
        fontSize="12"
        fill={subText}
        fontFamily="ui-monospace, monospace"
      >
        Artemether != Para
      </text>
      <text
        x="240"
        y="186"
        fontSize="12"
        fontWeight="700"
        fill="#E60023"
        fontFamily="ui-monospace, monospace"
      >
        0% LLM TRUST
      </text>

      {/* Arrow 2 */}
      <line x1="400" y1="112" x2="436" y2="112" stroke={stroke} strokeWidth="2" />
      <polygon points="436,107 446,112 436,117" fill={stroke} />

      {/* Step 3: Forensic Verdict */}
      <rect
        x="450"
        y="24"
        width="162"
        height="176"
        rx="8"
        fill="#E60023"
        stroke={stroke}
        strokeWidth="2"
      />
      <text
        x="464"
        y="48"
        fontSize="12"
        fontWeight="700"
        fill="#FFFFFF"
        fontFamily="ui-monospace, monospace"
      >
        03 VERDICT
      </text>
      <circle cx="531" cy="96" r="24" fill="#FFFFFF" />
      <text
        x="531"
        y="104"
        textAnchor="middle"
        fontSize="24"
        fontWeight="900"
        fill="#E60023"
        fontFamily="system-ui, sans-serif"
      >
        !
      </text>
      <text
        x="531"
        y="146"
        textAnchor="middle"
        fontSize="13"
        fontWeight="800"
        fill="#FFFFFF"
        fontFamily="system-ui, sans-serif"
      >
        CLONED NUMBER
      </text>
      <text
        x="531"
        y="166"
        textAnchor="middle"
        fontSize="12"
        fill="#FEE2E2"
        fontFamily="ui-monospace, monospace"
      >
        Paracetamol NRN
      </text>
      <text
        x="531"
        y="184"
        textAnchor="middle"
        fontSize="12"
        fill="#FEE2E2"
        fontFamily="ui-monospace, monospace"
      >
        on Malaria Carton
      </text>

      <text
        x="8"
        y="234"
        fontSize="12"
        fontWeight="600"
        fill={subText}
        fontFamily="ui-monospace, monospace"
      >
        MODEL EXTRACTS JSON · DETERMINISTIC TYPESCRIPT PROVES COUNTERFEIT CLONES
      </text>
    </svg>
  );
}

export function HybridTopologyDiagram() {
  return (
    <svg
      viewBox="0 0 980 170"
      className="h-auto w-full"
      role="img"
      aria-label="Firebase AI Logic Four InferenceModes Architecture"
    >
      {/* Mode 1 */}
      <rect x="4" y="10" width="228" height="148" rx="8" fill="#FFFFFF" stroke="#09090B" strokeWidth="1.5" />
      <rect x="4" y="10" width="228" height="28" rx="6" fill="#00B85C" />
      <text x="16" y="29" fontSize="12" fontWeight="700" fill="#FFFFFF" fontFamily="ui-monospace, monospace">
        PREFER_ON_DEVICE
      </text>
      <text x="16" y="60" fontSize="13" fontWeight="700" fill="#09090B" fontFamily="system-ui, sans-serif">
        Pack OCR Scanner
      </text>
      <text x="16" y="82" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        Chrome Nano GPU first
      </text>
      <text x="16" y="102" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        Fallback: 3.5 Flash Lite
      </text>
      <text x="16" y="138" fontSize="12" fontWeight="700" fill="#00B85C" fontFamily="ui-monospace, monospace">
        Works Offline in Market
      </text>

      {/* Mode 2 */}
      <rect x="252" y="10" width="228" height="148" rx="8" fill="#FFFFFF" stroke="#09090B" strokeWidth="1.5" />
      <rect x="252" y="10" width="228" height="28" rx="6" fill="#09090B" />
      <text x="264" y="29" fontSize="12" fontWeight="700" fill="#00E676" fontFamily="ui-monospace, monospace">
        ONLY_ON_DEVICE
      </text>
      <text x="264" y="60" fontSize="13" fontWeight="700" fill="#09090B" fontFamily="system-ui, sans-serif">
        Private Health Vault
      </text>
      <text x="264" y="82" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        IndexedDB Meds + Allergies
      </text>
      <text x="264" y="102" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        EN | Pidgin | Yoruba rules
      </text>
      <text x="264" y="138" fontSize="12" fontWeight="700" fill="#09090B" fontFamily="ui-monospace, monospace">
        0 KB Cloud Leakage
      </text>

      {/* Mode 3 */}
      <rect x="500" y="10" width="228" height="148" rx="8" fill="#FFFFFF" stroke="#09090B" strokeWidth="1.5" />
      <rect x="500" y="10" width="228" height="28" rx="6" fill="#0038FF" />
      <text x="512" y="29" fontSize="12" fontWeight="700" fill="#FFFFFF" fontFamily="ui-monospace, monospace">
        ONLY_IN_CLOUD
      </text>
      <text x="512" y="60" fontSize="13" fontWeight="700" fill="#09090B" fontFamily="system-ui, sans-serif">
        Search &amp; Maps Grounding
      </text>
      <text x="512" y="82" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        Live NAFDAC / WHO Recalls
      </text>
      <text x="512" y="102" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        Licensed Pharmacy Links
      </text>
      <text x="512" y="138" fontSize="12" fontWeight="700" fill="#0038FF" fontFamily="ui-monospace, monospace">
        Graceful Free-Tier Fallback
      </text>

      {/* Mode 4 */}
      <rect x="748" y="10" width="228" height="148" rx="8" fill="#FFFFFF" stroke="#09090B" strokeWidth="1.5" />
      <rect x="748" y="10" width="228" height="28" rx="6" fill="#E60023" />
      <text x="760" y="29" fontSize="12" fontWeight="700" fill="#FFFFFF" fontFamily="ui-monospace, monospace">
        PREFER_IN_CLOUD
      </text>
      <text x="760" y="60" fontSize="13" fontWeight="700" fill="#09090B" fontFamily="system-ui, sans-serif">
        Med Safety Alert Queue
      </text>
      <text x="760" y="82" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        Plain-text sf.alerts report
      </text>
      <text x="760" y="102" fontSize="12" fill="#475569" fontFamily="system-ui, sans-serif">
        Firestore Offline Persist
      </text>
      <text x="760" y="138" fontSize="12" fontWeight="700" fill="#E60023" fontFamily="ui-monospace, monospace">
        Syncs On Reconnect
      </text>
    </svg>
  );
}
