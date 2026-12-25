-- Nearhome core schema: families, people, private links, stories and cards.
-- Every table is readable only by members of the same family.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.member_role as enum ('parent', 'child', 'grandparent');
create type public.story_kind as enum ('story', 'recipe');
create type public.story_status as enum ('uploading', 'uploaded', 'transcribing', 'transcribed', 'ready', 'failed');
create type public.consent_kind as enum ('recording', 'child_voice', 'child_drawing');

-- Tables ---------------------------------------------------------------------

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index families_owner_idx on public.families (owner_id);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  role public.member_role not null,
  display_name text not null check (char_length(display_name) between 1 and 40),
  -- What the child calls this person, such as Nani, Paati or Dadu.
  called_as text check (char_length(called_as) between 1 and 40),
  language text not null default 'en-IN' check (language ~ '^[a-z]{2,3}-IN$'),
  created_at timestamptz not null default now(),
  unique (family_id, user_id),
  unique (id, family_id)
);
create index members_user_idx on public.members (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  member_id uuid not null,
  -- Only a hash is kept, so a database leak does not leak working links.
  token_hash bytea not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  opened_at timestamptz,
  opened_by uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (member_id, family_id) references public.members (id, family_id) on delete cascade
);
create index invites_member_idx on public.invites (member_id, family_id);
create index invites_opened_by_idx on public.invites (opened_by);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  member_id uuid not null,
  kind public.consent_kind not null,
  given_by uuid references auth.users (id) on delete set null,
  given_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  foreign key (member_id, family_id) references public.members (id, family_id) on delete cascade,
  unique (member_id, kind)
);
create index consents_member_idx on public.consents (member_id, family_id);
create index consents_given_by_idx on public.consents (given_by);

create table public.stories (
  -- The phone picks this id, so sending the same recording twice makes one story.
  id uuid primary key,
  family_id uuid not null,
  teller_id uuid not null,
  kind public.story_kind not null default 'story',
  status public.story_status not null default 'uploading',
  language text not null check (language ~ '^[a-z]{2,3}-IN$'),
  title text check (char_length(title) <= 120),
  audio_path text not null,
  audio_type text not null,
  duration_seconds numeric(7, 2) check (duration_seconds > 0 and duration_seconds <= 620),
  -- Bedtime plays up to here. The ending stays for the call.
  stop_at_seconds numeric(7, 2) check (stop_at_seconds >= 0),
  transcript text,
  transcript_words jsonb,
  speech_job_id text,
  error_code text,
  busy_until timestamptz,
  approved_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (family_id) references public.families (id) on delete cascade,
  foreign key (teller_id, family_id) references public.members (id, family_id) on delete cascade,
  unique (id, family_id)
);
create index stories_family_idx on public.stories (family_id, created_at desc);
create index stories_teller_idx on public.stories (teller_id, family_id);
create index stories_approved_by_idx on public.stories (approved_by);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null,
  family_id uuid not null,
  position smallint not null check (position between 1 and 12),
  text_original text not null,
  text_english text,
  start_seconds numeric(7, 2) not null check (start_seconds >= 0),
  end_seconds numeric(7, 2) not null,
  check (end_seconds > start_seconds),
  foreign key (story_id, family_id) references public.stories (id, family_id) on delete cascade,
  unique (story_id, position)
);
create index cards_story_idx on public.cards (story_id, family_id);

create table public.words (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null,
  family_id uuid not null,
  position smallint not null check (position between 1 and 12),
  word text not null,
  romanised text,
  meaning text not null,
  start_seconds numeric(7, 2),
  end_seconds numeric(7, 2),
  foreign key (story_id, family_id) references public.stories (id, family_id) on delete cascade,
  unique (story_id, position)
);
create index words_story_idx on public.words (story_id, family_id);

create table public.usage_events (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  product text not null,
  units numeric not null check (units >= 0),
  cost_paise integer not null check (cost_paise >= 0),
  created_at timestamptz not null default now()
);
create index usage_family_idx on public.usage_events (family_id, created_at);
create index usage_day_idx on public.usage_events (created_at);

create table private.limits (
  only_row boolean primary key default true check (only_row),
  stories_per_family_per_day integer not null default 3,
  app_paise_per_day integer not null default 6000,
  families_per_parent integer not null default 3
);
insert into private.limits default values;

