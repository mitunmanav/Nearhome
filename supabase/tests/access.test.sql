-- Two families. Nobody may see or touch the other one.
\set ON_ERROR_STOP 1
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- parent A
  ('00000000-0000-0000-0000-0000000000a2'), -- grandparent A
  ('00000000-0000-0000-0000-0000000000a3'), -- child A
  ('00000000-0000-0000-0000-0000000000b1'), -- parent B
  ('00000000-0000-0000-0000-0000000000c1'); -- stranger

create schema t; grant usage on schema t to authenticated, anon;
create table t.kept (key text primary key, value text);
grant all on t.kept to authenticated, anon;

create function t.login(who text, guest boolean default false) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', '00000000-0000-0000-0000-0000000000' || who, 'is_anonymous', guest)::text, false);
end $$;
create function t.check(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', label; end if; end $$;
-- Runs a statement that must be refused, or must change nothing.
create function t.refused(statement text, label text, wanted text default null) returns void language plpgsql as $$
declare changed bigint;
begin
  begin
    execute statement;
    get diagnostics changed = row_count;
  exception when others then
    if wanted is not null and sqlerrm not like '%' || wanted || '%' then
      raise exception 'FAILED: % (got "%")', label, sqlerrm;
    end if;
    return;
  end;
  if wanted is not null or changed > 0 then raise exception 'FAILED: % was allowed', label; end if;
end $$;
create function t.get(k text) returns text language sql as $$ select value from t.kept where key = k $$;
create function t.keep(k text, v text) returns void language sql as $$
  insert into t.kept values (k, v) on conflict (key) do update set value = excluded.value $$;

set role authenticated;

-- Setup
select t.login('a1');
select t.keep('famA', public.create_family('Rao family', 'Anu', 'Meera', 'Lakshmi', 'Nani', 'hi-IN')::text);
select t.keep('nani', (select id::text from public.members where role = 'grandparent'));
select t.keep('meera', (select id::text from public.members where role = 'child'));
select t.check((select count(*) from public.members) = 3, 'parent sees three people');
select t.keep('linkNani', public.create_invite(t.get('nani')::uuid));
select t.keep('linkKid', public.create_invite(t.get('meera')::uuid));

select t.login('b1');
select t.keep('famB', public.create_family('Das family', 'Rik', 'Tuli', 'Mina', 'Thakuma', 'bn-IN')::text);
select t.refused(format('select public.create_invite(%L)', t.get('nani')), 'other parent makes link', 'not allowed');

-- Links
select t.check(public.peek_invite(t.get('linkNani')) ->> 'child_name' = 'Meera', 'link shows child name');
select t.check(public.peek_invite('wrong') is null, 'wrong link shows nothing');
select t.login('a2', true);
select t.refused($$select public.create_family('x','x','x','x','x','hi-IN')$$, 'guest makes family', 'parent account needed');
select t.refused($$select public.accept_invite('wrong')$$, 'wrong link', 'link_not_valid');
select t.check(public.accept_invite(t.get('linkNani')) = 'grandparent', 'grandparent joins');
select t.check(public.accept_invite(t.get('linkNani')) = 'grandparent', 'same phone may tap again');
select t.check((select count(*) from public.consents where kind = 'recording') = 1, 'recording consent is kept');
select t.login('c1', true);
select t.refused(format('select public.accept_invite(%L)', t.get('linkNani')), 'link used twice', 'link_already_used');
select t.login('a3', true);
select t.check(public.accept_invite(t.get('linkKid')) = 'child', 'child joins');

-- Grandparent tells a story
select t.login('a2', true);
insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type, approved_at)
  values ('11111111-1111-1111-1111-111111111111', t.get('famA')::uuid, t.get('nani')::uuid, 'hi-IN',
          t.get('famA') || '/stories/11111111-1111-1111-1111-111111111111/recording.webm', 'audio/webm', now());
select t.check((select approved_at is null from public.stories), 'story never starts approved');
insert into storage.objects (bucket_id, name) values ('family', (select audio_path from public.stories));
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('famA') || '/stray.webm'), 'stray file');
select t.check((select count(*) from public.claim_story('11111111-1111-1111-1111-111111111111')) = 1, 'first phone claims work');
select t.check((select count(*) from public.claim_story('11111111-1111-1111-1111-111111111111')) = 0, 'second phone waits');
select public.save_story_cards('11111111-1111-1111-1111-111111111111', 'The crow', 12.5,
  '[{"position":1,"text_original":"एक कौआ था","text_english":"There was a crow","start_seconds":0,"end_seconds":4}]',
  '[{"position":1,"word":"कौआ","romanised":"kaua","meaning":"crow","start_seconds":1,"end_seconds":1.5}]');
select t.check((select status from public.stories) = 'ready', 'cards make it ready');
select t.refused($$update public.stories set approved_at = now()$$, 'grandparent approves', 'only a parent');

