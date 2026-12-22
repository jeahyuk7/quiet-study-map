// 소곤이 성장: 레벨 1~30 + 큰 진화 4단계 + 마지막은 공부한 장소에 따라 4갈래 + 꾸미기 아이템
import { useSyncExternalStore } from 'react';

// 레벨 n이 되는 누적 공부 시간(분). 앞은 금방, 뒤로 갈수록 천천히.
function buildLevels() {
  const out = [0, 60, 150, 300, 600]; // Lv1~5 (Lv5 = 10시간)
  const seg = (from, to, steps) => {
    const r = Math.pow(to / from, 1 / steps);
    for (let i = 1; i <= steps; i++) out.push(Math.round((from * Math.pow(r, i)) / 10) * 10);
  };
  seg(600, 3000, 7); // Lv12 = 50시간
  seg(3000, 9000, 8); // Lv20 = 150시간
  seg(9000, 21000, 10); // Lv30 = 350시간
  return out;
}
export const LEVELS = buildLevels(); // index 0 = Lv1
export const MAX_LEVEL = LEVELS.length;

export const STAGE_AT = [1, 5, 12, 20]; // 큰 진화가 일어나는 레벨
const STAGE_NAMES = ['아기 소곤이', '꼬마 소곤이', '안경 소곤이'];

export const BRANCHES = {
  scholar: { name: '학자 소곤이', where: '도서관', desc: '도서관에서 제일 많이 공부했어요' },
  barista: { name: '바리스타 소곤이', where: '카페', desc: '카페에서 제일 많이 공부했어요' },
  ninja: { name: '닌자 소곤이', where: '스터디카페·독서실', desc: '스터디카페·독서실에서 제일 많이 공부했어요' },
  pajama: { name: '파자마 소곤이', where: '집', desc: '집에서 제일 많이 공부했어요' },
};

// 3레벨마다 하나씩
export const ITEMS = [
  { id: 'ribbon', slot: 'neck', name: '빨간 리본', lv: 3 },
  { id: 'beanie', slot: 'head', name: '털모자', lv: 6 },
  { id: 'mint', slot: 'bg', name: '민트 배경', lv: 9 },
  { id: 'headphones', slot: 'head', name: '헤드폰', lv: 12 },
  { id: 'bandana', slot: 'neck', name: '파란 반다나', lv: 15 },
  { id: 'sky', slot: 'bg', name: '하늘 배경', lv: 18 },
  { id: 'flower', slot: 'head', name: '꽃핀', lv: 21 },
  { id: 'lavender', slot: 'bg', name: '라벤더 배경', lv: 24 },
  { id: 'night', slot: 'bg', name: '밤하늘 배경', lv: 27 },
  { id: 'crown', slot: 'head', name: '왕관', lv: 30 },
];
export const SLOTS = { head: '머리', neck: '목', bg: '배경' };

export function levelOf(totalMinutes) {
  let i = 0;
  while (i + 1 < LEVELS.length && totalMinutes >= LEVELS[i + 1]) i++;
  return i + 1;
}
export const stageOfLevel = (lv) => (lv >= 20 ? 4 : lv >= 12 ? 3 : lv >= 5 ? 2 : 1);

// 화면에 쓰는 정보 (예전 stageInfo와 같은 모양 + 레벨)
export function stageInfo(totalMinutes, branch = null) {
  const level = levelOf(totalMinutes);
  const stage = stageOfLevel(level);
  const name = stage === 4 ? BRANCHES[branch]?.name || '최종 진화 소곤이' : STAGE_NAMES[stage - 1];
  const from = LEVELS[level - 1];
  const to = level < MAX_LEVEL ? LEVELS[level] : null;
  const nextStageLv = STAGE_AT.find((l) => l > level) || null;
  return {
    level, stage, name, branch,
    progress: to ? (totalMinutes - from) / (to - from) : 1,
    minutesToNext: to ? to - totalMinutes : 0,
    next: to ? { level: level + 1 } : null,
    nextStage: nextStageLv ? { level: nextStageLv, minutes: LEVELS[nextStageLv - 1] - totalMinutes } : null,
  };
}

// 장소 종류 → 갈래
export function branchOfPlace(place) {
  if (!place) return null;
  if (place.mine) return place.kind === 'home' ? 'pajama' : place.kind === 'school' ? 'scholar' : place.kind === 'academy' ? 'ninja' : null;
  return { library: 'scholar', bookcafe: 'scholar', cafe: 'barista', study: 'ninja' }[place.kind] || null;
}
// 공부 시간 비율 [{ branch, minutes, share }] 큰 순
export function branchMix(sessions, findPlace) {
  const sum = { scholar: 0, barista: 0, ninja: 0, pajama: 0 };
  for (const s of sessions) {
    const b = branchOfPlace(findPlace(s.place_id));
    if (b) sum[b] += s.minutes;
  }
  const total = Object.values(sum).reduce((a, b) => a + b, 0);
  return Object.entries(sum)
    .map(([branch, minutes]) => ({ branch, minutes, share: total ? minutes / total : 0 }))
    .sort((a, b) => b.minutes - a.minutes || (a.branch === 'scholar' ? -1 : 1));
}

// ---- 내 소곤이 모습 (갈래 확정 + 착용 아이템) : 이 기기 저장 ----
const KEY = 'quiet-map-look';
const EMPTY = { branch: null, outfit: {} };
let cache = null;
const subs = new Set();
function read() {
  if (cache) return cache;
  try { cache = { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { cache = EMPTY; }
  return cache;
}
function write(next) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  subs.forEach((f) => f());
}
export const getLook = () => (typeof window === 'undefined' ? EMPTY : read());
export function lockBranch(branch) {
  if (getLook().branch || !branch) return false;
  write({ ...getLook(), branch });
  return true;
}
export function wear(slot, id) {
  const cur = getLook();
  write({ ...cur, outfit: { ...cur.outfit, [slot]: cur.outfit[slot] === id ? null : id } });
}
export function useLook() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getLook, () => EMPTY);
}
export const unlockedItems = (level) => ITEMS.filter((it) => level >= it.lv);
// 다른 기기 기록을 합친 뒤 다시 읽기
export function reloadLook() {
  cache = null;
  subs.forEach((f) => f());
}
