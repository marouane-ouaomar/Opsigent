<p align="center">
  <img src="public/images/opsigent-logo.png" alt="Opsigent" width="340" />
</p>

<h3 align="center">Operational continuity, powered by AI.<br/>Every shift leaves the next shift informed. Nothing important gets lost.</h3>

<p align="center">
  Built for the <strong>Firebase AI Logic Hybrid Inference Hackathon</strong> · Platform: <strong>Web (Chrome)</strong> · License: <strong>Apache-2.0</strong>
</p>

<p align="center">
  <a href="https://opsigent.web.app/"><strong>Live demo</strong></a> ·
  <a href="https://youtu.be/YOUR-VIDEO-ID"><strong>Demo video (3 min)</strong></a> ·
  <a href="HACKATHON_SUBMISSION.md"><strong>Submission details</strong></a>
</p>

---

## Contents

1. [The problem](#the-problem)
2. [What Opsigent does](#what-opsigent-does)
3. [Firebase AI Logic hybrid inference](#firebase-ai-logic-hybrid-inference)
4. [Responsible AI and privacy](#responsible-ai-and-privacy)
5. [Supported devices and limitations](#supported-devices-and-limitations)
6. [Offline-first PWA](#offline-first-pwa)
7. [Architecture](#architecture)
8. [Run locally](#run-locally)
9. [Try the demo](#try-the-demo)
10. [Testing](#testing)
11. [Security](#security)
12. [Known limitations](#known-limitations)
13. [Hackathon requirements at a glance](#hackathon-requirements-at-a-glance)
14. [License](#license)

---

## The problem

In shift-based operations — manufacturing, warehouses, maintenance, logistics — critical information is lost at every handover. A machine that keeps stopping, a maintenance request nobody answered, an instruction for "the next shift": it lives in free-text notes, chat messages or someone's memory. Nobody notices that the *same* problem has now happened on three consecutive shifts.

Frontline workers have little time and sometimes poor connectivity. And sending operational notes to a cloud AI is not always acceptable.

## What Opsigent does

Opsigent turns fragmented shift handovers into structured, actionable operational intelligence, and connects frontline workers, supervisors and operations managers.

- **Handover workflow (the core).** Write a note naturally. Opsigent extracts incidents, actions taken, unresolved problems, next-shift instructions, and *what the note doesn't say*. The worker sees the original note beside the editable extraction, fixes anything, and **confirms before anything is saved**.
- **Handover history** with search, team / shift / status / date filters, cursor pagination, and an append-only correction trail. Confirmed records are immutable.
- **Tasks** created from unresolved items or manually. Nobody is assigned and no priority is set without a human decision.
- **Incidents** with human-confirmed severity, a safety flag for human assessment, and an append-only status history.
- **Live operations** — a briefing for the incoming shift, per team.
- **Overview dashboard** — all numbers are computed from Firestore, organized into a glance layer plus tabs (Summary, Handovers, Work, Activity, Insights).
- **AI insights for managers** — recurring equipment problems and issues unresolved across shifts, each linked to its source handovers.
- **Roles** — worker, supervisor, administrator — enforced by Firestore security rules, not just the UI.
- **Offline-first PWA** — installable, with offline drafts and safe synchronization.
- Responsive from phones (bottom navigation, one-handed flows) to large desktops (sidebar, dense lists). Light and dark themes.

The demo organization, **Northstar Manufacturing**, uses only synthetic data. The underlying model is not factory-specific.

## Firebase AI Logic hybrid inference

Opsigent's intelligence is built on the [Firebase AI Logic](https://firebase.google.com/docs/ai-logic) hybrid inference SDK for the web. All AI calls go through Firebase AI Logic — there is **no direct Gemini API key** anywhere in the app.

| Feature | Inference mode | Runs |
|---|---|---|
| Handover extraction | `InferenceMode.PREFER_ON_DEVICE` | Chrome's built-in Gemini Nano first; falls back to the cloud model **only if the user and organization allow it** |
| Handover extraction, local-only privacy mode | `InferenceMode.ONLY_ON_DEVICE` | Strictly on the device; never sent anywhere |
| Cross-shift insights (managers) | `InferenceMode.ONLY_IN_CLOUD` | Cloud, after an explicit confirmation on every run |

```mermaid
flowchart TD
    N[Handover note] --> P{Policy check}
    P -->|"org allows cloud AND user consented AND online"| H["PREFER_ON_DEVICE"]
    P -->|"otherwise"| L["ONLY_ON_DEVICE (never leaves the device)"]
    H --> D["Gemini Nano in Chrome"]
    H -.->|"local model unavailable"| C["Gemini in the cloud via Firebase AI Logic"]
    D --> V
    C --> V
    L --> V
    V["Zod validation, then evidence check against the note"] --> R["Worker reviews and edits"]
    R --> S["Confirm, then save to Firestore (stores inferenceSource)"]
    S --> A["Deterministic aggregation in code: counts per equipment and shift"]
    A --> I["ONLY_IN_CLOUD analysis"]
    I --> M["Insight with cited handover IDs, marked AI-generated, awaiting manager review"]
```

### The route is always real

The "On-device" / "Cloud" badge is read from the Firebase AI Logic response property `response.inferenceSource`. It is never hardcoded and never inferred from browser capability. It is saved with each AI-assisted handover. If the SDK reports no route, the UI says **"Route not reported"** instead of guessing.

```ts
const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
  mode: InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: {
    createOptions: { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] },
    promptOptions: { responseConstraint: extractionJsonSchema },
  },
  inCloudParams: { model: cloudModelId, generationConfig: { responseMimeType: 'application/json', responseSchema } },
});

const result = await model.generateContent(prompt);
result.response.inferenceSource; // InferenceSource.ON_DEVICE or InferenceSource.IN_CLOUD
```

### On-device setup experience

`model.initializeDeviceModel(onProgress)` is called only from an explicit user click, with a real progress bar, and never claims the local model is ready without proof. The setup panel handles: checking device compatibility, ready-to-download, downloading (with percentage), ready, unsupported device (with the reason) and error (with retry). The panel is only a compatibility *hint*; the per-result badge is the source of truth.

### App Check and Remote Config

- **App Check** is initialized before any AI request. If attestation isn't available, AI is disabled and Settings explains why — a debug provider is never used silently.
- **Remote Config** provides runtime switches with safe defaults in code and never holds secrets: a kill switch for cloud AI, a kill switch for on-device AI, manager insights on/off, prompt versions, the maximum note length for AI extraction, and the cloud model ID.

Hybrid prompts live in source control (`src/services/ai/prompts.ts`) because server prompt templates are not supported for hybrid inference.

## Responsible AI and privacy

AI output is treated as **untrusted and potentially incomplete**.

- **Human in control.** Nothing AI-generated is published automatically. The worker reviews the original note next to editable fields and must confirm.
- **Schema validation.** Every response is validated with Zod. Malformed output is rejected with a clear message and the worker can fill the fields in manually.
- **Deterministic evidence check.** Each extracted item carries a quote from the note. Code verifies the quote (and any equipment name) literally appears in the note. Items that fail are flagged **"Not found in note — check"**.
- **No invented facts.** Prompts require `null` / `unknown` / empty values for anything not in the note, and "requested" or "pending" work is never recorded as an action taken.
- **No autonomous safety decisions.** The AI never recommends restarting, shutting down, bypassing or repairing equipment. Potentially safety-related items are flagged for human assessment. Severity is whatever a person confirms.
- **No autonomous assignment.** Tasks are only *suggested*. Assigning people and setting priority are explicit human actions.
- **Insights cannot invent numbers.** Counts (e.g. "Equipment A appears in 3 handovers across 3 shifts") are computed in code from Firestore. The model only words observations and must cite handover IDs; invented IDs are stripped and insights with no real source are dropped.
- **Insights are labelled.** Each one is marked **AI-generated**, shows when it was generated and by which route, separates *observed in the records* from *suggested interpretation — not verified*, and waits for manager review.
- **Layered consent for cloud use.** Cloud processing requires the organization's policy **and** the individual's consent **and** the Remote Config switch. Cross-shift analysis also asks for confirmation on every run and sends only confirmed structured content — not raw notes, names or emails.
- **Local-only mode.** Never sends notes to the cloud. If a cloud response arrives anyway, the result is discarded rather than presented as compliant.
- **No raw prompt storage or logging.** Only the user's confirmed record is saved.

## Supported devices and limitations

| Environment | On-device AI | Cloud AI | Offline drafts |
|---|---|---|---|
| Desktop Chrome 139+ on compatible hardware | ✅ after the one-time model download | ✅ if permitted | ✅ |
| Other desktop browsers | ❌ | ✅ if permitted | ✅ |
| Phones and tablets (PWA) | ❌ — the app never claims otherwise | ✅ if permitted | ✅ |

The web hybrid SDK supports **single-turn text generation with structured output** (and limited image input). It does not support local multi-turn chat, tools/function calling, PDF, audio or video — so Opsigent is deliberately built around text-only structured extraction.

## Offline-first PWA

| Capability | Offline? |
|---|---|
| Open the app shell (service worker precache) | ✅ |
| Create and edit handover drafts; confirm into the sync queue (IndexedDB) | ✅ |
| Read live Firestore data | ⚠️ only what the device already received, shown with an offline banner |
| Cloud AI | ❌ needs a connection |
| On-device AI | ✅ only on desktop Chrome 139+ with the model installed |

- Offline handovers get **client-generated IDs**, so retries are idempotent and cannot create duplicates.
- On reconnect the queue syncs automatically, with notifications for success, failure and conflicts.
- If the server already holds a *different* version, **nothing is overwritten**: a conflict screen lets you keep the server version or save yours as a new handover.
- The service worker caches only the app shell and static assets — never authenticated responses or AI traffic.

## Architecture

**Stack:** React · TypeScript (strict) · Vite · Tailwind CSS · React Router · React Hook Form · Zod · Recharts · Radix UI primitives · Lucide icons

**Firebase:** Authentication · Cloud Firestore · Firebase AI Logic · App Check · Remote Config · Hosting

**Performance:** routes are lazy-loaded; the AI SDK and charts are separate lazy chunks kept out of the initial load; independent Firestore reads run in parallel; lists use scoped, indexed queries with limits or cursors; every real-time listener is unsubscribed on unmount.

### Data model

```
users/{uid}                          profile, AI consent and preference (own document only)
joinCodes/{code}                     single-document lookup → organizationId (no listing)
organizations/{orgId}                name, cloud-AI policy, join code
  members/{uid}                      role: worker | supervisor | admin, teamId
  teams/{id}   shifts/{id}   assets/{id}
  handovers/{id}                     confirmed record (immutable) + inferenceSource
    updates/{id}                     append-only corrections and notes
  tasks/{id}
  incidents/{id}
    history/{id}                     append-only status history
  activity/{id}                      append-only audit feed
  insights/{id}                      AI-generated, managers only
```

### Security rules (summary)

Deny by default. Every grant requires organization membership and a role. Workers can only read their team's tasks and incidents. Confirmed handovers cannot be edited (corrections are appended). Roles can be changed only by an administrator, who cannot change their own. Joining an organization requires a valid join code and always grants the `worker` role. History and activity are append-only. Insights are readable by managers only. See [`firestore.rules`](firestore.rules); composite indexes are in [`firestore.indexes.json`](firestore.indexes.json).

### Project layout

```
src/app          providers, routing, error boundary, PWA update prompt
src/components   ui/  layout/  ai/  handovers/  dashboard/
src/features     auth, organizations, overview, live, handovers, tasks, incidents, insights, team, settings
src/firebase     config, app-check, auth, firestore, remote-config, ai-logic (lazy-loaded)
src/services     ai/ (extraction, insights, device model, prompts)   data/ (Firestore repositories)
src/schemas      Zod schemas for AI output and forms
src/lib          AI policy, aggregation, offline queue (IndexedDB), helpers
firestore.rules  firestore.indexes.json  firestore-tests/  e2e/
```

Design tokens (brand palette `#4B3520 · #6B4F33 · #A67C52 · #D6B089 · #F6E1C9`, Sora typeface, light and dark themes) live in `src/styles/index.css`.

## Run locally

The app is live at **[opsigent.web.app](https://opsigent.web.app/)** — there is nothing to install to try it (see [Try the demo](#try-the-demo)). To work on the code:

- Node.js 20.19 or newer, and npm
- Desktop Chrome 139+ to see on-device inference

```bash
npm install
npm run dev        # http://localhost:5173
```

The app reads its backend settings from environment variables; see `.env.example`.

## Try the demo

1. Open **[opsigent.web.app](https://opsigent.web.app/)** in **desktop Chrome** and create an account.
2. Choose **Try the demo workspace**. This creates "Northstar Manufacturing" — teams, equipment, three consecutive shift handovers, incidents and tasks — **using your own signed-in session**, so Firestore rules apply exactly as in production. Nothing bypasses security.
3. **Settings → AI and privacy:** check the App Check status, allow cloud fallback, and optionally run the on-device model setup (a one-time download of a few GB that can take several minutes).
4. **New handover → insert a sample note → Extract with AI.** Watch the **route badge** (On-device or Cloud), compare the extraction with your note, edit a field, and confirm.
5. Repeat for the Morning, Afternoon and Night sample notes. The story: *Equipment A stops in the morning; the filter is replaced and an inspection requested; it stops again in the afternoon; at night the technician still hasn't arrived.*
6. **Overview / Live operations** shows the unresolved issue carried forward to the incoming shift. Create a task from it — you choose the assignee.
7. **AI insights → Analyze in the cloud.** Open the cited handovers from the insight.
8. In DevTools, go **offline**, write a handover and save it. Reconnect and watch it sync under **Drafts & sync**.

**Testing roles:** register a second account in a private window and choose **Join with a code**. The administrator finds the code under **Team**. Joiners are workers; the administrator can promote them.

## Testing

```bash
npm run typecheck     # TypeScript (strict)
npm run lint          # ESLint
npm test              # unit and component tests (Vitest)
npm run build         # type-check + production build

npm run emulators     # Auth :9099, Firestore :8080 (needs Java)
npm run test:rules    # Firestore security-rules tests inside the emulator

npx playwright install chromium
npm run test:e2e -- e2e/smoke.spec.ts   # PWA, offline shell, accessibility — runs without Firebase
```

What the tests cover:

- **Unit / component:** AI-output schemas and the evidence check; the AI privacy policy (including "unsupported local model falls back to cloud only if permitted"); the offline queue (idempotency, failures, conflicts that never overwrite); the extraction service against a mocked SDK (`ON_DEVICE`, `IN_CLOUD`, unknown route, cloud result discarded in local-only mode); the review editor; the overview tabs.
- **Security rules** (`firestore-tests/`): organization isolation, role escalation attempts, immutable handovers, task and incident permissions, append-only history. **Run these against the emulator before deploying rules to production.**
- **End-to-end:** `e2e/smoke.spec.ts` checks the shell, an axe WCAG A/AA scan, the manifest, the service worker and the offline app shell on desktop and phone viewports. `e2e/workflow.spec.ts` covers register → demo workspace → handover → offline save → sync against the emulators (see the header of that file).

Automated tests use a mocked AI service. The live product calls Firebase AI Logic at runtime.

## Security

- Authorization is enforced by **Firestore security rules**; frontend route guards are only a convenience.
- No Gemini API key exists in the app. No service-account credentials are needed or used.
- `.gitignore` blocks `.env*`, service-account JSON files, private keys and certificates.
- Don't enter real personal or confidential information in the demo workspace.
- To report a vulnerability, please open a private security advisory on this repository (**Security → Report a vulnerability**) rather than a public issue.

## Known limitations

- On-device AI works only in desktop Chrome 139+ on compatible hardware. Mobile browsers use cloud AI (if allowed) or manual entry.
- Hybrid mode is single-turn text with structured output; prompts and on-device language settings are English only.
- Handover search runs over the loaded pages (Firestore has no built-in full-text search).
- The organization roster is loaded in full, which suits hundreds of members, not tens of thousands.
- The seeded "synthetic" handovers are written under the demo creator's account and labelled **Demo**; they carry no inference source because no AI produced them.
- Firestore's persistent cache stores previously read organization data in the browser's IndexedDB on that device.
- Web only — no native Android or iOS app.

## Hackathon requirements at a glance

| Requirement | Where |
|---|---|
| Firebase AI Logic imported and called at runtime | `src/firebase/ai-logic.ts`, `src/services/ai/` |
| On-device inference where supported | `PREFER_ON_DEVICE` / `ONLY_ON_DEVICE` with `initializeDeviceModel` and a progress UI |
| Cloud fallback when local is unavailable and permitted | Policy in `src/lib/aiPolicy.ts` |
| Cloud-only cross-shift analysis | `ONLY_IN_CLOUD` in `src/services/ai/insights.ts` |
| Actual inference-source reporting | `response.inferenceSource`, stored per record |
| App Check | `src/firebase/app-check.ts` |
| Remote Config | `src/firebase/remote-config.ts` |
| Open-source license | Apache-2.0 — [`LICENSE`](LICENSE) |
| Submission write-up and demo script | [`HACKATHON_SUBMISSION.md`](HACKATHON_SUBMISSION.md) |

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
