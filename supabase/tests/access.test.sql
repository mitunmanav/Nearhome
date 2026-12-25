-- Two families. Nobody may see or touch the other one.
\set ON_ERROR_STOP 1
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
insert into public.cards (story_id, family_id, position, part, text_original, unclear) values (t.get('rec')::uuid, t.get('famA')::uuid, 3, 'step', 'guess', '{guess}');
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
reset role;
delete from public.members where id = t.get('nana')::uuid;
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
select t.line_shut(t.get('line'), 'signed out');
select t.refused(format('select private.may_use_call(%L)', t.get('line')), 'signed out asks about a line', 'permission denied');
select t.check(public.peek_invite('x') is null, 'signed out may peek with a token only');

-- Visitors: 10 tries of 200 paise fill their pot of 2000, and nobody can look into it
do $$ begin
  for i in 1..10 loop perform public.reserve_visitor_try(); end loop;
end $$;
select t.refused('select public.reserve_visitor_try()', 'visitor after the pot is full', 'limit_visitors');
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
select t.refused('select public.reserve_visitor_try()', 'visitor over the daily rupee cap', 'limit_app');
reset role; update private.limits set app_paise_per_day = 6000, visitor_paise_per_day = 2000;
set role authenticated;
select t.login('a1');
select t.refused('select public.reserve_visitor_try()', 'signing in opens no second pot', 'limit_visitors');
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
do $$ begin
  for i in 1..5 loop perform public.reserve_usage(('dddddddd-dddd-dddd-dddd-' || lpad((array[1, 21, 22, 23, 24])[i]::text, 12, '0'))::uuid, 'drawing'); end loop;
  for i in 21..23 loop perform public.reserve_usage(t.checked(i), 'recipe'); end loop;
  for i in 1..5 loop perform public.reserve_usage(t.checked(21), 'recipe'); end loop;
end $$;
select t.refused($$select public.reserve_usage('dddddddd-dddd-dddd-dddd-000000000025', 'drawing')$$, 'sixth drawing in a day', 'limit_family');
select t.refused($$select public.reserve_usage(t.checked(24), 'recipe')$$, 'fourth recipe in a day', 'limit_family');
select t.refused($$select public.reserve_usage(t.checked(21), 'recipe')$$, 'seventh try of a recipe', 'limit_story');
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
do $$ begin
  for i in 1..5 loop perform public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story'); end loop;
end $$;
select t.login('a1');
select public.reserve_usage('11111111-1111-1111-1111-111111111111', 'story');
select t.check((select count(*) = 1 and sum(tries) = 6 from public.usage_events), 'one story is paid once, and its tries are counted');
select t.check((select cost_paise = 874 and units = 600 from public.usage_events), 'a story of unknown length counts as 10 minutes');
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

-- The whole app's limit. 874 + 585 + 874 paise, and 2000 of visitors, are noted by now.
reset role; update private.limits set app_paise_per_day = 5000; set role authenticated;
select t.login('b1');
select t.story('55555555-5555-5555-5555-555555555555', 'famB', 'mina');
select t.refused($$select public.reserve_usage('55555555-5555-5555-5555-555555555555', 'story')$$, 'over the daily rupee cap', 'limit_app');
reset role; update private.limits set app_paise_per_day = 6000; set role authenticated;
select public.reserve_usage('55555555-5555-5555-5555-555555555555', 'story');
select t.check((select count(*) from public.usage_events) = 1, 'another owner has their own daily stories');
-- 5207 paise now. Without the visitors' 2000 there would be room for one more.
select t.story('88888888-8888-8888-8888-888888888888', 'famB', 'mina');
select t.refused($$select public.reserve_usage('88888888-8888-8888-8888-888888888888', 'story')$$, 'visitors count toward the daily rupee cap', 'limit_app');
delete from public.families where id = t.get('famB')::uuid;

-- A new link moves a person to a new phone; the old phone loses access.
select t.login('a1');
select t.keep('linkNani2', public.create_invite(t.get('nani')::uuid));
select t.login('c1', true);
select t.refused(format('select public.accept_invite(%L)', t.get('linkNani')), 'old link after new one', 'link_not_valid');
select t.check(public.accept_invite(t.get('linkNani2')) = 'grandparent', 'new phone joins');
select t.login('a2', true);
select t.check((select count(*) from public.families) = 0, 'old phone loses access');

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
delete from public.families where id = t.get('famA')::uuid;
reset role;
select t.check((select count(*) from public.stories) + (select count(*) from public.cards) + (select count(*) from public.words)
  + (select count(*) from public.story_transcripts) + (select count(*) from public.questions) + (select count(*) from public.drawings) + (select count(*) from public.story_checks) + (select count(*) from public.drawing_words) + (select count(*) from public.invites) + (select count(*) from public.consents) = 0, 'family delete is complete');

-- ...except the notes of what was spent, so a new family doesn't get a fresh limit
select t.check((select count(*) = 3 and count(family_id) = 0 from public.usage_events where owner_id = '00000000-0000-0000-0000-0000000000a1'), 'usage outlives the family');
set role authenticated;
select t.login('a1');
select t.check((select count(*) from public.usage_events) = 0, 'notes of a deleted family are not shown');
select t.keep('famC', public.create_family('Rao again', 'Anu', 'Meera', 'Lakshmi', 'Nani', 'hi-IN')::text);
select t.keep('nani2', (select id::text from public.members where role = 'grandparent'));
select t.story('66666666-6666-6666-6666-666666666666', 'famC', 'nani2');
select t.refused($$select public.reserve_usage('66666666-6666-6666-6666-666666666666', 'story')$$, 'fourth story after deleting the family', 'limit_family');
reset role;
drop schema t cascade;
