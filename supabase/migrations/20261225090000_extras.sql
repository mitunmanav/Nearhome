-- Four extras: a check of each story for the parent, a drawing read aloud, names said aloud
-- during setup, and recipes from a photo. Each paid step has its own cost and daily count.

-- Limits ---------------------------------------------------------------------

alter table private.limits
  add column checks_per_owner_per_day integer not null default 10,
  add column drawings_per_owner_per_day integer not null default 5,
  add column recipes_per_owner_per_day integer not null default 3,
  add column setups_per_parent_per_day integer not null default 5,
  -- Anyone can make a parent account, so all of them together get a small pot for spoken setup.
  add column setup_paise_per_day integer not null default 600;

-- Recipes --------------------------------------------------------------------

-- A recipe is a row in stories with a photo instead of a recording. It has no sound, no stop
-- point and no secret ending. The check keeps the two kinds apart.
alter table public.stories
  alter column audio_path drop not null,
  alter column audio_type drop not null,
  add column photo_path text,
  add column photo_width smallint check (photo_width between 1 and 4096),
  add column photo_height smallint check (photo_height between 1 and 4096),
  add constraint stories_kind_check check (
    case kind
      when 'story' then
        audio_path is not null and audio_type is not null
        and photo_path is null and photo_width is null and photo_height is null
      else
        photo_path is not null and photo_width is not null and photo_height is not null
        and audio_path is null and audio_type is null and kid_audio_path is null
        and duration_seconds is null and stop_at_seconds is null
    end
  );

-- A recipe card has no place in a recording. `unclear` holds pieces that were hard to read,
-- until a grown-up has looked at the paper.
alter table public.cards
  alter column start_seconds drop not null,
  alter column end_seconds drop not null,
  add column part text check (part in ('ingredients', 'step')),
  add column unclear text[] not null default '{}',
  add constraint cards_seconds_check check ((start_seconds is null) = (end_seconds is null));

-- As before for stories. A recipe can't turn into a story or the other way round, its photo has
-- one exact place, and a parent can approve it only when nothing on it is unclear any more.
create or replace function private.guard_story() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  stop_moved boolean;
  new_cut boolean;
begin
  if tg_op = 'INSERT' then
    new.approved_at := null;
    new.approved_by := null;
    new.kid_audio_path := null;
    -- File rules trust these paths, so they must never name another story's file or a child's copy.
    if new.kind = 'recipe' then
      if new.photo_path is distinct from new.family_id::text || '/stories/' || new.id::text || '/recipe.jpg' then
        raise exception 'photo is in the wrong place' using errcode = '23514';
      end if;
    elsif new.audio_path !~ ('^' || new.family_id::text || '/stories/' || new.id::text || '/recording\.[0-9a-z]{1,8}$') then
      raise exception 'recording is in the wrong place' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.members m where m.id = new.teller_id and m.role = 'grandparent'
    ) then
      raise exception 'teller must be a grandparent' using errcode = '23514';
    end if;
  else
    if new.id <> old.id or new.family_id <> old.family_id or new.teller_id <> old.teller_id or new.kind <> old.kind
       or new.audio_path is distinct from old.audio_path or new.photo_path is distinct from old.photo_path then
      raise exception 'story cannot move' using errcode = '42501';
    end if;

    stop_moved := new.stop_at_seconds is distinct from old.stop_at_seconds;
    new_cut := new.kid_audio_path is distinct from old.kid_audio_path;

    if (
      new.approved_at is distinct from old.approved_at
      or new_cut
      or (stop_moved and (old.approved_at is not null or old.kid_audio_path is not null))
    ) and private.my_role(old.family_id) is distinct from 'parent' then
      raise exception 'only a parent approves' using errcode = '42501';
    end if;
    if new_cut and new.kid_audio_path is not null
       and not private.is_cut_path(new.kid_audio_path, new.family_id, new.id) then
      raise exception 'bedtime copy is in the wrong place' using errcode = '23514';
    end if;

    -- The old copy ends at the old place, so it can't stay.
    if stop_moved and not new_cut then
      new.kid_audio_path := null;
      new.approved_at := null;
    end if;

    if new.approved_at is not null and new.status <> 'ready' then
      raise exception 'story is not ready' using errcode = '23514';
    end if;
    if new.approved_at is not null and new.kind = 'story' and new.kid_audio_path is null then
      raise exception 'approval needs a bedtime copy' using errcode = '23514';
    end if;
    if new.approved_at is not null and old.approved_at is null and new.kind = 'recipe' then
      if not exists (select 1 from public.cards c where c.story_id = new.id) then
        raise exception 'recipe has no cards' using errcode = '23514';
      end if;
      if exists (select 1 from public.cards c where c.story_id = new.id and cardinality(c.unclear) > 0) then
        raise exception 'recipe has open questions' using errcode = '23514';
      end if;
    end if;
    new.approved_by := case
      when new.approved_at is null then null
      when old.approved_at is null then (select auth.uid())
      else old.approved_by
    end;
    new.updated_at := now();
  end if;
  return new;