-- Who is asking --------------------------------------------------------------

-- These run as owner so that policies on members do not call themselves.
create function private.my_role(target_family uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select role from public.members
  where family_id = target_family and user_id = (select auth.uid())
$$;

create function private.is_me(target_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members
    where id = target_member and user_id = (select auth.uid())
  )
$$;

create function private.is_guest() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
$$;

-- Row level security ---------------------------------------------------------

alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.consents enable row level security;
alter table public.stories enable row level security;
alter table public.cards enable row level security;
alter table public.words enable row level security;
alter table public.usage_events enable row level security;
alter table private.limits enable row level security;

create policy "family reads its family" on public.families for select to authenticated
  using (private.my_role(id) is not null);
create policy "parent renames family" on public.families for update to authenticated
  using (private.my_role(id) = 'parent') with check (private.my_role(id) = 'parent');
create policy "owner deletes family" on public.families for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "family reads its people" on public.members for select to authenticated
  using (private.my_role(family_id) is not null);
create policy "parent edits people" on public.members for update to authenticated
  using (private.my_role(family_id) = 'parent') with check (private.my_role(family_id) = 'parent');

create policy "parent reads links" on public.invites for select to authenticated
  using (private.my_role(family_id) = 'parent');

create policy "family reads consents" on public.consents for select to authenticated
  using (private.my_role(family_id) is not null);

create policy "family reads stories, child only approved" on public.stories for select to authenticated
  using (
    case private.my_role(family_id)
      when 'parent' then true
      when 'grandparent' then true
      when 'child' then approved_at is not null and status = 'ready'
      else false
    end
  );
create policy "parent or teller starts a story" on public.stories for insert to authenticated
  with check (private.my_role(family_id) = 'parent' or (private.my_role(family_id) = 'grandparent' and private.is_me(teller_id)));
create policy "parent or teller updates a story" on public.stories for update to authenticated
  using (private.my_role(family_id) = 'parent' or (private.my_role(family_id) = 'grandparent' and private.is_me(teller_id)))
  with check (private.my_role(family_id) = 'parent' or (private.my_role(family_id) = 'grandparent' and private.is_me(teller_id)));
create policy "parent or teller deletes a story" on public.stories for delete to authenticated
  using (private.my_role(family_id) = 'parent' or (private.my_role(family_id) = 'grandparent' and private.is_me(teller_id)));

-- Cards and words follow their story: whoever can read or change it, can read or change them.
create policy "read with story" on public.cards for select to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id));
create policy "add with story" on public.cards for insert to authenticated
  with check (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));
create policy "remove with story" on public.cards for delete to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));

create policy "read with story" on public.words for select to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id));
create policy "add with story" on public.words for insert to authenticated
  with check (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));
create policy "remove with story" on public.words for delete to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))));

create policy "parent reads usage" on public.usage_events for select to authenticated
  using (private.my_role(family_id) = 'parent');

-- Rules a policy cannot express ----------------------------------------------

create function private.guard_story() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.approved_at := null;
    new.approved_by := null;
    if not exists (
      select 1 from public.members m where m.id = new.teller_id and m.role = 'grandparent'
    ) then
      raise exception 'teller must be a grandparent' using errcode = '23514';
    end if;
  else
    if new.family_id <> old.family_id or new.teller_id <> old.teller_id or new.audio_path <> old.audio_path then
      raise exception 'story cannot move' using errcode = '42501';
    end if;
    if (new.approved_at is distinct from old.approved_at or new.stop_at_seconds is distinct from old.stop_at_seconds and old.approved_at is not null)
       and private.my_role(old.family_id) is distinct from 'parent' then
      raise exception 'only a parent approves' using errcode = '42501';
    end if;
    if new.approved_at is not null and new.status <> 'ready' then
      raise exception 'story is not ready' using errcode = '23514';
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

create trigger guard_story before insert or update on public.stories
  for each row execute function private.guard_story();

create function private.guard_member() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.family_id <> old.family_id or new.role <> old.role then
    raise exception 'role and family are fixed' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger guard_member before update on public.members
  for each row execute function private.guard_member();

-- Actions --------------------------------------------------------------------

