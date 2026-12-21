// 땅따먹기 대회 설정. ENABLED를 true로 바꾸면 앱에 배너·랭킹이 보여요.
// 상금·기간·인스타 계정은 직접 정해서 고쳐주세요. (?event=preview 로 미리보기 가능)
export const ENABLED = false;

export const EVENT = {
  title: '1월 구월동 땅따먹기 대회',
  start: '2027-01-01T00:00:00+09:00',
  end: '2027-01-31T23:59:59+09:00',
  prize: '1등 1만 원 · 2·3등 5천 원 기프티콘',
  contact: '', // 예: '@sogoni.study' — 당첨자 연락 받을 인스타 계정
  // 대회 구역 (구월동 일대)
  area: { minLat: 37.438, maxLat: 37.462, minLng: 126.688, maxLng: 126.722 },
  rules: [
    '마감 시각 기준 구역 안 땅 칸 수로 순위를 매겨요.',
    '1~3등은 상품 주기 전에 기록을 확인해요. 위치 조작·여러 계정은 제외돼요.',
  ],
};

export function eventState(now = Date.now()) {
  let on = ENABLED;
  try { if (new URLSearchParams(location.search).get('event') === 'preview') on = true; } catch {}
  if (!on) return null;
  const s = Date.parse(EVENT.start);
  const e = Date.parse(EVENT.end);
  const day = 86400_000;
  if (now > e + 7 * day) return null;
  if (now < s) return { phase: 'soon', dday: Math.ceil((s - now) / day) };
  if (now <= e) return { phase: 'live', dday: Math.ceil((e - now) / day) };
  return { phase: 'done', dday: 0 };
}

// 칸 목록 → 사람별 칸 수 랭킹
export function cellRanking(cells) {
  const by = {};
  for (const c of cells) {
    by[c.user_id] ||= { user_id: c.user_id, nickname: c.nickname, color: c.color, cells: 0, score: 0 };
    by[c.user_id].cells += 1;
    by[c.user_id].score += c.score || 0;
  }
  return Object.values(by).sort((a, b) => b.cells - a.cells || b.score - a.score);
}
