import './note.css';
import Foot from '@/components/note/Foot';
export default function Layout({ children }) {
  return <div className="note-wrap">{children}<Foot /></div>;
}
