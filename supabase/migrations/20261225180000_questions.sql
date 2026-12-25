-- "And then?": the child asks what happened next, and the grandparent hears it.
-- A question holds no words. What it says is one fixed sentence in the app.

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  story_id uuid not null,
  asker_id uuid not null,
  asked_at timestamptz not null default now(),
  heard_at timestamptz,
  foreign key (story_id, family_id) references public.stories (id, family_id) on delete cascade,
  foreign key (asker_id, family_id) references public.members (id, family_id) on delete cascade
);
-- Asking twice, or on two phones, makes one waiting question.
create unique index questions_one_waiting_idx on public.questions (story_id) where heard_at is null;
create index questions_story_idx on public.questions (story_id, family_id);
create index questions_asker_idx on public.questions (asker_id, family_id);

alter table public.questions enable row level security;

create policy "family reads questions" on public.questions for select to authenticated
  using (private.my_role(family_id) is not null);
-- The foreign keys make sure that story and asker belong to this same family.
create policy "child or parent asks about an approved story" on public.questions for insert to authenticated
  with check (
    private.my_role(family_id) in ('child', 'parent')
    and private.is_me(asker_id)
    and exists (
      select 1 from public.stories s
      where s.id = questions.story_id and s.approved_at is not null and s.status = 'ready'
    )
  );

-- Marks a question as heard, now. There is no other way to change a question, so nobody
-- can move it, take it back or pick the time. A second call changes nothing.
create function private.hear_question(question uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.questions q join public.stories s on s.id = q.story_id
    where q.id = question and private.is_me(s.teller_id)
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.questions q set heard_at = now() where q.id = question and q.heard_at is null;
end $$;

create function public.hear_question(question uuid)
returns void language sql security invoker set search_path = '' as $$ select private.hear_question(question) $$;

-- Grants ---------------------------------------------------------------------

revoke all on public.questions from anon, authenticated;
grant select on public.questions to authenticated;
-- Only these three. The database sets the times.
grant insert (family_id, story_id, asker_id) on public.questions to authenticated;

revoke all on function public.hear_question(uuid), private.hear_question(uuid) from public, anon, authenticated;
grant execute on function public.hear_question(uuid), private.hear_question(uuid) to authenticated;