end $$;

-- A recipe holds nothing secret, so the child sees every clear card of an approved one.
-- The rules on stories apply inside this check, so before approval there is no story to find.
drop policy "read with story, child up to the stop point" on public.cards;
create policy "read with story, child up to the stop point" on public.cards for select to authenticated
  using (exists (
    select 1 from public.stories s
    where s.id = cards.story_id and (
      private.my_role(s.family_id) in ('parent', 'grandparent')
      or (s.kind = 'story' and cards.end_seconds <= s.stop_at_seconds + 0.1)
      or (s.kind = 'recipe' and cardinality(cards.unclear) = 0)
    )
  ));

-- "And then?" makes no sense for a recipe.
drop policy "child or parent asks about an approved story" on public.questions;
create policy "child or parent asks about an approved story" on public.questions for insert to authenticated
  with check (
    private.my_role(family_id) in ('child', 'parent')
    and private.is_me(asker_id)
    and exists (
      select 1 from public.stories s
      where s.id = questions.story_id and s.kind = 'story' and s.approved_at is not null and s.status = 'ready'
    )
  );

-- Saves what was read, once the photo has been turned into cards.
create function public.save_recipe_cards(target_story uuid, story_title text, card_rows jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  fam uuid;
begin
  -- Locked, so that a parent can't approve one text while another is being written.
  select s.family_id into fam from public.stories s
   where s.id = target_story and s.kind = 'recipe' and s.approved_at is null for update;
  if fam is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.cards where story_id = target_story;
  insert into public.cards (story_id, family_id, position, part, text_original, text_english, unclear)
    select target_story, fam, r.position, r.part, r.text_original, r.text_english, coalesce(r.unclear, '{}')
    from jsonb_to_recordset(card_rows) as r(position smallint, part text, text_original text, text_english text, unclear text[]);
  update public.stories
     set title = story_title, status = 'ready', error_code = null, busy_until = null
   where id = target_story;
end $$;

-- Finds a recipe that this person may still change, and holds it. An approved one stays as it is
-- until a parent takes it out, so the child never sees a word that no parent has seen.
create function private.open_recipe(target_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.stories s
   where s.id = target_story and s.kind = 'recipe' and s.status = 'ready' and s.approved_at is null
     and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))
   for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- A grown-up looked at the paper and says what one card says. That answers its questions.
