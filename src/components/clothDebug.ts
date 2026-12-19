export function clothDebug(reason?: string) {
  if (new URLSearchParams(location.search).get("cloth") !== "debug") return;
  const hero = document.querySelector(".hero");
  if (!hero) return;
  let label = hero.querySelector<HTMLElement>("[data-cloth-debug]");
  if (!reason) {
    label?.remove();
    return;
  }
  if (!label) {
    label = document.createElement("span");
    label.dataset.clothDebug = "";
    label.style.cssText =
      "position:absolute;top:8px;right:12px;z-index:5;background:#24305e;color:white;padding:3px 8px;border-radius:6px;font:13px monospace;pointer-events:none";
    hero.append(label);
  }
  label.textContent = reason;
}
