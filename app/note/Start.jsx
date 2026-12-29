'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isClosed, myBag } from '@/lib/note';
import Maker from '@/components/note/Maker';
import { Say } from '@/components/note/Kit';


export default function Start() {
  const router = useRouter();
  const [making, setMaking] = useState(false);
  const [mine, setMine] = useState(null);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    setClosed(isClosed());
    const h = () => setMaking(location.hash === '#make');
    h(); window.addEventListener('hashchange', h);
    myBag().then(setMine).catch(() => {});
    return () => window.removeEventListener('hashchange', h);
  }, []);
  if (making && !mine && !closed) return <Maker onDone={(code) => router.push(`/note/b/${code}#new`)} onClose={() => { history.replaceState(null, '', '/note'); setMaking(false); }} />;
  return (
    <main className="note"><div className="n-form">
      <div><img className="n-logo" src="/sogoni/logo.svg" alt="sogoni" width="1250" height="530" /><h1 className="n-title">새해에<br />열리는 쪽지</h1><p className="n-sub">친구가 넣은 쪽지는 소곤이가 들고 다녀요.<br />1월 1일 0시에 다 같이 열려요.</p></div>
      <img className="n-hero" src="/sogoni/word-bag.svg" alt="가방에 숨은 소곤이 귀" width="800" height="684" />
      {closed ? <Say pose="lying">다 나눠줬어. 가방 가벼워.</Say> : (
        <>
          {mine ? <a className="n-btn red" href={`/note/b/${mine}`}>내 가방 보기</a> : <button type="button" className="n-btn red" onClick={() => { history.pushState(null, '', '#make'); setMaking(true); }}>내 가방 만들기</button>}
          <a className="n-btn" href="/note/write">한 장만 쓰기</a>
          <p className="n-small center">12월 31일 밤까지 넣을 수 있어요. 가입은 없어요.</p>
        </>
      )}
      {closed && mine && <a className="n-btn red" href={`/note/b/${mine}`}>내 가방 보기</a>}
    </div></main>
  );
}
