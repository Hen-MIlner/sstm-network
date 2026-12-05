import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../components/AppShell';
import { createClient } from '../../src/lib/supabase/server';
import { timeAgo } from '../../src/lib/time';
import { markAllRead } from './actions';

type Notification = {
  id: string;
  type: string;
  message: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading notifications...</p>
    </main>
  );
}

async function AuthenticatedNotifications() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const { data: rows } = await supabase
    .from('notifications')
    .select('id, type, message, link, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  const items: Notification[] = rows ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <AppShell>
      <div className='flex flex-col gap-3'>
        <div className='card flex items-center justify-between gap-2'>
          <h1 className='text-xl font-bold'>Notifications</h1>
          {unread > 0 && (
            <form action={markAllRead}>
              <button type='submit' className='btn'>Mark all as read ({unread})</button>
            </form>
          )}
        </div>

        {items.length === 0 && (
          <div className='card text-center text-sm text-muted'>Nothing yet. Likes, comments and friend requests will show up here.</div>
        )}

        {items.map((n) => {
          const body = (
            <>
              <p className={n.read_at ? '' : 'font-bold'}>{n.message}</p>
              <p className='text-sm text-muted'>{timeAgo(n.created_at)}</p>
            </>
          );
          const cls = n.read_at ? 'card block' : 'card block border-l-4 border-brand';
          return n.link && n.link.startsWith('/') ? (
            <Link key={n.id} href={n.link} className={cls}>{body}</Link>
          ) : (
            <div key={n.id} className={cls}>{body}</div>
          );
        })}
      </div>
    </AppShell>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedNotifications />
    </Suspense>
  );
}
