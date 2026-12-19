"use client";
import { useState, useEffect, useRef } from "react";
import { messages, type Locale } from "@/i18n/locales";

type Widget = {
  render: (
    node: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "error-callback": () => boolean;
      "expired-callback": () => void;
      "timeout-callback": () => void;
      retry: "never";
      size: "flexible";
    },
  ) => string;
  remove: (id: string) => void;
};
const api = () => (window as Window & { turnstile?: Widget }).turnstile;
const failure = {
  en: "The security check didn’t finish. Please try again.",
  hi: "सुरक्षा जाँच पूरी नहीं हुई। दोबारा कोशिश करें।",
  mr: "सुरक्षा तपासणी पूर्ण झाली नाही. पुन्हा प्रयत्न करा.",
};
export default function Turnstile({
  site,
  lang,
  onToken,
}: {
  site: string;
  lang: Locale;
  onToken: (token: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const notify = useRef(onToken);
  useEffect(() => {
    notify.current = onToken;
  }, [onToken]);
  const [attempt, retry] = useState(0);
  const [failedAt, fail] = useState(-1);
  const failed = failedAt === attempt;
  useEffect(() => {
    const node = box.current;
    if (!node || failed) return;
    let disposed = false,
      id: string | undefined,
      script: HTMLScriptElement | undefined;
    function reject() {
      if (disposed) return true;
      disposed = true;
      clearTimeout(timer);
      notify.current("");
      fail(attempt);
      return true;
    }
    const timer = window.setTimeout(reject, 10000);
    function render() {
      if (disposed || !node) return;
      const widget = api();
      if (!widget) {
        reject();
        return;
      }
      try {
        id = widget.render(node, {
          sitekey: site,
          size: "flexible",
          retry: "never",
          callback(token) {
            if (disposed) return;
            if (!token) {
              reject();
              return;
            }
            notify.current(token);
          },
          "error-callback": reject,
          "expired-callback": reject,
          "timeout-callback": reject,
        });
        // Bound startup only. Turnstile controls the interactive challenge lifetime.
        if (id) clearTimeout(timer);
      } catch {
        reject();
      }
    }
    if (api()) render();
    else {
      script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.onload = render;
      script.onerror = reject;
      document.head.appendChild(script);
    }
    return () => {
      disposed = true;
      clearTimeout(timer);
      if (id) api()?.remove(id);
      script?.remove();
    };
  }, [attempt, site, failed]);
  return (
    <div aria-label={messages[lang].securityCheck} role="group">
      <div ref={box} hidden={failed} />
      {failed && (
        <>
          <p role="alert">{failure[lang]}</p>
          <button type="button" onClick={() => retry((n) => n + 1)}>
            {lang === "en" ? "Retry" : messages[lang].retry}
          </button>
        </>
      )}
    </div>
  );
}
