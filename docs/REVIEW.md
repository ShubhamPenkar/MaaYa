# MaaYa | Project review

MaaYa is a multilingual companion for mothers in India, from planning a family through raising children. Its goal is to make everyday responsibilities easier to manage while leaving control of personal information with the mother. The capstone is an early milestone. This review demonstrates a working public preview, emergency access and early engineering work on private profiles.

## What runs where

```text
Browser → Next.js App Router + TypeScript + Tailwind
          ├─ Public preview (English, Hindi, Marathi)
          ├─ Service worker → three public emergency documents only
          ├─ Proxy + server actions → Supabase Auth → Postgres + RLS
          │                         Mumbai dev database, SQL checks reported
          └─ Planned → Maya safety routing → model adapter
                     → server-side voice proxy with reconnects
Tests   → PGlite + simulated auth.uid() → both SQL migrations
```

## Evidence

**2026-12-15 · Mumbai.** Project owner reported 9/9 checks passed as the authenticated role with JWT claims and a full rollback, with no leftovers. Status — verified at the SQL level on the hosted DB; API-level JWT test (tests/integration/hosted.test.ts) pending admin key.

The repeatable check in `supabase/tests/hosted_rls_check.sql` uses synthetic users and simulated claims. Run the entire statement in the SQL editor. The intentional final exception reports success and rolls back the fixtures. Earlier exceptions indicate failure. This is a separate check from the original nine results.

| Built & verified                                                                                                                                                                                                                     | Built, partially verified                                                                                                                      | Planned                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Five routed previews, active links, locale prefixes, refresh and Back. See “navigate all five sections” in `npm run test:e2e` on Edge and Pixel 7 emulation.                                                                         | Signed-out screens use fictional cards. Signed-in reminder and child changes use the session client. Live writes have not been exercised here. | Real user journeys with opt-in data.      |
| “localized profile and sign-in”, “anonymous account access redirects to sign-in” and “review demo path” check localized navigation, localized fields and the email-only initial screen.                                              | Profile upsert, email OTP and sign-out need hosted testing.                                                                                    | Two independent hosted test sessions.     |
| “signed-out help survives offline reload” checks dial links and cached language changes.                                                                                                                                             | No physical phone calls tested.                                                                                                                | Native language and accessibility review. |
| `npm test -- tests/unit` covers locale and origin guards. `npm test -- tests/integration` applies three migrations with eleven RLS tables in PGlite and tests isolation on journals, children, profiles, mood entries and reminders. | Hosted SQL verified separately. API-level JWT test pending.                                                                                    | Live JWT isolation checks.                |

## Round 2

- Signed in, open Today. Add a reminder or prefill it from Suggestions. Dates and groups use Asia/Kolkata. New or changed dates cannot be in the past. Editing a title can keep an overdue date. Earlier today is allowed with a warning. Done starts collapsed. Delete sets `deleted_at`. Undo clears it on the same row within five seconds on Today. Deleted records remain in the database.
- Open My Little One. Save a fictional name with or without a birth date. Edit the record or choose Delete and explicitly confirm.
- `npm test -- tests/unit` checks Zod, calendar ages and India date boundaries. `npm test -- tests/integration` exercises the rollback script in embedded PostgreSQL and checks no synthetic users remain. The separate hosted API test is opt-in.
- No schema changes, push notifications, AI-generated suggestions or clinical interpretations in this round.

## Round 3

- Sign in and open For Me. Save a mood and change it. The strip covers 14 India calendar dates, with a dash for each missing day. Very low shows an optional support card. No event is recorded for displaying it.
- Write two lines with fictional text. Save, open the first-line preview, edit, then delete with confirmation. Journal and check-in data require a connection. The app keeps drafts in memory while the screen is open.
- The project owner reported migration `20261216000100` already applied in Mumbai. Run `npm test -- tests/integration` for local mood uniqueness, upsert and the expanded 40-operation rollback check. Earlier hosted evidence does not cover the new mood policies. Use `npm run test:e2e` for simulated sessions.

## Safety and limits

Only public emergency HTML is intentionally cached. Never put private profiles, journals or health records in the offline cache. Profile writes require authentication and RLS. Emergency access bypasses login and AI. A first online visit is needed to cache help. Calls require phone service. Little Check is scoped to observations and general wellness education with no diagnosis or triage. No working AI, clinical validation or production deployment is claimed.

Marathi TODO-native-review — confirm रिमाइंडर for reminders, keeping आठवणी for childhood memories.

