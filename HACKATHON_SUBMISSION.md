# Opsigent — #BuildHybridAI 2026 submission

**Operational continuity, powered by AI.** Every shift leaves the next shift informed. Nothing important gets lost.

| | |
|---|---|
| **Hackathon** | #BuildHybridAI 2026 — Build AI apps that run on-device and in the cloud with Firebase AI Logic |
| **Platform** | Web (Chrome) — installable PWA |
| **Project type** | New project, built during the submission period |
| **Live app** | https://opsigent.web.app/ |
| **Source code** | `https://github.com/marouane-ouaomar/opsigent` |
| **Demo video (≤ 3 min, YouTube)** | `https://youtu.be/YOUR-VIDEO-ID` |
| **License** | Apache-2.0 ([`LICENSE`](LICENSE)) |

> The text under [Project description](#project-description) is written to be pasted into the Devpost form.

---

## Project description

### What it is

Opsigent is an operational continuity platform for shift-based organizations — manufacturing, warehouses, maintenance, logistics. It turns fragmented shift handovers into structured, trackable operational intelligence and connects frontline workers, supervisors and operations managers.

### The problem

At every handover, critical information is lost: a machine that keeps stopping, a maintenance request nobody answered, an instruction for "the next shift". It lives in free-text notes, chat messages and memory. Nobody notices that the *same* problem has now occurred on three consecutive shifts. And frontline workers face two real constraints that most AI tools ignore: they often have poor connectivity, and operational notes are not always something their organization is allowed to send to a cloud AI.

That second constraint is why this problem needs **hybrid** inference rather than a cloud-only or on-device-only approach.

### The solution and value proposition

A worker writes a handover naturally. Opsigent extracts incidents, actions taken, unresolved problems, next-shift instructions — and what the note *doesn't* say. The worker reviews the original note beside the editable extraction and **confirms before anything is saved**. The next shift sees exactly what is still open. Managers see problems recurring across shifts, with evidence linked to the original handovers.

For organizations, the value is that **nothing important gets lost between shifts**, recurring issues surface early, and privacy stays under the organization's control: the AI runs on the worker's own device whenever it can, and notes reach the cloud only if the organization *and* the individual have both opted in.

### How Opsigent uses Firebase AI Logic

Hybrid inference is the core of the product, not an add-on. Every AI call goes through Firebase AI Logic; there is no direct Gemini API key anywhere in the app.

| Feature | Mode | What happens |
|---|---|---|
| **Handover extraction** | `InferenceMode.PREFER_ON_DEVICE` | Chrome's built-in Gemini Nano runs first. If the local model isn't available, the request falls back to the cloud model — **only if policy allows it**. |
| **Handover extraction, private mode** | `InferenceMode.ONLY_ON_DEVICE` | Strictly local. Nothing leaves the device. Used automatically whenever cloud processing is not permitted, or while offline. |
| **Cross-shift manager insights** | `InferenceMode.ONLY_IN_CLOUD` | Analyzes many confirmed handovers at once. Needs the cloud's capacity, so it never pretends to run locally. |

Key implementation points:

- **Real runtime calls.** `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`, `InferenceSource` and `Schema` from `firebase/ai` are imported in [`src/firebase/ai-logic.ts`](src/firebase/ai-logic.ts) and called from [`src/services/ai/extraction.ts`](src/services/ai/extraction.ts) and [`src/services/ai/insights.ts`](src/services/ai/insights.ts). The SDK is lazy-loaded, so it stays out of the initial page load.
- **The processing route is always real.** The "On-device" / "Cloud" badge is read from `response.inferenceSource`, never hardcoded and never guessed from browser capability. It is stored with every AI-assisted handover. If the SDK doesn't report a route, the UI says "Route not reported".
- **On-device model setup.** `model.initializeDeviceModel(onProgress)` is called only from an explicit user click, with a real download-progress bar and distinct states for checking, ready to download, downloading, ready, unsupported device (with the reason) and error (with retry). The app never claims the local model is available without proof.
- **Structured output on both routes.** The same JSON schema is sent as `responseConstraint` to the on-device model and as `responseSchema` to the cloud model. Every response is then validated with Zod.
- **A policy layer decides the mode.** Cloud use requires the organization's policy **and** the individual's consent **and** a Remote Config kill switch ([`src/lib/aiPolicy.ts`](src/lib/aiPolicy.ts)). In local-only mode, if a cloud answer ever arrives anyway, it is discarded rather than shown as compliant.
- **App Check** is initialized before any AI request; Remote Config supplies runtime switches, prompt versions and the cloud model ID.

```ts
const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
  mode: InferenceMode.PREFER_ON_DEVICE,
  onDeviceParams: { createOptions, promptOptions: { responseConstraint: extractionJsonSchema } },
  inCloudParams: { model: cloudModelId, generationConfig: { responseMimeType: 'application/json', responseSchema } },
});
const result = await model.generateContent(prompt);
result.response.inferenceSource; // ON_DEVICE or IN_CLOUD — stored and displayed
```

### Features

- **Handover workflow** — write → AI extraction → side-by-side review and edit → confirm. Confirmed records are immutable; corrections are appended with who and when.
- **Handover history** — search, team / shift / status / date filters, pagination.
- **Tasks** — suggested from unresolved items, but people and priorities are only ever assigned by a human.
- **Incidents** — human-confirmed severity, a safety flag for human assessment, append-only status history.
- **Live operations** — a per-team briefing for the incoming shift.
- **Overview** — metrics computed from Firestore, organized as a glance layer plus tabs.
- **AI insights for managers** — recurring equipment problems and items unresolved across shifts, each linked to source handovers.
- **Roles** — worker, supervisor, administrator, enforced by Firestore security rules.
- **Offline-first PWA** — installable; offline drafts in IndexedDB; idempotent sync; conflict resolution that never overwrites.
- Responsive from phones (bottom navigation, one-handed flows) to large desktops; light and dark themes.

### Why this is a non-obvious use of hybrid inference

Hybrid is usually pitched as a cost or latency optimization. Here it answers a trust question: *who is allowed to see this note?* On-device by default gives workers a private, always-available assistant. The cloud is a deliberate, consent-gated capability reserved for the work that genuinely needs it — comparing many handovers across shifts. The same app, the same schema and the same review flow work on every device; only the route changes, and the user is always told which route was used.

---

## Responsible AI and trust design

AI output is treated as **untrusted and potentially incomplete**.

- **Human in control** — nothing AI-generated is published automatically.
- **Evidence check** — each extracted item must quote the note. Code verifies the quote (and any equipment name) literally appears in the original text; failures are flagged "Not found in note — check".
- **No invented facts** — prompts require `null` / `unknown` / empty values for anything absent; "requested" work is never recorded as "done".
- **Insights can't invent numbers** — counts are computed in code from Firestore. The model only words observations and must cite handover IDs; invented IDs are stripped and insights without a real source are dropped.
- **Insights are labelled** — AI-generated, when and by which route, observed facts separated from unverified interpretation, awaiting manager review.
- **No autonomous safety decisions** — the AI never recommends restarting, shutting down, bypassing or repairing equipment; possibly safety-related items are flagged for human assessment.
- **Data minimization** — cross-shift analysis sends only confirmed structured content, not raw notes, names or emails, and asks for confirmation on every run.
- **No raw prompt storage or logging.**

---

## Architecture

```mermaid
flowchart TD
    N[Handover note] --> P{Policy check}
    P -->|"org allows cloud AND user consented AND online"| H["PREFER_ON_DEVICE"]
    P -->|"otherwise"| L["ONLY_ON_DEVICE"]
    H --> D["Gemini Nano in Chrome"]
    H -.->|"local model unavailable"| C["Cloud model via Firebase AI Logic"]
    D --> V
    C --> V
    L --> V
    V["Zod validation, then evidence check"] --> R["Worker reviews and edits"]
    R --> S["Confirm, then save to Firestore with inferenceSource"]
    S --> A["Deterministic aggregation in code"]
    A --> I["ONLY_IN_CLOUD analysis"]
    I --> M["Insight with cited handover IDs, awaiting manager review"]
```

**Firebase products:** Firebase AI Logic · Authentication · Cloud Firestore (security rules and composite indexes) · App Check · Remote Config · Hosting.

**Frontend:** React, TypeScript (strict), Vite, Tailwind CSS, React Router, React Hook Form, Zod, Recharts, Radix UI primitives. Routes are lazy-loaded, independent Firestore reads run in parallel, lists use scoped indexed queries, and every listener is unsubscribed on unmount.

**Security model:** deny-by-default Firestore rules with membership and role checks; workers see only their team's tasks and incidents; confirmed handovers are immutable; roles are changed only by administrators (never their own); history and activity are append-only.

---

## Supported devices and limitations

| Environment | On-device AI | Cloud AI | Offline drafts |
|---|---|---|---|
| Desktop Chrome 139+ on compatible hardware | ✅ after the one-time model download | ✅ if permitted | ✅ |
| Other desktop browsers | ❌ | ✅ if permitted | ✅ |
| Phones and tablets (PWA) | ❌ — the app never claims otherwise | ✅ if permitted | ✅ |

The web hybrid SDK supports single-turn text generation with structured output. It does not support local multi-turn chat, tools/function calling, PDF, audio or video, so Opsigent is deliberately built around text-only structured extraction. This submission is **Web (Chrome) only** — no Android or iOS claim is made.

---

## How this maps to the judging criteria

| Criterion | Where to look |
|---|---|
| **Technological implementation** | Three inference modes used for what each does best; real `inferenceSource` reporting; on-device setup with download progress; policy-driven cloud fallback; Zod validation plus a deterministic evidence check; App Check, Remote Config, Auth, Firestore with security rules; offline queue with idempotent sync and conflict resolution; lazy-loaded AI SDK. |
| **Design** | A complete product, not a proof of concept: onboarding, role-based screens, phone-first flows with bottom navigation, desktop dashboards, light/dark themes, loading / empty / error / offline states, WCAG-minded accessibility (keyboard navigation, focus states, labelled forms, reduced motion, automated axe checks). |
| **Potential impact** | Shift handovers are a universal, costly failure point in manufacturing, logistics, healthcare-adjacent operations and maintenance. Privacy-first hybrid AI makes the tool usable where cloud-only AI is not permitted. |
| **Quality of the idea** | Hybrid inference as a *trust* mechanism, not just an optimization: private by default, cloud by consent, route always disclosed; AI that proposes and a human that decides. |

---

## Hackathon requirements checklist

| Requirement | Status |
|---|---|
| Built on Firebase AI Logic; imported **and called at runtime** (not just named in the README) | ✅ `src/firebase/ai-logic.ts`, `src/services/ai/` |
| Hybrid inference: on-device when available, cloud fallback | ✅ `PREFER_ON_DEVICE` with policy-gated fallback |
| Supported Firebase products | ✅ App Check, Remote Config, Firestore, Authentication (plus Hosting) |
| Platform selected | ✅ Web (Chrome) |
| App Check (debug tokens accepted for submissions) | ✅ initialized before any AI request |
| Public repository with all source, assets and instructions | ✅ see the links above |
| Open-source license, detectable at the top of the repository page | ✅ Apache-2.0 `LICENSE` at the repository root |
| Text description covering Firebase AI Logic use, features and value proposition | ✅ this document |
| Demo video ≤ 3 min, public on YouTube, in English, showing the project working on the platform | ⬜ link above |
| Hosted project URL | ✅ https://opsigent.web.app/ |
| Free of charge to use | ✅ |

---

## Try it (about 3 minutes)

1. Open **https://opsigent.web.app/** in **desktop Chrome** and create an account.
2. Choose **Try the demo workspace**. This creates "Northstar Manufacturing" with synthetic teams, equipment, three consecutive shift handovers, incidents and tasks — using *your own signed-in session*, so Firestore rules apply exactly as in production.
3. **Settings → AI and privacy:** check the App Check status, allow cloud fallback, and optionally run the on-device model setup (a one-time download that can take several minutes).
4. **New handover → insert a sample note → Extract with AI.** Watch the **route badge**, compare the extraction with your note, edit a field, confirm.
5. Repeat with the Morning, Afternoon and Night sample notes. The story: *Equipment A stops in the morning; the filter is replaced and an inspection requested; it stops again in the afternoon; at night the technician still hasn't arrived.*
6. **Overview** and **Live operations** show the unresolved issue carried forward. Create a task from it — you choose the assignee.
7. **AI insights → Analyze in the cloud.** Open the handovers the insight cites.
8. In DevTools, go **offline**, write a handover and save it; reconnect and watch it sync under **Drafts & sync**.

*To test roles:* register a second account in a private window and choose **Join with a code** (the administrator finds the code under **Team**). Joiners are workers; the administrator can promote them.

---

## Demo video script (3:00)

Record on desktop Chrome with English narration. Keep the debug token, API keys and any console output with tokens **off screen**.

| Time | On screen | Narration |
|---|---|---|
| 0:00–0:15 | Sign-in → demo workspace | "Shift handovers lose critical information. Opsigent keeps every shift informed — with AI that stays private by default." |
| 0:15–0:40 | Settings → AI and privacy | "Hybrid inference through Firebase AI Logic. App Check is active. Cloud AI is opt-in, per organization and per person." Show the on-device setup panel and its progress or ready state. |
| 0:40–1:25 | New handover → Morning sample → Extract | "`PREFER_ON_DEVICE`: Chrome's local model first." Point at the **On-device** badge. Show the original note beside the extraction, a "Not found in note" flag if present, edit one field, confirm. |
| 1:25–1:45 | Switch to local-only, or a browser without the local model | "No local model? The cloud is used only if allowed — and the badge says **Cloud**. In local-only mode it never leaves the device." |
| 1:45–2:10 | Night handover → Overview / Live operations | "Equipment A is still open, and the incoming shift sees it immediately." Create a task from the unresolved item and assign it — "a human decides." |
| 2:10–2:40 | AI insights | "`ONLY_IN_CLOUD`: counts are computed from Firestore; the AI words the pattern and must cite handovers." Click a source link. Point at the AI-generated label and "not verified". |
| 2:40–2:55 | DevTools offline → write → reconnect | "Offline drafts sync safely; conflicts never overwrite." |
| 2:55–3:00 | Logo | "Opsigent. Nothing important gets lost." |

---

## Running from source

Reviewers can use the hosted app above. To run the code yourself you need your own Firebase project.

```bash
npm install
cp .env.example .env     # fill in your Firebase web app config and App Check site key
npm run dev              # http://localhost:5173
```

In your Firebase project, enable Email/Password authentication, create a Firestore database, enable **Firebase AI Logic** (Gemini Developer API backend), register the web app with **App Check** (reCAPTCHA Enterprise), and deploy the rules and indexes with `firebase deploy --only firestore`. For local development you can set `VITE_APPCHECK_DEBUG=true`; the SDK prints a debug token that you register in the App Check console. Never commit or publish a token.

**Tests:** `npm test` (unit and component), `npm run typecheck`, `npm run lint`, `npm run test:rules` (Firestore rules, needs the emulator), `npm run test:e2e -- e2e/smoke.spec.ts` (PWA, offline shell, accessibility). Automated tests use a mocked AI service; the live product calls Firebase AI Logic at runtime.

---

## Known limitations

- On-device AI requires desktop Chrome 139+ on compatible hardware; phones and tablets use cloud AI (if allowed) or manual entry.
- Hybrid mode is single-turn text with structured output; prompts and on-device language settings are English only.
- Handover search runs over the loaded pages (Firestore has no built-in full-text search).
- The organization roster is loaded in full — suited to hundreds of members, not tens of thousands.
- Seeded demo handovers are written under the demo creator's account and labelled **Demo**; they carry no inference source because no AI produced them.
- The demo workspace uses synthetic data only; please don't enter real personal or confidential information.
- Web only.

---

## Built with

React, TypeScript, Vite, Tailwind CSS and Firebase (AI Logic, Authentication, Firestore, App Check, Remote Config, Hosting). Developed with Claude as the AI coding assistant.

## License

Apache-2.0 — see [`LICENSE`](LICENSE).
