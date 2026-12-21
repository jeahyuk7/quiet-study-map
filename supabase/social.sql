-- 함께 기능: 익명 프로필, 공부 기록, 공부방(최대 5명), 개척 랭킹, 땅따먹기
-- Supabase > Authentication 에서 "Allow anonymous sign-ins" 를 켠 뒤 실행

-- 프로필: 닉네임·색만 공개, 공부 중 상태는 공부방 함수로만 보임
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 16),
  color text not null default '#2f9e44' check (color ~ '^#[0-9a-fA-F]{6}$'),
  studying_since timestamptz,
  studying_place text check (char_length(studying_place) <= 60),
  last_seen timestamptz,
  created_at timestamptz not null default now()
);
alter table profiles enable row level security;
revoke all on profiles from anon, authenticated;
grant select (id, nickname, color, created_at) on profiles to anon, authenticated;
grant insert (id, nickname, color) on profiles to authenticated;
grant update (nickname, color, studying_since, studying_place, last_seen) on profiles to authenticated;
drop policy if exists "profiles read" on profiles;
drop policy if exists "profiles insert own" on profiles;
drop policy if exists "profiles update own" on profiles;
create policy "profiles read" on profiles for select using (true);
create policy "profiles insert own" on profiles for insert with check (id = auth.uid());
create policy "profiles update own" on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- 측정에 측정한 사람 (개척자 계산용)
alter table measurements add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;
drop policy if exists "public insert measurements" on measurements;
create policy "public insert measurements" on measurements for insert
  with check (user_id is null or user_id = auth.uid());

-- 공부 기록 (공개 장소면 place_id, 내 공간이면 null)
create table if not exists study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  place_id uuid references places(id) on delete set null,
  day date not null,
  minutes real not null check (minutes between 0 and 1440),
  created_at timestamptz not null default now()
);
create index if not exists study_logs_user_idx on study_logs(user_id, day);
create index if not exists study_logs_place_idx on study_logs(place_id, created_at);
alter table study_logs enable row level security;
grant select, insert on study_logs to authenticated;
drop policy if exists "logs own read" on study_logs;
drop policy if exists "logs own insert" on study_logs;
create policy "logs own read" on study_logs for select using (user_id = auth.uid());
create policy "logs own insert" on study_logs for insert with check (user_id = auth.uid());

-- 공부방: 테이블은 직접 못 건드리고 아래 함수로만
create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 20),
  owner uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists room_members (
  room_id uuid not null references rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table rooms enable row level security;
alter table room_members enable row level security;
revoke all on rooms, room_members from anon, authenticated;

-- 5명 넘게 못 들어오게 (함수를 거치지 않아도 막힘)
create or replace function room_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from room_members where room_id = new.room_id) >= 5 then
    raise exception 'room_full';
  end if;
  return new;
end $$;
drop trigger if exists room_limit_trg on room_members;
create trigger room_limit_trg before insert on room_members for each row execute function room_limit();

