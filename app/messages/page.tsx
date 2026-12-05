import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../components/AppShell';
import { createClient } from '../../src/lib/supabase/server';
import { timeAgo } from '../../src/lib/time';
import AutoRefresh from './AutoRefresh';

type Person = { id: string; username: string | null; display_name: string | null };
type Msg = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading messages...</p>
    </main>
  );
}

async function AuthenticatedMessages() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const { data: fsRows } = await supabase
    .from('friendships')
    .select('requester_id, addressee_id')
    .eq('status', 'accepted');
  const friendIds: string[] = (fsRows ?? []).map((r) => (r.requester_id === user.id ? r.addressee_id : r.requester_id));

  const { data: profileRows } = await supabase
    .from('profiles')
    .select('id, username, display_name')
    .in('id', friendIds);
  const friends: Person[] = profileRows ?? [];

  const { data: msgRows } = await supabase
    .from('messages')
    .select('id, sender_id, recipient_id, body, created_at, read_at')
    .order('created_at', { ascending: false })
    .limit(300);
  const msgs: Msg[] = msgRows ?? [];

  const last = new Map<string, Msg>();
  const unread = new Map<string, number>();
  for (const m of msgs) {
    const other = m.sender_id === user.id ? m.recipient_id : m.sender_id;
    if (!last.has(other)) last.set(other, m);
    if (m.recipient_id === user.id && !m.read_at) unread.set(other, (unread.get(other) ?? 0) + 1);
  }

  const nameOf = (p: Person) => p.display_name || p.username || 'Student';
  const sorted = [...friends].sort((a, b) => {
    const ta = last.get(a.id)?.created_at ?? '';
    const tb = last.get(b.id)?.created_at ?? '';
    if (ta !== tb) return ta < tb ? 1 : -1;
    return nameOf(a).localeCompare(nameOf(b));
  });

  return (
    <AppShell>
      <AutoRefresh seconds={15} />
      <div className='flex flex-col gap-3'>
        <div className='card'>
          <h1 className='text-xl font-bold'>Messages</h1>
          <p className='text-sm text-muted'>You can message your friends. Add friends first to start a chat.</p>
        </div>

        {sorted.length === 0 && (
          <div className='card text-center text-sm text-muted'>
            No friends yet. <Link href='/friends' className='font-bold'>Find friends</Link> to start chatting.
          </div>
        )}

        {sorted.map((p) => {
          const m = last.get(p.id);
          const count = unread.get(p.id) ?? 0;
          return (
            <Link key={p.id} href={'/messages/' + p.id} className='card flex items-center justify-between gap-2'>
              <div className='min-w-0'>
                <p className={count > 0 ? 'truncate font-bold' : 'truncate font-medium'}>{nameOf(p)}</p>
                <p className='truncate text-sm text-muted'>
                  {m ? (m.sender_id === user.id ? 'You: ' : '') + m.body : 'Say hi!'}
                </p>
              </div>
              <div className='flex shrink-0 flex-col items-end gap-1'>
                {m && <span className='text-xs text-muted'>{timeAgo(m.created_at)}</span>}
                {count > 0 && (
                  <span className='rounded-full bg-brand px-2 text-xs font-bold text-white'>{count}</span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedMessages />
    </Suspense>
  );
}
