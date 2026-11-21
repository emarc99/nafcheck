# NafCheck — Offline Counterfeit Medicine & Pack Forensics

> **CLONED NUMBER DETECTED · 0 KB Health Data Uploaded**  
> Built for **#BuildHybridAI 2026** (`Best Web/Chrome` target) using **Firebase AI Logic (`firebase@13.4.0+`)**, Chrome built-in **Gemini Nano**, deterministic TypeScript registry forensics, and IndexedDB.

A counterfeit antimalarial box can print a real NAFDAC registration number stolen from a box of Paracetamol. Inside dense markets where cellular data drops, cloud-only verification fails—and patients checking interactions against private prescriptions should never leak their health profile to remote servers.

**NafCheck** pairs Chrome on-device Gemini Nano with deterministic TypeScript code guards ("the model speaks, code checks") to inspect medicine packaging offline, catch cloned registration numbers and impossible expiry stamps against real **NAFDAC Greenbook** and **US OpenFDA** records, screen private drug interactions locally, and reconnect to Firebase Cloud Grounding for live recalls and pharmacy verification.

---

## Hybrid Architecture (`InferenceMode` Routing)

| NafCheck Capability | `InferenceMode` | Model / Runtime | Behavior & Fallback |
|---|---|---|---|
| **1. Pack Forensics Scanner** (`src/ai/pack-scanner.ts`) | `InferenceMode.PREFER_ON_DEVICE` | Chrome Gemini Nano (`image` + `text`) → fallback `gemini-3.5-flash-lite` | Extracts structured JSON (`Schema.object` / `responseConstraint`) from cropped carton/foil images (`image/jpeg` or `image/png`) locally; falls back cleanly to cloud if Nano is unavailable. |
| **2. Zero-Leak Private Interaction Guard** (`src/ai/privacy-guard.ts`) | `InferenceMode.ONLY_ON_DEVICE` | Chrome Gemini Nano (`text`) + deterministic rule matrix | Evaluates extracted active ingredients against your local IndexedDB cabinet (`0 KB` uploaded). Summarizes verified rules in canonical English locally and renders static vetted warnings in **English**, **Nigerian Pidgin**, and **Yoruba** by `ruleId`. |
| **3. Live Recall Verification** (`src/ai/live-recalls.ts`) | `InferenceMode.ONLY_IN_CLOUD` | `gemini-3.8-flash` + `{ googleSearch: {} }` | Runs Google Search Grounding (`searchEntryPoint` Shadow DOM + source citations) when billed quota is active; gracefully falls back to free-tier `gemini-3.8-flash` + bundled OpenFDA enforcement snapshots if unbilled. |
| **4. Pharmacy Verification Lookup** (`src/ai/nearby-care.ts`) | `InferenceMode.ONLY_IN_CLOUD` | `gemini-3.8-flash` + `{ googleMaps: {} }` | Informational licensed-pharmacy lookup rendering raw `groundingChunks` place links + Google Maps attribution (`retrievalConfig.latLng`); degrades cleanly to official PCN/NAFDAC/FDA directories offline or on free tier. |
| **5. NAFDAC Med Safety Report Drafter** (`src/ai/report-drafter.ts`) | `InferenceMode.PREFER_IN_CLOUD` | `gemini-3.8-flash` → fallback Chrome Nano | Drafts anonymous pharmacovigilance alerts for `sf.alerts@nafdac.gov.ng` and queues via Firestore offline persistence + IndexedDB (`src/store/firestore-sync.ts`). |

```mermaid
flowchart LR
    Cam[Webcam ROI Crop / Upload / 1280x860 Sample Pack] --> Nano[Chrome Gemini Nano PREFER_ON_DEVICE]
    Cam -->|Nano unavailable| CloudLite[Gemini 3.5 Flash Lite IN_CLOUD]
    Nano --> JSON[Structured PackExtraction JSON]
    CloudLite --> JSON
    JSON --> Guard[Deterministic TypeScript Guard]
    DB[(IndexedDB: 225 Verifiable NAFDAC + OpenFDA Rows)] --> Guard
    Guard -->|OCR Norm + Cloned-Number Diff + EXP Math| Verdict[CODE_VERIFIED Forensic Report]
    Cabinet[(IndexedDB: Private Meds & Allergies)] --> Priv[ONLY_ON_DEVICE Interaction Guard]
    JSON --> Priv
    Verdict -->|Online| Recalls[ONLY_IN_CLOUD Search & Maps Grounding]
    Recalls -->|Post-Sprint Free Tier Fallback| Snapshot[(Verified Local Recalls & PCN Directory)]
    Verdict -->|Queue Anonymous Alert| FS[PREFER_IN_CLOUD Drafter + Firestore Offline Sync]
```

---

## Reproducible Verifiable Datasets (`0` Synthetic Registry Rows)

Every registry row and ongoing recall snapshot in `src/data/` is fetched directly from official public endpoints via reproducible scripts:

```bash
npm run fetch:data
```

- **NAFDAC Greenbook (`src/data/registry-verified.json`):** `179` real records queried from `https://greenbook.nafdac.gov.ng/` AJAX API (including active *Lonart-DS* `#04-9927`, *Augmentin 625 mg* `#04-1928`, *Zapar Extra* `#A4-5363`, and legacy/inactive *Coartem* listings accurately preserving `status`).
- **US FDA OpenFDA NDC (`src/data/registry-verified.json`):** `46` real OTC/prescription records from `https://api.fda.gov/drug/ndc.json` (including *Tylenol Extra Strength* `#50090-0005` for US desk testing).
- **Ongoing Enforcement Recalls (`src/data/recalls-verified.json`):** `25` live ongoing recall notices from `https://api.fda.gov/drug/enforcement.json?search=status:Ongoing&limit=25`.
- **Static Vetted Interactions (`src/data/interactions-vetted.json`):** `12` FDA DailyMed / WHO-cited interaction rules with pre-authored **English**, **Nigerian Pidgin**, and **Yoruba** warning copy mapped deterministically by `ruleId`.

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
3. Visit the localhost CPU benchmark harness first at **`http://localhost:5173/nano-benchmark.html`** to check `LanguageModel.availability()`, trigger model download on unmetered Wi-Fi, test cropped photos, and measure real latency (`ms`).
4. Visit **`http://localhost:5173/`** for the full **NafCheck** workspace.

### 3. Optional Firebase AI Logic, App Check & Firestore Setup
Copy `.env.example` to `.env.local` and populate your Firebase Web config + reCAPTCHA Enterprise key:
```bash
cp .env.example .env.local
```
For local `localhost` development with Firebase App Check enforcement enabled, set:
```env
VITE_APPCHECK_DEBUG_TOKEN=true
```
(Or supply a registered Firebase Console App Check debug token UUID.) Never commit `.env` or `.env.local`. When `.env.local` is omitted or billed Search/Maps Sprint quota expires, NafCheck automatically operates on-device via Chrome Nano (`PREFER_ON_DEVICE` / `ONLY_ON_DEVICE`) and degrades Search/Maps panels cleanly to bundled verified snapshots.

---

## Disclaimer & License

> **Medical Disclaimer:** NafCheck is an educational verification and counterfeit-awareness aid, not medical advice, emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing.

Licensed under the **Apache License 2.0** — see [LICENSE](./LICENSE).
