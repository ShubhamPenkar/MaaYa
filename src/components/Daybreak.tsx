"use client";
import { useRef, useEffect, useState } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  AnimatePresence,
} from "motion/react";
import { messages, type Locale } from "@/i18n/locales";
import { greeting } from "@/modules/personalisation/today";
import { listen, useMovement, spring } from "./movement";
import { india } from "@/validation/reminders";
const palette = [
  ["#f9dda3", "#e3a72f", "#b69e85", "#766e89", "#24305e"],
  ["#f3f4f6", "#fff", "#b9cfcc", "#67948b", "#24305e"],
  ["#454d80", "#ffce72", "#716e96", "#333e70", "#171f40"],
  ["#1c2549", "#f3f4f6", "#444e80", "#26315b", "#111833"],
];
function period(h: number) {
  return h < 5 || h >= 21 ? 3 : h < 12 ? 0 : h < 17 ? 1 : 2;
}
export default function Daybreak({
  initial,
  date,
  next,
  first,
  lang,
}: {
  initial: number;
  date: string;
  next: React.ReactNode;
  first: string;
  lang: Locale;
}) {
  const [hour, setHour] = useState(initial);
  const ref = useRef<HTMLDivElement>(null),
    enabled = useMovement();
  const x = useMotionValue(0),
    y = useMotionValue(0);
  const sx = useSpring(x, spring),
    sy = useSpring(y, spring);
  const backX = useTransform(sx, (n) => -n * 0.42),
    backY = useTransform(sy, (n) => -n * 0.42);
  const midX = useTransform(sx, (n) => n * 0.4),
    midY = useTransform(sy, (n) => n * 0.4);
  useEffect(() => {
    function refresh() {
      setHour(Number(india().slice(11, 13)));
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (enabled && ref.current)
      return listen(ref.current, (a, b) => {
        x.set(a * 5.5);
        y.set(b * 5.5);
      });
    sx.jump(0);
    sy.jump(0);
    x.set(0);
    y.set(0);
  }, [enabled, x, y, sx, sy]);
  const index = period(hour),
    [sky, sun, far, hill, front] = palette[index];
  return (
    <div className="daybreak" ref={ref} data-period={index}>
      <AnimatePresence initial={false}>
        <motion.div
          aria-hidden
          key={index}
          style={{ background: sky }}
          initial={enabled ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={enabled ? spring : { duration: 0 }}
        >
          <svg viewBox="0 0 420 176" preserveAspectRatio="xMaxYMax meet">
            <motion.g style={{ x: backX, y: backY }}>
              <circle
                cx="295"
                cy={index === 0 ? 98 : index === 2 ? 80 : 46}
                r={index === 3 ? 17 : 31}
                fill={sun}
              />
              {index === 3 && (
                <>
                  <circle cx="302" cy="41" r="15" fill={sky} />
                  {[
                    [164, 38],
                    [229, 63],
                    [351, 18],
                    [377, 58],
                    [259, 25],
                    [396, 36],
                  ].map(([a, b]) => (
                    <path
                      key={a}
                      transform={"translate(" + a + " " + b + ")"}
                      d="M0 -4Q0 0 4 0Q0 0 0 4Q0 0 -4 0Q0 0 0 -4"
                      fill="#fff"
                    />
                  ))}
                </>
              )}
              <path
                d="M-10 160Q75 88 173 114T353 93Q395 69 435 74V190H-10"
                fill={far}
              />
            </motion.g>
            <path
              d="M-10 171Q110 125 192 139T353 123L432 95V190H-10"
              fill={hill}
            />
            <motion.g style={{ x: midX, y: midY }} fill={front}>
              <path d="M210 192Q268 133 326 144Q361 139 433 148V192Z" />
              <circle cx="329" cy="74" r="13" />
              <circle cx="341" cy="65" r="7" />
              <path d="M324 78Q321 87 315 93Q308 109 307 124L288 150H351Q341 126 341 111Q339 93 332 84Z" />
              <circle cx="307" cy="96" r="10" />
              <path d="M296 99Q289 126 321 122L326 97Q317 105 311 102Z" />
              <path
                d="M296 107Q299 121 322 114L331 106"
                stroke={sky}
                strokeWidth="2"
                fill="none"
              />
            </motion.g>
            <motion.g style={{ x: sx, y: sy }} fill={front}>
              <path d="M415 190Q366 129 388 55Q368 150 432 165ZM385 93Q357 74 368 52Q386 68 385 93M383 115Q384 83 413 75Q410 106 383 115M391 138Q354 129 360 95Q382 109 391 138M405 152Q401 123 425 111V190H394ZM-10 191V134Q139 139 266 190Z" />
            </motion.g>
          </svg>
        </motion.div>
      </AnimatePresence>
      <section style={{ color: index > 1 ? "white" : "var(--i)" }}>
        <small>{date}</small>
        <h2>
          {messages[lang][greeting(hour)]}
          {first ? ", " + first : ""}
        </h2>
        <p>{next}</p>
      </section>
    </div>
  );
}
