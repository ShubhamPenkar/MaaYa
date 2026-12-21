import { it, expect } from "vitest";
import { cardSchema } from "../../src/modules/assist/gemini";
import { match } from "../../src/modules/assist/map";
it("maps only recognized labels and rejects unexpected AI fields", () => {
  const row = {
    raw_text: "IPV",
    vaccine_guess: "fIPV",
    dose_guess: "Dose 1",
    date_given: null,
    confidence: 0.9,
  };
  expect(match(row, ["ipv-1"])).toBe("ipv-1");
  expect(match({ ...row, dose_guess: "3" }, ["ipv-1"])).toBeNull();
  expect(cardSchema.safeParse([{ ...row, extra: true }]).success).toBe(false);
});
