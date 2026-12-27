import { peek } from '../../../note/meta';
import { bagImage, fallback } from '@/lib/ogImage';
import { call } from '@/lib/noteTime';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req, { params }) {
  const b = await peek('note_bag', params.code);
  return b ? bagImage({ name: call(b.name), ask: b.ask, color: b.color }) : fallback(req);
}
