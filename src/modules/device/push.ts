import { sendNotification } from "web-push";
import { z } from "zod";
import { copy } from "./copy";
import { locales } from "../../i18n/locales";
export const subscription = z.object({
  endpoint: z
    .url()
    .max(2048)
    .refine((value) => {
      const u = new URL(value);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        !u.port &&
        !u.hash &&
        /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
          u.hostname,
        )
      );
    }),
  p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
  auth_key: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  locale: z.enum(locales),
});
export function enabled() {
  return !!(
    process.env.VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.VAPID_SUBJECT &&
    process.env.PUSH_DISPATCH_SECRET &&
    process.env.PUSH_DATABASE_URL
  );
}
export async function send(input: unknown, category: string) {
  const row = subscription.parse(input);
  const t = copy[row.locale];
  await sendNotification(
    {
      endpoint: row.endpoint,
      keys: { auth: row.auth_key, p256dh: row.p256dh },
    },
    JSON.stringify({
      body:
        category === "tasks"
          ? t.activity
          : category === "test"
            ? t.test
            : t.message,
      lang: row.locale,
    }),
    {
      TTL: 900,
      timeout: 6000,
      vapidDetails: {
        subject: process.env.VAPID_SUBJECT!,
        publicKey: process.env.VAPID_PUBLIC_KEY!,
        privateKey: process.env.VAPID_PRIVATE_KEY!,
      },
    },
  );
}
