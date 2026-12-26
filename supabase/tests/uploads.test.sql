-- Upload quotas, storage byte guards, supported speech formats, and safe retries at the cap.
\set ON_ERROR_STOP 1

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000d1'), -- parent A
  ('00000000-0000-0000-0000-0000000000d2'), -- grandparent A
  ('00000000-0000-0000-0000-0000000000d3'), -- parent B
  ('00000000-0000-0000-0000-0000000000d4'), -- grandparent B
  ('00000000-0000-0000-0000-0000000000d5'); -- child A

create schema u;
grant usage on schema u to authenticated;
create table u.kept (key text primary key, value text);
grant all on u.kept to authenticated;

create function u.login(who text, guest boolean default false) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', '00000000-0000-0000-0000-0000000000' || who, 'is_anonymous', guest)::text, false);
end $$;
create function u.check(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', label; end if; end $$;
create function u.keep(k text, v text) returns void language sql as $$
  insert into u.kept values (k, v) on conflict (key) do update set value = excluded.value $$;
create function u.get(k text) returns text language sql as $$ select value from u.kept where key = k $$;
create function u.refused(statement text, label text, wanted text default null) returns void language plpgsql as $$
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
create function u.refused_code(statement text, label text, state text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> state then raise exception 'FAILED: % (got % "%")', label, sqlstate, sqlerrm; end if;
    return;
  end;
  raise exception 'FAILED: % was allowed', label;
end $$;
create function u.refused_quota(statement text, label text, wanted_detail text) returns void language plpgsql as $$
declare msg text; det text;
begin
  begin
    execute statement;
  exception when others then
    get stacked diagnostics msg = message_text, det = pg_exception_detail;
    if msg <> 'storage_quota' or det is distinct from wanted_detail then
      raise exception 'FAILED: % (got % "%", detail "%")', label, sqlstate, msg, det;
    end if;
    return;
  end;
  raise exception 'FAILED: % was allowed', label;
end $$;
create function u.story(n int, p_fam text, p_teller text, p_kind text default 'story') returns void language plpgsql as $$
declare ident uuid := ('11111111-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
begin
  if p_kind = 'recipe' then
    insert into public.stories (id, family_id, teller_id, kind, language, photo_path, photo_width, photo_height)
    values (ident, u.get(p_fam)::uuid, u.get(p_teller)::uuid, 'recipe', 'hi-IN',
            u.get(p_fam) || '/stories/' || ident || '/recipe.jpg', 1200, 1600);
  else
    insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type)
    values (ident, u.get(p_fam)::uuid, u.get(p_teller)::uuid, 'hi-IN',
            u.get(p_fam) || '/stories/' || ident || '/recording.webm', 'audio/webm');
  end if;
end $$;
create function u.audio(n int, p_fam text, p_teller text, p_type text, p_ext text) returns void language plpgsql as $$
declare ident uuid := ('33333333-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
begin
  insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type)
  values (ident, u.get(p_fam)::uuid, u.get(p_teller)::uuid, 'hi-IN',
          u.get(p_fam) || '/stories/' || ident || '/recording.' || p_ext, p_type);
end $$;
create function u.send(file_path text, meta jsonb default null) returns void language sql as $$
  insert into storage.objects (bucket_id, name, metadata) values ('family', file_path, meta) $$;
create function u.rec(n int, fam text) returns text language sql as $$
  select u.get(fam) || '/stories/' || ('33333333-0000-0000-0000-' || lpad(n::text, 12, '0')) || '/recording.webm' $$;
create function u.recipe_path(n int, fam text) returns text language sql as $$
  select u.get(fam) || '/stories/' || ('11111111-0000-0000-0000-' || lpad(n::text, 12, '0')) || '/recipe.jpg' $$;
create function u.cut(n int, fam text) returns text language sql as $$
  select u.get(fam) || '/stories/' || ('11111111-0000-0000-0000-' || lpad(n::text, 12, '0')) || '/bedtime-aaaaaaaa.wav' $$;
grant execute on all functions in schema u to authenticated;

-- Setup
set role authenticated;
select u.login('d1');
select u.keep('famA', public.create_family('Upload A', 'Anu', 'Meera', 'Lakshmi', 'Nani', 'hi-IN')::text);
select u.keep('parentA', (select id::text from public.members where role = 'parent'));
select u.keep('grandA', (select id::text from public.members where role = 'grandparent'));
select u.keep('childA', (select id::text from public.members where role = 'child'));
select u.login('d3');
select u.keep('famB', public.create_family('Upload B', 'Rik', 'Tuli', 'Mina', 'Thakuma', 'bn-IN')::text);
select u.keep('parentB', (select id::text from public.members where role = 'parent'));
select u.keep('grandB', (select id::text from public.members where role = 'grandparent'));

reset role;
update public.members set user_id = '00000000-0000-0000-0000-0000000000d2' where id = u.get('grandA')::uuid;
update public.members set user_id = '00000000-0000-0000-0000-0000000000d5' where id = u.get('childA')::uuid;
update public.members set user_id = '00000000-0000-0000-0000-0000000000d4' where id = u.get('grandB')::uuid;

-- Defaults are the conservative free-plan caps.
select u.check((select family_storage_bytes = 100000000 and app_storage_bytes = 800000000 from private.limits), 'default storage caps');
select u.check(
  private.upload_reservation('story', false, false) = 8388608 + 19200044
  and private.upload_reservation('story', true, false) = 19200044
  and private.upload_reservation('recipe', false, false) = 2097152
  and private.upload_reservation('recipe', false, true) = 0,
  'reservation edge cases');
select u.check(not exists (
  select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'storage' and c.relname = 'objects'
), 'nothing installed a trigger on storage.objects');
set role authenticated;

-- Pending and abandoned story rows reserve 8 MiB audio + 19.2 MB bedtime WAV headroom.
select u.login('d2', true);
select u.story(1, 'famA', 'grandA');
select u.story(2, 'famA', 'grandA');
select u.story(3, 'famA', 'grandA');
select u.check((select count(*) = 3 from public.stories where family_id = u.get('famA')::uuid), 'three pending stories fit');
select u.refused_quota($$select u.story(4, 'famA', 'grandA')$$, 'fourth pending story', 'family');
select u.refused_code($$select u.story(1, 'famA', 'grandA')$$, 'retry same story id at the cap', '23505');
delete from public.stories where id = '11111111-0000-0000-0000-000000000002';
select u.story(4, 'famA', 'grandA');
select u.check((select count(*) = 3 from public.stories where family_id = u.get('famA')::uuid), 'deleting a pending story frees capacity');

-- Recipes reserve 2 MiB each. 47 fit (98,566,144), the 48th does not.
reset role;
delete from public.stories where family_id = u.get('famA')::uuid;
set role authenticated;
select u.login('d4', true);
do $$ begin for i in 1..47 loop perform u.story(i, 'famB', 'grandB', 'recipe'); end loop; end $$;
select u.check((select count(*) = 47 from public.stories where family_id = u.get('famB')::uuid), '47 pending recipes fit');
select u.refused_quota($$select u.story(48, 'famB', 'grandB', 'recipe')$$, '48th pending recipe', 'family');
select u.refused_code($$select u.story(47, 'famB', 'grandB', 'recipe')$$, 'retry same recipe id at the cap', '23505');
delete from public.stories where id = ('11111111-0000-0000-0000-' || lpad('47', 12, '0'))::uuid;
select u.story(48, 'famB', 'grandB', 'recipe');
select u.check((select count(*) = 47 from public.stories where family_id = u.get('famB')::uuid), 'deleting a pending recipe frees capacity');

-- Existing objects count, and deletion by a parent frees room.
reset role;
delete from public.stories;
delete from storage.objects;
insert into storage.objects (bucket_id, name, metadata)
  values ('family', u.get('famA') || '/files/misc.bin', '{"size":50000000}'::jsonb);
set role authenticated;
select u.login('d2', true);
select u.story(10, 'famA', 'grandA');
select u.refused_quota($$select u.story(11, 'famA', 'grandA')$$, 'existing object fills family room', 'family');
select u.login('d1');
delete from storage.objects where name = u.get('famA') || '/files/misc.bin';
select u.login('d2', true);
select u.story(11, 'famA', 'grandA');
select u.check((select count(*) = 2 from public.stories where family_id = u.get('famA')::uuid), 'removing a file frees room');

-- Once a story's audio file exists, its actual bytes count instead of the 8 MiB reservation,
-- but one 19,200,044 byte bedtime WAV headroom stays reserved.
reset role;
delete from public.stories;
delete from storage.objects;
insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type)
  values ('11111111-0000-0000-0000-000000000020', u.get('famA')::uuid, u.get('grandA')::uuid, 'hi-IN',
          u.get('famA') || '/stories/11111111-0000-0000-0000-000000000020/recording.webm', 'audio/webm');
insert into storage.objects (bucket_id, name, metadata)
  values ('family', u.get('famA') || '/stories/11111111-0000-0000-0000-000000000020/recording.webm', '{"size":1000000}'::jsonb);
set role authenticated;
select u.login('d2', true);
select u.story(21, 'famA', 'grandA');
select u.story(22, 'famA', 'grandA');
select u.refused_quota($$select u.story(23, 'famA', 'grandA')$$, 'uploaded audio leaves wav headroom only', 'family');

-- Old rows are never blocked by the quota: they can be read, changed and removed even when full.
reset role;
update private.limits set family_storage_bytes = 1000;
set role authenticated;
select u.login('d2', true);
select u.check((select count(*) = 3 from public.stories where family_id = u.get('famA')::uuid), 'old stories still readable over quota');
update public.stories set status = 'failed' where id = '11111111-0000-0000-0000-000000000020';
select u.check((select status = 'failed' from public.stories where id = '11111111-0000-0000-0000-000000000020'), 'old story still changeable over quota');
select u.refused_quota($$select u.story(30, 'famA', 'grandA')$$, 'new story while over quota', 'family');
delete from public.stories where id = '11111111-0000-0000-0000-000000000020';
reset role;
update private.limits set family_storage_bytes = 100000000;

-- Overall 800,000,000 byte cap: exact fit allowed, one more byte refused.
delete from public.stories;
delete from storage.objects;
insert into storage.objects (bucket_id, name, metadata)
  values ('family', u.get('famB') || '/other.bin', jsonb_build_object('size', 800000000 - 2097152));
set role authenticated;
select u.login('d1');
select u.story(40, 'famA', 'grandA', 'recipe');
select u.check((select count(*) = 1 from public.stories where family_id = u.get('famA')::uuid), 'recipe at the overall cap exact boundary');
select u.refused_quota($$select u.story(41, 'famA', 'grandA', 'recipe')$$, 'second recipe over the overall cap', 'overall');
select u.refused_quota($$select u.story(42, 'famA', 'grandA')$$, 'story over the overall cap', 'overall');
select u.refused_code($$select u.story(40, 'famA', 'grandA', 'recipe')$$, 'retry same recipe id at the overall cap', '23505');
select u.login('d3');
delete from storage.objects where name = u.get('famB') || '/other.bin';
select u.login('d1');
select u.story(41, 'famA', 'grandA', 'recipe');

-- Storage byte guards and supported speech formats.
reset role;
delete from public.stories;
delete from storage.objects;
update private.limits set family_storage_bytes = 1000000000, app_storage_bytes = 10000000000;
set role authenticated;

select u.login('d1');
select u.audio(1, 'famA', 'grandA', 'audio/mpeg', 'mp3');
select u.audio(2, 'famA', 'grandA', 'audio/mp4', 'm4a');
select u.audio(3, 'famA', 'grandA', 'audio/wav', 'wav');
select u.audio(4, 'famA', 'grandA', 'audio/webm', 'webm');
select u.audio(5, 'famA', 'grandA', 'audio/ogg', 'ogg');
select u.check((select count(*) = 5 from public.stories where family_id = u.get('famA')::uuid), 'five speech formats accepted');
select u.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values ('44444444-0000-0000-0000-000000000001', %L, %L, 'hi-IN', %L, 'audio/flac')$$, u.get('famA'), u.get('grandA'), u.get('famA') || '/stories/44444444-0000-0000-0000-000000000001/recording.flac'), 'unsupported audio type', 'wrong place');
select u.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values ('44444444-0000-0000-0000-000000000002', %L, %L, 'hi-IN', %L, 'audio/wav')$$, u.get('famA'), u.get('grandA'), u.get('famA') || '/stories/44444444-0000-0000-0000-000000000002/recording.webm'), 'audio extension that does not match type', 'wrong place');
select u.refused(format($$insert into public.stories (id, family_id, teller_id, language, audio_path, audio_type) values ('44444444-0000-0000-0000-000000000003', %L, %L, 'hi-IN', %L, 'audio/aac')$$, u.get('famA'), u.get('grandA'), u.get('famA') || '/stories/44444444-0000-0000-0000-000000000003/recording.aac'), 'aac refused', 'wrong place');

