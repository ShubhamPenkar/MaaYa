// Separate sandboxed document. Never receive the invitation fragment or session.
export const dynamic = "force-dynamic";
export function GET() {
  const site = process.env.TURNSTILE_SITE_KEY;
  if (!site || !/^[\w-]+$/.test(site))
    return new Response(null, { status: 404 });
  return new Response(
    `<!doctype html><meta name="referrer" content="no-referrer">
 <script>function send(token){parent.postMessage(token || "",location.origin)}</script>
 <div class="cf-turnstile" data-sitekey="${site}" data-callback="send" data-expired-callback="send" data-size="flexible"></div>
 <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`,
    {
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "frame-ancestors 'self'; default-src 'none'; script-src 'unsafe-inline' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'unsafe-inline'; connect-src https://challenges.cloudflare.com",
      },
    },
  );
}
