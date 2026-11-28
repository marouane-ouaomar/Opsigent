# Opsigent

**Operational continuity, powered by AI.** Every shift leaves the next shift informed. Nothing important gets lost.

Opsigent turns fragmented shift handovers into structured, trackable operational intelligence. Frontline workers write naturally; Opsigent extracts incidents, actions taken, unresolved items and next-shift instructions — **the worker reviews and confirms everything before it is saved**. Supervisors see what is still open, track tasks and incidents, and run cross-shift analysis to spot recurring problems.

Built for the **Firebase AI Logic Hybrid Inference Hackathon** (platform: **Web / Chrome**). License: Apache-2.0.

| Intelligence | Firebase AI Logic mode | Where it runs |
|---|---|---|
| Handover extraction | `InferenceMode.PREFER_ON_DEVICE` (or `ONLY_ON_DEVICE` in local-only mode) | Chrome's built-in Gemini Nano if available, otherwise cloud — **only if the user and organization allow it** |
| Cross-shift insights (managers) | `InferenceMode.ONLY_IN_CLOUD` | Cloud, after an explicit per-run confirmation |

The route shown in the UI is read from `response.inferenceSource` — never guessed, never hardcoded — and saved with each record.

---

## 1. What is and is not verified

Be aware of this before you rely on it. The code was built and tested in a sandbox **without a Firebase project, without Firebase emulators, and without desktop Chrome Gemini Nano**.

| Item | Status |
|---|---|
| TypeScript strict, ESLint, production build | ✅ passing |
| 50 unit/component tests (schemas, AI-output validation, evidence checks, AI policy, offline queue, inference-source reporting with a mocked SDK, review editor, overview tabs) | ✅ passing (`npm test`) |
| 18 Playwright smoke checks (desktop + phone): shell, axe WCAG A/AA scan of the sign-in page (light + dark), manifest, service worker, **app shell loads offline**, no horizontal overflow | ✅ passing (`npm run test:e2e -- e2e/smoke.spec.ts`) |
| Firebase AI Logic code type-checks against the installed SDK (`firebase` 13.4.0) | ✅ |
| AI SDK and charts are lazy chunks, not in the initial load | ✅ checked in the build output |
| **Firestore security rules** and **rules tests** (`firestore-tests/`) | ⚠️ written, **never executed** (the emulator could not be downloaded). Run `npm run test:rules` and fix anything it finds before trusting the rules. |
| **Authenticated screens against live Firebase** (onboarding, handovers, tasks, incidents, insights, sync) | ⚠️ implemented and type-checked, **not exercised end-to-end**. `e2e/workflow.spec.ts` is written for the emulators but has not been run. |
| **Live Firebase AI Logic calls**, on-device model download, App Check | ⚠️ **not run here.** You must verify them on desktop Chrome with your project (section 9). |
| Cloud model ID (`gemini-2.5-flash` default) | ⚠️ confirm it is currently supported by Firebase AI Logic; it is overridable in Remote Config. |

Please do the "first run checklist" in section 9 before recording your demo.

---

## 2. Prerequisites

- Node.js 20+ and npm
- A Google account and a Firebase project (the free **Spark** plan works for the Gemini Developer API backend)
- Desktop **Chrome 139+** to see on-device inference (mobile browsers only get cloud AI and offline drafts)
- Java 21+ only if you run the Firestore emulator

## 3. Firebase project setup (manual steps)

1. **Create a project** at <https://console.firebase.google.com>.
2. **Register a Web app**: Project settings → Your apps → Web. Copy the config values.
3. **Authentication**: Build → Authentication → Get started → enable **Email/Password** (and optionally **Google**). Add your Hosting domain and `localhost` under *Settings → Authorized domains*.
4. **Firestore**: Build → Firestore Database → Create database (production mode). Rules and indexes are deployed from this repo in step 8.
5. **Firebase AI Logic**: Build → AI Logic → Get started → choose the **Gemini Developer API** backend (the code uses `GoogleAIBackend`).
6. **App Check** (mandatory for AI Logic):
   - Google Cloud console → **reCAPTCHA Enterprise** → create a *website* key; add your Hosting domain(s) and `localhost`.
   - Firebase console → App Check → Apps → your web app → register with **reCAPTCHA Enterprise** and the site key.
   - Put the site key in `VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY`.
   - Enable App Check enforcement for the AI Logic / Gemini API once you've confirmed requests work.
   - **Debug token (development / hackathon review):** see section 6. Never commit a token.
