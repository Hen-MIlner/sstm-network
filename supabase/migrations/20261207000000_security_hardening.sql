-- Security hardening, drafted 2026-12-07.
-- NOT APPLIED to the live project. Review it, then apply it once in the
-- Supabase SQL editor (or with `supabase db push`). Afterwards rename this
-- file so its number matches the version Supabase records.
--
-- What it does:
--   1. Invite codes can expire (new codes default to 30 days; existing
--      codes keep no expiry unless you set one).
--   2. Nobody can call check_invite_code() through the public API.
--   3. Signed-in users can only edit their own profile text fields, not
--      id or created_at.

begin;

-- 1. Invite code expiry ----------------------------------------------
alter table public.invite_codes
  add column if not exists expires_at timestamptz;

alter table public.invite_codes
  alter column expires_at set default (now() + interval '30 days');

-- Optional: make the currently unused codes expire in 30 days too.
-- update public.invite_codes
--    set expires_at = now() + interval '30 days'
--  where used_by is null and expires_at is null;

create or replace function public.check_invite_code()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  supplied text;
begin
  supplied := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));

  update public.invite_codes
     set used_by = new.id, used_at = now()
   where code = supplied
     and used_by is null
     and (expires_at is null or expires_at > now());

  if not found then
    raise exception 'Invalid or already used invite code';
  end if;

  return new;
end;
$function$;

-- 2. Trigger function should not be callable via the API ---------------
revoke execute on function public.check_invite_code() from public, anon, authenticated;

-- 3. Profiles: only these columns can be edited by signed-in users ----
revoke update on public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url, year_level)
  on public.profiles to authenticated;

commit;

-- OPTIONAL, not included above: handle_new_user() currently sets every
-- new profile's display_name to the part of the email before the @, which
-- every signed-in student can see. If you would rather not expose that,
-- replace it with a neutral placeholder (students then set their own
-- name on the profile page):
--
-- create or replace function public.handle_new_user()
--  returns trigger language plpgsql security definer set search_path to ''
-- as $function$
-- begin
--   insert into public.profiles (id, display_name) values (new.id, 'New student');
--   return new;
-- end;
-- $function$;
--
-- Note: people search by display name or username, so a placeholder makes
-- brand-new accounts hard to find until they set one.
