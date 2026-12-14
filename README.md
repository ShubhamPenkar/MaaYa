# MaaYa · Phase 1, Step 1

Use Node 22.14.0 and npm 11.21.3. From this directory run `npx --yes npm@11.21.3 ci` on a fresh checkout, then `npm run dev`. Open http://localhost:3000/ for English, /hi for Hindi or /mr for Marathi. /en also selects English. These are scaffold pages only. No .env file is required.

## Verification

Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`. Playwright runs the default Next.js dev server on port 3197. Stop other dev servers for this project first. Use installed Edge and run `npx playwright install chromium --only-shell` for mobile Chromium.

## Decisions for later steps

- Hosting will use Vercel and Supabase Mumbai (ap-south-1). No services provisioned.
- Maya must accept Hinglish input independently of the interface language. The development model, team and deadline remain open.
- Either rules or the classifier can independently trigger immediate crisis support. Other disagreements or low confidence take the sensitive path.
- Reminders appear on Today in Phase 1. Phase 2 may add push, with iOS web push limited to installed Home Screen web apps.
- The future speech proxy must reconnect before Edge Function wall-clock expiry and recover from unexpected disconnects.
- Empty module folders reserve names only. No product features implemented.
