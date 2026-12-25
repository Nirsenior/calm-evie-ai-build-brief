<div dir="rtl">

# Calm Evie 🐾

מאמן אילוף אישי ומשותף, מבוסס חיזוקים חיוביים, לתרגול רוגע בשגרה.
אפליקציית Web מותקנת (PWA), בעברית, RTL, Mobile-first — בנויה לניר ונועה ולכלבה איבי.

> **זהו מוצר עובד**, לא רק מסכי דמו: שכבת נתונים והרשאות אמיתית, משק בית משותף,
> אילוף יומי מודרך, סיכום קולי/טקסט עם אישור, SOS עם שערי בטיחות, ומנוע תוכנית
> עם כללי בטיחות שנאכפים בקוד.

</div>

---

## Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Prisma + SQLite** — storage with **zero external accounts** (the brief's "no dedicated account needed for a Demo"). Swappable for Postgres by changing `datasource` + `DATABASE_URL`.
- Cookie sessions (signed, httpOnly), scrypt password hashing — no heavyweight auth dependency.
- Provider-agnostic **AI adapter** with a safe offline default.
- Zod validation on every API boundary.
- Vitest (unit) + Playwright (E2E).

## Quick start

```bash
# 1. install
npm install

# 2. configure (copy the example env; AI keys are OPTIONAL)
cp .env.example .env

# 3. create DB schema + seed catalog + isolated demo data
npm run setup        # == prisma generate && prisma db push && db:seed

# 4. run
npm run dev          # http://localhost:3000
```

Open **http://localhost:3000** and either sign up, or click **"כניסה לחשבון הדגמה"**.

### Demo account (isolated, `isDemo=true`)

| user | email | password |
|---|---|---|
| ניר | `demo-nir@calmevie.local` | `demo1234` |
| נועה | `demo-noa@calmevie.local` | `demo1234` |

Demo data lives **only** in a household flagged `isDemo` — it is never mixed into a real user's records (brief §7).

## Configuration (`.env`)

| var | meaning |
|---|---|
| `DATABASE_URL` | SQLite file by default (`file:./dev.db`). |
| `SESSION_SECRET` | signs session cookies — **change it** for any real deployment. |
| `MEDIA_DIR` | on-disk private media store (never served publicly). |
| `APP_BASE_URL` | used to build one-time invite links. |
| `AI_PROVIDER` | `none` (default, offline-safe) or `openai-compatible`. |
| `AI_BASE_URL` / `AI_API_KEY` | OpenAI-compatible endpoint (chat + transcription). Server-only. |
| `AI_TEXT_MODEL` / `AI_TRANSCRIBE_MODEL` | model ids for summaries/analysis and Hebrew transcription. |
| `AI_DAILY_BUDGET` | max AI calls per household per day (0 = unlimited). |

### Running **without** AI keys (default)

Every screen works. With `AI_PROVIDER=none`:
- Session summaries fall back to a **factual draft derived from the recorded outcomes** (never fabricated) which you still review and approve.
- SOS analysis shows a **static safety guide**, clearly marked, and states the limitation.
- No made-up "AI analysis of the video" is ever shown.

### Enabling a real AI provider

Set `AI_PROVIDER=openai-compatible` and the `AI_*` vars to any OpenAI-compatible
service. The adapter (`src/lib/ai/index.ts`) does: timeout, one retry on 5xx,
**Zod schema validation** (invalid output → `error` state, not a fabricated
answer), and a per-household daily budget guard. Swap providers behind the same
adapter without touching the UI.

> **Honesty about media (important):** in this MVP the chat model receives the
> user's **text description only** for SOS — it does **not** watch the video or
> hear the audio, and the UI always says so. Wiring a true video/frame-sampling
> model is a documented extension point in `analyzeIncident`; until then we never
> claim to have seen or heard media (brief §6).

## Scripts

| script | does |
|---|---|
| `npm run dev` | dev server |
| `npm run build` / `npm start` | production build / serve |
| `npm run setup` | generate client + push schema + seed |
| `npm run db:reset` | wipe + recreate + reseed the local DB |
| `npm run db:seed` | (re)seed catalog + demo household |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Vitest unit tests (plan-engine safety rules, triage) |
| `npm run e2e` | Playwright E2E (central loop + SOS urgent gate) |

### Migrations / schema

Local dev uses `prisma db push` (no migration history needed for SQLite dev).
For a real deployment, switch to `prisma migrate dev` / `migrate deploy` and a
Postgres `DATABASE_URL`.

### Tests

```bash
npm test                        # unit
npm run build && npm start &    # E2E needs a running server…
npm run e2e                     # …then Playwright (reuses an existing server)
```

The E2E config points Playwright at the container's preinstalled Chromium.

## What's implemented (maps to the brief)

