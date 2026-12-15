export function config(env: NodeJS.ProcessEnv = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const local = /^http:\/\/(localhost|127\.0\.0\.1):54321$/.test(url);
  const approved =
    url === env.SUPABASE_ALLOWED_ORIGIN &&
    /^https:\/\/[a-z]{20}\.supabase\.co$/.test(url);
  if (!local && !approved) return null;
  return { url, key };
}
