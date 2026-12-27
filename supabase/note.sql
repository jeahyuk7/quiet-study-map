-- 새해 쪽지: 소곤이 가방, 봉투, 1월 1일 메일
-- social.sql 다음에 실행. 여러 번 실행해도 괜찮음.
-- 테이블은 앱에서 직접 못 읽고, 아래 함수로만 오간다. 열리는 날 전에는 어떤 함수도 내용을 돌려주지 않는다.
-- 예외 하나: 두 사람이 서로의 가방에 한 장씩 넣으면 첫 글자만 서로 보인다 (쓰는 화면에 미리 알려줌).

create or replace function note_opens() returns timestamptz language sql immutable as $$ select timestamptz '2027-01-01 00:00:00+09' $$;
create or replace function note_closes() returns timestamptz language sql immutable as $$ select timestamptz '2027-01-01 00:00:00+09' $$;

create table if not exists note_bags (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 8),
  color smallint not null default 0 check (color between 0 and 5),
  charm smallint not null default 0 check (charm between 0 and 5),
  ask text not null default '나한테 하고 싶었던 말' check (char_length(ask) between 1 and 24),
  created_at timestamptz not null default now()
);
create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('bag', 'friend', 'me')),
  bag_id uuid references note_bags(id) on delete cascade,
  from_user uuid references auth.users(id) on delete set null,
  from_name text not null check (char_length(from_name) between 1 and 8),
  to_name text not null check (char_length(to_name) between 1 and 8),
  body text check (char_length(body) between 1 and 100),
  paper smallint not null default 0 check (paper between 0 and 4),
  stamp smallint not null default 0 check (stamp between 0 and 3),
  word smallint not null default 0 check (word between 0 and 2),
  refused_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'bag') = (bag_id is not null))
);
create index if not exists notes_bag_idx on notes(bag_id, created_at desc);
create index if not exists notes_from_idx on notes(from_user, created_at desc);
create table if not exists note_blocks (
  bag_id uuid not null references note_bags(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (bag_id, user_id)
);
create table if not exists note_reports (
  id uuid primary key default gen_random_uuid(),
  note_id uuid references notes(id) on delete cascade,
  from_user uuid,
  created_at timestamptz not null default now()
);
-- 메일 주소: 받는 사람(to), 쓴 사람(from)
create table if not exists note_mail (
  token uuid primary key default gen_random_uuid(),
  note_id uuid references notes(id) on delete cascade,
  bag_id uuid references note_bags(id) on delete cascade,
  role text not null check (role in ('to', 'from')),
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (char_length(email) <= 254 and email ~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$'),
  app_news boolean not null default false,
  tester boolean not null default false,
  agreed_at timestamptz not null default now(),
  confirm_sent_at timestamptz,
  opened_sent_at timestamptz,
  check ((note_id is null) <> (bag_id is null))
);
create unique index if not exists note_mail_note_idx on note_mail(note_id, role, lower(email)) where note_id is not null;
create unique index if not exists note_mail_bag_idx on note_mail(bag_id) where bag_id is not null;

alter table note_bags enable row level security;
alter table notes enable row level security;
alter table note_blocks enable row level security;
alter table note_reports enable row level security;
alter table note_mail enable row level security;
revoke all on note_bags, notes, note_blocks, note_reports, note_mail from anon, authenticated;

create or replace function note_check(p text) returns void language plpgsql immutable as $$
begin
  if p ~* '(시발|씨발|ㅅㅂ|병신|ㅂㅅ|좆|개새|섹스|fuck|https?://|www\.|\.com|\.kr)' then raise exception 'note_bad_words'; end if;
  if p ~ '01[016789][ .-]?[0-9]{3,4}[ .-]?[0-9]{4}' then raise exception 'note_phone'; end if;
  if p ~ '(죽고\s*싶|죽어\s*버리|자살|자해|살기\s*싫|살고\s*싶지\s*않|사라지고\s*싶|유서|목숨을\s*끊)' then raise exception 'note_care'; end if;
end $$;

-- 가방 만들기·꾸미기 (한 사람에 하나. 이미 있으면 꾸민 것만 바뀜)
create or replace function note_make_bag(p_name text, p_color int, p_charm int, p_ask text) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text; v_name text := trim(p_name); v_ask text := trim(p_ask);
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  perform note_check(v_name); perform note_check(v_ask);
  update note_bags b set name = v_name, color = p_color, charm = p_charm, ask = v_ask where b.owner = auth.uid() returning b.code into v_code;
  if v_code is not null then return v_code; end if;
  if now() >= note_closes() then raise exception 'note_closed'; end if;
  v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  insert into note_bags(code, owner, name, color, charm, ask) values (v_code, auth.uid(), v_name, p_color, p_charm, v_ask);
  return v_code;
end $$;

create or replace function note_my_bag() returns text
language sql security definer set search_path = public stable as $$
  select b.code from note_bags b where b.owner = auth.uid();
$$;

-- 가방 보기: 겉봉투만. 몇 개인지는 알려주지 않고 최근 8개까지만
-- out: 3명이 넣으면 소곤이가 나옴. 주인에게는 봉투마다 그 친구의 가방(reply)과, 서로 넣었으면 첫 글자(first)
create or replace function note_bag(p_code text) returns json
language plpgsql security definer set search_path = public stable as $$
declare b note_bags; v_own boolean; v_open boolean := now() >= note_opens();
begin
  select * into b from note_bags x where x.code = p_code;
  if b.id is null then return null; end if;
  v_own := auth.uid() is not null and b.owner = auth.uid();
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

-- 쪽지 봉하기
create or replace function note_write(p_kind text, p_bag text, p_to text, p_from text, p_body text, p_paper int, p_stamp int, p_word int)
returns text language plpgsql security definer set search_path = public as $$
declare b note_bags; v_code text; v_to text := trim(p_to); v_from text := trim(p_from); v_body text := trim(p_body);
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if now() >= note_closes() then raise exception 'note_closed'; end if;
  if exists (select 1 from notes n where n.from_user = auth.uid() and n.created_at > now() - interval '3 seconds') then raise exception 'too_fast'; end if;
  if (select count(*) from notes n where n.from_user = auth.uid() and n.created_at > now() - interval '1 hour') >= 30 then raise exception 'too_fast'; end if;
  if p_kind = 'bag' then
    select * into b from note_bags x where x.code = p_bag;
    if b.id is null then raise exception 'note_gone'; end if;
    if exists (select 1 from note_blocks k where k.bag_id = b.id and k.user_id = auth.uid()) then raise exception 'note_blocked'; end if;
    if (select count(*) from notes n where n.bag_id = b.id) >= 1000 then raise exception 'note_full'; end if;
    v_to := b.name;
  elsif p_kind = 'me' then v_to := v_from;
  end if;
  perform note_check(v_from); perform note_check(v_to); perform note_check(v_body);
  v_code := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 24);
  insert into notes(code, kind, bag_id, from_user, from_name, to_name, body, paper, stamp, word)
  values (v_code, p_kind, b.id, auth.uid(), v_from, v_to, v_body, p_paper, p_stamp, p_word);
  return v_code;
end $$;

-- 봉투 보기: 열리는 날 전에는 내용이 null
create or replace function note_view(p_code text) returns json
language plpgsql security definer set search_path = public stable as $$
declare n notes; v_mine boolean;
begin
  select * into n from notes x where x.code = p_code;
  if n.id is null then return null; end if;
  v_mine := auth.uid() is not null and n.from_user = auth.uid();
  if n.refused_at is not null then return json_build_object('refused', true, 'mine', v_mine); end if;
  return json_build_object('kind', n.kind, 'from', n.from_name, 'to', n.to_name, 'paper', n.paper, 'stamp', n.stamp, 'word', n.word,
    'mine', v_mine, 'at', n.created_at,
    'body', case when now() >= note_opens() and (n.kind <> 'bag' or v_mine) then n.body end);
end $$;

-- 안 받기: 내용과 메일을 바로 지움. 신고하면 운영자가 볼 수 있게 내용은 남기고 전달만 막음
create or replace function note_refuse(p_code text, p_report boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare n notes;
begin
  select * into n from notes x where x.code = p_code and x.kind <> 'bag';
  if n.id is null or n.refused_at is not null then return; end if;
  if p_report then insert into note_reports(note_id, from_user) values (n.id, n.from_user); end if;
  update notes set refused_at = now(), body = case when p_report then body end where id = n.id;
  delete from note_mail m where m.note_id = n.id;
end $$;

-- 가방 주인이 봉투 하나 빼기 (그 사람은 이 가방에 다시 못 넣음)
create or replace function note_bag_remove(p_note uuid, p_report boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare n notes;
begin
  select x.* into n from notes x join note_bags b on b.id = x.bag_id where x.id = p_note and b.owner = auth.uid();
  if n.id is null then raise exception 'not_owner'; end if;
  if n.from_user is not null and n.from_user <> auth.uid() then
    insert into note_blocks(bag_id, user_id) values (n.bag_id, n.from_user) on conflict do nothing;
  end if;
  if p_report then insert into note_reports(note_id, from_user) values (n.id, n.from_user); end if;
  update notes set refused_at = now(), body = case when p_report then body end where id = n.id;
  delete from note_mail m where m.note_id = n.id;
end $$;

-- 쓴 사람이 쪽지 없애기, 주인이 가방 없애기
create or replace function note_delete(p_code text) returns void
language sql security definer set search_path = public as $$
  delete from notes n where n.code = p_code and n.from_user = auth.uid()
    and not exists (select 1 from note_reports r where r.note_id = n.id);
$$;
create or replace function note_delete_bag() returns void
language sql security definer set search_path = public as $$ delete from note_bags b where b.owner = auth.uid(); $$;

-- 메일 등록: 가방은 주인만, 봉투는 링크를 가진 사람(to)과 쓴 사람(from)
create or replace function note_add_mail(p_bag text, p_code text, p_role text, p_email text, p_news boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_bag uuid; n notes; v_token uuid; v_email text := lower(trim(p_email));
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if (select count(*) from note_mail m where m.user_id = auth.uid() and m.agreed_at > now() - interval '1 day') >= 20 then raise exception 'daily_limit'; end if;
  if v_email !~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$' then raise exception 'note_email'; end if;
  if p_bag is not null then
    select b.id into v_bag from note_bags b where b.code = p_bag and b.owner = auth.uid();
    if v_bag is null then raise exception 'not_owner'; end if;
    delete from note_mail m where m.bag_id = v_bag;
    insert into note_mail(bag_id, role, user_id, email, app_news) values (v_bag, 'to', auth.uid(), v_email, coalesce(p_news, false)) returning token into v_token;
    return v_token;
  end if;
  select * into n from notes x where x.code = p_code and x.refused_at is null;
  if n.id is null then raise exception 'note_gone'; end if;
  if (p_role = 'from' or n.kind = 'me') and n.from_user is distinct from auth.uid() then raise exception 'not_owner'; end if;
  if p_role = 'to' and n.kind = 'bag' then raise exception 'not_owner'; end if;
  -- 같은 자리는 새 주소로 바꿈. 받는 사람 주소는 3개까지
  delete from note_mail m where m.note_id = n.id and m.role = p_role and (m.user_id = auth.uid() or lower(m.email) = v_email);
  if (select count(*) from note_mail m where m.note_id = n.id and m.role = p_role) >= 3 then raise exception 'daily_limit'; end if;
  insert into note_mail(note_id, role, user_id, email, app_news) values (n.id, p_role, auth.uid(), v_email, coalesce(p_news, false)) returning token into v_token;
  return v_token;
end $$;

create or replace function note_tester(p_token uuid) returns void
language sql security definer set search_path = public as $$ update note_mail set tester = true where token = p_token and app_news; $$;
create or replace function note_stop_mail(p_token uuid) returns void
language sql security definer set search_path = public as $$ delete from note_mail where token = p_token; $$;

grant execute on function note_bag(text), note_view(text), note_refuse(text, boolean), note_stop_mail(uuid), note_tester(uuid) to anon, authenticated;
grant execute on function note_make_bag(text, int, int, text), note_my_bag(), note_write(text, text, text, text, text, int, int, int),
  note_bag_remove(uuid, boolean), note_delete(text), note_delete_bag(), note_add_mail(text, text, text, text, boolean) to authenticated;
