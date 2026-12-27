// 새해 쪽지 메일 보내기
// POST: 주소를 적은 직후 확인 메일 한 통 / GET: 매일 자정(한국 시간)에 Vercel이 부름
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { createCipheriv, randomBytes, timingSafeEqual } from 'crypto';
import { gzipSync } from 'zlib';
import { COL, compose, due } from '@/lib/noteMail';
import { OPENS } from '@/lib/noteTime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BATCH = 200;       // 한 번에 보내는 최대 수
const DAY_CONFIRM = 300; // 하루 확인 메일 최대 수
const DAY = 86_400_000;
const E = process.env;
const ready = () => E.NEXT_PUBLIC_SUPABASE_URL && E.SUPABASE_SERVICE_ROLE_KEY && E.SMTP_USER && E.SMTP_PASS;
const admin = () => createClient(E.NEXT_PUBLIC_SUPABASE_URL, E.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false }, global: { fetch: (u, o) => fetch(u, { ...o, cache: 'no-store' }) } });
const mailer = () => nodemailer.createTransport({ host: E.SMTP_HOST || 'smtp.gmail.com', port: 465, secure: true, auth: { user: E.SMTP_USER, pass: E.SMTP_PASS }, pool: true, maxConnections: 5 });
const NOTE = 'code, kind, from_name, to_name, body, created_at, refused_at';

async function fill(db, m) {
  if (m.note_id) m.note = (await db.from('notes').select(NOTE).eq('id', m.note_id).single()).data;
  else {
    m.bag = (await db.from('note_bags').select('code, name').eq('id', m.bag_id).single()).data;
    m.letters = (await db.from('notes').select(NOTE).eq('bag_id', m.bag_id).is('refused_at', null).order('created_at').limit(1000)).data || [];
  }
  return m.note || m.bag ? m : null;
}
async function sendOne(db, tx, kind, row) {
  // 먼저 보낸 것으로 표시해서 같은 메일이 두 번 가지 않게 하고, 실패하면 되돌린다
  const { data: got } = await db.from('note_mail').update({ [COL[kind]]: new Date().toISOString() }).eq('token', row.token).is(COL[kind], null).select('token');
  if (!got?.length) return false;
  try {
    const m = await fill(db, row);
    const mail = m && compose(kind, m);
    if (mail) await tx.sendMail({ from: `"소곤이" <${E.SMTP_USER}>`, to: row.email, ...mail });
    return !!mail;
  } catch (e) {
    await db.from('note_mail').update({ [COL[kind]]: null }).eq('token', row.token);
    console.error('note-mail', kind, e?.code || e?.message);
    return false;
  }
}

export async function POST(req) {
  if (!ready()) return Response.json({ sent: false });
  const { token } = await req.json().catch(() => ({}));
  if (!/^[0-9a-f-]{36}$/.test(token || '')) return Response.json({ sent: false }, { status: 400 });
  const db = admin();
  const { count } = await db.from('note_mail').select('token', { count: 'exact', head: true }).gte('confirm_sent_at', new Date(Date.now() - DAY).toISOString());
  if ((count || 0) >= DAY_CONFIRM) return Response.json({ sent: false });
  const { data: row } = await db.from('note_mail').select('*').eq('token', token).is('confirm_sent_at', null).maybeSingle();
  if (!row) return Response.json({ sent: false });
  const tx = mailer();
  const sent = await sendOne(db, tx, 'confirm', row);
  tx.close();
  return Response.json({ sent });
}

const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export async function GET(req) {
  if (!E.CRON_SECRET || !same(req.headers.get('authorization') || '', `Bearer ${E.CRON_SECRET}`)) return new Response('no', { status: 401 });
  if (!ready()) return Response.json({ ok: false, why: 'env' }, { status: 503 });
  const db = admin(); const tx = mailer(); const now = Date.now(); const t0 = now; const out = {};
  let left = BATCH;
  for (const kind of due(now)) {
    const { data: rows, error } = await db.from('note_mail').select('*').is(COL[kind], null).order('agreed_at').limit(left);
    if (error) { tx.close(); return Response.json({ ok: false, why: error.message }, { status: 500 }); }
    out[kind] = 0;
    for (let i = 0; i < rows.length && Date.now() - t0 < 45_000; i += 5) {
      const r = await Promise.all(rows.slice(i, i + 5).map((row) => sendOne(db, tx, kind, row)));
      out[kind] += r.filter(Boolean).length;
    }
    left = Math.max(1, left - rows.length);
  }
  // 매일 암호로 잠근 백업을 운영자 메일로 (열쇠: NOTE_BACKUP_KEY)
  if (E.NOTE_BACKUP_KEY && now < OPENS + 7 * DAY) {
    try { out.backup = await backup(db, tx, now); } catch (e) { out.backup = false; console.error('note-backup', e?.message); }
  }
  // 처리방침에 적은 대로 지우기: 메일 주소는 보낸 뒤 30일(앱 소식을 고른 사람은 2027년 말), 쪽지는 열린 뒤 6개월
  if (now >= OPENS) {
    await db.from('note_mail').delete().lt('opened_sent_at', new Date(now - 30 * DAY).toISOString()).eq('app_news', false);
    if (now >= OPENS + 364 * DAY) await db.from('note_mail').delete().not('token', 'is', null);
    if (now >= OPENS + 182 * DAY) { await db.from('notes').delete().not('id', 'is', null); await db.from('note_bags').delete().not('id', 'is', null); await db.from('note_next').delete().not('user_id', 'is', null); }
  }
  tx.close();
  return Response.json({ ok: true, ...out });
}

async function backup(db, tx, now) {
  const all = {};
  for (const [t, key] of [['note_bags', 'id'], ['notes', 'id'], ['note_mail', 'token'], ['note_blocks', 'bag_id'], ['note_reports', 'id']]) {
    all[t] = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await db.from(t).select('*').order(key).range(i, i + 999);
      if (error) throw error;
      all[t].push(...data);
      if (data.length < 1000) break;
    }
  }
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', Buffer.from(E.NOTE_BACKUP_KEY, 'hex'), iv);
  const body = Buffer.concat([c.update(gzipSync(JSON.stringify(all))), c.final()]);
  const day = new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
  await tx.sendMail({ from: E.SMTP_USER, to: E.SMTP_USER, subject: `[쪽지 백업] ${day} · 쪽지 ${all.notes.length}개`, text: '암호로 잠근 백업이에요. 지우지 마세요. 푸는 법: node scripts/note-backup-open.mjs 파일', attachments: [{ filename: `note-${day}.bak`, content: Buffer.concat([iv, c.getAuthTag(), body]) }] });
  return true;
}
