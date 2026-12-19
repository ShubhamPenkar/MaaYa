import { messages, type Locale } from "@/i18n/locales";
export type SkeletonKind =
  "helpers" | "log" | "today" | "child" | "guest" | "inline" | "wellbeing";
export default function Skeleton({
  lang,
  kind,
}: {
  lang: Locale;
  kind: SkeletonKind;
}) {
  const label = messages[lang].working;
  if (kind === "inline")
    return (
      <span
        className="inline-block h-3 w-24 rounded-full bg-current opacity-30"
        role="status"
        aria-label={label}
        data-skeleton={kind}
      />
    );
  return (
    <div
      role="status"
      aria-label={label}
      className="grid gap-4 w-full"
      data-skeleton={kind}
    >
      {kind === "helpers" && (
        <div className="rounded-control h-12 bg-indigo-soft" />
      )}
      {Array.from(
        { length: kind === "child" ? 1 : kind === "today" ? 3 : 2 },
        (_, n) => (
          <div
            key={n}
            aria-hidden
            className={
              "flex items-start gap-4 " + (kind === "log" ? "" : "entry")
            }
          >
            <div
              className={
                "shrink-0 rounded-full bg-indigo-soft " +
                (kind === "today" ? "mt-2 size-4" : "size-10")
              }
            />
            <div className="flex-1 grid gap-3">
              <div className="h-4 rounded-full bg-indigo-soft w-1/2" />
              <div className="h-3 rounded-full bg-indigo-soft w-3/4" />
              {kind === "wellbeing" && n === 0 && (
                <div className="flex justify-between">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className="size-7 rounded-full bg-indigo-soft"
                    />
                  ))}
                </div>
              )}
              {kind !== "log" && (
                <div className="h-10 rounded-control bg-indigo-soft w-2/3" />
              )}
              {kind === "guest" && !n && (
                <div className="h-12 rounded-control bg-indigo-soft" />
              )}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
