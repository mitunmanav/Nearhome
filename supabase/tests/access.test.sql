-- Two families. Nobody may see or touch the other one.
\set ON_ERROR_STOP 1
-- This file makes many synthetic stories and recipes to test other rules; lift the upload caps
-- for it only. uploads.test.sql checks the real caps.
update private.limits set family_storage_bytes = 1000000000, app_storage_bytes = 10000000000;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- parent A
  ('00000000-0000-0000-0000-0000000000a2'), -- grandparent A
  ('00000000-0000-0000-0000-0000000000a3'), -- child A
  ('00000000-0000-0000-0000-0000000000a4'), -- second grandparent A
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
create function t.story(story text, fam text, teller text) returns void language sql as $$
  insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type)
    values (story::uuid, t.get(fam)::uuid, t.get(teller)::uuid, 'hi-IN', t.get(fam) || '/stories/' || story || '/recording.webm', 'audio/webm') $$;
create function t.ask(fam text, story text, who text) returns void language sql as $$
  insert into public.questions (family_id, story_id, asker_id) values (t.get(fam)::uuid, story::uuid, t.get(who)::uuid) $$;
create function t.drawing(n int, fam text default 'famA', story text default '11111111-1111-1111-1111-111111111111') returns text language sql as $$
  select t.get(fam) || '/stories/' || story || '/drawing-dddddddd-dddd-dddd-dddd-' || lpad(n::text, 12, '0') || '.webp' $$;
create function t.draw(n int, who text, fam text default 'famA', story text default '11111111-1111-1111-1111-111111111111', path text default null) returns void language sql as $$
  insert into public.drawings (id, family_id, story_id, saver_id, file_path, width, height)
    values (('dddddddd-dddd-dddd-dddd-' || lpad(n::text, 12, '0'))::uuid, t.get(fam)::uuid, story::uuid, t.get(who)::uuid,
            coalesce(path, t.drawing(n, fam, story)), 1280, 1600) $$;
create function t.send(path text) returns void language sql as $$
  insert into storage.objects (bucket_id, name) values ('family', path) $$;

-- Realtime reads and writes a trial message in the name of the phone that joins.
create function t.hears(line text, kind text default 'broadcast') returns boolean language plpgsql as $$
begin
  perform set_config('realtime.topic', line, false);
  return exists (select 1 from realtime.messages where extension = kind);
end $$;
create function t.speaks(line text, kind text default 'broadcast') returns void language plpgsql as $$
begin
  perform set_config('realtime.topic', line, false);
  insert into realtime.messages (topic, extension, payload, event, private) values (coalesce(line, ''), kind, '{}', 'call', true);
end $$;
create function t.line_open(line text, label text) returns void language plpgsql as $$
begin
  perform t.speaks(line);
  perform t.speaks(line, 'presence');
  perform t.check(t.hears(line) and t.hears(line, 'presence'), label || ' hears the line');
end $$;
create function t.line_shut(line text, label text) returns void language plpgsql as $$
begin
  perform t.refused(format('select t.speaks(%L)', line), label || ' speaks', 'row-level security');
  perform t.refused(format('select t.speaks(%L, ''presence'')', line), label || ' shows presence', 'row-level security');
  perform t.check(not t.hears(line) and not t.hears(line, 'presence'), label || ' hears nothing');
end $$;

set role authenticated;

-- Setup
select t.login('a1');
select t.keep('famA', public.create_family('Rao family', 'Anu', 'Meera', 'Lakshmi', 'Nani', 'hi-IN')::text);
select t.keep('nani', (select id::text from public.members where role = 'grandparent'));
select t.keep('meera', (select id::text from public.members where role = 'child'));
select t.check((select count(*) from public.members) = 3, 'parent sees three people');
select t.keep('anu', (select id::text from public.members where role = 'parent'));
select t.keep('linkNani', public.create_invite(t.get('nani')::uuid));
select t.keep('linkKid', public.create_invite(t.get('meera')::uuid));

select t.login('b1');
select t.keep('famB', public.create_family('Das family', 'Rik', 'Tuli', 'Mina', 'Thakuma', 'bn-IN')::text);
select t.keep('mina', (select id::text from public.members where role = 'grandparent'));
select t.keep('rik', (select id::text from public.members where role = 'parent'));
select t.refused(format('select public.create_invite(%L)', t.get('nani')), 'other parent makes link', 'not allowed');

-- Links
select t.check(public.peek_invite(t.get('linkNani')) ->> 'child_name' = 'Meera', 'link shows child name');
select t.check(public.peek_invite('wrong') is null, 'wrong link shows nothing');
select t.login('a2', true);
select t.refused($$select public.accept_invite('wrong')$$, 'wrong link', 'link_not_valid');
select t.check(public.accept_invite(t.get('linkNani')) = 'grandparent', 'grandparent joins');
select t.refused($$select public.create_family('x','x','x','x','x','hi-IN')$$, 'guest makes family', 'parent account needed');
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
select t.keep('folder', t.get('famA') || '/stories/11111111-1111-1111-1111-111111111111');
select t.keep('cut1', t.get('folder') || '/bedtime-aaaaaaaa-0001.wav');
select t.keep('cut2', t.get('folder') || '/bedtime-aaaaaaaa-0002.wav');
select t.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values (gen_random_uuid(), %L, %L, 'hi-IN', %L, 'audio/webm')$$,
  t.get('famA'), t.get('nani'), t.get('cut1')), 'recording that poses as a bedtime copy', 'wrong place');
insert into storage.objects (bucket_id, name) values ('family', (select audio_path from public.stories));
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('famA') || '/stray.webm'), 'stray file');
select t.check((select count(*) from public.claim_story('11111111-1111-1111-1111-111111111111')) = 1, 'first phone claims work');
select t.check((select count(*) from public.claim_story('11111111-1111-1111-1111-111111111111')) = 0, 'second phone waits');
select public.save_story_cards('11111111-1111-1111-1111-111111111111', 'The crow', 12.5,
  '[{"position":1,"text_original":"एक कौआ था","text_english":"There was a crow","start_seconds":0,"end_seconds":4},
    {"position":2,"text_original":"उसे प्यास लगी","text_english":"It was thirsty","start_seconds":4,"end_seconds":12.6},
    {"position":3,"text_original":"पानी ऊपर आ गया","text_english":"The water rose","start_seconds":12,"end_seconds":20}]',
  '[{"position":1,"word":"कौआ","romanised":"kaua","meaning":"crow","start_seconds":1,"end_seconds":1.5},
    {"position":2,"word":"पानी","romanised":"paani","meaning":"water","start_seconds":14,"end_seconds":15},
    {"position":3,"word":"प्यास","romanised":"pyaas","meaning":"thirst","start_seconds":null,"end_seconds":null}]');
select t.check((select status from public.stories) = 'ready', 'cards make it ready');
insert into public.story_transcripts (story_id, family_id, text, words)
  values ('11111111-1111-1111-1111-111111111111', t.get('famA')::uuid, 'The whole story', '[]')
  on conflict (story_id) do update set text = excluded.text, words = excluded.words;
select t.check((select count(*) from public.story_transcripts) = 1, 'teller saves and reads what was said');
select t.check((select count(*) from public.cards) = 3 and (select count(*) from public.words) = 3, 'teller sees every card and word');
select t.refused($$update public.stories set approved_at = now()$$, 'grandparent approves', 'only a parent');

-- Only a parent makes the child's copy, and only in the story's own folder
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('cut1')), 'grandparent sends a bedtime copy', 'row-level security');
select t.refused(format('update public.stories set kid_audio_path = %L', t.get('cut1')), 'grandparent sets a bedtime copy', 'only a parent');
select t.login('b1');
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('cut1')), 'other parent sends a bedtime copy', 'row-level security');
select t.refused(format('update public.stories set kid_audio_path = %L', t.get('cut1')), 'other parent sets a bedtime copy');
select t.login('a1');
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('famA') || '/stories/22222222-2222-2222-2222-222222222222/bedtime-aaaaaaaa.wav'), 'bedtime copy for no story', 'row-level security');
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('folder') || '/bedtime-aaaaaaaa/../recording.wav'), 'bedtime copy with a crooked name', 'row-level security');
select t.refused($$update public.stories set kid_audio_path = audio_path$$, 'full recording as bedtime copy', 'wrong place');
select t.refused($$update public.stories set approved_at = now()$$, 'approval without a bedtime copy', 'needs a bedtime copy');
insert into storage.objects (bucket_id, name) values ('family', t.get('cut1')), ('family', t.get('cut2'));
select t.check((select count(*) from public.story_transcripts) = 1, 'parent reads what was said');

-- Child waits for approval
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'anu')$$, 'question before approval', 'row-level security');
select t.login('a3', true);
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'meera')$$, 'child asks before approval', 'row-level security');
select t.check((select count(*) from public.stories) = 0, 'child sees nothing before approval');
select t.check((select count(*) from public.cards) = 0, 'child sees no cards before approval');
select t.check((select count(*) from public.words) = 0, 'child sees no words before approval');
select t.check((select count(*) from storage.objects) = 0, 'child hears nothing before approval');
select t.refused($$select t.draw(1, 'meera')$$, 'child draws before approval', 'row-level security');
select t.refused($$select t.send(t.drawing(1))$$, 'child sends a picture before approval', 'row-level security');
select t.check((select count(*) from public.invites) = 0, 'child sees no links');
select t.login('a1');
update public.stories set approved_at = now(), kid_audio_path = t.get('cut1');
select t.check((select approved_by = auth.uid() from public.stories), 'approval names the parent');
select t.login('a2', true);
select t.refused($$update public.stories set stop_at_seconds = 99$$, 'teller moves stop after approval', 'only a parent');
select t.refused($$update public.stories set kid_audio_path = null$$, 'teller unsets the bedtime copy', 'only a parent');
select t.login('a3', true);
select t.check((select count(*) from public.stories) = 1, 'child sees approved story');
select t.check((select array_agg(position order by position) from public.cards) = array[1, 2]::smallint[], 'child sees cards up to the stop point only');
select t.check((select array_agg(position order by position) from public.words) = array[1, 3]::smallint[], 'child sees words up to the stop point only');
select t.check((select array_agg(name) from storage.objects) = array[t.get('cut1')], 'child can open the bedtime copy and nothing else');
select t.check((select count(*) from public.story_transcripts) = 0, 'child cannot read what was said');
select t.refused(format($$insert into public.story_transcripts (story_id, family_id, text) values ('11111111-1111-1111-1111-111111111111', %L, 'x')$$, t.get('famA')), 'child writes what was said', 'row-level security');
select t.refused($$update public.story_transcripts set text = 'x'$$, 'child changes what was said');
select t.refused($$select transcript from public.stories$$, 'transcript on the story itself', 'does not exist');
select t.refused(format($$insert into storage.objects (bucket_id, name) values ('family', %L)$$, t.get('folder') || '/bedtime-aaaaaaaa-0003.wav'), 'child sends a bedtime copy', 'row-level security');
select t.refused($$delete from storage.objects$$, 'child removes files');
select t.refused($$update public.stories set title = 'x'$$, 'child edits story');
select t.refused($$delete from public.stories$$, 'child deletes story');
select t.refused($$select t.story('77777777-7777-7777-7777-777777777777', 'famA', 'nani')$$, 'child tells as nani', 'row-level security');

-- Moving the stop point without a new copy takes the story out of the room
select t.login('a1');
select t.refused($$update public.stories set kid_audio_path = null$$, 'approved story loses its copy', 'needs a bedtime copy');
update public.stories set stop_at_seconds = 5;
select t.check((select approved_at is null and approved_by is null and kid_audio_path is null from public.stories), 'moving the stop point clears copy and approval');
select t.login('a3', true);
select t.check((select count(*) from public.stories) + (select count(*) from public.cards) + (select count(*) from storage.objects) = 0, 'child loses the story until it is approved again');
select t.login('a1');
update public.stories set approved_at = now(), kid_audio_path = t.get('cut1');
update public.stories set stop_at_seconds = 12.5, kid_audio_path = t.get('cut2');
select t.check((select approved_at is not null from public.stories), 'stop point and new copy together keep the approval');
select t.login('a3', true);
select t.check((select array_agg(name) from storage.objects) = array[t.get('cut2')], 'child can open the new copy, not the old one');
select t.login('a1');
delete from storage.objects where name = t.get('cut1');
select t.check((select count(*) from storage.objects) = 2, 'parent removes the old copy');

-- "And then?": one waiting question for a story, and only its teller marks it heard
select t.login('a3', true);
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'anu')$$, 'child asks as the parent', 'row-level security');
select t.refused($$select t.ask('famB', '11111111-1111-1111-1111-111111111111', 'meera')$$, 'question in another family', 'row-level security');
select t.refused(format($$insert into public.questions (family_id, story_id, asker_id, heard_at) values (%L, '11111111-1111-1111-1111-111111111111', %L, now())$$,
  t.get('famA'), t.get('meera')), 'question that starts as heard', 'permission denied');
select t.refused(format($$insert into public.questions (family_id, story_id, asker_id, asked_at) values (%L, '11111111-1111-1111-1111-111111111111', %L, now())$$,
  t.get('famA'), t.get('meera')), 'question with a time picked by hand', 'permission denied');
select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'meera');
select t.keep('q1', (select id::text from public.questions));
select t.check((select heard_at is null and asker_id = t.get('meera')::uuid from public.questions), 'child asks, and the question waits');
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'meera')$$, 'second waiting question', 'questions_one_waiting_idx');
select t.refused(format('select public.hear_question(%L)', t.get('q1')), 'child marks it heard', 'not allowed');
select t.refused($$update public.questions set heard_at = now()$$, 'question changed by hand', 'permission denied');
select t.refused($$delete from public.questions$$, 'question removed by hand', 'permission denied');
select t.login('a1');
select t.check((select count(*) from public.questions) = 1, 'parent reads the question');
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'anu')$$, 'parent adds a second waiting question', 'questions_one_waiting_idx');
select t.refused(format('select public.hear_question(%L)', t.get('q1')), 'parent marks it heard', 'not allowed');
select t.login('b1');
select t.refused(format('select public.hear_question(%L)', t.get('q1')), 'other parent marks it heard', 'not allowed');
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'meera')$$, 'other parent asks', 'row-level security');
select t.login('a2', true);
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'nani')$$, 'grandparent asks', 'row-level security');
select t.refused($$select public.hear_question(gen_random_uuid())$$, 'question that is not there', 'not allowed');
select t.refused($$update public.questions set asked_at = now()$$, 'teller changes a question by hand', 'permission denied');
select t.check((select heard_at is null from public.questions), 'still waiting after every refused try');
select public.hear_question(t.get('q1')::uuid);
select t.check((select heard_at is not null and asker_id = t.get('meera')::uuid from public.questions), 'teller marks it heard, and nothing else changes');
select t.keep('heard', (select heard_at::text from public.questions));
select public.hear_question(t.get('q1')::uuid);
select t.check((select heard_at = t.get('heard')::timestamptz from public.questions), 'hearing it again keeps the first time');
select t.login('a1');
select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'anu');
select t.check((select count(*) = 2 and count(heard_at) = 1 from public.questions), 'parent may ask again once it was heard');

-- Drawings: child or parent adds, the family sees, only a parent removes
select t.login('a3', true);
select t.refused($$select t.send(t.drawing(1))$$, 'picture without a row', 'row-level security');
select t.refused($$select t.draw(1, 'anu')$$, 'child draws in the parent''s name', 'row-level security');
select t.refused($$select t.draw(1, 'meera', 'famB')$$, 'drawing in another family', 'row-level security');
select t.refused($$select t.draw(1, 'meera', path => t.get('folder') || '/bedtime-aaaaaaaa-0009.wav')$$, 'drawing that poses as a bedtime copy', 'drawings_file_path_check');
select t.refused($$select t.draw(1, 'meera', path => t.drawing(2))$$, 'drawing with another one''s path', 'drawings_file_path_check');
select t.refused($$select t.draw(1, 'meera', path => t.drawing(1, story => '99999999-9999-9999-9999-999999999999'))$$, 'drawing in another story''s folder', 'drawings_file_path_check');
select t.refused($$select t.draw(1, 'meera', path => replace(t.drawing(1), '.webp', '.svg'))$$, 'another kind of file', 'drawings_file_path_check');
select t.refused($$select t.draw(1, 'meera', story => '99999999-9999-9999-9999-999999999999')$$, 'drawing for no story', 'row-level security');
select t.refused(format($$insert into public.drawings (id, family_id, story_id, saver_id, file_path, width, height, created_at)
  values ('dddddddd-dddd-dddd-dddd-000000000001', %L, '11111111-1111-1111-1111-111111111111', %L, t.drawing(1), 1, 1, now())$$, t.get('famA'), t.get('meera')), 'drawing with a time picked by hand', 'permission denied');
select t.draw(1, 'meera');
select t.refused($$select t.draw(1, 'meera')$$, 'same drawing twice', 'duplicate key');
select t.refused($$select t.send(t.drawing(2))$$, 'picture that no row names', 'row-level security');
select t.refused($$select t.send(replace(t.drawing(1), '.webp', '.jpg'))$$, 'second picture for one row', 'row-level security');
select t.refused($$select t.send(t.drawing(1) || '.webp')$$, 'picture with a longer name', 'row-level security');
select t.refused($$select t.send(upper(t.drawing(1)))$$, 'picture in capital letters', 'row-level security');
select t.refused($$insert into storage.objects (bucket_id, name) values ('other', t.drawing(1))$$, 'picture in another bucket', 'row-level security');
select t.login('a1');
select t.refused($$select t.send(t.drawing(1))$$, 'parent sends the picture for the child''s row', 'row-level security');
select t.login('a3', true);
select t.send(t.drawing(1));
select t.refused($$select t.send(t.drawing(1))$$, 'picture sent twice', 'duplicate key');
select t.refused($$insert into storage.objects (bucket_id, name) values ('family', t.drawing(1)) on conflict (bucket_id, name) do update set name = excluded.name$$, 'picture put over another', 'row-level security');
select t.refused($$update storage.objects set name = name$$, 'child changes a file');
select t.check((select array_agg(name order by name) from storage.objects) = (select array_agg(n order by n) from unnest(array[t.get('cut2'), t.drawing(1)]) as n), 'child opens the bedtime copy and the drawing, nothing else');
select t.refused($$update public.drawings set width = 2$$, 'child changes a drawing', 'permission denied');
select t.refused($$delete from public.drawings$$, 'child removes a drawing');
select t.refused($$delete from storage.objects$$, 'child removes a picture');
select t.login('a2', true);
select t.check((select count(*) from public.drawings) = 1 and (select count(*) from storage.objects where name = t.drawing(1)) = 1, 'grandparent sees the drawing');
select t.refused($$select t.draw(2, 'nani')$$, 'grandparent draws', 'row-level security');
select t.refused($$select t.draw(2, 'meera')$$, 'grandparent draws as the child', 'row-level security');
select t.refused($$delete from public.drawings$$, 'grandparent removes a drawing');
select t.refused($$update public.drawings set width = 2$$, 'grandparent changes a drawing', 'permission denied');
select t.login('b1');
select t.refused($$select t.draw(2, 'meera')$$, 'other parent draws', 'row-level security');
select t.refused($$select t.draw(2, 'rik', 'famB')$$, 'other parent uses a story of this family', 'row-level security');
select t.refused($$select t.send(t.drawing(2))$$, 'other parent sends a picture', 'row-level security');
select t.refused($$delete from public.drawings$$, 'other parent removes a drawing');
select t.login('c1', true);
select t.refused($$select t.draw(2, 'meera')$$, 'stranger draws', 'row-level security');
select t.login('a1');
select t.draw(2, 'anu');
select t.send(t.drawing(2));
select t.refused($$update public.drawings set width = 2$$, 'parent changes a drawing', 'permission denied');
-- Two phones at the same moment can't be tried here. The lock in cap_drawings is for that.
do $$ begin for i in 3..10 loop perform t.draw(i, 'anu'); end loop; end $$;
select t.refused($$select t.draw(11, 'anu')$$, 'eleventh drawing', 'too_many_drawings');
select t.login('a3', true);
select t.refused($$select t.draw(11, 'meera')$$, 'eleventh drawing by the child', 'too_many_drawings');
select t.login('b1');
select t.refused($$select t.draw(11, 'meera')$$, 'outsider learns nothing about the cap', 'row-level security');
select t.login('a1');
delete from storage.objects where name = t.drawing(2);
delete from public.drawings where file_path <> t.drawing(1);
select t.check((select count(*) from public.drawings) = 1, 'parent removes drawings');
-- Out of the room: the child loses drawings too, and nobody adds one
update public.stories set approved_at = null;
select t.refused($$select t.draw(3, 'anu')$$, 'parent draws a story that is not approved', 'row-level security');
select t.login('a3', true);
select t.check((select count(*) from public.drawings) + (select count(*) from storage.objects) = 0, 'child loses the drawing with its story');
select t.refused($$select t.draw(3, 'meera')$$, 'child draws after approval is taken back', 'row-level security');
select t.login('a1');
select t.refused($$update public.stories set kind = 'recipe'$$, 'story that turns into a recipe', 'story cannot move');
update public.stories set approved_at = now();
select t.draw(3, 'anu');
update public.stories set approved_at = null;
select t.refused($$select t.send(t.drawing(3))$$, 'picture after approval is taken back', 'row-level security');
update public.stories set approved_at = now();
delete from public.drawings where file_path = t.drawing(3);

