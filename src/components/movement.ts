"use client";
import { useState, useEffect } from "react";
type Network = EventTarget & { saveData?: boolean };
type Hardware = Navigator & { deviceMemory?: number; connection?: Network };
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
export function useMovement() {
  const [enabled, set] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)"),
      connection = (navigator as Hardware).connection;
    const check = () => set(eligible());
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(check);
    });
    media.addEventListener("change", check);
    connection?.addEventListener("change", check);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", check);
      connection?.removeEventListener("change", check);
    };
  }, []);
  return enabled;
}
export const spring = { type: "spring", duration: 0.3, bounce: 0.13 } as const;
export function listen(
  node: HTMLElement,
  move: (x: number, y: number) => void,
) {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const pointer = (e: PointerEvent) => {
    const b = node.getBoundingClientRect();
    move(
      clamp(((e.clientX - b.left) * 2) / b.width - 1),
      clamp(((e.clientY - b.top) * 2) / b.height - 1),
    );
  };
  const reset = () => move(0, 0);
  let base: number | undefined;
  const tilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    base ??= e.beta;
    move(clamp(e.gamma / 25), clamp((e.beta - base) / 25));
  };
  node.addEventListener("pointermove", pointer);
  node.addEventListener("pointerleave", reset);
  window.addEventListener("deviceorientation", tilt);
  return () => {
    node.removeEventListener("pointermove", pointer);
    node.removeEventListener("pointerleave", reset);
    window.removeEventListener("deviceorientation", tilt);
  };
}
