-- Drafts update 25: Admin Panel can give and remove Drafts Plus.
-- (The Developer checkmark needs no database change: profiles.verify_type = 'dev'.)
-- Already applied to the live project as migration update25_admin_plus.

do $do$
declare d text := pg_get_functiondef('public.admin_update_profile(uuid,jsonb)'::regprocedure);
begin
  if d like '%''is_plus''%' then return; end if;
  d := replace(d, 'v_allowed_keys constant text[] := ARRAY[', 'v_allowed_keys constant text[] := ARRAY[''is_plus'',');
  d := replace(d, 'IF v_changes = ''{}''::jsonb THEN', $new$IF patch ? 'is_plus' AND jsonb_typeof(patch->'is_plus') = 'boolean'
     AND (patch->>'is_plus')::boolean IS DISTINCT FROM COALESCE(v_old.is_plus, false) THEN
    v_changes := v_changes || jsonb_build_object('is_plus', jsonb_build_object('old', v_old.is_plus, 'new', (patch->>'is_plus')::boolean));
    UPDATE public.profiles SET is_plus = (patch->>'is_plus')::boolean WHERE id = target;
    UPDATE public.plus_requests SET status = CASE WHEN (patch->>'is_plus')::boolean THEN 'approved' ELSE 'declined' END WHERE user_id = target;
  END IF;

  IF v_changes = '{}'::jsonb THEN$new$);
  execute d;
end $do$;

insert into public.schema_version (version, note) values (25, 'Admin Panel can give Plus') on conflict (version) do nothing;