-- The English no longer fits, so it goes. 1500 letters is the size that recipe_cost_paise counts on.
create function private.save_recipe_card(card uuid, new_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  recipe uuid;
  tidy text := btrim(new_text, E' \t\r\n');
begin
  select c.story_id into recipe from public.cards c where c.id = card;
  perform private.open_recipe(recipe);
  if tidy is null or tidy = '' then
    raise exception 'card is empty' using errcode = '23514';
  end if;
  if (select coalesce(sum(char_length(c.text_original)), 0) from public.cards c where c.story_id = recipe and c.id <> card)
     + char_length(tidy) > 1500 then
    raise exception 'recipe_too_long' using errcode = 'P0001';
  end if;
  update public.cards c
     set text_english = case when c.text_original = tidy then c.text_english end,
         text_original = tidy, unclear = '{}'
   where c.id = card;
end $$;

-- Adds English to cards. A card whose text changed in the meantime is left alone.
create function private.save_recipe_english(target_story uuid, card_rows jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.open_recipe(target_story);
  update public.cards c set text_english = r.text_english
    from jsonb_to_recordset(card_rows) as r(id uuid, text_original text, text_english text)
   where c.id = r.id and c.story_id = target_story and c.text_original = r.text_original;
end $$;

create function public.save_recipe_card(card uuid, new_text text)
returns void language sql security invoker set search_path = '' as $$ select private.save_recipe_card(card, new_text) $$;
create function public.save_recipe_english(target_story uuid, card_rows jsonb)
returns void language sql security invoker set search_path = '' as $$ select private.save_recipe_english(target_story, card_rows) $$;

-- Story check ----------------------------------------------------------------

-- A guess about one story, for parents only. It holds two yes or no answers and never a word of
-- the story. It counts only for the stop point it was made for.
create table public.story_checks (
  story_id uuid primary key,
  family_id uuid not null,
  stop_at_seconds numeric(7, 2) not null,
  ending_told boolean not null,
  may_not_suit boolean not null,
  checked_at timestamptz not null default now(),
  foreign key (story_id, family_id) references public.stories (id, family_id) on delete cascade
);
create index story_checks_story_idx on public.story_checks (story_id, family_id);

alter table public.story_checks enable row level security;
create policy "parent reads checks" on public.story_checks for select to authenticated
  using (private.my_role(family_id) = 'parent');
create policy "parent saves checks" on public.story_checks for insert to authenticated
  with check (private.my_role(family_id) = 'parent');
create policy "parent renews checks" on public.story_checks for update to authenticated
  using (private.my_role(family_id) = 'parent') with check (private.my_role(family_id) = 'parent');

-- Drawing read aloud ---------------------------------------------------------

-- True if a parent has agreed that this drawing may be sent to be described, and has not taken it
-- back. If a child's phone saved the drawing, that child counts. Otherwise nobody knows whose it
-- is, so there must be a yes for every child in the family.
create function private.may_describe(target_drawing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(bool_and(exists (
    select 1 from public.consents c
    where c.member_id = kid.id and c.kind = 'child_drawing' and c.withdrawn_at is null
  )), false)
  from public.drawings d
  join public.members kid on kid.family_id = d.family_id and kid.role = 'child'
  left join public.members saver on saver.id = d.saver_id
  where d.id = target_drawing
    and private.my_role(d.family_id) is not null
    and (kid.id = d.saver_id or saver.role is distinct from 'child')
$$;

-- For the server to ask again between two steps, because a parent may take the yes back.
create function public.may_describe(target_drawing uuid)
returns boolean language sql stable security invoker set search_path = '' as $$ select private.may_describe(target_drawing) $$;

create function private.set_drawing_consent(kid uuid, agreed boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  fam uuid;
begin
  select m.family_id into fam from public.members m
   where m.id = kid and m.role = 'child' and private.my_role(m.family_id) = 'parent';
  if fam is null or agreed is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if agreed then
    insert into public.consents (family_id, member_id, kind, given_by)
      values (fam, kid, 'child_drawing', auth.uid())
      on conflict (member_id, kind) do update set given_at = now(), given_by = auth.uid(), withdrawn_at = null
      where consents.withdrawn_at is not null;
  else
    update public.consents c set withdrawn_at = now()
     where c.member_id = kid and c.kind = 'child_drawing' and c.withdrawn_at is null;
  end if;
end $$;

create function public.set_drawing_consent(kid uuid, agreed boolean)
returns void language sql security invoker set search_path = '' as $$ select private.set_drawing_consent(kid, agreed) $$;

alter table public.drawings add constraint drawings_id_family_key unique (id, family_id);

-- What a computer saw in a drawing, in the teller's language. Made once and kept with the drawing.
-- Its sound lies beside the picture, with the same name and the ending .mp3.
create table public.drawing_words (
  drawing_id uuid primary key,
  family_id uuid not null,
  language text not null check (language ~ '^[a-z]{2,3}-IN$'),
  text text not null check (char_length(text) between 1 and 1200),
  created_at timestamptz not null default now(),
  foreign key (drawing_id, family_id) references public.drawings (id, family_id) on delete cascade
);
create index drawing_words_drawing_idx on public.drawing_words (drawing_id, family_id);

alter table public.drawing_words enable row level security;
create policy "parent or teller reads drawing words" on public.drawing_words for select to authenticated
  using (
    private.my_role(family_id) = 'parent'
    or exists (
      select 1 from public.drawings d join public.stories s on s.id = d.story_id
      where d.id = drawing_words.drawing_id and private.is_me(s.teller_id)
    )
  );
create policy "teller saves drawing words" on public.drawing_words for insert to authenticated
  with check (
    private.may_describe(drawing_id)
    and exists (
      select 1 from public.drawings d join public.stories s on s.id = d.story_id
      where d.id = drawing_words.drawing_id and private.is_me(s.teller_id)
    )
  );

-- Files ----------------------------------------------------------------------

-- As before, and the photo of an approved recipe.
drop policy "family reads its files, child only bedtime copies and drawings" on storage.objects;
create policy "family reads its files, child only what is approved" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) in ('parent', 'grandparent')
      or exists (
        select 1 from public.stories s
        where (s.kid_audio_path = objects.name or s.photo_path = objects.name)
          and s.family_id = private.path_family(objects.name)
          and s.approved_at is not null
          and s.status = 'ready'
      )
      or exists (select 1 from public.drawings d where d.file_path = objects.name)
    )
  );

-- Only the one file that the row names. Not after approval, so that nobody can swap the photo then.
create policy "parent or teller adds a recipe photo" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1 from public.stories s
      where s.photo_path = objects.name and s.approved_at is null
        and (private.my_role(s.family_id) = 'parent' or private.is_me(s.teller_id))
    )
  );

