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

export async function createPost(formData: FormData): Promise<void> {
  const body = String(formData.get('body') ?? '').trim();
  if (body.length < 1 || body.length > 2000) return;
  const { supabase, user } = await requireUser();
  await supabase.from('posts').insert({ author_id: user.id, body });
  revalidatePath('/feed');
}

export async function deletePost(formData: FormData): Promise<void> {
  const postId = readId(formData, 'postId');
  if (!postId) return;
  const { supabase, user } = await requireUser();
  await supabase.from('posts').delete().eq('id', postId).eq('author_id', user.id);
  revalidatePath('/feed');
}

export async function toggleLike(formData: FormData): Promise<void> {
  const postId = readId(formData, 'postId');
  if (!postId) return;
  const { supabase, user } = await requireUser();
  const { data: existing } = await supabase
    .from('likes')
    .select('post_id')
    .eq('post_id', postId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (existing) {
    await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', user.id);
  } else {
    await supabase.from('likes').insert({ post_id: postId, user_id: user.id });
  }
  revalidatePath('/feed');
}

export async function addComment(formData: FormData): Promise<void> {
  const postId = readId(formData, 'postId');
  const body = String(formData.get('body') ?? '').trim();
  if (!postId || body.length < 1 || body.length > 1000) return;
  const { supabase, user } = await requireUser();
  await supabase.from('comments').insert({ post_id: postId, author_id: user.id, body });
  revalidatePath('/feed');
}
