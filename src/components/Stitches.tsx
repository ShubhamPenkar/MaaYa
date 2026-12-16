"use client";
import { lazy, Suspense, useRef } from "react";
import { useMovement } from "./movement";
const Reveal = lazy(() => import("./Reveal"));
export default function Stitches() {
  const enabled = useMovement(),
    wrapper = useRef<HTMLDivElement>(null);
  return (
    <div aria-hidden ref={wrapper} className="trace">
      <svg viewBox="0 0 80 800" preserveAspectRatio="none">
        <path
          d="M40 0 C40 68 14 64 14 100 C14 135 66 214 66 300 S14 434 14 500 S66 630 66 700 Q66 760 40 800"
          fill="none"
          vectorEffect="non-scaling-stroke"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="5 7"
          strokeLinecap="round"
        />
      </svg>
      {enabled && (
        <Suspense fallback={null}>
          <Reveal target={wrapper} />
        </Suspense>
      )}
    </div>
  );
}
