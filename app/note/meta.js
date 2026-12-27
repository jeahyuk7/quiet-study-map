// 카톡·인스타에 링크를 붙였을 때 보이는 제목과 그림
import { supabase } from '@/lib/store';
export async function peek(fn, code) {
  if (!supabase || process.env.NEXT_PUBLIC_NOTE_TRY === '1') return null;
  try { const { data } = await supabase.rpc(fn, { p_code: String(code).slice(0, 40) }); return data; } catch { return null; }
}
export const card = (title, description, url, image = '/og-note-0.jpg') => ({
  title, description, robots: url === '/note' ? undefined : { index: false },
  openGraph: { title, description, url, siteName: '새해 쪽지', locale: 'ko_KR', type: 'website', images: [{ url: image, width: 1200, height: 630, alt: '쪽지가 가득한 소곤이 가방' }] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
});