-- Story check: only a parent saves and reads it, and it holds no words
select t.login('a2', true);
select t.refused(format($$insert into public.story_checks (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) values ('11111111-1111-1111-1111-111111111111', %L, 12.5, true, false)$$, t.get('famA')), 'grandparent saves a check', 'row-level security');
select t.login('a3', true);
select t.refused(format($$insert into public.story_checks (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) values ('11111111-1111-1111-1111-111111111111', %L, 12.5, true, false)$$, t.get('famA')), 'child saves a check', 'row-level security');
select t.login('b1');
select t.refused(format($$insert into public.story_checks (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) values ('11111111-1111-1111-1111-111111111111', %L, 12.5, true, false)$$, t.get('famA')), 'other parent saves a check', 'row-level security');
select t.refused(format($$insert into public.story_checks (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) values ('11111111-1111-1111-1111-111111111111', %L, 12.5, true, false)$$, t.get('famB')), 'check of another family''s story', 'foreign key');
select t.login('a1');
insert into public.story_checks (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) values ('11111111-1111-1111-1111-111111111111', t.get('famA')::uuid, 5, false, false);
insert into public.story_checks (story_id, family_id, stop_at_seconds, ending_told, may_not_suit) values ('11111111-1111-1111-1111-111111111111', t.get('famA')::uuid, 12.5, true, false)
  on conflict (story_id) do update set family_id = excluded.family_id, stop_at_seconds = excluded.stop_at_seconds, ending_told = excluded.ending_told, may_not_suit = excluded.may_not_suit;
select t.check((select ending_told and stop_at_seconds = 12.5 from public.story_checks), 'parent saves, renews and reads a check');
select t.refused($$delete from public.story_checks$$, 'check removed by hand', 'permission denied');
select t.check((select approved_at is not null from public.stories), 'a warning takes nothing out of the room');
select t.login('a2', true);
select t.check((select count(*) from public.story_checks) = 0, 'grandparent sees no check');
select t.refused($$update public.story_checks set ending_told = false$$, 'grandparent changes a check');
select t.login('a3', true);
select t.check((select count(*) from public.story_checks) = 0, 'child sees no check');
select t.refused($$update public.story_checks set ending_told = false$$, 'child changes a check');

-- Drawing read aloud: nothing without a parent's yes, and nothing more once it is taken back
reset role;
create function t.describe(n int, fam text default 'famA') returns void language sql as $$
  insert into public.drawing_words (drawing_id, family_id, language, text) values (('dddddddd-dddd-dddd-dddd-' || lpad(n::text, 12, '0'))::uuid, t.get(fam)::uuid, 'hi-IN', 'A blue bird') $$;
create function t.pay_drawing(n int) returns void language sql as $$ select public.reserve_usage(('dddddddd-dddd-dddd-dddd-' || lpad(n::text, 12, '0'))::uuid, 'drawing') $$;
set role authenticated;
select t.keep('words1', replace(t.drawing(1), '.webp', '.mp3'));
select t.login('a2', true);
select t.refused($$select t.pay_drawing(1)$$, 'drawing described without consent', 'no_consent');
select t.refused($$select t.describe(1)$$, 'words saved without consent', 'row-level security');
select t.check(not public.may_describe('dddddddd-dddd-dddd-dddd-000000000001'), 'no consent means no');
select t.refused(format('select public.set_drawing_consent(%L, true)', t.get('meera')), 'grandparent consents for the child', 'not allowed');
select t.refused(format($$insert into public.consents (family_id, member_id, kind) values (%L, %L, 'child_drawing')$$, t.get('famA'), t.get('meera')), 'consent by hand', 'permission denied');
select t.login('a3', true);
select t.refused(format('select public.set_drawing_consent(%L, true)', t.get('meera')), 'child consents alone', 'not allowed');
select t.login('b1');
select t.refused(format('select public.set_drawing_consent(%L, true)', t.get('meera')), 'other parent consents', 'not allowed');
select t.login('a1');
select t.refused(format('select public.set_drawing_consent(%L, true)', t.get('nani')), 'drawing consent for a grandparent', 'not allowed');
select t.refused(format('select public.set_drawing_consent(%L, null)', t.get('meera')), 'consent that says nothing', 'not allowed');
select public.set_drawing_consent(t.get('meera')::uuid, true);
select t.check((select given_by = auth.uid() and withdrawn_at is null from public.consents where kind = 'child_drawing'), 'consent names the parent');
select t.refused($$select t.pay_drawing(1)$$, 'parent has a drawing described', 'not allowed');
select t.refused($$select t.describe(1)$$, 'parent writes drawing words', 'row-level security');
select t.login('a3', true);
select t.refused($$select t.pay_drawing(1)$$, 'child has a drawing described', 'not allowed');
select t.refused($$select t.describe(1)$$, 'child writes drawing words', 'row-level security');
select t.login('a4', true);
select t.refused($$select t.pay_drawing(1)$$, 'someone outside has a drawing described', 'not allowed');
select t.login('b1');
select t.refused($$select t.pay_drawing(1)$$, 'other parent has a drawing described', 'not allowed');
select t.check(not public.may_describe('dddddddd-dddd-dddd-dddd-000000000001'), 'outsider learns nothing about consent');
select t.login('a2', true);
select t.refused($$select t.send(t.get('words1'))$$, 'sound before its words', 'row-level security');
select t.pay_drawing(1);
select t.describe(1);
select t.refused($$select t.describe(1)$$, 'drawing described twice', 'duplicate key');
select t.refused($$update public.drawing_words set text = 'x'$$, 'drawing words changed', 'permission denied');
select t.refused($$select t.send(replace(t.drawing(2), '.webp', '.mp3'))$$, 'sound for no drawing', 'row-level security');
select t.login('a1');
select t.refused($$select t.send(t.get('words1'))$$, 'parent sends the sound', 'row-level security');
select t.check((select count(*) from public.drawing_words) = 1, 'parent reads what the computer said');
select public.set_drawing_consent(t.get('meera')::uuid, false);
select t.check((select withdrawn_at is not null from public.consents where kind = 'child_drawing'), 'consent is taken back');
select t.login('a2', true);
select t.refused($$select t.pay_drawing(1)$$, 'drawing described after consent is taken back', 'no_consent');
select t.refused($$select t.send(t.get('words1'))$$, 'sound sent after consent is taken back', 'row-level security');
select t.check(not public.may_describe('dddddddd-dddd-dddd-dddd-000000000001'), 'taken back means no');
select t.login('a1');
select public.set_drawing_consent(t.get('meera')::uuid, true);
select t.check((select count(*) = 1 and count(withdrawn_at) = 0 from public.consents where kind = 'child_drawing'), 'consent can be given again');
select t.login('a2', true);
select t.send(t.get('words1'));
select t.login('a3', true);
select t.check((select count(*) from public.drawing_words) = 0, 'child reads no drawing words');
select t.check((select count(*) from storage.objects where name = t.get('words1')) = 0, 'child opens no drawing sound');
-- A drawing that a parent's phone saved needs a yes for every child
reset role;
insert into public.members (family_id, role, display_name) values (t.get('famA')::uuid, 'child', 'Kabir');
select t.keep('kabir', (select id::text from public.members where display_name = 'Kabir'));
set role authenticated;
select t.login('a1');
select t.draw(4, 'anu');
select t.check(public.may_describe('dddddddd-dddd-dddd-dddd-000000000001'), 'own child''s consent is enough for own drawing');
select t.check(not public.may_describe('dddddddd-dddd-dddd-dddd-000000000004'), 'one of two children is not enough');
select public.set_drawing_consent(t.get('kabir')::uuid, true);
select t.check(public.may_describe('dddddddd-dddd-dddd-dddd-000000000004'), 'both children are enough');
delete from public.drawings where file_path = t.drawing(4);
delete from storage.objects where name = t.get('words1');
reset role;
delete from public.members where id = t.get('kabir')::uuid;
-- The words go with their drawing
insert into public.drawings (id, family_id, story_id, saver_id, file_path, width, height)
  values ('dddddddd-dddd-dddd-dddd-000000000005', t.get('famA')::uuid, '11111111-1111-1111-1111-111111111111', null, t.drawing(5), 1, 1);
insert into public.drawing_words (drawing_id, family_id, language, text) values ('dddddddd-dddd-dddd-dddd-000000000005', t.get('famA')::uuid, 'hi-IN', 'x');
set role authenticated;
delete from public.drawings where file_path = t.drawing(5);
select t.check((select count(*) from public.drawing_words) = 1, 'words go with their drawing');

-- Recipes: a photo, no sound, no secret, and nothing for the child before a parent's yes
reset role;
create function t.recipe(recipe text, fam text, teller text, path text default null) returns void language sql as $$
  insert into public.stories (id, family_id, teller_id, kind, language, photo_path, photo_width, photo_height, approved_at)
    values (recipe::uuid, t.get(fam)::uuid, t.get(teller)::uuid, 'recipe', 'hi-IN',
            coalesce(path, t.get(fam) || '/stories/' || recipe || '/recipe.jpg'), 1200, 1600, now()) $$;
set role authenticated;
select t.keep('rec', 'eeeeeeee-eeee-eeee-eeee-000000000001');
select t.keep('photo', t.get('famA') || '/stories/' || t.get('rec') || '/recipe.jpg');
select t.login('a3', true);
select t.refused($$select t.recipe(t.get('rec'), 'famA', 'nani')$$, 'child adds a recipe', 'row-level security');
select t.login('b1');
select t.refused($$select t.recipe(t.get('rec'), 'famA', 'nani')$$, 'other parent adds a recipe', 'row-level security');
select t.login('a2', true);
select t.refused($$select t.recipe(t.get('rec'), 'famA', 'nani', t.get('cut2'))$$, 'photo that names a bedtime copy', 'photo is in the wrong place');
select t.refused($$select t.recipe(t.get('rec'), 'famA', 'nani', t.get('folder') || '/recording.webm')$$, 'photo that names a recording', 'photo is in the wrong place');
select t.refused(format($$insert into public.stories (id, family_id, teller_id, kind, language, audio_path, audio_type) values (gen_random_uuid(), %L, %L, 'recipe', 'hi-IN', 'x', 'audio/webm')$$, t.get('famA'), t.get('nani')), 'recipe with a sound', 'photo is in the wrong place');
select t.refused(format($$insert into public.stories (id, family_id, teller_id, language) values (gen_random_uuid(), %L, %L, 'hi-IN')$$, t.get('famA'), t.get('nani')), 'story without a sound', 'stories_kind_check');
select t.refused($$select t.send(t.get('photo'))$$, 'photo without a row', 'row-level security');
select t.recipe(t.get('rec'), 'famA', 'nani');
select t.check((select approved_at is null from public.stories where id = t.get('rec')::uuid), 'recipe never starts approved');
select t.login('a3', true);
select t.refused($$select t.send(t.get('photo'))$$, 'child sends the photo', 'row-level security');
select t.login('b1');
select t.refused($$select t.send(t.get('photo'))$$, 'other parent sends the photo', 'row-level security');
select t.login('a2', true);
select t.refused($$select t.send(t.get('photo') || '.jpg')$$, 'photo with a longer name', 'row-level security');
select t.send(t.get('photo'));
select t.refused($$select t.send(t.get('photo'))$$, 'photo sent twice', 'duplicate key');
select t.refused(format($$update public.stories set stop_at_seconds = 5 where id = %L$$, t.get('rec')), 'recipe with a stop point', 'stories_kind_check');
select t.refused(format($$update public.stories set kind = 'story' where id = %L$$, t.get('rec')), 'recipe that turns into a story', 'story cannot move');
select t.refused(format($$update public.stories set photo_path = %L where id = %L$$, t.get('cut2'), t.get('rec')), 'photo that moves', 'story cannot move');
select t.refused(format($$select public.reserve_usage(%L, 'story')$$, t.get('rec')), 'recipe paid as a story', 'not allowed');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'recipe')$$, 'story paid as a recipe', 'not allowed');
select public.reserve_usage(t.get('rec')::uuid, 'recipe');
select t.refused($$select public.save_recipe_cards('11111111-1111-1111-1111-111111111111', 'x', '[]')$$, 'recipe cards for a story', 'not allowed');
select t.refused(format($$select public.save_recipe_cards(%L, 'x', '[{"position":1,"part":"advice","text_original":"x"}]')$$, t.get('rec')), 'card of an unknown part', 'cards_part_check');
select t.keep('cards2', '[{"position":1,"part":"ingredients","text_original":"2 cups rice","text_english":"2 cups rice"},{"position":2,"part":"step","text_original":"Boil 1O minutes","unclear":["1O"]}]');
select public.save_recipe_cards(t.get('rec')::uuid, 'Kheer', t.get('cards2')::jsonb);
select t.check((select status = 'ready' from public.stories where id = t.get('rec')::uuid) and (select count(*) from public.cards where story_id = t.get('rec')::uuid) = 2, 'recipe has its cards');
select t.keep('card2', (select id::text from public.cards where story_id = t.get('rec')::uuid and position = 2));
select t.refused(format('update public.stories set approved_at = now() where id = %L', t.get('rec')), 'grandparent approves a recipe', 'only a parent');
select t.login('a1');
select t.refused(format('update public.stories set approved_at = now() where id = %L', t.get('rec')), 'approval with an open question', 'open questions');
select t.login('a3', true);
select t.check((select count(*) from public.stories where kind = 'recipe') + (select count(*) from public.cards where story_id = t.get('rec')::uuid) + (select count(*) from storage.objects where name = t.get('photo')) = 0, 'child sees nothing of a recipe before approval');
select t.refused(format($$select public.save_recipe_card(%L, 'x')$$, t.get('card2')), 'child answers a question', 'not allowed');
select t.refused(format($$select public.save_recipe_cards(%L, 'x', '[]')$$, t.get('rec')), 'child writes recipe cards', 'not allowed');
select t.refused(format($$select public.save_recipe_english(%L, '[]')$$, t.get('rec')), 'child writes the English', 'not allowed');
select t.refused(format($$select public.reserve_usage(%L, 'recipe')$$, t.get('rec')), 'child pays for a recipe', 'not allowed');
select t.login('b1');
select t.refused(format($$select public.save_recipe_card(%L, 'x')$$, t.get('card2')), 'other parent answers a question', 'not allowed');
select t.refused(format($$select public.reserve_usage(%L, 'recipe')$$, t.get('rec')), 'other parent pays for a recipe', 'not allowed');
select t.login('a2', true);
select t.refused(format($$select public.save_recipe_card(%L, '   ')$$, t.get('card2')), 'empty answer', 'card is empty');
select t.refused(format($$select public.save_recipe_card(%L, repeat('x', 1490))$$, t.get('card2')), 'recipe that grows too long', 'recipe_too_long');
select t.refused(format($$select public.save_recipe_card(%L, 'x')$$, (select id from public.cards where story_id = '11111111-1111-1111-1111-111111111111' limit 1)), 'story card changed as a recipe card', 'not allowed');
select t.refused($$select private.open_recipe('11111111-1111-1111-1111-111111111111')$$, 'recipe lock by hand', 'permission denied');
select public.save_recipe_card(t.get('card2')::uuid, ' Boil 10 minutes ');
select t.check((select text_original = 'Boil 10 minutes' and text_english is null and unclear = '{}' from public.cards where id = t.get('card2')::uuid), 'an answer replaces the text and closes the question');
select public.save_recipe_english(t.get('rec')::uuid, jsonb_build_array(jsonb_build_object('id', t.get('card2'), 'text_original', 'an older text', 'text_english', 'wrong')));
select t.check((select text_english is null from public.cards where id = t.get('card2')::uuid), 'English for an older text is left out');
select public.save_recipe_english(t.get('rec')::uuid, jsonb_build_array(jsonb_build_object('id', t.get('card2'), 'text_original', 'Boil 10 minutes', 'text_english', 'Boil for 10 minutes')));
select t.login('a1');
update public.stories set approved_at = now() where id = t.get('rec')::uuid;
select t.check((select approved_by = auth.uid() from public.stories where id = t.get('rec')::uuid), 'parent approves a recipe without a bedtime copy');
select t.refused($$select t.ask('famA', t.get('rec'), 'anu')$$, '"And then?" about a recipe', 'row-level security');
select t.refused($$select t.draw(6, 'anu', story => t.get('rec'))$$, 'drawing the ending of a recipe', 'row-level security');
select t.refused(format($$select public.reserve_usage(%L, 'check')$$, t.get('rec')), 'story check of a recipe', 'not allowed');
select t.login('a3', true);
select t.check((select count(*) from public.cards where story_id = t.get('rec')::uuid) = 2 and (select count(*) from storage.objects where name = t.get('photo')) = 1, 'child sees an approved recipe and its photo');
select t.check((select array_agg(position order by position) from public.cards where story_id = '11111111-1111-1111-1111-111111111111') = array[1, 2]::smallint[], 'the story''s last card stays hidden');
select t.login('a2', true);
select t.refused(format($$select public.save_recipe_card(%L, 'Boil 90 minutes')$$, t.get('card2')), 'approved recipe changed by the grandparent', 'not allowed');
select t.refused(format($$select public.save_recipe_cards(%L, 'x', '[]')$$, t.get('rec')), 'approved recipe written again', 'not allowed');
select t.refused(format($$select public.reserve_usage(%L, 'recipe')$$, t.get('rec')), 'approved recipe paid again', 'not allowed');
select t.refused(format($$insert into public.cards (story_id, family_id, position, part, text_original) values (%L, %L, 3, 'step', 'x')$$, t.get('rec'), t.get('famA')), 'card added by hand to an approved recipe', 'row-level security');
select t.refused(format($$delete from public.cards where story_id = %L$$, t.get('rec')), 'card of an approved recipe removed by hand');
reset role;
insert into public.cards (story_id, family_id, position, part, text_original, unclear) values (t.get('rec')::uuid, t.get('famA')::uuid, 3, 'step', 'guess', '{guess}');
set role authenticated;
select t.login('a3', true);
select t.check((select count(*) from public.cards where story_id = t.get('rec')::uuid) = 2, 'child never sees an unclear card');
select t.login('a1');
delete from storage.objects where name = t.get('photo');
select t.refused($$select t.send(t.get('photo'))$$, 'photo swapped after approval', 'row-level security');
delete from public.stories where id = t.get('rec')::uuid;
select t.check((select count(*) from public.usage_events where product = 'recipe') = 1, 'the note of a removed recipe stays');
select t.check((select count(*) from public.usage_events where product = 'story') = 0, 'a recipe is no story of the day');
reset role;
delete from public.usage_events;
set role authenticated;

