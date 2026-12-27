-- Every try is noted with its cost, on the day it happens. The first note of an item still counts
-- its tries and the stories of the day. Later tries get a row of their own with the product "again".
-- The rest of the function is the same as in 20261227140000_guard.sql.
create or replace function private.reserve_usage(item uuid, product_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_noted public.usage_events;
  v_me uuid := auth.uid();
  v_fam uuid;
  v_payer uuid;
  v_amount numeric;
  v_cost integer;
  v_most_a_day integer;
  v_again boolean := false;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  select * into v_caps from private.limits;

  -- One branch for each product. It finds the item, checks who is asking, and sets
  -- v_fam, v_amount, v_cost and how many a day one owner may start.
  case product_name
    when 'story' then
      select s.family_id, coalesce(s.duration_seconds, 600), private.story_cost_paise(s.duration_seconds)
        into v_fam, v_amount, v_cost
        from public.stories s
       where s.id = item and s.kind = 'story'
         and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id));
      v_most_a_day := v_caps.stories_per_owner_per_day;
    when 'check' then
      select s.family_id, 1, private.check_cost_paise()
        into v_fam, v_amount, v_cost
        from public.stories s
       where s.id = item and s.kind = 'story' and s.status = 'ready'
         and private.my_role(s.family_id) = 'parent';
      v_most_a_day := v_caps.checks_per_owner_per_day;
    when 'drawing' then
      select d.family_id, 1, private.drawing_cost_paise()
        into v_fam, v_amount, v_cost
        from public.drawings d join public.stories s on s.id = d.story_id
       where d.id = item and private.is_me(s.teller_id)
         and s.approved_at is not null and s.status = 'ready';
      if v_fam is not null and not private.may_describe(item) then
        raise exception 'no_consent' using errcode = 'P0001';
      end if;
      v_most_a_day := v_caps.drawings_per_owner_per_day;
    when 'recipe' then
      select s.family_id, 1, private.recipe_cost_paise()
        into v_fam, v_amount, v_cost
        from public.stories s
       where s.id = item and s.kind = 'recipe' and s.approved_at is null
         and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id));
      v_most_a_day := v_caps.recipes_per_owner_per_day;
    when 'setup' then
      -- There may be no family yet, so the signed-in parent pays. A phone that came through a
      -- private link belongs to a child or grandparent and may not spend money for a family.
      -- A guest without a family is a parent who is just starting. The item is a new id for
      -- each recording.
      if v_me is null or (private.is_guest() and exists (select 1 from public.members m where m.user_id = v_me)) then
        raise exception 'not allowed' using errcode = '42501';
      end if;
      v_payer := v_me;
      v_amount := 30;
      v_cost := private.setup_cost_paise();
      v_most_a_day := v_caps.setups_per_parent_per_day;
    else
      raise exception 'unknown_product' using errcode = '22023';
  end case;
  if v_payer is null then
    if v_fam is null then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select f.owner_id into v_payer from public.families f where f.id = v_fam;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('usage', 0));

  select * into v_noted from public.usage_events u where u.item_id = item and u.product = product_name;
  if v_noted.id is not null then
    -- Each recording for setup is paid once and noted once, so an old id buys nothing.
    if product_name = 'setup' then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if v_noted.tries >= v_caps.tries_per_item then
      raise exception 'limit_story' using errcode = 'P0001';
    end if;
    v_again := true;
  end if;

  if not v_again and (
    select count(*) from public.usage_events u
    where u.owner_id = v_payer and u.product = product_name and u.created_at >= v_day_start
  ) >= v_most_a_day then
    raise exception 'limit_family' using errcode = 'P0001';
  end if;
  if product_name = 'setup' and coalesce((
    select sum(u.cost_paise) from public.usage_events u where u.product = 'setup' and u.created_at >= v_day_start
  ), 0) + v_cost > v_caps.setup_paise_per_day then
    raise exception 'limit_setup' using errcode = 'P0001';
  end if;
  if coalesce((select sum(u.cost_paise) from public.usage_events u where u.created_at >= v_day_start), 0)
     + v_cost > v_caps.app_paise_per_day then
    raise exception 'limit_app' using errcode = 'P0001';
  end if;
  if coalesce((select sum(u.cost_paise) from public.usage_events u where u.created_at >= v_caps.budget_from), 0)
     + v_cost > v_caps.budget_paise then
    raise exception 'limit_app' using errcode = 'P0001';
  end if;
  if v_again then
    update public.usage_events u set tries = u.tries + 1 where u.id = v_noted.id;
    insert into public.usage_events (family_id, owner_id, item_id, product, units, cost_paise)
      values (v_fam, v_payer, gen_random_uuid(), 'again', v_amount, v_cost);
    return;
  end if;
  insert into public.usage_events (family_id, owner_id, item_id, product, units, cost_paise)
    values (v_fam, v_payer, item, product_name, v_amount, v_cost);
end $$;
