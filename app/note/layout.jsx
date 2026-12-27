import './note.css';
export default function Layout({ children }) {
  return <div className="note-wrap">{children}<footer className="n-foot"><a href="/note">새해 쪽지</a><a href="/">조용한 공부 지도</a><a href="/privacy">개인정보처리방침</a></footer></div>;
}
