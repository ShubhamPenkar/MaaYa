# ADR 005 · Caregiver access without a household account

**Proposed for Round 5B · 17 December 2026 · Design only**

No migration, new route, Auth setting or permission change follows from accepting this document alone. Keep anonymous sign-ins off until the isolation tests below pass in a dedicated test environment.

## Decision and boundaries

MaaYa remains useful with zero caregivers. The mother can create, narrow, expire or withdraw each share. Nothing is shared on account creation, when adding a child, or by accepting an invitation to a different child. Expanding a scope requires a new invitation and fresh consent. A caregiver can decline, leave or ask for deletion.

| Space        | Examples                                                                                                                                                                 | Visibility                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Personal     | Journal text, titles and counts, moods, notes, rest, private plans, appointments, unshared reminders, journey state, safety history, private conversations and analytics | Mother only. No recipient permission exists for these fields.               |
| Shared child | A chosen display alias, explicitly permitted care events, optionally a minimal due-item summary                                                                          | A particular caregiver session, one child, specified actions and time range |
| Shared task  | A separate title approved for sharing, due time, status and caregiver alias                                                                                              | Assigned session and owner only. The original reminder stays private.       |

A mother can delegate “Collect groceries” without exposing her reason or her calendar. The share preview shows the exact fields and expiry before she sends it. Private reminder titles never auto-populate the shared title. Copying text into a message is an explicit disclosure. Keep personal data out of link previews, URLs and notifications.

**Rejected alternatives.** Shared credentials give each device access to the mother's information. A reusable bearer link lets any recipient keep reading. Broad direct grants on existing children or reminders can expose future columns. An administrator-backed API bypasses the database boundary. Use a scoped anonymous identity with live permission checks instead.

## Identity, consent and claim

Supabase [anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) create a user in the authenticated database role. The unauthenticated database role is called `anon`. A publishable key identifies the project and grants no caregiver authority by itself.

1. **Issue.** A signed-in, permanent owner selects one child or one task, an alias, language, actions, history start, claim deadline and access end. Validate ownership. Generate a cryptographically random 256-bit secret. Store only its SHA-256 digest with a unique constraint. Show the raw secret once in an HTTPS link fragment. Suggested initial limits are 24 hours to claim and 7 days of access, with explicit renewal. Expiry checks use database time.
2. **Open.** A public, no-store landing page displays generic information in English, Hindi or Marathi. GET, link preview bots and page prefetch cannot claim. Move the fragment into memory and replace browser history immediately. No third-party scripts, referrers, logs, analytics or persistent token storage on this route. Prevent framing and check request origin. A lost token needs a new invite.
3. **Consent.** Explain exactly what will be recorded, who sees attribution, how to withdraw, and the retention policy. No child details until authorized. Require affirmative consent with a version and timestamp. Use a separate caregiver cookie namespace so opening a link on a shared phone cannot replace or inherit the mother's login. Rate-limit sign-in and claim attempts, with abuse protection. Create an anonymous session only after user interaction.
4. **Claim once.** Use the caller's verified JWT. A narrowly granted database operation checks the digest, deadline, scope, owner, anonymous status, PIN when required, and unclaimed and unrevoked state in one transaction. Lock the invitation and its grant in a consistent order. Atomically bind the authenticated user ID and [session ID](https://supabase.com/docs/guides/auth/sessions) to that invitation and record consent. Exactly one concurrent claimant wins. Any failure rolls back the whole claim. Return a generic failure for invalid, expired, claimed or withdrawn links. Never accept a caller-supplied owner, recorder or session identity.
5. **Use.** Each request rechecks the current grant and active session in the database. Match both identity and session, anonymous flag, consent, child or assignment, action, audience, history window, expiry and revocation. Token refresh in the same session is allowed. A new session, recovered account, converted identity or lost browser state needs a new share. Never authorize from editable user metadata or a cached role. Prevent account linking from silently turning a caregiver into a household owner.
6. **Manage.** My Village lists pending links and active sessions with alias, scope, claim time, last use and expiry. Display attribution as “recorded via Aai's link”, not verified identity. Revoke one session or all for that caregiver. Withdrawal marks the grant inactive and invalidates outstanding invitations in the same transaction. Check again inside each write. Once committed, revocation blocks the next read or write even with an unexpired JWT. Reissue uses a new secret. Same-session retries may check the resulting session status without claiming again.

### Forwarding and PIN

The first eligible claimant can be the wrong person. Binding prevents a later replay but cannot tell who clicked first. Default to logging only. Offer a separate four-digit PIN for sensitive read grants. Send it through a different channel and verify before granting any read or consuming the claim. Store a salted, slow verifier protected by a server-side pepper separate from the database. Four digits are low entropy. Limit attempts by invite and source, persist counters atomically, add backoff and lock after five failures until owner reissue. Return no identifying details. No plaintext PIN, hash or retry counter is exposed to either client. Treat the PIN as additional friction, not proof of identity. Consider owner confirmation before sensitive reads.