create function private.create_family(
  family_name text, parent_name text,
  child_name text,
  elder_name text, elder_called_as text, elder_language text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_family uuid;
begin
  if me is null or private.is_guest() then
    raise exception 'parent account needed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from public.families where owner_id = me)
     >= (select families_per_parent from private.limits) then
    raise exception 'too_many_families' using errcode = 'P0001';
  end if;
  insert into public.families (name, owner_id) values (family_name, me) returning id into new_family;
  insert into public.members (family_id, user_id, role, display_name) values (new_family, me, 'parent', parent_name);
  insert into public.members (family_id, role, display_name) values (new_family, 'child', child_name);
  insert into public.members (family_id, role, display_name, called_as, language)
    values (new_family, 'grandparent', elder_name, elder_called_as, elder_language);
  return new_family;
end $$;

create function private.create_invite(target_member uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  target public.members;
  token text := replace(gen_random_uuid()::text, '-', '');
begin
  select * into target from public.members where id = target_member;
  if target.id is null or private.my_role(target.family_id) is distinct from 'parent' or target.role = 'parent' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- A new link replaces the old one.
  update public.invites set cancelled_at = now()
    where member_id = target.id and cancelled_at is null;
  insert into public.invites (family_id, member_id, token_hash)
    values (target.family_id, target.id, sha256(convert_to(token, 'UTF8')));
  return token;
end $$;

create function private.peek_invite(token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', m.display_name, 'called_as', m.called_as, 'role', m.role, 'language', m.language,
    'child_name', (select c.display_name from public.members c
                   where c.family_id = m.family_id and c.role = 'child' order by c.created_at limit 1)
  )
  from public.invites i join public.members m on m.id = i.member_id
  where i.token_hash = sha256(convert_to(token, 'UTF8'))
    and i.cancelled_at is null
    and (i.expires_at > now() or i.opened_by = (select auth.uid()))
$$;

create function private.accept_invite(token text) returns public.member_role
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  link public.invites;
  person public.members;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select * into link from public.invites
    where token_hash = sha256(convert_to(token, 'UTF8')) for update;
  if link.id is null or link.cancelled_at is not null then
    raise exception 'link_not_valid' using errcode = 'P0001';
  end if;
  select * into person from public.members where id = link.member_id;
  if link.opened_by = me and person.user_id = me then
    return person.role;
  end if;
  if link.opened_at is not null then
    raise exception 'link_already_used' using errcode = 'P0001';
  end if;
  if link.expires_at <= now() then
    raise exception 'link_expired' using errcode = 'P0001';
  end if;
  if private.my_role(link.family_id) is not null then
    raise exception 'already_in_family' using errcode = 'P0001';
  end if;
  update public.members set user_id = me where id = link.member_id;
  update public.invites set opened_at = now(), opened_by = me where id = link.id;
  if person.role = 'grandparent' then
    insert into public.consents (family_id, member_id, kind, given_by)
      values (link.family_id, link.member_id, 'recording', me)
      on conflict (member_id, kind) do update set given_at = now(), given_by = me, withdrawn_at = null;
  end if;
  return person.role;
end $$;

-- Stops double work when two phones watch the same story.
create function public.claim_story(target_story uuid, for_seconds integer default 120)
returns setof public.stories
language sql security invoker set search_path = '' as $$
  update public.stories
     set busy_until = now() + make_interval(secs => least(greatest(for_seconds, 5), 300))
   where id = target_story and (busy_until is null or busy_until < now())
  returning *
$$;

create function public.save_story_cards(
  target_story uuid, story_title text, stop_at numeric, card_rows jsonb, word_rows jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  fam uuid;
begin
  select family_id into strict fam from public.stories where id = target_story;
  delete from public.cards where story_id = target_story;
  delete from public.words where story_id = target_story;
  insert into public.cards (story_id, family_id, position, text_original, text_english, start_seconds, end_seconds)
    select target_story, fam, r.position, r.text_original, r.text_english, r.start_seconds, r.end_seconds
    from jsonb_to_recordset(card_rows) as r(position smallint, text_original text, text_english text, start_seconds numeric, end_seconds numeric);
  insert into public.words (story_id, family_id, position, word, romanised, meaning, start_seconds, end_seconds)
    select target_story, fam, r.position, r.word, r.romanised, r.meaning, r.start_seconds, r.end_seconds
    from jsonb_to_recordset(word_rows) as r(position smallint, word text, romanised text, meaning text, start_seconds numeric, end_seconds numeric);
  update public.stories
     set title = story_title, stop_at_seconds = stop_at, status = 'ready', error_code = null, busy_until = null
   where id = target_story;
end $$;

-- Checks daily limits and notes the cost in one step, before money is spent.
create function private.reserve_usage(target_family uuid, product text, units numeric, cost_paise integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if private.my_role(target_family) is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if units < 0 or cost_paise < 0 then
    raise exception 'bad amount' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('usage', 0));
  select * into caps from private.limits;
  if reserve_usage.product = 'story' and (
    select count(*) from public.usage_events u
    where u.family_id = target_family and u.product = 'story' and u.created_at >= day_start
  ) >= caps.stories_per_family_per_day then
    raise exception 'limit_family' using errcode = 'P0001';
  end if;
  if coalesce((select sum(u.cost_paise) from public.usage_events u where u.created_at >= day_start), 0)
     + reserve_usage.cost_paise > caps.app_paise_per_day then
    raise exception 'limit_app' using errcode = 'P0001';
  end if;
  insert into public.usage_events (family_id, product, units, cost_paise)
    values (target_family, reserve_usage.product, reserve_usage.units, reserve_usage.cost_paise);
end $$;

-- Thin public doors. The work and the checks stay in the private schema.
create function public.create_family(family_name text, parent_name text, child_name text, elder_name text, elder_called_as text, elder_language text)
returns uuid language sql security invoker set search_path = '' as $$
  select private.create_family(family_name, parent_name, child_name, elder_name, elder_called_as, elder_language)
$$;
create function public.create_invite(target_member uuid)
returns text language sql security invoker set search_path = '' as $$ select private.create_invite(target_member) $$;
create function public.peek_invite(token text)
returns jsonb language sql stable security invoker set search_path = '' as $$ select private.peek_invite(token) $$;
create function public.accept_invite(token text)
returns public.member_role language sql security invoker set search_path = '' as $$ select private.accept_invite(token) $$;
create function public.reserve_usage(target_family uuid, product text, units numeric, cost_paise integer)
returns void language sql security invoker set search_path = '' as $$ select private.reserve_usage(target_family, product, units, cost_paise) $$;

-- Files ----------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('family', 'family', false, 26214400, array['audio/*', 'image/*']);

-- Paths look like <family id>/stories/<story id>/recording.<ext>
create function private.path_family(path text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then split_part(path, '/', 1)::uuid end
$$;

create policy "family reads its files" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) in ('parent', 'grandparent')
      or exists (select 1 from public.stories s where s.audio_path = name)
    )
  );
create policy "family adds recordings" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and private.my_role(private.path_family(name)) in ('parent', 'grandparent')
    and exists (select 1 from public.stories s where s.audio_path = name)
  );
create policy "parent or teller removes files" on storage.objects for delete to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) = 'parent'
      or exists (select 1 from public.stories s where s.audio_path = name and private.is_me(s.teller_id))
    )
  );

-- Grants ---------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;
revoke all on all functions in schema private from public, anon;

grant select on public.families, public.members, public.invites, public.consents, public.stories,
  public.cards, public.words, public.usage_events to authenticated;
grant update (name), delete on public.families to authenticated;
grant update (display_name, called_as, language) on public.members to authenticated;
grant insert, delete on public.stories, public.cards, public.words to authenticated;
grant update on public.stories to authenticated;

grant execute on all functions in schema public to authenticated;
grant execute on function
  private.my_role(uuid), private.is_me(uuid), private.is_guest(), private.path_family(text),
  private.create_family(text, text, text, text, text, text), private.create_invite(uuid),
  private.peek_invite(text), private.accept_invite(text), private.reserve_usage(uuid, text, numeric, integer)
to authenticated;

-- A person opening a link is not signed in yet, so this one read is open.
-- It needs the full secret token and returns first names only.
grant usage on schema private to anon;
grant execute on function public.peek_invite(text), private.peek_invite(text) to anon;
