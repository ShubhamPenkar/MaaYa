"use client";
import { Check, Hourglass, Unlink } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { spring } from "./movement";
import "./stitch-status.css";

export type StitchState =
  "assigned" | "accepted" | "done" | "waiting" | "ended";
export const tones = [
  "#35607b",
  "#306446",
  "#75520c",
  "#644684",
  "#126369",
  "#40588d",
] as const;

export function helperTone(id: string) {
  let hash = 0;
  for (const char of id)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length];
}
export function initial(name: string) {
  const trimmed = name.trim();
  const first =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter().segment(trimmed)[Symbol.iterator]().next().value
          ?.segment
      : Array.from(trimmed)[0];
  return first?.toUpperCase() ?? "";
}
export function Initial({ name, tone }: { name: string; tone: string }) {
  return (
    <span
      aria-hidden
      className="helperInitial"
      style={{ backgroundColor: tone }}
    >
      {initial(name)}
    </span>
  );
}

type Props = {
  state: StitchState;
  label: string;
  tone?: string;
  name?: string;
};
export default function StitchStatus({
  state,
  label,
  tone = tones[0],
  name,
}: Props) {
  const reduced = useReducedMotion();
  const fray = state === "waiting" || state === "ended";
  const length =
    state === "done"
      ? 1
      : state === "accepted"
        ? 0.5
        : state === "waiting"
          ? 0.62
          : state === "ended"
            ? 0.3
            : 0;
  return (
    <span
      className="stitchStatus"
      data-stitch={state}
      role="img"
      aria-label={label}
      style={{
        color:
          state === "done"
            ? "#28573d"
            : state === "waiting"
              ? "#75520c"
              : state === "ended"
                ? "#47536a"
                : tone,
      }}
    >
      <span aria-hidden className="stitchRail">
        <svg width="4" height="100%">
          <path
            d="M2 1V3000"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeDasharray="5 7"
            strokeLinecap="round"
            opacity="1"
          />
        </svg>
        <motion.span
          className="sewn"
          style={{ "--stitched-length": length } as React.CSSProperties}
          initial={false}
          animate={{ scaleY: length }}
          transition={reduced ? { duration: 0 } : spring}
        />
        {state === "accepted" && (
          <span className="needle">
            <svg width="10" height="27" viewBox="0 0 10 27">
              <path
                fill="currentColor"
                fillRule="evenodd"
                d="M1 5a4 4 0 0 1 8 0L5 27ZM4 4v5h2V4Z"
              />
            </svg>
            {name && <Initial name={name} tone={tone} />}
          </span>
        )}
        {state === "done" && (
          <svg
            className="threadKnot"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            stroke="currentColor"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M12 1v10c-12 13-12-10 0 0s12-12 0 0q-5 6 4 10" />
          </svg>
        )}
        {fray && (
          <svg
            className="fray"
            width="20"
            height="23"
            viewBox="0 0 20 23"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M10 1Q11 8 3 13M10 1Q7 11 11 21M10 1Q10 9 17 15" />
          </svg>
        )}
      </span>
      {name && state !== "accepted" && <Initial name={name} tone={tone} />}
      {state === "done" && (
        <Check className="taskGlyph" aria-hidden size={18} strokeWidth={3} />
      )}
      {state === "waiting" && (
        <Hourglass className="taskGlyph" aria-hidden size={17} />
      )}
      {state === "ended" && (
        <Unlink className="taskGlyph" aria-hidden size={17} />
      )}
      <span>{label}</span>
    </span>
  );
}

export function doneFeedback() {
  if (
    /Android/i.test(navigator.userAgent) &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    try {
      navigator.vibrate?.(15);
    } catch {
      /* Haptics are optional. */
    }
  }
}
