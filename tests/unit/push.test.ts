import { POST } from "../../src/app/api/push/dispatch/route";
import { it, expect, vi } from "vitest";
import { subscription, send } from "../../src/modules/device/push";
import { sendNotification } from "web-push";
vi.mock("web-push", () => ({ sendNotification: vi.fn() }));
const row = {
  endpoint: "https://fcm.googleapis.com/fcm/send/synthetic",
  auth_key: "a".repeat(22),
  p256dh: "b".repeat(87),
  locale: "en",
  title: "Private name",
  body: "Private information",
};
it("limits delivery to known HTTPS push origins", () => {
  expect(subscription.safeParse(row).success).toBe(true);
  for (const endpoint of [
    "http://127.0.0.1",
    "https://example.test",
    "https://fcm.googleapis.com.example.test/a",
    "https://fcm.googleapis.com:8080/",
  ])
    expect(subscription.safeParse({ ...row, endpoint }).success).toBe(false);
});
it("sends only generic, localised copy to the lock screen", async () => {
  for (const locale of ["en", "hi", "mr"]) {
    for (const kind of ["vaccines", "reminders", "tasks", "test"]) {
      await send({ ...row, locale }, kind);
      const json = vi.mocked(sendNotification).mock.calls.at(-1)?.[1];
      const payload = JSON.parse(String(json));
      expect(Object.keys(payload).sort()).toEqual(["body", "lang"]);
      expect(payload.lang).toBe(locale);
      expect(payload.body).not.toContain("Private");
      if (locale === "en" && kind === "vaccines")
        expect(payload.body).toBe("You have a reminder in MaaYa");
    }
  }
});

it("dispatch requires the secret and validates the complete claimed batch before sending", async () => {
  vi.mocked(sendNotification).mockClear();
  try {
    for (const k of [
      "VAPID_PUBLIC_KEY",
      "VAPID_PRIVATE_KEY",
      "VAPID_SUBJECT",
      "PUSH_DISPATCH_SECRET",
    ])
      vi.stubEnv(k, "synthetic");
    const post = (body: unknown, secret = "synthetic") =>
      POST(
        new Request("https://example.test/api/push/dispatch", {
          method: "POST",
          headers: { "x-maaya-dispatch": secret },
          body: JSON.stringify(body),
        }),
      );
    const event = {
      endpoint: row.endpoint,
      p256dh: row.p256dh,
      auth_key: row.auth_key,
      locale: row.locale,
      category: "tasks",
    };
    expect((await post([event], "incorrect")).status).toBe(403);
    for (const input of [
      event,
      Array(51).fill(event),
      [event, { ...event, category: "test" }],
      [{ ...event, locale: "de" }],
      [{ ...event, endpoint: "https://example.test" }],
    ])
      expect((await post(input)).status).toBe(400);
    expect(sendNotification).not.toHaveBeenCalled();
    expect(await (await post(Array(50).fill(event))).json()).toEqual({
      claimed: 50,
      failed: 0,
    });
    expect(sendNotification).toHaveBeenCalledTimes(50);
    vi.mocked(sendNotification).mockRejectedValueOnce(new Error());
    expect((await post([event])).status).toBe(502);
  } finally {
    vi.unstubAllEnvs();
  }
});
