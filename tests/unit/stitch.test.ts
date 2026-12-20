import { test, expect, vi, afterEach } from "vitest";
import {
  tones,
  initial,
  helperTone,
  doneFeedback,
} from "../../src/components/StitchStatus";
import { relativeTime, recentDone } from "../../src/modules/village/shared";
afterEach(() => vi.unstubAllGlobals());
test("helper colours are stable with AA text contrast on white", () => {
  expect(tones).not.toContain("#24305e");
  expect(new Set(tones).size).toBe(6);
  for (const tone of tones) {
    const [r, g, b] = tone
      .slice(1)
      .match(/../g)!
      .map((n) => parseInt(n, 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    expect(
      1.05 / (0.05 + 0.2126 * r + 0.7152 * g + 0.0722 * b),
    ).toBeGreaterThanOrEqual(4.5);
  }
  expect(helperTone("sasha")).toBe(helperTone("sasha"));
  expect(initial("साशा")).toBe("सा");
});
test("relative times in three languages", () => {
  const at = (mins: number) => new Date(mins * 60000).toISOString();
  expect(relativeTime(at(120), "en", 0)).toBe("in 2 h");
  expect(relativeTime(at(-20), "en", 0)).toBe("overdue by 20 min");
  expect(relativeTime(at(-5), "en", 0, true)).toBe("accepted 5 min ago");
  expect(relativeTime(at(120), "hi", 0)).toContain("घंटे में");
  expect(relativeTime(at(-20), "mr", 0)).toContain("मि उशीर");
});
test("completion feedback is Android-only and respects reduced motion", () => {
  const vibrate = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("navigator", { userAgent: "Desktop", vibrate });
  doneFeedback();
  vi.stubGlobal("navigator", { userAgent: "Android", vibrate });
  doneFeedback();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  doneFeedback();
  expect(vibrate).toHaveBeenCalledExactlyOnceWith(15);
});
test("helper history ends at exactly 24 h, keeps storage unchanged and sorts by completion", () => {
  const now = Date.UTC(2026, 11, 20);
  const items = [86400000, 86399999, 50, 1000].map((age) => ({
    id: String(age),
    completed_at: new Date(now - age).toISOString(),
    public_title: "Test",
    due_at: "",
    status: "done" as const,
  }));
  expect(recentDone(items, now).map((task) => task.id)).toEqual([
    "50",
    "1000",
    "86399999",
  ]);
  expect(items.map((task) => task.id)).toEqual([
    "86400000",
    "86399999",
    "50",
    "1000",
  ]);
});
