-- Supabase > SQL Editor 에 붙여넣고 실행 (처음 만들 때)

create table if not exists places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  address text,
  category text not null default '기타',
  kind text not null default 'etc' check (kind in ('study', 'library', 'cafe', 'bookcafe', 'etc')),
  kakao_id text unique,                                           -- 카카오 장소 ID (중복 등록 방지)
  lat double precision not null check (lat between 33 and 39),    -- 한국 범위
  lng double precision not null check (lng between 124 and 132),
  created_at timestamptz not null default now()
);

create table if not exists measurements (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places(id) on delete cascade,
  db real not null check (db between 20 and 110),  -- 녹음 없이 dB 값만 저장
  source text not null default 'quick' check (source in ('quick', 'timer')),
  spikes smallint check (spikes between 0 and 100),             -- 10초 중 갑자기 튄 소리 횟수
  sound text check (sound in ('music', 'talk', 'machine', 'quiet', 'transient')), -- 이용자가 고른 주된 소리
  dist_m smallint check (dist_m between 0 and 30000),          -- 측정할 때 장소와의 거리(m)
  measured_at timestamptz not null default now()
);
create index if not exists measurements_place_idx on measurements(place_id, measured_at desc);

create table if not exists votes (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places(id) on delete cascade,
  value smallint not null check (value between 1 and 3), -- 1 조용 / 2 보통 / 3 시끄러움
  created_at timestamptz not null default now()
);
create index if not exists votes_place_idx on votes(place_id, created_at desc);

-- 편의 정보 제보 (콘센트 있어요/없어요 등)
create table if not exists facts (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places(id) on delete cascade,
  key text not null check (key in ('outlet', 'wifi', 'partition', 'open24', 'music', 'printer')),
  value boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists facts_place_idx on facts(place_id);

-- 이용자 리뷰
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places(id) on delete cascade,
  text text not null default '' check (char_length(text) <= 300),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists reviews_place_idx on reviews(place_id, created_at desc);

-- 로그인 없는 공개 서비스: 누구나 읽기·추가 가능, 수정·삭제는 불가(관리자는 대시보드에서)
do $$
declare t text;
begin
  foreach t in array array['places', 'measurements', 'votes', 'facts', 'reviews'] loop
    execute format('grant select, insert on %I to anon, authenticated', t);
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "public read %1$s" on %1$I', t);
    execute format('drop policy if exists "public insert %1$s" on %1$I', t);
    execute format('create policy "public read %1$s" on %1$I for select using (true)', t);
    execute format('create policy "public insert %1$s" on %1$I for insert with check (true)', t);
  end loop;
end $$;
