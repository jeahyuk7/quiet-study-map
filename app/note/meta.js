// 카톡·인스타에 링크를 붙였을 때 보이는 제목과 그림
import { createClient } from '@supabase/supabase-js';
// Next가 응답을 기억해두면 다시 꾸미거나 없앤 가방의 옛 제목이 계속 보여서, 매번 새로 읽는다
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key, { auth: { persistSession: false }, global: { fetch: (u, o) => fetch(u, { ...o, cache: 'no-store' }) } }) : null;
export async function peek(fn, code) {
  if (!supabase || process.env.NEXT_PUBLIC_NOTE_TRY === '1') return null;
  try { const { data } = await supabase.rpc(fn, { p_code: String(code).slice(0, 40) }); return data; } catch { return null; }
}
export const card = (title, description, url, image = '/og-note-0.jpg') => ({
  title, description, robots: url === '/note' ? undefined : { index: false },
  openGraph: { title, description, url, siteName: '새해 쪽지', locale: 'ko_KR', type: 'website', images: [{ url: image, width: 1200, height: 630, alt: '쪽지가 가득한 소곤이 가방' }] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
});
