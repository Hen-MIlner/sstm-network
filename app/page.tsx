
import { Suspense } from "react";
import { redirect } from "next/navigation";
import AppShell from "./components/AppShell";
import { createClient } from "../src/lib/supabase/server";

const posts = [
  {
    id: 1,
    name: "Sample Student",
    time: "2 hours ago",
    text: "First test post on SSTM Network!",
  },
  {
    id: 2,
    name: "Another Student",
    time: "Yesterday",
    text: "Anyone going to the footy on Saturday?",
  },
];

function Loading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="text-center text-sm text-muted">
        Loading STM Network...
      </p>
    </main>
  );
}

async function AuthenticatedHome() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        <div className="card">
          <textarea
            className="input min-h-24 py-2"
            placeholder="What's on your mind?"
          />
          <button className="btn btn-primary mt-2">
            Post
          </button>
        </div>

        {posts.map((post) => (
          <article key={post.id} className="card">
            <p className="font-bold">{post.name}</p>
            <p className="mb-2 text-sm text-muted">
              {post.time}
            </p>
            <p>{post.text}</p>
          </article>
        ))}
      </div>
    </AppShell>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedHome />
    </Suspense>
  );
}
