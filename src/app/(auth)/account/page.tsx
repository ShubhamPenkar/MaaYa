import { client } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { logout } from "../sign-in/actions";
export default async function Account() {
  const supabase = await client();
  if (!supabase) redirect("/sign-in");
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/sign-in");
  return (
    <main>
      <h1>Signed in</h1>
      <form action={logout}>
        <button>Sign out</button>
      </form>
    </main>
  );
}
