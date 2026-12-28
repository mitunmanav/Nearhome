-- Calls with Asha, the phone helper. Anybody may ring her number. Nearhome rings nobody.
-- She may connect a grandparent with the family's phone, but only when a parent, that phone and the
-- grandparent have each said yes. Nothing here can write the first yes of a phone yet, so nobody is connected.
-- Only our server can use the phone_ functions, because each of them asks for the server's gate first.
-- Without the gate nobody learns anything here, not even that a call exists.

alter table private.limits
  add column phone_paise_per_day integer not null default 10000 check (phone_paise_per_day >= 0),
  add column phone_calls_per_number_per_day integer not null default 6 check (phone_calls_per_number_per_day >= 1),
  -- In 10 minutes.
  add column phone_burst_calls integer not null default 3 check (phone_burst_calls >= 1),
  -- What calls leave alone, so that story cards never wait because of them: a part of the app's day
  -- beside the visitors' pot, and a part of the lasting budget.
  add column cards_kept_paise_per_day integer not null default 2500 check (cards_kept_paise_per_day >= 0),
  add column cards_kept_paise integer not null default 50000 check (cards_kept_paise >= 0),
  add column connected_calls_per_family_per_day integer not null default 2 check (connected_calls_per_family_per_day >= 0);

-- A parent's yes to connected and recorded calls. Kept like every other yes, with its time.
alter type public.consent_kind add value 'connected_calls';

-- When this phone said yes to Asha, and when it said yes to calls that are recorded. Nobody can write
-- them by hand, because the grants on this table name the columns that a parent may write.
-- agreed_key is the code of the number that said it.
alter table public.elder_phones
  add column agreed_at timestamptz,
  add column agreed_key text,
  add column recorded_at timestamptz;
revoke select on public.elder_phones from authenticated;
grant select (member_id, family_id, number, added_at, agreed_at, recorded_at) on public.elder_phones to authenticated;

-- The family's own phone, for calls that Asha connects. One for each family, and only parents see it.
create table public.family_phones (
  family_id uuid primary key references public.families (id) on delete cascade,
  number text not null check (number ~ '^\+91[1-9][0-9]{9}$'),
  added_at timestamptz not null default now(),
  agreed_at timestamptz,
  agreed_key text
);
alter table public.family_phones enable row level security;
create policy "parent reads the family's phone" on public.family_phones for select to authenticated
  using (private.my_role(family_id) = 'parent');
create policy "parent adds the family's phone" on public.family_phones for insert to authenticated
  with check (private.my_role(family_id) = 'parent');
create policy "parent changes the family's phone" on public.family_phones for update to authenticated
  using (private.my_role(family_id) = 'parent') with check (private.my_role(family_id) = 'parent');
create policy "parent removes the family's phone" on public.family_phones for delete to authenticated
  using (private.my_role(family_id) = 'parent');
revoke all on public.family_phones from anon, authenticated;
grant select (family_id, number, added_at, agreed_at), delete on public.family_phones to authenticated;
grant insert (family_id, number), update (family_id, number) on public.family_phones to authenticated;

-- A new number, or a number that moves to somebody else, has said nothing yet.
create function private.forget_phone_yes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (to_jsonb(new) - array['added_at', 'agreed_at', 'agreed_key', 'recorded_at'])
     is distinct from (to_jsonb(old) - array['added_at', 'agreed_at', 'agreed_key', 'recorded_at']) then
    new.agreed_at := null;
    new.agreed_key := null;
    if tg_table_name = 'elder_phones' then new.recorded_at := null; end if;
    new.added_at := now();
  end if;
  return new;
end $$;
create trigger elder_phone_forgets before insert or update on public.elder_phones
  for each row execute function private.forget_phone_yes();
create trigger family_phone_forgets before insert or update on public.family_phones
  for each row execute function private.forget_phone_yes();

