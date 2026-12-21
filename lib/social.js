// 함께 기능: 익명 계정 + 닉네임, 공부방(최대 5명), 개척 랭킹, 땅따먹기
// 계정은 가입 없이 기기마다 자동으로 만들어진다 (Supabase 익명 로그인).
import { supabase, isDemo } from '@/lib/store';

export const ROOM_MAX = 5;
export const CELL = { lat: 0.0025, lng: 0.003 }; // 땅 한 칸 ≈ 270m × 265m
export const OPEN_BADGE_LIMIT = 100; // 오픈 개척자 배지: 처음 개척한 100명

const ADJ = ['조용한', '집중하는', '꼼꼼한', '성실한', '느긋한', '반짝이는', '단단한', '부지런한', '차분한', '씩씩한'];
const ANI = ['여우', '부엉이', '고양이', '수달', '판다', '토끼', '거북이', '다람쥐', '펭귄', '고래'];
export const COLORS = ['#e8590c', '#2f9e44', '#1971c2', '#9c36b5', '#c2255c', '#0c8599', '#f08c00', '#5c7cfa'];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const randomNickname = () => `${pick(ADJ)} ${pick(ANI)}${Math.floor(10 + Math.random() * 90)}`;

export const kstDay = (d = new Date()) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

const ERR = {
  room_full: '방이 꽉 찼어요 (최대 5명)',
  room_not_found: '그런 코드의 방이 없어요',
  too_many_rooms: '공부방은 5개까지 들어갈 수 있어요',
  login_required: '잠시 후 다시 시도해 주세요 (계정 준비 중)',
  not_member: '이 방 멤버가 아니에요',
  too_fast: '조금 전에 남겼어요. 잠시 후 다시 해주세요',
  hourly_limit: '1시간에 20번까지만 잴 수 있어요',
  daily_limit: '오늘은 더 남길 수 없어요',
  bad_nickname: '닉네임에 쓸 수 없는 단어나 링크가 있어요',
};
export function knownErr(e) {
  const m = String(e?.message || e || '');
  const k = Object.keys(ERR).find((x) => m.includes(x));
  return k ? ERR[k] : null;
}
export const errText = (e) => knownErr(e) || '연결이 불안정해요. 잠시 후 다시 시도해 주세요.';

// ---------- 체험 모드 (서버 없이 이 기기에서만) ----------
const DEMO_KEY = 'quiet-map-social-demo';
function demo() {
  try {
    return JSON.parse(localStorage.getItem(DEMO_KEY)) || { profile: null, rooms: [], logs: [] };
  } catch {
    return { profile: null, rooms: [], logs: [] };
  }
}
function saveDemo(d) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch {}
}
const DEMO_UID = 'me';

// ---------- 계정 ----------
let userPromise = null;
export function ensureUser() {
  if (isDemo) return Promise.resolve({ id: DEMO_UID });
  if (!userPromise) {
    userPromise = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) return data.session.user;
      const res = await supabase.auth.signInAnonymously();
      if (res.error) throw res.error;
      return res.data.user;
    })().catch((e) => {
      userPromise = null;
      throw e;
    });
  }
  return userPromise;
}

// 내 프로필 (없으면 자동으로 랜덤 닉네임을 붙여 만든다)
export async function loadMyProfile() {
  const user = await ensureUser();
  if (isDemo) {
    const d = demo();
    if (!d.profile) {
      d.profile = { id: DEMO_UID, nickname: randomNickname(), color: pick(COLORS) };
      saveDemo(d);
    }
    return d.profile;
  }
  const { data, error } = await supabase.from('profiles').select('id, nickname, color, created_at').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (data) return data;
  const row = { id: user.id, nickname: randomNickname(), color: pick(COLORS) };
  const ins = await supabase.from('profiles').insert(row);
  if (ins.error) throw ins.error;
  return row;
}

export async function saveMyProfile({ nickname, color }) {
  const nick = nickname.trim().slice(0, 16);
  if (!nick) throw new Error('nickname');
  if (isDemo) {
    const d = demo();
    d.profile = { ...d.profile, nickname: nick, color };
    saveDemo(d);
    return d.profile;
  }
  const user = await ensureUser();
  const { error } = await supabase.from('profiles').update({ nickname: nick, color }).eq('id', user.id);
  if (error) throw error;
  return { id: user.id, nickname: nick, color };
}

// 공부 중 상태: 같은 방 친구에게만 보임 (studying_place는 공개 장소 이름일 때만 넘김)
export async function setStudying(placeName) {
  if (isDemo) return;
  try {
    const user = await ensureUser();
    const now = new Date().toISOString();
    await supabase.from('profiles').update(
      placeName === null
        ? { studying_since: null, studying_place: null, last_seen: now }
        : { studying_since: now, studying_place: placeName || null, last_seen: now }
    ).eq('id', user.id);
  } catch {}
}
export async function heartbeat() {
  if (isDemo) return;
  try {
    const user = await ensureUser();
    await supabase.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', user.id);
  } catch {}
}

// 공부 기록 서버에 남기기 (공부방 시간·땅따먹기 점수용). 내 공간이면 place_id 없이.
export async function logStudy({ place_id, minutes, at }) {
  const row = { place_id: place_id || null, minutes: Math.round(Math.min(1440, minutes) * 10) / 10, day: kstDay(at ? new Date(at) : new Date()) };
  if (isDemo) {
    const d = demo();
    d.logs.unshift({ ...row, created_at: new Date().toISOString() });
    d.logs = d.logs.slice(0, 2000);
    saveDemo(d);
    return;
  }
  await ensureUser();
  const { error } = await supabase.from('study_logs').insert(row);
  if (error) throw error;
}

