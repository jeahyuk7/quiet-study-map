import Bag from './Bag';
import { card, peek } from '../../meta';
import { call } from '@/lib/noteTime';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const b = await peek('note_bag', params.code);
  return b ? card(`${call(b.name)} 가방에 쪽지 넣어줘`, `${b.ask} · 1월 1일 0시에 열려요.`, `/note/b/${b.code}`, `/og-note-${b.color}.jpg`)
    : card('소곤이 가방', '새해에 열리는 쪽지를 넣어주세요.', `/note/b/${params.code}`);
}
export default function Page({ params }) { return <Bag code={params.code} />; }
