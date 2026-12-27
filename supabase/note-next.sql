-- 다음 가방 예약. note.sql 다음에 실행. 여러 번 실행해도 괜찮음.
-- 쪽지를 다 읽은 사람 중 몇 명이 가격을 보고도 예약하는지 보려고 만든다. 돈은 받지 않는다.
create table if not exists note_next (
  user_id uuid primary key references auth.users(id) on delete cascade,
  place text not null check (place in ('bag', 'note')),
  day smallint check (day between 0 and 3), -- 0 졸업식, 1 생일, 2 전역, 3 기념일. null이면 보기만 함
  price int not null default 1900,
  seen_at timestamptz not null default now(),
  booked_at timestamptz
);
alter table note_next enable row level security;
revoke all on note_next from anon, authenticated;

-- 예약 칸을 봤다고 남기고, 이미 예약했으면 그 날을 돌려줌
create or replace function note_next_seen(p_place text) returns int
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  insert into note_next(user_id, place) values (auth.uid(), p_place) on conflict do nothing;
  return (select n.day from note_next n where n.user_id = auth.uid());
end $$;
-- 예약하기 (p_day가 null이면 취소)
create or replace function note_next_book(p_place text, p_day int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  insert into note_next(user_id, place, day, booked_at) values (auth.uid(), p_place, p_day, case when p_day is not null then now() end)
  on conflict (user_id) do update set day = excluded.day, booked_at = excluded.booked_at;
end $$;
revoke execute on function note_next_seen(text), note_next_book(text, int) from public, anon;
grant execute on function note_next_seen(text), note_next_book(text, int) to authenticated;

-- 결과 보기 (Supabase SQL 화면에서 이 줄만 실행):
-- select place, count(*) 본_사람, count(day) 예약, round(100.0 * count(day) / count(*), 1) 퍼센트, count(*) filter (where day = 0) 졸업식, count(*) filter (where day = 1) 생일, count(*) filter (where day = 2) 전역, count(*) filter (where day = 3) 기념일 from note_next group by place;
