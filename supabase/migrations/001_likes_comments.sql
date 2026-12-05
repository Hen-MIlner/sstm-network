-- Applied to the live project on 2026-12-01. Safe to read as a reference; run only on a fresh database.

create table public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index likes_user_id_idx on public.likes (user_id);
alter table public.likes enable row level security;
create policy "See likes on posts you can see" on public.likes for select to authenticated using (exists (select 1 from public.posts p where p.id = likes.post_id));
create policy "Like posts you can see" on public.likes for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = likes.post_id));
create policy "Remove your own likes" on public.likes for delete to authenticated using (user_id = (select auth.uid()));

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) >= 1 and char_length(body) <= 1000),
  created_at timestamptz not null default now()
);
create index comments_post_id_created_idx on public.comments (post_id, created_at);
create index comments_author_id_idx on public.comments (author_id);
alter table public.comments enable row level security;
create policy "See comments on posts you can see" on public.comments for select to authenticated using (exists (select 1 from public.posts p where p.id = comments.post_id));
create policy "Comment on posts you can see" on public.comments for insert to authenticated with check (author_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = comments.post_id));
create policy "Delete your own comments or comments on your posts" on public.comments for delete to authenticated using (author_id = (select auth.uid()) or exists (select 1 from public.posts p where p.id = comments.post_id and p.author_id = (select auth.uid())));

create index if not exists posts_author_created_idx on public.posts (author_id, created_at desc);

create or replace function public.notify_on_like() returns trigger language plpgsql security definer set search_path = '' as $$
declare post_author uuid; actor_name text;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  if post_author is null or post_author = new.user_id then return new; end if;
  select coalesce(display_name, username, 'Someone') into actor_name from public.profiles where id = new.user_id;
  insert into public.notifications (user_id, type, message, link) values (post_author, 'like', actor_name || ' liked your post', '/feed');
  return new;
end $$;

create or replace function public.notify_on_comment() returns trigger language plpgsql security definer set search_path = '' as $$
declare post_author uuid; actor_name text;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  if post_author is null or post_author = new.author_id then return new; end if;
  select coalesce(display_name, username, 'Someone') into actor_name from public.profiles where id = new.author_id;
  insert into public.notifications (user_id, type, message, link) values (post_author, 'comment', actor_name || ' commented on your post', '/feed');
  return new;
end $$;

create or replace function public.notify_on_friend_request() returns trigger language plpgsql security definer set search_path = '' as $$
declare actor_name text;
begin
  select coalesce(display_name, username, 'Someone') into actor_name from public.profiles where id = new.requester_id;
  insert into public.notifications (user_id, type, message, link) values (new.addressee_id, 'friend_request', actor_name || ' sent you a friend request', '/friends');
  return new;
end $$;

create trigger likes_notify after insert on public.likes for each row execute function public.notify_on_like();
create trigger comments_notify after insert on public.comments for each row execute function public.notify_on_comment();
create trigger friendships_notify after insert on public.friendships for each row execute function public.notify_on_friend_request();

revoke execute on function public.notify_on_like() from public, anon, authenticated;
revoke execute on function public.notify_on_comment() from public, anon, authenticated;
revoke execute on function public.notify_on_friend_request() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
