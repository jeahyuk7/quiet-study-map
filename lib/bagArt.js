// 소곤이 가방 그림 (화면·스토리 이미지·미리보기 이미지가 함께 씀). 값은 정해진 목록에서만 고른다.
import { BAGS } from '@/lib/note';
const K = 'stroke="#1f1712" stroke-linejoin="round" stroke-linecap="round"';
const CHARM = [
  `<g ${K} stroke-width="4" fill="#f0cf7c"><circle cx="159" cy="240" r="10"/><path d="M159 250v22M159 262h9M159 271h8" fill="none"/></g>`,
  `<path d="M159 226l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2z" fill="#f0cf7c" ${K} stroke-width="4"/>`,
  `<path d="M159 268c-22-14-20-34-9-36 5 0 8 3 9 7 1-4 4-7 9-7 11 2 13 22-9 36z" fill="#e8695a" ${K} stroke-width="4"/>`,
  `<g fill="#7fae5e" ${K} stroke-width="4"><path d="M159 250v20" fill="none"/><circle cx="151" cy="239" r="8"/><circle cx="167" cy="239" r="8"/><circle cx="151" cy="253" r="8"/><circle cx="167" cy="253" r="8"/></g>`,
  `<g fill="#f0cf7c" ${K} stroke-width="4"><path d="M143 262c5-6 3-30 16-30s11 24 16 30z"/><circle cx="159" cy="267" r="4"/></g>`,
  `<g fill="#fffaee" ${K} stroke-width="4"><rect x="138" y="234" width="42" height="28" rx="4"/><circle cx="150" cy="247" r="4"/><circle cx="168" cy="247" r="4"/><path d="M147 262l4-6h16l4 6" fill="none"/></g>`,
];
export function bagSvg({ color = 0, charm = 0, out = false }) {
  const [, main, side] = BAGS[color] || BAGS[0];
  const ears = out ? '' : `<path d="M94 160C82 92 98 22 124 14c28 6 54 82 58 146z" fill="#f6d5a0" ${K} stroke-width="5"/><path d="M116 160c-8-56-2-104 10-120 18 22 34 76 37 120z" fill="#e8957a"/><path d="M196 160c4-64 30-140 58-146 26 10 36 78 18 146z" fill="#f6d5a0" ${K} stroke-width="5"/><path d="M215 160c3-44 19-98 37-120 12 18 14 66 4 120z" fill="#e8957a"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 300" width="350" height="300"><ellipse cx="180" cy="288" rx="126" ry="9" fill="#d9c9a5"/><path d="M276 140c42 36 60 84 46 116-8 18-30 20-46 12" fill="none" ${K} stroke-width="19"/><path d="M276 140c42 36 60 84 46 116-8 18-30 20-46 12" fill="none" stroke="${main}" stroke-width="9" stroke-linecap="round"/>${ears}<path d="M250 152l36-16v132l-36 18z" fill="${side}" ${K} stroke-width="5"/><rect x="66" y="152" width="186" height="134" rx="9" fill="${main}" ${K} stroke-width="5"/><path d="M66 206h186" stroke="#1f1712" stroke-width="4"/><path d="M159 206v24" stroke="#1f1712" stroke-width="4"/><rect x="92" y="190" width="26" height="36" rx="5" fill="#f0cf7c" ${K} stroke-width="4"/><rect x="200" y="190" width="26" height="36" rx="5" fill="#f0cf7c" ${K} stroke-width="4"/><path d="M105 200v12M213 200v12" ${K} stroke-width="4"/>${CHARM[charm] || CHARM[0]}</svg>`;
}
export const envSvg = (paper) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 74" width="104" height="74"><rect x="1.5" y="1.5" width="101" height="71" rx="4" fill="${paper}" stroke="#3b2a1e" stroke-width="2.5"/><path d="M3 3l49 39 49-39" fill="none" stroke="#3b2a1e" stroke-width="2.5" stroke-linejoin="round"/><circle cx="52" cy="40" r="9" fill="#b23a28" stroke="#3b2a1e" stroke-width="2"/></svg>`;
// 가방에 꽂힌 자리 (350×372 기준: 왼쪽, 위, 기울기). 앞에 있는 것부터
export const SLOTS = [[28, 144, -24], [236, 134, 20], [76, 64, -9], [160, 50, 8], [6, 96, -34], [240, 74, 30], [118, 12, -3], [196, 6, 14]];

const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const svgImg = (s) => img(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`);
function lines(ctx, text, max) {
  const out = []; let cur = '';
  for (const ch of text) { if (ctx.measureText(cur + ch).width > max && cur) { const cut = cur.lastIndexOf(' '); if (cut > 2) { out.push(cur.slice(0, cut)); cur = cur.slice(cut + 1) + ch; } else { out.push(cur); cur = ch; } } else cur += ch; }
  return [...out, cur];
}
// 인스타 스토리용 이미지 (1080×1920). 위아래 250px는 인스타 버튼 자리라 비워둔다
export async function storyImage({ title, ask, color, charm, papers = [], out }) {
  await Promise.all([document.fonts.load('90px Jua', title + ask), document.fonts.load('40px "Gowun Dodum"', '쪽지')]);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  x.fillStyle = '#f4ead3'; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = 'rgba(59,42,30,.08)'; for (let i = 14; i < 1080; i += 20) for (let j = 14; j < 1920; j += 20) x.fillRect(i, j, 2, 2);
  x.textAlign = 'center'; x.fillStyle = '#3b2a1e'; x.font = '92px Jua';
  title.forEach((t, i) => x.fillText(t, 540, 360 + i * 116));
  x.font = '56px Jua'; const q = lines(x, ask, 700); const h = 70 * q.length + 64;
  x.fillStyle = '#3b2a1e'; x.fillRect(128, 538, 840, h); x.fillStyle = '#fffaee'; x.fillRect(120, 530, 840, h);
  x.lineWidth = 6; x.strokeStyle = '#3b2a1e'; x.strokeRect(120, 530, 840, h);
  x.fillStyle = '#b23a28'; q.forEach((t, i) => x.fillText(t, 540, 530 + 82 + i * 70));
  const S = 2.05, L = 540 - 175 * S, T = 1920 - 330 - 372 * S - 90;
  const list = papers.length ? papers : ['#fffaee', '#f0cf7c', '#bcd9df'];
  for (let i = Math.min(list.length, SLOTS.length) - 1; i >= 0; i--) {
    const [l, t, r] = SLOTS[i]; const e = await svgImg(envSvg(list[i]));
    x.save(); x.translate(L + (l + 52) * S, T + (t + 37) * S); x.rotate((r * Math.PI) / 180); x.drawImage(e, -52 * S, -37 * S, 104 * S, 74 * S); x.restore();
  }
  if (out) x.drawImage(await img('/sogoni/head.webp'), L + 24 * S, T + 18 * S, 276 * S, 229 * S);
  x.drawImage(await svgImg(bagSvg({ color, charm, out })), L, T + 72 * S, 350 * S, 300 * S);
  x.font = '46px "Gowun Dodum"'; x.fillStyle = '#6b5744'; x.fillText('1월 1일 0시에 열려요', 540, 1650);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
