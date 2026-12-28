-- Calls with Asha, the phone helper. Anybody may ring her number. Nearhome rings nobody.
-- Only our server can use these functions, because each of them asks for the server's gate first.
-- Without the gate nobody learns anything here, not even that a call exists.

alter table private.limits
  add column phone_paise_per_day integer not null default 10000 check (phone_paise_per_day >= 0),
  add column phone_calls_per_number_per_day integer not null default 6 check (phone_calls_per_number_per_day >= 1),
  -- In 10 minutes.
  add column phone_burst_calls integer not null default 3 check (phone_burst_calls >= 1);

-- One row for each call. No number and no words: number_key is a code that only our server can make.
create table private.phone_calls (
  id uuid primary key default gen_random_uuid(),
  way text not null check (way in ('in', 'out')),
  number_key text not null,
  member_id uuid references public.members (id) on delete set null,
  story_id uuid references public.stories (id) on delete set null,
  mode text not null,
  state text not null default 'open' check (state in ('open', 'talked', 'no_answer', 'failed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  seconds integer check (seconds >= 0),
  usage_id bigint references public.usage_events (id) on delete set null
);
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

-- Notes what a call may cost, or answers null when one of the pots is empty. Its caller holds the lock.
create function private.phone_reserve(minutes integer) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_cost integer := private.phone_cost_paise(minutes);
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
  if v_by_phone + v_cost > v_caps.phone_paise_per_day
     or v_by_all + v_cost > v_caps.app_paise_per_day
     or v_by_budget + v_cost > v_caps.budget_paise then
    return null;
  end if;
  insert into public.usage_events (item_id, product, units, cost_paise)
    values (gen_random_uuid(), 'phone', minutes, v_cost) returning id into v_id;
  return v_id;
end $$;

-- Somebody rings our number. Everybody hears the sample story. A number that rang too often, or an
-- empty pot, hears that the lines are busy. A caller who hides their number shares one key with all others who do.
create function private.phone_start(gate text, number text, number_key text, call uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_key text := case when number_key ~ '^[0-9a-f]{64}$' then number_key else 'hidden' end;
  v_times integer := case when number_key ~ '^[0-9a-f]{64}$' then 1 else 10 end;
  v_mode text := 'demo';
  v_usage bigint;
  v_id uuid;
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
    v_usage := private.phone_reserve(3);
    if v_usage is null then v_mode := 'busy'; end if;
  end if;
  if v_mode = 'busy' then v_usage := private.phone_reserve(1); end if;

  insert into private.phone_calls (way, number_key, mode, usage_id) values ('in', v_key, v_mode, v_usage) returning id into v_id;
  return jsonb_build_object('mode', v_mode, 'call_id', v_id, 'child', 'Meera', 'teller', 'Nani', 'language', 'hi-IN', 'story', 'The thirsty crow');
end $$;

-- What the caller said, while the call is open. "Stop" is kept for the phone that the call belongs to,
-- whatever number comes with the answer, so it can't get lost and can't silence somebody else's phone.
-- A yes changes nothing, because Nearhome rings nobody.
create function private.phone_answer(gate text, number text, number_key text, call uuid, answer text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_call private.phone_calls;
begin
  if not private.gate_ok(gate) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v_call from private.phone_calls c where c.id = call and c.state = 'open' for update;
  if v_call.id is null then return false; end if;
  if answer = 'stop' then
    -- Nobody can be rung on a hidden number, and one "stop" must not count for everybody who hides theirs.
    if v_call.number_key <> 'hidden' then
      insert into private.phone_never as n (number_key) values (v_call.number_key) on conflict do nothing;
    end if;
    return true;
  end if;
  return answer = 'no';
end $$;

-- Closes a call once, and corrects its cost to the started minutes: at least one, and never more than was noted.
-- When nobody knows how long it was, the noted cost stays. A call that never connected costs nothing.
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
end $$;

create function public.phone_start(gate text, number text, number_key text, call uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.phone_start(gate, number, number_key, call) $$;
create function public.phone_answer(gate text, number text, number_key text, call uuid, answer text) returns boolean
language sql security invoker set search_path = '' as $$ select private.phone_answer(gate, number, number_key, call, answer) $$;
create function public.phone_end(gate text, call uuid, seconds integer, state text) returns void
language sql security invoker set search_path = '' as $$ select private.phone_end(gate, call, seconds, state) $$;

revoke all on function
  private.phone_cost_paise(integer), private.phone_reserve(integer),
  private.phone_start(text, text, text, uuid), private.phone_answer(text, text, text, uuid, text), private.phone_end(text, uuid, integer, text),
  public.phone_start(text, text, text, uuid), public.phone_answer(text, text, text, uuid, text), public.phone_end(text, uuid, integer, text)
  from public, anon, authenticated;
-- The server has no session here, because it is Asha who asks.
grant execute on function
  private.phone_start(text, text, text, uuid), private.phone_answer(text, text, text, uuid, text), private.phone_end(text, uuid, integer, text),
  public.phone_start(text, text, text, uuid), public.phone_answer(text, text, text, uuid, text), public.phone_end(text, uuid, integer, text)
  to anon;
