import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-10 bg-brand text-white shadow">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="text-xl font-bold tracking-tight text-white">
          sstm<span className="opacity-70">network</span>
        </Link>
        <input
          type="search"
          placeholder="Search students"
          className="hidden h-9 w-64 rounded bg-white px-3 text-base text-ink sm:block"
        />
        <Link href="/login" className="text-base font-semibold text-white">
          Log in
        </Link>
      </div>
    </header>
  );
}