-- The call line: the grandparent's own phone, and child and parents of the same family
reset role;
insert into realtime.messages (topic, extension) values ('x', 'broadcast'), ('x', 'presence'), ('x', 'postgres_changes');
insert into public.members (family_id, user_id, role, display_name)
  values (t.get('famA')::uuid, '00000000-0000-0000-0000-0000000000a4', 'grandparent', 'Raghav');
select t.keep('nana', (select id::text from public.members where display_name = 'Raghav'));
select t.keep('line', 'call:' || t.get('nani'));
set role authenticated;
select t.login('a1');
select t.line_open(t.get('line'), 'parent');
select t.line_open('call:' || t.get('nana'), 'parent, second line');
select t.check(not t.hears(t.get('line'), 'postgres_changes'), 'only call messages go over the line');
select t.refused(format('select t.speaks(%L, ''postgres_changes'')', t.get('line')), 'another kind of message', 'row-level security');
select t.login('a3', true);
select t.line_open(t.get('line'), 'child');
select t.login('a2', true);
select t.line_open(t.get('line'), 'grandparent');
select t.line_shut('call:' || t.get('nana'), 'grandparent on another grandparent''s line');
select t.login('a4', true);
select t.line_open('call:' || t.get('nana'), 'second grandparent');
select t.line_shut(t.get('line'), 'second grandparent on the first one''s line');
select t.login('b1');
select t.line_shut(t.get('line'), 'other parent');
select t.line_open('call:' || t.get('mina'), 'other parent on their own line');
select t.login('c1', true);
select t.line_shut(t.get('line'), 'stranger');
-- Odd topics are refused like any other, and never as an error of the check itself
select t.login('a1');
select t.line_shut(odd, 'odd topic ' || coalesce(quote_literal(odd), 'null')) from unnest(array[
  null, '', 'call', 'call:', 'call:x', 'call:*', 'call:%', t.get('nani'), 'room:' || t.get('nani'), 'Call:' || t.get('nani'),
  ' ' || t.get('line'), t.get('line') || ' ', t.get('line') || E'\n', t.get('line') || ':x', upper(t.get('line')),
  'call:' || replace(t.get('nani'), '-', ''), 'call:{' || t.get('nani') || '}', 'call:' || t.get('line'),
  'call:' || t.get('famA'), 'call:' || t.get('meera'), 'call:' || t.get('anu'), 'call:' || gen_random_uuid()::text
]) as odd;
select t.refused(format('select private.call_member(%L)', t.get('line')), 'topic reader by hand', 'permission denied');

-- A phone number: a parent keeps it, a child may call it, and no grandparent or stranger sees it
select t.login('a1');
insert into public.elder_phones (member_id, family_id, number) values (t.get('nani')::uuid, t.get('famA')::uuid, '+919876543210');
update public.elder_phones set number = '+918023456789' where member_id = t.get('nani')::uuid;
select t.check((select number from public.elder_phones) = '+918023456789', 'parent changes a phone number');
select t.refused(format('insert into public.elder_phones (member_id, family_id, number) values (%L, %L, %L)', t.get('meera'), t.get('famA'), '+919876543210'), 'phone number for a child', 'row-level security');
select t.refused(format('update public.elder_phones set member_id = %L', t.get('meera')), 'phone number moved to a child', 'row-level security');
select t.refused(format('insert into public.elder_phones (member_id, family_id, number) values (%L, %L, %L)', t.get('nana'), t.get('famA'), number), 'crooked phone number ' || number, 'elder_phones_number_check')
from unnest(array['', '9876543210', '+0123456789', '+91 98765 43210', '+919876543210;ext=1', 'tel:+919876543210', '+1234567', '+1234567890123456']) as number;
select t.login('a3', true);
select t.check((select count(*) from public.elder_phones) = 1, 'child reads the phone number');
select t.refused('update public.elder_phones set number = ''+911111111111''', 'child changes a phone number');
select t.refused('delete from public.elder_phones', 'child removes a phone number');
select t.refused(format('insert into public.elder_phones (member_id, family_id, number) values (%L, %L, %L)', t.get('nana'), t.get('famA'), '+919876543210'), 'child adds a phone number', 'row-level security');
select t.login('a2', true);
select t.check((select count(*) from public.elder_phones) = 0, 'grandparent does not see phone numbers');
select t.refused(format('insert into public.elder_phones (member_id, family_id, number) values (%L, %L, %L)', t.get('nana'), t.get('famA'), '+919876543210'), 'grandparent adds a phone number', 'row-level security');
select t.login('b1');
select t.check((select count(*) from public.elder_phones) = 0, 'other parent does not see phone numbers');
select t.refused('delete from public.elder_phones', 'other parent removes a phone number');
select t.refused(format('insert into public.elder_phones (member_id, family_id, number) values (%L, %L, %L)', t.get('nana'), t.get('famA'), '+919876543210'), 'other parent adds a phone number', 'row-level security');
select t.refused(format('insert into public.elder_phones (member_id, family_id, number) values (%L, %L, %L)', t.get('nana'), t.get('famB'), '+919876543210'), 'phone number for someone of another family', 'row-level security');
set role anon;
select t.refused('select * from public.elder_phones', 'visitor reads phone numbers', 'permission denied');
set role authenticated;

-- Only a parent switches calls off, and then the line is shut for everyone
select t.login('a2', true);
select t.refused('update public.members set calls_off = true', 'grandparent switches calls off');
select t.login('a3', true);
select t.refused('update public.members set calls_off = true', 'child switches calls off');
select t.login('b1');
select t.refused(format('update public.members set calls_off = true where id = %L', t.get('nani')), 'other parent switches calls off');
select t.login('a1');
select t.refused(format('update public.members set calls_off = true where id = %L', t.get('meera')), 'calls off for a child', 'members_calls_off_check');
update public.members set calls_off = true where id = t.get('nani')::uuid;
select t.line_shut(t.get('line'), 'parent, calls off');
select t.line_open('call:' || t.get('nana'), 'parent, the other line stays');
select t.login('a2', true);
select t.line_shut(t.get('line'), 'grandparent, calls off');
select t.login('a3', true);
select t.line_shut(t.get('line'), 'child, calls off');
select t.check((select count(*) from public.stories) = 1, 'the story stays when calls are off');
select t.login('a1');
update public.members set calls_off = false where id = t.get('nani')::uuid;
select t.line_open(t.get('line'), 'parent, calls on again');

-- For grown-ups: teasers, call plans and good times stay between parents and that grandparent
reset role;
create function t.tease_path(n int, fam text default 'famA') returns text language sql as $$
  select t.get(fam) || '/teasers/cccccccc-cccc-cccc-cccc-' || lpad(n::text, 12, '0') || '.webm' $$;
create function t.teaser(n int, who text, fam text default 'famA', seconds numeric default 12) returns void language sql as $$
  insert into public.teasers (id, family_id, teller_id, audio_path, audio_type, duration_seconds)
    values (('cccccccc-cccc-cccc-cccc-' || lpad(n::text, 12, '0'))::uuid, t.get(fam)::uuid, t.get(who)::uuid, t.tease_path(n, fam), 'audio/webm', seconds) $$;
create function t.plan(n int, who text, elder text, at timestamptz default now() + interval '1 day', teaser int default null, fam text default 'famA') returns void language sql as $$
  insert into public.call_plans (id, family_id, elder_id, caller_id, call_at, teaser_id)
    values (('abababab-abab-abab-abab-' || lpad(n::text, 12, '0'))::uuid, t.get(fam)::uuid, t.get(elder)::uuid, t.get(who)::uuid, at,
            case when teaser is null then null else ('cccccccc-cccc-cccc-cccc-' || lpad(teaser::text, 12, '0'))::uuid end) $$;
create function t.grown_ups() returns bigint language sql as $$
  select (select count(*) from public.teasers) + (select count(*) from public.call_plans) + (select count(*) from public.good_times)
    + (select count(*) from storage.objects where name like '%/teasers/%') $$;
set role authenticated;

select t.login('a2', true);
select t.teaser(1, 'nani');
select t.send(t.tease_path(1));
select t.refused($$select t.teaser(1, 'nani')$$, 'same teaser twice', 'duplicate key');
select t.check((select count(*) from public.teasers) = 1, 'teller reads their own teaser');
select t.check((select count(*) from storage.objects where name = t.tease_path(1)) = 1, 'teller opens their own teaser');
select t.check((select heard_at is null from public.teasers), 'a teaser starts unheard');
select t.refused($$select t.teaser(2, 'nana')$$, 'teaser in another grandparent''s name', 'row-level security');
select t.refused($$select t.teaser(2, 'nani', 'famA', 30)$$, 'teaser over 20 seconds', 'teasers_duration_seconds_check');
select t.refused(format($$insert into public.teasers (id, family_id, teller_id, audio_path, audio_type, duration_seconds) values ('cccccccc-cccc-cccc-cccc-000000000002', %L, %L, %L, 'audio/webm', 5)$$,
  t.get('famA'), t.get('nani'), t.get('folder') || '/recording.webm'), 'teaser that points at a story''s recording', 'teasers_audio_path_check');
select t.refused($$select t.send(t.tease_path(2))$$, 'teaser file without its row', 'row-level security');
select t.refused($$select t.send(t.get('famA') || '/teasers/other.webm')$$, 'file in the teasers folder that no row names', 'row-level security');
select t.refused('update public.teasers set heard_at = now()', 'teller marks their own teaser heard');
select t.refused(format('update public.teasers set teller_id = %L', t.get('nana')), 'teaser moved to another teller', 'permission denied');
insert into public.good_times (member_id, family_id, parts, time_zone) values (t.get('nani')::uuid, t.get('famA')::uuid, '{evening}', 'Asia/Kolkata');
insert into public.good_times (member_id, family_id, parts, time_zone) values (t.get('nani')::uuid, t.get('famA')::uuid, '{morning,evening}', 'Europe/London')
  on conflict (member_id) do update set member_id = excluded.member_id, family_id = excluded.family_id, parts = excluded.parts, time_zone = excluded.time_zone;
select t.check((select parts = '{morning,evening}' and time_zone = 'Europe/London' from public.good_times), 'grandparent picks good times again');
select t.refused(format($$insert into public.good_times (member_id, family_id, parts) values (%L, %L, '{evening}')$$, t.get('nana'), t.get('famA')), 'good times for another grandparent', 'row-level security');
select t.refused(format($$update public.good_times set member_id = %L$$, t.get('meera')), 'good times moved to a child', 'row-level security');
select t.refused($$update public.good_times set parts = '{night}'$$, 'a part of the day that isn''t one', 'good_times_parts_check');
select t.refused($$update public.good_times set time_zone = 'x; y'$$, 'crooked time zone', 'good_times_time_zone_check');
select t.refused($$select t.plan(1, 'nani', 'nani')$$, 'grandparent makes a call plan', 'row-level security');

select t.login('a4', true);
select t.check(t.grown_ups() = 0, 'another grandparent reads no teaser, plan, good time or teaser file');
select t.refused('update public.teasers set heard_at = now()', 'another grandparent marks a teaser heard');
select t.refused('delete from public.teasers', 'another grandparent removes a teaser');
select t.refused(format('delete from storage.objects where name = %L', t.tease_path(1)), 'another grandparent removes a teaser''s file');
select t.refused($$update public.good_times set parts = '{}'$$, 'another grandparent changes good times');

select t.login('a3', true);
select t.check(t.grown_ups() = 0, 'child reads no teaser, plan, good time or teaser file');
select t.refused($$select t.teaser(3, 'meera')$$, 'child adds a teaser', 'row-level security');
select t.refused('update public.teasers set heard_at = now()', 'child marks a teaser heard');
select t.refused('delete from public.teasers', 'child removes a teaser');
select t.refused(format('delete from storage.objects where name = %L', t.tease_path(1)), 'child removes a teaser''s file');
select t.refused($$select t.plan(3, 'meera', 'nani')$$, 'child makes a call plan', 'row-level security');
select t.refused(format($$insert into public.good_times (member_id, family_id, parts) values (%L, %L, '{}')$$, t.get('nani'), t.get('famA')), 'child sets good times', 'row-level security');

select t.login('a1');
select t.check((select count(*) from public.teasers) = 1, 'parent reads the teaser');
select t.check((select count(*) from storage.objects where name = t.tease_path(1)) = 1, 'parent opens the teaser');
select t.refused($$select t.teaser(3, 'anu')$$, 'parent adds a teaser', 'row-level security');
update public.teasers set heard_at = now();
select t.check((select heard_at is not null from public.teasers), 'parent marks the teaser heard');
select t.check((select parts = '{morning,evening}' from public.good_times), 'parent reads good times');
update public.good_times set parts = '{evening}';
select t.check((select parts = '{evening}' from public.good_times), 'parent changes good times');
select t.plan(1, 'anu', 'nani', now() + interval '1 day', 1);
select t.refused($$select t.plan(2, 'anu', 'nani', now() + interval '30 days')$$, 'call plan a month ahead', 'row-level security');
select t.refused($$select t.plan(2, 'anu', 'nani', now() - interval '1 day')$$, 'call plan for yesterday', 'row-level security');
select t.refused($$select t.plan(2, 'anu', 'nana', now() + interval '1 day', 1)$$, 'call plan with another grandparent''s teaser', 'row-level security');
select t.refused($$select t.plan(2, 'anu', 'meera')$$, 'call plan with a child', 'row-level security');
select t.refused($$select t.plan(2, 'meera', 'nani')$$, 'call plan in a child''s name', 'row-level security');
update public.call_plans set cancelled_at = now() where id = 'abababab-abab-abab-abab-000000000001';
select t.check((select cancelled_at is not null from public.call_plans), 'parent cancels a call plan');
select t.refused('update public.call_plans set call_at = now()', 'call plan moved by hand', 'permission denied');
select t.refused('delete from public.call_plans', 'call plan removed by hand', 'permission denied');
select t.plan(2, 'anu', 'nani');

select t.login('a2', true);
select t.check((select count(*) from public.call_plans) = 2, 'grandparent reads their call plans');
select t.refused('update public.call_plans set cancelled_at = now()', 'grandparent cancels a call plan');
select t.login('a4', true);
select t.check((select count(*) from public.call_plans) = 0, 'another grandparent reads no call plan');

-- Calls off: no teaser and no plan
select t.login('a1');
update public.members set calls_off = true where id = t.get('nani')::uuid;
select t.refused($$select t.plan(3, 'anu', 'nani')$$, 'call plan while calls are off', 'row-level security');
select t.login('a2', true);
select t.refused($$select t.teaser(3, 'nani')$$, 'teaser while calls are off', 'row-level security');
select t.login('a1');
update public.members set calls_off = false where id = t.get('nani')::uuid;

-- At most 5 teasers a day. The teller removes their own, file first. A parent removes any.
select t.login('a2', true);
select t.teaser(n, 'nani') from generate_series(2, 5) as n;
select t.refused($$select t.teaser(6, 'nani')$$, 'sixth teaser of the day', 'too_many_teasers');
delete from public.teasers where id <> 'cccccccc-cccc-cccc-cccc-000000000001';
select t.check((select count(*) from public.teasers) = 1, 'teller removes their own teasers');
select t.teaser(7, 'nani');
select t.send(t.tease_path(7));
delete from storage.objects where name = t.tease_path(7);
delete from public.teasers where id = 'cccccccc-cccc-cccc-cccc-000000000007';
reset role;
select t.check((select count(*) from storage.objects where name = t.tease_path(7)) = 0, 'teller removes the file of their own teaser');
set role authenticated;
select t.teaser(8, 'nani');
select t.login('a1');
delete from public.teasers where id = 'cccccccc-cccc-cccc-cccc-000000000008';
delete from storage.objects where name = t.tease_path(1);
select t.check((select count(*) from public.teasers) = 1 and (select count(*) from storage.objects where name like '%/teasers/%') = 0, 'parent removes a teaser and a teaser''s file');

-- Outsiders
select t.login('b1');
select t.check(t.grown_ups() = 0, 'other parent reads nothing of grown-ups');
select t.refused('update public.teasers set heard_at = null', 'other parent marks a teaser');
select t.refused('delete from public.teasers', 'other parent removes a teaser');
select t.refused('update public.call_plans set cancelled_at = now()', 'other parent cancels a call plan');
select t.refused($$update public.good_times set parts = '{}'$$, 'other parent changes good times');
select t.refused($$select t.plan(3, 'rik', 'nani')$$, 'other parent plans a call with this family''s grandparent');
select t.refused($$select t.plan(3, 'rik', 'mina', now() + interval '1 day', 1, 'famB')$$, 'call plan that names another family''s teaser');
select t.login('c1', true);
select t.check(t.grown_ups() = 0, 'stranger reads nothing of grown-ups');
select t.refused($$select t.teaser(3, 'nani')$$, 'stranger adds a teaser', 'row-level security');
set role anon;
select t.refused('select * from public.teasers', 'visitor reads teasers', 'permission denied');
select t.refused('select * from public.call_plans', 'visitor reads call plans', 'permission denied');
select t.refused('select * from public.good_times', 'visitor reads good times', 'permission denied');
set role authenticated;

reset role;
delete from public.members where id = t.get('nana')::uuid;
set role authenticated;

-- People: only a parent adds them, only a child or a grandparent, and only up to the cap
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a5'), ('00000000-0000-0000-0000-0000000000a6');
insert into public.members (family_id, user_id, role, display_name)
  values (t.get('famA')::uuid, '00000000-0000-0000-0000-0000000000a5', 'parent', 'Dev');
select t.keep('dev', (select id::text from public.members where display_name = 'Dev'));
create function t.add(kind public.member_role, name text, called text default null, language text default 'hi-IN', fam text default 'famA') returns uuid language sql as $$
  select public.add_person(t.get(fam)::uuid, kind, name, called, language) $$;
-- Everyone who isn't a parent of this family tries the same thing.
create function t.only_parents(statement text, label text) returns void language plpgsql as $$
begin
  perform t.login('a2', true); perform t.refused(statement, label || ' by a grandparent', 'not allowed');
  perform t.login('a3', true); perform t.refused(statement, label || ' by a child', 'not allowed');
  perform t.login('b1'); perform t.refused(statement, label || ' by another parent', 'not allowed');
  perform t.login('c1', true); perform t.refused(statement, label || ' by a stranger', 'not allowed');
end $$;
set role authenticated;
select t.only_parents($$select t.add('child', 'Kabir')$$, 'person added');
select t.login('a1');
select t.refused($$select t.add('parent', 'Eve')$$, 'second parent added in the app', 'not allowed');
select t.refused($$select t.add(null, 'Eve')$$, 'person without a role', 'not allowed');
select t.refused($$select t.add('child', '   ')$$, 'person without a name', 'members_display_name_check');
select t.refused($$select t.add('grandparent', 'Eve', 'Dadi', 'Hindi')$$, 'person with a made-up language', 'members_language_check');
select t.refused($$insert into public.members (family_id, role, display_name) values (t.get('famA')::uuid, 'child', 'x')$$, 'parent adds a person by hand', 'permission denied');
select t.keep('kabir', t.add('child', ' Kabir ', 'x')::text);
select t.check((select display_name = 'Kabir' and called_as is null and language = 'en-IN' and user_id is null from public.members where id = t.get('kabir')::uuid), 'a child is added with a name only');
select t.login('a5');
select t.keep('dadi', t.add('grandparent', 'Savitri', 'Dadi', 'ta-IN')::text);
select t.check((select called_as = 'Dadi' and language = 'ta-IN' from public.members where id = t.get('dadi')::uuid), 'second parent adds a grandparent');
reset role; update private.limits set people_per_family = 6; set role authenticated;
select t.refused($$select t.add('child', 'Eve')$$, 'person over the cap', 'too_many_people');
reset role; update private.limits set people_per_family = 8; set role authenticated;

