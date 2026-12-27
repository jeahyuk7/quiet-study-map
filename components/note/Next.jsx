'use client';

// 쪽지를 다 읽은 뒤: 다음 가방 예약. 지금은 돈을 받지 않고, 어떤 날을 원하는지와 몇 명인지만 본다
import { useEffect, useState } from 'react';
import { NEXT_DAYS, NEXT_PRICE, bookNext, noteErr, sawNext } from '@/lib/note';
import { play } from '@/lib/noteSound';

export default function Next({ from }) {
  const [day, setDay] = useState(0);
  const [got, setGot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { sawNext(from).then((d) => { if (d !== null && d !== undefined) { setDay(d); setGot(d); } }).catch(() => {}); }, [from]);
  async function go(d) {
    setBusy(true); setErr('');
    try { await bookNext(from, d); setGot(d); if (d !== null) play('book'); } catch (x) { setErr(noteErr(x)); }
    setBusy(false);
  }
  if (got !== null) {
    return (
      <section className="n-card n-next">
        <h2>{NEXT_DAYS[got]} 가방, 예약했어요</h2>
        <p>만들어지면 소곤이 인스타에 제일 먼저 올릴게요. 돈은 그때 보고 정하면 돼요.</p>
        <a className="n-btn yellow" href="https://www.instagram.com/sogoni_map/" target="_blank" rel="noreferrer">sogoni_map 팔로우하기</a>
        <button type="button" className="n-link" disabled={busy} onClick={() => go(null)}>예약 취소하기</button>
        <p className="n-err" aria-live="polite">{err}</p>
      </section>
    );
  }
  return (
    <section className="n-card n-next">
      <h2>다음 가방은 언제 열까요?</h2>
      <p>고른 날 0시에 열리고, 받은 쪽지를 모아 그림 한 장으로 남겨줘요.</p>
      <div className="n-chips" role="group" aria-label="다음 가방이 열리는 날">{NEXT_DAYS.map((d, i) => <button key={d} type="button" aria-pressed={day === i} onClick={() => setDay(i)}>{d}</button>)}</div>
      <div className="n-price"><b>{NEXT_PRICE}</b><span>예상 가격이에요. 지금은 돈을 안 받아요.</span></div>
      <button type="button" className="n-btn red" disabled={busy} onClick={() => go(day)}>{NEXT_DAYS[day]} 가방 예약하기</button>
      <p className="n-small center">예약이 모이면 만들어요. 친구가 쪽지 넣는 건 무료예요.</p>
      <p className="n-err" aria-live="polite">{err}</p>
    </section>
  );
}
