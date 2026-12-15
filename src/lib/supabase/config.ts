export function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !/^http:\/\/(localhost|127\.0\.0\.1):54321\/?$/.test(url))
    return null;
  return { url, key };
}
