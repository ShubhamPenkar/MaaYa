import { afterEach, expect, test, vi } from "vitest";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});
test.each([
  [4, 4, true],
  [3, 4, false],
  [4, 3, false],
  [8, 8, true],
  [undefined, 4, true],
] as const)(
  "memory %s, cores %s -> eligible %s",
  async (deviceMemory, hardwareConcurrency, expected) => {
    vi.stubGlobal("navigator", { deviceMemory, hardwareConcurrency });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: () => ({ getExtension: () => null }),
      }),
    });
    const { eligible } = await import("../../src/components/budget");
    expect(eligible()).toBe(expected);
  },
);
