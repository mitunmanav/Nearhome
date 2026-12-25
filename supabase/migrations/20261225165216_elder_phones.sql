-- A grandparent's phone number, for a normal phone call, also to a button phone. A parent adds it.

-- Kept apart from members, because everyone in the family reads that table. The grandparents of
-- one side have no reason to see the number of the other side.
create table public.elder_phones (
  member_id uuid primary key,
  family_id uuid not null,
  -- With the country in front, and nothing but digits after the plus.
  number text not null check (number ~ '^\+[1-9][0-9]{7,14}$'),
  added_at timestamptz not null default now(),
  foreign key (member_id, family_id) references public.members (id, family_id) on delete cascade
);
create index elder_phones_member_idx on public.elder_phones (member_id, family_id);

alter table public.elder_phones enable row level security;

create function private.may_keep_phone(target_member uuid, target_family uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.my_role(target_family) = 'parent' and exists (
    select 1 from public.members
    where id = target_member and family_id = target_family and role = 'grandparent'
  )
$$;
revoke all on function private.may_keep_phone(uuid, uuid) from public, anon, authenticated;
grant execute on function private.may_keep_phone(uuid, uuid) to authenticated;

create policy "parent and child read phone numbers" on public.elder_phones for select to authenticated
  using (private.my_role(family_id) in ('parent', 'child'));
create policy "parent adds a phone number" on public.elder_phones for insert to authenticated
  with check (private.may_keep_phone(member_id, family_id));
create policy "parent changes a phone number" on public.elder_phones for update to authenticated
  using (private.my_role(family_id) = 'parent') with check (private.may_keep_phone(member_id, family_id));
create policy "parent removes a phone number" on public.elder_phones for delete to authenticated
  using (private.my_role(family_id) = 'parent');

revoke all on public.elder_phones from anon, authenticated;
grant select, delete on public.elder_phones to authenticated;
grant insert (member_id, family_id, number), update (member_id, family_id, number) on public.elder_phones to authenticated;