-- Names and language: parents only, and stories that are already there keep their language
select t.login('a2', true);
select t.refused($$update public.members set display_name = 'x'$$, 'grandparent changes a name');
select t.login('a3', true);
select t.refused($$update public.members set display_name = 'x'$$, 'child changes a name');
select t.refused($$update public.members set language = 'ta-IN', called_as = 'x'$$, 'child changes a language');
select t.login('b1');
select t.refused(format($$update public.members set display_name = 'x' where family_id = %L$$, t.get('famA')), 'other parent changes a name');
select t.login('a1');
update public.members set display_name = 'Lakshmi Rao', called_as = 'Naani', language = 'ta-IN' where id = t.get('nani')::uuid;
select t.check((select language = 'hi-IN' and approved_at is not null from public.stories), 'an old story keeps its language and stays in the room');
update public.members set display_name = 'Lakshmi', called_as = 'Nani', language = 'hi-IN' where id = t.get('nani')::uuid;

-- A link that nobody opened can be switched off. That signs nobody out.
select t.keep('linkKabir', public.create_invite(t.get('kabir')::uuid));
select t.keep('linkDadi', public.create_invite(t.get('dadi')::uuid));
select t.check(public.peek_invite(t.get('linkDadi')) -> 'child_names' = '["Meera", "Kabir"]', 'link shows every child');
select t.only_parents(format('select public.cancel_invite(%L)', t.get('kabir')), 'link switched off');
select t.check(public.peek_invite(t.get('linkKabir')) is not null, 'link still works after every refused try');
select t.login('a1');
select public.cancel_invite(t.get('kabir')::uuid);
select public.cancel_invite(t.get('meera')::uuid);
select t.login('a6', true);
select t.check(public.peek_invite(t.get('linkKabir')) is null, 'link that was switched off shows nothing');
select t.refused(format('select public.accept_invite(%L)', t.get('linkKabir')), 'link that was switched off', 'link_not_valid');
select t.login('a3', true);
select t.check((select count(*) from public.families) = 1, 'switching off links leaves an open phone in');

-- "Sign this phone out": out at once, in the database
select t.only_parents(format('select public.sign_out_phone(%L)', t.get('meera')), 'phone signed out');
select t.login('a1');
select t.refused(format('select public.sign_out_phone(%L)', t.get('dev')), 'other parent of the family signed out', 'not allowed');
select t.refused(format('select public.sign_out_phone(%L)', t.get('anu')), 'parent signs themself out for good', 'not allowed');
select t.refused('select public.sign_out_phone(gen_random_uuid())', 'nobody signed out', 'not allowed');
select public.sign_out_phone(t.get('meera')::uuid);
select t.login('a3', true);
select t.check((select count(*) from public.families) + (select count(*) from public.members) + (select count(*) from public.stories) + (select count(*) from public.cards)
  + (select count(*) from public.questions) + (select count(*) from public.drawings) + (select count(*) from storage.objects) = 0, 'signed-out phone of a child sees nothing');
select t.refused($$select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'meera')$$, 'signed-out phone asks', 'row-level security');
select t.refused($$select t.draw(6, 'meera')$$, 'signed-out phone draws', 'row-level security');
select t.line_shut(t.get('line'), 'signed-out phone');
select t.check(public.peek_invite(t.get('linkKid')) is null, 'old link shows nothing to the signed-out phone');
select t.refused(format('select public.accept_invite(%L)', t.get('linkKid')), 'signed-out phone comes back with its old link', 'link_not_valid');
select t.login('a1');
select public.sign_out_phone(t.get('nani')::uuid);
select t.check((select count(*) from public.stories) = 1, 'stories stay when a grandparent''s phone is signed out');
select t.login('a2', true);
select t.check((select count(*) from public.stories) + (select count(*) from public.story_transcripts) + (select count(*) from storage.objects) = 0, 'signed-out phone of a grandparent sees nothing');
select t.check(t.grown_ups() = 0, 'signed-out phone of a grandparent sees no teaser, plan or good time');
select t.refused($$select t.teaser(9, 'nani')$$, 'signed-out phone sends a teaser', 'row-level security');
select t.refused($$select t.story('77777777-7777-7777-7777-777777777777', 'famA', 'nani')$$, 'signed-out phone tells a story', 'row-level security');
select t.refused($$select t.send(t.get('folder') || '/recording.webm')$$, 'signed-out phone sends a recording', 'row-level security');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story')$$, 'signed-out phone spends', 'not allowed');
select t.line_shut(t.get('line'), 'signed-out phone of a grandparent');
select t.login('a1');
select t.keep('again', public.create_invite(t.get('nani')::uuid));
select t.login('a2', true);
select t.check(public.accept_invite(t.get('again')) = 'grandparent', 'a new link lets the phone in again');
select t.login('a1');
select t.keep('again', public.create_invite(t.get('meera')::uuid));
select t.login('a3', true);
select t.check(public.accept_invite(t.get('again')) = 'child', 'and the child''s');
select t.login('a1');
select t.keep('linkKabir', public.create_invite(t.get('kabir')::uuid));
select t.login('a6', true);
select t.check(public.accept_invite(t.get('linkKabir')) = 'child', 'second child joins');
select t.login('a4', true);
select t.check(public.accept_invite(t.get('linkDadi')) = 'grandparent', 'second grandparent joins');

-- Card text: once the cards are made, only a parent changes them
select t.login('a1');
select t.keep('card1', (select id::text from public.cards where position = 1));
select t.keep('card3', (select id::text from public.cards where position = 3));
select t.keep('word1', (select id::text from public.words where position = 1));
select t.only_parents(format($$select public.save_story_card(%L, 'x', 'x')$$, t.get('card1')), 'card corrected');
select t.only_parents(format($$select public.save_story_word(%L, 'x', 'x', 'x')$$, t.get('word1')), 'word corrected');
select t.login('a2', true);
select t.refused($$update public.cards set text_original = 'x'$$, 'teller changes a card by hand', 'permission denied');
select t.refused($$delete from public.cards$$, 'teller removes cards of an approved story');
select t.refused($$delete from public.words$$, 'teller removes words of an approved story');
select t.refused(format($$insert into public.cards (story_id, family_id, position, text_original, start_seconds, end_seconds) values ('11111111-1111-1111-1111-111111111111', %L, 4, 'x', 0, 1)$$, t.get('famA')), 'teller adds a card to an approved story', 'row-level security');
select t.refused(format($$insert into public.words (story_id, family_id, position, word, meaning) values ('11111111-1111-1111-1111-111111111111', %L, 4, 'x', 'x')$$, t.get('famA')), 'teller adds a word to an approved story', 'row-level security');
select t.refused($$select public.save_story_cards('11111111-1111-1111-1111-111111111111', 'The crow', 12.5, '[]', '[]')$$, 'teller writes the cards again', 'not allowed');
select t.refused($$update public.stories set title = 'He drinks'$$, 'teller changes the title of an approved story', 'only a parent');
select t.refused($$update public.stories set language = 'ta-IN'$$, 'teller changes the language of an approved story', 'only a parent');
select t.login('a1');
select t.refused($$select public.save_story_cards('11111111-1111-1111-1111-111111111111', 'x', 5, '[]', '[]')$$, 'a slow run writes over an approved story', 'not allowed');
select t.refused(format($$select public.save_story_card(%L, '  ', 'x')$$, t.get('card1')), 'empty card', 'empty or too long');
select t.refused(format($$select public.save_story_card(%L, repeat('x', 2001), 'x')$$, t.get('card1')), 'card that is too long', 'empty or too long');
select t.refused(format($$select public.save_story_word(%L, 'x', null, null)$$, t.get('word1')), 'word without a meaning', 'empty or too long');
select t.refused($$select public.save_story_card(gen_random_uuid(), 'x', 'x')$$, 'card that is not there', 'not allowed');
select t.refused($$select private.open_story('11111111-1111-1111-1111-111111111111')$$, 'story lock by hand', 'permission denied');

-- "This sounds wrong": the teller marks, a parent's look clears it, and nothing else changes
select t.refused(format('select public.mark_card(%L, true)', t.get('card1')), 'parent marks a card', 'not allowed');
select t.login('a3', true);
select t.refused(format('select public.mark_card(%L, true)', t.get('card1')), 'child marks a card', 'not allowed');
select t.login('a4', true);
select t.refused(format('select public.mark_card(%L, true)', t.get('card1')), 'another grandparent marks a card', 'not allowed');
select t.login('a2', true);
select t.refused(format('select public.mark_card(%L, null)', t.get('card1')), 'mark that says nothing', 'not allowed');
select public.mark_card(t.get('card1')::uuid, true);
select public.mark_card(t.get('card3')::uuid, true);
select public.mark_card(t.get('card3')::uuid, false);
select t.check((select array_agg(position) from public.cards where marked_at is not null) = array[1]::smallint[] and (select approved_at is not null from public.stories), 'a mark can be taken back, and the story stays in the room');
select t.login('a1');
select public.save_story_card(t.get('card1')::uuid, ' एक काला कौआ था ', '');
select public.save_story_card(t.get('card3')::uuid, 'पानी ऊपर आया', 'The water came up');
select public.save_story_word(t.get('word1')::uuid, 'काला', ' ', 'black');
select t.check((select text_original = 'एक काला कौआ था' and text_english is null and marked_at is null and start_seconds = 0 and end_seconds = 4 from public.cards where id = t.get('card1')::uuid), 'parent corrects a card, and its place stays');
select t.check((select word = 'काला' and romanised is null and start_seconds = 1 from public.words where id = t.get('word1')::uuid), 'parent corrects a word');
select t.login('a3', true);
select t.check((select array_agg(position order by position) from public.cards) = array[1, 2]::smallint[], 'a corrected card after the stop point stays hidden');
select t.check((select count(*) from public.cards where text_original = 'एक काला कौआ था') = 1, 'child sees the corrected card');

-- Between "ready" and the yes, a parent may have the page open. The text can't change under it.
select t.login('a2', true);
select t.story('12121212-1212-1212-1212-121212121212', 'famA', 'nani');
select t.keep('one', '[{"position":1,"text_original":"x","text_english":"x","start_seconds":0,"end_seconds":4}]');
select public.save_story_cards('12121212-1212-1212-1212-121212121212', 'Old', 4, t.get('one')::jsonb, '[]');
select t.check((select status = 'ready' from public.stories where title = 'Old'), 'the run that makes the cards still works for the teller''s phone');
select t.refused($$select public.save_story_cards('12121212-1212-1212-1212-121212121212', 'New', 4, t.get('one')::jsonb, '[]')$$, 'cards written twice', 'not allowed');
select t.refused($$update public.stories set status = 'transcribed' where title = 'Old'$$, 'teller sends a ready story back', 'only a parent');
select t.refused($$delete from public.cards where story_id = '12121212-1212-1212-1212-121212121212'$$, 'teller removes cards of a ready story');
delete from public.stories where id = '12121212-1212-1212-1212-121212121212';

-- The child's own voice: nothing without a parent's yes, and nothing more once it is taken back
reset role;
create function t.voice(n int, ext text default '.webm') returns text language sql as $$
  select t.get('folder') || '/question-bbbbbbbb-bbbb-bbbb-bbbb-' || lpad(n::text, 12, '0') || ext $$;
create function t.say(n int, who text, path text default null, seconds numeric default 9) returns void language sql as $$
  insert into public.questions (id, family_id, story_id, asker_id, voice_path, voice_seconds)
    values (('bbbbbbbb-bbbb-bbbb-bbbb-' || lpad(n::text, 12, '0'))::uuid, t.get('famA')::uuid, '11111111-1111-1111-1111-111111111111', t.get(who)::uuid, coalesce(path, t.voice(n)), seconds) $$;
create function t.hear_all() returns void language sql as $$ select public.hear_question(id) from public.questions where heard_at is null $$;
create function t.can_open(path text) returns boolean language sql as $$ select exists (select 1 from storage.objects where name = path) $$;
set role authenticated;
select t.login('a2', true);
select t.hear_all();
select t.only_parents(format('select public.set_voice_consent(%L, true)', t.get('meera')), 'voice consent');
select t.login('a3', true);
select t.refused($$select t.say(1, 'meera')$$, 'own voice without a yes', 'row-level security');
select t.refused($$select t.send(t.voice(1))$$, 'recording without a question', 'row-level security');
select t.login('a1');
select t.refused(format('select public.set_voice_consent(%L, true)', t.get('nani')), 'voice consent for a grandparent', 'not allowed');
select t.refused(format('select public.set_voice_consent(%L, null)', t.get('meera')), 'voice consent that says nothing', 'not allowed');
select public.set_voice_consent(t.get('meera')::uuid, true);
select t.check((select given_by = auth.uid() from public.consents where kind = 'child_voice'), 'voice consent names the parent');
select t.refused($$select t.say(1, 'anu')$$, 'parent''s phone, while one child has no yes', 'row-level security');
select t.login('a6', true);
select t.refused($$select t.say(1, 'kabir')$$, 'another child without a yes', 'row-level security');
select t.refused($$select t.say(1, 'meera')$$, 'child asks as another child', 'row-level security');
select t.login('a3', true);
select t.refused($$select t.say(1, 'meera', t.voice(2))$$, 'recording in another question''s place', 'questions_voice_path_check');
select t.refused($$select t.say(1, 'meera', t.get('cut2'))$$, 'recording that names the bedtime copy', 'questions_voice_path_check');
select t.refused($$select t.say(1, 'meera', null, 17)$$, 'recording that is too long', 'questions_voice_check');
select t.refused($$select t.say(1, 'meera', null, null)$$, 'recording without a length', 'questions_voice_check');
select t.say(1, 'meera');
select t.refused($$select t.say(2, 'meera')$$, 'second waiting recording for a story', 'questions_one_waiting_idx');
select t.refused($$select t.send(t.voice(1, '.m4a'))$$, 'another file than the question names', 'row-level security');
select t.login('a1');
select t.refused($$select t.send(t.voice(1))$$, 'parent sends the child''s recording', 'row-level security');
select public.set_voice_consent(t.get('meera')::uuid, false);
select t.login('a3', true);
select t.refused($$select t.send(t.voice(1))$$, 'recording sent after the yes was taken back', 'row-level security');
select t.login('a1');
select public.set_voice_consent(t.get('meera')::uuid, true);
select t.login('a3', true);
select t.send(t.voice(1));
select t.refused($$select t.send(t.voice(1))$$, 'recording sent twice', 'duplicate key');
select t.check(t.can_open(t.voice(1)), 'the phone that asked can see that it arrived');
select t.refused($$delete from storage.objects where name = t.voice(1)$$, 'child removes a recording');
select t.login('a6', true);
select t.check(not t.can_open(t.voice(1)), 'another child can''t hear it');
select t.login('b1');
select t.check(not t.can_open(t.voice(1)), 'another family can''t hear it');
select t.login('a2', true);
select t.check(t.can_open(t.voice(1)), 'the grandparent hears it');
select t.login('a1');
select public.set_voice_consent(t.get('meera')::uuid, false);
select t.check(t.can_open(t.voice(1)), 'a parent still reaches it, to remove it');
select t.login('a2', true);
select t.check(not t.can_open(t.voice(1)), 'grandparent opens nothing after the yes was taken back');
select t.login('a3', true);
select t.check(not t.can_open(t.voice(1)), 'nor the child''s own phone');
select t.login('a1');
select public.set_voice_consent(t.get('meera')::uuid, true);
select t.login('a2', true);
select t.hear_all();
select t.login('a3', true);
select t.say(2, 'meera');
select t.login('a2', true);
select t.hear_all();
select t.login('a3', true);
select t.refused($$select t.send(t.voice(2))$$, 'recording for a question that was already heard', 'row-level security');
reset role; update private.limits set voices_per_story = 2; set role authenticated;
select t.refused($$select t.say(3, 'meera')$$, 'too many recordings for one story', 'too_many_voices');
reset role; update private.limits set voices_per_story = 10, voices_waiting_per_family = 0; set role authenticated;
select t.refused($$select t.say(3, 'meera')$$, 'too many recordings that wait', 'too_many_voices');
reset role; update private.limits set voices_waiting_per_family = 5; set role authenticated;
select t.ask('famA', '11111111-1111-1111-1111-111111111111', 'meera');
select t.login('a2', true);
select t.hear_all();
select t.login('a1');
select public.set_voice_consent(t.get('kabir')::uuid, true);
select t.say(3, 'anu');
select t.check((select count(*) from public.questions where voice_path is not null) = 3, 'parent''s phone asks aloud once every child has a yes');
delete from storage.objects where name = t.voice(1);

-- Only the owner deletes a family
select t.refused(format('delete from public.families where id = %L', t.get('famA')), 'owner deletes the row by hand', 'permission denied');
select t.only_parents(format($$select public.delete_family(%L, 'Rao family')$$, t.get('famA')), 'family deleted');
select t.login('a5');
select t.refused(format($$select public.delete_family(%L, 'Rao family')$$, t.get('famA')), 'family deleted by a parent who isn''t the owner', 'not allowed');

-- Back to three people
reset role;
delete from public.questions where voice_path is not null;
delete from public.consents where kind = 'child_voice';
delete from public.members where id in (t.get('dev')::uuid, t.get('kabir')::uuid, t.get('dadi')::uuid);
set role authenticated;

-- Outsiders: other parent, stranger, nobody
reset role;
create function t.sees_nothing(label text) returns void language plpgsql as $$
begin
  perform t.check(not exists (select 1 from public.families where id = t.get('famA')::uuid), label || ' families');
  perform t.check(not exists (select 1 from public.members where family_id = t.get('famA')::uuid), label || ' members');
  perform t.check(not exists (select 1 from public.invites where family_id = t.get('famA')::uuid), label || ' invites');
  perform t.check(not exists (select 1 from public.consents where family_id = t.get('famA')::uuid), label || ' consents');
  perform t.check(not exists (select 1 from public.stories where family_id = t.get('famA')::uuid), label || ' stories');
  perform t.check(not exists (select 1 from public.story_transcripts where family_id = t.get('famA')::uuid), label || ' transcripts');
  perform t.check(not exists (select 1 from public.cards where family_id = t.get('famA')::uuid), label || ' cards');
  perform t.check(not exists (select 1 from public.words where family_id = t.get('famA')::uuid), label || ' words');
  perform t.check(not exists (select 1 from public.usage_events where family_id = t.get('famA')::uuid), label || ' usage');
  perform t.check(not exists (select 1 from public.questions where family_id = t.get('famA')::uuid), label || ' questions');
  perform t.check(not exists (select 1 from public.drawings where family_id = t.get('famA')::uuid), label || ' drawings');
  perform t.check(not exists (select 1 from public.story_checks where family_id = t.get('famA')::uuid), label || ' checks');
  perform t.check(not exists (select 1 from public.drawing_words where family_id = t.get('famA')::uuid), label || ' drawing words');
  perform t.check(not exists (select 1 from public.teasers where family_id = t.get('famA')::uuid), label || ' teasers');
  perform t.check(not exists (select 1 from public.call_plans where family_id = t.get('famA')::uuid), label || ' call plans');
  perform t.check(not exists (select 1 from public.good_times where family_id = t.get('famA')::uuid), label || ' good times');
  perform t.check(not exists (select 1 from storage.objects), label || ' files');
