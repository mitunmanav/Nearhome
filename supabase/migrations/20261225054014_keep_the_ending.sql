-- Two things. The child's account can no longer reach the ending: not the transcript,
-- not the full recording, not a card past the stop point. And nobody can fool the daily
-- limits: the database works out each cost, counts tries, and remembers deleted families.

-- What was said --------------------------------------------------------------

-- Kept apart from stories, because an approved story is readable by the child.
create table public.story_transcripts (
  story_id uuid primary key,
  family_id uuid not null,
  text text not null,
  words jsonb not null default '[]',
  created_at timestamptz not null default now(),
  foreign key (story_id, family_id) references public.stories (id, family_id) on delete cascade
);
create index story_transcripts_story_idx on public.story_transcripts (story_id, family_id);

insert into public.story_transcripts (story_id, family_id, text, words)
  select id, family_id, coalesce(transcript, ''), coalesce(transcript_words, '[]')
  from public.stories
  where transcript is not null or transcript_words is not null;

alter table public.stories drop column transcript, drop column transcript_words;

alter table public.story_transcripts enable row level security;
revoke all on public.story_transcripts from anon, authenticated;
grant select, insert, update on public.story_transcripts to authenticated;

create policy "parent or teller reads what was said" on public.story_transcripts for select to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));
create policy "parent or teller saves what was said" on public.story_transcripts for insert to authenticated
  with check (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));
create policy "parent or teller changes what was said" on public.story_transcripts for update to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))))
  with check (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));

-- The child's copy -----------------------------------------------------------

-- Ends at the stop point. It is the only sound file a child can open.
alter table public.stories add column kid_audio_path text;

-- Stories approved before this have no such copy, so a parent approves them again.
-- The guard asks for a signed-in parent, and here there is none.
alter table public.stories disable trigger guard_story;
update public.stories set approved_at = null, approved_by = null where approved_at is not null;
alter table public.stories enable trigger guard_story;

create function private.is_cut_path(path text, family uuid, story uuid) returns boolean
language sql immutable set search_path = '' as $$
  select path ~ ('^' || family::text || '/stories/' || story::text || '/bedtime-[0-9a-z-]{8,64}\.wav$')
$$;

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
    -- File rules trust this path, so it must never name another story's file or a child's copy.
    if new.audio_path !~ ('^' || new.family_id::text || '/stories/' || new.id::text || '/recording\.[0-9a-z]{1,8}$') then
      raise exception 'recording is in the wrong place' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.members m where m.id = new.teller_id and m.role = 'grandparent'
    ) then
      raise exception 'teller must be a grandparent' using errcode = '23514';
    end if;
  else
    if new.id <> old.id or new.family_id <> old.family_id or new.teller_id <> old.teller_id or new.audio_path <> old.audio_path then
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
    if new.approved_at is not null and new.kid_audio_path is null then
      raise exception 'approval needs a bedtime copy' using errcode = '23514';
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

-- Cards and words stop where bedtime stops. A very short last card may end up to
-- 0.1 seconds late from rounding. The same rule is in src/features/story/shape.ts.
drop policy "read with story" on public.cards;
create policy "read with story, child up to the stop point" on public.cards for select to authenticated
  using (exists (
    select 1 from public.stories s
    where s.id = cards.story_id and (
      private.my_role(s.family_id) in ('parent', 'grandparent')
      or cards.end_seconds <= s.stop_at_seconds + 0.1
    )
  ));

drop policy "read with story" on public.words;
create policy "read with story, child up to the stop point" on public.words for select to authenticated
  using (exists (
    select 1 from public.stories s
    where s.id = words.story_id and (
      private.my_role(s.family_id) in ('parent', 'grandparent')
      or coalesce(words.end_seconds, words.start_seconds) is null
      or coalesce(words.end_seconds, words.start_seconds) <= s.stop_at_seconds + 0.1
    )
  ));

-- Files ----------------------------------------------------------------------

drop policy "family reads its files" on storage.objects;
create policy "family reads its files, child only the bedtime copy" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) in ('parent', 'grandparent')
      or exists (
        select 1 from public.stories s
        where s.kid_audio_path = name
          and s.family_id = private.path_family(name)
          and s.approved_at is not null
          and s.status = 'ready'
      )
    )
  );

