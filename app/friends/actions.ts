'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '../../src/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function refresh() {
  revalidatePath('/', 'layout');
}

export async function sendRequest(formData: FormData): Promise<void> {
  const userId = readId(formData, 'userId');
  if (!userId) return;
  const { supabase, user } = await requireUser();
  if (userId === user.id) return;
  await supabase
    .from('friendships')
    .insert({ requester_id: user.id, addressee_id: userId, status: 'pending' });
  refresh();
}

export async function acceptRequest(formData: FormData): Promise<void> {
  const friendshipId = readId(formData, 'friendshipId');
  if (!friendshipId) return;
  const { supabase, user } = await requireUser();
  await supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId)
    .eq('addressee_id', user.id);
  refresh();
}

// Used for decline, cancel and unfriend. RLS only lets you delete your own friendships.
export async function removeFriendship(formData: FormData): Promise<void> {
  const friendshipId = readId(formData, 'friendshipId');
  if (!friendshipId) return;
  const { supabase } = await requireUser();
  await supabase.from('friendships').delete().eq('id', friendshipId);
  refresh();
}