## Five-minute walkthrough

Use the running preview on port 3000. If stopped, run `npm run start` after `npm run build` in the project folder. Open http://localhost:3000/ in Edge and wait for the online page to load. Keep the screenshots below available for fallback. The signed-out path uses no emails, OTP or personal information.

1. **0:00–0:45** Show the redirect to /today. Point out “Sample preview” and “In progress”. The visit at 11:00 is a fictional example.
2. **0:45–2:05** Click For Me → My Little One → Little Rewind → My Village. Point out the mood row, fictional Aarav, the four original illustrations and the example grocery task. These sections say “Planned”. Refresh My Village and press Back to show Little Rewind. Click Today.
3. **2:05–2:55** Choose हिं → मरा → EN. Show /hi/today and /mr/today. Regional routes use the same five English slugs.
4. **2:55–3:45** Show the Create account and Sign in options. Choose Sign in. Show the email field and stop before submitting. No live sign-in is needed.
5. **3:45–4:30** Click Emergency help. Show 112 first and 14416 second. Do not call. Select हिं → मरा → EN, then Back to MaaYa. Explain the offline reload test.
6. **4:30–5:00** Show the test results and explain the difference between embedded SQL checks and real JWT validation. Close with the multilingual research plan.

If the network fails, use the local server and the already cached help pages. If the server fails, open the local screenshots in docs/screenshots and show the saved verification output. Reproduce the walkthrough using `npm run test:e2e` with other dev servers stopped, or set `$env:MAAYA_REUSE='1'` to target a running server on 127.0.0.1:3000.

## Signed-in test evidence

Run `npm run test:e2e` with ports 3197 and 54321 free and MAAYA_REUSE unset. The isolated server targets a loopback Supabase fixture. The session test covers OTP verification, first-time setup, mixed-stage suggestions, reminder and child creation, editing and removal, completion, both undo flows, localized navigation, a one-time toast, editing and cancellation, signing out and returning to the saved language. It does not prove hosted email delivery or RLS. Signed-out screenshots below predate the account menu update.

## Section screenshots

| Section       | Edge                                             | Pixel 7 emulation                             |
| ------------- | ------------------------------------------------ | --------------------------------------------- |
| Today         | [Desktop](screenshots/desktop-today.png)         | [Mobile](screenshots/pixel-today.png)         |
| For Me        | [Desktop](screenshots/desktop-for-me.png)        | [Mobile](screenshots/pixel-for-me.png)        |
| My Little One | [Desktop](screenshots/desktop-my-little-one.png) | [Mobile](screenshots/pixel-my-little-one.png) |
| Little Rewind | [Desktop](screenshots/desktop-little-rewind.png) | [Mobile](screenshots/pixel-little-rewind.png) |
| My Village    | [Desktop](screenshots/desktop-my-village.png)    | [Mobile](screenshots/pixel-my-village.png)    |

## Hosted verification still required

Authenticate and link in a private terminal. Confirm the intended development project and review `npx supabase db push --dry-run` before applying migrations. In hosted Auth, check both signup confirmation and magic-link templates include the numeric token field `{{ .Token }}`. Local template files do not configure hosted email.

Use a controlled address on /sign-up and verify the email code. With no profile, expect /preferences. Choose one or more stages and save. Confirm Today opens in the selected language, the toast disappears on refresh, and the account menu shows the first name. Sign out and return through /sign-in. An existing profile opens Today directly. Use two controlled identities for live isolation checks. Never display private codes or JWTs.

## Data science and next six weeks

- **Week 1** Verify hosted auth, migrations, two-user isolation and profile persistence. Test on physical devices.
- **Week 2** Finish onboarding translations and accessibility checks. Design a consent flow for minimal event logging, with revocation and deletion. No raw journal text or audio in analytics.
- **Week 3** Prototype transparent, rule-based recommendations. With opt-in, count suggestions shown, accepted or dismissed. Compare against a simple baseline.
- **Week 4** Label everyday intents and sensitive requests in English, Hindi, Marathi and Hinglish. Compare TF-IDF logistic regression with a multilingual model on held-out examples. Report macro F1, sensitive recall and false negatives by language.
- **Week 5** Pilot server-only Maya reminder extraction with independent safety rules, editable confirmation and idempotent writes. Keep crisis access outside the model.
- **Week 6** Run user sessions. Evaluate voice latency and reconnects. Optionally compare shot duration and audio variation in rights-cleared Little Rewind clips. Avoid drawing conclusions about child health from pacing alone.
