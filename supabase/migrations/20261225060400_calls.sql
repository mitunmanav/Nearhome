-- The website call. Two phones find each other on a private Realtime channel, one for each
-- grandparent, named call:<member id>. The voices never pass through here.

-- Calls can be switched off ---------------------------------------------------

-- If a grandparent has passed away, or can't be called for any other reason, a parent
-- switches off everything that asks for a call. Recordings stay.
alter table public.members
  add column calls_off boolean not null default false,
  add constraint members_calls_off_check check (not calls_off or role = 'grandparent');

-- The policy "parent edits people" already lets only a parent change a member.
grant update (calls_off) on public.members to authenticated;

-- Who may use a line ----------------------------------------------------------

-- A crooked topic gives no id, and no error.
create function private.call_member(topic text) returns uuid
language sql immutable set search_path = '' as $$
  select case when topic ~ '^call:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then substr(topic, 6)::uuid end
$$;

-- The grandparent's own phone, and the child and parents of the same family. Not another grandparent.
create function private.may_use_call(topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.members elder
    join public.members me on me.family_id = elder.family_id
    where elder.id = private.call_member(topic)
      and elder.role = 'grandparent'
      and not elder.calls_off
      and me.user_id = (select auth.uid())
      and (me.id = elder.id or me.role in ('child', 'parent'))
  )
$$;

revoke all on function private.call_member(text), private.may_use_call(text) from public, anon, authenticated;
grant execute on function private.may_use_call(text) to authenticated;

-- Supabase owns this table and has row level security on already. Turning it on here would fail.
create policy "family listens on its call lines" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and (select private.may_use_call((select realtime.topic()))));
create policy "family speaks on its call lines" on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and (select private.may_use_call((select realtime.topic()))));
