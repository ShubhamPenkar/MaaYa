import { expect, test } from "vitest";
import {
  describe as describeCare,
  type Care,
} from "../../src/modules/village/shared";
const event: Care = {
  id: "sleep",
  kind: "sleep",
  side: null,
  mine: true,
  started_at: "2026-12-18T10:31:00Z",
  ended_at: null,
};
test("sleep in IST, open and ended", () => {
  expect(describeCare(event, "en")).toBe("Sleeping since 4:01 pm");
  expect(
    describeCare({ ...event, ended_at: "2026-12-18T11:50:00Z" }, "en"),
  ).toBe("Sleep · 4:01–5:20 pm (1 h 19 m)");
});
test("sleep spanning midnight keeps both periods", () => {
  expect(
    describeCare(
      {
        ...event,
        started_at: "2026-12-18T18:25:00Z",
        ended_at: "2026-12-18T18:40:00Z",
      },
      "en",
    ),
  ).toBe("Sleep · 11:55 pm–12:10 am (15 m)");
});
