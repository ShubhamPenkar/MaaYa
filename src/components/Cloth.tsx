"use client";
import { useEffect, useRef, useState } from "react";
import { useMovement, listen, eligible } from "./movement";
import type { Locale } from "@/i18n/locales";
type View = {
  dispose(): void;
  pause(stop: boolean): void;
  breeze(x: number, y: number): void;
};
type Sensor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<string>;
};
export default function Cloth({ lang }: { lang: Locale }) {
  const enabled = useMovement(),
    host = useRef<HTMLDivElement>(null);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!enabled || !host.current) return;
    const node = host.current;
    let waiting = false,
      dead = false,
      inView = false,
      scene: View | undefined,
      unlisten: (() => void) | undefined;
    const canvas = document.createElement("canvas");
    const stop = () => {
      dead = true;
      scene?.dispose();
      canvas.remove();
      unlisten?.();
      setAsk(false);
    };
    canvas.addEventListener("slowcloth", stop, { once: true });
    canvas.addEventListener("webglcontextlost", stop, { once: true });
    const update = async () => {
      const pause = !inView || document.hidden;
      if (dead) return;
      if (scene) {
        scene.pause(pause);
        return;
      }
      if (pause || waiting) return;
      waiting = true;
      try {
        const url = "/loom.mjs";
        const { mount } = await import(
          /* webpackIgnore: true */ /* turbopackIgnore: true */ url
        );
        if (dead || !eligible()) return;
        node.append(canvas);
        const view: View = await mount(canvas);
        if (dead) {
          view.dispose();
          return;
        }
        scene = view;
        scene.pause(!inView || document.hidden);
        unlisten = listen(node.parentElement!, view.breeze);
        setAsk(
          !!(window.DeviceOrientationEvent as Sensor | undefined)
            ?.requestPermission,
        );
      } catch {
        stop();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      void update();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      stop();
    };
  }, [enabled]);
  return (
    <>
      <div className="cloth" aria-hidden ref={host}>
        <picture>
          <source media="(max-width:650px)" srcSet="/cloth-small.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cloth-wide.webp"
            fetchPriority="high"
            width={1280}
            height={560}
            alt=""
          />
        </picture>
      </div>
      {enabled && ask && (
        <button
          className="tilt"
          onClick={async () => {
            try {
              await (DeviceOrientationEvent as Sensor).requestPermission?.();
            } catch {
              /* pointer control remains available */
            }
            setAsk(false);
          }}
        >
          {{ en: "Enable tilt", hi: "झुकाव चालू करें", mr: "कल सक्षम करा" }[lang]}
        </button>
      )}
    </>
  );
}
