// 새해 쪽지 날짜와 이름 처리 (화면·메일 함께 씀)
// 여는 순간 쓰기도 끝난다. 바꿀 때는 supabase/note.sql 의 note_opens, note_closes 도 같이 바꾸기
export const OPENS = Date.parse('2027-01-01T00:00:00+09:00');
export const CLOSES = OPENS;
const KST = 9 * 3600_000;
export const daysLeft = (now = Date.now()) => Math.max(0, Math.floor((OPENS + KST) / 86_400_000) - Math.floor((now + KST) / 86_400_000));
export const kDate = (iso) => { const d = new Date(Date.parse(iso) + KST); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; };
// 받침: 재혁이 / 지우가, 재혁이 가방 / 지우 가방
const batchim = (s) => { const c = String(s).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
export const iga = (s) => s + (batchim(s) ? '이' : '가');
export const call = (s) => s + (batchim(s) ? '이' : '');
