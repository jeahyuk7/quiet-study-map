// 느린 편지: 미래의 나에게 쓰는 한 줄. 이 기기에만 저장 (카카오 연결 시 백업에만 포함)
// 정해진 때가 오기 전에는 내용을 보여주지 않는다.
export const LETTER_KEY = 'quiet-map-letters';
const DAY = 86_400_000;

export const WHEN = {
  days30: '30일 뒤',
  exam: '시험 날',
  hours100: '공부 100시간 더 하면',
};

export function loadLetters() {
  try { return JSON.parse(localStorage.getItem(LETTER_KEY)) || []; } catch { return []; }
}
function save(all) {
  try { localStorage.setItem(LETTER_KEY, JSON.stringify(all.slice(0, 300))); } catch {}
  return all;
}

// when: 'days30' | 'exam' (examDate: 'YYYY-MM-DD') | 'hours100' (startMinutes: 지금까지 공부한 분)
export function writeLetter({ text, when, examDate, startMinutes = 0, place = null }) {
  const t = String(text || '').trim().slice(0, 200);
  if (!t) return null;
  const now = Date.now();
  const letter = {
    id: `l_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    text: t,
    when,
    writtenAt: new Date(now).toISOString(),
    place,
    openAt: when === 'days30' ? new Date(now + 30 * DAY).toISOString()
      : when === 'exam' && examDate ? new Date(`${examDate}T00:00:00+09:00`).toISOString()
      : null,
    openMinutes: when === 'hours100' ? startMinutes + 6000 : null,
    openedAt: null,
  };
  save([letter, ...loadLetters()]);
  return letter;
}

export const isReady = (l, totalMinutes, now = Date.now()) =>
  l.openMinutes != null ? totalMinutes >= l.openMinutes : !!l.openAt && now >= Date.parse(l.openAt);

// 아직 안 열어본 도착 편지 (오래된 것부터)
export const arrived = (letters, totalMinutes) =>
  letters.filter((l) => !l.openedAt && isReady(l, totalMinutes)).sort((a, b) => a.writtenAt.localeCompare(b.writtenAt));

export function markOpened(id) {
  return save(loadLetters().map((l) => (l.id === id ? { ...l, openedAt: new Date().toISOString() } : l)));
}

// 봉인된 편지에 보여줄 남은 기간 (내용은 절대 안 보여줌)
export function remainText(l, totalMinutes, now = Date.now()) {
  if (l.openMinutes != null) {
    const h = Math.max(0, Math.ceil((l.openMinutes - totalMinutes) / 60));
    return `공부 ${h}시간 더`;
  }
  const d = Math.max(0, Math.ceil((Date.parse(l.openAt) - now) / DAY));
  return d === 0 ? '오늘 도착' : `D-${d}`;
}

export const fmtDate = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};
