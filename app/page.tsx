import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "../src/lib/supabase/server";

async function HomeRedirect() {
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

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl px-4 py-10">
          <p className="text-center text-sm text-muted">Loading SSTM Network...</p>
        </main>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}
    .eq("id", user.id)
    .maybeSingle();

  redirect(profile?.display_name ? "/feed" : "/profile");
}
