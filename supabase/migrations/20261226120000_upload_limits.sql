-- Storage protection for new story and recipe uploads.
-- Row first, before any file is sent: each new story or recipe reserves room for its upload and,
-- for a story, one bedtime WAV copy. The lock makes concurrent inserts take turns. Old rows and
-- files are never changed or refused by this migration; deleting a row or its files frees room.

alter table private.limits
  add column family_storage_bytes bigint not null default 100000000 check (family_storage_bytes > 0),
  add column app_storage_bytes bigint not null default 800000000 check (app_storage_bytes > 0);

-- Bytes of a stored object, from Supabase's read-only storage metadata. Missing or malformed
-- metadata counts as nothing here; upload insert rules below refuse a non-null malformed size.
create function private.uploaded_bytes(meta jsonb) returns bigint
language sql immutable set search_path = '' as $$
  select case
    when meta is null or meta->>'size' is null then 0
    when meta->>'size' ~ '^[0-9]{1,18}$' then (meta->>'size')::bigint
    else 0
  end
$$;

-- Server-side byte guard for storage uploads. Supabase may make a preflight row with
-- metadata.size still null; that legitimate preflight is allowed. Once a size is present,
-- it must be a real file within the cap.
create function private.upload_size_ok(meta jsonb, most bigint) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when meta is null or meta->>'size' is null then true
    when meta->>'size' ~ '^[0-9]{1,18}$' then (meta->>'size')::bigint between 1 and most
    else false
  end
$$;

-- What a row must have room for while its file is not uploaded yet, plus the largest bedtime
-- copy it could later make. 10 minutes of 16 kHz mono 16-bit WAV is 19,200,044 bytes.
-- Imported story audio: 8 MiB. Recipe JPEG: 2 MiB.
create function private.upload_reservation(kind public.story_kind, audio_present boolean, photo_present boolean)
returns bigint
language sql immutable set search_path = '' as $$
  select case kind
    when 'story' then (case when audio_present then 0 else 8388608 end) + 19200044
    else case when photo_present then 0 else 2097152 end
  end::bigint
$$;

-- Runs after guard_story (alphabetical trigger order), so a bad row is refused as before.
-- A retry with the same id is allowed through to the primary key, which says duplicate key
-- instead of storage_quota, so a safe retry at the cap still recognises it already exists.
create function private.limit_story_upload_storage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
  objects_all bigint;
  objects_family bigint;
  reserved_all bigint;
  reserved_family bigint;
  need bigint;
begin
  if exists (select 1 from public.stories s where s.id = new.id) then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('story_upload_storage', 0));
  select * into caps from private.limits;

  select coalesce(sum(private.uploaded_bytes(o.metadata)), 0),
         coalesce(sum(private.uploaded_bytes(o.metadata)) filter (where private.path_family(o.name) = new.family_id), 0)
    into objects_all, objects_family
    from storage.objects o
   where o.bucket_id = 'family';

  with reservations as (
    select s.family_id,
      private.upload_reservation(
        s.kind,
        exists (select 1 from storage.objects o where o.bucket_id = 'family' and o.name = s.audio_path),
        exists (select 1 from storage.objects o where o.bucket_id = 'family' and o.name = s.photo_path)
      ) as bytes
    from public.stories s
  )
  select coalesce(sum(bytes), 0),
         coalesce(sum(bytes) filter (where family_id = new.family_id), 0)
    into reserved_all, reserved_family
    from reservations;

  need := private.upload_reservation(
    new.kind,
    exists (select 1 from storage.objects o where o.bucket_id = 'family' and o.name = new.audio_path),
    exists (select 1 from storage.objects o where o.bucket_id = 'family' and o.name = new.photo_path)
  );

  if objects_family + reserved_family + need > caps.family_storage_bytes then
    raise exception 'storage_quota' using errcode = 'P0001', detail = 'family';
  end if;
  if objects_all + reserved_all + need > caps.app_storage_bytes then
    raise exception 'storage_quota' using errcode = 'P0001', detail = 'overall';
  end if;
  return new;
end $$;

create trigger limit_story_upload_storage before insert on public.stories
  for each row execute function private.limit_story_upload_storage();

-- As in small_gaps, with one addition: a new story names one of the supported speech types and
-- its matching extension. Older rows are not checked again.
create or replace function private.guard_story() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  stop_moved boolean;
  new_cut boolean;