-- Recording uploads: only the row's own file, only a family grown-up, and at most 8 MiB.
select u.login('d2', true);
select u.audio(10, 'famA', 'grandA', 'audio/webm', 'webm');
select u.audio(11, 'famA', 'grandA', 'audio/webm', 'webm');
select u.audio(12, 'famA', 'grandA', 'audio/webm', 'webm');
select u.audio(13, 'famA', 'grandA', 'audio/webm', 'webm');
select u.audio(14, 'famA', 'grandA', 'audio/webm', 'webm');
select u.send(u.rec(10, 'famA'), '{"size":8388608}'::jsonb);
select u.check((select metadata->>'size' = '8388608' from storage.objects where name = u.rec(10, 'famA')), 'uploaded metadata is left as storage wrote it');
select u.refused(format($$select u.send(%L, '{"size":8388609}'::jsonb)$$, u.rec(11, 'famA')), 'recording one byte over 8 MiB', 'row-level security');
select u.refused(format($$select u.send(%L, '{"size":0}'::jsonb)$$, u.rec(12, 'famA')), 'empty recording upload', 'row-level security');
select u.refused(format($$select u.send(%L, '{"size":"abc"}'::jsonb)$$, u.rec(13, 'famA')), 'recording with malformed size', 'row-level security');
select u.send(u.rec(14, 'famA'), null::jsonb);
select u.check((select metadata is null from storage.objects where name = u.rec(14, 'famA')), 'preflight row with null metadata allowed and unchanged');
select u.refused(format($$select u.send(%L, '{"size":10}'::jsonb)$$, u.rec(14, 'famA') || 'x'), 'recording at a wrong path', 'row-level security');

