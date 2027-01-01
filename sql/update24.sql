-- Drafts update 24: Plus post length, login throttle, post timestamps, one repost per post.
-- Already applied to the live project as migration update24_redesign_fixes.

-- 1. Drafts Plus: an old 500-character trigger blocked the 1,000-character posts Plus promises.
--    posts_length_guard() already enforces 500 / 1000 / unlimited (@drafts).
drop trigger if exists posts_limit_t on public.posts;
drop function if exists public.posts_limit();

-- 2. login_email() could be used to guess passwords without limit. Allow 10 misses per username per 15 minutes.
create schema if not exists private;
create table if not exists private.login_attempts (handle text not null, at timestamptz not null default now());
create index if not exists login_attempts_idx on private.login_attempts (handle, at);
alter table private.login_attempts enable row level security;
create or replace function public.login_email(h text, pw text) returns text
language plpgsql volatile security definer set search_path to 'public', 'extensions' as $$
declare k text := lower(trim(both '@' from trim(h))); found text;
begin
  delete from private.login_attempts where at < now() - interval '15 minutes';
  if (select count(*) from private.login_attempts a where a.handle = k) >= 10 then
    raise exception 'Too many attempts. Wait a few minutes, or sign in with your email.';
  end if;
  select u.email::text into found from profiles p join auth.users u on u.id = p.id
   where lower(p.handle) = k and u.encrypted_password = crypt(pw, u.encrypted_password);
  if found is null then insert into private.login_attempts (handle) values (left(k, 40)); end if;
  return found;
end $$;

-- 3. The browser must not choose a post's timestamp (backdating also skipped the rate limit).
create or replace function public.posts_stamp() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if current_user in ('authenticated', 'anon') then new.created_at := now(); new.edited_at := null; end if;
  return new;
end $$;
drop trigger if exists a_posts_stamp_t on public.posts;
create trigger a_posts_stamp_t before insert on public.posts for each row execute function public.posts_stamp();

-- 4. One repost per person per post (a double click could create two).
create unique index if not exists posts_one_repost_idx on public.posts (user_id, repost_of_id) where repost_of_id is not null;

-- 5. Hardening flagged by the Supabase advisor.
alter function public.dm_unread() set search_path = public, extensions;
alter function public.is_admin() set search_path = public, extensions;
alter function public.drafts_protect_profile() set search_path = public, extensions;
alter function public.drafts_pin_check() set search_path = public, extensions;
alter function public.drafts_protect_ticket() set search_path = public, extensions;
alter function public.dm_scrub() set search_path = public, extensions;
alter function public.posts_edit_guard() set search_path = public, extensions;
alter function public.name_skeleton(text) set search_path = public, extensions;
alter function public.plus_guard() set search_path = public, extensions;

-- trigger functions never need to be callable through the API
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prorettype = 'trigger'::regtype loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

insert into public.schema_version (version, note) values (24, 'Plus length, login throttle, post timestamps, one repost') on conflict (version) do nothing;
