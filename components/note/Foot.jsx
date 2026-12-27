'use client';

import { useEffect, useState } from 'react';
import { isQuiet, play, setQuiet } from '@/lib/noteSound';

export default function Foot() {
  const [quiet, setQ] = useState(false);
  useEffect(() => setQ(isQuiet()), []);
  return (
    <footer className="n-foot"><a href="/note">새해 쪽지</a><a href="/">조용한 공부 지도</a><a href="/privacy">개인정보처리방침</a>
      <button type="button" onClick={() => { setQuiet(!quiet); setQ(!quiet); if (quiet) play('seal'); }}>{quiet ? '소리 켜기' : '소리 끄기'}</button></footer>
  );
}
