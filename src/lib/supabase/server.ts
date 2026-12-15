import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { config } from "./config";
export async function client(write = false) {
  const settings = config();
  if (!settings) return null;
  const jar = await cookies();
  return createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        if (write)
          for (const { name, value, options } of values)
            jar.set(name, value, options);
      },
    },
  });
}
