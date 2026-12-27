import View from './View';
import { card, peek } from '../../meta';
import { iga } from '@/lib/noteTime';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const n = await peek('note_view', params.code);
  return n?.from ? card(`${iga(n.from)} 너한테 쪽지를 썼어요`, '뭐라고 썼는지는 1월 1일 0시에 열려요.', `/note/e/${params.code}`, `/og/e/${params.code}`)
    : card('새해에 열리는 쪽지', '1월 1일 0시에 열려요.', `/note/e/${params.code}`);
}
export default function Page({ params }) { return <View code={params.code} />; }
