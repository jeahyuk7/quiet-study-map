// 영업 상태·가격·예약. 영업시간은 이용자 제보라 "제보 기준"으로만 보여준다.
const DAY = 1440;
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
export const DAY_NAMES = DAYS;

// 폰 시간대와 상관없이 한국 시각
function kst(now = Date.now()) {
  const d = new Date(now + 9 * 3600_000);
  return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export const hhmm = (m) => `${String(Math.floor((m % DAY) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const won = (n) => `${Number(n).toLocaleString('ko-KR')}원`;

// 장소별 가장 최근 제보 하나
export function latestInfo(rows = []) {
  const out = {};
  for (const r of rows) if (!out[r.place_id] || r.created_at > out[r.place_id].created_at) out[r.place_id] = r;
  return out;
}

// → { state: open|soon|closed|unknown, text }
export function openStatus(info, open24, now = Date.now()) {
  if (info?.is24 || (open24 && info?.open_min == null)) return { state: 'open', text: '24시간 열려 있어요' };
  if (!info || info.open_min == null) return { state: 'unknown', text: '영업시간을 아직 몰라요' };
  const { day, min } = kst(now);
  const o = info.open_min;
  const over = info.close_min <= o; // 새벽까지 영업
  const c = over ? info.close_min + DAY : info.close_min;
  const off = (d) => (info.closed_days || []).includes((d + 7) % 7);
  const openNow = (end) => (end - min <= 60
    ? { state: 'soon', text: `곧 닫아요 · ${hhmm(end)}까지` }
    : { state: 'open', text: `지금 열려 있어요 · ${hhmm(end)}까지` });
  // 어제 연 가게가 새벽까지 하는 중
  if (over && !off(day - 1) && min < info.close_min) return openNow(info.close_min);
  if (!off(day) && min >= o && min < c) return openNow(c);
  if (!off(day) && min < o) return { state: 'closed', text: `아직 이곳은 열지 않았어요!! ${hhmm(o)}에 열어요` };
  for (let i = 1; i <= 7; i++) {
    if (off(day + i)) continue;
    const when = i === 1 ? '내일' : `${DAYS[(day + i) % 7]}요일`;
    return { state: 'closed', text: `${off(day) ? '오늘은 쉬는 날이에요' : '오늘은 문을 닫았어요'} · ${when} ${hhmm(o)}에 열어요` };
  }
  return { state: 'unknown', text: '영업시간을 아직 몰라요' };
}

// 카카오 운영정책: 카카오 검색 결과(상호·주소)로 다른 지도 서비스에 연결하면 안 된다.
// 그래서 네이버 링크는 사람이 직접 적은 '예약 페이지' 주소만 받는다.
export const bookingOk = (u) => /^https:\/\/(m\.)?booking\.naver\.com\//.test(u);
