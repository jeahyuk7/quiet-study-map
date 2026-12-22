// 소음 단계: 폰마다 마이크 감도가 달라서 정확한 dB 대신 단계로 보여준다
export const LEVELS = [
  { max: 40, label: '아주 조용', color: '#2f9e44', desc: '도서관처럼 책장 넘기는 소리가 들리는 정도' },
  { max: 55, label: '조용', color: '#94b816', desc: '잔잔하게 웅성거리는 정도, 집중하기 좋음' },
  { max: 70, label: '조금 시끄러움', color: '#f59f00', desc: '옆 테이블 소리가 또렷하게 들리는 정도' },
  { max: Infinity, label: '시끄러움', color: '#e03131', desc: '이어폰 없이는 집중하기 힘든 정도' },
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

// 측정 후 이용자가 고르는 주된 소리. transient(잠깐 튄 소리)는 평소 소음 계산에서 뺀다.
export const SOUNDS = {
  quiet: '🤫 거의 무음',
  machine: '🌀 기계·에어컨',
  music: '🎵 음악',
  talk: '🗣️ 대화',
  transient: '⚡ 잠깐 튄 소리',
};

// 10초 측정 중 "갑자기 튄 소리" 횟수: 중앙값보다 10dB 넘게 커진 순간을 한 번으로 셈
export function countSpikes(samples) {
  if (samples.length < 5) return 0;
  const base = median(samples);
  let n = 0;
  let on = false;
  for (const v of samples) {
    if (v > base + 10) {
      if (!on) { n += 1; on = true; }
    } else if (v < base + 5) {
      on = false;
    }
  }
  return n;
}

function spikeLabel(avg) {
  if (avg == null) return null;
  if (avg < 0.5) return { label: '튀는 소리 거의 없음', tone: 'good' };
  if (avg < 2) return { label: '가끔 튀는 소리', tone: 'mid' };
  return { label: '튀는 소리 잦음', tone: 'bad' };
}
const RECENT_MIN = 30;

// 한 장소의 측정값·투표 → 요약
export function summarize(allMeasurements, votes = []) {
  const measurements = allMeasurements.filter((m) => m.sound !== 'transient');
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
  // 주로 들리는 소리 (이용자가 고른 것 중 가장 많은 것)
  const soundCount = {};
  for (const m of measurements) if (m.sound) soundCount[m.sound] = (soundCount[m.sound] || 0) + 1;
  const topSound = Object.entries(soundCount).sort((a, b) => b[1] - a[1])[0] || null;
  const spikeVals = measurements.filter((m) => m.spikes != null).map((m) => m.spikes);
  const spikes = spikeLabel(spikeVals.length ? spikeVals.reduce((a, b) => a + b, 0) / spikeVals.length : null);

  const voteCount = { 1: 0, 2: 0, 3: 0 };
  for (const v of votes) voteCount[v.value] = (voteCount[v.value] || 0) + 1;
  return {
    overall: median(all),
    steady: steadiness(all),
    count: measurements.length,
    bySlot,
    recent,
    votes: voteCount,
    sound: topSound ? { key: topSound[0], count: topSound[1], total: Object.values(soundCount).reduce((a, b) => a + b, 0) } : null,
    spikes,
    spikesAvg: spikeVals.length ? spikeVals.reduce((a, b) => a + b, 0) / spikeVals.length : null,
    soundShare: Object.fromEntries(Object.entries(soundCount).map(([k, n]) => [k, n / Math.max(1, Object.values(soundCount).reduce((a, b) => a + b, 0))])),
    excluded: allMeasurements.length - measurements.length,
  };
}

// ---- 집중 점수 (0~100) ----
// 폰마다 dB가 다르게 나오니 dB는 출발점일 뿐. 대화·음악·튀는 소리는 크게 깎고,
// 에어컨 같은 일정한 소리는 조금만 깎고, 다녀온 사람들 투표를 섞는다.
export const FOCUS_BANDS = [
  { min: 80, label: '집중 최고', color: '#2f9e44' },
  { min: 60, label: '집중 좋음', color: '#94b816' },
  { min: 40, label: '집중 보통', color: '#f59f00' },
  { min: -1, label: '집중 어려움', color: '#e03131' },
];
export const focusBand = (score) => (score == null ? null : FOCUS_BANDS.find((b) => score >= b.min));

const DB_PTS = [[35, 100], [50, 80], [60, 55], [70, 30], [80, 5]];
export function dbScore(d) {
  if (d == null) return null;
  if (d <= DB_PTS[0][0]) return 100;
  for (let i = 1; i < DB_PTS.length; i++) {
    const [x0, y0] = DB_PTS[i - 1];
    const [x1, y1] = DB_PTS[i];
    if (d <= x1) return y0 + ((d - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 0;
}
const clamp = (v) => Math.max(0, Math.min(100, v));

// 같은 장소의 소리 성격(대화·음악·튀는 소리·출렁임)만큼 깎는 점수
function penalty(summary) {
  if (!summary) return 0;
  const sh = summary.soundShare || {};
  let p = 22 * (sh.talk || 0) + 14 * (sh.music || 0) + 3 * (sh.machine || 0) - 5 * (sh.quiet || 0);
  if (summary.spikesAvg != null) p += Math.min(18, summary.spikesAvg * 6);
  if (summary.steady?.tone === 'bad') p += 6;
  else if (summary.steady?.tone === 'mid') p += 2;
  return p;
}
function voteScore(votes) {
  const n = (votes?.[1] || 0) + (votes?.[2] || 0) + (votes?.[3] || 0);
  if (!n) return null;
  const avg = (votes[1] * 1 + votes[2] * 2 + votes[3] * 3) / n;
  return { score: 100 - (avg - 1) * 45, n };
}

// db를 직접 주면 그 값 기준(시간대별 점수 등), 아니면 지금 시간대 기준
export function focusScore(summary, slot, db) {
  if (!summary) return null;
  const d = db !== undefined ? db : currentDb(summary, slot);
  const base = dbScore(d);
  const vs = voteScore(summary.votes);
  if (base == null && !vs) return null;
  const n = evidenceCount(summary);
  // 기록이 적으면 중간(60점) 쪽으로 당김: 1개 70%, 2개 85%, 3개 이상 그대로
  const k = Math.min(1, 0.55 + 0.15 * n);
  const shrink = (v) => 60 + (v - 60) * k;
  if (base == null) return Math.round(clamp(shrink(vs.score)));
  const measured = clamp(shrink(clamp(base - penalty(summary))));
  if (!vs) return Math.round(measured);
  const w = Math.min(0.4, vs.n * 0.08); // 투표 5개면 40%까지
  return Math.round(clamp((1 - w) * measured + w * vs.score));
}

// 측정 + 투표 개수 (적으면 점수가 대략적)
// 아직 아무도 안 잰 곳에 깔아두는 예상 점수 (종류별 보통 수준). 실제 점수와 섞이지 않게 화면에선 '예상'으로 표시
export const EXPECTED = { library: 78, study: 76, bookcafe: 62, cafe: 42, etc: 50 };
export const expectedScore = (kind) => EXPECTED[kind] ?? 50;
// 정렬용: 예상 점수는 실제 점수보다 살짝 뒤로
export const sortScore = (score, kind) => (score != null ? score : expectedScore(kind) - 5);

export function evidenceCount(summary) {
  if (!summary) return 0;
  const v = summary.votes || {};
  return (summary.count || 0) + (v[1] || 0) + (v[2] || 0) + (v[3] || 0);
}
export const isRough = (summary) => evidenceCount(summary) < 3;

// 근처(기본 1.5km) 장소 중 순위
export function localRank(placeId, places, scores, radius = 1500) {
  const me = places.find((p) => p.id === placeId);
  if (!me || scores[placeId] == null) return null;
  const near = places.filter((p) => scores[p.id] != null && distanceM(me, p) <= radius);
  if (near.length < 3) return null;
  const sorted = near.map((p) => scores[p.id]).sort((a, b) => b - a);
  const rank = sorted.indexOf(scores[placeId]) + 1;
  return { rank, total: near.length, top: Math.max(1, Math.round((rank / near.length) * 100)) };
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
  return h ? (m ? `${h}시간 ${m}분` : `${h}시간`) : `${m}분`;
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

export const MOOD_TAG = '분위기 좋음';
export const REVIEW_TAGS = ['집중 잘 됨', MOOD_TAG, '카공하기 좋음', '오래 있어도 눈치 안 보임', '음악 잔잔함', '자리 넓음', '깨끗함', '가격 착함', '조명 밝음', '춥거나 더움', '자리 부족'];

// ---- 내 공부 분석 ----
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };

// 연속 공부일: 하루 10분 이상 공부한 날이 오늘(또는 어제)부터 며칠 이어졌는지
export function streakOf(sessions) {
  const perDay = {};
  for (const s of sessions) perDay[dayKey(s.start)] = (perDay[dayKey(s.start)] || 0) + s.minutes;
  const ok = (d) => (perDay[dayKey(d)] || 0) >= 10;
  const d = new Date();
  if (!ok(d)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (ok(d)) { n += 1; d.setDate(d.getDate() - 1); }
  return { days: n, todayDone: ok(new Date()) };
}

// 집중 평가(1~3)가 남은 공부로 나에게 맞는 조건 찾기
export function focusInsights(sessions, soundOfPlace = () => null) {
  const rated = sessions.filter((s) => s.focus);
  if (rated.length < 3) return { ready: false, need: 3 - rated.length };
  const group = (keyFn) => {
    const g = {};
    for (const s of rated) {
      const k = keyFn(s);
      if (k == null) continue;
      g[k] ||= { key: k, w: 0, sum: 0, n: 0, minutes: 0 };
      g[k].w += s.minutes; g[k].sum += s.focus * s.minutes; g[k].n += 1; g[k].minutes += s.minutes;
    }
    return Object.values(g).map((x) => ({ ...x, score: x.sum / x.w })).sort((a, b) => b.score - a.score || b.minutes - a.minutes);
  };
  const byLevel = group((s) => levelOf(s.median_db)?.label ?? null);
  const bySound = group((s) => soundOfPlace(s.place_id));
  const byPlace = group((s) => s.place_id).map((x) => ({ ...x, name: rated.find((s) => s.place_id === x.key)?.place_name }));
  const awayHurts = (() => {
    const a = rated.filter((s) => s.away_count > 0); const b = rated.filter((s) => !s.away_count);
    if (a.length < 2 || b.length < 2) return null;
    const avg = (l) => l.reduce((x, s) => x + s.focus, 0) / l.length;
    return avg(b) - avg(a) >= 0.4;
  })();
  return { ready: true, count: rated.length, level: byLevel[0] || null, sound: bySound[0] || null, places: byPlace.slice(0, 3), awayHurts };
}
