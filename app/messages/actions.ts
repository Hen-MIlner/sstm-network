'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '../../src/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendMessage(formData: FormData): Promise<void> {
  const friendId = String(formData.get('friendId') ?? '');
  const body = String(formData.get('body') ?? '').trim();
  if (!UUID.test(friendId) || body.length < 1 || body.length > 2000) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email_confirmed_at || user.id === friendId) return;

  // RLS only allows this insert when the recipient is an accepted friend.
  await supabase.from('messages').insert({ sender_id: user.id, recipient_id: friendId, body });
  revalidatePath('/messages/' + friendId);
  revalidatePath('/messages');
}
