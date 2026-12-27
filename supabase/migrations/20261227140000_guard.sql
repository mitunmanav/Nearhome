-- Visitors are guarded by a server-only gate, a per-visitor burst limit and a lasting budget.
-- The gate hash is the sha256 of the text our server makes from NEARHOME_SECRET.

alter table private.limits
  add column gate_hash text,
  add column unproven_paise_per_day integer not null default 6000,
  add column burst_uses integer not null default 25,
  add column burst_minutes integer not null default 10,
  add column uses_per_visitor_per_day integer not null default 80,
  add column budget_paise integer not null default 1000000000,
  add column budget_from timestamptz not null default now();

-- True only for the gate text whose sha256 is the stored hash. Never says why not.
create function private.gate_ok(gate text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    (select gate_hash is not null and gate is not null
       and gate_hash = encode(sha256(convert_to(gate, 'UTF8')), 'hex')
     from private.limits),
    false
  )
$$;

-- How often one visitor used the demo, and pauses for a burst. They hold no address, only the
-- visitor's daily key. Nobody but the database may read them.
create table private.visits (
  visitor text,
  product text,
  at timestamptz default now()
);
create index visits_visitor_at_idx on private.visits (visitor, at);
alter table private.visits enable row level security;
revoke all on private.visits from public, anon, authenticated;

create table private.pauses (
  visitor text primary key,
  until timestamptz,
  times integer
);
alter table private.pauses enable row level security;
revoke all on private.pauses from public, anon, authenticated;

-- Which usage rows came from an unproven (missing or wrong) gate, so the small unproven pot
-- can be counted without changing the product written in public.usage_events.
create table private.unproven_uses (
  usage_id bigint primary key references public.usage_events (id) on delete cascade,
  at timestamptz not null default now()
);
alter table private.unproven_uses enable row level security;
revoke all on private.unproven_uses from public, anon, authenticated;

create function private.reserve_visit(product text, visitor text, gate text) returns text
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
    if v_spent_unproven + v_cost > v_caps.unproven_paise_per_day then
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

create function public.reserve_visit(product text, visitor text, gate text) returns text
language sql security invoker set search_path = '' as $$
  select private.reserve_visit(product, visitor, gate)
$$;

-- The same reserve_usage as 20261227120000_families_without_account.sql, with the lasting budget
-- checked after the app's day. Both answer limit_app.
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
    update public.usage_events u set tries = u.tries + 1 where u.id = v_noted.id;
    return;
  end if;

  if (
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
  insert into public.usage_events (family_id, owner_id, item_id, product, units, cost_paise)
    values (v_fam, v_payer, item, product_name, v_amount, v_cost);
end $$;

-- A grandparent opens only the full recording and recorded question of stories they told,
-- besides recipe photos, approved bedtime copies, drawings, own teasers and their own questions.
drop policy "family reads its files, child only what is approved" on storage.objects;
create policy "family reads its files, child only what is approved" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) = 'parent'
      or exists (
        select 1 from public.stories s
        where s.family_id = private.path_family(objects.name)
          and s.kind = 'story'
          and s.audio_path = objects.name
          and private.my_role(s.family_id) = 'grandparent'
          and private.is_me(s.teller_id)
      )
      or exists (
        select 1 from public.questions q
        join public.stories s on s.id = q.story_id
        where q.voice_path = objects.name
          and s.family_id = private.path_family(objects.name)
          and private.my_role(s.family_id) = 'grandparent'
          and private.is_me(s.teller_id)
          and private.voice_open(objects.name)
      )
      or exists (
        select 1 from public.stories s
        where s.photo_path = objects.name
          and s.kind = 'recipe'
          and s.family_id = private.path_family(objects.name)
          and private.my_role(s.family_id) = 'grandparent'
      )
      or exists (select 1 from public.teasers t where t.audio_path = objects.name and private.is_me(t.teller_id))
      or exists (
        select 1 from public.stories s
        where (s.kid_audio_path = objects.name or s.photo_path = objects.name)
          and s.family_id = private.path_family(objects.name)
          and s.approved_at is not null
          and s.status = 'ready'
      )
      or exists (select 1 from public.drawings d where d.file_path = objects.name)
      or (
        private.voice_open(name)
        and exists (select 1 from public.questions q where q.voice_path = objects.name and private.is_me(q.asker_id))
      )
    )
  );

-- Grants ---------------------------------------------------------------------

revoke all on function
  private.gate_ok(text), private.reserve_visit(text, text, text)
from public, anon, authenticated;
grant execute on function
  public.reserve_visit(text, text, text), private.reserve_visit(text, text, text)
to anon, authenticated;
