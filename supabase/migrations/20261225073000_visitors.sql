-- A visitor without an account may try one short story. Nothing of it is kept, but it costs
-- money, so it is noted before it is spent. Visitors have a small pot of their own inside the
-- app's daily limit, so they can't use up what families need.

alter table private.limits add column visitor_paise_per_day integer not null default 2000;

-- The most that one try can cost, because the caller is not asked for anything. Half a minute of
-- speech at 49 paise a minute, two tries at planning cards (24.5 paise), 600 letters of
-- translation at 20 paise for 100, then 18% GST. The app holds to these sizes in
-- src/features/sample/try-limits.ts and try.ts, so change them together.
create function private.visitor_try_cost_paise() returns integer
language sql immutable set search_path = '' as $$
  select ceil((0.5 * 49 + 24.5 + 120) * 1.18)::integer
$$;

-- Anyone may call this, signed in or not. The worst that a stranger can do by hand is to use up
-- the visitors' pot for the day. That spends no money, adds a handful of rows, and leaves
-- families' stories and their part of the limit alone.
create function private.reserve_visitor_try() returns void
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
  cost integer := private.visitor_try_cost_paise();
  spent_by_all bigint;
  spent_by_visitors bigint;
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  -- The same lock as reserve_usage, so that both see one total.
  perform pg_advisory_xact_lock(hashtextextended('usage', 0));
  select * into caps from private.limits;
  select coalesce(sum(u.cost_paise), 0), coalesce(sum(u.cost_paise) filter (where u.product = 'visitor'), 0)
    into spent_by_all, spent_by_visitors
    from public.usage_events u
   where u.created_at >= day_start;

  if spent_by_visitors + cost > caps.visitor_paise_per_day then
    raise exception 'limit_visitors' using errcode = 'P0001';
  end if;
  if spent_by_all + cost > caps.app_paise_per_day then
    raise exception 'limit_app' using errcode = 'P0001';
  end if;
  -- No family and no owner, so no policy shows this row to anyone. reserve_usage counts it in the total.
  insert into public.usage_events (item_id, product, units, cost_paise)
    values (gen_random_uuid(), 'visitor', 30, cost);
end $$;

create function public.reserve_visitor_try()
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_visitor_try()
$$;

-- Grants ---------------------------------------------------------------------

revoke all on function
  public.reserve_visitor_try(), private.reserve_visitor_try(), private.visitor_try_cost_paise()
from public, anon, authenticated;
grant execute on function public.reserve_visitor_try(), private.reserve_visitor_try() to anon, authenticated;