create policy "parent adds bedtime copies" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and private.my_role(private.path_family(name)) = 'parent'
    and exists (select 1 from public.stories s where private.is_cut_path(name, s.family_id, s.id))
  );

-- A teller may remove their own story, so they may empty its folder too.
-- Otherwise the child's copy of their voice would stay behind.
drop policy "parent or teller removes files" on storage.objects;
create policy "parent or teller removes files" on storage.objects for delete to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) = 'parent'
      or exists (
        select 1 from public.stories s
        where private.is_me(s.teller_id)
          and name like s.family_id::text || '/stories/' || s.id::text || '/%'
      )
    )
  );

-- Daily limits ---------------------------------------------------------------

-- Notes outlive the family, so deleting one does not give the day's limits back.
alter table public.usage_events
  add column owner_id uuid references auth.users (id) on delete set null,
  add column tries integer not null default 1 check (tries >= 1),
  alter column family_id drop not null,
  drop constraint usage_events_family_id_fkey,
  add constraint usage_events_family_id_fkey foreign key (family_id) references public.families (id) on delete set null;

update public.usage_events u set owner_id = f.owner_id from public.families f where f.id = u.family_id;
create index usage_owner_idx on public.usage_events (owner_id, created_at);

alter table private.limits rename column stories_per_family_per_day to stories_per_owner_per_day;
alter table private.limits add column tries_per_item integer not null default 6;

drop function public.reserve_usage(uuid, uuid, text, numeric, integer);
drop function private.reserve_usage(uuid, uuid, text, numeric, integer);

-- Speech at 49 paise a minute, 250 paise for cards and English, then 18% GST.
-- A recording of unknown length counts as the longest one, 10 minutes.
create function private.story_cost_paise(seconds numeric) returns integer
language sql immutable set search_path = '' as $$
  select ceil((coalesce(seconds, 600) / 60 * 49 + 250) * 1.18)::integer
$$;

-- Call before every paid run. The first call for an item checks the daily limits and
-- notes the cost. Later calls count one more try, up to a cap.
create function private.reserve_usage(item uuid, product_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
  noted public.usage_events;
  fam uuid;
  fam_owner uuid;
  amount numeric;
  cost integer;
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  -- One branch for each product. It finds the item, checks who is asking, and sets
  -- fam, amount and cost. Add new products here, such as a spoken question or a drawing.
  case product_name
    when 'story' then
      select s.family_id, coalesce(s.duration_seconds, 600), private.story_cost_paise(s.duration_seconds)
        into fam, amount, cost
        from public.stories s
       where s.id = item
         and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id));
    else
      raise exception 'unknown_product' using errcode = '22023';
  end case;
  if fam is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('usage', 0));
  select * into caps from private.limits;

  select * into noted from public.usage_events u where u.item_id = item and u.product = product_name;
  if noted.id is not null then
    if noted.tries >= caps.tries_per_item then
      raise exception 'limit_story' using errcode = 'P0001';
    end if;
    update public.usage_events u set tries = u.tries + 1 where u.id = noted.id;
    return;
  end if;

  select f.owner_id into fam_owner from public.families f where f.id = fam;
  if product_name = 'story' and (
    select count(*) from public.usage_events u
    where u.owner_id = fam_owner and u.product = 'story' and u.created_at >= day_start
  ) >= caps.stories_per_owner_per_day then
    raise exception 'limit_family' using errcode = 'P0001';
  end if;
  if coalesce((select sum(u.cost_paise) from public.usage_events u where u.created_at >= day_start), 0)
     + cost > caps.app_paise_per_day then
    raise exception 'limit_app' using errcode = 'P0001';
  end if;
  insert into public.usage_events (family_id, owner_id, item_id, product, units, cost_paise)
    values (fam, fam_owner, item, product_name, amount, cost);
end $$;

create function public.reserve_usage(item uuid, product_name text)
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_usage(item, product_name)
$$;

-- Grants ---------------------------------------------------------------------

revoke all on function
  public.reserve_usage(uuid, text), private.reserve_usage(uuid, text),
  private.story_cost_paise(numeric), private.is_cut_path(text, uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.reserve_usage(uuid, text), private.reserve_usage(uuid, text), private.is_cut_path(text, uuid, uuid)
to authenticated;
