export type Network = EventTarget & { saveData?: boolean };
export type Hardware = Navigator & {
  deviceMemory?: number;
  connection?: Network;
};
let webgl: boolean | undefined;
export function staticReason() {
  const n = navigator as Hardware;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches)
    return "reduced-motion";
  if (n.connection?.saveData) return "save-data";
  if (n.deviceMemory !== undefined && n.deviceMemory < 4)
    return `memory=${n.deviceMemory}`;
  if (n.hardwareConcurrency < 4) return `cores=${n.hardwareConcurrency}`;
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
  return webgl ? undefined : "no-webgl";
}

export function eligible() {
  return staticReason() === undefined;
}
