-- Update 32: blurred posts, pinned chats and scheduled posts.

alter table public.posts add column if not exists blurred boolean not null default false;

-- ---------- pinned chats: each person's own list ----------
create table if not exists public.dm_pins (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.dm_conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);
alter table public.dm_pins enable row level security;
revoke all on public.dm_pins from anon;
grant select, insert, delete on public.dm_pins to authenticated;
drop policy if exists dm_pins_own on public.dm_pins;
create policy dm_pins_own on public.dm_pins for all to authenticated
  using (user_id = (select auth.uid()) and (select public.mfa_ok()))
  with check (user_id = (select auth.uid()) and (select public.mfa_ok()) and public.dm_is_member(conversation_id));

-- ---------- scheduled posts: hidden from everyone else until they go out ----------
create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null default '',
  image_url text not null default '',
  image_alt text,
  more_images text[] not null default '{}',
  more_alts text[] not null default '{}',
  blurred boolean not null default false,
  publish_at timestamptz not null,
  created_at timestamptz not null default now(),
  error text
);
alter table public.scheduled_posts enable row level security;
revoke all on public.scheduled_posts from anon, authenticated;
grant select, delete on public.scheduled_posts to authenticated;
grant insert (body, image_url, image_alt, more_images, more_alts, blurred, publish_at) on public.scheduled_posts to authenticated;
drop policy if exists sched_own on public.scheduled_posts;
create policy sched_own on public.scheduled_posts for all to authenticated
  using (user_id = (select auth.uid()) and (select public.mfa_ok()))
  with check (user_id = (select auth.uid()) and (select public.mfa_ok()));

create or replace function public.scheduled_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.publish_at <= now() or new.publish_at > now() + interval '1 year' then raise exception 'Pick a time in the next year'; end if;
  if trim(new.body) = '' and new.image_url = '' then raise exception 'A post can''t be empty'; end if;
  if (select count(*) from scheduled_posts where user_id = new.user_id) >= 20 then raise exception 'You can have 20 posts waiting at most'; end if;
  return new;
end $$;
revoke execute on function public.scheduled_guard() from public, anon, authenticated;
drop trigger if exists scheduled_guard_t on public.scheduled_posts;
create trigger scheduled_guard_t before insert on public.scheduled_posts for each row execute function public.scheduled_guard();
-- the same rules as posting straight away: length limit, no banned accounts, no posting in maintenance
drop trigger if exists scheduled_length_t on public.scheduled_posts;
create trigger scheduled_length_t before insert on public.scheduled_posts for each row execute function public.posts_length_guard();
drop trigger if exists scheduled_write_t on public.scheduled_posts;
create trigger scheduled_write_t before insert on public.scheduled_posts for each row execute function public.drafts_write_guard();

create or replace function public.publish_scheduled() returns void
language plpgsql security definer set search_path = public as $$
declare s scheduled_posts;
begin
  if site_in_maintenance() then return; end if;   -- they wait until the site is back
  for s in select * from scheduled_posts where publish_at <= now() and error is null order by publish_at limit 50 for update skip locked loop
    begin
      if exists (select 1 from profiles where id = s.user_id and is_banned and (banned_until is null or banned_until > now())) then
        raise exception 'Your account was restricted when this was due';
      end if;
      insert into posts (user_id, body, image_url, image_alt, more_images, more_alts, blurred)
        values (s.user_id, s.body, s.image_url, s.image_alt, s.more_images, s.more_alts, s.blurred);
      delete from scheduled_posts where id = s.id;
    exception when others then
      update scheduled_posts set error = sqlerrm where id = s.id;
    end;
  end loop;
end $$;
revoke execute on function public.publish_scheduled() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('publish-scheduled', '* * * * *', 'select public.publish_scheduled()');
