-- Closes small gaps: more people in a family, links that can be switched off, corrections on story
-- cards, the child's own voice in "And then?", and deleting a whole family.

-- People ---------------------------------------------------------------------

alter table private.limits add column people_per_family integer not null default 8;

-- Adds a child or a grandparent. There is no way to add a parent. The lock makes two phones take turns.
create function private.add_person(target_family uuid, person_role public.member_role, person_name text, person_called_as text, person_language text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  added uuid;
begin
  if private.my_role(target_family) is distinct from 'parent' or person_role is null or person_role = 'parent' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('people ' || target_family::text, 0));
  if (select count(*) from public.members m where m.family_id = target_family)
     >= (select people_per_family from private.limits) then
    raise exception 'too_many_people' using errcode = 'P0001';
  end if;
  insert into public.members (family_id, role, display_name, called_as, language)
    values (
      target_family, person_role, btrim(person_name),
      case when person_role = 'grandparent' then btrim(person_called_as) end,
      case when person_role = 'grandparent' then person_language else 'en-IN' end
    )
    returning id into added;
  return added;
end $$;

create function public.add_person(target_family uuid, person_role public.member_role, person_name text, person_called_as text, person_language text)
returns uuid language sql security invoker set search_path = '' as $$
  select private.add_person(target_family, person_role, person_name, person_called_as, person_language)
$$;

-- As before, and the names of all children, because a family may have several now.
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
    and (i.expires_at > now() or i.opened_by = (select auth.uid()))
$$;

-- Links and phones -----------------------------------------------------------

-- Switches off a link that nobody has opened yet. A phone that is already in stays in.
create function private.cancel_invite(target_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.members m where m.id = target_member and private.my_role(m.family_id) = 'parent'
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.invites i set cancelled_at = now()
   where i.member_id = target_member and i.opened_at is null and i.cancelled_at is null;
end $$;

-- Takes the phone away from a child or a grandparent, and every link that they had. All rules look
-- at members.user_id, so the phone is out with its next request.
create function private.sign_out_phone(target_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.members m
    where m.id = target_member and m.role <> 'parent' and private.my_role(m.family_id) = 'parent'
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Links first, in the same order as accept_invite, so that the two can't block each other.
  update public.invites i set cancelled_at = now() where i.member_id = target_member and i.cancelled_at is null;
  update public.members m set user_id = null where m.id = target_member;
end $$;

create function public.cancel_invite(target_member uuid)
returns void language sql security invoker set search_path = '' as $$ select private.cancel_invite(target_member) $$;
create function public.sign_out_phone(target_member uuid)
returns void language sql security invoker set search_path = '' as $$ select private.sign_out_phone(target_member) $$;

-- Deleting a family ----------------------------------------------------------

-- Phones like to type a curly apostrophe and a capital letter. Neither should stand in the way.
create function private.plain_name(name text) returns text
language sql immutable set search_path = '' as $$ select translate(lower(btrim(name)), '’‘', '''''') $$;

-- Only the owner, only with the family's name, and only once every file is gone. SQL can't delete
-- files, and without the rows nobody could any more. The notes of what was spent stay.
create function private.delete_family(target_family uuid, typed_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  real_name text;
begin
  select f.name into real_name from public.families f
   where f.id = target_family and f.owner_id = auth.uid() for update;
  if real_name is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if private.plain_name(typed_name) is distinct from private.plain_name(real_name) then
    raise exception 'wrong_name' using errcode = 'P0001';
  end if;
  if exists (select 1 from storage.objects o where o.bucket_id = 'family' and o.name like target_family::text || '/%') then
    raise exception 'files_left' using errcode = 'P0001';
  end if;
  delete from public.families f where f.id = target_family;
end $$;

create function public.delete_family(target_family uuid, typed_name text)
returns void language sql security invoker set search_path = '' as $$ select private.delete_family(target_family, typed_name) $$;

-- The function is the only way now. Deleting the row by hand would leave the files behind.
drop policy "owner deletes family" on public.families;
revoke delete on public.families from authenticated;

-- Card text ------------------------------------------------------------------

-- When the grandparent said that the computer heard this card wrong. A parent's look clears it.
alter table public.cards add column marked_at timestamptz;

-- As before, but once the cards are made, only a parent may touch them and the words. Waiting for
-- the approval would be too late: the text could change while the parent's page is open, and the
-- yes would then be for a text that no parent has seen. The run that makes the cards is not in the
-- way, because it saves them first and calls the story ready last.
drop policy "add with story" on public.cards;
drop policy "remove with story" on public.cards;
drop policy "add with story" on public.words;
drop policy "remove with story" on public.words;
create policy "parent adds, teller until it is ready" on public.cards for insert to authenticated
  with check (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or (private.is_me(s.teller_id) and s.status <> 'ready'))));
create policy "parent removes, teller until it is ready" on public.cards for delete to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or (private.is_me(s.teller_id) and s.status <> 'ready'))));
create policy "parent adds, teller until it is ready" on public.words for insert to authenticated
  with check (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or (private.is_me(s.teller_id) and s.status <> 'ready'))));
