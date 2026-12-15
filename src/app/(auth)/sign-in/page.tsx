import { submit } from "./actions";
import { config } from "@/lib/supabase/config";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const { state } = await searchParams;
  const ready = !!config();
  return (
    <main className="mx-auto max-w-md p-8">
      <h1>MaaYa · Sign in</h1>
      <p role="status">
        {!ready || state === "offline"
          ? "Supabase is not configured."
          : state === "error"
            ? "Unable to sign in. Check your details and connection."
            : state === "sent"
              ? "Check your inbox for your code."
              : "Use an email you can access."}
      </p>
      <form action={submit} className="grid gap-4">
        <label>
          Email{" "}
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <button disabled={!ready} name="action" value="send">
          Send code
        </button>
        <label>
          Email code{" "}
          <input
            name="token"
            autoComplete="one-time-code"
            inputMode="numeric"
          />
        </label>
        <button disabled={!ready} name="action" value="verify">
          Verify code
        </button>
      </form>
    </main>
  );
}
