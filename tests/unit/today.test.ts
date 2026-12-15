import { it, expect } from "vitest";
import { greeting, cards } from "../../src/modules/personalisation/today";
it("changes the greeting at noon and 5pm", () => {
  expect([11, 12, 16, 17].map(greeting)).toEqual([
    "morning",
    "afternoon",
    "afternoon",
    "evening",
  ]);
});
it("mixes stages once and keeps three sample cards", () => {
  expect(cards(["planning", "parent", "parent"])).toEqual([
    "planningCard",
    "parentCard",
    "water",
  ]);
  expect(cards(["pregnant"])[0]).toBe("pregnantCard");
  expect(cards()).toHaveLength(3);
});
