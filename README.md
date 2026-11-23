# NafCheck — Offline Counterfeit Medicine & Pack Forensics

> **CLONED NUMBER DETECTED · 0 KB Health Data Uploaded**  
> Built for **#BuildHybridAI 2026** (`Best Web/Chrome` target) using **Firebase AI Logic (`firebase@13.4.0+`)**, Chrome built-in **Gemini Nano (`nano_v3_gpu_component`)**, deterministic TypeScript registry forensics, and IndexedDB.

A counterfeit antimalarial box can print a real NAFDAC registration number stolen from a box of Paracetamol—or even a food/water registration prefix. Inside dense markets where cellular data drops, cloud-only verification fails—and patients checking interactions against private prescriptions should never leak their health profile to remote servers.

**NafCheck** pairs Chrome on-device Gemini Nano with deterministic TypeScript code guards (*"the model speaks, code checks"*) to inspect single-side or multi-side medicine cartons and foil blisters offline, catch cloned registration numbers and impossible expiry stamps against **`291`** real **NAFDAC Greenbook** and **US OpenFDA** records, screen private drug interactions locally (`0 KB` cloud egress), trigger validation-gated Cloud Vision escalation when foil glare or micro-print obscures on-device OCR, and reconnect to Firebase Cloud Grounding for live recalls and an interactive pharmacy map card.

---

## Hybrid Architecture (`InferenceMode` Routing)

| NafCheck Capability | `InferenceMode` | Model / Runtime | Behavior & Fallback |
|---|---|---|---|
| **1. Pack Forensics Scanner** (`src/ai/pack-scanner.ts`) | `InferenceMode.PREFER_ON_DEVICE` | Chrome Gemini Nano (`image` + `text`) → fallback / validation-gated escalation to `gemini-3.5-flash-lite` | Extracts structured JSON (`Schema.object` / `responseConstraint`) from 1 or 2 cropped pack sides (`image/jpeg` or `image/png`) locally; supports 90° rotation, Shade vs. Sunlight glare comparison, and 1-click Cloud Vision escalation if local OCR returns `FORMAT_INVALID` or empty NRN. |
| **2. Zero-Leak Private Interaction Guard** (`src/ai/privacy-guard.ts`) | `InferenceMode.ONLY_ON_DEVICE` | Chrome Gemini Nano (`text`) + deterministic rule matrix (`INT-001`–`INT-013`) | Evaluates extracted active ingredients against your local IndexedDB cabinet (`0 KB` uploaded). Summarizes verified rules in canonical English locally and renders static vetted warnings in **English**, **Nigerian Pidgin**, and **Yoruba** by `ruleId`. |
| **3. Live Recall Verification** (`src/ai/live-recalls.ts`) | `InferenceMode.ONLY_IN_CLOUD` | `gemini-3.8-flash` + `{ googleSearch: {} }` | Runs Google Search Grounding (`searchEntryPoint` Shadow DOM + source citations) when billed quota is active; gracefully falls back to `FREE_TIER_FALLBACK` + bundled `25` OpenFDA ongoing recalls offline or on free tier. |
| **4. Pharmacy Verification Lookup & Map Card** (`src/ai/nearby-care.ts`) | `InferenceMode.ONLY_IN_CLOUD` | `gemini-3.8-flash` + `{ googleMaps: {} }` | Informational licensed-pharmacy lookup capturing `groundingChunks[].maps` (`title`, `uri`, `placeId`) + query coordinates to drive selectable pharmacy place cards and an interactive Google Maps embed (`Data © Google Maps`); degrades cleanly to PCN/NAFDAC/FDA directories offline or on free tier. |
| **5. NAFDAC Med Safety Report Drafter** (`src/ai/report-drafter.ts`) | `InferenceMode.PREFER_IN_CLOUD` | `gemini-3.8-flash` → fallback Chrome Nano | Drafts anonymous plain-text pharmacovigilance alerts for `sf.alerts@nafdac.gov.ng` and queues via Firestore offline persistence + IndexedDB (`src/store/firestore-sync.ts`). |

