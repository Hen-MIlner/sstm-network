-- REFERENCE SNAPSHOT of the live Supabase project, read on 2026-12-07.
-- For documentation and review ONLY. Do not run this against the live
-- project: it already exists there. It exists because the original tables
-- and policies were created in the SQL editor and were never recorded in
-- this repo. Tables are reconstructed from the project's column metadata;
-- policies, functions and triggers are copied as stored.

-- ===== TABLES (all have row level security enabled) =====
create table public.profiles (
  id uuid primary key references auth.users(id),
  username text unique,
  display_name text,
  bio text,
  avatar_url text,
  year_level text,
  created_at timestamptz not null default now()
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id),
  addressee_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status = any (array['pending','accepted'])),
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.albums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id),
  owner_id uuid not null references public.profiles(id),
  storage_path text not null,
  caption text check (char_length(caption) <= 300),
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  type text not null,
  message text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  day_of_week smallint not null check (day_of_week between 1 and 5),
  period smallint not null check (period between 1 and 10),
  subject text not null check (char_length(subject) between 1 and 80),
  room text,
  teacher text,
  created_at timestamptz not null default now()
);

-- No policies on purpose: nobody can read or change codes through the API.
create table public.invite_codes (
  code text primary key,
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.likes (
  post_id uuid not null references public.posts(id),
  user_id uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id),
  author_id uuid not null default auth.uid() references public.profiles(id),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- Column-level permission: signed-in users may only UPDATE read_at on messages.

-- ===== STORAGE =====
-- bucket photos: public=false, file_size_limit=5242880 (5 MB),
-- allowed_mime_types = image/jpeg, image/png, image/webp

-- ===== POLICIES =====
create policy "Logged-in users can view profiles" on public.profiles as permissive for select to authenticated using (true);
create policy "Users can update their own profile" on public.profiles as permissive for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "See your own friendships" on public.friendships as permissive for select to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());
create policy "Send friend requests" on public.friendships as permissive for insert to authenticated with check (requester_id = auth.uid() and status = 'pending');
create policy "Accept requests sent to you" on public.friendships as permissive for update to authenticated using (addressee_id = auth.uid()) with check (addressee_id = auth.uid());
create policy "Remove your own friendships" on public.friendships as permissive for delete to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "See your own and your friends' posts" on public.posts as permissive for select to authenticated using (author_id = auth.uid() or exists (select 1 from friendships f where f.status = 'accepted' and ((f.requester_id = auth.uid() and f.addressee_id = posts.author_id) or (f.addressee_id = auth.uid() and f.requester_id = posts.author_id))));
create policy "Create your own posts" on public.posts as permissive for insert to authenticated with check (author_id = auth.uid());
create policy "Delete your own posts" on public.posts as permissive for delete to authenticated using (author_id = auth.uid());

create policy "See comments on posts you can see" on public.comments as permissive for select to authenticated using (exists (select 1 from posts p where p.id = comments.post_id));
create policy "Comment on posts you can see" on public.comments as permissive for insert to authenticated with check (author_id = (select auth.uid()) and exists (select 1 from posts p where p.id = comments.post_id));
create policy "Delete your own comments or comments on your posts" on public.comments as permissive for delete to authenticated using (author_id = (select auth.uid()) or exists (select 1 from posts p where p.id = comments.post_id and p.author_id = (select auth.uid())));

create policy "See likes on posts you can see" on public.likes as permissive for select to authenticated using (exists (select 1 from posts p where p.id = likes.post_id));
create policy "Like posts you can see" on public.likes as permissive for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from posts p where p.id = likes.post_id));
create policy "Remove your own likes" on public.likes as permissive for delete to authenticated using (user_id = (select auth.uid()));

