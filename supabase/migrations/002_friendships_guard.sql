-- Applied to the live project on 2026-12-01.
-- Stops the receiver of a request from changing who a friendship is between,
-- blocks reverse duplicate requests, and notifies the requester when accepted.

create or replace function public.friendships_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.requester_id <> old.requester_id or new.addressee_id <> old.addressee_id then
      raise exception 'Cannot change who a friendship is between';
    end if;
    if old.status = 'accepted' and new.status <> 'accepted' then
      raise exception 'Cannot reopen an accepted friendship';
    end if;
  elsif tg_op = 'INSERT' then
    if exists (select 1 from public.friendships f where f.requester_id = new.addressee_id and f.addressee_id = new.requester_id) then
      raise exception 'A friend request between these users already exists';
    end if;
  end if;
  return new;
end $$;

create trigger friendships_guard_trg before insert or update on public.friendships for each row execute function public.friendships_guard();

create or replace function public.notify_on_friend_accept() returns trigger language plpgsql security definer set search_path = '' as $$
declare actor_name text;
begin
  if old.status = 'pending' and new.status = 'accepted' then
    select coalesce(display_name, username, 'Someone') into actor_name from public.profiles where id = new.addressee_id;
    insert into public.notifications (user_id, type, message, link) values (new.requester_id, 'friend_accept', actor_name || ' accepted your friend request', '/friends');
  end if;
  return new;
end $$;

create trigger friendships_accept_notify after update on public.friendships for each row execute function public.notify_on_friend_accept();

revoke execute on function public.notify_on_friend_accept() from public, anon, authenticated;
revoke execute on function public.friendships_guard() from public, anon;