create policy "teller adds the sound of drawing words" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1
      from public.drawing_words w
      join public.drawings d on d.id = w.drawing_id
      join public.stories s on s.id = d.story_id
      where objects.name = regexp_replace(d.file_path, '\.(webp|jpg)$', '.mp3')
        and private.is_me(s.teller_id)
        and private.may_describe(d.id)
    )
  );

-- Removing needs nothing new: "parent or teller removes files" covers the story's whole folder.

-- Money ----------------------------------------------------------------------

-- Prices before GST, read on Dec 25, 2026. The app holds to the sizes named here.

-- Prism: 400 paise for a million tokens. A question holds 32,768 at most, and the story counts once.
create function private.check_cost_paise() returns integer
language sql immutable set search_path = '' as $$ select ceil(14 * 1.18)::integer $$;

-- Gemma: 5,000 tokens in and 300 out (20.2 paise). Sarvam doesn't say what a picture counts, so this
-- is a guess on the high side. Then 400 letters to translate and 500 to speak, at 20 paise for 100.
create function private.drawing_cost_paise() returns integer
language sql immutable set search_path = '' as $$ select ceil((20.2 + 80 + 100) * 1.18)::integer $$;

-- Document AI: 50 paise for a page. Two tries at sorting the lines with 105B (25 paise). Then 1,500
-- letters of cards and 120 of title to translate.
create function private.recipe_cost_paise() returns integer
language sql immutable set search_path = '' as $$ select ceil((50 + 25 + 324) * 1.18)::integer $$;

-- Dictate: half a minute at 50 paise a minute.
create function private.setup_cost_paise() returns integer
language sql immutable set search_path = '' as $$ select ceil(0.5 * 50 * 1.18)::integer $$;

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
      -- There may be no family yet, so the signed-in parent pays. Phones that came through a
      -- private link are guests and can't. The item is a new id for each recording.
      if me is null or private.is_guest() then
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

-- Grants ---------------------------------------------------------------------

revoke all on public.story_checks, public.drawing_words from anon, authenticated;
grant select on public.story_checks, public.drawing_words to authenticated;
-- Not the times. The database sets them.
grant insert (story_id, family_id, stop_at_seconds, ending_told, may_not_suit),
      update (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) on public.story_checks to authenticated;
grant insert (drawing_id, family_id, language, text) on public.drawing_words to authenticated;

revoke all on function
  public.save_recipe_cards(uuid, text, jsonb),
  public.save_recipe_card(uuid, text), private.save_recipe_card(uuid, text),
  public.save_recipe_english(uuid, jsonb), private.save_recipe_english(uuid, jsonb),
  private.open_recipe(uuid),
  public.may_describe(uuid), private.may_describe(uuid),
  public.set_drawing_consent(uuid, boolean), private.set_drawing_consent(uuid, boolean),
  private.check_cost_paise(), private.drawing_cost_paise(), private.recipe_cost_paise(), private.setup_cost_paise()
from public, anon, authenticated;
grant execute on function
  public.save_recipe_cards(uuid, text, jsonb),
  public.save_recipe_card(uuid, text), private.save_recipe_card(uuid, text),
  public.save_recipe_english(uuid, jsonb), private.save_recipe_english(uuid, jsonb),
  public.may_describe(uuid), private.may_describe(uuid),
  public.set_drawing_consent(uuid, boolean), private.set_drawing_consent(uuid, boolean)
to authenticated;
