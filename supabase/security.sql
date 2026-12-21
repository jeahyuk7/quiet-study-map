-- 보안·조작 방지: 앱을 거치지 않고 API로 직접 넣어도 서버에서 막히게
-- (social.sql 다음에 실행)

-- 1) 공부 기록: 하루 16시간 넘게, 실제 흐른 시간보다 많이, 지난 날짜로는 못 넣게
create or replace function guard_study_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_last timestamptz;
  v_sum real;
begin
  if new.user_id is distinct from auth.uid() then raise exception 'not_owner'; end if;
  if new.day < v_today - 1 or new.day > v_today then raise exception 'bad_day'; end if;
  if new.minutes > 600 then raise exception 'too_long'; end if;
  new.created_at := now();
  select max(l.created_at) into v_last from study_logs l where l.user_id = new.user_id;
  -- 직전 기록 이후 흐른 시간보다 길게 공부할 수는 없음 (5분 여유)
  if v_last is not null and new.minutes > extract(epoch from (now() - v_last)) / 60 + 5 then
    raise exception 'too_fast';
  end if;
  select coalesce(sum(l.minutes), 0) into v_sum from study_logs l where l.user_id = new.user_id and l.day = new.day;
  if v_sum + new.minutes > 960 then raise exception 'daily_limit'; end if;
  return new;
end $$;
drop trigger if exists guard_study_log_trg on study_logs;
create trigger guard_study_log_trg before insert on study_logs for each row execute function guard_study_log();

-- 2) 소음 측정: 너무 자주 못 재게 (타이머는 5분마다라 4분 간격까지 허용)

create or replace function guard_measurement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.measured_at := now();
  if new.user_id is not null then
    if new.user_id is distinct from auth.uid() then raise exception 'not_owner'; end if;
    if exists (select 1 from measurements m where m.user_id = new.user_id and m.measured_at > now() - interval '4 minutes') then
      raise exception 'too_fast';
    end if;
    if new.source = 'quick' and exists (select 1 from measurements m where m.user_id = new.user_id and m.place_id = new.place_id and m.source = 'quick' and m.measured_at > now() - interval '9 minutes') then
      raise exception 'too_fast';
    end if;
    if (select count(*) from measurements m where m.user_id = new.user_id and m.measured_at > now() - interval '1 hour') >= 20 then
      raise exception 'hourly_limit';
    end if;
  else
    -- 이름 없는 기록은 개척·땅에 안 들어가지만 도배는 막음
    if exists (select 1 from measurements m where m.user_id is null and m.place_id = new.place_id and m.measured_at > now() - interval '1 minute') then
      raise exception 'too_fast';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_measurement_trg on measurements;
create trigger guard_measurement_trg before insert on measurements for each row execute function guard_measurement();

-- 3) 투표·편의 정보·리뷰: 누가 남겼는지 기록 + 도배 방지
alter table votes add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;
alter table facts add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;
alter table reviews add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;

do $$
declare t text;
begin
  foreach t in array array['votes', 'facts', 'reviews'] loop
    execute format('drop policy if exists "public insert %1$s" on %1$I', t);
    execute format('create policy "public insert %1$s" on %1$I for insert with check (user_id is null or user_id = auth.uid())', t);
  end loop;
end $$;

