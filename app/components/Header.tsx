import Link from 'next/link';
import { createClient } from '../../src/lib/supabase/server';
import { signOut } from '../auth/actions';

export default async function Header() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let unread = 0;
  if (user) {
    const { count } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null);
    unread = count ?? 0;
  }

  return (
    <header className='sticky top-0 z-10 bg-brand text-white shadow'>
      <div className='mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4'>
        <Link href='/' className='text-xl font-bold tracking-tight text-white'>
          sstm<span className='opacity-70'>network</span>
        </Link>
        <form action='/friends' method='get' className='hidden sm:block'>
          <input
            type='search'
            name='q'
            placeholder='Search students'
            className='hidden h-9 w-64 rounded bg-white px-3 text-base text-ink sm:block'
          />
        </form>
        {user ? (
          <div className='flex items-center gap-4'>
            <Link href='/notifications' className='text-base font-semibold text-white'>
              Alerts
              {unread > 0 && (
                <span className='ml-1 rounded-full bg-white px-2 text-xs font-bold text-brand'>
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </Link>
            <form action={signOut}>
              <button type='submit' className='text-base font-semibold text-white'>Log out</button>
            </form>
          </div>
        ) : (
          <Link href='/login' className='text-base font-semibold text-white'>
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}
