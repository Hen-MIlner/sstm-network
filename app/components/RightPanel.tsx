import Link from 'next/link';
import { createClient } from '../../src/lib/supabase/server';

export default async function RightPanel() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let names: string[] = [];
  if (user) {
    const { data: rows } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .limit(8);
    const ids = (rows ?? []).map((r) => (r.requester_id === user.id ? r.addressee_id : r.requester_id));
    if (ids.length > 0) {
      const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', ids);
      names = (profiles ?? []).map((p) => p.display_name || p.username || 'Student');
    }
  }

  return (
    <aside className='card sticky top-20 hidden h-fit w-64 shrink-0 lg:block'>
      <h2 className='mb-2 text-sm font-bold uppercase text-muted'>Friends</h2>
      {names.length === 0 ? (
        <p className='text-muted'>Your friends will show up here.</p>
      ) : (
        <ul className='flex flex-col gap-1'>
          {names.map((n, i) => (
            <li key={i} className='truncate'>{n}</li>
          ))}
        </ul>
      )}
      <Link href='/friends' className='mt-3 block text-sm font-bold'>Find friends</Link>
    </aside>
  );
}
