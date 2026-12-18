"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { messages, type Locale } from "@/i18n/locales";
import { submit } from "./actions";
export default function EmailForm({
  lang,
  ready,
  captcha,
  signup = false,
}: {
  lang: Locale;
  ready: boolean;
  captcha: boolean;
  signup?: boolean;
}) {
  const [state, action, busy] = useActionState(submit.bind(null, signup), {
    email: "",
    error: false,
  });
  const challenge = ready && captcha && !state.email;
  const t = messages[lang];
  const retry = state.retry ?? 0;
  const [response, setResponse] = useState({ retry: 0, token: "" });
  const proof = response.retry === retry ? response.token : "";
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!challenge) return;
    function receive(event: MessageEvent) {
      if (
        frame.current &&
        event.source === frame.current.contentWindow &&
        typeof event.data === "string"
      )
        setResponse({ retry, token: event.data });
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [challenge, retry]);
  return (
    <main>
      <h1>{signup ? t.signup : t.login}</h1>
      <p role="status">
        {!ready
          ? t.offline
          : state.error
            ? state.email
              ? t.invalidCode
              : t.error
            : state.email
              ? t.sent
              : signup
                ? t.joinHint
                : t.hint}
      </p>
      <form action={action}>
        <input type="hidden" name="lang" value={lang} />
        <label>
          {t.email}
          <input
            key={state.email}
            defaultValue={state.email}
            readOnly={!!state.email}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </label>
        {state.email && (
          <label>
            {t.code}
            <input
              name="token"
              autoComplete="one-time-code"
              inputMode="numeric"
              required
            />
          </label>
        )}
        {challenge && (
          <>
            <iframe
              key={retry}
              title={t.securityCheck}
              src="/care-check"
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              width="100%"
              height="90"
              ref={frame}
            />
            <input type="hidden" name="captchaToken" value={proof} />
          </>
        )}
        <button disabled={!ready || busy || (challenge && !proof)}>
          {state.email ? t.verify : t.send}
        </button>
      </form>
      {state.email ? (
        <a
          className="underline"
          href={(signup ? "/sign-up" : "/sign-in") + "?lang=" + lang}
        >
          {t.reset}
        </a>
      ) : null}
      <p className="mt-6">
        {signup ? t.existing : t.newHere}{" "}
        <a
          className="font-semibold underline"
          href={(signup ? "/sign-in" : "/sign-up") + "?lang=" + lang}
        >
          {signup ? t.login : t.signup}
        </a>
      </p>
    </main>
  );
}