select u.login('d1');
select u.story(15, 'famA', 'grandA');
select u.send(u.get('famA') || '/stories/11111111-0000-0000-0000-000000000015/recording.webm', '{"size":12}'::jsonb);

-- Recipes: photo uploads are at most 2 MiB, with null preflight allowed.
select u.login('d2', true);
select u.story(50, 'famA', 'grandA', 'recipe');
select u.story(51, 'famA', 'grandA', 'recipe');
select u.story(52, 'famA', 'grandA', 'recipe');
select u.story(53, 'famA', 'grandA', 'recipe');
select u.story(54, 'famA', 'grandA', 'recipe');
select u.story(55, 'famA', 'grandA', 'recipe');
select u.send(u.recipe_path(50, 'famA'), null::jsonb);
select u.check((select metadata is null from storage.objects where name = u.recipe_path(50, 'famA')), 'recipe preflight with null metadata allowed');
select u.send(u.recipe_path(51, 'famA'), '{"size":2097152}'::jsonb);
select u.refused(format($$select u.send(%L, '{"size":2097153}'::jsonb)$$, u.recipe_path(52, 'famA')), 'recipe photo one byte over 2 MiB', 'row-level security');
select u.refused(format($$select u.send(%L, '{"size":0}'::jsonb)$$, u.recipe_path(53, 'famA')), 'empty recipe upload', 'row-level security');
select u.login('d5', true);
select u.refused(format($$select u.send(%L, null::jsonb)$$, u.recipe_path(54, 'famA')), 'child sends a recipe photo', 'row-level security');
select u.login('d3');
select u.refused(format($$select u.send(%L, null::jsonb)$$, u.recipe_path(55, 'famA')), 'other parent sends a recipe photo', 'row-level security');

