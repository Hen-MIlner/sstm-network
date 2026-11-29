import AppShell from "./components/AppShell";

export default function Home() {
  return (
    <AppShell>
      <div className="card">
        <textarea
          className="input min-h-24 py-2"
          placeholder="What's on your mind?"
        />
        <button className="btn btn-primary mt-2">Post</button>
      </div>
    </AppShell>
  );
}
