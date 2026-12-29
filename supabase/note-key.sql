-- 가방 열쇠: 이 링크를 가진 사람은 어느 기기에서든 주인처럼 볼 수 있다 (고치거나 없애기는 만든 기기에서만).
-- note.sql 다음에 실행. 여러 번 실행해도 괜찮음. 앱 안 브라우저에서 만든 가방을 1월 1일에 못 여는 걸 막으려고 만든다.
create table if not exists note_keys (
  bag_id uuid primary key references note_bags(id) on delete cascade,
  key text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
alter table note_keys enable row level security;
revoke all on note_keys from anon, authenticated;

create or replace function note_bag_json(b note_bags, v_own boolean) returns json
language plpgsql security definer set search_path = public stable as $$
declare v_open boolean := now() >= note_opens();
begin
  return json_build_object(
    'code', b.code, 'name', b.name, 'color', b.color, 'charm', b.charm, 'ask', b.ask, 'mine', v_own,
    'out', (select count(distinct n.from_user) from notes n where n.bag_id = b.id and n.refused_at is null and n.from_user <> b.owner) >= 3,
    'mailed', case when v_own then exists (select 1 from note_mail m where m.bag_id = b.id) end,
    'letters', coalesce((select json_agg(json_build_object(
        'from', l.from_name, 'paper', l.paper, 'stamp', l.stamp, 'word', l.word,
        'id', case when v_own then l.id end,
        'reply', case when v_own then l.fcode end,
        'replied', case when v_own then l.back end,
        'first', case when v_own and l.back then left(regexp_replace(l.body, '\s', '', 'g'), 1) end,
        'body', case when v_own and v_open then l.body end, 'at', case when v_own and v_open then l.created_at end))
      from (select n.*, fb.code as fcode,
              exists (select 1 from notes r where r.bag_id = fb.id and r.from_user = b.owner and r.refused_at is null) as back
            from notes n left join note_bags fb on fb.owner = n.from_user and fb.id <> b.id
            where n.bag_id = b.id and n.refused_at is null
            order by n.created_at desc limit (case when v_own and v_open then 1000 else 8 end)) l), '[]'::json));
end $$;
revoke execute on function note_bag_json(note_bags, boolean) from public, anon, authenticated;

create or replace function note_bag(p_code text) returns json
language plpgsql security definer set search_path = public stable as $$
declare b note_bags;
begin
  select * into b from note_bags x where x.code = p_code;
  if b.id is null then return null; end if;
  return note_bag_json(b, auth.uid() is not null and b.owner = auth.uid());
end $$;

-- 내 가방 열쇠 받기 (주인만. 없으면 만든다)
create or replace function note_my_key() returns text
language plpgsql security definer set search_path = public as $$
declare v_bag uuid;
begin
  select b.id into v_bag from note_bags b where b.owner = auth.uid();
  if v_bag is null then raise exception 'not_owner'; end if;
  insert into note_keys(bag_id) values (v_bag) on conflict do nothing;
  return (select k.key from note_keys k where k.bag_id = v_bag);
end $$;
-- 열쇠로 열기. 열리는 날 전에는 주인이 봐도 내용이 null
create or replace function note_by_key(p_key text) returns json
language plpgsql security definer set search_path = public stable as $$
declare b note_bags;
begin
  select x.* into b from note_bags x join note_keys k on k.bag_id = x.id where k.key = p_key;
  if b.id is null then return null; end if;
  return note_bag_json(b, true);
end $$;
revoke execute on function note_my_key(), note_by_key(text) from public, anon;
grant execute on function note_my_key() to authenticated;
grant execute on function note_by_key(text), note_bag(text) to anon, authenticated;
