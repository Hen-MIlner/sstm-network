import { redirect } from "next/navigation";
import { createClient } from "../src/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name") // change if your column is named differently
    .eq("id", user.id)
    .maybeSingle();

  redirect(profile?.display_name ? "/feed" : "/profile");
}
