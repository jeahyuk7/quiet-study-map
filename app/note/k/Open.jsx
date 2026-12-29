'use client';

import { useCallback, useEffect, useState } from 'react';
import { openKey } from '@/lib/note';
import { Say } from '@/components/note/Kit';

// 열쇠는 # 뒤에 있어서 서버나 방문 기록으로 안 넘어간다
export default function Open() {
  const [state, setState] = useState('load');
  const go = useCallback(async () => {
    setState('load');
    try { const code = await openKey(location.hash.slice(1)); if (code) location.replace(`/note/b/${code}`); else setState('none'); } catch { setState('err'); }
  }, []);
  useEffect(() => { go(); }, [go]);
  if (state === 'load') return <main className="note"><p className="n-sub">가방 여는 중…</p></main>;
  if (state === 'err') return <main className="note"><h1 className="n-title">연결이 불안정해요</h1><button className="n-btn" onClick={go}>다시 열기</button></main>;
  return <main className="note"><h1 className="n-title">맞는 가방이 없어요</h1><Say pose="lying">링크가 잘렸나 봐. 처음부터 끝까지 복사해.</Say><a className="n-btn red" href="/note">첫 화면으로 가기</a></main>;
}
