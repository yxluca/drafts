-- Drafts update 28: the Admin Panel can set usernames with capital letters (it used to force lowercase).
-- Already applied to the live project as migration update28_admin_handle_case.
do $do$
declare d text := pg_get_functiondef('public.admin_update_profile(uuid,jsonb)'::regprocedure);
  pairs text[] := array[
    $a$v_handle := lower(trim(coalesce(patch->>'handle', '')));$a$, $b$v_handle := trim(coalesce(patch->>'handle', ''));$b$,
    $a$'^[a-z0-9_]{2,30}$'$a$, $b$'^[A-Za-z0-9_]{2,30}$'$b$,
    $a$using lowercase letters, numbers, or underscores$a$, $b$using letters, numbers, or underscores$b$,
    $a$WHERE lower(handle) = v_handle AND$a$, $b$WHERE lower(handle) = lower(v_handle) AND$b$,
    $a$SET affiliated_handle = v_handle$a$, $b$SET affiliated_handle = lower(v_handle)$b$,
    $a$WHERE affiliated_handle = v_old.handle$a$, $b$WHERE affiliated_handle = lower(v_old.handle)$b$];
begin
  if d not like '%v_handle := lower(trim(%' then return; end if;
  for i in 1..array_length(pairs, 1) / 2 loop
    if position(pairs[2*i-1] in d) = 0 then raise exception 'pattern not found: %', pairs[2*i-1]; end if;
    d := replace(d, pairs[2*i-1], pairs[2*i]);
  end loop;
  execute d;
end $do$;
insert into public.schema_version (version, note) values (28, 'Admin Panel keeps capital letters in usernames') on conflict (version) do nothing;
