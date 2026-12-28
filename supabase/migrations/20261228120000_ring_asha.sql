-- Anybody may ring the number of Asha, a computer helper, and play the sample story with her. These notes
-- count calls and what they cost. No family is part of it, and no table of a family changes.
-- Only our server can use the functions, because each of them asks for the server's gate first.

alter table private.limits
  add column phone_paise_per_day integer not null default 10000 check (phone_paise_per_day >= 0),
  add column phone_calls_per_number_per_day integer not null default 6 check (phone_calls_per_number_per_day >= 1),
  -- In 10 minutes.
  add column phone_burst_calls integer not null default 3 check (phone_burst_calls >= 1),
  -- What calls leave alone, so that story cards never wait because of them: a part of the app's day
  -- beside the visitors' pot, and a part of the lasting budget.
  add column cards_kept_paise_per_day integer not null default 2500 check (cards_kept_paise_per_day >= 0),
  add column cards_kept_paise integer not null default 50000 check (cards_kept_paise >= 0);

-- One row for each call. No number and no words: number_key is a code that only our server can make.
create table private.phone_calls (
  id uuid primary key default gen_random_uuid(),
  number_key text not null check (number_key = 'hidden' or number_key ~ '^[0-9a-f]{64}$'),
  state text not null default 'open' check (state in ('open', 'ended')),
  started_at timestamptz not null default now(),
  seconds integer check (seconds >= 0),
  -- The cost stands in usage_events, beside all others. Nothing when a pot was empty.
  usage_id bigint references public.usage_events (id) on delete set null
);
create index phone_calls_number_idx on private.phone_calls (number_key, started_at);
create index phone_calls_day_idx on private.phone_calls (started_at);
create index phone_calls_usage_idx on private.phone_calls (usage_id);
alter table private.phone_calls enable row level security;
revoke all on private.phone_calls from public, anon, authenticated;

-- ₹3.90 for each started minute, plus 18% tax, rounded up to a whole paisa.
create function private.phone_cost_paise(minutes integer) returns integer
language sql immutable set search_path = '' as $$ select ceil(minutes * 390 * 1.18)::integer $$;

-- Notes what a call may cost, or answers null when a pot is empty. Its caller holds the lock. Calls never touch
-- the visitors' pot and what is kept for story cards, whoever comes first.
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
  if v_by_phone + v_cost > least(v_caps.phone_paise_per_day, v_caps.app_paise_per_day - v_caps.visitor_paise_per_day - v_caps.cards_kept_paise_per_day)
     or v_by_all + v_cost > v_caps.app_paise_per_day
     or v_by_budget + v_cost > v_caps.budget_paise - v_caps.cards_kept_paise then
    return null;
  end if;
  insert into public.usage_events (item_id, product, units, cost_paise)
    values (gen_random_uuid(), 'phone', minutes, v_cost) returning id into v_id;
  return v_id;
end $$;

-- Somebody rings. 3 minutes are noted before Asha speaks. A number that rang too often, or an empty pot, gets
-- "busy", which is noted as 1 minute. Callers who hide their number share one key, with ten times the calls.
create function private.phone_start(gate text, number_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_known boolean := coalesce(number_key ~ '^[0-9a-f]{64}$', false);
  v_key text := case when v_known then number_key else 'hidden' end;
  v_times integer := case when v_known then 1 else 10 end;
  v_mode text := 'busy';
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
       where c.number_key = v_key and c.started_at > now() - interval '10 minutes') < v_caps.phone_burst_calls * v_times
     and (select count(*) from private.phone_calls c
       where c.number_key = v_key and c.started_at > now() - interval '24 hours') < v_caps.phone_calls_per_number_per_day * v_times then
    v_usage := private.phone_reserve(3);
    if v_usage is not null then v_mode := 'demo'; end if;
  end if;
  if v_mode = 'busy' then v_usage := private.phone_reserve(1); end if;

  insert into private.phone_calls (number_key, usage_id) values (v_key, v_usage) returning id into v_id;
  return jsonb_build_object('mode', v_mode, 'call_id', v_id);
end $$;

-- The call is over. Closes it once, and corrects the cost to the started minutes: at least one, and never more
-- than was noted. When nobody knows how long it was, the noted cost stays.
create function private.phone_end(gate text, call uuid, seconds integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_usage bigint;
  v_minutes integer := greatest(1, ceil(seconds / 60.0)::integer);
begin
  if not private.gate_ok(gate) then raise exception 'not allowed' using errcode = '42501'; end if;
  update private.phone_calls c set state = 'ended', seconds = phone_end.seconds
   where c.id = call and c.state = 'open' returning c.usage_id into v_usage;
  if v_usage is not null and seconds is not null then
    update public.usage_events u set cost_paise = private.phone_cost_paise(v_minutes), units = v_minutes
     where u.id = v_usage and u.units > v_minutes;
  end if;
end $$;

create function public.phone_start(gate text, number_key text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.phone_start(gate, number_key) $$;
create function public.phone_end(gate text, call uuid, seconds integer) returns void
language sql security invoker set search_path = '' as $$ select private.phone_end(gate, call, seconds) $$;

revoke all on function
  private.phone_cost_paise(integer), private.phone_reserve(integer), private.phone_start(text, text), private.phone_end(text, uuid, integer),
  public.phone_start(text, text), public.phone_end(text, uuid, integer)
  from public, anon, authenticated;
-- The server has no session here, because it is Asha who asks.
grant execute on function
  private.phone_start(text, text), private.phone_end(text, uuid, integer), public.phone_start(text, text), public.phone_end(text, uuid, integer)
  to anon;