create policy "parent removes, teller until it is ready" on public.words for delete to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (private.my_role(s.family_id) = 'parent' or (private.is_me(s.teller_id) and s.status <> 'ready'))));

-- As before, and once a story or recipe is ready, only a parent changes its title or language, or
-- sends it back to an earlier step. Otherwise its text could be written again after all.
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
    if old.status = 'ready'
       and (new.title is distinct from old.title or new.language <> old.language or new.status <> old.status)
       and private.my_role(old.family_id) is distinct from 'parent' then
      raise exception 'only a parent changes a ready story' using errcode = '42501';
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

-- As before, but only for a story that has no cards yet. A slow run that comes second can't write
-- over a parent's corrections, or change what the child already sees. The lock is for a parent who
-- says yes at the same moment.
create or replace function public.save_story_cards(
  target_story uuid, story_title text, stop_at numeric, card_rows jsonb, word_rows jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  fam uuid;
begin
  select s.family_id into fam from public.stories s
   where s.id = target_story and s.kind = 'story' and s.status <> 'ready' and s.approved_at is null for update;
  if fam is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.cards where story_id = target_story;
  delete from public.words where story_id = target_story;
  insert into public.cards (story_id, family_id, position, text_original, text_english, start_seconds, end_seconds)
    select target_story, fam, r.position, r.text_original, r.text_english, r.start_seconds, r.end_seconds
    from jsonb_to_recordset(card_rows) as r(position smallint, text_original text, text_english text, start_seconds numeric, end_seconds numeric);
  insert into public.words (story_id, family_id, position, word, romanised, meaning, start_seconds, end_seconds)
    select target_story, fam, r.position, r.word, r.romanised, r.meaning, r.start_seconds, r.end_seconds
    from jsonb_to_recordset(word_rows) as r(position smallint, word text, romanised text, meaning text, start_seconds numeric, end_seconds numeric);
  update public.stories
     set title = story_title, stop_at_seconds = stop_at, status = 'ready', error_code = null, busy_until = null
   where id = target_story;
end $$;

-- Only a parent, only a story that has its cards.
create function private.open_story(target_story uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.stories s
   where s.id = target_story and s.kind = 'story' and s.status = 'ready' and private.my_role(s.family_id) = 'parent'
   for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- A parent corrects what the computer wrote. The card keeps its place in the recording, and that
-- place alone decides whether the child sees it. So a later card stays hidden, whatever it says.
create function private.save_story_card(card uuid, new_text text, new_english text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  tidy text := btrim(new_text, E' \t\r\n');
  english text := nullif(btrim(new_english, E' \t\r\n'), '');
begin
  perform private.open_story((select c.story_id from public.cards c where c.id = card));
  if tidy is null or char_length(tidy) not between 1 and 2000 or char_length(english) > 2000 then
    raise exception 'card is empty or too long' using errcode = '23514';
  end if;
  update public.cards c set text_original = tidy, text_english = english, marked_at = null where c.id = card;
end $$;

create function private.save_story_word(target_word uuid, new_word text, new_romanised text, new_meaning text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  tidy text := btrim(new_word);
  spoken text := nullif(btrim(new_romanised), '');
  meant text := btrim(new_meaning);
begin
  perform private.open_story((select w.story_id from public.words w where w.id = target_word));
  if tidy is null or meant is null or char_length(tidy) not between 1 and 60
     or char_length(meant) not between 1 and 120 or char_length(spoken) > 60 then
    raise exception 'word is empty or too long' using errcode = '23514';
  end if;
  update public.words w set word = tidy, romanised = spoken, meaning = meant where w.id = target_word;
end $$;

-- The grandparent says that the computer heard a card of their own story wrong, or takes that back.
-- It changes no text and takes nothing out of the child's room.
create function private.mark_card(card uuid, heard_wrong boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if heard_wrong is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.cards c set marked_at = case when heard_wrong then coalesce(c.marked_at, now()) end
    from public.stories s
   where c.id = card and s.id = c.story_id and s.kind = 'story' and private.is_me(s.teller_id);
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

create function public.save_story_card(card uuid, new_text text, new_english text)
returns void language sql security invoker set search_path = '' as $$ select private.save_story_card(card, new_text, new_english) $$;
create function public.save_story_word(target_word uuid, new_word text, new_romanised text, new_meaning text)
returns void language sql security invoker set search_path = '' as $$ select private.save_story_word(target_word, new_word, new_romanised, new_meaning) $$;
create function public.mark_card(card uuid, heard_wrong boolean)
returns void language sql security invoker set search_path = '' as $$ select private.mark_card(card, heard_wrong) $$;

-- The child's own voice in "And then?" ----------------------------------------

alter table private.limits
  add column voices_waiting_per_family integer not null default 5,
  add column voices_per_story integer not null default 10;

-- A question may name one recording. The row comes first and names the file, as with drawings.
-- Nothing in the app writes down what is said in it.
alter table public.questions
  add column voice_path text unique,
  add column voice_seconds numeric(4, 2),
  -- 15 seconds, and a little for recorders that stop late.
  add constraint questions_voice_check check (
    (voice_path is null and voice_seconds is null)
    or (voice_path is not null and voice_seconds is not null and voice_seconds > 0 and voice_seconds <= 16)
  ),
  -- File rules trust this path, so it can only be this question's own place.
  add constraint questions_voice_path_check check (voice_path in (
    family_id::text || '/stories/' || story_id::text || '/question-' || id::text || '.webm',
    family_id::text || '/stories/' || story_id::text || '/question-' || id::text || '.m4a',
    family_id::text || '/stories/' || story_id::text || '/question-' || id::text || '.ogg'
  ));

-- True while a parent's yes stands. If a child's phone asks, that child counts. On a parent's phone
-- nobody knows who speaks, so there must be a yes for every child, as with drawings.
create function private.voice_agreed(asker uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(bool_and(exists (
    select 1 from public.consents c
    where c.member_id = kid.id and c.kind = 'child_voice' and c.withdrawn_at is null
  )), false)
  from public.members one
  join public.members kid on kid.family_id = one.family_id and kid.role = 'child'
  where one.id = asker and (kid.id = one.id or one.role = 'parent')
$$;

-- For everyone but parents: a recording of a question opens only while the yes stands.
create function private.voice_open(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select path !~ '/question-[^/]*$'
    or exists (select 1 from public.questions q where q.voice_path = path and private.voice_agreed(q.asker_id))
$$;

create function private.set_voice_consent(kid uuid, agreed boolean) returns void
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
      values (fam, kid, 'child_voice', auth.uid())
      on conflict (member_id, kind) do update set given_at = now(), given_by = auth.uid(), withdrawn_at = null
      where consents.withdrawn_at is not null;
  else
    update public.consents c set withdrawn_at = now()
     where c.member_id = kid and c.kind = 'child_voice' and c.withdrawn_at is null;
  end if;
end $$;

create function public.set_voice_consent(kid uuid, agreed boolean)
returns void language sql security invoker set search_path = '' as $$ select private.set_voice_consent(kid, agreed) $$;

-- As before. A question with a recording also needs a parent's yes.
drop policy "child or parent asks about an approved story" on public.questions;
create policy "child or parent asks about an approved story" on public.questions for insert to authenticated
  with check (
    private.my_role(family_id) in ('child', 'parent')
    and private.is_me(asker_id)
    and (voice_path is null or private.voice_agreed(asker_id))
    and exists (
      select 1 from public.stories s
      where s.id = questions.story_id and s.kind = 'story' and s.approved_at is not null and s.status = 'ready'
    )
  );

-- One question waits for a story, as before. On top of that, recordings have a cap for the family
-- and for each story, because they fill the storage.
create function private.cap_voices() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  caps private.limits;
begin
  perform pg_advisory_xact_lock(hashtextextended('voices ' || new.family_id::text, 0));
  select * into caps from private.limits;
  if (select count(*) from public.questions q where q.family_id = new.family_id and q.voice_path is not null and q.heard_at is null) > caps.voices_waiting_per_family
     or (select count(*) from public.questions q where q.story_id = new.story_id and q.voice_path is not null) > caps.voices_per_story then
    raise exception 'too_many_voices' using errcode = 'P0001';
  end if;
  return null;
end $$;

create trigger cap_voices after insert on public.questions
  for each row when (new.voice_path is not null) execute function private.cap_voices();

-- As before, and two things about recorded questions. A grandparent opens one only while a parent's
-- yes stands. The phone that asked may open its own, to see that it arrived. No other child can.
drop policy "family reads its files, child only what is approved" on storage.objects;
create policy "family reads its files, child only what is approved" on storage.objects for select to authenticated
  using (
    bucket_id = 'family' and (
      private.my_role(private.path_family(name)) = 'parent'
      or (private.my_role(private.path_family(name)) = 'grandparent' and private.voice_open(name))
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

-- Only the one file that the asker's own waiting question names, and only while the yes stands.
create policy "asker adds the voice of their question" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'family'
    and exists (
      select 1 from public.questions q join public.stories s on s.id = q.story_id
      where q.voice_path = objects.name
        and q.heard_at is null
        and private.is_me(q.asker_id)
        and private.voice_agreed(q.asker_id)
        and s.approved_at is not null
        and s.status = 'ready'
    )
  );

-- Removing needs nothing new: "parent or teller removes files" covers the story's whole folder.

-- Grants ---------------------------------------------------------------------

-- Not the times. The database sets them.
grant insert (id, voice_path, voice_seconds) on public.questions to authenticated;

revoke all on function
  public.add_person(uuid, public.member_role, text, text, text), private.add_person(uuid, public.member_role, text, text, text),
  public.cancel_invite(uuid), private.cancel_invite(uuid),
  public.sign_out_phone(uuid), private.sign_out_phone(uuid),
  public.delete_family(uuid, text), private.delete_family(uuid, text), private.plain_name(text),
  public.save_story_card(uuid, text, text), private.save_story_card(uuid, text, text),
  public.save_story_word(uuid, text, text, text), private.save_story_word(uuid, text, text, text),
  public.mark_card(uuid, boolean), private.mark_card(uuid, boolean),
  public.set_voice_consent(uuid, boolean), private.set_voice_consent(uuid, boolean),
  private.open_story(uuid), private.voice_agreed(uuid), private.voice_open(text), private.cap_voices()
from public, anon, authenticated;
grant execute on function
  public.add_person(uuid, public.member_role, text, text, text), private.add_person(uuid, public.member_role, text, text, text),
  public.cancel_invite(uuid), private.cancel_invite(uuid),
  public.sign_out_phone(uuid), private.sign_out_phone(uuid),
  public.delete_family(uuid, text), private.delete_family(uuid, text),
  public.save_story_card(uuid, text, text), private.save_story_card(uuid, text, text),
  public.save_story_word(uuid, text, text, text), private.save_story_word(uuid, text, text, text),
  public.mark_card(uuid, boolean), private.mark_card(uuid, boolean),
  public.set_voice_consent(uuid, boolean), private.set_voice_consent(uuid, boolean),
  -- The rules above ask these two in the name of the signed-in person.
  private.voice_agreed(uuid), private.voice_open(text)
to authenticated;