-- Bedtime WAV copies: only a parent, and at most 19,200,044 bytes.
select u.login('d2', true);
select u.story(60, 'famA', 'grandA');
select u.story(61, 'famA', 'grandA');
select u.story(62, 'famA', 'grandA');
select u.story(63, 'famA', 'grandA');
select u.login('d1');
select u.send(u.cut(60, 'famA'), null::jsonb);
select u.send(u.cut(61, 'famA'), '{"size":19200044}'::jsonb);
select u.refused(format($$select u.send(%L, '{"size":19200045}'::jsonb)$$, u.cut(62, 'famA')), 'bedtime copy one byte over 10 minutes', 'row-level security');
select u.login('d2', true);
select u.refused(format($$select u.send(%L, '{"size":10}'::jsonb)$$, u.cut(63, 'famA')), 'grandparent sends a bedtime copy', 'row-level security');

-- Another family cannot send a recording into this one.
select u.login('d1');
select u.story(66, 'famA', 'grandA');
select u.login('d3');
select u.refused(format($$select u.send(%L, '{"size":10}'::jsonb)$$, u.get('famA') || '/stories/11111111-0000-0000-0000-000000000066/recording.webm'), 'other parent sends a recording', 'row-level security');
select u.login('d5', true);
select u.refused(format($$select u.send(%L, '{"size":10}'::jsonb)$$, u.get('famA') || '/stories/11111111-0000-0000-0000-000000000066/recording.webm'), 'child sends a recording', 'row-level security');

-- Leave the limits at their defaults for any later run.
reset role;
update private.limits set family_storage_bytes = 100000000, app_storage_bytes = 800000000;
drop schema u cascade;
