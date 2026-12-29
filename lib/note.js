// 새해 쪽지: 서버 함수 호출. 서버가 없으면(체험) 이 기기에만 저장
import { supabase, isDemo as noServer } from '@/lib/store';
import { ensureUser } from '@/lib/social';
import { CLOSES, OPENS } from '@/lib/noteTime';

export const isTry = noServer || process.env.NEXT_PUBLIC_NOTE_TRY === '1';

export const hasMail = isTry || process.env.NEXT_PUBLIC_NOTE_MAIL === '1';

export const PAPERS = [['분홍색', '#f0c3b8'], ['하늘색', '#bcd9df'], ['겨자색', '#f0cf7c'], ['연두색', '#cfdcae'], ['크림색', '#fffaee']];
export const STAMPS = [['팔짱 낀 소곤이', '/sogoni/crossed.webp'], ['가방에 숨은 소곤이', '/sogoni/bag.webp'], ['마이크 든 소곤이', '/sogoni/mic.webp'], ['귀로 몸을 감싼 소곤이', '/sogoni/wrap.webp']];
export const WORDS = ['비밀', '울지 말 것', '별거 아님'];
export const BAGS = [['청록색', '#23696b', '#1b5557'], ['빨간색', '#b23a28', '#8c2a1b'], ['겨자색', '#d99a24', '#b37b14'], ['남색', '#38507e', '#2a3d63'], ['보라색', '#77578f', '#5c4170'], ['검정색', '#3b3532', '#292422']];
export const CHARMS = ['열쇠', '별', '하트', '네잎클로버', '방울', '카세트'];
export const ASKS = ['나한테 하고 싶었던 말', '내년의 나는 어떨 것 같아?', '올해 나 어땠어?', '우리 언제 제일 웃겼지?', '사과할 거 있으면 지금 해'];

const ERR = {
  note_bad_words: '욕이나 링크는 소곤이가 안 받아줘요. 고쳐서 다시 해주세요.',
  note_phone: '전화번호는 빼주세요. 봉투 링크는 여러 사람이 볼 수 있어요.',
  note_closed: '쪽지가 벌써 다 열려서 이제 못 넣어요.',
  note_gone: '없어진 쪽지예요.',
  note_blocked: '이 가방에는 쪽지를 넣을 수 없어요.',
  note_full: '가방이 꽉 찼어요.',
  note_email: '이메일을 다시 확인해 주세요.',
  too_fast: '너무 빨라요. 조금 이따가 다시 해주세요.',
  daily_limit: '오늘은 더 등록할 수 없어요.',
  not_owner: '이 기기에서는 할 수 없어요.',
};
export const isCare = (e) => String(e?.message || e).includes('note_care');
export function noteErr(e) {
  const m = String(e?.message || e || '');
  const k = Object.keys(ERR).find((x) => m.includes(x));
  return k ? ERR[k] : '연결이 불안정해요. 잠시 후 다시 해주세요.';
}

export function now() {
  if (isTry && typeof location !== 'undefined') {
    const t = Date.parse(new URLSearchParams(location.search).get('now') || '');
    if (t) return t;
  }
  return Date.now();
}
export const isClosed = () => now() >= CLOSES;
export const isOpen = () => now() >= OPENS;

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}
const signed = async (name, args) => { await ensureUser(); return rpc(name, args); };

// ---- 체험 저장소 ----
const KEY = 'quiet-map-note-try';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { bag: null, notes: [], mail: [] }; } catch { return { bag: null, notes: [], mail: [] }; } };
const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} };
const rid = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
const CHECK = [
  [/(시발|씨발|ㅅㅂ|병신|ㅂㅅ|좆|개새|섹스|fuck|https?:\/\/|www\.|\.com|\.kr)/i, 'note_bad_words'],
  [/01[016789][ .-]?\d{3,4}[ .-]?\d{4}/, 'note_phone'],
  [/(죽고\s*싶|죽어\s*버리|자살|자해|살기\s*싫|살고\s*싶지\s*않|사라지고\s*싶|유서|목숨을\s*끊)/, 'note_care'],
];
export function checkText(t) { for (const [re, code] of CHECK) if (re.test(t)) throw new Error(code); }

