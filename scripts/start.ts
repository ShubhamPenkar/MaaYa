import { eligible } from "../src/components/budget";
// No app hydration on public documents. Only activate the two decorative islands.
if ("serviceWorker" in navigator)
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
const launch = () => {
  if (started || !eligible()) return;
  started = true;
  void import("./islands").then(({ enhance }) => enhance()).catch(() => {});
};
let started = false;
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    for (const type of ["pointermove", "pointerdown", "scroll", "keydown"])
      window.addEventListener(type, launch, { once: true, passive: true });
    window.setTimeout(launch, 1800);
  }),
);
