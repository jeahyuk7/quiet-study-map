// 새해 쪽지 메일 (서버에서만 씀)
import { iga, kDate, OPENS } from '@/lib/noteTime';

export const SITE = 'https://quiet-study-map.vercel.app';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const line = (s) => esc(s).replace(/\n/g, '<br>');

function wrap({ say, pose = 'mic', body, button, token }) {
  const btn = button ? `<p style="margin:28px 0 0"><a href="${esc(button[1])}" style="display:block;padding:16px;background:#b23a28;color:#fffaee;border:2px solid #3b2a1e;border-radius:8px;text-align:center;text-decoration:none;font-size:18px;font-weight:bold">${esc(button[0])}</a></p>` : '';
  return `<!doctype html><html lang="ko"><body style="margin:0;background:#f4ead3;color:#3b2a1e;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif"><div style="max-width:440px;margin:0 auto;padding:28px 20px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:bottom"><img src="${SITE}/mail/${pose}.png" width="96" height="96" alt="소곤이"></td><td style="vertical-align:middle;padding-left:10px"><div style="padding:10px 14px;border:2px solid #3b2a1e;border-radius:10px;background:#fffaee;font-size:16px;line-height:1.5;font-weight:bold">${line(say)}</div></td></tr></table><div style="margin-top:20px;font-size:16px;line-height:1.7">${body}</div>${btn}<p style="margin:36px 0 0;font-size:13px;line-height:1.7;color:#6b5744">새해 쪽지를 맡길 때 적은 주소로 보냈어요. 그만 받고 주소를 지우려면 <a href="${SITE}/note/stop?t=${token}" style="color:#6b5744">여기</a>를 눌러주세요.</p></div></body></html>`;
}
const paper = (n) => `<div style="margin:0 0 18px;padding:20px;border:2px solid #3b2a1e;border-radius:4px;background:#fffdf6;font-size:18px;line-height:1.9">${line(n.body)}<div style="margin-top:16px;text-align:right;font-size:14px;color:#6b5744">${kDate(n.created_at)}, ${esc(n.from_name)}</div></div>`;

// m: note_mail 행 + note / bag / letters. 보낼 게 없으면 null
export function compose(kind, m) {
  if (m.note?.refused_at) return null; // 돌려보낸 쪽지는 누구한테도 메일을 안 보낸다
  const who = m.note ? (m.role === 'from' ? `${m.note.to_name}한테 쓴 쪽지` : m.note.kind === 'me' ? '내가 나한테 쓴 쪽지' : `${iga(m.note.from_name)} 쓴 쪽지`) : '가방에 든 쪽지';
  const link = m.note ? `${SITE}/note/e/${m.note.code}` : `${SITE}/note/b/${m.bag.code}`;
  if (kind === 'confirm') return { subject: `${who}, 소곤이가 맡았어요`, html: wrap({ token: m.token, pose: 'wrap', say: '새해까지…? 알았어.', button: [m.note ? '봉투 보기' : '내 가방 보기', link], body: `<p style="margin:0">${esc(who)}를 잘 맡았어요. 1월 1일에 이 주소로 ${m.role === 'from' ? '열렸다고 알려줄게요' : '보낼게요'}.</p><p style="margin:12px 0 0">직접 맡긴 적이 없다면 아래에서 주소를 지워주세요.</p>` }) };
  if (kind === 'opened' && m.role === 'from') return { subject: `${m.note.to_name}한테 쓴 쪽지가 열렸어요`, html: wrap({ token: m.token, say: '네가 쓴 거, 열렸어.', body: `<p style="margin:0">${kDate(m.note.created_at)}에 봉한 쪽지예요. 혹시 못 봤을 수도 있으니 ${esc(m.note.to_name)}한테 알려주세요.</p>`, button: [m.note.kind === 'bag' ? '새해 쪽지 보기' : '쪽지 열어서 보내주기', m.note.kind === 'bag' ? `${SITE}/note` : link] }) };
  if (kind === 'opened' && m.note) return m.note.body ? { subject: m.note.kind === 'me' ? '작년의 내가 쓴 쪽지예요' : `${iga(m.note.from_name)} 쓴 쪽지예요`, html: wrap({ token: m.token, say: '무거웠어.\n이제 가져가.', body: paper(m.note) }) } : null;
  if (kind === 'opened') return { subject: '새해예요. 가방이 열렸어요', html: wrap({ token: m.token, say: '무거웠어.\n이제 가져가.', body: m.letters.length ? m.letters.map(paper).join('') : '<p style="margin:0">들어온 쪽지는 없었어요. 새해 복 많이 받으세요. 이건 소곤이가 쓴 거예요.</p>' }) };
  return null;
}

export const COL = { confirm: 'confirm_sent_at', opened: 'opened_sent_at' };
// 지금 보내야 할 메일 종류
export const due = (now) => (now >= OPENS ? ['opened'] : ['confirm']);
