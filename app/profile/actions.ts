'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '../../src/lib/supabase/server';

export const YEAR_LEVELS = ['Year 7', 'Year 8', 'Year 9', 'Year 10', 'Year 11', 'Year 12'];

export async function updateProfile(formData: FormData): Promise<void> {
  const displayName = String(formData.get('displayName') ?? '').trim();
  const bio = String(formData.get('bio') ?? '').trim();
  const yearLevel = String(formData.get('yearLevel') ?? '');

  if (displayName.length < 1 || displayName.length > 40 || bio.length > 300) {
    redirect('/profile?error=1');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email_confirmed_at) {
    redirect('/login');
  }

  const { data: existing } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .maybeSingle();

  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: displayName,
      bio: bio || null,
      year_level: YEAR_LEVELS.includes(yearLevel) ? yearLevel : null,
    })
    .eq('id', user.id);

  if (error) {
    redirect('/profile?error=1');
  }

  revalidatePath('/', 'layout');
  redirect(existing?.display_name ? '/profile?saved=1' : '/feed');
}
