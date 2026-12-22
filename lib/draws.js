// 오늘의 종이뽑기: 공부 안 해도 하루 한 번, 옛날 물건을 하나씩 모은다. 이 기기에 저장(카카오 연결 시 백업).
export const RELICS = {
  tape: { icon: '📼', name: '비디오테이프', line: '다 보면 되감아서 돌려줘야 했대' },
  phone: { icon: '☎️', name: '집 전화', line: '친구 엄마가 받으면 떨렸대' },
  pager: { icon: '📟', name: '삐삐', line: '8282는 빨리빨리라는 뜻이었대' },
  camera: { icon: '📷', name: '필름 카메라', line: '사진 보려면 며칠 기다렸대' },
  card: { icon: '📇', name: '도서 대출 카드', line: '누가 빌렸는지 이름이 남아 있었대' },
  pencil: { icon: '✏️', name: '몽당연필', line: '볼펜 껍데기에 끼워서 끝까지 썼대' },
  lunch: { icon: '🍱', name: '양은 도시락', line: '난로 위에 올려서 데워 먹었대' },
  floppy: { icon: '💾', name: '플로피 디스크', line: '사진 한 장도 겨우 들어갔대' },
  radio: { icon: '📻', name: '라디오', line: '사연이 읽힐까 밤새 기다렸대' },
  letter: { icon: '✉️', name: '손편지', line: '답장 오는 데 일주일이 걸렸대' },
  marble: { icon: '🔮', name: '유리구슬', line: '주머니에서 짤랑짤랑 소리가 났대' },
  clock: { icon: '⏰', name: '태엽 시계', line: '매일 밤 감아줘야 안 멈췄대' },
};
export const RELIC_KEYS = Object.keys(RELICS);
const KEY = 'quiet-map-draws';
const DAY_KEY = 'quiet-map-draw-day';
const today = () => new Date().toLocaleDateString('sv-SE');

export function loadDraws() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
export function drawnToday() {
  try { const d = JSON.parse(localStorage.getItem(DAY_KEY)); return d?.day === today() && RELICS[d.key] ? d.key : null; } catch { return null; }
}
export function drawOne() {
  const done = drawnToday();
  if (done) return { key: done, fresh: false };
  const all = loadDraws();
  const left = RELIC_KEYS.filter((k) => !all[k]);
  const pool = left.length ? left : RELIC_KEYS; // 꽝 없이 새 물건부터
  const key = pool[Math.floor(Math.random() * pool.length)];
  const fresh = !all[key];
  if (fresh) all[key] = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    localStorage.setItem(DAY_KEY, JSON.stringify({ day: today(), key }));
  } catch {}
  return { key, fresh };
}
