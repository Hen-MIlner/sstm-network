import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../components/AppShell';
import { createClient } from '../../src/lib/supabase/server';
import { updateProfile } from './actions';

const YEAR_LEVELS = ['Year 7', 'Year 8', 'Year 9', 'Year 10', 'Year 11', 'Year 12'];

type SearchParams = Promise<{ saved?: string; error?: string }>;

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading your profile...</p>
    </main>
  );
}

async function AuthenticatedProfile({ searchParams }: { searchParams: SearchParams }) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const params = await searchParams;
  const { data: profile } = await supabase
    .from('profiles')
    .select('username, display_name, bio, year_level')
    .eq('id', user.id)
    .maybeSingle();

  const isSetup = !profile?.display_name;

  return (
    <AppShell>
      <form action={updateProfile} className='card flex flex-col gap-3'>
        <h1 className='text-xl font-bold'>{isSetup ? 'Set up your profile' : 'Edit your profile'}</h1>
        {profile?.username && <p className='text-sm text-muted'>Username: @{profile.username}</p>}

        {params.saved && <p className='text-sm font-bold'>Profile saved.</p>}
        {params.error && <p className='text-sm font-bold'>Could not save. Name is required (max 40 characters) and bio is max 300.</p>}

        <label className='flex flex-col gap-1 text-sm font-bold'>
          Display name
          <input name='displayName' required maxLength={40} defaultValue={profile?.display_name ?? ''} className='input font-normal' placeholder='How your name shows to friends' />
        </label>

        <label className='flex flex-col gap-1 text-sm font-bold'>
          Year level
          <select name='yearLevel' defaultValue={profile?.year_level ?? ''} className='input font-normal'>
            <option value=''>Choose...</option>
            {YEAR_LEVELS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </label>

        <label className='flex flex-col gap-1 text-sm font-bold'>
          Bio
          <textarea name='bio' maxLength={300} defaultValue={profile?.bio ?? ''} className='input min-h-24 py-2 font-normal' placeholder='A few words about you' />
        </label>

        <button type='submit' className='btn btn-primary'>{isSetup ? 'Save and continue' : 'Save changes'}</button>
      </form>
    </AppShell>
  );
}

export default function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedProfile searchParams={searchParams} />
    </Suspense>
  );
}