7. **Remote Config** (optional — defaults exist in code): create these parameters. Never put secrets here.

   | Parameter | Type | Default |
   |---|---|---|
   | `cloud_ai_enabled` | Boolean | `true` (kill switch for all cloud AI) |
   | `on_device_ai_enabled` | Boolean | `true` |
   | `manager_insights_enabled` | Boolean | `true` |
   | `extraction_prompt_version` | String | `extract-v1` |
   | `insights_prompt_version` | String | `insights-v1` |
   | `max_input_length` | Number | `6000` (200–8000 accepted) |
   | `cloud_model_id` | String | `gemini-2.5-flash` |

8. **Deploy rules and indexes** (after step "Install" below): `firebase deploy --only firestore`. Composite indexes can take a few minutes to build; queries show a clear message until then.

## 4. Install and configure

```bash
npm install
cp .env.example .env        # then fill in the VITE_FIREBASE_* values (public client config, not secrets)
cp .firebaserc.example .firebaserc   # set your project ID
npx firebase login
```

`.env` and `.firebaserc` are git-ignored. No API keys for Gemini are used anywhere: all AI goes through Firebase AI Logic.

## 5. Run locally

```bash
npm run dev          # http://localhost:5173
```

Sign up → choose **Try the demo workspace**. This creates "Northstar Manufacturing" with synthetic teams, equipment, three consecutive shift handovers, incidents and tasks, **using your own signed-in session** (so Firestore rules apply exactly as in production — nothing bypasses security).

To test a second role: open a private window, register another account, and **Join with a code** (admin sees the code under *Team*). They join as a worker; the admin can promote them.

## 6. App Check in development

1. In `.env` set `VITE_APPCHECK_DEBUG=true` (works in dev builds).
2. Run `npm run dev`, open DevTools → Console; the Firebase SDK prints an **App Check debug token** once.
3. Firebase console → App Check → your web app → ⋮ → **Manage debug tokens** → add it.
4. Never paste the token into source, `.env.example`, the README or a screenshot you publish.

Production builds ignore `VITE_APPCHECK_DEBUG` unless you also set `VITE_APPCHECK_ALLOW_DEBUG_IN_PROD=true` (only for hackathon review builds). With neither a site key nor debug mode, **AI is disabled** and Settings shows why — the debug provider is never used silently.

## 7. Emulators and tests

```bash
npm run emulators        # Auth :9099, Firestore :8080, UI :4000 (needs Java)
npm run test:rules       # Firestore rules tests inside the emulator  <-- run this!
npm test                 # unit + component tests
npm run lint && npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e -- e2e/smoke.spec.ts      # runs without Firebase
```

Full workflow e2e (register → demo workspace → handover → offline save → sync): see the header of `e2e/workflow.spec.ts`. To use the emulators in the app set `VITE_USE_EMULATORS=true` (App Check and cloud AI are unavailable there).

## 8. Deploy to Firebase Hosting

```bash
npm install
npm run build
firebase deploy --only hosting,firestore
```

`firebase.json` serves `dist`, rewrites all routes to `index.html`, sets long-lived caching for hashed assets, `no-cache` for `index.html` and `sw.js`, and basic security headers. Add your Hosting domain to Auth authorized domains and to the reCAPTCHA key.

## 9. First-run checklist (do this on desktop Chrome)

1. Sign up → demo workspace. Settings → AI: App Check should read **Active** (or Debug in dev).
2. **Run `npm run test:rules`** and confirm the rules tests pass.
3. Settings → **Allow cloud fallback** (the demo org policy was enabled during onboarding).
4. New handover → insert a sample note → **Extract with AI**. In Chrome without the local model you should see **Cloud**; after on-device setup you should see **On-device**. If neither works the error message says why.
5. **On-device setup** (Settings or the AI setup dialog): click *Download and set up*. This needs a user click, can take several minutes and uses a few GB. Chrome may require enabling its built-in AI flags (see the Chrome and Firebase AI Logic hybrid docs for the current flag names and hardware requirements).
6. Review → edit → **Confirm and save** → open the saved handover and check the badge and "Edited after AI".
7. Save the three sample notes (morning/afternoon/night), then **AI insights → Analyze in the cloud**. Check the insight cites handover IDs that link to real records.
8. DevTools → Network → Offline: write a handover → "Confirm and save offline" → go online → it syncs (Drafts & sync).

