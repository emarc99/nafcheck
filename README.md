# NafCheck — Counter-side trust boundary for medicine packs

> **Checked offline · 0 KB uploaded**  
> Built for **[#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/)** (`Best Web/Chrome`) with **Firebase AI Logic** hybrid inference (`firebase@13.4.0+`), Chrome **Gemini Nano**, and deterministic TypeScript forensics.

**Problem:** At a pharmacy counter with bad signal, buyers and PPMVs still need to decide before they pay. Looking up a NAFDAC number and seeing “registered” can *approve a clone* — a real yoghurt / paracetamol code printed on the wrong box. Private “will this clash with my meds?” checks must not upload a health list to the cloud.

**NafCheck** is a **counter-side trust boundary**, not another generic fake-drug lookup:

1. **Check pack** — Gemini Nano reads the carton offline (`PREFER_ON_DEVICE` / Offline 0 KB); code decides if the number belongs to *this* product (**Registry match** ≠ chemically genuine).
2. **Counter proof slip** — Multi-pack visit summary you can copy for WhatsApp before paying.
3. **My meds** — Private cabinet stays `ONLY_ON_DEVICE` (**Checked offline · 0 KB uploaded**).
4. When signal returns — **Live recall check · Cloud** (`ONLY_IN_CLOUD` + Search Grounding, with offline snapshot fallback). Pharmacy maps stay a quiet fallback, not the hero.

Shopper UI shows calm trust pills. Routing modes, Nano warm-up, latency, and the 291-row registry live under **Judge** mode.

---

## Links

- **Public repo:** https://github.com/emarc99/nafcheck  
- **Hosted demo:** https://nafcheck.vercel.app  
- **Devpost copy / video shot list:** [`SUBMISSION.md`](./SUBMISSION.md)

## Quick start

```bash
npm install
npm test
npm run typecheck
npm run build
cp .env.example .env.local   # Firebase Web config + App Check (see below)
npm run dev                  # http://127.0.0.1:5173
```

### Chrome on-device Gemini Nano
1. Enable multimodal Prompt API: `chrome://flags/#prompt-api-multimodal-input` (or `#prompt-api-for-gemini-nano-multimodal-input` on older Chrome) → Enabled → Relaunch.
2. Optional harness: `http://127.0.0.1:5173/nano-benchmark.html`

### Firebase / App Check
- Copy `.env.example` → `.env.local` with your **permanent** Firebase web app (judging Dec 10–16 must not depend on expired Sprint lab projects).
- Localhost: `VITE_APPCHECK_DEBUG_TOKEN=true` (or a registered debug token UUID).
- Production hosting: reCAPTCHA Enterprise site key + App Check enforced.

Never commit `.env.local`.

### Demo path for judges (≤3 min video)
1. **Try 4-pack counter visit** → clone + food-prefix + inactive + registry match on the **Counter proof slip** (instant local rules; banner explains this).
2. Scan **one real pack photo** (or Offline 0 KB in Judge) so `inferenceSource` is real on-device / cloud.
3. Open **My meds** → Warfarin (or preset) → clash check with **Checked offline · 0 KB uploaded**.
4. **Check live recalls** → show **Live recall check · Cloud** (Sprint quota) or clean offline fallback.
5. Flip **Judge On** ~15s for Auto / Offline 0 KB / Cloud + registry.

---

## Hybrid routing (Firebase AI Logic)

| Capability | `InferenceMode` | Default-path trust pill |
| --- | --- | --- |
| Pack scanner | `PREFER_ON_DEVICE` (escalates to cloud vision when digits fail) | Checked offline · 0 KB uploaded / Cloud clarity scan · Online |
| Private meds | `ONLY_ON_DEVICE` + deterministic interaction matrix | Checked offline · 0 KB uploaded |
| Live recalls | `ONLY_IN_CLOUD` + Google Search (free-tier / offline snapshot fallback) | Live recall check · Cloud |
| Report drafter | `PREFER_IN_CLOUD` | Queued anonymously; no cabinet data |
| Pharmacy maps | `ONLY_IN_CLOUD` + Maps (quiet tertiary screen) | Not in top nav |

Every response that matters surfaces **where inference ran** without a permanent developer HUD.

```mermaid
flowchart LR
  Pack[Pack photo / NAFDAC + product] --> Nano[Chrome Nano PREFER_ON_DEVICE]
  Nano --> Code[Deterministic registry forensics]
  Nano -->|Empty or invalid NRN| CloudVision[Cloud vision escalate]
  CloudVision --> Code
  Code --> Slip[Counter proof slip]
  Code --> Meds[ONLY_ON_DEVICE My meds]
  Code -->|Signal returns| Recalls[ONLY_IN_CLOUD live recalls]
```

---

## Data (0 synthetic registry rows)

```bash
npm run fetch:data
```

- **291** verified NAFDAC Greenbook + OpenFDA NDC rows (`src/data/registry-verified.json`)
- **25** ongoing OpenFDA enforcement recalls + regulator portals
- **13** vetted interaction rules with English / Nigerian Pidgin / Yoruba static warnings
- Real photographed packs under `public/samples/real/`

**Honesty:** A **Registry match** proves the *printed label* against this offline index (and optional live recalls). It does **not** prove tablet chemistry. Prefer larger Greenbook snapshots in production; this bundle is sized for offline demo + reproducible CI.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm test` | Vitest (registry rules + verifier) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Production Vite build → `dist/` |
| `npm run fetch:data` | Refresh verified registry / recalls |
| `firebase deploy --only hosting` | Host `dist/` (after `firebase login` + project select) |

License: **Apache-2.0** (`LICENSE`).
