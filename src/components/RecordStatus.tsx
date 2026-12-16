import { messages, type Locale } from "@/i18n/locales";
export default function RecordStatus({
  lang,
  busy,
  error,
  retry,
  loaded,
}: {
  lang: Locale;
  busy: boolean;
  error: string;
  retry: () => void;
  loaded: boolean;
}) {
  const t = messages[lang];
  return (
    <>
      {busy && (
        <div role="status" className={loaded ? "sr-only" : "skeleton"}>
          <span className="sr-only">{t.working}</span>
        </div>
      )}
      {error === "failed" && (
        <p
          ref={(node) => {
            if (node) node.focus();
          }}
          role="alert"
          tabIndex={-1}
        >
          {loaded ? t.failed : t.listError}{" "}
          {!loaded && (
            <button type="button" disabled={busy} onClick={retry}>
              {t.retry}
            </button>
          )}
        </p>
      )}
    </>
  );
}
