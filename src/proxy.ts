import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { config as settingsForLocal } from "./lib/supabase/config";
export async function proxy(request: NextRequest) {
  const deny = () =>
    NextResponse.redirect(new URL("/sign-in", request.url), 303);
  const settings = settingsForLocal();
  if (!settings) return deny();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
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
    "/account/:path*",
    "/today/:path*",
    "/for-me/:path*",
    "/my-little-one/:path*",
    "/little-rewind/:path*",
    "/my-village/:path*",
    "/onboarding/:path*",
  ],
};
