-- 카카오 연결한 계정의 이 기기 기록 백업 (본인만 읽고 쓰기)
create table if not exists user_backups (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint user_backups_size check (octet_length(data::text) < 1500000)
);
alter table user_backups enable row level security;
revoke all on user_backups from anon, authenticated;
grant select, insert, update on user_backups to authenticated;
drop policy if exists "backup own read" on user_backups;
drop policy if exists "backup own insert" on user_backups;
drop policy if exists "backup own update" on user_backups;
-- 익명 계정은 백업 안 함 (카카오 연결된 계정만)
create policy "backup own read" on user_backups for select using (user_id = auth.uid());
create policy "backup own insert" on user_backups for insert
  with check (user_id = auth.uid() and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
create policy "backup own update" on user_backups for update using (user_id = auth.uid())
  with check (user_id = auth.uid() and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
