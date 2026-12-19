import { config } from "@/lib/supabase/config";
import Guest from "./Guest";
export const dynamic = "force-dynamic";
export default function Page() {
  const s = config();
  return (
    <Guest
      url={s?.url || ""}
      publishable={s?.key || ""}
      site={process.env.TURNSTILE_SITE_KEY || ""}
    />
  );
}
