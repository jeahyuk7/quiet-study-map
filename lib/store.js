import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;

export const isDemo = !supabase;

const TABLES = ['places', 'measurements', 'votes', 'facts', 'reviews', 'place_info'];
// 공개로 읽을 수 있는 칸만 (누가 남겼는지는 서버가 숨김)
const COLS = {
  places: 'id, name, address, category, kind, kakao_id, lat, lng, created_at',
  measurements: 'id, place_id, db, source, spikes, sound, dist_m, measured_at',
  votes: 'id, place_id, value, created_at',
  facts: 'id, place_id, key, value, created_at',
  reviews: 'id, place_id, text, tags, created_at',
  place_info: 'id, place_id, open_min, close_min, is24, closed_days, price_2h, price_day, booking_url, created_at',
};

// ---- 체험 모드: localStorage ----
const LS_KEY = 'quiet-map-demo';
function loadLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY)) || {};
    return Object.fromEntries(TABLES.map((t) => [t, d[t] || []]));
  } catch {
    return Object.fromEntries(TABLES.map((t) => [t, []]));
  }
}
function saveLocal(data) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
  } catch {}
}
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

async function insert(table, row) {
  if (isDemo) {
    const data = loadLocal();
    const item = { ...row, id: uid(), created_at: new Date().toISOString() };
    if (table === 'measurements') item.measured_at = item.created_at;
    data[table].unshift(item);
    saveLocal(data);
    return item;
  }
  const { data, error } = await supabase.from(table).insert(row).select(COLS[table]).single();
  if (error) throw error;
  return data;
}

// ---- 공통 API ----
export async function fetchAll() {
  if (isDemo) return loadLocal();
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 120).toISOString(); // 최근 4개월
  const [p, m, v, f, r, i] = await Promise.all([
    supabase.from('places').select(COLS.places).order('created_at', { ascending: false }),
    supabase.from('measurements').select(COLS.measurements).gte('measured_at', since).limit(20000),
    supabase.from('votes').select(COLS.votes).gte('created_at', since).limit(20000),
    supabase.from('facts').select(COLS.facts).limit(20000),
    supabase.from('reviews').select(COLS.reviews).order('created_at', { ascending: false }).limit(5000),
    supabase.from('place_info').select(COLS.place_info).order('created_at', { ascending: false }).limit(5000),
  ]);
  for (const x of [p, m, v, f, r]) if (x.error) throw x.error;
  const places = p.data.map((x) => (x.kind === 'hobby' ? { ...x, kind: 'etc' } : x));
  return { places, measurements: m.data, votes: v.data, facts: f.data, reviews: r.data, place_info: i.data || [] }; // place_info.sql 실행 전이면 빈 목록
}

export async function addPlace(p) {
  const row = {
    name: p.name,
    address: p.address || null,
    category: p.category,
    kind: p.kind || 'etc',
    kakao_id: p.kakao_id || null,
    lat: p.lat,
    lng: p.lng,
  };
  try {
    return await insert('places', row);
  } catch (e) {
    // bookcafe.sql 적용 전이면 DB가 새 종류를 거절 → 기타로 저장
    if (row.kind === 'bookcafe' && /check|violat|23514/i.test(`${e?.message} ${e?.code}`)) return insert('places', { ...row, kind: 'etc' });
    throw e;
  }
}

export const addMeasurement = ({ place_id, db, source = 'quick', spikes = null, sound = null, dist_m = null }) =>
  insert('measurements', {
    place_id, db: Math.round(db * 10) / 10, source, spikes, sound,
    dist_m: dist_m == null ? null : Math.min(30000, Math.round(dist_m)),
  });

export const addVote = ({ place_id, value }) => insert('votes', { place_id, value });

export const addFact = ({ place_id, key, value }) => insert('facts', { place_id, key, value });

export const addPlaceInfo = (row) => insert('place_info', row);

export const addReview = ({ place_id, text, tags }) =>
  insert('reviews', { place_id, text: text.slice(0, 300), tags: tags || [] });

// ---- 이 기기 전용: 도배 방지 쿨다운 + 내 공부 기록 ----
const CD_KEY = 'quiet-map-cooldown';
export function cooldownLeft(kind, placeId, minutes) {
  try {
    const all = JSON.parse(localStorage.getItem(CD_KEY)) || {};
    const at = all[`${kind}:${placeId}`];
    if (!at) return 0;
    return Math.max(0, at + minutes * 60000 - Date.now());
  } catch {
    return 0;
  }
}
export function markCooldown(kind, placeId) {
  try {
    const all = JSON.parse(localStorage.getItem(CD_KEY)) || {};
    all[`${kind}:${placeId}`] = Date.now();
    localStorage.setItem(CD_KEY, JSON.stringify(all));
  } catch {}
}

const SESS_KEY = 'quiet-map-sessions';
export function loadSessions() {
  try {
    return JSON.parse(localStorage.getItem(SESS_KEY)) || [];
  } catch {
    return [];
  }
}
export function saveSession(session) {
  const all = loadSessions();
  all.unshift(session);
  try {
    localStorage.setItem(SESS_KEY, JSON.stringify(all.slice(0, 1000)));
  } catch {}
  return all;
}

export function updateSession(id, patch) {
  const all = loadSessions().map((s) => (s.id === id ? { ...s, ...patch } : s));
  try {
    localStorage.setItem(SESS_KEY, JSON.stringify(all));
  } catch {}
  return all;
}

const GOAL_KEY = 'quiet-map-goal';
export function loadGoal() {
  try {
    return Number(localStorage.getItem(GOAL_KEY)) || 120;
  } catch {
    return 120;
  }
}
export function saveGoal(min) {
  try {
    localStorage.setItem(GOAL_KEY, String(min));
  } catch {}
}

// ---- 즐겨찾기 (이 기기) ----
const FAV_KEY = 'quiet-map-favs';
export function loadFavs() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY)) || [];
  } catch {
    return [];
  }
}
export function toggleFav(id) {
  const favs = loadFavs();
  const next = favs.includes(id) ? favs.filter((x) => x !== id) : [id, ...favs];
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

// ---- 내 공간: 집·학교처럼 공개하지 않는 공부 장소 (이 기기에만, 위치 저장 안 함) ----
const MY_KEY = 'quiet-map-myspots';
export const MY_KINDS = { home: '🏠 집', school: '🏫 학교', academy: '📝 학원·독서실', etc: '📍 기타' };
export const isMySpot = (id) => typeof id === 'string' && id.startsWith('my:');
export function loadMySpots() {
  try {
    return JSON.parse(localStorage.getItem(MY_KEY)) || [];
  } catch {
    return [];
  }
}
export function addMySpot({ name, kind }) {
  const spot = { id: `my:${Date.now().toString(36)}`, name: name.slice(0, 30), kind, mine: true };
  const all = [...loadMySpots(), spot];
  try {
    localStorage.setItem(MY_KEY, JSON.stringify(all));
  } catch {}
  return all;
}
export function removeMySpot(id) {
  const all = loadMySpots().filter((s) => s.id !== id);
  try {
    localStorage.setItem(MY_KEY, JSON.stringify(all));
  } catch {}
  return all;
}
