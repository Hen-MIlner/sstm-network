'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '../../src/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REPORT_TYPES = ['post', 'comment', 'message', 'profile', 'other'];
const REPORT_REASONS = ['bullying', 'inappropriate', 'spam', 'unsafe', 'other'];

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email_confirmed_at) {
    throw new Error('Not signed in');
  }
  return { supabase, user };
}

function readId(formData: FormData, key: string): string | null {
  const value = String(formData.get(key) ?? '');
  return UUID.test(value) ? value : null;
}

// Blocking removes any friendship in either direction. The database also
// stops new friend requests between the two people.
export async function blockUser(formData: FormData): Promise<void> {
  const userId = readId(formData, 'userId');
  if (!userId) return;
  const { supabase, user } = await requireUser();
  if (userId === user.id) return;

  await supabase.from('blocks').insert({ blocker_id: user.id, blocked_id: userId });
  await supabase
    .from('friendships')
    .delete()
    .or(
      'and(requester_id.eq.' + user.id + ',addressee_id.eq.' + userId + '),' +
        'and(requester_id.eq.' + userId + ',addressee_id.eq.' + user.id + ')',
    );
  revalidatePath('/', 'layout');
}

export async function unblockUser(formData: FormData): Promise<void> {
  const userId = readId(formData, 'userId');
  if (!userId) return;
  const { supabase, user } = await requireUser();
  await supabase.from('blocks').delete().eq('blocker_id', user.id).eq('blocked_id', userId);
  revalidatePath('/settings');
}

export async function submitReport(formData: FormData): Promise<void> {
  const { supabase, user } = await requireUser();

  const targetType = String(formData.get('targetType') ?? 'other');
  const reason = String(formData.get('reason') ?? '');
  const details = String(formData.get('details') ?? '').trim().slice(0, 1000);

  if (!REPORT_TYPES.includes(targetType) || !REPORT_REASONS.includes(reason)) {
    redirect('/settings?status=invalid#report');
  }

  const { error } = await supabase.from('reports').insert({
    reporter_id: user.id,
    target_type: targetType,
    target_id: readId(formData, 'targetId'),
    reason,
    details: details || null,
  });

  redirect(error ? '/settings?status=report-failed#report' : '/settings?status=reported#report');
}

// Lists every file under the user's photo folder (up to 3 folders deep).
async function collectPhotoFiles(supabase: SupabaseClient, folder: string, depth = 0): Promise<string[]> {
  const { data } = await supabase.storage.from('photos').list(folder, { limit: 1000 });
  const paths: string[] = [];
  for (const entry of data ?? []) {
    const path = folder + '/' + entry.name;
    if (entry.id) {
      paths.push(path);
    } else if (depth < 3) {
      paths.push(...(await collectPhotoFiles(supabase, path, depth + 1)));
    }
  }
  return paths;
}

export async function deleteAccount(formData: FormData): Promise<void> {
  if (String(formData.get('confirm') ?? '').trim() !== 'DELETE') {
    redirect('/settings?status=delete-confirm#delete');
  }

  const { supabase, user } = await requireUser();

  // Files first: they can only be removed while the account still exists.
  const files = await collectPhotoFiles(supabase, user.id);
  if (files.length > 0) {
    await supabase.storage.from('photos').remove(files);
  }

  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    redirect('/settings?status=delete-failed#delete');
  }

  await supabase.auth.signOut();
  redirect('/login');
}
