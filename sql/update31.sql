-- Update 31: the older admin checks now ask for the second sign-in step too.
-- is_admin() and is_blog_admin() (blog policies) and admin_set() only looked at the admin flag,
-- so a password-only session of an admin with two-factor on still passed them.

create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public as $$ select public.drafts_is_admin() $$;

create or replace function public.is_blog_admin() returns boolean
  language sql stable security definer set search_path = public as $$ select public.drafts_is_admin() $$;

create or replace function public.admin_set(target uuid, v boolean, b text, n text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not public.drafts_is_admin() then raise exception 'not authorized'; end if;
  update public.profiles set verified = v, badge = nullif(b, ''), display_name = coalesce(nullif(n, ''), display_name) where id = target;
end; $$;
