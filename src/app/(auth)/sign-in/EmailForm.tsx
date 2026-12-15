"use client";
import { useActionState } from "react";
import { messages, type Locale } from "@/i18n/locales";
import { submit } from "./actions";
export default function EmailForm({
  lang,
  ready,
}: {
  lang: Locale;
  ready: boolean;
}) {
  const [state, action, busy] = useActionState(submit, {
    email: "",
    error: false,
  });
  const t = messages[lang];
  return (
    <main>
      <h1>{t.login}</h1>
      <p role="status">
        {!ready
          ? t.offline
          : state.error
            ? t.error
            : state.email
              ? t.sent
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
    </main>
  );
}
