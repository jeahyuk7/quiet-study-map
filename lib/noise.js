// 소음 단계: 폰마다 마이크 감도가 달라서 정확한 dB 대신 단계로 보여준다
export const LEVELS = [
  { max: 40, label: '도서관급', color: '#2f9e44', desc: '책장 넘기는 소리가 들리는 정도' },
  { max: 55, label: '백색소음', color: '#94b816', desc: '잔잔한 음악·웅성거림, 집중 잘 됨' },
  { max: 70, label: '대화 소리', color: '#f59f00', desc: '옆 테이블 대화가 들림' },
  { max: Infinity, label: '시끄러움', color: '#e03131', desc: '이어폰 없이는 힘듦' },
];

export function levelOf(db) {
  if (db == null) return null;
  return LEVELS.find((l) => db < l.max);
}

export const SLOTS = {
  morning: '평일 오전',
  afternoon: '평일 오후',
  evening: '평일 저녁',
  weekend: '주말',
};

export function slotOf(date) {
  const d = new Date(date);
  const day = d.getDay();
  if (day === 0 || day === 6) return 'weekend';
  const h = d.getHours();
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'afternoon';
  return 'evening';
}

export function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// 꾸준함: 상위 10%와 하위 10% 차이로 판단 (측정 4번 이상일 때만)
export function steadiness(values) {
  if (values.length < 4) return null;
  const s = [...values].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
  const spread = q(0.9) - q(0.1);
  if (spread < 8) return { label: '꾸준함', tone: 'good' };
  if (spread < 15) return { label: '가끔 출렁임', tone: 'mid' };
  return { label: '들쭉날쭉', tone: 'bad' };
}

export const VOTES = { 1: '조용했어요', 2: '보통이었어요', 3: '시끄러웠어요' };
const RECENT_MIN = 30;

// 한 장소의 측정값·투표 → 요약
export function summarize(measurements, votes = []) {
  const bySlot = {};
  for (const key of Object.keys(SLOTS)) {
    const vals = measurements.filter((m) => slotOf(m.measured_at) === key).map((m) => m.db);
    bySlot[key] = { median: median(vals), count: vals.length, steady: steadiness(vals) };
  }
  const all = measurements.map((m) => m.db);
  const latest = measurements.reduce(
    (a, m) => (!a || new Date(m.measured_at) > new Date(a.measured_at) ? m : a),
    null
  );
  let recent = null;
  if (latest) {
    const mins = Math.floor((Date.now() - new Date(latest.measured_at)) / 60000);
    if (mins <= RECENT_MIN) recent = { db: latest.db, minutesAgo: mins };
  }
  const voteCount = { 1: 0, 2: 0, 3: 0 };
  for (const v of votes) voteCount[v.value] = (voteCount[v.value] || 0) + 1;
  return {
    overall: median(all),
    steady: steadiness(all),
    count: measurements.length,
    bySlot,
    recent,
    votes: voteCount,
  };
}

// 목록 정렬용: 방금 측정 > 지금 시간대 > 전체
export function currentDb(summary, slot) {
  if (!summary) return null;
  return summary.recent?.db ?? summary.bySlot[slot]?.median ?? summary.overall;
}

// 마이크 RMS → 대략적인 dB (기기별 보정 전 추정값)
export function rmsToDb(rms) {
  if (rms <= 0) return 20;
  const approx = 20 * Math.log10(rms) + 94; // 대략적인 오프셋
  return Math.max(20, Math.min(110, approx));
}

export function fmtDuration(ms) {
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function fmtMinutes(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}시간 ${m}분` : `${m}분`;
}

// 두 좌표 거리(m)
export function distanceM(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// 이용자 제보로 모으는 편의 정보
export const FACTS = {
  outlet: '🔌 콘센트',
  wifi: '📶 와이파이',
  partition: '🧱 칸막이 자리',
  open24: '🕐 24시간',
  music: '🎵 음악 틀어줌',
  printer: '🖨️ 프린터',
};

// key별 있어요/없어요 집계 → { outlet: { yes, no, verdict: true|false|null } }
export function summarizeFacts(facts) {
  const out = {};
  for (const k of Object.keys(FACTS)) out[k] = { yes: 0, no: 0, verdict: null };
  for (const f of facts) {
    if (!out[f.key]) continue;
    out[f.key][f.value ? 'yes' : 'no'] += 1;
  }
  for (const k of Object.keys(out)) {
    const { yes, no } = out[k];
    if (yes || no) out[k].verdict = yes === no ? null : yes > no;
  }
  return out;
}

export const REVIEW_TAGS = ['집중 잘 됨', '자리 넓음', '깨끗함', '가격 착함', '조명 밝음', '춥거나 더움', '자리 부족'];