-- Child waits for approval
select t.login('a3', true);
select t.check((select count(*) from public.stories) = 0, 'child sees nothing before approval');
select t.check((select count(*) from public.cards) = 0, 'child sees no cards before approval');
select t.check((select count(*) from storage.objects) = 0, 'child hears nothing before approval');
select t.check((select count(*) from public.invites) = 0, 'child sees no links');
select t.login('a1');
update public.stories set approved_at = now();
select t.check((select approved_by = auth.uid() from public.stories), 'approval names the parent');
select t.login('a2', true);
select t.refused($$update public.stories set stop_at_seconds = 99$$, 'teller moves stop after approval', 'only a parent');
select t.login('a3', true);
select t.check((select count(*) from public.stories) = 1, 'child sees approved story');
select t.check((select count(*) from public.cards) = 1 and (select count(*) from public.words) = 1, 'child sees cards');
select t.check((select count(*) from storage.objects) = 1, 'child hears approved story');
select t.refused($$update public.stories set title = 'x'$$, 'child edits story');
select t.refused($$delete from public.stories$$, 'child deletes story');
select t.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values (gen_random_uuid(), %L, %L, 'hi-IN', 'x', 'audio/webm')$$, t.get('famA'), t.get('nani')), 'child tells as nani');

-- Outsiders: other parent, stranger, nobody
reset role;
create function t.sees_nothing(label text) returns void language plpgsql as $$
begin
  perform t.check(not exists (select 1 from public.families where id = t.get('famA')::uuid), label || ' families');
  perform t.check(not exists (select 1 from public.members where family_id = t.get('famA')::uuid), label || ' members');
  perform t.check(not exists (select 1 from public.invites where family_id = t.get('famA')::uuid), label || ' invites');
  perform t.check(not exists (select 1 from public.consents where family_id = t.get('famA')::uuid), label || ' consents');
  perform t.check(not exists (select 1 from public.stories where family_id = t.get('famA')::uuid), label || ' stories');
  perform t.check(not exists (select 1 from public.cards where family_id = t.get('famA')::uuid), label || ' cards');
  perform t.check(not exists (select 1 from public.words where family_id = t.get('famA')::uuid), label || ' words');
  perform t.check(not exists (select 1 from public.usage_events where family_id = t.get('famA')::uuid), label || ' usage');
  perform t.check(not exists (select 1 from storage.objects), label || ' files');
end $$;
set role authenticated;
select t.login('b1'); select t.sees_nothing('other parent');
select t.login('c1', true); select t.sees_nothing('stranger');
select t.login('b1');
select t.refused(format('update public.families set name = ''x'' where id = %L', t.get('famA')), 'other parent renames');
select t.refused(format('delete from public.families where id = %L', t.get('famA')), 'other parent deletes');
select t.refused(format('update public.stories set title = ''x'' where family_id = %L', t.get('famA')), 'other parent edits story');
select t.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values (gen_random_uuid(), %L, %L, 'hi-IN', 'x', 'audio/webm')$$, t.get('famB'), t.get('nani')), 'story with foreign teller');
select t.refused(format('select public.reserve_usage(%L, gen_random_uuid(), ''story'', 1, 1)', t.get('famA')), 'other parent spends', 'not allowed');
select t.refused($$insert into public.usage_events (family_id, product, units, cost_paise) values (gen_random_uuid(), 'x', 1, 0)$$, 'usage by hand', 'permission denied');
select t.refused($$insert into public.members (family_id, role, display_name) values (gen_random_uuid(), 'parent', 'x')$$, 'member by hand', 'permission denied');
select t.refused($$update public.members set role = 'parent'$$, 'role change', 'permission denied');
select t.refused($$update public.members set user_id = auth.uid()$$, 'user swap', 'permission denied');

reset role; set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused('select * from public.stories', 'signed out reads', 'permission denied');
select t.refused($$select public.create_family('x','x','x','x','x','hi-IN')$$, 'signed out makes family', 'permission denied');
select t.refused($$select public.accept_invite('x')$$, 'signed out joins', 'permission denied');
select t.check(public.peek_invite('x') is null, 'signed out may peek with a token only');

-- Limits
reset role; set role authenticated;
select t.login('a2', true);
select public.reserve_usage(t.get('famA')::uuid, '22222222-2222-2222-2222-222222222222', 'story', 5, 600) from generate_series(1, 5);
select t.login('a1');
select t.check((select count(*) from public.usage_events) = 1, 'retrying one story is paid once');
select t.login('a2', true);
select public.reserve_usage(t.get('famA')::uuid, gen_random_uuid(), 'story', 5, 600) from generate_series(1, 2);
select t.refused(format('select public.reserve_usage(%L, gen_random_uuid(), ''story'', 1, 1)', t.get('famA')), 'fourth story in a day', 'limit_family');
select t.refused(format('select public.reserve_usage(%L, gen_random_uuid(), ''voice'', 1, 999999)', t.get('famA')), 'over the daily rupee cap', 'limit_app');

-- A new link moves a person to a new phone; the old phone loses access.
select t.login('a1');
select t.keep('linkNani2', public.create_invite(t.get('nani')::uuid));
select t.login('c1', true);
select t.refused(format('select public.accept_invite(%L)', t.get('linkNani')), 'old link after new one', 'link_not_valid');
select t.check(public.accept_invite(t.get('linkNani2')) = 'grandparent', 'new phone joins');
select t.login('a2', true);
select t.check((select count(*) from public.families) = 0, 'old phone loses access');

-- Deleting a family leaves nothing behind
select t.login('a1');
delete from public.families where id = t.get('famA')::uuid;
reset role;
select t.check((select count(*) from public.stories) + (select count(*) from public.cards) + (select count(*) from public.words)
  + (select count(*) from public.invites) + (select count(*) from public.consents) = 0, 'family delete is complete');
drop schema t cascade;