```mermaid
flowchart LR
    Cam[Webcam / Multi-Side Carton / Foil Glare Crop] --> Nano[Chrome Gemini Nano PREFER_ON_DEVICE]
    Nano --> Guard[Deterministic TypeScript Guard]
    Nano -->|Invalid or empty NRN| CloudEsc[Validation-Gated Cloud Escalation: 3.5 Flash Lite]
    CloudEsc --> Guard
    DB[(IndexedDB: 291 Real NAFDAC + OpenFDA Rows)] --> Guard
    Guard -->|OCR Norm + Cloned-Number Diff + EXP Math| Verdict[CODE_VERIFIED Forensic Report]
    Cabinet[(IndexedDB: Private Meds & Allergies)] --> Priv[ONLY_ON_DEVICE Interaction Guard · 13 Rules]
    Verdict --> Priv
    Verdict -->|Online| CloudGround[ONLY_IN_CLOUD: Search Recalls + Maps Pharmacy Card]
    CloudGround -->|Offline / Free Tier Fallback| Snapshot[(25 FDA Recalls + PCN/NAFDAC Directories)]
    Verdict -->|Queue Anonymous Alert| FS[PREFER_IN_CLOUD Plain-Text Drafter + Firestore Offline Sync]
```

---

## Reproducible Verifiable Datasets & Real Physical Test Packs (`0` Synthetic Registry Rows)

Every registry row and ongoing recall snapshot in `src/data/` is fetched directly from official public endpoints via reproducible scripts:

```bash
npm run fetch:data
```

