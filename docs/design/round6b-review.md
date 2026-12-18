# Round 6B · My Village review

18 December 2026 · Branch `village` · Local verification only

## Local checks

Lint, typecheck, Prettier and the production build passed. Vitest passed 16 unit and 33 embedded tests. Playwright passed 20 tests across Edge and mobile Chromium with eight optional capture and profiling checks skipped. The first Edge run encountered suspended networking and a blocked desktop handoff button. The layout fix passed a fresh full run. The provider, OTP and anonymous sessions were mocked in the browser tests.

## Database review

[Migration](../../supabase/migrations/20261218000100_caregiver_access.sql) · [ADR 005](caregiver-access.md) · [Village suite](../../tests/integration/village.test.ts)

Run `npm test -- tests/integration --reporter=verbose` with RUN_HOSTED_RLS unset. The existing isolation test covers the earlier schema and the village harness loads every migration in filename order. Each village case seeds a household in a separate rolled-back transaction. Authenticated roles use simulated JWT claims. The hosted test stayed disabled.

| Embedded PostgreSQL test                                                         | Result             |
| -------------------------------------------------------------------------------- | ------------------ |
| applies all policies and isolates two authenticated users in embedded PostgreSQL | Pass               |
| owner manages household, plans, records and events                               | Pass               |
| every table has RLS and a restrictive anonymous guard                            | Pass               |
| anonymous cannot create profiles                                                 | Pass               |
| anonymous cannot create journals                                                 | Pass               |
| anonymous cannot create mood_entries                                             | Pass               |
| anonymous cannot create reminders                                                | Pass               |
| anonymous cannot create children                                                 | Pass               |
| anonymous cannot create motherhood_journeys                                      | Pass               |
| anonymous cannot create care_plans                                               | Pass               |
| unclaimed session cannot read anything or invoke owner operations                | Pass               |
| anon key alone has no table or RPC rights                                        | Pass               |
| invalid token, missing consent, permanent caller and replay fail                 | Pass               |
| changed session and converted identity lose access                               | Pass               |
| rejects stale deadline                                                           | Pass               |
| rejects stale revoked_at                                                         | Pass               |
| rejects stale expires_at                                                         | Pass               |
| claimed guest cannot read private rows, raw grants or vaccination                | Pass               |
| feed, sleep start/stop, nappy and own undo work                                  | Pass               |
| one child and 24 hours only, no void of another recorder                         | Pass               |
| cannot target child B, another household or disallowed kind                      | Pass               |
| recorder, owner, invite, permissions and direct delete protected                 | Pass               |
| duplicate key cannot add or overwrite                                            | Pass               |
| undo expires after 15 minutes                                                    | Pass               |
| only assigned public task, accept before completion, no self assignment          | Pass               |
| revoke blocks all operations including refreshed session                         | Pass               |
| cleanup is operator only and retains claimed users                               | Pass               |
| renewal closes old link, cancellation removes public task                        | Pass               |
| foreign owner cannot assign, revoke, renew or list another household             | Pass               |
| restrictive policies hide even pre-existing rows with matching anonymous uid     | Pass               |
| owner-qualified plan and child foreign keys reject mixed households              | Pass               |
| two valid guests share the child log but cannot undo or complete for each other  | Pass               |
| missing session claim and invalid grant action fail closed                       | Pass               |
| hosted JWT owner isolation                                                       | Skipped by request |

## Access paths to inspect

- All 17 tables deny anonymous identities direct access. Permanent owners use RLS for personal data. Issue, renew, revoke and assign operations verify permanent identity and owner IDs inside restricted functions. Only the database operator runs cleanup.
- The caregiver client calls `claim_invite` and `caregiver_space`. The latter locks the session's invitation, checks the grant and derives the child, owner and recorder. Caregivers cannot supply those fields or select raw task or event rows. The task projection omits the reminder ID. The child alias is a snapshot of the display name shown in the invitation preview. Use a nickname when the full name should stay private.
- The fragment starts with the language code and a dot followed by 32 random bytes in base64url. Only its digest is stored. Sharing through WhatsApp intentionally includes the bearer link. The separate task message links to /c without the original secret. Open it on the claiming device. Renewing invalidates the prior grant. Reassign unfinished tasks explicitly.
- Access ends on the next database operation after revocation. The caregiver page checks on return to the foreground, on every operation and each minute while visible. Already displayed information cannot be recalled.
- The consent and logging page uses the maaya-caregiver Auth storage key and no third-party scripts. When TURNSTILE_SITE_KEY is configured, a separate sandboxed challenge document loads the provider widget. No CAPTCHA secret belongs in MaaYa. Verify the widget and existing OTP flow with the provider before enabling this for real users.
- The 48-hour cleanup function is unscheduled. Scheduling it nightly is a follow-up. Anonymous Auth and CAPTCHA remain unchanged. No remote migration or deployment was performed.

## Browser evidence

The mock provider uses fictional data and separate contexts. This tests the UI contract. Database enforcement is exercised separately above. Reproduce with a production build, MAAYA_BUILD_TEST=1 and VILLAGE_SHOTS=1 using `npm run test:e2e -- village.spec.ts`. Never capture a live invite.

[Village](../screenshots/round6b/owner-village.png) · [Invite preview](../screenshots/round6b/invite.png) · [English](../screenshots/round6b/caregiver-en.png) · [Marathi](../screenshots/round6b/caregiver-mr.png) · [Assigned reminder](../screenshots/round6b/assigned.png)

## Remaining verification

PGlite uses one connection. Replay and repeated undo are covered sequentially. Verify simultaneous claim and revocation races using separate PostgreSQL connections before release. No real CAPTCHA, WhatsApp delivery, hosted Auth session or hosted RLS run is claimed. Have Hindi and Marathi copy reviewed by native speakers.
