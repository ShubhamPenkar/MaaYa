"use client";
import { useActionState } from "react";
import { messages, type Locale } from "@/i18n/locales";
import { submit } from "./actions";
export default function EmailForm({
  lang,
  ready,
  signup = false,
}: {
  lang: Locale;
  ready: boolean;
  signup?: boolean;
}) {
  const [state, action, busy] = useActionState(submit.bind(null, signup), {
    email: "",
    error: false,
  });
  const t = messages[lang];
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
        <button disabled={!ready || busy}>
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
