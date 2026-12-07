import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../components/AppShell';
import { createClient } from '../../src/lib/supabase/server';
import { acceptRequest, removeFriendship, sendRequest } from './actions';
import { blockUser } from '../settings/actions';

type Person = { id: string; username: string | null; display_name: string | null };
type Friendship = { id: string; requester_id: string; addressee_id: string; status: string };
type FormAction = (formData: FormData) => Promise<void>;

const nameOf = (p?: Person) => p?.display_name || p?.username || 'Student';

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading friends...</p>
    </main>
  );
}

function IdButton({ action, field, value, label, primary }: { action: FormAction; field: string; value: string; label: string; primary?: boolean }) {
  return (
    <form action={action}>
      <input type='hidden' name={field} value={value} />
      <button type='submit' className={primary ? 'btn btn-primary' : 'btn'}>{label}</button>
    </form>
  );
}

function PersonRow({ person, children }: { person?: Person; children?: ReactNode }) {
  return (
    <div className='flex items-center justify-between gap-2 py-2'>
      <div className='min-w-0'>
        <p className='truncate font-bold'>{nameOf(person)}</p>
        {person?.username && <p className='truncate text-sm text-muted'>@{person.username}</p>}
      </div>
      <div className='flex shrink-0 gap-2'>{children}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='card'>
      <h2 className='mb-1 text-sm font-bold uppercase text-muted'>{title}</h2>
      {children}
    </section>
  );
}

async function AuthenticatedFriends({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const params = await searchParams;
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const q = (rawQ ?? '').replace(/[^A-Za-z0-9 _.-]/g, '').trim().slice(0, 30);

  const { data: fsRows } = await supabase.from('friendships').select('id, requester_id, addressee_id, status');
  const friendships: Friendship[] = fsRows ?? [];
  const otherId = (f: Friendship) => (f.requester_id === user.id ? f.addressee_id : f.requester_id);

  let results: Person[] = [];
  if (q.length >= 2) {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, display_name')
      .or('username.ilike.%' + q + '%,display_name.ilike.%' + q + '%')
      .neq('id', user.id)
      .limit(20);
    results = data ?? [];
  }

  const ids = Array.from(new Set([...friendships.map(otherId), ...results.map((r) => r.id)]));
  const { data: peopleRows } = await supabase.from('profiles').select('id, username, display_name').in('id', ids);
  const people = new Map<string, Person>(((peopleRows ?? []) as Person[]).map((p): [string, Person] => [p.id, p]));

  const incoming = friendships.filter((f) => f.status === 'pending' && f.addressee_id === user.id);
  const sent = friendships.filter((f) => f.status === 'pending' && f.requester_id === user.id);
  const friends = friendships.filter((f) => f.status === 'accepted');

  return (
    <AppShell>
      <div className='flex flex-col gap-4'>
        <form method='get' action='/friends' className='card flex gap-2'>
          <input name='q' defaultValue={q} className='input' placeholder='Search students by name or username' />
          <button type='submit' className='btn btn-primary'>Search</button>
        </form>

        {q.length > 0 && (
          <Section title='Search results'>
            {q.length < 2 && <p className='text-sm text-muted'>Type at least 2 characters.</p>}
            {q.length >= 2 && results.length === 0 && <p className='text-sm text-muted'>No students found.</p>}
            {results.map((r) => {
              const f = friendships.find((x) => otherId(x) === r.id);
              return (
                <PersonRow key={r.id} person={r}>
                  {!f && <IdButton action={sendRequest} field='userId' value={r.id} label='Add friend' primary />}
                  {f?.status === 'accepted' && <span className='text-sm text-muted'>Friends</span>}
                  {f?.status === 'pending' && f.requester_id === user.id && <span className='text-sm text-muted'>Request sent</span>}
                  {f?.status === 'pending' && f.addressee_id === user.id && (
                    <IdButton action={acceptRequest} field='friendshipId' value={f.id} label='Accept' primary />
                  )}
                </PersonRow>
              );
            })}
          </Section>
        )}

        <Section title={'Friend requests (' + incoming.length + ')'}>
          {incoming.length === 0 && <p className='text-sm text-muted'>No new requests.</p>}
          {incoming.map((f) => (
            <PersonRow key={f.id} person={people.get(otherId(f))}>
              <IdButton action={acceptRequest} field='friendshipId' value={f.id} label='Accept' primary />
              <IdButton action={removeFriendship} field='friendshipId' value={f.id} label='Decline' />
              <IdButton action={blockUser} field='userId' value={otherId(f)} label='Block' />
            </PersonRow>
          ))}
        </Section>

        <Section title={'My friends (' + friends.length + ')'}>
          {friends.length === 0 && <p className='text-sm text-muted'>No friends yet. Search for students above to add some.</p>}
          {friends.map((f) => (
            <PersonRow key={f.id} person={people.get(otherId(f))}>
              <IdButton action={removeFriendship} field='friendshipId' value={f.id} label='Remove' />
              <IdButton action={blockUser} field='userId' value={otherId(f)} label='Block' />
            </PersonRow>
          ))}
        </Section>

        {sent.length > 0 && (
          <Section title={'Sent requests (' + sent.length + ')'}>
            {sent.map((f) => (
              <PersonRow key={f.id} person={people.get(otherId(f))}>
                <IdButton action={removeFriendship} field='friendshipId' value={f.id} label='Cancel' />
              </PersonRow>
            ))}
          </Section>
        )}
      </div>
    </AppShell>
  );
}

export default function FriendsPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedFriends searchParams={searchParams} />
    </Suspense>
  );
}
