-- Password help: "Forgot password?" requests and admin password resets. Safe to run twice.
create table if not exists public.password_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'open' check (status in ('open','done','dismissed')),
  created_at timestamptz not null default now(),
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz
);
create unique index if not exists password_requests_one_open on public.password_requests(user_id) where status = 'open';
alter table public.password_requests enable row level security;
revoke all on public.password_requests from anon, authenticated;
grant select on public.password_requests to authenticated;
drop policy if exists pwreq_admin_read on public.password_requests;
create policy pwreq_admin_read on public.password_requests for select to authenticated using (public.drafts_is_admin());

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like','repost','quote','reply','mention','follow','password_request','password_changed'));

-- Anyone may ask. It answers the same whether or not the account exists.
create or replace function public.request_password_reset(ident text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare k text := lower(trim(both '@' from trim(coalesce(ident, '')))); uid uuid; rid uuid;
begin
  if k = '' then return; end if;
  if (select count(*) from password_requests where created_at > now() - interval '1 hour') >= 10 then return; end if;
  select p.id into uid from profiles p join auth.users u on u.id = p.id
   where lower(p.handle) = k or lower(u.email) = k limit 1;
  if uid is null then return; end if;
  -- one request an hour per account, so nobody can flood the admins
  if exists (select 1 from password_requests where user_id = uid and (status = 'open' or created_at > now() - interval '1 hour')) then return; end if;
  insert into password_requests(user_id) values (uid) returning id into rid;
  insert into notifications(user_id, actor, kind, dedupe_key)
    select p.id, uid, 'password_request', 'pwreq:' || rid || ':' || p.id from profiles p
     where p.is_admin and coalesce(p.is_banned, false) is false and p.id <> uid
  on conflict (dedupe_key) do nothing;
end $$;

create or replace function public.admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if not drafts_is_admin() then raise exception 'admins only'; end if;
  if target = auth.uid() then raise exception 'Change your own password in Settings.'; end if;
  if not exists (select 1 from profiles where id = target) then raise exception 'No such account.'; end if;
  if exists (select 1 from profiles where id = target and is_admin) then raise exception 'Another admin''s password cannot be set here.'; end if;
  if length(coalesce(new_password, '')) < 6 or octet_length(new_password) > 72 then raise exception 'Use 6 to 72 characters.'; end if;
  update auth.users set encrypted_password = crypt(new_password, gen_salt('bf')), updated_at = now() where id = target;
  delete from auth.sessions where user_id = target;
  update password_requests set status = 'done', handled_by = auth.uid(), handled_at = now() where user_id = target and status = 'open';
  insert into audit_log(actor, target, action) values (auth.uid(), target, 'password_reset');
  insert into notifications(user_id, actor, kind) values (target, auth.uid(), 'password_changed');
end $$;

create or replace function public.admin_dismiss_password_request(request uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid;
begin
  if not drafts_is_admin() then raise exception 'admins only'; end if;
  update password_requests set status = 'dismissed', handled_by = auth.uid(), handled_at = now()
   where id = request and status = 'open' returning user_id into uid;
  if uid is not null then insert into audit_log(actor, target, action) values (auth.uid(), uid, 'password_request_dismissed'); end if;
end $$;

revoke all on function public.request_password_reset(text), public.admin_set_password(uuid, text), public.admin_dismiss_password_request(uuid) from public, anon, authenticated;
grant execute on function public.request_password_reset(text) to anon, authenticated;
grant execute on function public.admin_set_password(uuid, text), public.admin_dismiss_password_request(uuid) to authenticated;
