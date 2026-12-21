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
