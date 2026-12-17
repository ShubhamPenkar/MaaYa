export type Network = EventTarget & { saveData?: boolean };
export type Hardware = Navigator & {
  deviceMemory?: number;
  connection?: Network;
};
let webgl: boolean | undefined;
export function eligible() {
  const n = navigator as Hardware;
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    n.connection?.saveData ||
    (n.deviceMemory ?? 8) <= 4 ||
    n.hardwareConcurrency <= 4
  )
    return false;
  if (webgl === undefined) {
    try {
      const gl = document
        .createElement("canvas")
        .getContext("webgl", { powerPreference: "low-power" });
      webgl = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