- **NAFDAC Greenbook (`src/data/registry-verified.json`):** **`242`** real records queried from `https://greenbook.nafdac.gov.ng/` AJAX API (including active *Lonart-DS* `#04-9927`, active *Emcap Paracetamol 500 mg* `#04-0261`, active *Zapar Extra* `#A4-5363`, active *Augmentin 625 mg* `#04-1928`, inactive *De-Deon's Syrup* `#04-4042`, and inactive *Coartem* `#B4-0262` accurately preserving `status`).
- **US FDA OpenFDA NDC (`src/data/registry-verified.json`):** **`49`** real OTC/prescription records from `https://api.fda.gov/drug/ndc.json` (`291` total records combined, including *Tylenol Extra Strength* `#50090-0005` for US desk testing).
- **Ongoing Enforcement Recalls (`src/data/recalls-verified.json`):** **`25`** live ongoing recall notices from `https://api.fda.gov/drug/enforcement.json?search=status:Ongoing&limit=25`.
- **Static Vetted Interactions (`src/data/interactions-vetted.json`):** **`13`** FDA DailyMed / WHO-cited interaction rules (`INT-001` through `INT-013`) with pre-authored **English**, **Nigerian Pidgin**, and **Yoruba** warning copy mapped deterministically by `ruleId`.
- **Real Physical Pack Bench Fixtures (`src/data/real-packs.json`):** **`7`** photographed retail packs in [`public/samples/real/`](./public/samples/real):
  - **3 Multi-Side Cartons (`Side 1 + Side 2`, 90° rotatable):** *De-Deon's Syrup* (`#04-4042`, Greenbook `Inactive`), *Erixyn 500* (`#A4-4392`, near-expiry `11/2026`, `Warfarin` interaction `INT-013`), and *May & Baker Paracetamol 500 mg* (`#04-0633`, space-separated date `12 2029`).
  - **4 Reflective Foil Blisters (`Diffused Shade` vs. `Direct Sunlight Glare`):** *Emcap Paracetamol 500 mg* (`#04-0261`, live Greenbook `Active`), *Metrone 400* (`#A11-0400`, triggers `INT-007` with `Warfarin`), *Emzor Chlorpheniramine 4 mg* (`#04-4054`), and *Jucopan 10 mg* (`#A4-5024`).

---

## Measured Chrome 157 Gemini Nano GPU Benchmarks

Measured locally on **Windows Chrome `157.0.8103.79`** (`Performance Class: High`, `12,147 MiB` VRAM, **`nano_v3_gpu_high_tier_model`**) via `http://localhost:5173/nano-benchmark.html`:

| Scenario / Pack | Mode & Network | Measured Latency | Observed Extraction & Code Guard Result |
|---|---|---:|---|
| Cloned antimalarial (`sample-counterfeit-cloned.png`) | `ON_DEVICE` (`0 KB` cloud) | `47,888 ms` cold / `30,132 ms` warm | Exact `A4-5363` + `02/2029` → caught `CLONED_NUMBER_SUSPECTED` |
| Real *Erixyn 500* carton front (raw full frame) | `ON_DEVICE` (`0 KB` cloud) | `31,572 ms` | Exact `A4-4392`, `Erythromycin Stearate BP 500 mg` (motivated 2-side capture for back expiry) |
| Real *M&B Paracetamol* English panel | `ON_DEVICE` (`0 KB` cloud) | `41,721 ms` | Exact `04-0633`, `Paracetamol B.P. 500mg`, `M & Baker Nigeria PLC` |
| Real *De-Deon's* carton (uncropped 6pt green-on-green) | `ON_DEVICE` (`0 KB` cloud) | `37,750 ms` | Brand/actives accurate; `"00101/00/00/04-05"` / `"00/00/00"` hallucination caught deterministically (`FORMAT_INVALID` + Cloud Escalation) |
| Private Health Guard (`INT-001`, Coartem × Azithromycin) | `ONLY_ON_DEVICE` (`0 KB` cloud) | `12,937 ms` | Canonical English + deterministic EN/Pidgin/Yoruba safety warning |
| `gemini-3.5-flash-lite` Cloud Vision fallback (`<=768px` JPG) | `ONLY_IN_CLOUD` | `1,874 – 3,722 ms` | Clean 2-side & vertical-foil OCR (`04-0261`, `04-0633`, `04-4042`, `A11-0400`) |

---

## Local Setup & Chrome Nano Benchmark

### Prerequisites
- **Node.js** `20+` (`npm 10+`) and **Chrome Desktop `139+`** (`localhost` required for `LanguageModel` & `getUserMedia`)
- Optional **Python 3.10+ + Pillow** only if regenerating `public/samples/*.png` via `scripts/generate-sample-packs.py`

### 1. Install Dependencies & Run Tests
```bash
npm install
npm test
npm run typecheck
npm run build
```

### 2. Enable On-Device Gemini Nano Multimodal in Chrome Desktop
1. Open `chrome://flags/#prompt-api-multimodal-input` (`#prompt-api-for-gemini-nano-multimodal-input` on Chrome 139–155) → set to **Enabled** → **Relaunch**.
2. Start the dev server:
   ```bash
   npm run dev
   ```
3. Visit the localhost benchmark harness first at **`http://localhost:5173/nano-benchmark.html`** to check `LanguageModel.availability()`, trigger model download on unmetered Wi-Fi, test cropped photos, and measure real latency (`ms`).
4. Visit **`http://localhost:5173/`** for the full **NafCheck** landing showcase and forensic workbench.

### 3. Firebase AI Logic, App Check & Production Hosting
Copy `.env.example` to `.env.local` and populate your Firebase Web config + reCAPTCHA Enterprise key:
```bash
cp .env.example .env.local
```
For local `localhost` development with Firebase App Check enforcement enabled, set:
```env
VITE_APPCHECK_DEBUG_TOKEN=true
```
(Or supply a registered Firebase Console App Check debug token UUID.) Never commit `.env` or `.env.local`.

For permanent **post-Sprint judging** (`Dec 10–16`), configure `.env.local` against a permanent free Spark Firebase project (Firebase AI Logic + Firestore + production `reCAPTCHA Enterprise` App Check) and deploy via `npm run build && firebase deploy --only hosting`. When billed Search/Maps Grounding quota is unavailable on Spark, NafCheck runs package scanning/privacy checks locally via Chrome Nano (`PREFER_ON_DEVICE` / `ONLY_ON_DEVICE`) and degrades Search/Maps panels cleanly to bundled verified recalls and PCN/NAFDAC directories.

---

## Disclaimer & License

> **Medical Disclaimer:** NafCheck is an educational verification and counterfeit-awareness aid, not medical advice, emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing.

Licensed under the **Apache License 2.0** — see [LICENSE](./LICENSE).
