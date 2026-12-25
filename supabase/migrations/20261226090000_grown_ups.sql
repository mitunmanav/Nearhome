-- "For grown-ups": a grandparent leaves their busy son or daughter a short teaser that stops before
-- the best part, and the parent calls to hear the rest, now or at a time that suits the grandparent.

-- Kept apart from stories, because stories carry the child's rules: approval, bedtime copy, cards.
-- No policy here names a child, so a child reads, adds and removes nothing.

-- At most 5 teasers a day for one grandparent.
alter table private.limits add column teasers_per_teller_per_day integer not null default 5;

-- Teasers -------------------------------------------------------------------

create table public.teasers (
  -- The phone picks this id, so sending the same teaser twice makes one.
  id uuid primary key,
  family_id uuid not null,
  teller_id uuid not null,
  audio_path text not null unique,
  audio_type text not null check (audio_type ~ '^audio/[0-9a-z.+-]{1,30}$'),
  -- 20 seconds, and a little room for how phones measure.
  duration_seconds numeric(5, 2) not null check (duration_seconds > 0 and duration_seconds <= 21),
  sent_at timestamptz not null default now(),
  -- When a parent heard it to the end.
  heard_at timestamptz,
  -- File rules trust this path, so it can only be this teaser's own place.
  constraint teasers_audio_path_check check (audio_path ~ ('^' || family_id::text || '/teasers/' || id::text || '\.[0-9a-z]{1,8}$')),
  unique (id, family_id),
  foreign key (teller_id, family_id) references public.members (id, family_id) on delete cascade
);
create index teasers_teller_idx on public.teasers (teller_id, family_id);
create index teasers_family_idx on public.teasers (family_id, sent_at desc);

alter table public.teasers enable row level security;

