import { expect, it } from "vitest";
import { isLocale, messages } from "../../src/i18n/locales";
it("supports three UI languages and keeps mixed speech separate", () => {
  expect(Object.keys(messages)).toEqual(["en", "hi", "mr"]);
  expect(isLocale("mr")).toBe(true);
  expect(isLocale("hinglish")).toBe(false);
});