On revoke, close subscriptions and clear visible data when connected. Prefer short-lived request/response reads initially. Recheck on focus, clear on offline, logout or expiry, and never store shared or personal records in service worker caches, local storage or IndexedDB. Already seen data, copied messages and screenshots cannot be recalled. Retain the existing offline public help pages only.

## Six new tables

All six have UUID primary keys, owner references, server timestamps, RLS enabled from creation and no default client permissions. Use owner-qualified foreign keys so a child, invite, task, plan or event from another household cannot be substituted. Use the same ownership checks on updates. This is a logical model, not DDL.

| Proposed table        | Fields and constraints                                                                                                                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `caregivers`          | Owner, display alias, preferred locale, relationship if needed, status, consent version and time, withdrawn time. One owner-specific contact, potentially several separately approved sessions. No phone number required.                                                                                                                   |
| `caregiver_invites`   | Caregiver, owner, exactly one child or task assignment, immutable action set, history start, unique token digest, claim deadline, access end, protected PIN verifier and attempt state, claimed user and session IDs, claimed time, consent version/time, last use, revoked time. The claimed row is the grant. No public token lookup.     |
| `care_events`         | Owner, child, event ID, kind (feed, sleep, nappy), feed side when appropriate, start and optional end, recorded_by from verified identity, grant reference for caregiver, idempotency key, revision, superseded event, reason and correction actor/time. Store times as instants and display in IST. No medication recording in this phase. |
| `task_assignments`    | Owner, private reminder reference, caregiver, optional child, owner-approved public task title, due time, state, accepted/completed/cancelled times and actor. One active assignment per delegated reminder. Child-log rights do not imply task rights.                                                                                     |
| `care_plans`          | Owner, optional child, type, anchor date, template version, status, pause/resume times. Hold recovery information privately.                                                                                                                                                                                                                |
| `vaccination_records` | Owner, child, schedule version, item code, due date, recorded completion date, optional private storage object reference. One record per child and schedule item/version. No caregiver access to photos or clinical notes.                                                                                                                  |

**Reuse.** Reminders hold plan items via proposed source, plan reference and stable template-item key. Unique per plan and item so regeneration cannot duplicate a reminder. User-created reminders remain independent. Add optional private rest to mood entries. Journey pause belongs to the owner-controlled journey, independent of deleting a child. Use SQL views with caller permissions for consented analytics. Keep those views owner-only, exclude private notes and avoid joining mood history into household summaries.

Existing circle memberships and sharing permissions are not grants for this flow. The latter requires a known recipient identity before claim. Do not combine policies from both paths. Revisit consolidation later. Existing API checks for a signed-in user must distinguish anonymous caregivers from permanent owners before enabling the provider.

## Policy sketch

Deny by default. Owner means a verified permanent account matching the row owner. Caregiver means a live session passing every check above, not merely an authenticated token. Every cell in the last column also applies to an unclaimed, revoked or expired caregiver. Lack of a required identity claim fails closed.

| Resource                                            | Owner                                                      | Caregiver with explicit grant                                                                               | Unauthenticated anon |
| --------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------- |
| Caregivers                                          | Manage own contacts and see approved activity metadata     | Own consent summary and withdrawal through restricted operation only                                        | Deny                 |
| Caregiver invites                                   | Issue, list redacted session metadata, narrow and revoke   | Claim once with proof, see own redacted status, end own session. No table browsing                          | Deny                 |
| Care events                                         | Read own child history, append, correct or void with audit | Append permitted kinds for scoped child. Read only authorized history and correct own entries within window | Deny                 |
| Task assignments                                    | Delegate, cancel, reassign and inspect own tasks           | See assigned public fields only, accept, decline or complete own active assignment via valid transitions    | Deny                 |
| Care plans                                          | Manage own plans                                           | Deny                                                                                                        | Deny                 |
| Vaccination records                                 | Manage own records and private files                       | Optional due-summary projection for the scoped child only                                                   | Deny                 |
| Children                                            | Existing owner CRUD                                        | Approved alias only via projection. No birth date or base row                                               | Deny                 |
| Reminders                                           | Existing owner CRUD with plan controls                     | Deny, including assigned source reminder                                                                    | Deny                 |
| Profiles, journeys, journals, moods and rest        | Existing owner access                                      | Deny including existence, aggregates and exports                                                            | Deny                 |
| Memberships and legacy permissions                  | Keep current limited owner rights                          | Deny                                                                                                        | Deny                 |
| Moderation reports, AI safety events, confirmations | Preserve existing restricted access                        | Deny                                                                                                        | Deny                 |
| Analytics views and storage                         | Owner-only permitted rows and objects                      | Deny                                                                                                        | Deny                 |