end $$;
set role authenticated;
select t.login('b1'); select t.sees_nothing('other parent');
select t.login('c1', true); select t.sees_nothing('stranger');
select t.login('b1');
select t.refused(format('update public.families set name = ''x'' where id = %L', t.get('famA')), 'other parent renames');
select t.refused(format('delete from public.families where id = %L', t.get('famA')), 'other parent deletes');
select t.refused(format('update public.stories set title = ''x'' where family_id = %L', t.get('famA')), 'other parent edits story');
select t.refused($$select t.story('77777777-7777-7777-7777-777777777777', 'famB', 'nani')$$, 'story with foreign teller', 'foreign key');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story')$$, 'other parent spends', 'not allowed');
-- A story in one's own family must not open a file in another family
select t.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values (gen_random_uuid(), %L, %L, 'bn-IN', %L, 'audio/webm')$$,
  t.get('famB'), t.get('mina'), t.get('folder') || '/recording.webm'), 'story that points at another family''s recording', 'wrong place');
select t.refused($$insert into public.usage_events (family_id, product, units, cost_paise) values (gen_random_uuid(), 'x', 1, 0)$$, 'usage by hand', 'permission denied');
select t.refused($$insert into public.members (family_id, role, display_name) values (gen_random_uuid(), 'parent', 'x')$$, 'member by hand', 'permission denied');
select t.refused($$update public.members set role = 'parent'$$, 'role change', 'permission denied');
select t.refused($$update public.members set user_id = auth.uid()$$, 'user swap', 'permission denied');

reset role; set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused('select * from public.stories', 'signed out reads', 'permission denied');
select t.refused($$select public.create_family('x','x','x','x','x','hi-IN')$$, 'signed out makes family', 'permission denied');
select t.refused($$select public.accept_invite('x')$$, 'signed out joins', 'permission denied');
select t.refused('select * from public.story_transcripts', 'signed out reads what was said', 'permission denied');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story')$$, 'signed out spends', 'permission denied');
select t.refused('select * from public.questions', 'signed out reads questions', 'permission denied');
select t.refused(format('select public.hear_question(%L)', t.get('q1')), 'signed out marks a question heard', 'permission denied');
select t.refused('select * from public.drawings', 'signed out reads drawings', 'permission denied');
select t.refused($$select t.draw(4, 'meera')$$, 'signed out draws', 'permission denied');
select t.refused($$select t.send(t.drawing(1))$$, 'signed out sends a picture', 'row-level security');
select t.refused('select * from public.story_checks', 'signed out reads checks', 'permission denied');
select t.refused('select * from public.drawing_words', 'signed out reads drawing words', 'permission denied');
select t.refused('select * from public.consents', 'signed out reads consents', 'permission denied');
select t.refused(format('select public.set_drawing_consent(%L, true)', t.get('meera')), 'signed out consents', 'permission denied');
select t.refused($$select public.may_describe('dddddddd-dddd-dddd-dddd-000000000001')$$, 'signed out asks about consent', 'permission denied');
select t.refused($$select t.recipe('eeeeeeee-eeee-eeee-eeee-000000000002', 'famA', 'nani')$$, 'signed out adds a recipe', 'permission denied');
select t.refused($$select t.send(t.get('photo'))$$, 'signed out sends a photo', 'row-level security');
select t.refused(format($$select public.save_recipe_cards(%L, 'x', '[]')$$, t.get('rec')), 'signed out writes recipe cards', 'permission denied');
select t.refused(format($$select public.save_recipe_card(%L, 'x')$$, t.get('card2')), 'signed out answers a question', 'permission denied');
select t.refused(format($$select public.save_recipe_english(%L, '[]')$$, t.get('rec')), 'signed out writes the English', 'permission denied');
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'setup')$$, 'signed out says the names', 'permission denied');
select t.refused($$select t.add('child', 'x')$$, 'signed out adds a person', 'permission denied');
select t.refused(format('select public.cancel_invite(%L)', t.get('nani')), 'signed out switches off a link', 'permission denied');
select t.refused(format('select public.sign_out_phone(%L)', t.get('nani')), 'signed out signs a phone out', 'permission denied');
select t.refused(format($$select public.delete_family(%L, 'Rao family')$$, t.get('famA')), 'signed out deletes a family', 'permission denied');
select t.refused(format($$select public.save_story_card(%L, 'x', 'x')$$, t.get('card1')), 'signed out corrects a card', 'permission denied');
select t.refused(format($$select public.save_story_word(%L, 'x', 'x', 'x')$$, t.get('word1')), 'signed out corrects a word', 'permission denied');
select t.refused(format('select public.mark_card(%L, true)', t.get('card1')), 'signed out marks a card', 'permission denied');
select t.refused(format('select public.set_voice_consent(%L, true)', t.get('meera')), 'signed out agrees to voices', 'permission denied');
select t.refused($$select t.say(4, 'meera')$$, 'signed out asks aloud', 'permission denied');
select t.refused($$select t.send(t.voice(4))$$, 'signed out sends a voice', 'row-level security');
select t.line_shut(t.get('line'), 'signed out');
select t.refused(format('select private.may_use_call(%L)', t.get('line')), 'signed out asks about a line', 'permission denied');
select t.check(public.peek_invite('x') is null, 'signed out may peek with a token only');

-- Visitors: 10 tries of 200 paise fill their pot of 2000, and nobody can look into it
do $$ begin
  for i in 1..10 loop perform public.reserve_visit('try', repeat('a', 32), null); end loop;
end $$;
select t.check(public.reserve_visit('try', repeat('a', 32), null) = 'limit_visitors', 'visitor after the pot is full');
select t.refused('select * from public.usage_events', 'visitor reads what was spent', 'permission denied');
select t.refused('select * from private.limits', 'visitor reads the limits', 'permission denied');
select t.refused('update private.limits set visitor_paise_per_day = 999999', 'visitor raises the limit', 'permission denied');
select t.refused('select private.visitor_try_cost_paise()', 'visitor asks for the cost formula', 'permission denied');
select t.refused($$insert into public.usage_events (item_id, product, units, cost_paise) values (gen_random_uuid(), 'visitor', 1, 0)$$, 'visitor notes usage by hand', 'permission denied');
select t.refused('select * from public.families', 'visitor reads families', 'permission denied');
select t.refused('select * from public.members', 'visitor reads people', 'permission denied');
select t.refused('select * from public.cards', 'visitor reads cards', 'permission denied');
reset role;
select t.check((select count(*) = 10 and sum(cost_paise) = 2000 and count(family_id) = 0 and count(owner_id) = 0
  from public.usage_events where product = 'visitor'), 'each try is noted once, without a family or a person');
-- The app's limit counts for visitors too, even while their own pot has room
update private.limits set visitor_paise_per_day = 4000, app_paise_per_day = 2199;
set role anon;
select t.check(public.reserve_visit('try', repeat('a', 32), null) = 'limit_app', 'visitor over the daily rupee cap');
select t.check(public.reserve_visit('recipe', repeat('a', 32), null) = 'limit_app', 'visitor''s recipe over the daily rupee cap');
reset role; update private.limits set app_paise_per_day = 6000, visitor_paise_per_day = 2470;
set role anon;
select t.check(public.reserve_visit('recipe', repeat('a', 32), null) = 'limit_visitors', 'visitor''s recipe that is one paisa too much');
reset role; update private.limits set visitor_paise_per_day = 2471;
set role anon;
select t.check(public.reserve_visit('recipe', repeat('a', 32), null) = 'ok', 'visitor''s recipe within the pot');
select t.refused('select private.note_visitor(0, 1)', 'visitor names a cost', 'permission denied');
reset role;
select t.check((select count(*) = 1 from public.usage_events where product = 'visitor' and cost_paise = 471 and units = 1 and family_id is null and owner_id is null), 'a recipe is noted with its own cost');
delete from public.usage_events where product = 'visitor' and cost_paise = 471;

-- The English voice, the questions and practice calls each note their own cost from the same pot
reset role; update private.limits set visitor_paise_per_day = 2141;
set role anon;
select t.check(public.reserve_visit('voice', repeat('a', 32), null) = 'limit_visitors', 'visitor''s voice that is one paisa too much');
reset role; update private.limits set visitor_paise_per_day = 2142;
set role anon;
select t.check(public.reserve_visit('voice', repeat('a', 32), null) = 'ok', 'visitor''s voice within the pot');
select t.refused('select private.note_visitor(0, 1)', 'visitor names a cost', 'permission denied');
reset role;
select t.check((select count(*) = 1 from public.usage_events where product = 'visitor' and cost_paise = 142 and units = 1 and family_id is null and owner_id is null), 'a voice is noted with its own cost');
delete from public.usage_events where product = 'visitor' and cost_paise = 142;

reset role; update private.limits set visitor_paise_per_day = 2299;
set role anon;
select t.check(public.reserve_visit('questions', repeat('a', 32), null) = 'limit_visitors', 'visitor''s questions that are one paisa too much');
reset role; update private.limits set visitor_paise_per_day = 2300;
set role anon;
select t.check(public.reserve_visit('questions', repeat('a', 32), null) = 'ok', 'visitor''s questions within the pot');
select t.refused('select private.note_visitor(0, 1)', 'visitor names a cost for questions', 'permission denied');
reset role;
select t.check((select count(*) = 1 from public.usage_events where product = 'visitor' and cost_paise = 300 and units = 1 and family_id is null and owner_id is null), 'questions are noted with their own cost');
delete from public.usage_events where product = 'visitor' and cost_paise = 300;

reset role; update private.limits set visitor_paise_per_day = 2825;
set role anon;
select t.check(public.reserve_visit('practice', repeat('a', 32), null) = 'limit_visitors', 'visitor''s practice that is one paisa too much');
reset role; update private.limits set visitor_paise_per_day = 2826;
set role anon;
select t.check(public.reserve_visit('practice', repeat('a', 32), null) = 'ok', 'visitor''s practice within the pot');
select t.refused('select private.note_visitor(0, 1)', 'visitor names a cost for practice', 'permission denied');
reset role;
select t.check((select count(*) = 1 from public.usage_events where product = 'visitor' and cost_paise = 826 and units = 1 and family_id is null and owner_id is null), 'practice is noted with its own cost');
delete from public.usage_events where product = 'visitor' and cost_paise = 826;
update private.limits set visitor_paise_per_day = 2000;

-- Two visitors may talk on a line with a random name, and on no other
set role anon;
select t.line_open('try:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f', 'visitor on a try line');
select t.line_shut(odd, 'visitor on a crooked line') from unnest(array['try:', 'try:x', 'try:*', 'try:%', 'Try:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f', 'try:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f:x', E'try:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f\n', ' try:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f', 'call:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f', t.get('line')]) as odd;
set role authenticated;
select t.login('b1');
select t.line_open('try:0b5c7c0e-6d1f-4a55-9d3b-2f8f0c1d2e3f', 'parent of another family on a try line');
select t.line_shut(t.get('line'), 'and still not on this family''s line');
set role anon;
reset role; update private.limits set app_paise_per_day = 6000, visitor_paise_per_day = 2000;
set role authenticated;
select t.login('a1');
select t.check(public.reserve_visit('try', repeat('a', 32), null) = 'limit_visitors', 'signing in opens no second pot');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'visitor')$$, 'story paid as a visitor', 'unknown_product');
select t.check((select count(*) from public.usage_events) = 0, 'a parent does not see what visitors used');

-- Limits of the extras. Their notes are cleared afterwards, so that the sums below stay easy to follow.
reset role;
delete from public.usage_events where product <> 'visitor';
create function t.checked(n int) returns uuid language sql as $$ select ('cccccccc-cccc-cccc-cccc-' || lpad(n::text, 12, '0'))::uuid $$;
insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type)
  select t.checked(i), t.get('famA')::uuid, t.get('nani')::uuid, 'hi-IN', t.get('famA') || '/stories/' || t.checked(i) || '/recording.webm', 'audio/webm' from generate_series(1, 11) i;
update public.stories set status = 'ready' where id in (select t.checked(i) from generate_series(1, 11) i);
insert into public.stories (id, family_id, teller_id, kind, language, photo_path, photo_width, photo_height)
  select t.checked(i), t.get('famA')::uuid, t.get('nani')::uuid, 'recipe', 'hi-IN', t.get('famA') || '/stories/' || t.checked(i) || '/recipe.jpg', 9, 9 from generate_series(21, 24) i;
insert into public.drawings (id, family_id, story_id, saver_id, file_path, width, height)
  select ('dddddddd-dddd-dddd-dddd-' || lpad(i::text, 12, '0'))::uuid, t.get('famA')::uuid, '11111111-1111-1111-1111-111111111111', t.get('meera')::uuid, t.drawing(i), 1, 1 from generate_series(21, 25) i;
set role authenticated;
select t.login('a2', true);
select t.refused($$select public.reserve_usage(t.checked(1), 'check')$$, 'grandparent pays for a check', 'not allowed');
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'setup')$$, 'guest says the names', 'not allowed');
-- Six tries of one recipe need more room than a day has. The limits after this block count first tries only.
reset role; update private.limits set app_paise_per_day = 20000; set role authenticated;
do $$ begin
  for i in 1..5 loop perform public.reserve_usage(('dddddddd-dddd-dddd-dddd-' || lpad((array[1, 21, 22, 23, 24])[i]::text, 12, '0'))::uuid, 'drawing'); end loop;
  for i in 21..23 loop perform public.reserve_usage(t.checked(i), 'recipe'); end loop;
  for i in 1..5 loop perform public.reserve_usage(t.checked(21), 'recipe'); end loop;
end $$;
select t.refused($$select public.reserve_usage('dddddddd-dddd-dddd-dddd-000000000025', 'drawing')$$, 'sixth drawing in a day', 'limit_family');
select t.refused($$select public.reserve_usage(t.checked(24), 'recipe')$$, 'fourth recipe in a day', 'limit_family');
select t.refused($$select public.reserve_usage(t.checked(21), 'recipe')$$, 'seventh try of a recipe', 'limit_story');
reset role;
select t.check((select count(*) = 5 and sum(cost_paise) = 5 * 471 from public.usage_events where product = 'again'), 'each later try of a recipe is noted with its cost');
delete from public.usage_events where product = 'again';
update private.limits set app_paise_per_day = 6000;
set role authenticated;
select t.login('a3', true);
select t.refused($$select public.reserve_usage(t.checked(1), 'check')$$, 'child pays for a check', 'not allowed');
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'setup')$$, 'child says the names', 'not allowed');
select t.login('b1');
select t.refused($$select public.reserve_usage(t.checked(1), 'check')$$, 'other parent pays for a check', 'not allowed');
select t.login('a1');
do $$ begin
  for i in 1..10 loop perform public.reserve_usage(t.checked(i), 'check'); end loop;
  for i in 1..5 loop perform public.reserve_usage(t.checked(100 + i), 'setup'); end loop;
end $$;
select t.refused($$select public.reserve_usage(t.checked(11), 'check')$$, 'eleventh check in a day', 'limit_family');
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'setup')$$, 'sixth setup in a day', 'limit_family');
select t.refused($$select private.recipe_cost_paise()$$, 'recipe cost by hand', 'permission denied');
reset role;
select t.check((select array_agg(distinct product || ' ' || cost_paise order by product || ' ' || cost_paise) from public.usage_events where product <> 'visitor')
  = array['check 17', 'drawing 237', 'recipe 471', 'setup 30'], 'each extra has its own cost');
select t.check((select count(*) = 5 and count(family_id) = 0 and count(distinct owner_id) = 1 from public.usage_events where product = 'setup'), 'setup is noted for the parent, without a family');
-- All parents together have a small pot for setup, and the app's limit counts for every extra
update private.limits set setup_paise_per_day = 179;
set role authenticated;
select t.login('b1');
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'setup')$$, 'setup after the pot is empty', 'limit_setup');
select t.refused($$select public.reserve_usage(t.checked(101), 'setup')$$, 'another parent''s recording number', 'not allowed');
reset role; update private.limits set setup_paise_per_day = 600, app_paise_per_day = 4947; set role authenticated;
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'setup')$$, 'setup over the daily rupee cap', 'limit_app');
reset role;
update private.limits set app_paise_per_day = 6000;
delete from public.usage_events where product <> 'visitor';
delete from public.stories where id in (select t.checked(i) from generate_series(1, 24) i);
delete from public.drawings where id <> 'dddddddd-dddd-dddd-dddd-000000000001';
set role authenticated;

-- Limits. The visitors' pot is full from here on, and families can still make stories.
select t.login('a3', true);
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story')$$, 'child spends', 'not allowed');
select t.login('a2', true);
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'voice')$$, 'unknown product', 'unknown_product');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', null)$$, 'no product', 'unknown_product');
select t.refused($$select public.reserve_usage(gen_random_uuid(), 'story')$$, 'story that is not there', 'not allowed');
select t.refused(format('select public.reserve_usage(%L::uuid, gen_random_uuid(), ''story'', 1, 999999)', t.get('famA')), 'caller picks the cost', 'does not exist');
select t.refused($$select private.story_cost_paise(1)$$, 'cost formula by hand', 'permission denied');
reset role; update private.limits set app_paise_per_day = 20000; set role authenticated;
do $$ begin
  for i in 1..5 loop perform public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story'); end loop;
