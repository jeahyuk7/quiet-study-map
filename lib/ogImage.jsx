// 카톡·인스타 링크 미리보기 그림 (서버에서만 씀). 배경은 assets 의 그림, 이름과 질문만 그때그때 얹는다
import { ImageResponse } from 'next/og';
import { readFile } from 'fs/promises';
import path from 'path';

const BG = ['#23696b', '#b23a28', '#d99a24', '#38507e', '#77578f', '#3b3532'];
const jpg = async (f) => `data:image/jpeg;base64,${(await readFile(path.join(process.cwd(), 'assets', f))).toString('base64')}`;
const font = () => readFile(path.join(process.cwd(), 'assets', 'BlackHanSans.ttf'));

function split(t) {
  if (t.length <= 10) return [t];
  const sp = [...t].map((c, i) => (c === ' ' ? i : -1)).filter((i) => i > 0);
  const k = sp.length ? sp.reduce((a, b) => (Math.abs(b - t.length / 2) < Math.abs(a - t.length / 2) ? b : a)) : Math.ceil(t.length / 2);
  return [t.slice(0, k).trim(), t.slice(k).trim()];
}
async function render(bg, children) {
  return new ImageResponse(
    <div style={{ display: 'flex', width: 1200, height: 630, position: 'relative', fontFamily: 'BH' }}>
      <img src={await jpg(bg)} width="1200" height="630" style={{ position: 'absolute', left: 0, top: 0 }} />
      {children}
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'BH', data: await font(), weight: 400 }], headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } },
  );
}
export function bagImage({ name, ask, color }) {
  const c = BG[color] ? color : 0;
  const ink = c === 2 ? '#2e2119' : '#fffaee';
  const ls = split(ask);
  const a = Math.min(62, (400 / Math.max(...ls.map((l) => l.length))) * 1.2);
  return render(`og-bag-${c}.jpg`, (
    <div style={{ position: 'absolute', left: 58, top: 0, width: 440, height: 600, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', fontSize: Math.min(150, (400 / name.length) * 1.12), lineHeight: 1.1, color: ink, whiteSpace: 'nowrap' }}>{name}</div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 18, padding: '12px 20px 14px', background: ink, color: BG[c], fontSize: a, lineHeight: 1.2 }}>{ls.map((l) => <div key={l} style={{ display: 'flex', whiteSpace: 'nowrap' }}>{l}</div>)}</div>
    </div>
  ));
}
export const noteImage = ({ name }) => render('og-shh.jpg', (
  <div style={{ position: 'absolute', left: 650, top: 70, height: 130, display: 'flex', alignItems: 'flex-end', fontSize: Math.min(120, (500 / name.length) * 1.1), lineHeight: 1.1, color: '#fffaee', whiteSpace: 'nowrap' }}>{name}</div>
));
export const fallback = (req) => Response.redirect(new URL('/og-note-start.jpg', req.url), 302);
