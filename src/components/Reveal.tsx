"use client";
import { useScroll } from "motion/react";
import { useEffect, type RefObject } from "react";
export default function Reveal({
  target,
}: {
  target: RefObject<HTMLDivElement | null>;
}) {
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start end", "end 75%"],
  });
  useEffect(() => {
    const node = target.current;
    if (!node) return;
    function paint(progress: number) {
      node!.style.clipPath =
        "inset(0 0 " + (100 - Math.min(100, 12 + progress * 91)) + "% 0)";
    }
    paint(scrollYProgress.get());
    const off = scrollYProgress.on("change", paint);
    return () => {
      off();
      node.style.clipPath = "";
    };
  }, [target, scrollYProgress]);
  return null;
}
