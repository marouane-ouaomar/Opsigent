# Opsigent — Firebase AI Logic Hybrid Inference Hackathon submission

**Platform:** Web (Chrome) · **License:** Apache-2.0 · **Hosting:** Firebase Hosting

> Before submitting, fill in the links at the bottom and complete the first-run checklist in `README.md` §9 — several items (live AI calls, on-device download, Firestore rules tests) could not be executed while the code was written.

## 1. Project name and one-line description
**Opsigent** — an AI-powered operational continuity platform that turns shift handover notes into structured, trackable intelligence, using private on-device AI first and cloud AI only with consent.

## 2. Problem statement
In shift-based operations, critical information is lost at every handover: a recurring machine fault, an unanswered maintenance request, an instruction for "next shift". Notes are free text, scattered across paper, chat and memory, and nobody sees that the same problem has now happened on three consecutive shifts. Frontline workers have little time, often poor connectivity, and legitimate privacy concerns about sending operational notes to the cloud.

## 3. Product functionality
- **Handover workflow:** write a note → AI extracts incidents, actions taken, unresolved items, next-shift instructions and *what the note doesn't say* → worker edits and confirms → saved.
- **Handover history** with search, team/shift/status/date filters, pagination, correction trail.
- **Tasks** (assignment is always a human decision) and **incidents** (human-confirmed severity, append-only status history, safety flag for human assessment).
- **Live operations** briefing for the incoming shift; overview dashboard with metrics computed from Firestore.
- **AI insights** for managers: recurring equipment problems and issues unresolved across shifts, each citing source handovers.
- **Roles** (worker / supervisor / admin) enforced by Firestore rules.
- **Offline-first PWA:** installable; offline drafts in IndexedDB; idempotent sync with conflict resolution (never overwrites).
- Demo workspace "Northstar Manufacturing" with synthetic data (Equipment A fails across three shifts).

## 4. How Firebase AI Logic is used
- `firebase/ai` (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`, `InferenceSource`, `Schema`) is imported in `src/firebase/ai-logic.ts` (loaded lazily) and called at runtime from `src/services/ai/`.
- **Extraction:** `InferenceMode.PREFER_ON_DEVICE` (cloud fallback when permitted) or `ONLY_ON_DEVICE` (local-only). `model.initializeDeviceModel(onProgress)` is called from an explicit user click with a real progress UI; no claim is made that the model is ready without it.
- **Insights:** `InferenceMode.ONLY_IN_CLOUD` over confirmed records selected by deterministic Firestore queries.
- **Inference-source transparency:** the badge reads `response.inferenceSource` (`on_device` / `in_cloud`), stores it with each AI-assisted handover, and shows "Route not reported" if the SDK doesn't say. Unit tests (mocked SDK) cover all three outcomes.
- Structured output: Zod validation + schema constraints for both routes.
- Anti-hallucination: literal evidence-quote verification; model never supplies counts; cited handover IDs are validated.

## 5. On-device and cloud architecture
```
Note ──► policy (org allows cloud? user consented? Remote Config on? online? local-only?)
          ├─ cloud permitted ─► PREFER_ON_DEVICE ─► Gemini Nano (Chrome) ─┐
          │                                  └─ else Gemini in cloud ──────┤
          └─ not permitted  ─► ONLY_ON_DEVICE  (never leaves the device) ──┤
                                                                           ▼
                         Zod validate → evidence check → worker reviews/edits → confirm → Firestore
Confirmed handovers ─► deterministic aggregation (counts per asset/shift) ─► ONLY_IN_CLOUD ─► Zod + ID check ─► insight (AI-generated, manager review)
```

## 6. Supported devices and limitations
- On-device inference: **desktop Chrome 139+** on compatible hardware, after the one-time model download. Not available on mobile browsers; the mobile PWA never claims it.
- Phones/tablets: cloud AI (if allowed), manual entry, and full offline drafts.
- Hybrid mode is single-turn text with structured output; no local chat, tools, PDF, audio or video.

## 7. Firebase products used
Authentication · Cloud Firestore (rules + composite indexes) · Firebase AI Logic · App Check (reCAPTCHA Enterprise; debug provider for development) · Remote Config · Hosting.

## 8. Privacy and security approach
Deny-by-default Firestore rules with role and team scoping; append-only audit data; consent required for cloud (org policy + personal + kill switch); local-only mode; insights send only confirmed structured content (no raw notes, names or emails) after per-run confirmation; no secrets or debug tokens in the repo; no raw prompts stored or logged; AI never makes safety decisions or assigns people.

## 9. How to run the project
See `README.md` (§3–§8). In short: create a Firebase project, enable Auth/Firestore/AI Logic/App Check, `cp .env.example .env`, `npm install`, `npm run dev`, then `firebase deploy --only hosting,firestore`.

## 10. Demonstration instructions (for judges)
1. Open the hosted URL in **desktop Chrome**. Create an account → **Try the demo workspace**.
2. Settings → AI: note App Check status; allow cloud fallback; optionally *Download and set up* the on-device model.
3. New handover → pick the **Morning** sample note → **Extract with AI** → observe the **route badge** → edit → confirm.
4. Repeat with Afternoon and Night samples.
5. Overview / Live operations show the unresolved Equipment A issue carried forward.
6. **AI insights → Analyze in the cloud** → open the cited handovers.
7. Go offline (DevTools) and write a handover; reconnect and watch it sync.

## 11. Known limitations
See `README.md` §1 and §13. Notably: rules tests and live-Firebase workflows must be run by you before submission; cloud model ID should be verified against current docs; web only.

---

## Suggested 3-minute demo script
| Time | On screen | Say |
|---|---|---|
| 0:00–0:15 | Auth page → demo workspace | "Shift handovers lose information. Opsigent keeps every shift informed — with AI that stays private by default." |
| 0:15–0:40 | Settings → AI | "App Check is active. On-device Gemini Nano via Firebase AI Logic hybrid inference; cloud is opt-in per person and per organization." Show download progress / ready state. |
| 0:40–1:25 | New handover → Morning note → Extract | "`PREFER_ON_DEVICE`: local model first." Point at the **On-device** badge. Show original note beside extraction, an "Not found in note" flag if any, edit one field, confirm. |
| 1:25–1:45 | Turn off cloud consent or use a non-supported browser | "No local model? Cloud fallback only if allowed — and the badge says **Cloud**." |
| 1:45–2:05 | Afternoon/Night handovers → Live operations | "Equipment A is still open; the incoming shift sees it immediately." Create a task from the unresolved item (human assigns). |
| 2:05–2:35 | AI insights | "`ONLY_IN_CLOUD`: counts are computed from Firestore; AI words it and must cite handovers." Click a source link. |
| 2:35–2:55 | DevTools offline → write → reconnect | "Offline drafts sync safely; conflicts never overwrite." |
| 2:55–3:00 | Logo | "Opsigent. Nothing important gets lost." |

## Links (fill in)
- Hosted app: `https://<your-project>.web.app`
- Repository: `<public GitHub/GitLab URL>`
- Demo video (≤ 3 min, public YouTube): `<URL>`
