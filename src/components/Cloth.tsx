"use client";
import { useEffect, useRef, useState } from "react";
import { useMovement, listen, eligible } from "./movement";
import { staticReason } from "./budget";
import { clothDebug } from "./clothDebug";
import type { Locale } from "@/i18n/locales";
type View = {
  dispose(): void;
  pause(stop: boolean): void;
  breeze(x: number, y: number): void;
};
type Sensor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<string>;
};
export default function Cloth({
  lang,
  small = "/cloth-small.webp",
}: {
  lang: Locale;
  small?: string;
}) {
  const enabled = useMovement(),
    host = useRef<HTMLDivElement>(null);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!enabled || !host.current) {
      if (location.search.includes("cloth=debug")) clothDebug(staticReason());
      return;
    }
    const node = host.current;
    let waiting = false,
      dead = false,
      inView = false,
      scene: View | undefined,
      unlisten: (() => void) | undefined;
    const canvas = document.createElement("canvas");
    const stop = () => {
      if (dead) return;
      dead = true;
      scene?.dispose();
      canvas.remove();
      unlisten?.();
      setAsk(false);
    };
    const fallback = (reason: string) => {
      if (dead) return;
      clothDebug(reason);
      stop();
    };
    canvas.addEventListener("clothlive", () => clothDebug("live"), {
      once: true,
    });
    canvas.addEventListener(
      "slowcloth",
      () => fallback(`fps=${node.dataset.fps}`),
      { once: true },
    );
    canvas.addEventListener("webglcontextlost", () => fallback("no-webgl"), {
      once: true,
    });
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
        fallback("no-webgl");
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
      clothDebug();
    };
  }, [enabled]);
  return (
    <>
      <div className="cloth" aria-hidden ref={host}>
        <picture>
          <source media="(max-width:650px)" srcSet={small} />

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
