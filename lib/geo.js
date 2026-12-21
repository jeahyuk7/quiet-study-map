import { distanceM } from './noise';

// 측정·타이머: 장소에서 이 거리 안이어야 함 (m)
export const MEASURE_RADIUS = 150;
// 투표·편의 정보·리뷰: 지금 이 거리 안이거나, 최근 방문 인증이 있어야 함
export const VISIT_RADIUS = 200;
export const VISIT_VALID_MS = 24 * 60 * 60 * 1000;
// 실내 GPS 오차는 이만큼까지만 봐줌
const MAX_ACC_ALLOW = 100;

export function getPosition({ timeout = 12000, maximumAge = 5000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(Object.assign(new Error('unsupported'), { code: 'unsupported' }));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy || 0 }),
      (e) => reject(Object.assign(new Error(e.message), { code: e.code === 1 ? 'denied' : 'failed' })),
      { enableHighAccuracy: true, timeout, maximumAge }
    );
  });
}

// { ok, dist, acc, error }
export async function checkNear(place, radius = MEASURE_RADIUS) {
  try {
    const pos = await getPosition();
    const dist = distanceM(pos, place);
    const ok = dist - Math.min(pos.acc, MAX_ACC_ALLOW) <= radius;
    return { ok, dist, acc: pos.acc, pos };
  } catch (e) {
    return { ok: false, error: e.code || 'failed' };
  }
}

export function nearMessage(res, radius = MEASURE_RADIUS) {
  if (res.error === 'denied') return '위치 권한이 필요해요. 브라우저 설정에서 이 사이트의 위치를 허용해 주세요.';
  if (res.error) return '위치를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  const d = res.dist < 1000 ? `${Math.round(res.dist)}m` : `${(res.dist / 1000).toFixed(1)}km`;
  return `이 장소 근처(${radius}m 안)에서만 기록할 수 있어요. 지금 약 ${d} 떨어져 있어요.`;
}

// ---- 방문 인증 (이 기기 기준) ----
const VISIT_KEY = 'quiet-map-visits';
const keyOf = (place) => place.id || `k:${place.kakao_id}`;

function loadVisits() {
  try {
    return JSON.parse(localStorage.getItem(VISIT_KEY)) || {};
  } catch {
    return {};
  }
}
export function markVisit(place) {
  const v = loadVisits();
  v[keyOf(place)] = Date.now();
  if (place.kakao_id) v[`k:${place.kakao_id}`] = Date.now();
  try {
    localStorage.setItem(VISIT_KEY, JSON.stringify(v));
  } catch {}
}
export function visitedRecently(place) {
  const v = loadVisits();
  const at = Math.max(v[keyOf(place)] || 0, place.kakao_id ? v[`k:${place.kakao_id}`] || 0 : 0);
  return Date.now() - at < VISIT_VALID_MS;
}
