import { peek } from '../../../note/meta';
import { noteImage, fallback } from '@/lib/ogImage';
import { iga } from '@/lib/noteTime';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req, { params }) {
  const n = await peek('note_view', params.code);
  return n?.from ? noteImage({ name: iga(n.from) }) : fallback(req);
}