export async function myBag() {
  if (isTry) return load().bag?.code || null;
  const { data } = await supabase.auth.getSession();
  return (data.session && await rpc('note_my_bag')) || Object.keys(keys())[0] || null;
}
export async function makeBag({ name, color, charm, ask }) {
  checkText(name); checkText(ask);
  if (!isTry) return signed('note_make_bag', { p_name: name, p_color: color, p_charm: charm, p_ask: ask });
  const d = load();
  d.bag = { code: d.bag?.code || rid(), name: name.trim(), color, charm, ask: ask.trim() }; save(d);
  return d.bag.code;
}
// 체험 모드의 가짜 친구: 봉투를 눌렀을 때 답장 흐름을 해볼 수 있게
const PAL = { code: 'try-friend', name: '지우', color: 4, charm: 2, ask: '올해 나 어땠어?' };
const PAL_NOTE = { from: '지우', paper: 1, stamp: 2, word: 1, first: '너', reply: PAL.code };
// 가방 열쇠: 다른 브라우저에서도 내 가방으로 열리게
const KEYS = 'quiet-map-note-keys';
const keys = () => { try { return JSON.parse(localStorage.getItem(KEYS)) || {}; } catch { return {}; } };
export async function myKey() { return isTry ? `try-${load().bag?.code}` : signed('note_my_key'); }
export const keyLink = (key) => `${location.origin}/note/k#${key}`;
export async function openKey(key) {
  const code = isTry ? (`try-${load().bag?.code}` === key ? load().bag.code : null) : (await rpc('note_by_key', { p_key: key }))?.code;
  if (code) { try { localStorage.setItem(KEYS, JSON.stringify({ ...keys(), [code]: key })); } catch {} }
  return code || null;
}
export async function getBag(code) {
  if (!isTry) {
    const bag = await rpc('note_bag', { p_code: code });
    const key = keys()[code];
    if (!bag && key) { const k = keys(); delete k[code]; try { localStorage.setItem(KEYS, JSON.stringify(k)); } catch {} } // 없앤 가방의 열쇠는 버린다
    if (!bag || bag.mine || !key) return bag;
    const own = await rpc('note_by_key', { p_key: key });
    return own ? { ...own, byKey: true } : bag;
  }
  const d = load();
  if (code === PAL.code) return { ...PAL, mine: false, out: false, letters: d.notes.filter((n) => n.bag === code) };
  if (d.bag?.code !== code) return null;
  const mine = new URLSearchParams(location.search).get('as') !== 'friend';
  const back = d.notes.some((n) => n.bag === PAL.code);
  const own = d.notes.filter((n) => n.bag === code).map((n) => ({ ...n, id: n.code, body: mine && isOpen() ? n.body : null }));
  const pal = d.palGone ? [] : [{ ...PAL_NOTE, id: 'pal', replied: back, first: back ? PAL_NOTE.first : null, reply: mine ? PAL.code : null, body: mine && isOpen() ? '너 그때 웃긴 했는데 사실 좀 부러웠어.' : null, at: new Date().toISOString() }];
  return { ...d.bag, mine, out: own.length >= 2, mailed: d.mail.some((m) => m.bag === code), letters: [...own, ...pal].slice(0, 8) };
}
export async function writeNote({ kind, bag = null, to, from, body, paper, stamp, word }) {
  checkText(`${to || ''} ${from}`); checkText(body);
  if (!isTry) return signed('note_write', { p_kind: kind, p_bag: bag, p_to: to || from, p_from: from, p_body: body, p_paper: paper, p_stamp: stamp, p_word: word });
  if (isClosed()) throw new Error('note_closed');
  const d = load();
  const n = { code: rid(), kind, bag, from: from.trim(), to: kind === 'bag' ? (bag === PAL.code ? PAL.name : d.bag.name) : kind === 'me' ? from.trim() : to.trim(), body: body.trim(), paper, stamp, word, at: new Date().toISOString() };
  d.notes.unshift(n); save(d);
  return n.code;
}
export async function getNote(code) {
  if (!isTry) return rpc('note_view', { p_code: code });
  const n = load().notes.find((x) => x.code === code);
  if (!n) return null;
  if (n.refused) return { refused: true };
  return { ...n, mine: new URLSearchParams(location.search).get('as') !== 'friend', body: isOpen() ? n.body : null };
}
export async function refuseNote(code, report) {
  if (!isTry) return rpc('note_refuse', { p_code: code, p_report: report });
  const d = load(); d.notes = d.notes.map((n) => (n.code === code ? { ...n, refused: true, body: null } : n)); save(d);
}
export async function removeFromBag(id, report) {
  if (!isTry) return signed('note_bag_remove', { p_note: id, p_report: report });
  const d = load(); if (id === 'pal') d.palGone = true; d.notes = d.notes.filter((n) => n.code !== id); save(d);
}
export async function deleteNote(code) {
  if (!isTry) return signed('note_delete', { p_code: code });
  const d = load(); d.notes = d.notes.filter((n) => n.code !== code); save(d);
}
export async function deleteBag() {
  if (!isTry) return signed('note_delete_bag');
  const d = load(); d.notes = d.notes.filter((n) => n.bag !== d.bag?.code); d.bag = null; save(d);
}
export async function addMail({ bag = null, code = null, role, email, news }) {
  if (!/^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/.test(email.trim())) throw new Error('note_email');
  if (isTry) { const d = load(); d.mail.push({ bag, code, role }); save(d); return { token: rid(), sent: false }; }
  const token = await signed('note_add_mail', { p_bag: bag, p_code: code, p_role: role, p_email: email, p_news: news });
  // 맡았다는 확인 메일. 실패해도 매일 도는 작업이 다시 보냄
  const sent = await fetch('/api/note-mail', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) })
    .then((r) => r.json()).then((r) => !!r.sent).catch(() => false);
  return { token, sent };
}
// 다음 가방 예약 (돈은 안 받음)
export const NEXT_DAYS = ['졸업식', '생일', '전역', '기념일'];
export const NEXT_PRICE = '1,900원';
export async function sawNext(place) {
  if (isTry) return load().next ?? null;
  const { data } = await supabase.auth.getSession();
  return data.session ? rpc('note_next_seen', { p_place: place }) : null;
}
export async function bookNext(place, day) {
  if (isTry) { const d = load(); d.next = day; save(d); return; }
  await signed('note_next_book', { p_place: place, p_day: day });
}
// 한 번 꺼낸 쪽지는 다시 들어왔을 때 바로 보여준다
const TAKEN = 'quiet-map-note-taken';
const taken = () => { try { return JSON.parse(localStorage.getItem(TAKEN)) || []; } catch { return []; } };
export const isTaken = (code) => taken().includes(code);
export const setTaken = (code) => { try { localStorage.setItem(TAKEN, JSON.stringify([...new Set([...taken(), code])])); } catch {} };

export const beTester = (token) => (isTry ? Promise.resolve() : rpc('note_tester', { p_token: token }));
export const stopMail = (token) => (isTry ? Promise.resolve() : rpc('note_stop_mail', { p_token: token }));

const NAME = 'quiet-map-note-name';
export const myName = () => { try { return localStorage.getItem(NAME) || ''; } catch { return ''; } };
export const rememberName = (n) => { try { localStorage.setItem(NAME, n.trim()); } catch {} };
export async function share(title, url, copy = url) {
  if (navigator.share) {
    try { await navigator.share({ title, text: title, url }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return null; }
  }
  try { await navigator.clipboard.writeText(copy); return 'copied'; } catch { return 'manual'; }
}