end $$;
select t.login('a1');
select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story');
select t.check((select count(*) = 1 and sum(tries) = 6 from public.usage_events where product = 'story'), 'one story is noted once, and its tries are counted');
select t.check((select count(*) = 5 and sum(cost_paise) = 5 * 874 from public.usage_events where product = 'again'), 'each later try of a story is noted with its cost');
select t.check((select cost_paise = 874 and units = 600 from public.usage_events where product = 'story'), 'a story of unknown length counts as 10 minutes');
select t.refused($$select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story')$$, 'seventh try', 'limit_story');
select t.refused($$update public.usage_events set tries = 1$$, 'tries by hand', 'permission denied');
select t.login('a2', true);
select t.story('22222222-2222-2222-2222-222222222222', 'famA', 'nani');
select t.story('33333333-3333-3333-3333-333333333333', 'famA', 'nani');
select t.story('44444444-4444-4444-4444-444444444444', 'famA', 'nani');
update public.stories set duration_seconds = 300 where id = '22222222-2222-2222-2222-222222222222';
select public.reserve_usage('22222222-2222-2222-2222-222222222222', 'story');
select public.reserve_usage('33333333-3333-3333-3333-333333333333', 'story');
select t.refused($$select public.reserve_usage('44444444-4444-4444-4444-444444444444', 'story')$$, 'fourth story in a day', 'limit_family');
select t.login('a1');
select t.check((select cost_paise = 585 from public.usage_events where item_id = '22222222-2222-2222-2222-222222222222'), 'five minutes cost 585 paise');

-- Later tries count toward the whole app's limit
select t.login('a2', true);
update public.stories set duration_seconds = 600 where id = '22222222-2222-2222-2222-222222222222';
select public.reserve_usage('22222222-2222-2222-2222-222222222222', 'story');
select t.login('a1');
select t.check((select count(*) = 1 from public.usage_events where item_id = '22222222-2222-2222-2222-222222222222' and cost_paise = 585)
  and (select count(*) = 6 from public.usage_events where product = 'again' and cost_paise = 874), 'a later try is noted with the length of that moment');
select t.login('a2', true);
reset role; update private.limits set app_paise_per_day = 10450; set role authenticated;
select t.refused($$select public.reserve_usage('33333333-3333-3333-3333-333333333333', 'story')$$, 'later try over the daily rupee cap', 'limit_app');
reset role;
delete from public.usage_events where product = 'again';

-- The whole app's limit. 874 + 585 + 874 paise, and 2000 of visitors, are noted by now.
update private.limits set app_paise_per_day = 5000; set role authenticated;
select t.login('b1');
select t.story('55555555-5555-5555-5555-555555555555', 'famB', 'mina');
select t.refused($$select public.reserve_usage('55555555-5555-5555-5555-555555555555', 'story')$$, 'over the daily rupee cap', 'limit_app');
reset role; update private.limits set app_paise_per_day = 6000; set role authenticated;
select public.reserve_usage('55555555-5555-5555-5555-555555555555', 'story');
select t.check((select count(*) from public.usage_events) = 1, 'another owner has their own daily stories');
-- 5207 paise now. Without the visitors' 2000 there would be room for one more.
select t.story('88888888-8888-8888-8888-888888888888', 'famB', 'mina');
select t.refused($$select public.reserve_usage('88888888-8888-8888-8888-888888888888', 'story')$$, 'visitors count toward the daily rupee cap', 'limit_app');
select t.refused(format($$select public.delete_family(%L, 'Rao family')$$, t.get('famB')), 'family deleted with another name', 'wrong_name');
select public.delete_family(t.get('famB')::uuid, ' das FAMILY ');
select t.check((select count(*) from public.families) + (select count(*) from public.members) + (select count(*) from public.stories) = 0, 'nothing is left of a removed family for its owner');

-- A new link moves a person to a new phone; the old phone loses access.
select t.login('a1');
select t.keep('linkNani2', public.create_invite(t.get('nani')::uuid));
select t.login('c1', true);
select t.refused(format('select public.accept_invite(%L)', t.get('linkNani')), 'old link after new one', 'link_not_valid');
select t.check(public.accept_invite(t.get('linkNani2')) = 'grandparent', 'new phone joins');
select t.login('a2', true);
select t.check((select count(*) from public.families) = 0, 'old phone loses access');
select t.check(t.grown_ups() = 0, 'old phone of a used link loses teasers, plans and good times');
select t.refused($$select t.teaser(9, 'nani')$$, 'old phone of a used link sends a teaser', 'row-level security');

-- A teller may remove their own story, with every file in its folder and none outside it
select t.login('c1', true);
delete from storage.objects;
reset role;
select t.check((select count(*) from storage.objects) = 0, 'teller empties the folder of their own story, drawings too');
set role authenticated;
delete from public.stories where id = '11111111-1111-1111-1111-111111111111';
reset role;
select t.check((select count(*) from public.drawings) = 0, 'drawings go with their story');
insert into storage.objects (bucket_id, name) values ('family', t.get('famA') || '/stories/99999999-9999-9999-9999-999999999999/recording.webm');
set role authenticated;
select t.refused($$delete from storage.objects$$, 'teller removes files of no story of theirs');

-- Deleting a family leaves nothing behind
select t.login('a1');
update public.families set name = 'Rao''s family' where id = t.get('famA')::uuid;
select t.refused(format($$select public.delete_family(%L, 'Rao’s family')$$, t.get('famA')), 'family deleted while a file is left', 'files_left');
select t.check((select count(*) from public.members) = 3, 'everything stays while a file is left');
delete from storage.objects;
select public.delete_family(t.get('famA')::uuid, 'RAO’S family');
select t.login('c1', true);
select t.check((select count(*) from public.families) + (select count(*) from public.members) + (select count(*) from storage.objects) = 0, 'a phone of a removed family sees nothing');
select t.refused(format('select public.accept_invite(%L)', t.get('linkNani2')), 'link of a removed family', 'link_not_valid');
reset role;
select t.check((select count(*) from public.stories) + (select count(*) from public.cards) + (select count(*) from public.words)
  + (select count(*) from public.story_transcripts) + (select count(*) from public.questions) + (select count(*) from public.drawings) + (select count(*) from public.story_checks) + (select count(*) from public.drawing_words) + (select count(*) from public.invites) + (select count(*) from public.consents) + (select count(*) from public.elder_phones)
  + (select count(*) from public.teasers) + (select count(*) from public.call_plans) + (select count(*) from public.good_times) = 0, 'family delete is complete');

-- ...except the notes of what was spent, so a new family doesn't get a fresh limit
select t.check((select count(*) = 3 and count(family_id) = 0 from public.usage_events where owner_id = '00000000-0000-0000-0000-0000000000a1'), 'usage outlives the family');
set role authenticated;
select t.login('a1');
select t.check((select count(*) from public.usage_events) = 0, 'notes of a deleted family are not shown');
select t.keep('famC', public.create_family('Rao again', 'Anu', 'Meera', 'Lakshmi', 'Nani', 'hi-IN')::text);
select t.keep('nani2', (select id::text from public.members where role = 'grandparent'));
select t.story('66666666-6666-6666-6666-666666666666', 'famC', 'nani2');
select t.refused($$select public.reserve_usage('66666666-6666-6666-6666-666666666666', 'story')$$, 'fourth story after deleting the family', 'limit_family');
-- A guest who isn't in a family yet is a parent who is just starting
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1');
update private.limits set app_paise_per_day = 100000, setup_paise_per_day = 600, setups_per_parent_per_day = 5;
delete from public.usage_events where product = 'setup';
set role authenticated;
select t.login('e1', true);
select t.check(not exists (select 1 from public.members where user_id = auth.uid()), 'new guest is not in a family yet');
select public.reserve_usage(gen_random_uuid(), 'setup');
select t.keep('famD', public.create_family('Iyer family', 'Kavya', 'Arjun', 'Shanta', 'Paati', 'ta-IN')::text);
select t.check((select role from public.members where user_id = auth.uid()) = 'parent', 'guest who starts a family is its parent');
select t.keep('naniD', (select id::text from public.members where role = 'grandparent'));
select t.check(public.create_invite(t.get('naniD')::uuid) is not null, 'guest parent makes a link for the grandparent');
select t.refused($$select public.create_family('x','x','x','x','x','hi-IN')$$, 'guest makes a second family', 'parent account needed');
select t.check((select count(*) from public.families) = 1 and (select count(*) from public.members) = 3 and (select count(*) from public.stories) = 0, 'new guest parent sees nothing of family A');
reset role;
update private.limits set family_storage_bytes = 100000000, app_storage_bytes = 800000000;

-- ============================================================================
-- Group 3: limits, safety and privacy
-- ============================================================================
reset role;
delete from storage.objects;
create function t.clear_guard() returns void language plpgsql as $$
begin
  delete from public.usage_events;
  delete from private.visits;
  delete from private.pauses;
end $$;
create function t.gate(value text) returns text language sql as $$
  select encode(sha256(convert_to($1, 'UTF8')), 'hex') $$;

-- 1. The gate hash and every product's cost and units
select t.clear_guard();
update private.limits set
  gate_hash = t.gate('test-gate-key'),
  visitor_paise_per_day = 200000,
  app_paise_per_day = 200000,
  unproven_paise_per_day = 1000000,
  burst_uses = 25,
  burst_minutes = 10,
  uses_per_visitor_per_day = 80,
  budget_paise = 1000000000,
  budget_from = now();
select t.check(private.gate_ok('test-gate-key'), 'gate_ok accepts the stored gate');
select t.check(not private.gate_ok('wrong-gate-key'), 'gate_ok refuses a wrong gate');
select t.check(not private.gate_ok(null), 'gate_ok refuses no gate');
set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused($$select public.reserve_visit('pillow', repeat('1', 32), 'test-gate-key')$$, 'unknown visitor product', 'unknown_product');
select t.check(public.reserve_visit('try', repeat('1', 32), 'test-gate-key') = 'ok', 'a visitor''s try is ok');
select t.check(public.reserve_visit('recipe', repeat('1', 32), 'test-gate-key') = 'ok', 'a visitor''s recipe is ok');
select t.check(public.reserve_visit('voice', repeat('1', 32), 'test-gate-key') = 'ok', 'a visitor''s voice is ok');
select t.check(public.reserve_visit('questions', repeat('1', 32), 'test-gate-key') = 'ok', 'a visitor''s questions are ok');
select t.check(public.reserve_visit('practice', repeat('1', 32), 'test-gate-key') = 'ok', 'a visitor''s practice is ok');
reset role;
select t.check((select array_agg(cost_paise order by id) from public.usage_events) = array[200, 471, 142, 300, 826], 'visitor products keep their costs');
select t.check((select array_agg(units::int order by id) from public.usage_events) = array[30, 1, 1, 1, 1], 'visitor products keep their units');
select t.check((select count(*) = 5 and count(distinct visitor) = 1 and bool_and(product is not null) from private.visits where visitor = repeat('1', 32)), 'each ok writes a visit');
select t.check((select count(*) = 0 from private.pauses), 'an ordinary run writes no pause');

-- 2. A burst writes a pause, it holds, it ends, it doubles, and another visitor goes on
select t.clear_guard();
update private.limits set burst_uses = 3, burst_minutes = 10, uses_per_visitor_per_day = 80,
  visitor_paise_per_day = 200000, app_paise_per_day = 200000, gate_hash = t.gate('test-gate-key');
set role anon;
do $$ begin
  for i in 1..3 loop perform public.reserve_visit('try', repeat('2', 32), 'test-gate-key'); end loop;
end $$;
select t.check(public.reserve_visit('try', repeat('2', 32), 'test-gate-key') = 'limit_pause', 'a burst makes a pause');
select t.check(public.reserve_visit('try', repeat('2', 32), 'test-gate-key') = 'limit_pause', 'the pause holds');
select t.check(public.reserve_visit('try', repeat('3', 32), 'test-gate-key') = 'ok', 'another visitor goes on during the pause');
reset role;
select t.check((select times = 1 and until > now() + interval '29 minutes' and until <= now() + interval '31 minutes'
  from private.pauses where visitor = repeat('2', 32)), 'the first pause is half an hour');
update private.pauses set until = now() - interval '1 second' where visitor = repeat('2', 32);
set role anon;
select t.check(public.reserve_visit('try', repeat('2', 32), 'test-gate-key') = 'limit_pause', 'another burst pauses again');
reset role;
select t.check((select times = 2 and until > now() + interval '59 minutes' and until <= now() + interval '61 minutes'
  from private.pauses where visitor = repeat('2', 32)), 'the second pause is one hour');
-- A pause ends once its time passes and the burst window is clear.
select t.clear_guard();
update private.limits set burst_uses = 2;
set role anon;
select t.check(public.reserve_visit('try', repeat('4', 32), 'test-gate-key') = 'ok', 'visitor starts before the pause');
select t.check(public.reserve_visit('try', repeat('4', 32), 'test-gate-key') = 'ok', 'visitor reaches a burst');
select t.check(public.reserve_visit('try', repeat('4', 32), 'test-gate-key') = 'limit_pause', 'visitor is paused');
reset role;
update private.visits set at = now() - interval '11 minutes' where visitor = repeat('4', 32);
update private.pauses set until = now() - interval '1 second' where visitor = repeat('4', 32);
set role anon;
select t.check(public.reserve_visit('try', repeat('4', 32), 'test-gate-key') = 'ok', 'the pause ends and the visitor goes on');

-- 3. Too many uses in 24 hours pause until the next midnight in India
reset role;
select t.clear_guard();
update private.limits set burst_uses = 99, burst_minutes = 10, uses_per_visitor_per_day = 2,
  visitor_paise_per_day = 200000, app_paise_per_day = 200000, gate_hash = t.gate('test-gate-key');
set role anon;
select t.check(public.reserve_visit('try', repeat('5', 32), 'test-gate-key') = 'ok', 'first daily use');
select t.check(public.reserve_visit('try', repeat('5', 32), 'test-gate-key') = 'ok', 'second daily use');
select t.check(public.reserve_visit('try', repeat('5', 32), 'test-gate-key') = 'limit_pause', 'daily cap pauses');
reset role;
select t.check((select until = (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '1 day') at time zone 'Asia/Kolkata'
  from private.pauses where visitor = repeat('5', 32)), 'the daily pause lasts until midnight in India');

-- 4. A missing or wrong gate shares the small unproven pot and can never pause anybody
reset role;
select t.clear_guard();
update private.limits set gate_hash = t.gate('test-gate-key'), unproven_paise_per_day = 600,
  visitor_paise_per_day = 200000, app_paise_per_day = 200000, burst_uses = 2, burst_minutes = 10,
  uses_per_visitor_per_day = 80;
set role anon;
select t.check(public.reserve_visit('try', repeat('6', 32), 'wrong-gate') = 'ok', 'unproven use one');
select t.check(public.reserve_visit('try', repeat('6', 32), 'wrong-gate') = 'ok', 'unproven use two');
select t.check(public.reserve_visit('try', repeat('6', 32), 'wrong-gate') = 'ok', 'unproven use three');
select t.check(public.reserve_visit('try', repeat('6', 32), 'wrong-gate') = 'limit_visitors', 'unproven pot is shared and ends');
select t.check(public.reserve_visit('try', repeat('6', 32), null) = 'limit_visitors', 'a missing gate uses the same small pot');
reset role;
select t.check((select count(*) = 3 and sum(cost_paise) = 600 from public.usage_events where product = 'visitor'), 'unproven uses are noted inside the visitors'' pot');
select t.check((select count(*) = 0 from private.pauses), 'a wrong gate can never pause anybody');

-- 5. The visitors' pot, the app's day, the lasting budget
reset role;
select t.clear_guard();
update private.limits set gate_hash = t.gate('test-gate-key'), unproven_paise_per_day = 1000000,
  visitor_paise_per_day = 200, app_paise_per_day = 200000, burst_uses = 99, uses_per_visitor_per_day = 80;
set role anon;
select t.check(public.reserve_visit('try', repeat('7', 32), 'test-gate-key') = 'ok', 'visitor fits the pot');
select t.check(public.reserve_visit('try', repeat('8', 32), 'test-gate-key') = 'limit_visitors', 'visitors'' pot is full');

reset role;
select t.clear_guard();
update private.limits set visitor_paise_per_day = 200000, app_paise_per_day = 199;
set role anon;
select t.check(public.reserve_visit('try', repeat('7', 32), 'test-gate-key') = 'limit_app', 'app day is full');

reset role;
select t.clear_guard();
update private.limits set app_paise_per_day = 200000, budget_paise = 199, budget_from = now();
set role anon;
select t.check(public.reserve_visit('try', repeat('7', 32), 'test-gate-key') = 'limit_budget', 'budget is full for visitors');

reset role;
update private.limits set budget_paise = 100, app_paise_per_day = 100000, budget_from = now();
set role authenticated;
select t.login('a1');
select t.refused($$select public.reserve_usage('66666666-6666-6666-6666-666666666666', 'story')$$, 'budget is full for families', 'limit_app');
reset role;
update private.limits set budget_paise = 1000000000, app_paise_per_day = 200000, budget_from = now();

-- 6. Nobody can read the guard's own tables
set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused('select * from private.visits', 'visitor reads visits', 'permission denied');
select t.refused('select * from private.pauses', 'visitor reads pauses', 'permission denied');
select t.refused('select * from private.limits', 'visitor reads limits', 'permission denied');
select t.refused('select * from private.unproven_uses', 'visitor reads unproven uses', 'permission denied');
set role authenticated;
select t.login('a1');
select t.refused('select * from private.visits', 'parent reads visits', 'permission denied');
select t.refused('select * from private.pauses', 'parent reads pauses', 'permission denied');
select t.refused('select * from private.limits', 'parent reads limits', 'permission denied');
select t.refused('select * from private.unproven_uses', 'parent reads unproven uses', 'permission denied');

-- 7. The five old visitor functions are closed to visitors and signed-in people
set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused(format('select public.reserve_visitor_%s()', name), 'old public visitor function closed to visitors: ' || name, 'permission denied')
  from unnest(array['try', 'recipe', 'voice', 'questions', 'practice']) as name;
select t.refused(format('select private.reserve_visitor_%s()', name), 'old private visitor function closed to visitors: ' || name, 'permission denied')
  from unnest(array['try', 'recipe', 'voice', 'questions', 'practice']) as name;
set role authenticated;
select t.login('a1');
select t.refused(format('select public.reserve_visitor_%s()', name), 'old public visitor function closed to families: ' || name, 'permission denied')
  from unnest(array['try', 'recipe', 'voice', 'questions', 'practice']) as name;
select t.refused(format('select private.reserve_visitor_%s()', name), 'old private visitor function closed to families: ' || name, 'permission denied')
  from unnest(array['try', 'recipe', 'voice', 'questions', 'practice']) as name;

-- 8. A grandparent opens only their own full recordings and questions, plus family recipe photos
reset role;
delete from storage.objects;
delete from public.usage_events;
set role authenticated;
select t.login('b1');
select t.keep('famG', public.create_family('Guard family', 'Ravi', 'Tara', 'Sita', 'Ma', 'hi-IN')::text);
select t.keep('gp1', (select id::text from public.members where family_id = t.get('famG')::uuid and role = 'grandparent'));
select t.keep('kidG', (select id::text from public.members where family_id = t.get('famG')::uuid and role = 'child'));
select t.keep('linkGp1', public.create_invite(t.get('gp1')::uuid));
select t.login('a2', true);
select t.check(public.accept_invite(t.get('linkGp1')) = 'grandparent', 'first grandparent joins the guard family');
select t.login('b1');
select t.keep('gp2', t.add('grandparent', 'Raghav', 'Dada', 'hi-IN', 'famG')::text);
select t.keep('linkGp2', public.create_invite(t.get('gp2')::uuid));
select t.login('a4', true);
select t.check(public.accept_invite(t.get('linkGp2')) = 'grandparent', 'second grandparent joins the guard family');

-- First grandparent tells a story and adds a recipe.
select t.login('a2', true);
insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type)
  values ('aaaaaaaa-1111-1111-1111-111111111111', t.get('famG')::uuid, t.get('gp1')::uuid, 'hi-IN',
    t.get('famG') || '/stories/aaaaaaaa-1111-1111-1111-111111111111/recording.webm', 'audio/webm');
update public.stories set status = 'ready', stop_at_seconds = 5 where id = 'aaaaaaaa-1111-1111-1111-111111111111';
insert into storage.objects (bucket_id, name)
  select 'family', audio_path from public.stories where id = 'aaaaaaaa-1111-1111-1111-111111111111'::uuid;
insert into public.stories (id, family_id, teller_id, kind, language, photo_path, photo_width, photo_height)
  values ('aaaaaaaa-2222-2222-2222-222222222222', t.get('famG')::uuid, t.get('gp1')::uuid, 'recipe', 'hi-IN',
    t.get('famG') || '/stories/aaaaaaaa-2222-2222-2222-222222222222/recipe.jpg', 9, 9);
insert into storage.objects (bucket_id, name)
  select 'family', photo_path from public.stories where id = 'aaaaaaaa-2222-2222-2222-222222222222'::uuid;

-- Parent adds the approved bedtime copy, agrees to the child's voice, and a question has a recording.
select t.login('b1');
select t.keep('cutG', t.get('famG') || '/stories/aaaaaaaa-1111-1111-1111-111111111111/bedtime-aaaaaaaa-0001.wav');
insert into storage.objects (bucket_id, name) values ('family', t.get('cutG'));
update public.stories set kid_audio_path = t.get('cutG'), approved_at = now()
  where id = 'aaaaaaaa-1111-1111-1111-111111111111';
select public.set_voice_consent(t.get('kidG')::uuid, true);
reset role;
select t.keep('questionG', t.get('famG') || '/stories/aaaaaaaa-1111-1111-1111-111111111111/question-bbbbbbbb-1111-1111-1111-111111111111.webm');
insert into public.questions (id, family_id, story_id, asker_id, voice_path, voice_seconds)
  values ('bbbbbbbb-1111-1111-1111-111111111111', t.get('famG')::uuid, 'aaaaaaaa-1111-1111-1111-111111111111', t.get('kidG')::uuid,
    t.get('questionG'), 5);
insert into storage.objects (bucket_id, name) values ('family', t.get('questionG'));