-- One row for each call. No number and no words: number_key is a code that only our server can make.
create table private.phone_calls (
  id uuid primary key default gen_random_uuid(),
  way text not null check (way in ('in', 'out')),
  number_key text not null,
  family_id uuid references public.families (id) on delete set null,
  member_id uuid references public.members (id) on delete set null,
  story_id uuid references public.stories (id) on delete set null,
  mode text not null,
  state text not null default 'open' check (state in ('open', 'talked', 'no_answer', 'failed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  seconds integer check (seconds >= 0),
  usage_id bigint references public.usage_events (id) on delete set null,
  -- For a call that Asha may connect: the code of the family's phone, when it was connected, and what was noted for it.
  connect_key text,
  connected_at timestamptz,
  connect_usage_id bigint references public.usage_events (id) on delete set null
);
create index phone_calls_family_idx on private.phone_calls (family_id, connected_at);
create index phone_calls_connect_usage_idx on private.phone_calls (connect_usage_id);
create index phone_calls_number_idx on private.phone_calls (number_key, started_at);
create index phone_calls_day_idx on private.phone_calls (started_at);
create index phone_calls_member_idx on private.phone_calls (member_id);
create index phone_calls_story_idx on private.phone_calls (story_id);
create index phone_calls_usage_idx on private.phone_calls (usage_id);

-- The phones that said "stop".
create table private.phone_never (
  number_key text primary key,
  at timestamptz not null default now()
);

alter table private.phone_calls enable row level security;
alter table private.phone_never enable row level security;
revoke all on private.phone_calls, private.phone_never from public, anon, authenticated;

-- ₹3.90 for each started minute, plus 18% tax, rounded up to a whole paisa.
create function private.phone_cost_paise(minutes integer) returns integer
language sql immutable set search_path = '' as $$ select ceil(minutes * 390 * 1.18)::integer $$;

-- ₹0.40 for the line and ₹0.80 for forwarding, for each minute of a connected call, plus 18% tax.
create function private.connect_cost_paise(minutes integer) returns integer
language sql immutable set search_path = '' as $$ select ceil(minutes * 120 * 1.18)::integer $$;

-- The hour in India. A function of its own, so that a test can set the clock.
create function private.phone_hour() returns integer
language sql stable set search_path = '' as $$ select extract(hour from now() at time zone 'Asia/Kolkata')::integer $$;

-- Notes what a call may cost, or answers null when one of the pots is empty. Its caller holds the lock.
-- Calls never touch what is kept for story cards: neither the visitors' pot and the kept part of the app's
-- day, whoever comes first, nor the kept part of the budget.
create function private.phone_reserve(minutes integer, v_cost integer) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_by_phone bigint;
  v_by_all bigint;
  v_by_budget bigint;
  v_id bigint;
begin
  select * into v_caps from private.limits;
  select coalesce(sum(u.cost_paise) filter (where u.product = 'phone'), 0), coalesce(sum(u.cost_paise), 0)
    into v_by_phone, v_by_all
    from public.usage_events u where u.created_at >= v_day_start;
  select coalesce(sum(u.cost_paise), 0) into v_by_budget
    from public.usage_events u where u.created_at >= v_caps.budget_from;
  if v_by_phone + v_cost > least(v_caps.phone_paise_per_day, v_caps.app_paise_per_day - v_caps.visitor_paise_per_day - v_caps.cards_kept_paise_per_day)
     or v_by_all + v_cost > v_caps.app_paise_per_day
     or v_by_budget + v_cost > v_caps.budget_paise - v_caps.cards_kept_paise then
    return null;
  end if;
  insert into public.usage_events (item_id, product, units, cost_paise)
    values (gen_random_uuid(), 'phone', minutes, v_cost) returning id into v_id;
  return v_id;
end $$;

-- The family's phone for one grandparent, if Asha may connect them now, or nothing. Every yes is checked
-- here and nowhere else: the parent's, the one of the family's phone, the grandparent's own, and the
-- grandparent's to recorded calls. With before_recorded, only that last one may still be missing.
create function private.connect_to(elder uuid, before_recorded boolean, this_call uuid) returns public.family_phones
language plpgsql stable security definer set search_path = '' as $$
declare
  v_found public.family_phones;
  v_most integer;
begin
  if private.phone_hour() not between 9 and 19 then return null; end if;
  select l.connected_calls_per_family_per_day into v_most from private.limits l;
  select f.* into v_found
    from public.members m
    join public.elder_phones e on e.member_id = m.id
    join public.family_phones f on f.family_id = m.family_id
   where m.id = elder and m.role = 'grandparent' and not m.calls_off
     and e.agreed_at is not null and e.agreed_key is not null
     and (e.recorded_at is not null or before_recorded)
     and f.agreed_at is not null and f.agreed_key is not null
     and f.number <> e.number and f.agreed_key <> e.agreed_key
     and not exists (select 1 from private.phone_never n where n.number_key in (e.agreed_key, f.agreed_key))
     and exists (
       select 1 from public.consents c join public.members p on p.id = c.member_id
        where c.family_id = m.family_id and c.kind = 'connected_calls' and c.withdrawn_at is null and p.role = 'parent'
     )
     and (select count(*) from private.phone_calls c
           where c.family_id = m.family_id and c.connected_at > now() - interval '24 hours' and c.id is distinct from this_call) < v_most;
  return v_found;
end $$;

-- Somebody rings our number. A grandparent's phone that said yes hears what waits for them. Everybody else
-- hears the sample story. A number that rang too often, or an empty pot, hears that the lines are busy.
-- A caller who hides their number shares one key with all others who do.
-- connect says in which calls Asha may connect: 'off', 'in' for calls that come in, or 'both'.
-- connect_to is the one place where a number leaves the database, and only with every yes.
create function private.phone_start(gate text, number text, number_key text, call uuid, connect text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_key text := case when number_key ~ '^[0-9a-f]{64}$' then number_key else 'hidden' end;
  v_times integer := case when number_key ~ '^[0-9a-f]{64}$' then 1 else 10 end;
  v_mode text := 'demo';
  v_usage bigint;
  v_id uuid;
  v_words jsonb := '{"child": "Meera", "teller": "Nani", "language": "hi-IN", "story": "The thirsty crow", "connect": "", "connect_to": ""}';
  v_elder public.members;
  v_story uuid;
  v_title text;
  v_child text;
  v_to public.family_phones;
begin
  if not private.gate_ok(gate) then raise exception 'not allowed' using errcode = '42501'; end if;
  -- The same lock as reserve_usage and reserve_visit, so all totals agree and two calls take turns.
  perform pg_advisory_xact_lock(hashtextextended('usage', 0));
  select * into v_caps from private.limits;

  delete from private.phone_calls where ctid in (
    select c.ctid from private.phone_calls c where c.started_at < now() - interval '30 days' limit 200
  );

  if (select count(*) from private.phone_calls c
       where c.number_key = v_key and c.way = 'in' and c.started_at > now() - interval '10 minutes') >= v_caps.phone_burst_calls * v_times
     or (select count(*) from private.phone_calls c
       where c.number_key = v_key and c.way = 'in' and c.started_at > now() - interval '24 hours') >= v_caps.phone_calls_per_number_per_day * v_times then
    v_mode := 'busy';
  else
    v_usage := private.phone_reserve(3, private.phone_cost_paise(3));
    if v_usage is null then v_mode := 'busy'; end if;
  end if;
  if v_mode = 'busy' then v_usage := private.phone_reserve(1, private.phone_cost_paise(1)); end if;

  -- Only a phone that said yes itself, with number and key both the same, hears anything about a family.
  -- In several families, the one whose question waits longest comes first, then the newest yes.
  if v_mode = 'demo' and v_key <> 'hidden' then
    select m.* into v_elder
      from public.elder_phones e join public.members m on m.id = e.member_id
     where e.number = phone_start.number and e.agreed_key = v_key and e.agreed_at is not null and not m.calls_off
       and not exists (select 1 from private.phone_never n where n.number_key = v_key)
     order by (select min(q.asked_at) from public.questions q join public.stories s on s.id = q.story_id
                where s.teller_id = m.id and q.heard_at is null and s.approved_at is not null and s.status = 'ready') nulls last,
              e.agreed_at desc
     limit 1;
  end if;
  if v_elder.id is not null then
    v_mode := 'hello';
    select s.id, coalesce(nullif(btrim(s.title), ''), 'A new story'), case when a.role = 'child' then a.display_name end
      into v_story, v_title, v_child
      from public.questions q
      join public.stories s on s.id = q.story_id
      join public.members a on a.id = q.asker_id
     where s.teller_id = v_elder.id and q.heard_at is null and s.approved_at is not null and s.status = 'ready'
     order by q.asked_at limit 1;
    if v_story is not null then v_mode := 'question'; end if;
    if v_child is null then
      select c.display_name into v_child from public.members c
       where c.family_id = v_elder.family_id and c.role = 'child' order by c.created_at, c.id limit 1;
    end if;
    v_words := v_words || jsonb_build_object('child', coalesce(v_child, 'The child'), 'teller', coalesce(v_elder.called_as, v_elder.display_name),
      'language', v_elder.language, 'story', coalesce(v_title, ''));
    if connect in ('in', 'both') then
      v_to := private.connect_to(v_elder.id, false, null);
      if v_to.number is not null then
        v_words := v_words || jsonb_build_object('connect', 'ready', 'connect_to', v_to.number);
      elsif (private.connect_to(v_elder.id, true, null)).number is not null then
        v_words := v_words || '{"connect": "ask"}';
      end if;
    end if;
  end if;

  insert into private.phone_calls (way, number_key, mode, usage_id, family_id, member_id, story_id, connect_key)
    values ('in', v_key, v_mode, v_usage, v_elder.family_id, v_elder.id, v_story, v_to.agreed_key) returning id into v_id;
  return v_words || jsonb_build_object('mode', v_mode, 'call_id', v_id);
end $$;

-- What the caller said, while the call is open. True means that it counts.
-- 'stop': no yes of this phone counts any more, in any family. It goes by the phone that the call belongs to,
--   whatever number comes with the answer, so it can't get lost and can't silence somebody else's phone.
-- 'recorded': a grandparent's phone that said yes before says yes to recorded calls too.
-- 'connect': asked right before Asha connects. Every yes is checked again, and the cost is noted first.
-- 'yes': changes nothing yet, because nothing here writes the first yes of a phone.
create function private.phone_answer(gate text, number_key text, call uuid, answer text, connect text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_call private.phone_calls;
  v_to public.family_phones;
  v_usage bigint;
begin
  if not private.gate_ok(gate) then raise exception 'not allowed' using errcode = '42501'; end if;
  -- The lock comes before the row, as in phone_start.
  if answer = 'connect' then perform pg_advisory_xact_lock(hashtextextended('usage', 0)); end if;
  select * into v_call from private.phone_calls c where c.id = call and c.state = 'open' for update;
  if v_call.id is null then return false; end if;

  if answer = 'stop' then
    -- One "stop" must not count for everybody who hides their number. A hidden number has said no yes.
    if v_call.number_key <> 'hidden' then
      insert into private.phone_never as n (number_key) values (v_call.number_key) on conflict do nothing;
      update public.elder_phones e set agreed_at = null, agreed_key = null, recorded_at = null where e.agreed_key = v_call.number_key;
      update public.family_phones f set agreed_at = null, agreed_key = null where f.agreed_key = v_call.number_key;
    end if;
    return true;
  end if;
  if answer = 'no' then return true; end if;

  -- The rest is only for the phone that made this call, and for the grandparent whose phone it is.
  if v_call.number_key is distinct from phone_answer.number_key or v_call.member_id is null or v_call.mode not in ('question', 'hello') then
    return false;
  end if;
  if answer = 'recorded' then
    update public.elder_phones e set recorded_at = coalesce(e.recorded_at, now())
     where e.member_id = v_call.member_id and e.agreed_at is not null and e.agreed_key = v_call.number_key;
    return found;
  end if;
  if answer = 'connect' then
    if (connect = 'both' or (connect = 'in' and v_call.way = 'in')) is not true or v_call.connect_key is null then return false; end if;
    if not exists (select 1 from public.elder_phones e where e.member_id = v_call.member_id and e.agreed_key = v_call.number_key) then return false; end if;
    v_to := private.connect_to(v_call.member_id, false, v_call.id);
    if v_to.agreed_key is distinct from v_call.connect_key then return false; end if;
    -- The same answer can come twice when a reply was lost. It is one call and one cost.
    if v_call.connected_at is not null then return true; end if;
    v_usage := private.phone_reserve(15, private.connect_cost_paise(15));
    if v_usage is null then return false; end if;
    update private.phone_calls c set connected_at = now(), connect_usage_id = v_usage where c.id = v_call.id;
    return true;
  end if;
  return false;
end $$;

-- Closes a call once, and corrects its cost to the started minutes: at least one, and never more than was noted.
-- When nobody knows how long it was, the noted cost stays. A call that never reached anybody costs nothing.
-- What was noted for connecting stays, because nothing tells how long two people talked.
-- A question counts as heard once the grandparent was on the line for 15 seconds.
create function private.phone_end(gate text, call uuid, seconds integer, state text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_call private.phone_calls;
  v_minutes integer;
begin
  if not private.gate_ok(gate) then raise exception 'not allowed' using errcode = '42501'; end if;
  if state is null or state not in ('talked', 'no_answer', 'failed') or seconds < 0 then
    raise exception 'unknown_state' using errcode = '22023';
  end if;
  select * into v_call from private.phone_calls c where c.id = call and c.state = 'open' for update;
  if v_call.id is null then return; end if;

  update private.phone_calls c set state = phone_end.state, seconds = phone_end.seconds, ended_at = now() where c.id = v_call.id;
  if state <> 'talked' then
    update public.usage_events u set cost_paise = 0, units = 0 where u.id = v_call.usage_id;
  elsif seconds is not null then
    v_minutes := greatest(1, ceil(seconds / 60.0)::integer);
    update public.usage_events u
       set cost_paise = private.phone_cost_paise(v_minutes), units = v_minutes
     where u.id = v_call.usage_id and u.units > v_minutes;
  end if;
  if state = 'talked' and v_call.mode = 'question' and seconds >= 15 then
    update public.questions q set heard_at = now()
     where q.story_id = v_call.story_id and q.heard_at is null and q.asked_at <= v_call.started_at;
  end if;
end $$;

-- A parent lets Asha connect calls that are recorded, or takes it back. The time of the yes is kept.
create function private.set_connect_consent(target_family uuid, agreed boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_parent uuid;
begin
  select m.id into v_parent from public.members m
   where m.family_id = target_family and m.role = 'parent' and m.user_id = auth.uid();
  if v_parent is null or agreed is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if agreed then
    insert into public.consents (family_id, member_id, kind, given_by) values (target_family, v_parent, 'connected_calls', auth.uid())
      on conflict (member_id, kind) do update set given_at = now(), given_by = auth.uid(), withdrawn_at = null
      where consents.withdrawn_at is not null;
  else
    update public.consents c set withdrawn_at = now()
     where c.family_id = target_family and c.kind = 'connected_calls' and c.withdrawn_at is null;
  end if;
end $$;

create function public.phone_start(gate text, number text, number_key text, call uuid, connect text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.phone_start(gate, number, number_key, call, connect) $$;
create function public.phone_answer(gate text, number_key text, call uuid, answer text, connect text) returns boolean
language sql security invoker set search_path = '' as $$ select private.phone_answer(gate, number_key, call, answer, connect) $$;
create function public.phone_end(gate text, call uuid, seconds integer, state text) returns void
language sql security invoker set search_path = '' as $$ select private.phone_end(gate, call, seconds, state) $$;
create function public.set_connect_consent(target_family uuid, agreed boolean) returns void
language sql security invoker set search_path = '' as $$ select private.set_connect_consent(target_family, agreed) $$;

revoke all on function
  private.forget_phone_yes(), private.phone_cost_paise(integer), private.connect_cost_paise(integer), private.phone_hour(),
  private.phone_reserve(integer, integer), private.connect_to(uuid, boolean, uuid),
  private.phone_start(text, text, text, uuid, text), private.phone_answer(text, text, uuid, text, text), private.phone_end(text, uuid, integer, text),
  private.set_connect_consent(uuid, boolean),
  public.phone_start(text, text, text, uuid, text), public.phone_answer(text, text, uuid, text, text), public.phone_end(text, uuid, integer, text),
  public.set_connect_consent(uuid, boolean)
  from public, anon, authenticated;
-- The server has no session here, because it is Asha who asks.
grant execute on function
  private.phone_start(text, text, text, uuid, text), private.phone_answer(text, text, uuid, text, text), private.phone_end(text, uuid, integer, text),
  public.phone_start(text, text, text, uuid, text), public.phone_answer(text, text, uuid, text, text), public.phone_end(text, uuid, integer, text)
  to anon;
grant execute on function private.set_connect_consent(uuid, boolean), public.set_connect_consent(uuid, boolean) to authenticated;
