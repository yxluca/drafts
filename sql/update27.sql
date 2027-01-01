-- Drafts update 27: saved drafts. Each person can only see and change their own.
-- Already applied to the live project as migration update27_post_drafts.
create table if not exists public.post_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  updated_at timestamptz not null default now()
);
create index if not exists post_drafts_user_idx on public.post_drafts (user_id, updated_at desc);
alter table public.post_drafts enable row level security;
revoke all on public.post_drafts from anon;
grant select, insert, update, delete on public.post_drafts to authenticated;
drop policy if exists post_drafts_own on public.post_drafts;
create policy post_drafts_own on public.post_drafts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
insert into public.schema_version (version, note) values (27, 'Saved drafts') on conflict (version) do nothing;
