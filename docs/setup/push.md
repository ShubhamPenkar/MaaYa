# Optional Web Push setup

Push is off by default. These are manual operator steps for after review. No live project, keys or jobs were configured during development.

## 1. Database

Apply the reviewed migrations in order. Confirm the new subscription and receipt tables, policies and function exist. In the Supabase dashboard enable **pg_cron** and **pg_net** under Database → Extensions. Use the existing Vault integration. The schedule follows [Supabase's pg_cron and pg_net example](https://supabase.com/docs/guides/functions/schedule-functions).

Schedule the job as a trusted operator with permission to call `public.claim_push()`. Keep its existing grants. The job claims up to 50 rows in the database and queues an HTTPS request only when rows exist. A manual claim consumes pending deliveries.

## 2. Keys and production configuration

From a trusted workstation with dependencies installed run these commands once. Store output in a password manager and keep the same VAPID pair across deployments.

```sh
npx web-push generate-vapid-keys --json
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

In Vercel → MaaYa → Settings → Environment Variables, choose Production only. Use these four server variables. Do not add NEXT_PUBLIC prefixes.

| Name                 | Value                                |
| -------------------- | ------------------------------------ |
| VAPID_PUBLIC_KEY     | Generated publicKey                  |
| VAPID_PRIVATE_KEY    | Generated privateKey                 |
| VAPID_SUBJECT        | A monitored mailto contact URI       |
| PUSH_DISPATCH_SECRET | Random value from the second command |

Vercel needs no database connection for dispatch. Redeploy after review with these four variables. Treat the dispatch secret as a sending credential. Keep it out of logs, client code and job definitions.

## 3. Scheduler

In Supabase Vault create two named secrets using the UI. Set `maaya_push_url` to `https://maaya-rosy.vercel.app/api/push/dispatch` and `maaya_push_secret` to exactly the dispatch secret above. Check that only trusted operators can read decrypted secrets, job definitions and HTTP request queues. Run this schedule once as an operator.

```sql
select cron.schedule(
  'maaya-push-every-minute', '* * * * *',
  $job$
    with batch as materialized (
      select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) as payload
      from public.claim_push() c
    )
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='maaya_push_url'),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-maaya-dispatch', (select decrypted_secret from vault.decrypted_secrets where name='maaya_push_secret')
      ),
      body := batch.payload,
      timeout_milliseconds := 55000
    ) from batch where jsonb_array_length(batch.payload) > 0;
  $job$
);
```

Inspect `cron.job_run_details` and [pg_net response status](https://supabase.com/docs/guides/database/extensions/pg_net) without logging request headers. An HTTP 404 indicates the feature is off, 403 a header mismatch, 400 a malformed batch, 502 a send failure. Stop scheduling with `select cron.unschedule('maaya-push-every-minute');` before removing configuration or rotating secrets.

## 4. Acceptance check

Use a synthetic account. In the profile menu open Settings → Notifications. On [iPhone or iPad](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) first add the app to the Home Screen and open it there. Enable categories and choose Turn on and test. Allow notifications. Confirm generic notification text and no names or care details. Schedule a future test reminder, toggle categories, and verify no repeats on the next minute. Turn off on this device and verify the subscription and associated receipts disappear.

The database reserves up to 50 eligible events per run, no older than 24 hours and no earlier than subscription creation. Reminder identity includes the due instant and template key. Task acceptance and completion are distinct. A unique receipt with sent_at is reserved before sending, so overlapping calls cannot resend. This favours at-most-once attempts. A crash, network failure or expired endpoint can lose a push. A receipt does not prove delivery. Stale subscriptions may require manual cleanup. Category changes apply when an event is claimed. In-app reminders remain authoritative.