set role authenticated;
select t.login('a2', true);
select t.check(t.can_open(t.get('famG') || '/stories/aaaaaaaa-1111-1111-1111-111111111111/recording.webm'), 'grandparent opens their own full recording');
select t.check(t.can_open(t.get('cutG')), 'grandparent opens the approved bedtime copy');
select t.check(t.can_open(t.get('questionG')), 'grandparent opens the recorded question of their own story');
select t.check(t.can_open(t.get('famG') || '/stories/aaaaaaaa-2222-2222-2222-222222222222/recipe.jpg'), 'grandparent opens the family recipe photo');
select t.login('a4', true);
select t.check(not t.can_open(t.get('famG') || '/stories/aaaaaaaa-1111-1111-1111-111111111111/recording.webm'), 'another grandparent cannot open the full recording');
select t.check(not t.can_open(t.get('questionG')), 'another grandparent cannot open the recorded question');
select t.check(t.can_open(t.get('famG') || '/stories/aaaaaaaa-2222-2222-2222-222222222222/recipe.jpg'), 'another grandparent opens the family recipe photo');
select t.check(t.can_open(t.get('cutG')), 'another grandparent opens the approved bedtime copy');

-- 9. A private link shows names until it is opened, and then only to the phone that opened it
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e8'), ('00000000-0000-0000-0000-0000000000e9');
set role authenticated;
select t.login('b1');
select t.keep('gp3', t.add('grandparent', 'Leela', 'Nani', 'hi-IN', 'famG')::text);
select t.keep('linkGp3', public.create_invite(t.get('gp3')::uuid));
select t.login('e9', true);
select t.check(public.peek_invite(t.get('linkGp3')) ->> 'name' = 'Leela', 'an unopened link shows its names');
select t.login('e8', true);
select public.accept_invite(t.get('linkGp3'));
select t.check(public.peek_invite(t.get('linkGp3')) ->> 'name' = 'Leela', 'the phone that opened a link still sees its names');
select t.login('e9', true);
select t.check(public.peek_invite(t.get('linkGp3')) is null, 'an opened link shows nothing to another phone');
set role anon;
select set_config('request.jwt.claims', '', false);
select t.check(public.peek_invite(t.get('linkGp3')) is null, 'an opened link shows nothing without a session');

-- 10. A recording comes from the teller of the story or from a parent
set role authenticated;
select t.login('a2', true);
select t.story('aaaaaaaa-3333-3333-3333-333333333333', 'famG', 'gp1');
select t.story('aaaaaaaa-4444-4444-4444-444444444444', 'famG', 'gp1');
select t.login('a4', true);
select t.refused($$select t.send(t.get('famG') || '/stories/aaaaaaaa-3333-3333-3333-333333333333/recording.webm')$$, 'recording for another grandparent''s story', 'row-level security');
select t.login('a2', true);
select t.send(t.get('famG') || '/stories/aaaaaaaa-3333-3333-3333-333333333333/recording.webm');
select t.login('b1');
select t.send(t.get('famG') || '/stories/aaaaaaaa-4444-4444-4444-444444444444/recording.webm');
select t.check((select count(*) from storage.objects where name like '%/recording.webm' and name like '%aaaaaaaa-3333%' or name like '%aaaaaaaa-4444%') = 2, 'teller and parent add recordings');

-- 11. With the gate set, uses without it leave the visitors' pot nearly whole. Without a gate the pot alone counts.
reset role;
select t.clear_guard();
update private.limits set gate_hash = t.gate('test-gate-key'), unproven_paise_per_day = default, visitor_paise_per_day = 2000,
  app_paise_per_day = 6000, budget_paise = 1000000000, burst_uses = 25, uses_per_visitor_per_day = 80;
set role anon;
do $$ begin
  for i in 1..30 loop perform public.reserve_visit('try', null, null); end loop;
end $$;
reset role;
select t.check((select sum(cost_paise) from public.usage_events where product = 'visitor') = 400, 'uses without the gate share four rupees');
set role anon;
select t.check(public.reserve_visit('practice', repeat('9', 32), 'test-gate-key') = 'ok', 'a visitor still goes on');
reset role;
select t.clear_guard();
update private.limits set gate_hash = null;
set role anon;
do $$ begin
  for i in 1..10 loop perform t.check(public.reserve_visit('try', null, null) = 'ok', 'a copy without a gate uses the whole pot'); end loop;
end $$;
select t.check(public.reserve_visit('try', null, null) = 'limit_visitors', 'a copy without a gate stops at the pot');

-- 12. Calls with the phone helper. Only the server's gate opens them, and Nearhome rings nobody.
reset role;
select t.clear_guard();
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2');
update private.limits set gate_hash = t.gate('test-gate-key'), app_paise_per_day = 1000000, budget_paise = 1000000000,
  phone_paise_per_day = default, phone_calls_per_number_per_day = default, phone_burst_calls = default;
select t.check((select phone_paise_per_day = 10000 and phone_calls_per_number_per_day = 6 and phone_burst_calls = 3 from private.limits), 'limits of the phone');
select t.check(private.phone_cost_paise(1) = 461 and private.phone_cost_paise(2) = 921 and private.phone_cost_paise(3) = 1381, 'cost of a call by started minutes');
create function t.key(value text) returns text language sql as $$ select encode(sha256(convert_to(value, 'UTF8')), 'hex') $$;
-- One call that comes in. It answers the mode and keeps the call's id.
create function t.rings(who text, keep_as text default 'call') returns text language plpgsql as $$
declare words jsonb := public.phone_start('test-gate-key', null, case when who = 'hidden' then who else t.key(who) end, null, 'off');
begin
  perform t.keep(keep_as, words ->> 'call_id');
  return words ->> 'mode';
end $$;
create function t.cost(keep_as text default 'call') returns integer language sql security definer as $$
  select u.cost_paise from private.phone_calls c join public.usage_events u on u.id = c.usage_id where c.id = t.get(keep_as)::uuid $$;
create function t.call_state(keep_as text default 'call') returns text language sql security definer as $$
  select state from private.phone_calls where id = t.get(keep_as)::uuid $$;

set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused(format('select public.phone_start(%L, null, ''hidden'', null, ''off'')', gate), 'phone_start with gate ' || coalesce(gate, 'null'), 'not allowed')
  from unnest(array[null, '', 'wrong-gate', t.gate('test-gate-key')]) as gate;
select t.refused(format('select public.phone_answer(%L, ''hidden'', gen_random_uuid(), ''stop'', ''off'')', gate), 'phone_answer with gate ' || coalesce(gate, 'null'), 'not allowed')
  from unnest(array[null, '', 'wrong-gate', t.gate('test-gate-key')]) as gate;
select t.refused(format('select public.phone_end(%L, gen_random_uuid(), 1, ''talked'')', gate), 'phone_end with gate ' || coalesce(gate, 'null'), 'not allowed')
  from unnest(array[null, '', 'wrong-gate', t.gate('test-gate-key')]) as gate;
reset role;
select t.check((select count(*) from private.phone_calls) = 0 and (select count(*) from public.usage_events) = 0, 'a wrong gate leaves no trace');

-- Everybody hears the sample story, also the owner of a number that a family saved.
set role authenticated;
select t.login('f1');
select t.keep('famP', public.create_family('Phone family', 'Dev', 'Asmi', 'Kamala', 'Dadi', 'mr-IN')::text);
select t.keep('dadi', (select id::text from public.members where family_id = t.get('famP')::uuid and role = 'grandparent'));
insert into public.elder_phones (member_id, family_id, number) values (t.get('dadi')::uuid, t.get('famP')::uuid, '+915550099999');
set role anon;
select set_config('request.jwt.claims', '', false);
select t.check(public.phone_start('test-gate-key', '+915550099999', t.key('dadi'), null, 'off') - 'call_id'
  = '{"mode": "demo", "child": "Meera", "teller": "Nani", "language": "hi-IN", "story": "The thirsty crow", "connect": "", "connect_to": ""}'::jsonb, 'a saved number hears the sample story, and nothing of its family');
select t.check(t.rings('one') = 'demo', 'a call comes in');
select t.check(t.cost() = 1381, 'three minutes are noted before the length is known');
reset role;
select t.check((select product = 'phone' and units = 3 and family_id is null and owner_id is null from public.usage_events order by id desc limit 1), 'the note names nobody');
select t.check((select way = 'in' and mode = 'demo' and state = 'open' and number_key = t.key('one') and member_id is null and story_id is null from private.phone_calls where id = t.get('call')::uuid), 'the call is noted without a person');
select t.check(not exists (select 1 from private.phone_calls c where c::text like '%5550099999%'), 'no number stands in the notes');

-- The end corrects the cost once, and never upward
set role anon;
select t.refused($$select public.phone_end('test-gate-key', gen_random_uuid(), 1, 'open')$$, 'a call ends as open', 'unknown_state');
select t.refused($$select public.phone_end('test-gate-key', gen_random_uuid(), 1, null)$$, 'a call ends as nothing', 'unknown_state');
select t.refused($$select public.phone_end('test-gate-key', gen_random_uuid(), -1, 'talked')$$, 'a call shorter than nothing', 'unknown_state');
select public.phone_end('test-gate-key', gen_random_uuid(), 1, 'talked');
select public.phone_end('test-gate-key', t.get('call')::uuid, 61, 'talked');
select t.check(t.cost() = 921 and t.call_state() = 'talked', '61 seconds are two started minutes');
select public.phone_end('test-gate-key', t.get('call')::uuid, 0, 'failed');
select t.check(t.cost() = 921 and t.call_state() = 'talked', 'a second end changes nothing');
do $$
declare
  one record;
begin
  for one in select * from (values ('a', 0, 'talked', 461), ('b', 60, 'talked', 461), ('c', 9000, 'talked', 1381), ('d', null, 'talked', 1381), ('e', 0, 'no_answer', 0), ('f', 90, 'failed', 0)) as v (who, seconds, state, cost) loop
    perform t.check(t.rings('end-' || one.who) = 'demo', 'call ' || one.who);
    perform public.phone_end('test-gate-key', t.get('call')::uuid, one.seconds, one.state);
    perform t.check(t.cost() = one.cost and t.call_state() = one.state, format('%s seconds, %s', one.seconds, one.state));
  end loop;
end $$;

-- Too many calls from one number: three in ten minutes, six in a day. Others go on.
reset role;
select t.clear_guard();
update private.limits set phone_paise_per_day = 1000000;
set role anon;
select t.check(t.rings('two') = 'demo' and t.rings('two') = 'demo' and t.rings('two') = 'demo', 'three calls in ten minutes');
select t.check(t.rings('two') = 'busy' and t.cost() = 461, 'the fourth is busy, and noted as one minute');
select t.check(t.rings('three') = 'demo', 'another number goes on');
reset role;
update private.phone_calls set started_at = now() - interval '11 minutes' where number_key = t.key('two');
delete from private.phone_calls where number_key = t.key('two') and mode = 'busy';
set role anon;
select t.check(t.rings('two') = 'demo' and t.rings('two') = 'demo' and t.rings('two') = 'demo', 'the ten minutes are over');
reset role;
update private.phone_calls set started_at = now() - interval '11 minutes' where number_key = t.key('two');
set role anon;
select t.check(t.rings('two') = 'busy', 'the seventh of a day is busy');
reset role;
update private.phone_calls set started_at = now() - interval '25 hours' where number_key = t.key('two');
set role anon;
select t.check(t.rings('two') = 'demo', 'the next day it goes on');

-- Hidden callers share ten times as much. What isn't a key counts as hidden.
do $$ begin
  for i in 1..30 loop perform t.check(t.rings('hidden') = 'demo', 'hidden caller ' || i); end loop;
end $$;
select t.check(t.rings('hidden') = 'busy', 'hidden callers share thirty calls in ten minutes');
select t.check(public.phone_start('test-gate-key', null, odd, null, 'off') ->> 'mode' = 'busy', 'an odd key counts as hidden')
  from unnest(array[null, '', '+915550011111', upper(t.key('x'))]) as odd;
reset role;
select t.check((select count(distinct number_key) = 1 from private.phone_calls where number_key !~ '^[0-9a-f]{64}$'), 'nothing but keys and "hidden" is kept');

-- The phone's own pot, the day of the app, and the budget
select t.clear_guard();
select t.check((select count(*) > 0 and count(usage_id) = 0 from private.phone_calls), 'a call outlives its cost note');
update private.limits set phone_paise_per_day = 1381 + 461;
set role anon;
select t.check(t.rings('pot-1') = 'demo', 'the first call fits the pot');
select t.check(t.rings('pot-2') = 'busy' and t.cost() = 461, 'the next is busy, for one minute');
select t.check(t.rings('pot-3') = 'busy' and t.cost() is null, 'an empty pot pays for nothing, and is still busy');
select public.phone_end('test-gate-key', t.get('call')::uuid, 5, 'talked');
select t.check(t.call_state() = 'talked', 'a call without a cost ends too');
reset role;
select t.check((select sum(cost_paise) from public.usage_events) = 1381 + 461, 'the pot is never passed');
select t.clear_guard();
update private.limits set phone_paise_per_day = default, app_paise_per_day = 1000, visitor_paise_per_day = 0, cards_kept_paise_per_day = 0;
set role anon;
select t.check(t.rings('app-1') = 'busy' and t.cost() = 461, 'the day of the app counts');
reset role;
select t.clear_guard();
update private.limits set app_paise_per_day = 1000000, budget_paise = 400, cards_kept_paise = 0;
set role anon;
select t.check(t.rings('budget-1') = 'busy' and t.cost() is null, 'the budget counts');
reset role;
select t.clear_guard();
update private.limits set app_paise_per_day = 1381, budget_paise = 1000000000;
set role anon;
select t.check(t.rings('app-2') = 'demo', 'a call uses the day of the app');
reset role;

-- Calls leave the visitors' pot and the part for story cards alone, whoever comes first
select t.clear_guard();
update private.limits set app_paise_per_day = default, visitor_paise_per_day = 2000, cards_kept_paise_per_day = default, cards_kept_paise = default,
  phone_paise_per_day = 1000000, budget_paise = 1000000000;
select t.check((select app_paise_per_day - visitor_paise_per_day - cards_kept_paise_per_day = 1500 and cards_kept_paise = 50000 from private.limits), 'on a new copy, calls may use fifteen rupees a day');
set role anon;
select t.check(t.rings('room-1') = 'demo', 'one call fits beside the cards');
select t.check(t.rings('room-2') = 'busy' and t.cost() is null, 'a second one would take from the cards');
do $$ begin
  for i in 1..10 loop perform t.check(public.reserve_visit('try', lpad(i::text, 32, '0'), 'test-gate-key') = 'ok', 'visitor ' || i || ' still tries a story'); end loop;
end $$;
set role authenticated;
select t.login('f1');
select t.story(id, 'famP', 'dadi') from unnest(array['bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002']) as id;
select public.reserve_usage(id::uuid, 'story') from unnest(array['bbbbbbbb-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002']) as id;
reset role;
select t.check((select sum(cost_paise) filter (where product = 'story') >= 1700 and sum(cost_paise) <= 6000 from public.usage_events), 'two stories of ten minutes fit after calls and visitors');
select t.clear_guard();
update private.limits set budget_paise = 51000;
set role anon;
select t.check(t.rings('room-3') = 'busy' and t.cost() = 461, 'the kept part of the budget stays');
select t.check(public.reserve_visit('recipe', repeat('c', 32), 'test-gate-key') = 'ok', 'and cards may use it');
reset role;
select t.clear_guard();
update private.limits set app_paise_per_day = 1000000, budget_paise = 1000000000, visitor_paise_per_day = 0;

-- Yes and no change nothing. Stop is kept for the phone of the call.
set role anon;
select t.check(t.rings('four', 'four') = 'demo' and t.rings('five', 'five') = 'demo' and t.rings('app-1', 'app-1') = 'demo', 'three phones ring');
select t.check(not public.phone_answer('test-gate-key', t.key('four'), t.get('four')::uuid, 'yes', 'off'), 'a yes changes nothing');
select t.check(public.phone_answer('test-gate-key', t.key('four'), t.get('four')::uuid, 'no', 'off'), 'a no is heard');
select t.check(not coalesce(public.phone_answer('test-gate-key', t.key('four'), t.get('four')::uuid, odd, 'off'), false), 'an odd answer changes nothing')
  from unnest(array[null, '', 'STOP', 'maybe']) as odd;
reset role;
select t.check((select count(*) from private.phone_never) = 0, 'nobody said stop yet');
set role anon;
select t.check(public.phone_answer('test-gate-key', t.key('five'), t.get('four')::uuid, 'stop', 'off'), 'stop is heard');
select t.check(public.phone_answer('test-gate-key', t.key('four'), t.get('four')::uuid, 'stop', 'off'), 'stop may be said twice');
select t.check(not public.phone_answer('test-gate-key', t.key('five'), gen_random_uuid(), 'stop', 'off'), 'no such call');
select public.phone_end('test-gate-key', t.get('five')::uuid, 5, 'talked');
select t.check(not public.phone_answer('test-gate-key', t.key('five'), t.get('five')::uuid, 'stop', 'off'), 'a closed call takes no answer');
reset role;
select t.check((select array_agg(number_key) = array[t.key('four')] from private.phone_never), 'stop counts for the phone of the call only');
delete from private.phone_calls where number_key = 'hidden';
set role anon;
select t.check(t.rings('hidden', 'hidden') = 'demo', 'a hidden caller rings');
select t.check(public.phone_answer('test-gate-key', 'hidden', t.get('hidden')::uuid, 'stop', 'off'), 'a hidden caller says stop');
reset role;
select t.check((select count(*) from private.phone_never) = 1, 'and silences nobody else');

-- Old notes go, 200 at most each time
insert into private.phone_calls (way, number_key, mode, started_at) select 'in', t.key('old'), 'demo', now() - interval '31 days' from generate_series(1, 250);
insert into private.phone_calls (way, number_key, mode, started_at) values ('in', t.key('month'), 'demo', now() - interval '29 days');
set role anon;
select t.check(t.rings('six') = 'demo', 'a call sweeps');
reset role;
select t.check((select count(*) from private.phone_calls where number_key = t.key('old')) = 50, 'two hundred old notes go');
set role anon;
select t.check(t.rings('six') = 'demo', 'a call sweeps again');
reset role;
select t.check((select count(*) from private.phone_calls where number_key = t.key('old')) = 0 and exists (select 1 from private.phone_calls where number_key = t.key('month')), 'thirty days are kept');

-- Asha may connect a grandparent with the family's phone, once everybody said yes
select t.clear_guard();
delete from private.phone_calls;
delete from private.phone_never;
update private.limits set phone_burst_calls = 100, phone_calls_per_number_per_day = 1000, phone_paise_per_day = 1000000;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f3'), ('00000000-0000-0000-0000-0000000000f4');
create table t.clock (hour integer);
insert into t.clock values (12);
grant select on t.clock to public;
-- The clock of the tests. The rule itself stays as it is.
select t.check(private.phone_hour() = extract(hour from now() at time zone 'Asia/Kolkata')::integer, 'the hour is the one in India');
create or replace function private.phone_hour() returns integer language sql stable set search_path = '' as $$ select hour from t.clock $$;

set role authenticated;
select t.login('f1');
insert into public.family_phones (family_id, number) values (t.get('famP')::uuid, '+915550088888');
select t.check((select number = '+915550088888' and agreed_at is null from public.family_phones), 'a parent saves the family''s phone, without a yes');
select t.check((select agreed_at is null and recorded_at is null from public.elder_phones where member_id = t.get('dadi')::uuid), 'a saved number has said nothing');
select t.refused(statement, 'a parent writes by hand: ' || statement, 'permission denied') from unnest(array[
  'update public.elder_phones set agreed_at = now()', 'update public.elder_phones set recorded_at = now()', 'update public.elder_phones set agreed_key = ''x''',
  'update public.family_phones set agreed_at = now()', 'update public.family_phones set agreed_key = ''x''',
  'insert into public.family_phones (family_id, number, agreed_at) values (gen_random_uuid(), ''+915550011111'', now())',
  'insert into public.elder_phones (member_id, family_id, number, agreed_at) values (gen_random_uuid(), gen_random_uuid(), ''+915550011111'', now())',
  'select agreed_key from public.elder_phones', 'select agreed_key from public.family_phones',
  'insert into public.consents (family_id, member_id, kind) values (gen_random_uuid(), gen_random_uuid(), ''connected_calls'')',
  'update public.consents set withdrawn_at = null', 'select private.connect_to(gen_random_uuid(), true, null)']) as statement;
