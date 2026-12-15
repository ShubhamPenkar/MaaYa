# MaaYa | Project review

MaaYa is a multilingual companion for mothers in India, from planning a family through raising children. Its goal is to make everyday responsibilities easier to manage while leaving control of personal information with the mother. The capstone is an early milestone. This review demonstrates a working public preview, emergency access and early engineering work on private profiles.

## What runs where

```text
Browser → Next.js App Router + TypeScript + Tailwind
          ├─ Public preview (English, Hindi, Marathi)
          ├─ Service worker → public emergency HTML only
          ├─ Proxy + server actions → Supabase Auth → Postgres + RLS
          │                         Mumbai dev target, link unverified
          └─ Planned → Maya safety routing → model adapter
                     → server-side voice proxy with reconnects
Tests   → PGlite + simulated auth.uid() → both SQL migrations
```

## Evidence

| Built & verified                                                                                                                                                                                                                                    | Built, partially verified                                                                    | Planned                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Five preview tabs in three languages. `npm run test:e2e`, “navigate all five sections” on Edge and Pixel 7 emulation                                                                                                                                | Profile form and authenticated upsert. “review demo path” checks the signed-out preview only | Daily plan, maternal care, child observations, approved shows and private circles |
| Public phone links after an online visit. “signed-out help survives offline reload” checks both tel links on both browser projects                                                                                                                  | Phone service and physical devices untested                                                  | Accessibility audit and medically reviewed translations                           |
| Anonymous redirect. “anonymous account access redirects to sign-in”. Exact origin guard tested by `npm test -- tests/unit`                                                                                                                          | Email OTP and protected account implemented. Hosted send, verification and sign-out pending  | Hosted session regression tests                                                   |
| `npm test -- tests/integration` runs both migrations and “applies all policies and isolates two authenticated users in embedded PostgreSQL”. Ten RLS tables. Simulated identities, including cross-user checks for journals, reminders and children | Mumbai database migrations and real JWT enforcement unverified                               | Two independent hosted test sessions and profile read-back                        |

## Safety and limits

- Profile saves require an authenticated session. Database policies restrict records to their owner. The synthetic SQL tests set the authenticated role and a simulated subject. They cannot establish real token validity.
- Sensitive data stays online. The service worker caches only the public help document. Initial offline access before caching is unavailable. Calling requires phone service.
- Emergency access bypasses AI and login. Little Check will support observations and general wellness education only. No diagnosis, scoring or triage.
- Navigation and descriptions are placeholders. English-only onboarding and auth, no clinical validation, no live AI, no trained model, no working appointments or reminders. No hosted launch is implied by a Git push.

## Five-minute walkthrough

Before presenting, run `npm run dev` from the project root. Open http://localhost:3000/ in Edge and load http://localhost:3000/help.html once. Keep the test output open separately. Use synthetic details only.

1. **0:00–0:40** Open http://localhost:3000/ and introduce the product. Point out Today and its phase label.
2. **0:40–1:40** Click For Me → My Little One → Little Rewind → My Village → Today. Read one description and explain why these are previews.
3. **1:40–2:30** Click HI → MR → EN. The heading returns to Today in each language. Show the Marathi labels before switching back.
4. **2:30–3:25** Click Set up your profile. At /preferences?lang=en enter Demo, tick Planning and Parent. Point out the preview notice. Click Sign in to save. Stop at /sign-in without submitting. This does not persist the example.
5. **3:25–4:10** Click Emergency help. Show 112 and 14416 without placing calls. Click ← MaaYa. The automated offline reload test demonstrates cached access.
6. **4:10–5:00** Show the test summary and the SQL checks in supabase/tests/database/isolation.test.sql. Explain the difference between simulated identities and hosted JWTs. Close with the next research question.

If email or internet fails, skip sign-in. A running localhost server still serves the preview. Use the already opened help tab or saved test transcript if the server fails. Show `npm test -- tests/integration` as local evidence only.

## Hosted verification still required

Authenticate and link in a private terminal. Confirm the intended development project and review `npx supabase db push --dry-run` before applying migrations. In hosted Auth, check both signup confirmation and magic-link templates include the numeric token field `{{ .Token }}`. Local template files do not configure hosted email.

In a private browser, open /sign-in, enter a controlled test address, click Send code, re-enter the same email and received code, then Verify code. Confirm /account, visit /preferences, save a synthetic profile and reload. Return to /account, sign out and revisit /account to check the redirect. Repeat with an independent synthetic user in a separate browser session. Verify cross-user access with the users’ own authenticated API sessions before claiming hosted isolation. Never show passwords, tokens or real records during review.

## Data science and next six weeks

- **Week 1** Verify hosted auth, migrations, two-user isolation and profile persistence. Test on physical devices.
- **Week 2** Finish onboarding translations and accessibility checks. Design a consent flow for minimal event logging, with revocation and deletion. No raw journal text or audio in analytics.
- **Week 3** Prototype transparent, rule-based recommendations. With opt-in, count suggestions shown, accepted or dismissed. Compare against a simple baseline.
- **Week 4** Label everyday intents and sensitive requests in English, Hindi, Marathi and Hinglish. Compare TF-IDF logistic regression with a multilingual model on held-out examples. Report macro F1, sensitive recall and false negatives by language.
- **Week 5** Pilot server-only Maya reminder extraction with independent safety rules, editable confirmation and idempotent writes. Keep crisis access outside the model.
- **Week 6** Run user sessions. Evaluate voice latency and reconnects. Optionally compare shot duration and audio variation in rights-cleared Little Rewind clips. Avoid drawing conclusions about child health from pacing alone.
