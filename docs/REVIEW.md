# MaaYa | Project review

MaaYa is a multilingual companion for mothers in India, from planning a family through raising children. Its goal is to make everyday responsibilities easier to manage while leaving control of personal information with the mother. The capstone is an early milestone. This review demonstrates the public landing page, emergency access, profiles, reminders, children, journals and mood check-ins.

## What runs where

```text
Browser → Next.js App Router + TypeScript + Tailwind
          ├─ Public landing (English, Hindi, Marathi)
          ├─ Service worker → three public emergency documents only
          ├─ Proxy + server actions → Supabase Auth → Postgres + RLS
          │                         Mumbai dev database, SQL and JWT evidence below
          └─ Planned → Maya safety routing → model adapter
                     → server-side voice proxy with reconnects
Tests   → PGlite + simulated auth.uid() → three SQL migrations
```

## Round 5A · 17 December 2026

[MaaYa on Vercel](https://maaya-rosy.vercel.app) runs a production build from a clean export of `b249fd1`. The database remains the existing Mumbai **development** project. This was a CLI deployment without a Git integration. A later commit requires a separate deploy.

Public GET checks returned 200 for `/`, `/hi`, `/mr` with the expected HTML languages and 200 for `/sign-in`. Signed out, `/today` returned 307 to `/` and `/account` returned 303 to `/sign-in`. No production email was sent.

Supabase Auth now allows the exact redirect URL `https://maaya-rosy.vercel.app`. A scoped `supabase config diff` showed one declared change before the push and zero afterward. The existing Site URL remains `http://localhost:3000`. Revisit that default before introducing email links. The current sign-in flow uses numeric codes and relative navigation.

The only project variables supplied were `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_ALLOWED_ORIGIN`. Both origins in this configuration point to the Mumbai Supabase endpoint. The guard in `src/lib/supabase/config.ts` rejects any Vercel host as a database origin. MaaYa has no separate frontend allowlist setting. [Next.js Server Actions](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions) accept same-host requests by default. Keep cross-origin exceptions disabled.

### Mumbai isolation evidence

| Layer                                                         | Result                     | Coverage                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hosted PostgreSQL, 16 December, reported by the project owner | **40/40 passed**           | `supabase/tests/hosted_rls_check.sql` exercises SELECT, UPDATE, DELETE and forged INSERT as a different authenticated user with simulated claims and as anon on profiles, children, journals, reminders and mood_entries. The final exception rolls back fixtures. This run was not repeated on the 17th.          |
| Hosted Auth and PostgREST, 17 December, run directly          | **1/1 Vitest test passed** | Two synthetic accounts with real JWTs. On children, journals and reminders, cross-user reads, updates and deletes each returned zero rows, forged inserts were denied and the owner's row remained intact. Both test users were deleted. Profiles, moods, anonymous access and browser OTP were outside this test. |

Reproduce only against the approved Mumbai development project. Keep the admin key in the ignored local environment for fixture administration. The isolation checks use publishable-key clients with user sessions.

```powershell
$env:RUN_HOSTED_RLS = '1'
node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/integration/hosted.test.ts --reporter=verbose
Remove-Item Env:RUN_HOSTED_RLS
```

```text
Fixture 1 Auth verified, JWT role = authenticated
Fixture 2 Auth verified, JWT role = authenticated
Synthetic users deleted: 2
```

[Round 5B caregiver access proposal](design/caregiver-access.md) is awaiting review. No caregiver permissions or migrations shipped.

## Evidence

**2026-12-15 · Mumbai.** Project owner reported 9/9 checks passed as the authenticated role with JWT claims and a full rollback, with no leftovers.

The repeatable check in `supabase/tests/hosted_rls_check.sql` uses synthetic users and simulated claims. Run the entire statement in the SQL editor. The intentional final exception reports success and rolls back the fixtures. Earlier exceptions indicate failure. This is a separate check from the original nine results.

| Built & verified                                                                                                                                                                                                                     | Built, partially verified                                   | Planned                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------ |
| `tests/e2e/session.spec.ts` exercises authenticated tabs, edits, keyboard actions and mock sign-out. `scaffold.spec.ts` checks private route redirects.                                                                              | Account sessions are mocked during automated UI tests.      | Physical device coverage.                  |
| “localized profile and sign-in”, “anonymous account access redirects to sign-in” and “review demo path” check localized navigation, localized fields and the email-only initial screen.                                              | Profile upsert, email OTP and sign-out need hosted testing. | Two independent hosted test sessions.      |
| “signed-out help survives offline reload” checks dial links and cached language changes.                                                                                                                                             | No physical phone calls tested.                             | Native language and accessibility review.  |
| `npm test -- tests/unit` covers locale and origin guards. `npm test -- tests/integration` applies three migrations with eleven RLS tables in PGlite and tests isolation on journals, children, profiles, mood entries and reminders. | Hosted SQL and API scopes differ as described above.        | Extend JWT coverage to moods and profiles. |

## Round 2

- Signed in, open Today. Add a reminder or prefill it from Suggestions. Dates and groups use Asia/Kolkata. New or changed dates cannot be in the past. Editing a title can keep an overdue date. Earlier today is allowed with a warning. Done starts collapsed. Delete sets `deleted_at`. Undo clears it on the same row within five seconds on Today. Deleted records remain in the database.
- Open My Little One. Save a fictional name with or without a birth date. Edit the record or choose Delete and explicitly confirm.
- `npm test -- tests/unit` checks Zod, calendar ages and India date boundaries. `npm test -- tests/integration` exercises the rollback script in embedded PostgreSQL and checks no synthetic users remain. The separate hosted API test is opt-in.
- No schema changes, push notifications, AI-generated suggestions or clinical interpretations in this round.

## Round 3

- Sign in and open For Me. Save a mood and change it. The strip covers 14 India calendar dates, with an empty dot for each missing day. Very low shows an optional support card. No event is recorded for displaying it.
- Write two lines with fictional text. Save, open the first-line preview, edit, then delete with confirmation. Journal and check-in data require a connection. The app keeps drafts in memory while the screen is open.
- The project owner reported migration `20261216000100` already applied in Mumbai. Run `npm test -- tests/integration` for local mood uniqueness, upsert and the expanded 40-operation rollback check. The owner-reported December 16 SQL run covers mood policies. Use `npm run test:e2e` for simulated sessions.

## Safety and limits

Only public emergency HTML is intentionally cached. Never put private profiles, journals or health records in the offline cache. Profile writes require authentication and RLS. Emergency access bypasses login and AI. A first online visit is needed to cache help. Calls require phone service. Little Check is scoped to observations and general wellness education with no diagnosis or triage. No working AI or clinical validation is claimed.

Marathi TODO-native-review — confirm रिमाइंडर for reminders, keeping आठवणी for childhood memories.

## Round 4

On the previous production build, a person entered their own OTP for a hosted test account. The browser saved an Okay check-in and a fictional journal entry on /for-me. After reloading the page, the entry was still present and one mood was checked. The script removed the test entry and left the mood. No failing response was observed. Zero rows alone do not identify the cause. Server-side failures now emit only a fixed operation label and a restricted code. No database schema changes were made.

### Five-minute walkthrough

1. Open http://localhost:3000 and switch languages. Show the privacy information. Open Help and return.
2. Use a test session. Show the Today timeline, open a suggestion and save a reminder. Demonstrate completion and Undo.
3. Open For me. Show the check-in options and 14-day history. Use fictional text to demonstrate a private journal entry and its delete confirmation.
4. Open My little one. Show the age calculation. Milestones, Rewind and Village are placeholders.
5. If OTP or the network fails, use the [paired captures](screenshots/round4/README.md). They show an isolated local test account. Only the emergency documents are designed for offline use.

### Design and verification

The navigation uses short visible labels with full accessible names. English shows Today, For me, Child, Rewind and Village. Hindi shows आज, मेरे लिए, बच्चा, रीवाइंड and अपने. Marathi shows आज, माझ्यासाठी, बाळ, रीवाइंड and आपले.

WCAG contrast ratios use sRGB relative luminance. A dash indicates a combination excluded from text use.

| Text   | White | Cotton | Indigo soft | Haldi |
| ------ | ----: | -----: | ----------: | ----: |
| Ink    | 16.11 |  14.64 |       13.29 |  7.54 |
| Indigo | 12.65 |  11.50 |       10.44 |  5.93 |
| Muted  |  6.57 |   5.97 |        5.42 |     — |

White on indigo measures 12.65, white on neem 4.89 and white on sindoor 5.88. Haldi on white measures 2.14 and is decorative only. Neem on cotton measures 4.45 and is excluded for small text.

### Mobile Lighthouse

The production build ran on loopback with the default mobile simulation in Lighthouse 12.8.2. The two private routes used an isolated mock session. Each audit reached the requested URL. Scores reflect a single lab run and may vary with machine load.

| Route   | Performance | Accessibility | Best Practices |
| ------- | ----------: | ------------: | -------------: |
| /       |          71 |           100 |            100 |
| /today  |          85 |           100 |            100 |
| /for-me |          92 |           100 |            100 |

The landing page recorded 4.9 seconds for largest contentful paint. That remains an optimization opportunity. An automated accessibility score does not replace screen reader testing.

### Repeat the checks

Use `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test -- tests/unit`, `npm test -- tests/integration` and `npm run build`. Keep ports 3197 and 54321 free. Set `MAAYA_BUILD_TEST=1` for production Playwright runs with isolated mock authentication. Use `npm run test:e2e` for the browser suite. Set `REVIEW_PHASE=after` and run `npm run test:e2e -- capture.spec.ts --project=Edge` to repeat the paired-width screenshots and public layout checks.

The keyboard checks use Playwright to focus fields and invoke controls with Enter, Space, Shift+Tab and Escape. They cover the forms and a focus trap. They do not simulate every assistive technology, physical keyboard or device. The emergency HTML uses system fonts to stay independent of network fonts.

## Production OTP walkthrough still required

In hosted Auth, check both signup confirmation and magic-link templates include the numeric token field `{{ .Token }}`. Local template files do not configure hosted email.

Use a controlled address on /sign-up and verify the email code. With no profile, expect /preferences. Choose one or more stages and save. Confirm Today opens in the selected language, the toast disappears on refresh, and the account menu shows the first name. Sign out and return through /sign-in. An existing profile opens Today directly. Use two controlled identities for live isolation checks. Never display private codes or JWTs.

## Data science and next six weeks

- **Week 1** Verify deployed OTP and profile persistence. Extend API isolation coverage. Test on physical devices.
- **Week 2** Finish onboarding translations and accessibility checks. Design a consent flow for minimal event logging, with revocation and deletion. No raw journal text or audio in analytics.
- **Week 3** Prototype transparent, rule-based recommendations. With opt-in, count suggestions shown, accepted or dismissed. Compare against a simple baseline.
- **Week 4** Label everyday intents and sensitive requests in English, Hindi, Marathi and Hinglish. Compare TF-IDF logistic regression with a multilingual model on held-out examples. Report macro F1, sensitive recall and false negatives by language.
- **Week 5** Pilot server-only Maya reminder extraction with independent safety rules, editable confirmation and idempotent writes. Keep crisis access outside the model.
- **Week 6** Run user sessions. Evaluate voice latency and reconnects. Optionally compare shot duration and audio variation in rights-cleared Little Rewind clips. Avoid drawing conclusions about child health from pacing alone.
