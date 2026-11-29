import AppShell from "./components/AppShell";

export default function Home() {
  return (
    <>
      <h1 style={{ padding: 24, fontSize: 32 }}>Hello SSTM</h1>
      <AppShell>
        <p>Inside the shell</p>
      </AppShell>
    </>
  );
}
