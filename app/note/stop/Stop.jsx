'use client';
import { useState } from 'react';
import { stopMail } from '@/lib/note';
export default function Stop() {
  const [s, setS] = useState('');
  async function go() {
    const t = new URLSearchParams(location.search).get('t') || '';
    try { await stopMail(t); setS('done'); } catch { setS('err'); }
  }
  return (
    <main className="note"><div className="n-form">
      <h1 className="n-title">{s === 'done' ? '주소를 지웠어요' : '메일을 그만 받을까요?'}</h1>
      <p className="n-sub">{s === 'done' ? '이제 메일을 보내지 않아요.' : '적어둔 메일 주소가 지워져요. 1월 1일에 쪽지도 메일로 가지 않아요.'}</p>
      {s !== 'done' && <button type="button" className="n-btn red" onClick={go}>주소 지우기</button>}
      {s === 'err' && <p className="n-err">지우지 못했어요. 잠시 후 다시 해주세요.</p>}
    </div></main>
  );
}
