# #BuildHybridAI 2026 — Devpost copy (NafCheck)

Paste/adapt into the Devpost submission form. Keep pharmacy off the opening of the video.

## One-line value proposition

NafCheck is a counter-side trust boundary: Chrome Gemini Nano reads medicine packs offline (**Checked offline · 0 KB uploaded**), TypeScript proves whether a NAFDAC number belongs to *this* product (**Registry match**, not “chemically safe”), and cloud Gemini is only used for **Live recall check · Cloud** when signal returns.

## How we used Firebase AI Logic

- `InferenceMode.PREFER_ON_DEVICE` — pack OCR → structured JSON (`onDeviceParams` + `inCloudParams` schemas); validation-gated cloud vision escalate on foil/tiny print.
- `InferenceMode.ONLY_ON_DEVICE` — private medication / allergy clash summaries; cabinet never leaves the browser.
- `InferenceMode.ONLY_IN_CLOUD` — live recall Search Grounding (+ Maps pharmacy as a quiet fallback), with free-tier / offline snapshot degradation after Sprint quota expires.
- `InferenceMode.PREFER_IN_CLOUD` — anonymous NAFDAC alert draft + Firestore offline queue.
- App Check (debug token localhost / reCAPTCHA Enterprise prod), Remote Config model names, Firestore sync for queued alerts.
- UI surfaces the hybrid boundary with shopper trust pills; Judge mode exposes routing, Nano warm-up, latency, and the verified registry index.

## Features (short)

- Multi-pack **Counter proof slip** (WhatsApp copy) before paying  
- Clone / food-prefix / inactive licence / registry-match cases  
- Private **My meds** with EN / Pidgin / Yoruba static warnings  
- Live recalls on the default verdict path  
- Judge mode for hackathon verification without cluttering shoppers  

## Demo video shot list (~3 min)

1. 0:00–0:40 — **Try 4-pack counter visit** → Do not buy (clone) + Counter slip (4)  
2. 0:40–1:20 — Real pack photo scan; show **Checked offline · 0 KB uploaded**  
3. 1:20–1:50 — **My meds** Warfarin clash; same 0 KB pill  
4. 1:50–2:30 — **Check live recalls** → **Live recall check · Cloud** (or honest offline fallback)  
5. 2:30–2:50 — Judge On: Auto / Offline 0 KB / Cloud  
6. 2:50–3:00 — Scope line: registry match ≠ tablet chemistry  

## Links checklist

- [x] Public GitHub: https://github.com/emarc99/nafcheck (Apache-2.0 `LICENSE`)  
- [x] Hosted demo: https://nafcheck.vercel.app (SSO protection off; set Vercel `VITE_*` Firebase env for cloud path)  
- [ ] Public YouTube ≤3 min (record Sat — shot list above)  
- [ ] Platform on form: **Web (Chrome)**  
- [ ] Confirm **new** project during submission period (NafCheck; not SlipsLedger)  
- [ ] Point Firebase AI / App Check at a **permanent** project before Sprint 3 expires (judging Dec 10–16)  
