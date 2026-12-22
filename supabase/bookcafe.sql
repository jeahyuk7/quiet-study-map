-- 취미 카테고리 삭제 + 북카페·서점 추가 (Supabase > SQL Editor 에 붙여넣고 한 번 실행)
update places set kind = 'etc' where kind = 'hobby';
alter table places drop constraint if exists places_kind_check;
alter table places add constraint places_kind_check check (kind in ('study', 'library', 'cafe', 'bookcafe', 'etc'));
