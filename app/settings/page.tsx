import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AppShell from '../components/AppShell';
import { createClient } from '../../src/lib/supabase/server';
import { deleteAccount, submitReport, unblockUser } from './actions';

type SearchParams = { status?: string; reportType?: string; reportId?: string };
type Person = { id: string; username: string | null; display_name: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REPORT_TYPES = ['post', 'comment', 'message', 'profile', 'other'];

const STATUS_MESSAGES: Record<string, string> = {
  reported: 'Thanks. Your report has been sent and will be looked at.',
  'report-failed': 'We could not send that report. Please try again.',
  invalid: 'Please choose a reason and try again.',
  'delete-confirm': 'Type DELETE exactly to confirm.',
  'delete-failed': 'We could not delete your account. Please try again or ask a teacher for help.',
};

function Loading() {
  return (
    <main className='mx-auto w-full max-w-6xl px-4 py-10'>
      <p className='text-center text-sm text-muted'>Loading settings...</p>
    </main>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className='card'>
      <h2 className='mb-2 text-sm font-bold uppercase text-muted'>{title}</h2>
      {children}
    </section>
  );
}

async function AuthenticatedSettings({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const reportType = REPORT_TYPES.includes(params.reportType ?? '') ? (params.reportType as string) : 'other';
  const reportId = UUID.test(params.reportId ?? '') ? (params.reportId as string) : '';
  const statusMessage = params.status ? STATUS_MESSAGES[params.status] : undefined;

  const { data: blockRows } = await supabase.from('blocks').select('blocked_id');
  const blockedIds = (blockRows ?? []).map((b) => b.blocked_id as string);
  const { data: blockedProfiles } = blockedIds.length
    ? await supabase.from('profiles').select('id, username, display_name').in('id', blockedIds)
    : { data: [] as Person[] };

  return (
    <AppShell>
      <div className='flex flex-col gap-4'>
        {statusMessage && (
          <p className='card text-sm' role='status'>
            {statusMessage}
          </p>
        )}

        <Section title='If you or someone else is in danger'>
          <p className='text-sm'>
            Tell a trusted adult at school straight away, such as a teacher, your Year Level Leader or a College
            Counsellor. In an emergency call 000. Kids Helpline is free on 1800 55 1800.
          </p>
        </Section>

        <Section id='report' title='Report a problem'>
          <p className='mb-3 text-sm text-muted'>
            Use this for bullying, unsafe or inappropriate content, or anything that worries you. Reports are private.
          </p>
          <form action={submitReport} className='flex flex-col gap-3'>
            <input type='hidden' name='targetType' value={reportType} />
            <input type='hidden' name='targetId' value={reportId} />
            {reportId && <p className='text-sm'>You are reporting a {reportType}.</p>}
            <select name='reason' required defaultValue='' className='input'>
              <option value='' disabled>
                Choose a reason
              </option>
              <option value='bullying'>Bullying or harassment</option>
              <option value='inappropriate'>Inappropriate content</option>
              <option value='unsafe'>Someone may be unsafe</option>
              <option value='spam'>Spam</option>
              <option value='other'>Something else</option>
            </select>
            <textarea
              name='details'
              maxLength={1000}
              className='input min-h-24 py-2'
              placeholder='What happened? (optional)'
            />
            <button type='submit' className='btn btn-primary'>
              Send report
            </button>
          </form>
        </Section>

        <Section title={'Blocked people (' + (blockedProfiles ?? []).length + ')'}>
          {(blockedProfiles ?? []).length === 0 && (
            <p className='text-sm text-muted'>You have not blocked anyone. You can block people from the Friends page.</p>
          )}
          {(blockedProfiles ?? []).map((p) => (
            <div key={p.id} className='flex items-center justify-between gap-2 py-2'>
              <p className='truncate font-bold'>{p.display_name || p.username || 'Student'}</p>
              <form action={unblockUser}>
                <input type='hidden' name='userId' value={p.id} />
                <button type='submit' className='btn'>
                  Unblock
                </button>
              </form>
            </div>
          ))}
        </Section>

        <Section id='delete' title='Delete my account'>
          <p className='mb-3 text-sm'>
            This permanently deletes your profile, posts, comments, likes, photos, timetable, friendships and every
            message you sent or received. It cannot be undone.
          </p>
          <form action={deleteAccount} className='flex flex-col gap-3'>
            <input name='confirm' required className='input' placeholder='Type DELETE to confirm' autoComplete='off' />
            <button type='submit' className='btn'>
              Delete my account
            </button>
          </form>
        </Section>
      </div>
    </AppShell>
  );
}

export default function SettingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<Loading />}>
      <AuthenticatedSettings searchParams={searchParams} />
    </Suspense>
  );
}
