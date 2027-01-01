-- Drafts update 26: the public 'uploads' bucket could be listed by anyone. Public image links are unaffected.
-- Already applied to the live project as migration update26_uploads_listing.
drop policy if exists uploads_select on storage.objects;
create policy uploads_select on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
insert into public.schema_version (version, note) values (26, 'Uploads: list only your own folder') on conflict (version) do nothing;
