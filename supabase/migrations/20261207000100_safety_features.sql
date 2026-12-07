-- Safety features: reports, blocks, delete-my-account. Drafted 2026-12-07.
-- NOT APPLIED to the live project. Apply this BEFORE merging the app code
-- that uses it, ideally after trying it on a Supabase branch first.
--
-- Who reads reports? Nobody through the app. Reports are read in the
-- Supabase dashboard (Table editor > reports). Agree with the school who
-- reviews them and how quickly before real students use this.

begin;

-- 1. Reports -----------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references public.profiles(id) on delete set null,
  target_type text not null check (target_type in ('post','comment','message','profile','other')),
  target_id uuid,
  reason text not null check (reason in ('bullying','inappropriate','spam','unsafe','other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewing','resolved')),
  created_at timestamptz not null default now()
);
create index reports_status_created_idx on public.reports (status, created_at desc);
alter table public.reports enable row level security;

create policy "Create your own reports" on public.reports
  as permissive for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy "See your own reports" on public.reports
  as permissive for select to authenticated
  using (reporter_id = (select auth.uid()));
-- No update or delete policy: students cannot edit or remove reports.
revoke all on public.reports from anon;
revoke update, delete on public.reports from authenticated;

-- 2. Blocks -------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;

-- Only the person who blocked can see or change a block, so the blocked
-- person cannot find out through the API.
create policy "See your own blocks" on public.blocks
  as permissive for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "Block people" on public.blocks
  as permissive for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "Unblock people" on public.blocks
  as permissive for delete to authenticated
  using (blocker_id = (select auth.uid()));
revoke all on public.blocks from anon;
revoke update on public.blocks from authenticated;

-- Stop friend requests in either direction between blocked people.
-- Now SECURITY DEFINER so it can see blocks made by the other person.
create or replace function public.friendships_guard()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if tg_op = 'UPDATE' then
    if new.requester_id <> old.requester_id or new.addressee_id <> old.addressee_id then
      raise exception 'Cannot change who a friendship is between';
    end if;
    if old.status = 'accepted' and new.status <> 'accepted' then
      raise exception 'Cannot reopen an accepted friendship';
    end if;
  elsif tg_op = 'INSERT' then
    if exists (
      select 1 from public.friendships f
      where f.requester_id = new.addressee_id and f.addressee_id = new.requester_id
    ) then
      raise exception 'A friend request between these users already exists';
    end if;
    if exists (
      select 1 from public.blocks b
      where (b.blocker_id = new.addressee_id and b.blocked_id = new.requester_id)
         or (b.blocker_id = new.requester_id and b.blocked_id = new.addressee_id)
    ) then
      raise exception 'Cannot send a friend request to this user';
    end if;
  end if;
  return new;
end $function$;
revoke execute on function public.friendships_guard() from public, anon, authenticated;

-- 3. Delete my account ---------------------------------------------------
-- Removes everything the signed-in user owns, including messages they sent
-- or received, then the login itself. Reports about them are kept.
-- Photo FILES are removed by the app first (storage cannot be cleaned by SQL).
create or replace function public.delete_my_account()
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;

  delete from public.comments
   where author_id = uid
      or post_id in (select id from public.posts where author_id = uid);
  delete from public.likes
   where user_id = uid
      or post_id in (select id from public.posts where author_id = uid);
  delete from public.posts where author_id = uid;
  delete from public.photos where owner_id = uid;
  delete from public.albums where owner_id = uid;
  delete from public.messages where sender_id = uid or recipient_id = uid;
  delete from public.notifications where user_id = uid;
  delete from public.timetable_entries where user_id = uid;
  delete from public.friendships where requester_id = uid or addressee_id = uid;
  delete from public.profiles where id = uid;   -- blocks cascade
  delete from auth.users where id = uid;
end;
$function$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
