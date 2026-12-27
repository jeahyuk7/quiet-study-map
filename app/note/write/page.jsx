import Write from './Write';
import { card } from '../meta';
export const metadata = card('새해에 열리는 쪽지 쓰기', '친구나 새해의 나한테 써요. 1월 1일 0시에 열려요.', '/note/write');
export default function Page() { return <Write />; }
