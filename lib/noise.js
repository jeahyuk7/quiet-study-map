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
    excluded: allMeasurements.length - measurements.length,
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