begin
  if tg_op = 'INSERT' then
    new.approved_at := null;
    new.approved_by := null;
    new.kid_audio_path := null;
    -- File rules trust these paths, so they must never name another story's file or a child's copy.
    if new.kind = 'recipe' then
      if new.photo_path is distinct from new.family_id::text || '/stories/' || new.id::text || '/recipe.jpg' then
        raise exception 'photo is in the wrong place' using errcode = '23514';
      end if;
    elsif new.audio_path is not null and new.audio_type is not null then
      if new.audio_type not in ('audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/ogg')
         or new.audio_path !~ ('^' || new.family_id::text || '/stories/' || new.id::text || '/recording\.' ||
           case new.audio_type
             when 'audio/mpeg' then 'mp3'
             when 'audio/mp4' then 'm4a'
             when 'audio/wav' then 'wav'
             when 'audio/webm' then 'webm'
             else 'ogg'
           end || '$') then
        raise exception 'recording is in the wrong place' using errcode = '23514';
      end if;
    end if;
    if not exists (
      select 1 from public.members m where m.id = new.teller_id and m.role = 'grandparent'
    ) then
      raise exception 'teller must be a grandparent' using errcode = '23514';
    end if;
  else
    if new.id <> old.id or new.family_id <> old.family_id or new.teller_id <> old.teller_id or new.kind <> old.kind
       or new.audio_path is distinct from old.audio_path or new.photo_path is distinct from old.photo_path then
      raise exception 'story cannot move' using errcode = '42501';
    end if;

    stop_moved := new.stop_at_seconds is distinct from old.stop_at_seconds;
    new_cut := new.kid_audio_path is distinct from old.kid_audio_path;

    if (
      new.approved_at is distinct from old.approved_at
      or new_cut
      or (stop_moved and (old.approved_at is not null or old.kid_audio_path is not null))
    ) and private.my_role(old.family_id) is distinct from 'parent' then
      raise exception 'only a parent approves' using errcode = '42501';
    end if;
    if old.status = 'ready'
       and (new.title is distinct from old.title or new.language <> old.language or new.status <> old.status)
       and private.my_role(old.family_id) is distinct from 'parent' then
      raise exception 'only a parent changes a ready story' using errcode = '42501';
    end if;
    if new_cut and new.kid_audio_path is not null
       and not private.is_cut_path(new.kid_audio_path, new.family_id, new.id) then
      raise exception 'bedtime copy is in the wrong place' using errcode = '23514';
    end if;

    -- The old copy ends at the old place, so it can't stay.
    if stop_moved and not new_cut then
      new.kid_audio_path := null;
      new.approved_at := null;
    end if;

    if new.approved_at is not null and new.status <> 'ready' then
      raise exception 'story is not ready' using errcode = '23514';
    end if;
    if new.approved_at is not null and new.kind = 'story' and new.kid_audio_path is null then
      raise exception 'approval needs a bedtime copy' using errcode = '23514';
    end if;
    if new.approved_at is not null and old.approved_at is null and new.kind = 'recipe' then
      if not exists (select 1 from public.cards c where c.story_id = new.id) then
        raise exception 'recipe has no cards' using errcode = '23514';
      end if;
      if exists (select 1 from public.cards c where c.story_id = new.id and cardinality(c.unclear) > 0) then
        raise exception 'recipe has open questions' using errcode = '23514';
      end if;
    end if;
    new.approved_by := case
      when new.approved_at is null then null
      when old.approved_at is null then (select auth.uid())
      else old.approved_by
    end;
    new.updated_at := now();
  end if;
  return new;
end $$;

-- Files: guard the bytes of uploads the app controls, using storage metadata read-only.
-- Storage rows are never edited and no trigger is added to Supabase's managed storage tables.

drop policy "family adds recordings" on storage.objects;
create policy "family adds recordings" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and private.my_role(private.path_family(name)) in ('parent', 'grandparent')
    and exists (select 1 from public.stories s where s.audio_path = name and s.kind = 'story')
    and private.upload_size_ok(metadata, 8388608)
  );

drop policy "parent adds bedtime copies" on storage.objects;
create policy "parent adds bedtime copies" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and private.my_role(private.path_family(name)) = 'parent'
    and exists (select 1 from public.stories s where private.is_cut_path(name, s.family_id, s.id))
    and private.upload_size_ok(metadata, 19200044)
  );

drop policy "parent or teller adds a recipe photo" on storage.objects;
create policy "parent or teller adds a recipe photo" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1 from public.stories s
      where s.photo_path = name and s.kind = 'recipe' and s.approved_at is null
        and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))
    )
    and private.upload_size_ok(metadata, 2097152)
  );

revoke all on function
  private.uploaded_bytes(jsonb),
  private.upload_size_ok(jsonb, bigint),
  private.upload_reservation(public.story_kind, boolean, boolean),
  private.limit_story_upload_storage()
from public, anon, authenticated;
grant execute on function private.upload_size_ok(jsonb, bigint) to authenticated;
