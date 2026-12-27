-- Three rules, each as wide as the pages need. No family's stored data changes.

-- 1. A private link shows its names until it is opened, and after that only to the phone that opened it.
create or replace function private.peek_invite(token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', m.display_name, 'called_as', m.called_as, 'role', m.role, 'language', m.language,
    'child_name', (select c.display_name from public.members c
                   where c.family_id = m.family_id and c.role = 'child' order by c.created_at limit 1),
    'child_names', (select jsonb_agg(c.display_name order by c.created_at) from public.members c
                    where c.family_id = m.family_id and c.role = 'child')
  )
  from public.invites i join public.members m on m.id = i.member_id
  where i.token_hash = sha256(convert_to(token, 'UTF8'))
    and i.cancelled_at is null
    and ((i.opened_at is null and i.expires_at > now()) or i.opened_by = (select auth.uid()))
$$;

-- 2. A recording is sent by the grandparent who tells the story, or by a parent.
drop policy "family adds recordings" on storage.objects;
create policy "parent or teller adds a recording" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1 from public.stories s
      where s.audio_path = objects.name and s.kind = 'story'
        and (private.my_role(s.family_id) = 'parent' or (private.my_role(s.family_id) = 'grandparent' and private.is_me(s.teller_id)))
    )
    and private.upload_size_ok(metadata, 8388608)
  );

-- 3. Once the server's gate is set, uses without it share ₹4 a day. A copy of Nearhome without a gate
-- goes by the visitors' pot alone, as before. The rest of the function is the same as in 20261227140000_guard.sql.
alter table private.limits alter column unproven_paise_per_day set default 400;
update private.limits set unproven_paise_per_day = least(unproven_paise_per_day, 400);

create or replace function private.reserve_visit(product text, visitor text, gate text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_caps private.limits;
  v_cost integer;
  v_amount numeric;
  v_usage_id bigint;
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_midnight timestamptz := (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '1 day') at time zone 'Asia/Kolkata';
  v_gated boolean;
  v_recent bigint;
  v_daily bigint;
  v_old_times integer;
  v_old_until timestamptz;
  v_times integer;
  v_minutes integer;
  v_pause_until timestamptz;
  v_spent_by_visitors bigint;
  v_spent_by_all bigint;
  v_spent_unproven bigint;
  v_spent_budget bigint;
begin
  -- The same lock as reserve_usage, so all totals agree.
  perform pg_advisory_xact_lock(hashtextextended('usage', 0));
  select * into v_caps from private.limits;

  -- At most 200 old visits and 200 old pauses are removed on each call.
  delete from private.visits
   where ctid in (
     select ctid from private.visits where at < now() - interval '2 days' limit 200
   );
  delete from private.pauses
   where ctid in (
     select ctid from private.pauses where until < now() - interval '2 days' limit 200
   );

  case product
    when 'try' then
      v_cost := private.visitor_try_cost_paise();
      v_amount := 30;
    when 'recipe' then
      v_cost := private.recipe_cost_paise();
      v_amount := 1;
    when 'voice' then
      v_cost := 142;
      v_amount := 1;
    when 'questions' then
      v_cost := 300;
      v_amount := 1;
    when 'practice' then
      v_cost := 826;
      v_amount := 1;
    else
      raise exception 'unknown_product' using errcode = '22023';
  end case;

  v_gated := private.gate_ok(gate) and visitor ~ '^[0-9a-f]{32}$';

  if v_gated then
    select p.times, p.until into v_old_times, v_old_until
      from private.pauses p where p.visitor = reserve_visit.visitor;
    if exists (select 1 from private.pauses p where p.visitor = reserve_visit.visitor and p.until > now()) then
      return 'limit_pause';
    end if;

    select count(*) into v_recent
      from private.visits v
     where v.visitor = reserve_visit.visitor
       and v.at >= now() - make_interval(mins => v_caps.burst_minutes);
    if v_recent >= v_caps.burst_uses then
      -- A pause doubles for each further one that day, from 30 minutes up to 6 hours.
      if v_old_until is not null and v_old_until <= v_day_start then v_old_times := 0; end if;
      v_times := coalesce(v_old_times, 0) + 1;
      v_minutes := least(30 * (power(2, least(v_times - 1, 8)))::integer, 360);
      v_pause_until := now() + make_interval(mins => v_minutes);
      insert into private.pauses (visitor, until, times)
        values (reserve_visit.visitor, v_pause_until, v_times)
        on conflict on constraint pauses_pkey do update set until = excluded.until, times = excluded.times;
      return 'limit_pause';
    end if;

    select count(*) into v_daily
      from private.visits v
     where v.visitor = reserve_visit.visitor
       and v.at >= now() - interval '24 hours';
    if v_daily >= v_caps.uses_per_visitor_per_day then
      if v_old_until is not null and v_old_until <= v_day_start then v_old_times := 0; end if;
      v_times := coalesce(v_old_times, 0) + 1;
      insert into private.pauses (visitor, until, times)
        values (reserve_visit.visitor, v_midnight, v_times)
        on conflict on constraint pauses_pkey do update set until = excluded.until, times = excluded.times;
      return 'limit_pause';
    end if;
  else
    select coalesce(sum(u.cost_paise), 0) into v_spent_unproven
      from private.unproven_uses x
      join public.usage_events u on u.id = x.usage_id
     where u.created_at >= v_day_start;
    if v_caps.gate_hash is not null and v_spent_unproven + v_cost > v_caps.unproven_paise_per_day then
      return 'limit_visitors';
    end if;
  end if;

  select coalesce(sum(u.cost_paise) filter (where u.product = 'visitor'), 0),
         coalesce(sum(u.cost_paise), 0)
    into v_spent_by_visitors, v_spent_by_all
    from public.usage_events u
   where u.created_at >= v_day_start;

  if v_spent_by_visitors + v_cost > v_caps.visitor_paise_per_day then
    return 'limit_visitors';
  end if;
  if v_spent_by_all + v_cost > v_caps.app_paise_per_day then
    return 'limit_app';
  end if;

  select coalesce(sum(u.cost_paise), 0) into v_spent_budget
    from public.usage_events u
   where u.created_at >= v_caps.budget_from;
  if v_spent_budget + v_cost > v_caps.budget_paise then
    return 'limit_budget';
  end if;

  insert into public.usage_events (item_id, product, units, cost_paise)
    values (gen_random_uuid(), 'visitor', v_amount, v_cost)
    returning id into v_usage_id;
  if v_gated then
    insert into private.visits (visitor, product) values (reserve_visit.visitor, reserve_visit.product);
  else
    insert into private.unproven_uses (usage_id) values (v_usage_id);
    insert into private.visits (visitor, product) values (null, reserve_visit.product);
  end if;
  return 'ok';
end $$;