## 10. How AI is used (and kept safe)

- **Single-turn structured JSON** only (the hybrid SDK doesn't support local chat/tools). The same schema is given to the on-device model (`responseConstraint`) and the cloud model (`responseSchema`).
- **Untrusted output**: every response is parsed with Zod; invalid output is rejected with a clear message.
- **Evidence check (deterministic)**: each extracted item carries a quote from the note. Code verifies the quote (and any equipment name) literally appears in the note; failures are flagged "Not found in note — check".
- **Human in control**: the worker sees the original note beside editable extracted fields and must confirm. Tasks are only *suggested*; nobody is assigned and no priority is set without a click.
- **No safety decisions**: prompts forbid restart/shutdown/repair advice; safety-flagged incidents are shown for human assessment.
- **Cross-shift insights**: counts and "appears in N handovers" are computed in code from Firestore; the model only words observations and **must cite handover IDs** — invented IDs are stripped and insights with no real source are dropped. Each insight is labelled AI-generated, shows when it was generated, separates observed facts from unverified interpretation, and awaits manager review.
- **Consent**: cloud use needs organization policy **and** personal consent **and** the Remote Config switch; insights additionally ask for confirmation each run. Local-only mode never sends notes anywhere; if the cloud answers anyway, the result is discarded.
- No raw prompts are stored or logged. Only the user's confirmed record is saved.

## 11. Offline behaviour (what it does and doesn't mean)

| Capability | Offline? |
|---|---|
| Open the app shell (service worker precache) | ✅ |
| Create/edit handover drafts, confirm to the sync queue (IndexedDB) | ✅ |
| Read live Firestore data | ⚠️ only what the device already cached; shown with an offline banner |
| Cloud AI | ❌ needs connection |
| On-device AI | ✅ only desktop Chrome 139+ with the model installed — **never claimed on mobile** |

Sync uses client-generated IDs (idempotent). If the server already has a different version, **nothing is overwritten**: you choose "keep server version" or "save mine as a new handover". Authenticated responses and AI traffic are never cached by the service worker.

## 12. Data model

```
users/{uid}                                   profile + AI consent/preference (own doc only)
joinCodes/{code}                              single-doc lookup → organizationId (no listing)
organizations/{orgId}                         name, cloudAiAllowed, joinCode
  members/{uid}                               role: worker | supervisor | admin, teamId
  teams/{id}  shifts/{id}  assets/{id}
  handovers/{id}                              confirmed record (immutable) + inferenceSource
    updates/{id}                              append-only corrections / notes
  tasks/{id}   incidents/{id}/history/{id}    status history is append-only
  activity/{id}                               append-only audit feed
  insights/{id}                               AI-generated, manager-only
```

Rules enforce: deny by default, membership + role per request, workers limited to their team's tasks/incidents, confirmed handovers immutable, roles changeable only by admins (not their own), join only with a valid code as a worker, append-only history and activity. See `firestore.rules`. **Remember: not yet executed against the emulator.**

## 13. Known limitations

- Rules tests and authenticated workflows are unexecuted (section 1).
- The roster is loaded in full per organization (fine for hundreds of people, not tens of thousands).
- Handover search is client-side over loaded pages (Firestore has no full-text search).
- Demo "synthetic" handovers are authored under the demo creator's account and labelled as such; they carry no inference source because no AI produced them.
- English-only prompts and on-device language settings.
- Firestore's persistent cache stores previously read organization data in the browser's IndexedDB on that device.
- Web only. No native Android/iOS app.

## 14. Project layout

```
src/app            providers, routing, error boundary
src/components     ui/ layout/ ai/ handovers/ dashboard/
src/features       auth, organizations, overview, live, handovers, tasks, incidents, insights, team, settings
src/firebase       config, app-check, auth, firestore, remote-config, ai-logic (lazy)
src/services       ai/ (extraction, insights, device model, prompts) and data/ (repositories)
src/schemas        Zod: AI output, forms        src/lib  policy, aggregation, offline queue
firestore.rules  firestore.indexes.json  firestore-tests/  e2e/
```

Design tokens (brand palette `#4B3520 #6B4F33 #A67C52 #D6B089 #F6E1C9`, Sora, light/dark) live in `src/styles/index.css`.

## License

Apache-2.0 — see `LICENSE`. Replace the copyright placeholder in the license appendix/NOTICE with your name if you wish.