-- Only a grandparent, as themself, and only while they may be called.
create function private.may_tease(target_teller uuid, target_family uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.my_role(target_family) = 'grandparent' and private.is_me(target_teller) and exists (
    select 1 from public.members
    where id = target_teller and family_id = target_family and role = 'grandparent' and not calls_off
  )
$$;

create policy "parents and the teller read teasers" on public.teasers for select to authenticated
  using (private.my_role(family_id) = 'parent' or private.is_me(teller_id));
create policy "grandparent adds a teaser" on public.teasers for insert to authenticated
  with check (private.may_tease(teller_id, family_id));
create policy "parent marks a teaser heard" on public.teasers for update to authenticated
  using (private.my_role(family_id) = 'parent') with check (private.my_role(family_id) = 'parent');
create policy "teller or parent removes a teaser" on public.teasers for delete to authenticated
  using (private.my_role(family_id) = 'parent' or private.is_me(teller_id));

-- Counts after each new row, under a lock, so two phones take turns. It runs after the policies,
-- so an outsider learns nothing from it.
create function private.cap_teasers() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  perform pg_advisory_xact_lock(hashtextextended('teasers ' || new.teller_id::text, 0));
  if (select count(*) from public.teasers t where t.teller_id = new.teller_id and t.sent_at >= day_start)
     > (select teasers_per_teller_per_day from private.limits) then
    raise exception 'too_many_teasers' using errcode = 'P0001';
  end if;
  return null;
end $$;

create trigger cap_teasers after insert on public.teasers
  for each row execute function private.cap_teasers();

-- Call plans -----------------------------------------------------------------

create table public.call_plans (
  -- The phone picks this id, so a tap that is sent twice makes one plan.
  id uuid primary key,
  family_id uuid not null,
  elder_id uuid not null,
  caller_id uuid not null,
  -- One moment in time. Each phone shows it in its own time zone.
  call_at timestamptz not null,
  teaser_id uuid,
  made_at timestamptz not null default now(),
  cancelled_at timestamptz,
  foreign key (elder_id, family_id) references public.members (id, family_id) on delete cascade,
  foreign key (caller_id, family_id) references public.members (id, family_id) on delete cascade,
  foreign key (teaser_id, family_id) references public.teasers (id, family_id) on delete set null (teaser_id)
);
create index call_plans_elder_idx on public.call_plans (elder_id, family_id);
create index call_plans_caller_idx on public.call_plans (caller_id, family_id);
create index call_plans_teaser_idx on public.call_plans (teaser_id, family_id);

alter table public.call_plans enable row level security;

-- A parent, as themself, for a grandparent who may be called, within the next two weeks. A teaser
-- named in it must be from that same grandparent.
create function private.may_plan(target_family uuid, target_elder uuid, target_caller uuid, target_time timestamptz, target_teaser uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_role(target_family) = 'parent'
    and private.is_me(target_caller)
    and target_time between now() - interval '1 hour' and now() + interval '14 days'
    and exists (
      select 1 from public.members
      where id = target_elder and family_id = target_family and role = 'grandparent' and not calls_off
    )
    and (target_teaser is null or exists (
      select 1 from public.teasers where id = target_teaser and teller_id = target_elder
    ))
$$;

create policy "parents and that grandparent read call plans" on public.call_plans for select to authenticated
  using (private.my_role(family_id) = 'parent' or private.is_me(elder_id));
create policy "parent makes a call plan" on public.call_plans for insert to authenticated
  with check (private.may_plan(family_id, elder_id, caller_id, call_at, teaser_id));
-- Only the time it was cancelled can change, see the grants.
create policy "parent cancels a call plan" on public.call_plans for update to authenticated
  using (private.my_role(family_id) = 'parent') with check (private.my_role(family_id) = 'parent');

-- Good times -----------------------------------------------------------------

create table public.good_times (
  member_id uuid primary key,
  family_id uuid not null,
  -- Parts of the grandparent's day. Empty means "any of them".
  parts text[] not null default '{}' check (parts <@ array['morning', 'afternoon', 'evening']::text[]),
  -- The grandparent's own time zone, so that "evening" is their evening, also for a family abroad.
  time_zone text not null default 'Asia/Kolkata' check (time_zone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$' and length(time_zone) <= 40),
  foreign key (member_id, family_id) references public.members (id, family_id) on delete cascade
);
create index good_times_member_idx on public.good_times (member_id, family_id);

alter table public.good_times enable row level security;

-- That grandparent, or a parent of the family.
create function private.may_set_times(target_member uuid, target_family uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (private.my_role(target_family) = 'parent' or private.is_me(target_member)) and exists (
    select 1 from public.members
    where id = target_member and family_id = target_family and role = 'grandparent'
  )
$$;

create policy "parents and that grandparent read good times" on public.good_times for select to authenticated
  using (private.my_role(family_id) = 'parent' or private.is_me(member_id));
create policy "grandparent or parent adds good times" on public.good_times for insert to authenticated
  with check (private.may_set_times(member_id, family_id));
create policy "grandparent or parent changes good times" on public.good_times for update to authenticated
  using (private.may_set_times(member_id, family_id)) with check (private.may_set_times(member_id, family_id));

-- Files ----------------------------------------------------------------------

-- As before, with one change: a grandparent no longer opens what lies under <family>/teasers/.
-- A teaser opens for parents, who read every file of the family, and for its own teller, through
-- the row they can read. No clause here can name a teaser's file for a child: stories, drawings and
-- questions all keep their files under <family>/stories/.
drop policy "family reads its files, child only what is approved" on storage.objects;
create policy "family reads its files, child only what is approved" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) = 'parent'
      or (
        private.my_role(private.path_family(name)) = 'grandparent'
        and private.voice_open(name)
        and split_part(name, '/', 2) <> 'teasers'
      )
      or exists (select 1 from public.teasers t where t.audio_path = objects.name and private.is_me(t.teller_id))
      or exists (
        select 1 from public.stories s
        where (s.kid_audio_path = objects.name or s.photo_path = objects.name)
          and s.family_id = private.path_family(objects.name)
          and s.approved_at is not null
          and s.status = 'ready'
      )
      or exists (select 1 from public.drawings d where d.file_path = objects.name)
      or (
        private.voice_open(name)
        and exists (select 1 from public.questions q where q.voice_path = objects.name and private.is_me(q.asker_id))
      )
    )
  );

-- Row first, then file: only the one file that the teller's own row names. There is no policy for
-- updates, so nobody can put another sound in its place.
create policy "teller adds the sound of their teaser" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1 from public.teasers t
      where t.audio_path = objects.name
        and private.my_role(t.family_id) = 'grandparent'
        and private.is_me(t.teller_id)
    )
  );

-- Parents remove any file already, through "parent or teller removes files". The teller removes
-- their own teaser's file, before its row.
create policy "teller removes the sound of their teaser" on storage.objects for delete to authenticated
  using (
    bucket_id = 'family'
    and exists (select 1 from public.teasers t where t.audio_path = objects.name and private.is_me(t.teller_id))
  );

-- Grants ---------------------------------------------------------------------

revoke all on public.teasers, public.call_plans, public.good_times from anon, authenticated;
-- Not the times. The database sets them.
grant select, delete on public.teasers to authenticated;
grant insert (id, family_id, teller_id, audio_path, audio_type, duration_seconds), update (heard_at) on public.teasers to authenticated;
grant select on public.call_plans to authenticated;
grant insert (id, family_id, elder_id, caller_id, call_at, teaser_id), update (cancelled_at) on public.call_plans to authenticated;
grant select on public.good_times to authenticated;
-- An upsert writes every column it sends, so the keys are in the update grant too. The policy keeps them in place.
grant insert (member_id, family_id, parts, time_zone), update (member_id, family_id, parts, time_zone) on public.good_times to authenticated;

revoke all on function
  private.may_tease(uuid, uuid), private.cap_teasers(),
  private.may_plan(uuid, uuid, uuid, timestamptz, uuid), private.may_set_times(uuid, uuid)
from public, anon, authenticated;
-- The rules above ask these in the name of the signed-in person.
grant execute on function
  private.may_tease(uuid, uuid), private.may_plan(uuid, uuid, uuid, timestamptz, uuid), private.may_set_times(uuid, uuid)
to authenticated;