create policy "See your own and friends' albums" on public.albums as permissive for select to authenticated using (owner_id = auth.uid() or is_my_friend(owner_id));
create policy "Create your own albums" on public.albums as permissive for insert to authenticated with check (owner_id = auth.uid());
create policy "Edit your own albums" on public.albums as permissive for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Delete your own albums" on public.albums as permissive for delete to authenticated using (owner_id = auth.uid());

create policy "See your own and friends' photos" on public.photos as permissive for select to authenticated using (owner_id = auth.uid() or is_my_friend(owner_id));
create policy "Add photos to your own albums" on public.photos as permissive for insert to authenticated with check (owner_id = auth.uid() and exists (select 1 from albums a where a.id = photos.album_id and a.owner_id = auth.uid()));
create policy "Delete your own photos" on public.photos as permissive for delete to authenticated using (owner_id = auth.uid());

create policy "See messages you sent or received" on public.messages as permissive for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy "Send messages to friends only" on public.messages as permissive for insert to authenticated with check (sender_id = auth.uid() and is_my_friend(recipient_id));
create policy "Mark your received messages as read" on public.messages as permissive for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

create policy "See your own notifications" on public.notifications as permissive for select to authenticated using (user_id = auth.uid());
create policy "Mark your own notifications as read" on public.notifications as permissive for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Delete your own notifications" on public.notifications as permissive for delete to authenticated using (user_id = auth.uid());

create policy "See your own timetable" on public.timetable_entries as permissive for select to authenticated using (user_id = auth.uid());
create policy "Add to your own timetable" on public.timetable_entries as permissive for insert to authenticated with check (user_id = auth.uid());
create policy "Edit your own timetable" on public.timetable_entries as permissive for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Delete from your own timetable" on public.timetable_entries as permissive for delete to authenticated using (user_id = auth.uid());

-- storage.objects (photos bucket; first folder name must be a user id)
create policy "Upload to your own photo folder" on storage.objects as permissive for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Replace files in your own photo folder" on storage.objects as permissive for update to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Delete files in your own photo folder" on storage.objects as permissive for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "View your own and friends photo files" on storage.objects as permissive for select to authenticated using (bucket_id = 'photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then is_my_friend(((storage.foldername(name))[1])::uuid) else false end));

-- ===== FUNCTIONS =====
create or replace function public.is_my_friend(other uuid)
 returns boolean language sql stable set search_path to ''
as $function$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.addressee_id = other)
        or (f.addressee_id = auth.uid() and f.requester_id = other))
  );
$function$;

create or replace function public.check_invite_code()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
declare
  supplied text;
begin
  supplied := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));

  update public.invite_codes
     set used_by = new.id, used_at = now()
   where code = supplied and used_by is null;

  if not found then
    raise exception 'Invalid or already used invite code';
  end if;

  return new;
end;
$function$;

create or replace function public.handle_new_user()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1));
  return new;
end;
$function$;

create or replace function public.friendships_guard()
 returns trigger language plpgsql set search_path to ''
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
  end if;
  return new;
end $function$;

-- Notification triggers: notify_on_comment, notify_on_like,
-- notify_on_friend_request, notify_on_friend_accept (security definer,
-- insert a row into public.notifications). See the files in
-- supabase/migrations for their full text.
-- rls_auto_enable(): event trigger that turns on row level security for
-- every new table in the public schema.

-- ===== TRIGGERS =====
-- auth.users:          check_invite_before_signup BEFORE INSERT -> check_invite_code()
-- auth.users:          on_auth_user_created       AFTER INSERT  -> handle_new_user()
-- public.friendships:  friendships_guard_trg      BEFORE INSERT/UPDATE -> friendships_guard()
-- public.friendships:  friendships_notify         AFTER INSERT  -> notify_on_friend_request()
-- public.friendships:  friendships_accept_notify  AFTER UPDATE  -> notify_on_friend_accept()
-- public.likes:        likes_notify               AFTER INSERT  -> notify_on_like()
-- public.comments:     comments_notify            AFTER INSERT  -> notify_on_comment()