// ---------- 공부방 (최대 5명) ----------
export async function myRooms() {
  if (isDemo) return demo().rooms.map((r) => ({ ...r, members: 1 }));
  await ensureUser();
  const { data, error } = await supabase.rpc('my_rooms');
  if (error) throw error;
  return data;
}

export async function createRoom(name) {
  const nm = name.trim().slice(0, 20) || '같이 공부해요';
  if (isDemo) {
    const d = demo();
    if (d.rooms.length >= 5) throw new Error('too_many_rooms');
    const room = { id: `demo-${Date.now()}`, code: Math.random().toString(36).slice(2, 8).toUpperCase(), name: nm };
    d.rooms.push(room);
    saveDemo(d);
    return room;
  }
  await ensureUser();
  const { data, error } = await supabase.rpc('create_room', { p_name: nm });
  if (error) throw error;
  return data[0];
}

export async function joinRoom(code) {
  if (isDemo) throw new Error('room_not_found');
  await ensureUser();
  const { data, error } = await supabase.rpc('join_room', { p_code: code.trim().toUpperCase() });
  if (error) throw error;
  return data;
}

export async function leaveRoom(roomId) {
  if (isDemo) {
    const d = demo();
    d.rooms = d.rooms.filter((r) => r.id !== roomId);
    saveDemo(d);
    return;
  }
  const { error } = await supabase.rpc('leave_room', { p_room: roomId });
  if (error) throw error;
}

export async function roomStatus(roomId) {
  if (isDemo) {
    const d = demo();
    const today = kstDay();
    const weekAgo = kstDay(new Date(Date.now() - 6 * 86400_000));
    const sum = (f) => d.logs.filter(f).reduce((a, l) => a + l.minutes, 0);
    return [{
      user_id: DEMO_UID, nickname: d.profile?.nickname || '나', color: d.profile?.color || COLORS[0],
      today: sum((l) => l.day === today), week: sum((l) => l.day >= weekAgo), studying: false, studying_place: null, is_me: true,
    }];
  }
  const { data, error } = await supabase.rpc('room_status', { p_room: roomId });
  if (error) throw error;
  return data;
}

// ---------- 개척 ----------
// 장소마다 처음 잰 사람 = 개척자. 랭킹은 개척한 장소 수, 배지 번호는 처음 개척한 순서.
export async function pioneerRanking(measurements = []) {
  if (isDemo) {
    const d = demo();
    const firsts = new Set();
    for (const m of [...measurements].sort((a, b) => a.measured_at.localeCompare(b.measured_at))) {
      if (m.sound !== 'transient') firsts.add(m.place_id);
    }
    if (!firsts.size) return [];
    return [{ user_id: DEMO_UID, nickname: d.profile?.nickname || '나', color: d.profile?.color || COLORS[0], places: firsts.size, badge_no: 1 }];
  }
  const { data, error } = await supabase.rpc('pioneer_ranking');
  if (error) throw error;
  return data;
}

// 장소별 개척자 user_id (측정 목록에서 계산)
export function pioneersOf(measurements) {
  const out = {};
  const sorted = [...measurements].sort((a, b) => (a.measured_at || '').localeCompare(b.measured_at || ''));
  for (const m of sorted) {
    const who = m.user_id ?? (isDemo ? DEMO_UID : null);
    // 이름 없이 남은 예전 기록은 건너뜀 → 처음 '이름을 남긴' 사람이 개척자
    if (m.sound === 'transient' || !who || out[m.place_id] !== undefined) continue;
    out[m.place_id] = who;
  }
  return out;
}

// ---------- 땅따먹기 ----------
// 최근 30일 그 칸 안 장소에서 공부한 분 + 측정 1번당 5점. 점수 1등이 그 칸의 주인.
export async function territory(b, { places = [], measurements = [] } = {}) {
  if (isDemo) {
    const d = demo();
    const me = d.profile || { nickname: '나', color: COLORS[0] };
    const since = Date.now() - 30 * 86400_000;
    const cells = {};
    const add = (p, pts) => {
      if (!p || p.lat < b.minLat || p.lat > b.maxLat || p.lng < b.minLng || p.lng > b.maxLng) return;
      const k = `${Math.floor(p.lat / CELL.lat)}:${Math.floor(p.lng / CELL.lng)}`;
      cells[k] = (cells[k] || 0) + pts;
    };
    const byId = Object.fromEntries(places.map((p) => [p.id, p]));
    for (const l of d.logs) if (l.place_id && Date.parse(l.created_at) > since) add(byId[l.place_id], l.minutes);
    for (const m of measurements) if (Date.parse(m.measured_at) > since) add(byId[m.place_id], 5);
    return Object.entries(cells).map(([k, score]) => {
      const [cy, cx] = k.split(':').map(Number);
      return { cy, cx, user_id: DEMO_UID, nickname: me.nickname, color: me.color, score };
    });
  }
  const { data, error } = await supabase.rpc('territory', {
    min_lat: b.minLat, max_lat: b.maxLat, min_lng: b.minLng, max_lng: b.maxLng,
  });
  if (error) throw error;
  return data;
}

export const cellBounds = (c) => ({
  south: c.cy * CELL.lat, north: (c.cy + 1) * CELL.lat,
  west: c.cx * CELL.lng, east: (c.cx + 1) * CELL.lng,
});

// 장소별 개척자 { place_id: { user_id, nickname, color } }
export async function placePioneers(measurements = []) {
  if (isDemo) {
    const d = demo();
    const me = d.profile || { nickname: '나', color: COLORS[0] };
    return Object.fromEntries(Object.entries(pioneersOf(measurements)).map(([pid, uid]) => [pid, { user_id: uid, nickname: me.nickname, color: me.color }]));
  }
  const { data, error } = await supabase.rpc('place_pioneers');
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.place_id, r]));
}