create or replace function guard_feedback() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_gap interval;
begin
  new.created_at := now();
  if new.user_id is not null and new.user_id is distinct from auth.uid() then raise exception 'not_owner'; end if;
  v_gap := case tg_table_name when 'votes' then interval '3 hours' else interval '1 day' end;
  if new.user_id is not null then
    if tg_table_name = 'facts' then
      if exists (select 1 from facts x where x.user_id = new.user_id and x.place_id = new.place_id and x.key = new.key and x.created_at > now() - v_gap) then raise exception 'too_fast'; end if;
    elsif tg_table_name = 'votes' then
      if exists (select 1 from votes x where x.user_id = new.user_id and x.place_id = new.place_id and x.created_at > now() - v_gap) then raise exception 'too_fast'; end if;
    else
      if exists (select 1 from reviews x where x.user_id = new.user_id and x.place_id = new.place_id and x.created_at > now() - v_gap) then raise exception 'too_fast'; end if;
    end if;
  else
    if tg_table_name = 'facts' then
      if exists (select 1 from facts x where x.user_id is null and x.place_id = new.place_id and x.created_at > now() - interval '1 minute') then raise exception 'too_fast'; end if;
    elsif tg_table_name = 'votes' then
      if exists (select 1 from votes x where x.user_id is null and x.place_id = new.place_id and x.created_at > now() - interval '1 minute') then raise exception 'too_fast'; end if;
    else
      if exists (select 1 from reviews x where x.user_id is null and x.place_id = new.place_id and x.created_at > now() - interval '1 minute') then raise exception 'too_fast'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_votes_trg on votes;
drop trigger if exists guard_facts_trg on facts;
drop trigger if exists guard_reviews_trg on reviews;
create trigger guard_votes_trg before insert on votes for each row execute function guard_feedback();
create trigger guard_facts_trg before insert on facts for each row execute function guard_feedback();
create trigger guard_reviews_trg before insert on reviews for each row execute function guard_feedback();

-- 4) 장소 등록 도배 방지 (한 사람이 20초에 1곳, 하루 30곳 / 이름 없으면 전체 10초에 3곳)
alter table places add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;
drop policy if exists "public insert places" on places;
create policy "public insert places" on places for insert with check (user_id is null or user_id = auth.uid());
create or replace function guard_place() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if new.user_id is not null then
    if exists (select 1 from places p where p.user_id = new.user_id and p.created_at > now() - interval '20 seconds') then raise exception 'too_fast'; end if;
    if (select count(*) from places p where p.user_id = new.user_id and p.created_at > now() - interval '1 day') >= 30 then raise exception 'daily_limit'; end if;
  elsif (select count(*) from places p where p.user_id is null and p.created_at > now() - interval '10 seconds') >= 3 then
    raise exception 'too_fast';
  end if;
  return new;
end $$;
drop trigger if exists guard_place_trg on places;
create trigger guard_place_trg before insert on places for each row execute function guard_place();

-- 5) 닉네임: 욕설·링크 금지
create or replace function guard_nickname() returns trigger
language plpgsql as $$
begin
  if new.nickname ~* '(시발|씨발|ㅅㅂ|병신|ㅂㅅ|좆|개새|섹스|fuck|shit|https?://|www\.|\.com|\.kr)' then
    raise exception 'bad_nickname';
  end if;
  return new;
end $$;
drop trigger if exists guard_nickname_trg on profiles;
create trigger guard_nickname_trg before insert or update of nickname on profiles for each row execute function guard_nickname();
-- 개인정보: 누가 언제 어디서 쟀는지(user_id)는 공개 조회 금지. 장소별 개척자만 함수로 공개.
revoke select on places, measurements, votes, facts, reviews from anon, authenticated;
grant select (id, name, address, category, kind, kakao_id, lat, lng, created_at) on places to anon, authenticated;
grant select (id, place_id, db, source, spikes, sound, dist_m, measured_at) on measurements to anon, authenticated;
grant select (id, place_id, value, created_at) on votes to anon, authenticated;
grant select (id, place_id, key, value, created_at) on facts to anon, authenticated;
grant select (id, place_id, text, tags, created_at) on reviews to anon, authenticated;

create or replace function place_pioneers()
returns table(place_id uuid, user_id uuid, nickname text, color text)
language sql security definer set search_path = public stable as $$
  select f.place_id, f.user_id, p.nickname, p.color
  from (
    select distinct on (m.place_id) m.place_id, m.user_id
    from measurements m where coalesce(m.sound, '') <> 'transient' and m.user_id is not null
    order by m.place_id, m.measured_at
  ) f join profiles p on p.id = f.user_id;
$$;
grant execute on function place_pioneers() to anon, authenticated;
