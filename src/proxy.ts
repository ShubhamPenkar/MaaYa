import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { config as settingsForLocal } from "./lib/supabase/config";
export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  const lang = request.nextUrl.searchParams.get("lang");
  headers.set("x-maaya-lang", lang === "hi" || lang === "mr" ? lang : "en");
  headers.set("x-maaya-screen", request.nextUrl.pathname);
  if (
    ["/preferences", "/sign-in", "/sign-up"].includes(request.nextUrl.pathname)
  )
    return NextResponse.next({ request: { headers } });
  const deny = () =>
    NextResponse.redirect(
      new URL(
        "/sign-in" + (lang === "hi" || lang === "mr" ? "?lang=" + lang : ""),
        request.url,
      ),
      303,
    );
  const settings = settingsForLocal();
  if (!settings) return deny();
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
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return deny();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return deny();
  }
}
export const config = {
  matcher: [
    "/sign-up",
    "/sign-in",
    "/preferences",
    "/account/:path*",
    "/onboarding/:path*",
  ],
};
