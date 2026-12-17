"use client";
import { animate } from "motion/react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMovement, spring } from "./movement";
let landed: (() => void) | undefined;
export default function Touch({ index }: { index: number }) {
  const enabled = useMovement(),
    router = useRouter();
  useEffect(() => {
    landed?.();
    landed = undefined;
  }, [index]);
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.dataset.move = "yes";
    let down: HTMLElement | undefined;
    function release() {
      if (!down) return;
      animate(
        down,
        {
          transform: "perspective(800px) rotateX(0deg) rotateY(0deg) scale(1)",
        },
        spring,
      );
      down = undefined;
    }
    function press(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      const el = (e.target as Element).closest<HTMLElement>(
        ".threadCard,.childCard,.journalRow,.choices label,.suggestions button,.add",
      );
      if (!el) return;
      release();
      down = el;
      const r = el.getBoundingClientRect();
      const clamp = (n: number) => Math.max(-4, Math.min(4, 8 * n - 4));
      const rx = -clamp((e.clientY - r.top) / r.height),
        ry = clamp((e.clientX - r.left) / r.width);
      animate(
        el,
        {
          transform:
            "perspective(800px) rotateX(" +
            rx +
            "deg) rotateY(" +
            ry +
            "deg) scale(.98)",
        },
        { ...spring, duration: 0.16 },
      );
    }
    function change(e: MouseEvent) {
      if (
        e.button ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey ||
        e.defaultPrevented
      )
        return;
      const a = (e.target as Element).closest<HTMLAnchorElement>("nav a");
      if (!a) return;
      const next = Array.from(document.querySelectorAll("nav a")).indexOf(a);
      if (next === index || next < 0 || landed) return;
      root.dataset.direction = next > index ? "next" : "prev";
      if (!document.startViewTransition) return;
      e.preventDefault();
      const vt = document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
              landed = undefined;
              resolve();
            }, 450);
            landed = () => {
              clearTimeout(timer);
              resolve();
            };
            router.push(a.pathname);
          }),
      );
      vt.finished.finally(() => delete root.dataset.direction).catch(() => {});
    }
    document.addEventListener("click", change, true);
    document.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      release();
      delete root.dataset.move;
      document.removeEventListener("click", change, true);
      document.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
    };
  }, [enabled, index, router]);
  return null;
}