**Implementation boundary.** No service-role key in request paths. Use the publishable key plus caller JWT. Apply [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) to reads, mutations and storage. Use both row visibility and new-row checks. Restrict raw columns and direct mutations separately because RLS alone cannot hide individual fields. Avoid permissive policy unions that reopen owner tables. Make projections explicitly scoped and avoid exposing a broader base-table grant through them. Use invoker-security views for analytics. Any privileged helper needed for a one-time claim, live session check or restricted projection must have a fixed search path, fully qualified references, minimal privileges, explicit caller checks and no public execute. Do not expose general-purpose privileged queries. Review existing policies, RPCs and server routes together, including anonymous access to the personal shell.

## Event integrity and corrections

- Generate one random idempotency key per intentional event. Reuse it on retry. Enforce uniqueness for owner, child, authenticated recorder and key. After reauthorizing, return the original result for identical payloads. Reject key reuse with different fields. An unauthorized replay must not disclose whether a record exists.
- Distinct caregivers can log the same feed. Warn about similar recent events only when the caller has read access. Never silently merge them. A write-only user receives a neutral receipt.
- Validate child ownership, allowed event type, side only for applicable feeds and end at or after start. Closing a sleep event checks permission and current revision. Concurrent updates to a stale revision fail.
- Proposed correction window is 15 minutes from server receipt for the original recorder with a still-active grant. Later changes require the mother. Append a new immutable revision with actor, time, reason and previous revision reference. Serialize competing edits. A void is a revision. Preserve the original recorder after revocation without keeping unnecessary identifiers. Effective views count only the latest non-void revision. Set retention before the pilot.

## Pause my journey

Provide one private action with no explanation required. In one transaction mark the selected journey paused and suspend its generated reminders, pending automated handoffs and associated shared grants. Invalidate pending links tied to that journey. Preserve manual reminders, prior records, unrelated children, journal, check-ins and emergency help. Do not disclose the reason to caregivers. Offer separate “revoke all” and permanent deletion controls.

Check pause in the generator, Today queries, stage suggestions, child content, shared projections, reminder dispatch, scheduled jobs, summaries and future voice or push actions. Recheck immediately before sending or confirming a queued action. A stale client cannot restart a plan. Refresh or clear visible state on next contact. Do not send catch-up alerts on resume. Show a preview and require explicit choices for future dates and new invitations. No automatic reactivation of revoked sessions.

## What must fail before release

Exercise real authenticated owner and anonymous-user JWTs alongside the SQL policy harness. Include positive controls for the intended child, assigned task and owner. Verify denial on direct API calls even when the UI hides the action.

| Attempt                                                                                                                      | Required result                                                              |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Anonymous-key-only request, unclaimed anonymous login, or caregiver opening personal routes                                  | No private rows, writes or personal session                                  |
| Preview bot, invalid, expired, withdrawn, locked or replayed invite                                                          | No claim and no details. Simultaneous valid claims yield exactly one success |
| Forwarded URL opened by a second session, changed session ID or converted identity                                           | No access. If the wrong person claimed first, owner can revoke and reissue   |
| Wrong PIN, repeated guesses or bypass through direct API                                                                     | No read, uniform errors and enforced lockout                                 |
| Child A grant used on B, another household, guessed task ID, disallowed kind or earlier history                              | Denied across reads, writes, counts, exports, subscriptions and files        |
| Caregiver requesting moods, rest, journals, plans, private source reminder or vaccination card                               | No content or metadata, regardless of scopes                                 |
| Changing owner, grant, recorder, task title or permissions, self-assignment, direct delete or completion before acceptance   | Rejected and original row unchanged                                          |
| Duplicate retry, changed payload under same key, simultaneous correction, expired edit or edit of another recorder's entry   | No second event, overwrite or lost audit record                              |
| Revoked session with valid JWT, refreshed token, stale page, offline retry or in-flight write after revocation wins the lock | No new access or mutation                                                    |
| Paused journey with queued job, old invitation, stale client or regenerated reminder                                         | No delivery, access, duplicate reminder or silent resume                     |
| Shared phone returning through browser history after logout or switching accounts                                            | No private screen restoration, tokens in logs or private cache entries       |

## Open decisions and risks

- Confirm claim lifetime, access renewal, PIN lockout, correction window and whether every read should require explicit owner confirmation. Test forwarded-link recovery with families.
- Decide whether task shares should work independently of child access and how an ongoing sleep entry transfers between caregivers. Default to separate grants.
- Define retention, export, correction and erasure rules with privacy review, including anonymous account cleanup, consent withdrawal and child records. Avoid retaining raw identity data solely for analytics.
- Validate short consent text, accessibility and shared-device behavior in English, Hindi and Marathi. Test accidental opening on the owner's browser, loss of storage and interrupted claims.
- Review anonymous-account abuse controls, provider quotas and costs. Keep existing users on the personal-only experience until isolation, revocation and pause tests pass.
- Have schedule content reviewed before activation. Keep the vaccination card private. Defer family medication logging, screening and automated clinical advice.
