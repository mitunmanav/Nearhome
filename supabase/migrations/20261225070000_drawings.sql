-- "Draw the ending": pictures for the family book. The row comes first and names one file,
-- and only that file may then be sent. So the cap on rows is also the cap on files.

create table public.drawings (
  -- The phone picks this id, so saving the same drawing twice makes one.
  id uuid primary key,
  family_id uuid not null,
  story_id uuid not null,
  -- Whose phone saved it. Empty if that person is gone, because the drawing stays.
  saver_id uuid,
  file_path text not null unique,
  width smallint not null check (width between 1 and 4096),
  height smallint not null check (height between 1 and 4096),
  created_at timestamptz not null default now(),
  -- File rules trust this path, so it can only be this drawing's own place.
  constraint drawings_file_path_check check (file_path in (
    family_id::text || '/stories/' || story_id::text || '/drawing-' || id::text || '.webp',
    family_id::text || '/stories/' || story_id::text || '/drawing-' || id::text || '.jpg'
  )),
  foreign key (story_id, family_id) references public.stories (id, family_id) on delete cascade,
  foreign key (saver_id, family_id) references public.members (id, family_id) on delete set null (saver_id)
);
create index drawings_story_idx on public.drawings (story_id, family_id);
create index drawings_saver_idx on public.drawings (saver_id, family_id);

alter table public.drawings enable row level security;

-- The rules on stories apply inside this check, so a child loses sight of a drawing
-- when its story is taken out of the room.
create policy "read with story" on public.drawings for select to authenticated
  using (exists (select 1 from public.stories s where s.id = drawings.story_id));
-- The foreign keys make sure that story and saver belong to this same family.
create policy "child or parent draws an approved story" on public.drawings for insert to authenticated
  with check (
    private.my_role(family_id) in ('child', 'parent')
    and private.is_me(saver_id)
    and exists (
      select 1 from public.stories s
      where s.id = drawings.story_id and s.kind = 'story' and s.approved_at is not null and s.status = 'ready'
    )
  );
create policy "parent removes drawings" on public.drawings for delete to authenticated
  using (private.my_role(family_id) = 'parent');

-- At most 10 for each story. It runs after the policies, so an outsider learns nothing from it.
-- The lock makes two phones take turns, and the count then sees what the other one saved.
create function private.cap_drawings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('drawings ' || new.story_id::text, 0));
  if (select count(*) from public.drawings d where d.story_id = new.story_id) > 10 then
    raise exception 'too_many_drawings' using errcode = 'P0001';
  end if;
  return null;
end $$;

create trigger cap_drawings after insert on public.drawings
  for each row execute function private.cap_drawings();

-- Files ----------------------------------------------------------------------

-- As before, and also every drawing whose row this person can read.
drop policy "family reads its files, child only the bedtime copy" on storage.objects;
create policy "family reads its files, child only bedtime copies and drawings" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) in ('parent', 'grandparent')
      or exists (
        select 1 from public.stories s
        where s.kid_audio_path = objects.name
          and s.family_id = private.path_family(objects.name)
          and s.approved_at is not null
          and s.status = 'ready'
      )
      or exists (select 1 from public.drawings d where d.file_path = objects.name)
    )
  );

-- Only the file that the person's own row names, and only while the story is approved.
-- There is no policy for updates, so nobody can put another picture in its place.
create policy "child or parent adds a drawing they saved" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1 from public.drawings d join public.stories s on s.id = d.story_id
      where d.file_path = objects.name
        and private.my_role(d.family_id) in ('child', 'parent')
        and private.is_me(d.saver_id)
        and s.approved_at is not null
        and s.status = 'ready'
    )
  );

-- Removing needs nothing new: "parent or teller removes files" covers the story's whole folder.

-- Grants ---------------------------------------------------------------------

revoke all on public.drawings from anon, authenticated;
grant select, delete on public.drawings to authenticated;
-- Not the time. The database sets it.
grant insert (id, family_id, story_id, saver_id, file_path, width, height) on public.drawings to authenticated;

revoke all on function private.cap_drawings() from public, anon, authenticated;
