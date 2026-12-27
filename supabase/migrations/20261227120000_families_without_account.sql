-- A parent starts a family without an email or password, with Supabase's anonymous sign-in.
-- A guest who already belongs to a family came in through a private link, as a child or a
-- grandparent, and may not start a family or spend money for one.

-- family_name, parent_name, child_name, elder_name, elder_called_as, elder_language
create or replace function private.create_family(
  family_name text, parent_name text,
  child_name text,
  elder_name text, elder_called_as text, elder_language text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_family uuid;
begin
  -- The lock makes two taps take turns, so a guest can't start two families at once.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if me is null or (private.is_guest() and exists (select 1 from public.members m where m.user_id = me)) then
    raise exception 'parent account needed' using errcode = '42501';
  end if;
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

-- Call before every paid run. The first call for an item checks the daily limits and
-- notes the cost. Later calls count one more try, up to a cap.
create or replace function private.reserve_usage(item uuid, product_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
  noted public.usage_events;
  me uuid := auth.uid();
  fam uuid;
  payer uuid;
  amount numeric;
  cost integer;
  most_a_day integer;
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  select * into caps from private.limits;

  -- One branch for each product. It finds the item, checks who is asking, and sets
  -- fam, amount, cost and how many a day one owner may start.
  case product_name
    when 'story' then
      select s.family_id, coalesce(s.duration_seconds, 600), private.story_cost_paise(s.duration_seconds)
        into fam, amount, cost
        from public.stories s
       where s.id = item and s.kind = 'story'
         and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id));
      most_a_day := caps.stories_per_owner_per_day;
    when 'check' then
      select s.family_id, 1, private.check_cost_paise()
        into fam, amount, cost
        from public.stories s
       where s.id = item and s.kind = 'story' and s.status = 'ready'
         and private.my_role(s.family_id) = 'parent';
      most_a_day := caps.checks_per_owner_per_day;
    when 'drawing' then
      select d.family_id, 1, private.drawing_cost_paise()
        into fam, amount, cost
        from public.drawings d join public.stories s on s.id = d.story_id
       where d.id = item and private.is_me(s.teller_id)
         and s.approved_at is not null and s.status = 'ready';
      if fam is not null and not private.may_describe(item) then
        raise exception 'no_consent' using errcode = 'P0001';
      end if;
      most_a_day := caps.drawings_per_owner_per_day;
    when 'recipe' then
      select s.family_id, 1, private.recipe_cost_paise()
        into fam, amount, cost
        from public.stories s
       where s.id = item and s.kind = 'recipe' and s.approved_at is null
         and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id));
      most_a_day := caps.recipes_per_owner_per_day;
    when 'setup' then
      -- There may be no family yet, so the signed-in parent pays. A phone that came through a
      -- private link belongs to a child or grandparent and may not spend money for a family.
      -- A guest without a family is a parent who is just starting. The item is a new id for
      -- each recording.
      if me is null or (private.is_guest() and exists (select 1 from public.members m where m.user_id = me)) then
        raise exception 'not allowed' using errcode = '42501';
      end if;
      payer := me;
      amount := 30;
      cost := private.setup_cost_paise();
      most_a_day := caps.setups_per_parent_per_day;
    else
      raise exception 'unknown_product' using errcode = '22023';
  end case;
  if payer is null then
    if fam is null then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select f.owner_id into payer from public.families f where f.id = fam;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('usage', 0));

  select * into noted from public.usage_events u where u.item_id = item and u.product = product_name;
  if noted.id is not null then
    -- Each recording for setup is paid once and noted once, so an old id buys nothing.
    if product_name = 'setup' then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if noted.tries >= caps.tries_per_item then
      raise exception 'limit_story' using errcode = 'P0001';
    end if;
    update public.usage_events u set tries = u.tries + 1 where u.id = noted.id;
    return;
  end if;

  if (
    select count(*) from public.usage_events u
    where u.owner_id = payer and u.product = product_name and u.created_at >= day_start
  ) >= most_a_day then
    raise exception 'limit_family' using errcode = 'P0001';
  end if;
  if product_name = 'setup' and coalesce((
    select sum(u.cost_paise) from public.usage_events u where u.product = 'setup' and u.created_at >= day_start
  ), 0) + cost > caps.setup_paise_per_day then
    raise exception 'limit_setup' using errcode = 'P0001';
  end if;
  if coalesce((select sum(u.cost_paise) from public.usage_events u where u.created_at >= day_start), 0)
     + cost > caps.app_paise_per_day then
    raise exception 'limit_app' using errcode = 'P0001';
  end if;
  insert into public.usage_events (family_id, owner_id, item_id, product, units, cost_paise)
    values (fam, payer, item, product_name, amount, cost);
end $$;
