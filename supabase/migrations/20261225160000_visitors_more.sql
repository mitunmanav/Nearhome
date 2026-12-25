-- Two more things a visitor without an account can do: read a recipe from a photo, and make a real
-- call between two phones of their own.

-- A recipe -------------------------------------------------------------------

-- One pot for all visitors, whatever they try. Same rules as before, with the cost as a part.
create function private.note_visitor(cost integer, how_much numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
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
  insert into public.usage_events (item_id, product, units, cost_paise)
    values (gen_random_uuid(), 'visitor', how_much, cost);
end $$;

create or replace function private.reserve_visitor_try() returns void
language sql security definer set search_path = '' as $$
  select private.note_visitor(private.visitor_try_cost_paise(), 30)
$$;

-- The app holds a visitor's recipe to the same sizes as a family's.
create function private.reserve_visitor_recipe() returns void
language sql security definer set search_path = '' as $$
  select private.note_visitor(private.recipe_cost_paise(), 1)
$$;
create function public.reserve_visitor_recipe()
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_visitor_recipe()
$$;

-- Nobody may name a cost of their own.
revoke all on function
  private.note_visitor(integer, numeric), private.reserve_visitor_recipe(), public.reserve_visitor_recipe()
from public, anon, authenticated;
grant execute on function private.reserve_visitor_recipe(), public.reserve_visitor_recipe() to anon, authenticated;

-- A call ---------------------------------------------------------------------

-- The name of the channel holds a random number that only the two phones know, as in a private
-- link. It carries who rings and how to connect, never sound. It opens no family's line, because
-- those are named call:<member id>.
create policy "visitors listen on a try line" on realtime.messages for select to anon, authenticated
  using (extension in ('broadcast', 'presence')
    and (select realtime.topic()) ~ '^try:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$');
create policy "visitors speak on a try line" on realtime.messages for insert to anon, authenticated
  with check (extension in ('broadcast', 'presence')
    and (select realtime.topic()) ~ '^try:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$');