select t.refused(format('update public.family_phones set number = %L', number), 'crooked family number ' || number, 'violates check constraint') from unnest(array['5550088888', '+15550088888', '+91555008888', '+910550088888']) as number;
-- Nobody else sees or changes the family's phone, or gives the parent's yes
select t.keep('linkDadi', public.create_invite(t.get('dadi')::uuid));
select t.keep('asmi', (select id::text from public.members where family_id = t.get('famP')::uuid and role = 'child'));
select t.keep('linkAsmi', public.create_invite(t.get('asmi')::uuid));
select t.login('f3', true);
select public.accept_invite(t.get('linkDadi'));
select t.login('f4', true);
select public.accept_invite(t.get('linkAsmi'));
do $$
declare
  who text;
begin
  foreach who in array array['f2', 'f3', 'f4', 'b1'] loop
    perform t.login(who, who in ('f3', 'f4'));
    perform t.check((select count(*) from public.family_phones where family_id = t.get('famP')::uuid) = 0, who || ' does not see the family''s phone');
    perform t.refused(format('insert into public.family_phones (family_id, number) values (%L, ''+915550011111'')', t.get('famP')), who || ' adds a family phone', 'row-level security');
    perform t.refused('update public.family_phones set number = ''+915550011111''', who || ' changes the family''s phone');
    perform t.refused(format('delete from public.family_phones where family_id = %L', t.get('famP')), who || ' removes the family''s phone');
    perform t.refused(format('select public.set_connect_consent(%L, true)', t.get('famP')), who || ' says the parent''s yes', 'not allowed');
  end loop;
end $$;
set role anon;
select set_config('request.jwt.claims', '', false);
select t.refused('select number from public.family_phones', 'visitor reads family phones', 'permission denied');
select t.refused(format('select public.set_connect_consent(%L, true)', t.get('famP')), 'visitor says the parent''s yes', 'permission denied');
reset role;
select t.check((select count(*) from public.consents where kind = 'connected_calls') = 0, 'off at the start');

-- Every yes at once, as the owner of the database, because no function writes a first yes of a phone.
create function t.all_yes() returns void language plpgsql as $$
begin
  update public.elder_phones set number = '+915550099999' where member_id = t.get('dadi')::uuid;
  update public.elder_phones set agreed_at = now(), agreed_key = t.key('dadi'), recorded_at = now() where member_id = t.get('dadi')::uuid;
  delete from public.family_phones where family_id = t.get('famP')::uuid;
  insert into public.family_phones (family_id, number) values (t.get('famP')::uuid, '+915550088888');
  update public.family_phones set agreed_at = now(), agreed_key = t.key('home') where family_id = t.get('famP')::uuid;
  update public.members set calls_off = false where id = t.get('dadi')::uuid;
  delete from public.consents where kind = 'connected_calls';
  insert into public.consents (family_id, member_id, kind) select family_id, id, 'connected_calls' from public.members where family_id = t.get('famP')::uuid and role = 'parent';
  delete from private.phone_never;
  delete from private.phone_calls;
  update t.clock set hour = 12;
  update private.limits set phone_paise_per_day = 1000000, connected_calls_per_family_per_day = 2;
end $$;
create function t.dadi_rings(connect text default 'in', number text default '+915550099999', who text default 'dadi') returns jsonb language plpgsql security definer as $$
declare words jsonb := public.phone_start('test-gate-key', number, t.key(who), null, connect);
begin
  perform t.keep('call', words ->> 'call_id');
  return words;
end $$;
create function t.says(answer text, connect text default 'in', who text default 'dadi') returns boolean language sql security definer as $$
  select public.phone_answer('test-gate-key', t.key(who), t.get('call')::uuid, answer, connect) $$;

select t.all_yes();
select t.check(t.dadi_rings() - 'call_id' = '{"mode": "hello", "child": "Asmi", "teller": "Dadi", "language": "mr-IN", "story": "", "connect": "ready", "connect_to": "+915550088888"}'::jsonb, 'with every yes she may be connected');
select t.check(t.says('connect'), 'and the server says yes once more');
select t.check((select connected_at is not null and connect_key = t.key('home') and c.family_id = t.get('famP')::uuid and u.cost_paise = 2124 and u.units = 15 and u.product = 'phone' and u.family_id is null
  from private.phone_calls c join public.usage_events u on u.id = c.connect_usage_id where c.id = t.get('call')::uuid), 'fifteen minutes are noted before she is connected');
select t.check(t.says('connect'), 'asked twice, the answer is the same');
select t.check((select count(*) = 1 from public.usage_events where units = 15), 'and it is one cost');
select t.check((select count(*) = 0 from private.phone_calls c where c::text ~ '55500[89]'), 'no number stands in the notes of a connected call');
select public.phone_end('test-gate-key', t.get('call')::uuid, 20, 'talked');
select t.check(t.cost() = 461 and (select sum(cost_paise) = 461 + 2124 from public.usage_events where id >= (select usage_id from private.phone_calls where id = t.get('call')::uuid)), 'the end corrects only Asha''s own minutes');
select t.check(not t.says('connect'), 'a closed call connects nobody');

-- One yes less, and nobody is connected: not at the start, and not when it goes away during the call.
create function t.without(statement text, label text, wanted text default '') returns void language plpgsql as $$
begin
  perform t.all_yes();
  execute statement;
  perform t.check((select words ->> 'connect' = wanted and words ->> 'connect_to' = '' from t.dadi_rings() as words), 'at the start: ' || label);
  perform t.check(not t.says('connect'), 'without connect_to: ' || label);
  perform t.all_yes();
  perform t.check(t.dadi_rings() ->> 'connect' = 'ready', 'before: ' || label);
  execute statement;
  perform t.check(not t.says('connect'), 'a second before: ' || label);
  perform t.check((select connected_at is null and connect_usage_id is null from private.phone_calls where id = t.get('call')::uuid), 'nothing noted: ' || label);
end $$;
select t.without('delete from public.consents where kind = ''connected_calls''', 'the parent never said yes');
select t.without('update public.consents set withdrawn_at = now() where kind = ''connected_calls''', 'the parent took it back');
select t.without('update public.family_phones set agreed_at = null, agreed_key = null', 'the family''s phone said nothing');
select t.without('delete from public.family_phones', 'there is no family phone');
select t.without('update public.family_phones set number = ''+915550077777''', 'the family''s phone has a new number');
select t.without('update public.elder_phones set recorded_at = null', 'no yes to recorded calls', 'ask');
select t.without('update public.elder_phones set agreed_at = null, agreed_key = null', 'the grandparent said nothing');
select t.without('update public.elder_phones set number = ''+915550066666''', 'the grandparent has a new number');
select t.without('update public.members set calls_off = true where role = ''grandparent''', 'calls are off');
select t.without('update t.clock set hour = 8', 'before nine');
select t.without('update t.clock set hour = 20', 'eight in the evening');
select t.without('insert into private.phone_never values (t.key(''dadi''))', 'the grandparent said stop');
select t.without('insert into private.phone_never values (t.key(''home''))', 'the family''s phone said stop');
select t.without('update private.limits set connected_calls_per_family_per_day = 0', 'the family has used its calls');
do $$
declare
  one integer;
begin
  foreach one in array array[9, 19] loop
    perform t.all_yes();
    update t.clock set hour = one;
    perform t.check(t.dadi_rings() ->> 'connect' = 'ready' and t.says('connect'), 'open at ' || one);
  end loop;
end $$;

-- The settings of the server, and the phone that asks
select t.all_yes();
select t.check(t.dadi_rings(setting) ->> 'connect_to' = '' and not t.says('connect', 'in'), 'no number with the setting ' || coalesce(setting, 'null')) from unnest(array['off', '', 'on', null]) as setting;
select t.check(t.dadi_rings('both') ->> 'connect' = 'ready', 'both counts for calls that come in');
select t.check(not coalesce(t.says('connect', setting), false), 'no connecting with the setting ' || coalesce(setting, 'null')) from unnest(array['off', '', null]) as setting;
select t.check(not t.says('connect', 'in', 'home') and not t.says('recorded', 'in', 'home'), 'an answer from another phone');
update private.phone_calls set way = 'out' where id = t.get('call')::uuid;
select t.check(not t.says('connect', 'in'), 'a call that we made has its own switch');
select t.check(t.says('connect', 'both'), 'and connects only with it');
select t.check((select words ->> 'mode' = 'demo' and words ->> 'connect_to' = '' and words ->> 'child' = 'Meera' from t.dadi_rings('both', '+915550099999', 'other') as words), 'the right number with another key is a visitor');
select t.check((select words ->> 'mode' = 'demo' and words ->> 'connect_to' = '' from t.dadi_rings('both', '+915550012121') as words), 'the right key with another number is a visitor');
select t.check(not t.says('connect', 'both') and not t.says('recorded', 'both'), 'a visitor is never connected');
select t.check(public.phone_start('test-gate-key', '+915550099999', 'hidden', null, 'both') ->> 'mode' = 'demo', 'a hidden caller is a visitor');

-- Two connected calls a day for a family, and an empty pot
select t.all_yes();
do $$ begin
  for i in 1..2 loop perform t.check(t.dadi_rings() ->> 'connect' = 'ready' and t.says('connect'), 'connected call ' || i); end loop;
end $$;
select t.check(t.dadi_rings() ->> 'connect' = '', 'the third of a day is not offered');
update private.phone_calls set connected_at = now() - interval '25 hours' where connected_at is not null;
select t.check(t.dadi_rings() ->> 'connect' = 'ready', 'the next day it is');
select t.clear_guard();
select t.keep('call', t.dadi_rings() ->> 'call_id');
update private.limits set phone_paise_per_day = 1381 + 2123;
select t.check(not t.says('connect'), 'an empty pot connects nobody');
select t.check((select sum(cost_paise) = 1381 from public.usage_events), 'and notes nothing');
update private.limits set phone_paise_per_day = 1381 + 2124;
select t.check(t.says('connect'), 'a full one does');

-- Two calls at once can't pass the limit: each was offered, and only two are connected
select t.all_yes();
select t.keep('one', t.dadi_rings() ->> 'call_id');
select t.keep('two', t.dadi_rings() ->> 'call_id');
select t.keep('three', t.dadi_rings() ->> 'call_id');
select t.check((select array_agg(public.phone_answer('test-gate-key', t.key('dadi'), t.get(k)::uuid, 'connect', 'in') order by at) = array[true, true, false] from unnest(array['one', 'two', 'three']) with ordinality as x (k, at)), 'the third of three calls at once');

-- The yes to recorded calls comes from the grandparent's own phone, and only after its first yes
select t.all_yes();
update public.elder_phones set recorded_at = null;
select t.check(t.dadi_rings() ->> 'connect' = 'ask', 'she is asked for it');
select t.check(t.says('no'), 'a no is heard');
select t.check((select recorded_at is null from public.elder_phones where member_id = t.get('dadi')::uuid), 'and changes nothing');
select t.check(not t.says('yes'), 'a plain yes does not count for it');
select t.check((select recorded_at is null from public.elder_phones where member_id = t.get('dadi')::uuid), 'and is kept nowhere');
select t.check(t.says('recorded'), 'her yes to recorded calls');
select t.check((select recorded_at is not null from public.elder_phones where member_id = t.get('dadi')::uuid), 'is kept with its time');
select t.check(not t.says('connect'), 'it counts from the next call on, because no number was given for this one');
select t.check(t.dadi_rings() ->> 'connect' = 'ready', 'the next call');
update public.elder_phones set agreed_at = null, agreed_key = null, recorded_at = null where member_id = t.get('dadi')::uuid;
select t.check(not t.says('recorded'), 'no yes to recorded calls without the first one');
select t.check((select recorded_at is null from public.elder_phones where member_id = t.get('dadi')::uuid), 'and none is kept');

-- Stop from either phone ends all of it, also in other families. A changed number starts anew, the same number stays.
select t.all_yes();
select t.check(t.dadi_rings() ->> 'connect' = 'ready' and t.says('stop'), 'she says stop');
select t.check((select agreed_at is null and recorded_at is null and agreed_key is null from public.elder_phones where member_id = t.get('dadi')::uuid) , 'and nothing of her yes is left');
select t.check(not t.says('connect'), 'nobody is connected in that call either');
select t.check(t.dadi_rings() ->> 'mode' = 'demo', 'then she is like everybody else');
select t.all_yes();
select t.check((select words ->> 'mode' = 'demo' from t.dadi_rings('in', '+915550088888', 'home') as words) and t.says('stop', 'in', 'home'), 'the family''s phone says stop');
select t.check((select agreed_at is null and agreed_key is null from public.family_phones where family_id = t.get('famP')::uuid) and (select agreed_at is not null from public.elder_phones where member_id = t.get('dadi')::uuid), 'its own yes is gone');
select t.check(t.dadi_rings() ->> 'connect' = '', 'and nobody is connected');
select t.all_yes();
set role authenticated;
select t.login('f1');
insert into public.family_phones (family_id, number) values (t.get('famP')::uuid, '+915550088888') on conflict (family_id) do update set number = excluded.number;
insert into public.elder_phones (member_id, family_id, number) values (t.get('dadi')::uuid, t.get('famP')::uuid, '+915550099999') on conflict (member_id) do update set number = excluded.number;
select t.check((select agreed_at is not null from public.family_phones) and (select agreed_at is not null and recorded_at is not null from public.elder_phones), 'saving the same number again keeps the yes');
update public.family_phones set number = '+915550088887';
update public.elder_phones set number = '+915550099998';
update public.family_phones set number = '+915550088888';
update public.elder_phones set number = '+915550099999';
select t.check((select agreed_at is null from public.family_phones) and (select agreed_at is null and recorded_at is null from public.elder_phones), 'a changed number needs its yes again, also when it comes back');

-- The number of another family's phone, and one phone for both
reset role;
select t.all_yes();
set role authenticated;
select t.login('b1');
insert into public.family_phones (family_id, number) values (t.get('famG')::uuid, '+915550044444');
reset role;
update public.family_phones set agreed_at = now(), agreed_key = t.key('other home') where family_id = t.get('famG')::uuid;
select t.check(t.dadi_rings() ->> 'connect_to' = '+915550088888', 'only her own family''s phone');
delete from public.family_phones where family_id = t.get('famP')::uuid;
select t.check(t.dadi_rings() ->> 'connect_to' = '', 'never another family''s');
select t.all_yes();
update public.family_phones set number = '+915550099999' where family_id = t.get('famP')::uuid;
update public.family_phones set agreed_at = now(), agreed_key = t.key('dadi') where family_id = t.get('famP')::uuid;
select t.check(t.dadi_rings() ->> 'connect_to' = '', 'a phone is not connected with itself');

-- A question that waits, and when it counts as heard
select t.all_yes();
select t.login('f1');
update public.stories set status = 'ready', stop_at_seconds = 5, title = 'The monkey and the crocodile', kid_audio_path = family_id || '/stories/' || id || '/bedtime-aaaaaaaa-0001.wav', approved_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
insert into public.questions (family_id, story_id, asker_id) values (t.get('famP')::uuid, 'bbbbbbbb-0000-0000-0000-000000000001', t.get('asmi')::uuid);
update public.questions set asked_at = now() - interval '1 minute' where family_id = t.get('famP')::uuid;
create function t.waits() returns boolean language sql security definer as $$ select heard_at is null from public.questions where family_id = t.get('famP')::uuid $$;
select t.check(t.dadi_rings('off') - 'call_id' = '{"mode": "question", "child": "Asmi", "teller": "Dadi", "language": "mr-IN", "story": "The monkey and the crocodile", "connect": "", "connect_to": ""}'::jsonb, 'a question waits, also where nobody is connected');
select public.phone_end('test-gate-key', t.get('call')::uuid, 14, 'talked');
select t.check(t.waits(), 'fourteen seconds are too short');
select t.dadi_rings();
select public.phone_end('test-gate-key', t.get('call')::uuid, null, 'talked');
select t.check(t.waits(), 'an unknown length is not enough');
select t.dadi_rings();
select public.phone_end('test-gate-key', t.get('call')::uuid, 60, 'failed');
select t.check(t.waits(), 'a failed call is not enough');
select t.dadi_rings();
select public.phone_end('test-gate-key', t.get('call')::uuid, 15, 'talked');
select t.check(not t.waits(), 'fifteen seconds count as heard');
select t.check(t.dadi_rings() ->> 'mode' = 'hello', 'then nothing waits');

-- The parent's yes: given, taken back, given again, always with its time
delete from public.consents where kind = 'connected_calls';
set role authenticated;
select t.login('f1');
select public.set_connect_consent(t.get('famP')::uuid, true);
select t.check((select withdrawn_at is null and given_at is not null and given_by = auth.uid() from public.consents where kind = 'connected_calls'), 'a parent says yes');
select public.set_connect_consent(t.get('famP')::uuid, false);
select t.check((select withdrawn_at is not null from public.consents where kind = 'connected_calls'), 'and takes it back');
select public.set_connect_consent(t.get('famP')::uuid, true);
select t.check((select count(*) = 1 and bool_and(withdrawn_at is null) from public.consents where kind = 'connected_calls'), 'and says it again');
select t.refused(format('select public.set_connect_consent(%L, null)', t.get('famP')), 'neither yes nor no', 'not allowed');
select t.refused(format('select public.set_connect_consent(%L, true)', t.get('famG')), 'for another family', 'not allowed');
reset role;
update private.limits set phone_burst_calls = default, phone_calls_per_number_per_day = default, connected_calls_per_family_per_day = default;

-- A person of a family has no way in: not to the notes, and not to the functions, also with the gate
set role authenticated;
select t.login('f1');
select t.refused($$select public.phone_start('test-gate-key', null, 'hidden', null, 'off')$$, 'a parent starts a call', 'permission denied');
select t.refused($$select public.phone_answer('test-gate-key', 'hidden', gen_random_uuid(), 'stop', 'off')$$, 'a parent answers a call', 'permission denied');
select t.refused($$select public.phone_end('test-gate-key', gen_random_uuid(), 1, 'talked')$$, 'a parent ends a call', 'permission denied');
do $$
declare
  who text;
  what text;
begin
  foreach who in array array['anon', 'authenticated'] loop
    execute format('set local role %I', who);
    foreach what in array array['select * from private.phone_calls', 'select * from private.phone_never', 'delete from private.phone_calls', 'delete from private.phone_never',
      'insert into private.phone_never (number_key) values (''x'')', 'update private.phone_calls set state = ''failed''', 'select private.phone_reserve(1, 1)', 'select private.phone_cost_paise(1)', 'select private.connect_cost_paise(1)', 'select private.phone_hour()', 'select private.connect_to(gen_random_uuid(), true, null)'] loop
      perform t.refused(what, who || ': ' || what, 'permission denied');
    end loop;
  end loop;
end $$;
select t.login('f2');
select t.refused('select * from private.phone_calls', 'a stranger reads calls', 'permission denied');
select t.check((select count(*) from public.usage_events where product = 'phone') = 0, 'nobody sees the cost of calls');
reset role;
select t.check((select bool_and(relrowsecurity) from pg_class where oid in ('private.phone_calls'::regclass, 'private.phone_never'::regclass)), 'row level security is on');
select t.clear_guard();
delete from private.phone_calls;
delete from private.phone_never;
update private.limits set gate_hash = null, app_paise_per_day = default, phone_paise_per_day = default, visitor_paise_per_day = default, cards_kept_paise_per_day = default, cards_kept_paise = default;

reset role;
update private.limits set family_storage_bytes = 100000000, app_storage_bytes = 800000000;
drop schema t cascade;
