-- 영업시간·가격·예약 링크 (이용자·운영자 제보). privacy.sql 다음에 실행.
-- 이 파일을 실행하기 전에도 앱은 정상 동작하고, 저장만 안 돼요.
create table if not exists place_info (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places(id) on delete cascade,
  open_min smallint check (open_min between 0 and 1439),    -- 여는 시각 (0시부터 몇 분)
  close_min smallint check (close_min between 1 and 1440),  -- 닫는 시각. 여는 시각보다 작으면 다음 날 새벽
  is24 boolean not null default false,
  closed_days smallint[] not null default '{}' check (closed_days <@ array[0,1,2,3,4,5,6]::smallint[]), -- 0=일
  price_2h integer check (price_2h between 0 and 100000),
  price_day integer check (price_day between 0 and 200000),
  booking_url text check (booking_url ~ '^https://(m\.)?booking\.naver\.com/' and char_length(booking_url) <= 300),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((open_min is null) = (close_min is null))
);
create index if not exists place_info_place_idx on place_info(place_id, created_at desc);
alter table place_info enable row level security;
revoke all on place_info from anon, authenticated;
grant select (id, place_id, open_min, close_min, is24, closed_days, price_2h, price_day, booking_url, created_at) on place_info to anon, authenticated;
grant insert on place_info to authenticated;
drop policy if exists "public read place_info" on place_info;
drop policy if exists "own insert place_info" on place_info;
create policy "public read place_info" on place_info for select using (true);
create policy "own insert place_info" on place_info for insert with check (user_id = auth.uid());

create or replace function guard_place_info() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if new.user_id is null or new.user_id is distinct from auth.uid() then raise exception 'not_owner'; end if;
  if exists (select 1 from place_info x where x.user_id = new.user_id and x.place_id = new.place_id and x.created_at > now() - interval '10 minutes') then
    raise exception 'too_fast';
  end if;
  if (select count(*) from place_info x where x.user_id = new.user_id and x.created_at > now() - interval '1 day') >= 40 then
    raise exception 'daily_limit';
  end if;
  return new;
end $$;
drop trigger if exists guard_place_info_trg on place_info;
create trigger guard_place_info_trg before insert on place_info for each row execute function guard_place_info();
