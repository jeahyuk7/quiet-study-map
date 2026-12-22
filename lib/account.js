// 카카오 계정 연결 + 기록 백업·복구
// 레벨·공부 기록·숨은 소곤이·꾸미기는 이 기기(localStorage)에 있어서, 카카오에 연결하면 서버에 백업해 두고
// 다른 기기에서 카카오로 로그인하면 합쳐서 되살린다.
import { supabase, isDemo } from '@/lib/store';
import { ensureUser } from '@/lib/social';

const KEYS = {
  sessions: 'quiet-map-sessions',
  eggs: 'quiet-map-eggs',
  draws: 'quiet-map-draws',
  taps: 'quiet-map-taps',
  look: 'quiet-map-look',
  myspots: 'quiet-map-myspots',
  favs: 'quiet-map-favs',
  goal: 'quiet-map-goal',
  letters: 'quiet-map-letters',
};
const LAST_KEY = 'quiet-map-backup-at';

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const readJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch {} };

export const hasKakao = (user) => !!user?.identities?.some((i) => i.provider === 'kakao');
export const isLinked = (user) => !!user && !user.is_anonymous && hasKakao(user);

export async function currentUser() {
  if (isDemo) return null;
  try {
    await ensureUser();
    const { data } = await supabase.auth.getUser();
    return data.user || null;
  } catch {
    return null;
  }
}

const back = (q) => `${location.origin}/?${q}`;

// 지금 쓰는 계정(익명)에 카카오를 붙임 → 닉네임·공부방·땅이 그대로 유지
export async function linkKakao() {
  await ensureUser();
  const { error } = await supabase.auth.linkIdentity({ provider: 'kakao', options: { redirectTo: back('account=linked') } });
  if (error) throw error;
}
// 다른 기기에서 이미 카카오에 연결해 둔 기록으로 들어가기
export async function loginKakao() {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: back('account=restored') } });
  if (error) throw error;
}

// 카카오에서 돌아왔을 때 주소에 붙은 결과 읽기 (한 번 읽고 주소 정리)
export function readReturn() {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const account = q.get('account');
  const code = q.get('error_code') || h.get('error_code');
  const desc = q.get('error_description') || h.get('error_description');
  if (!account && !code && !desc) return null;
  try {
    // 로그인 결과가 담긴 해시(#access_token…)는 supabase가 읽은 뒤에 지움
    setTimeout(() => history.replaceState(null, '', location.pathname), 1500);
  } catch {}
  if (code || desc) {
    const taken = /identity_already_exists|already linked|already been linked/i.test(`${code} ${desc}`);
    return { error: taken ? 'taken' : 'failed', message: desc };
  }
  return { ok: account };
}

// ---- 백업 ----
function snapshot() {
  return {
    v: 1,
    sessions: readJson(KEYS.sessions, []).slice(0, 1500),
    eggs: readJson(KEYS.eggs, {}),
    draws: readJson(KEYS.draws, {}),
    taps: Number(read(KEYS.taps)) || 0,
    look: readJson(KEYS.look, null),
    myspots: readJson(KEYS.myspots, []),
    favs: readJson(KEYS.favs, []),
    goal: Number(read(KEYS.goal)) || null,
    letters: readJson(KEYS.letters, []).slice(0, 300),
  };
}

let lastSent = 0;
export async function backupNow({ force = false } = {}) {
  if (isDemo) return false;
  if (!force && Date.now() - lastSent < 60_000) return false;
  const user = await currentUser();
  if (!isLinked(user)) return false;
  lastSent = Date.now();
  const { error } = await supabase.from('user_backups').upsert({ user_id: user.id, data: snapshot(), updated_at: new Date().toISOString() });
  if (error) { lastSent = 0; return false; }
  write(LAST_KEY, String(Date.now()));
  return true;
}
export const lastBackupAt = () => Number(read(LAST_KEY)) || null;

// 서버 백업과 이 기기 기록 합치기 (둘 다 살림)
export function mergeInto(remote) {
  if (!remote) return { added: 0 };
  const local = snapshot();
  const byId = new Map(local.sessions.map((s) => [s.id, s]));
  let added = 0;
  for (const s of remote.sessions || []) if (!byId.has(s.id)) { byId.set(s.id, s); added++; }
  const sessions = [...byId.values()].sort((a, b) => String(b.start).localeCompare(String(a.start)));
  const eggs = { ...(remote.eggs || {}) };
  for (const [k, t] of Object.entries(local.eggs || {})) eggs[k] = eggs[k] ? Math.min(eggs[k], t) : t;
  const spots = new Map((remote.myspots || []).map((s) => [s.id, s]));
  for (const s of local.myspots) spots.set(s.id, s);
  const look = {
    branch: local.look?.branch || remote.look?.branch || null,
    outfit: Object.keys(local.look?.outfit || {}).some((k) => local.look.outfit[k]) ? local.look.outfit : remote.look?.outfit || {},
  };
  write(KEYS.sessions, sessions);
  write(KEYS.eggs, eggs);
  write(KEYS.draws, { ...(remote.draws || {}), ...(local.draws || {}) });
  write(KEYS.taps, String(Math.max(local.taps, remote.taps || 0)));
  write(KEYS.look, look);
  write(KEYS.myspots, [...spots.values()]);
  write(KEYS.favs, [...new Set([...(local.favs || []), ...(remote.favs || [])])]);
  if (!local.goal && remote.goal) write(KEYS.goal, String(remote.goal));
  // 편지: id로 합치고, 어느 쪽이든 열어봤으면 열린 것으로
  const letters = new Map((remote.letters || []).map((l) => [l.id, l]));
  for (const l of local.letters || []) {
    const r = letters.get(l.id);
    letters.set(l.id, r && r.openedAt && !l.openedAt ? r : l);
  }
  write(KEYS.letters, [...letters.values()].sort((a, b) => String(b.writtenAt).localeCompare(String(a.writtenAt))));
  return { added };
}

// 앱을 열 때: 연결된 계정이면 서버 백업을 합치고 다시 백업
export async function syncOnOpen() {
  if (isDemo) return null;
  const user = await currentUser();
  if (!isLinked(user)) return { linked: false, user };
  const { data } = await supabase.from('user_backups').select('data, updated_at').eq('user_id', user.id).maybeSingle();
  const res = mergeInto(data?.data);
  await backupNow({ force: true });
  return { linked: true, user, added: res.added };
}
