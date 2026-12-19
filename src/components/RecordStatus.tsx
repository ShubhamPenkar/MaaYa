import { messages, type Locale } from "@/i18n/locales";
import Skeleton, { type SkeletonKind } from "./Skeleton";
export default function RecordStatus({
  lang,
  busy,
  error,
  retry,
  loaded,
  kind = "wellbeing",
}: {
  lang: Locale;
  busy: boolean;
  error: string;
  retry: () => void;
  loaded: boolean;
  kind?: SkeletonKind;
}) {
  const t = messages[lang];
  return (
    <>
      {busy &&
        (loaded ? (
          <span className="sr-only" role="status">
            {t.working}
          </span>
        ) : (
          <Skeleton lang={lang} kind={kind} />
        ))}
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
