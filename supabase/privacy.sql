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
