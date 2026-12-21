// 숨은 소곤이(이스터에그) 도감 — 이 기기에만 저장
export const EGGS = {
  dizzy: { name: '빙글빙글 소곤이', line: '너무 찔렀잖아… 세상이 돈다아', hint: '아주 빠르게 콕콕콕…' },
  sleepy: { name: '꿀잠 소곤이', line: '쿨… 쿨… 5분만 더어…', hint: '오래오래 꾹 눌러주면' },
  night: { name: '올빼미 소곤이', line: '이 시간까지 안 자고 뭐 해…?', hint: '아주 늦은 밤에 만나면' },
  cool: { name: '선글라스 소곤이', line: '50번이나 놀아줬어? 나 좀 멋있지?', hint: '자주 놀아주면' },
};
export const EGG_KEYS = Object.keys(EGGS);

const KEY = 'quiet-map-eggs';
const TAP_KEY = 'quiet-map-taps';
export function loadEggs() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
// 처음 찾았으면 true
export function findEgg(k) {
  const all = loadEggs();
  if (all[k]) return false;
  all[k] = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  return true;
}
export function addTap() {
  let n = 0;
  try { n = (Number(localStorage.getItem(TAP_KEY)) || 0) + 1; localStorage.setItem(TAP_KEY, String(n)); } catch {}
  return n;
}
