import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { config as settingsForLocal } from "./lib/supabase/config";
export async function proxy(request: NextRequest) {
  // Only full, anonymous document requests use the public, content-only build.
  const page = /^\/(hi|mr)?$/.exec(request.nextUrl.pathname);
  if (
    page &&
    request.method === "GET" &&
    !request.headers.has("rsc") &&
    !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))
  ) {
    return NextResponse.rewrite(
      new URL("/start/" + (page[1] || "en") + ".html", request.url),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const headers = new Headers(request.headers);
  const lang = request.nextUrl.searchParams.get("lang");
  headers.set("x-maaya-lang", lang === "hi" || lang === "mr" ? lang : "en");
  headers.set("x-maaya-screen", request.nextUrl.pathname);
  const guarded = ["/account", "/onboarding"].includes(
    request.nextUrl.pathname.split("/").slice(0, 2).join("/"),
  );
  const deny = () =>
    NextResponse.redirect(
      new URL(
        "/sign-in" + (lang === "hi" || lang === "mr" ? "?lang=" + lang : ""),
        request.url,
      ),
      303,
    );
  const settings = settingsForLocal();
  if (!settings)
    return guarded ? deny() : NextResponse.next({ request: { headers } });
  let response = NextResponse.next({ request: { headers } });
  const supabase = createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        for (const { name, value } of values) request.cookies.set(name, value);
        headers.set("cookie", request.headers.get("cookie") || "");
        response = NextResponse.next({ request: { headers } });
        for (const { name, value, options } of values)
          response.cookies.set(name, value, options);
      },
    },
  });
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (
      guarded &&
      (error || !data?.claims.sub || data.claims.is_anonymous === true)
    )
      return deny();
  } catch {
    if (guarded) return deny();
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/",
    "/today",
    "/for-me",
    "/my-little-one",
    "/little-rewind",
    "/my-village",
    "/hi/:path*",
    "/mr/:path*",
    "/sign-up",
    "/sign-in",
    "/preferences",
    "/account/:path*",
    "/onboarding/:path*",
  ],
};
