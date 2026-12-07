import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../../components/AppShell';
import { createClient } from '../../../src/lib/supabase/server';
import { timeAgo } from '../../../src/lib/time';
import AutoRefresh from '../AutoRefresh';
import { sendMessage } from '../actions';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Msg = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading chat...</p>
    </main>
  );
}

async function AuthenticatedThread({ params }: { params: Promise<{ friendId: string }> }) {
  const { friendId } = await params;
  if (!UUID.test(friendId)) {
    redirect('/messages');
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const pair =
    'and(requester_id.eq.' + user.id + ',addressee_id.eq.' + friendId + '),' +
    'and(requester_id.eq.' + friendId + ',addressee_id.eq.' + user.id + ')';
  const { data: friendship } = await supabase
    .from('friendships')
    .select('id')
    .eq('status', 'accepted')
    .or(pair)
    .maybeSingle();
  if (!friendship) {
    redirect('/messages');
  }

  const { data: friend } = await supabase
    .from('profiles')
    .select('id, username, display_name')
    .eq('id', friendId)
    .maybeSingle();
  const friendName = friend?.display_name || friend?.username || 'Student';

  const thread =
    'and(sender_id.eq.' + user.id + ',recipient_id.eq.' + friendId + '),' +
    'and(sender_id.eq.' + friendId + ',recipient_id.eq.' + user.id + ')';
  const { data: rows } = await supabase
    .from('messages')
    .select('id, sender_id, recipient_id, body, created_at, read_at')
    .or(thread)
    .order('created_at', { ascending: false })
    .limit(200);
  const msgs: Msg[] = rows ?? [];

  if (msgs.some((m) => m.recipient_id === user.id && !m.read_at)) {
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', user.id)
      .eq('sender_id', friendId)
      .is('read_at', null);
  }

  return (
    <AppShell>
      <AutoRefresh seconds={8} />
      <div className='flex flex-col gap-3'>
        <div className='card flex items-center justify-between gap-2'>
          <h1 className='truncate text-xl font-bold'>{friendName}</h1>
          <Link href='/messages' className='btn'>Back</Link>
        </div>

        <div className='card flex max-h-[60vh] min-h-40 flex-col-reverse gap-2 overflow-y-auto'>
          {msgs.length === 0 && <p className='text-center text-sm text-muted'>No messages yet. Say hi!</p>}
          {msgs.map((m) => {
            const mine = m.sender_id === user.id;
            return (
              <div key={m.id} className={mine ? 'flex flex-col items-end' : 'flex flex-col items-start'}>
                <p
                  className={
                    mine
                      ? 'max-w-[80%] whitespace-pre-wrap break-words rounded bg-brand px-3 py-2 text-white'
                      : 'max-w-[80%] whitespace-pre-wrap break-words rounded bg-brand-light px-3 py-2'
                  }
                >
                  {m.body}
                </p>
                <span className='text-xs text-muted'>
                  {timeAgo(m.created_at)}
                  {!mine && (
                    <>
                      {' '}
                      <Link href={'/settings?reportType=message&reportId=' + m.id + '#report'}>Report</Link>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <form action={sendMessage} className='card flex gap-2'>
          <input type='hidden' name='friendId' value={friendId} />
          <input name='body' required maxLength={2000} className='input' placeholder='Write a message...' autoComplete='off' />
          <button type='submit' className='btn btn-primary'>Send</button>
        </form>
      </div>
    </AppShell>
  );
}

export default function ThreadPage({ params }: { params: Promise<{ friendId: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedThread params={params} />
    </Suspense>
  );
}