- **§2 MVP** — shared household + single dog profile + "who did it"; daily plan;
  tap-to-log outcomes + optional voice summary; SOS with video/no-video; progress
  with timeline & next decision; difficulty-adaptation, safety, provenance, privacy.
- **§3 UI** — cream/sage/blue-gray, high contrast, ≥44px targets, three tabs
  (היום / SOS / התקדמות) + a settings icon; Hebrew RTL; installable PWA.
- **§4 flows** — onboarding (profile → questionnaire → 2 goals → opening plan +
  private invite), Today, guided session (one card at a time, Hebrew TTS, optional
  timer, 3 outcomes, "not sure", stop→easier), recorded summary (10–60s, re-record,
  text fallback, editable draft, approve/reject), SOS (safety caution, file-input
  video capture/gallery/no-video, trigger + risk signs, structured analysis or
  static guide, outcome), Progress (today/week/30d, medians, documented incidents,
  evidence-based insights, filterable timeline with edit/delete/export).
- **§5 engine** — catalog with versions/levels/criteria & `reviewStatus`; 2–3
  exercises/day within a ~10-min budget; baseline → one-small-step-up only after
  two low-difficulty successes; never auto-raise after "hard"; hold on missing
  info; safety-first on distress. **Rules + difficulty caps are enforced in code**
  (`src/lib/plan-engine.ts`), and AI recommendations are validated server-side.
- **§6 AI** — three entry points (`summarizeSession`, `analyzeIncident`,
  `recommendNextPlan`), the exact system prompt, `risk_level` triage computed in
  code, urgent signs → vet screen **before** any AI, graceful `pending/error/
  unavailable` states, no fabricated output.
- **§7 data model** — users/households/memberships, dogs, exercise_templates,
  daily_plans/plan_items, sessions/exercise_attempts, media_assets,
  session_summaries, incidents, plan_recommendations — all household-scoped.
- **§8 architecture** — server-only secrets, `.env.example` with no values,
  authenticated media reads (no public bucket), one-time expiring invites, full
  household separation, idempotent writes (client keys), raw-media default-delete
  after approval, export & account deletion, service worker for offline reading
  only (never fakes AI offline).

## Verified acceptance checks (brief §9)

Covered by the unit + E2E suites; the central ones:

- ✅ two users share one household; a member of **another** household gets **403**
  on a direct media URL (household isolation).
- ✅ start an exercise in **two taps**; timer/TTS optional; stop/skip preserve state; no keyboard required.
- ✅ all three outcomes recorded with performer identity; refresh / double-tap / idempotency-key **do not duplicate** metrics.
- ✅ summary recording + **text fallback**; editable draft; metrics update **only after approval**.
- ✅ SOS with/without video; "processing"/failure states; **urgent signs skip the training route**; limitation of media analysis is visible.
- ✅ plan change on difficulty/calm is justified; **never raises demand under distress**; out-of-catalog / over-cap AI recommendations are **rejected**.
- ✅ progress uses real journal data; missing values shown as **"לא נמדד"** (no inferred zeros); insights carry observation counts.
- ✅ full Hebrew RTL, ≥390×844, ≥44px targets, no horizontal overflow.
- ✅ `lint`, `typecheck`, unit + E2E all pass.

## ⚠️ Limitations & points for professional review

- **Content needs a professional sign-off before responsible distribution.** All
  exercises are **original** but carry `reviewStatus: "needs_review"` and show a
  "ממתין לביקורת מקצועית" badge. Have them reviewed by a **positive-reinforcement
  trainer / veterinary behaviorist** before real use (brief §5, §11). No training
  certification is fabricated anywhere.
- **SOS media is not analyzed by a model in this MVP** — only the text description
  is. The UI states this. True video/frame+audio analysis is an adapter extension.
- **Hebrew TTS / microphone / camera** depend on the device & browser. The app
  degrades: file-input fallback for video, text fallback for summaries, silent
  no-op if TTS is unavailable. Test specifically on **iPhone Safari** and in PWA mode.
- **Local SQLite + on-disk media** are for development/demo. For production use
  Postgres + object storage with signed URLs, Prisma migrations, and a strong
  `SESSION_SECRET`.
- This app is **general guidance, not a diagnosis or a substitute for a vet /
  certified trainer.**

## Deploy notes

No public deployment, account creation, or paid services were set up (per the
brief, not done without approval). To deploy: set a strong `SESSION_SECRET`,
switch `DATABASE_URL` to Postgres (`prisma migrate deploy`), point `MEDIA_DIR`
at persistent/object storage, set `APP_BASE_URL`, and optionally the `AI_*` vars.

## Inspiration (not copied)

Dogo, Woofz, Puppr, Settle, and professional guidance from VCA / AVSAB informed
the *approach*. No lesson content, media, branding, or protected text was copied;
all exercises are original and pending professional review.
