import type { ReactNode } from "react";
import Header from "./Header";
import LeftNav from "./LeftNav";
import RightPanel from "./RightPanel";
import MobileNav from "./MobileNav";

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-4 px-3 py-4 pb-24 md:pb-4">
        <LeftNav />
        <main className="min-w-0 flex-1">{children}</main>
        <RightPanel />
      </div>
      <MobileNav />
    </>
  );
}
