// 새해 쪽지 소리. 파일 없이 그때그때 만든다. 사람이 눌렀을 때만 나고, 끌 수 있다
const KEY = 'quiet-map-note-quiet';
export const isQuiet = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setQuiet = (q) => { try { localStorage.setItem(KEY, q ? '1' : '0'); } catch {} };
let ctx;
function thud(c, t, from, to, len, vol) {
  const o = c.createOscillator(); const g = c.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * 0.5);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
}
function paper(c, t, len, vol, hz) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = c.createBufferSource(); const f = c.createBiquadFilter(); const g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 0.7; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start(t);
}
const PLAY = {
  seal: (c, t) => { thud(c, t, 240, 80, 0.2, 0.5); paper(c, t, 0.06, 0.5, 2200); }, // 도장: 탁
  open: (c, t) => { thud(c, t, 130, 62, 0.35, 0.6); thud(c, t + 0.24, 150, 48, 0.8, 0.8); paper(c, t + 0.5, 0.35, 0.35, 3200); }, // 두둥, 종이 꺼내기
  book: (c, t) => { thud(c, t, 520, 500, 0.12, 0.25); thud(c, t + 0.1, 780, 760, 0.25, 0.25); }, // 예약: 딩동
};
// 안드로이드는 짧게 진동도 한다. 소리를 못 내도 화면은 그대로 넘어간다
export function play(name) {
  if (isQuiet()) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const go = () => PLAY[name](ctx, ctx.currentTime + 0.02);
    if (ctx.state === 'running') go(); else ctx.resume().then(go).catch(() => {});
    navigator.vibrate?.(name === 'open' ? [40, 160, 90] : 25);
  } catch {}
}