create or replace function create_room(p_name text) returns table(id uuid, code text, name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_code text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if (select count(*) from room_members m where m.user_id = auth.uid()) >= 5 then raise exception 'too_many_rooms'; end if;
  loop
    v_code := upper(substr(md5(random()::text), 1, 6));
    exit when not exists (select 1 from rooms r where r.code = v_code);
  end loop;
  insert into rooms(code, name, owner) values (v_code, left(p_name, 20), auth.uid()) returning rooms.id into v_id;
  insert into room_members(room_id, user_id) values (v_id, auth.uid());
  return query select v_id, v_code, left(p_name, 20);
end $$;

create or replace function join_room(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  select r.id into v_id from rooms r where r.code = upper(trim(p_code));
  if v_id is null then raise exception 'room_not_found'; end if;
  if exists (select 1 from room_members m where m.room_id = v_id and m.user_id = auth.uid()) then return v_id; end if;
  if (select count(*) from room_members m where m.user_id = auth.uid()) >= 5 then raise exception 'too_many_rooms'; end if;
  insert into room_members(room_id, user_id) values (v_id, auth.uid());
  return v_id;
end $$;

create or replace function leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from room_members where room_id = p_room and user_id = auth.uid();
  delete from rooms r where r.id = p_room and not exists (select 1 from room_members m where m.room_id = p_room);
end $$;

create or replace function my_rooms() returns table(id uuid, code text, name text, members bigint)
language sql security definer set search_path = public stable as $$
  select r.id, r.code, r.name, (select count(*) from room_members x where x.room_id = r.id)
  from rooms r join room_members m on m.room_id = r.id
  where m.user_id = auth.uid() order by r.created_at;
$$;

-- 방 멤버의 오늘·이번 주 공부 시간과 지금 공부 중인지 (멤버만 볼 수 있음)
create or replace function room_status(p_room uuid)
returns table(user_id uuid, nickname text, color text, today real, week real, studying boolean, studying_place text, is_me boolean)
language plpgsql security definer set search_path = public stable as $$
#variable_conflict use_column
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not exists (select 1 from room_members m where m.room_id = p_room and m.user_id = auth.uid()) then
    raise exception 'not_member';
  end if;
  return query
  select p.id, p.nickname, p.color,
    coalesce((select sum(l.minutes) from study_logs l where l.user_id = p.id and l.day = v_today), 0)::real,
    coalesce((select sum(l.minutes) from study_logs l where l.user_id = p.id and l.day > v_today - 7), 0)::real,
    (p.studying_since is not null and p.last_seen > now() - interval '12 minutes'),
    case when p.studying_since is not null and p.last_seen > now() - interval '12 minutes' then p.studying_place end,
    p.id = auth.uid()
  from room_members m join profiles p on p.id = m.user_id
  where m.room_id = p_room
  order by 4 desc;
end $$;

-- 개척자: 장소마다 처음 측정한 사람 (잠깐 튄 소리 제외)
create or replace function pioneer_ranking()
returns table(user_id uuid, nickname text, color text, places bigint, first_at timestamptz, badge_no bigint)
language sql security definer set search_path = public stable as $$
  with firsts as (
    select distinct on (m.place_id) m.place_id, m.user_id, m.measured_at
    from measurements m where coalesce(m.sound, '') <> 'transient' and m.user_id is not null
    order by m.place_id, m.measured_at
  ),
  per_user as (
    select f.user_id, count(*) as places, min(f.measured_at) as first_at
    from firsts f where f.user_id is not null group by f.user_id
  )
  select u.user_id, p.nickname, p.color, u.places, u.first_at,
         row_number() over (order by u.first_at) as badge_no
  from per_user u join profiles p on p.id = u.user_id
  order by u.places desc, u.first_at;
$$;

-- 땅따먹기: 약 270m 칸마다 최근 30일 공부(분) + 측정(1회 5점) 점수가 가장 높은 사람
create or replace function territory(min_lat float8, max_lat float8, min_lng float8, max_lng float8)
returns table(cy int, cx int, user_id uuid, nickname text, color text, score real)
language sql security definer set search_path = public stable as $$
  with acts as (
    select l.user_id, p.lat, p.lng, l.minutes::real as pts
    from study_logs l join places p on p.id = l.place_id
    where l.created_at > now() - interval '30 days'
    union all
    select m.user_id, p.lat, p.lng, 5::real
    from measurements m join places p on p.id = m.place_id
    where m.user_id is not null and m.measured_at > now() - interval '30 days'
  ),
  cells as (
    select floor(a.lat / 0.0025)::int as cy, floor(a.lng / 0.003)::int as cx, a.user_id, sum(a.pts) as score
    from acts a
    where a.lat between min_lat and max_lat and a.lng between min_lng and max_lng
    group by 1, 2, 3
  ),
  ranked as (select c.*, row_number() over (partition by c.cx, c.cy order by c.score desc) as rn from cells c)
  select r.cy, r.cx, r.user_id, p.nickname, p.color, r.score::real
  from ranked r join profiles p on p.id = r.user_id
  where r.rn = 1;
$$;

revoke all on function create_room(text), join_room(text), leave_room(uuid), my_rooms(), room_status(uuid) from public, anon;
grant execute on function create_room(text), join_room(text), leave_room(uuid), my_rooms(), room_status(uuid) to authenticated;
grant execute on function pioneer_ranking(), territory(float8, float8, float8, float8) to anon, authenticated;
