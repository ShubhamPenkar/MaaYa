import { cache } from "react";
import { client } from "./server";
export type Profile = {
  display_name: string | null;
  locale: string;
  stages: string[];
};
export const viewer = cache(async () => {
  const db = await client();
  if (!db) return null;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const { data, error } = await db
    .from("profiles")
    .select("display_name,locale,stages")
    .eq("user_id", user.id)
    .maybeSingle<Profile>();
  return {
    user,
    profile: data,
    failed: !!error,
    first: data?.display_name?.trim().split(/\s+/)[0] || "",
  };
});
