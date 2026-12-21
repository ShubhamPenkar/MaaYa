# Optional Web Push setup

Push is off by default. These are manual operator steps for after review. No live project, keys or jobs were configured during development.

## 1. Database

Apply the reviewed migrations in order. Confirm the new subscription and receipt tables, policies and function exist. In the Supabase dashboard enable **pg_cron** and **pg_net** under Database → Extensions. Use the existing Vault integration. The schedule follows [Supabase's pg_cron and pg_net example](https://supabase.com/docs/guides/functions/schedule-functions).

Create a dedicated login once using an administrator session. Run the following SQL, then set the password with the interactive psql command `\password maaya_push_dispatch` or an equivalent secure password manager flow. Use a new random password. Do not put the actual password in SQL history.

```sql
create role maaya_push_dispatch login noinherit nosuperuser nocreatedb nocreaterole nobypassrls;
grant connect on database postgres to maaya_push_dispatch;
grant usage on schema public to maaya_push_dispatch;
grant execute on function public.claim_push() to maaya_push_dispatch;
```

Give this role no other memberships or table grants. Review default PUBLIC grants in your project. The claim function is a narrowly scoped security definer operation. Do not call it as a health check because it reserves pending deliveries.

## 2. Keys and production configuration

From a trusted workstation with dependencies installed run these commands once. Store output in a password manager and keep the same VAPID pair across deployments.

```sh
npx web-push generate-vapid-keys --json
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

In Vercel → MaaYa → Settings → Environment Variables, choose Production only. Use these five server variables. Do not add NEXT_PUBLIC prefixes.

| Name                 | Value                                                                                                                                                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VAPID_PUBLIC_KEY     | Generated publicKey                                                                                                                                                                                                                                                         |
| VAPID_PRIVATE_KEY    | Generated privateKey                                                                                                                                                                                                                                                        |
| VAPID_SUBJECT        | A monitored mailto contact URI                                                                                                                                                                                                                                              |
| PUSH_DISPATCH_SECRET | Random value from the second command                                                                                                                                                                                                                                        |
| PUSH_DATABASE_URL    | Supabase Connect → transaction pooler URI, port 6543. Replace only the role portion of the username with maaya_push_dispatch, preserving the dot and project reference. URL-encode the dedicated password. Use the actual pooler hostname and TLS certificate verification. |

No Supabase administrator or service-role key is used. The route uses one TLS-verified connection, without prepared statements. If authentication or certificate verification fails, correct the pooler settings before enabling cron. Redeploy the reviewed app after adding the variables.

## 3. Scheduler

In Supabase Vault create two named secrets using the UI. Set `maaya_push_url` to `https://maaya-rosy.vercel.app/api/push/dispatch` and `maaya_push_secret` to exactly the dispatch secret above. Check that only trusted operators can read decrypted secrets, job definitions and HTTP request queues. Run this schedule once as an operator.

```sql
select cron.schedule(
  'maaya-push-every-minute', '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='maaya_push_url'),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-maaya-dispatch', (select decrypted_secret from vault.decrypted_secrets where name='maaya_push_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    );
  $job$
);
```

Inspect `cron.job_run_details` and [pg_net response status](https://supabase.com/docs/guides/database/extensions/pg_net) without logging request headers. An HTTP 404 indicates the feature is off, 403 a header mismatch, 503 a database error, 502 a send failure. Stop scheduling with `select cron.unschedule('maaya-push-every-minute');` before removing configuration or rotating secrets.

## 4. Acceptance check

Use a synthetic account. In the profile menu open Settings → Notifications. On [iPhone or iPad](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) first add the app to the Home Screen and open it there. Enable categories and choose Turn on and test. Allow notifications. Confirm generic notification text and no names or care details. Schedule a future test reminder, toggle categories, and verify no repeats on the next minute. Turn off on this device and verify the subscription and associated receipts disappear.

Dispatch reserves up to 50 eligible events per run, no older than 24 hours and no earlier than subscription creation. Reminder identity includes the due instant and template key. Task acceptance and completion are distinct. A unique receipt with sent_at is reserved before sending, so overlapping calls cannot resend. This favours at-most-once attempts. A crash, network failure or expired endpoint can lose a push. A receipt does not prove delivery. Stale subscriptions may require manual cleanup. Category changes apply when an event is claimed. In-app reminders remain authoritative.
