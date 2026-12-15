# MaaYa · Review preview

Use Node 22.14.0 and npm 11.21.3. From this directory run `npx --yes npm@11.21.3 ci` on a fresh checkout, then `npm run dev`. Open http://localhost:3000/ for English, /hi for Hindi or /mr for Marathi. /en also selects English. See [the five-minute review guide](docs/REVIEW.md). No .env file is required for the signed-out preview.

## Verification

Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`. Playwright runs the default Next.js dev server on port 3197. Stop other dev servers for this project first. Use installed Edge and run `npx playwright install chromium --only-shell` for mobile Chromium.

## Decisions for later steps

- Hosting will use Vercel and Supabase Mumbai (ap-south-1). No services provisioned.
- Maya must accept Hinglish input independently of the interface language. The development model, team and deadline remain open.
- Either rules or the classifier can independently trigger immediate crisis support. Other disagreements or low confidence take the sensitive path.
- Reminders appear on Today in Phase 1. Phase 2 may add push, with iOS web push limited to installed Home Screen web apps.
- The future speech proxy must reconnect before Edge Function wall-clock expiry and recover from unexpected disconnects.
- The five sections are preview screens. Hosted auth and profile saves need verification.

## Step 2 · Local Supabase

Requires a running Docker-compatible container runtime with space for the Supabase images. Do not link a remote project.
Run `npx supabase start`, then `npx supabase migration up --local` and `npx supabase test db`. Copy .env.example to .env.local and set the publishable key from `npx supabase status`. Never use a privileged key.
Run `npm run dev`. Visit /sign-in, request a code for a synthetic email address, and read the code at http://127.0.0.1:54324. Enter the same address and code to reach /account. Sign out and verify /account redirects again.

`npm test` separately runs embedded PostgreSQL with a stand-in auth.users and auth.uid(). It exercises the migration and the same SQL assertions but does not test GoTrue, PostgREST or Docker. Private membership, sharing and moderation rows are read-only for owners. Confirmations and safety events deny client access. No circle sharing is enabled.
