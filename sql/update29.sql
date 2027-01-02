-- Up to 4 photos on a post: the first stays in image_url, the rest go here. Safe to run twice.
alter table public.posts add column if not exists more_images text[] not null default '{}';
alter table public.posts add column if not exists more_alts text[] not null default '{}';

alter table public.posts drop constraint if exists posts_more_images_check;
alter table public.posts add constraint posts_more_images_check check (
  cardinality(more_images) <= 3
  and cardinality(more_alts) <= cardinality(more_images)
  and char_length(array_to_string(more_alts, '')) <= 1260
  and (cardinality(more_images) = 0 or (coalesce(image_url, '') <> ''
       and array_to_string(more_images, E'\n', 'x') ~ '^https://[^\n]+(\nhttps://[^\n]+)*$')));

grant select (more_images, more_alts), insert (more_images, more_alts), update (more_images, more_alts)
  on public.posts to anon, authenticated;

-- as before, plus: the extra photos can't be swapped after posting
create or replace function public.posts_edit_guard() returns trigger
language plpgsql set search_path to 'public', 'extensions' as $$
begin
  if current_user in ('authenticated', 'anon') and not drafts_is_admin() then
    if new.user_id is distinct from old.user_id or new.parent_id is distinct from old.parent_id
       or new.created_at is distinct from old.created_at or new.image_url is distinct from old.image_url
       or new.more_images is distinct from old.more_images
       or new.repost_of_id is distinct from old.repost_of_id or new.quote_of_id is distinct from old.quote_of_id then
      raise exception 'You can only edit the text of a post';
    end if;
    if new.body is distinct from old.body then
      if old.repost_of_id is not null then raise exception 'Reposts can''t be edited'; end if;
      if old.created_at < now() - (case when (select is_plus from profiles where id = old.user_id) then interval '1 hour' else interval '15 minutes' end)
        then raise exception 'The edit window for this post has closed'; end if;
      if char_length(trim(new.body)) = 0 and old.image_url is null then raise exception 'A post can''t be empty'; end if;
    end if;
  end if;
  if new.body is distinct from old.body then new.edited_at := now(); end if;
  return new;
end $$;
