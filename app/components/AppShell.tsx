import type { ReactNode } from 'react';
import { Suspense } from 'react';
import Header from './Header';
import LeftNav from './LeftNav';
import RightPanel from './RightPanel';
import MobileNav from './MobileNav';

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<header className='sticky top-0 z-10 h-14 bg-brand shadow' />}>
        <Header />
      </Suspense>
      <div className='mx-auto flex w-full max-w-6xl flex-1 gap-4 px-3 py-4 pb-24 md:pb-4'>
        <LeftNav />
        <main className='min-w-0 flex-1'>{children}</main>
        <Suspense fallback={<aside className='hidden w-64 shrink-0 lg:block' />}>
          <RightPanel />
        </Suspense>
      </div>
      <MobileNav />
    </>
  );
}
