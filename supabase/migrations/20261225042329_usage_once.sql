-- Retrying the same story must not count twice against the daily limit.

drop function public.reserve_usage(uuid, text, numeric, integer);
drop function private.reserve_usage(uuid, text, numeric, integer);

alter table public.usage_events add column item_id uuid not null;
create unique index usage_item_once_idx on public.usage_events (item_id, product);

create function private.reserve_usage(target_family uuid, target_item uuid, product text, units numeric, cost_paise integer)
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
  if exists (
    select 1 from public.usage_events u
    where u.item_id = target_item and u.product = reserve_usage.product and u.family_id = target_family
  ) then
    return;
  end if;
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
  insert into public.usage_events (family_id, item_id, product, units, cost_paise)
    values (target_family, target_item, reserve_usage.product, reserve_usage.units, reserve_usage.cost_paise);
end $$;

create function public.reserve_usage(target_family uuid, target_item uuid, product text, units numeric, cost_paise integer)
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_usage(target_family, target_item, product, units, cost_paise)
$$;

revoke all on function public.reserve_usage(uuid, uuid, text, numeric, integer), private.reserve_usage(uuid, uuid, text, numeric, integer) from public, anon;
grant execute on function public.reserve_usage(uuid, uuid, text, numeric, integer), private.reserve_usage(uuid, uuid, text, numeric, integer) to authenticated;
