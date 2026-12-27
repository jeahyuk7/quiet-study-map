'use client';

// 내 가방 꾸미기: 이름 · 물어볼 말 · 색 · 키링
import { useEffect, useState } from 'react';
import { ASKS, BAGS, CHARMS, isCare, makeBag, myName, noteErr, rememberName } from '@/lib/note';
import { bagSvg } from '@/lib/bagArt';
import { call } from '@/lib/noteTime';
import { BagArt, Care } from './Kit';

export default function Maker({ bag, onDone, onClose }) {
  const [name, setName] = useState(bag?.name || '');
  const [ask, setAsk] = useState(bag?.ask || ASKS[0]);
  const [color, setColor] = useState(bag?.color ?? 0);
  const [charm, setCharm] = useState(bag?.charm ?? 0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [care, setCare] = useState(false);
  useEffect(() => { if (!bag) setName(myName()); window.scrollTo(0, 0); }, [bag]);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) { setErr('이름을 적어주세요. 친구들이 알아볼 수 있게요.'); return; }
    if (!ask.trim()) { setErr('친구들한테 물어볼 말을 골라주세요.'); return; }
    setBusy(true); setErr('');
    try { rememberName(name); await onDone(await makeBag({ name, color, charm, ask })); } catch (x) { if (isCare(x)) setCare(true); else setErr(noteErr(x)); setBusy(false); }
  }
  if (care) return <Care onBack={() => setCare(false)} />;
  return (
    <main className="note"><form className="n-form" onSubmit={submit}>
      <div className="n-preview">
        <h1 className="n-title">{name.trim() ? <>{call(name.trim())} 가방에<br />쪽지 넣어줘</> : <>내 가방에<br />쪽지 넣어줘</>}</h1>
        <p className="n-ask">{ask || '물어볼 말'}</p>
        <BagArt color={color} charm={charm} />
      </div>
      <fieldset><legend>이름</legend><input aria-label="내 이름" placeholder="친구들이 부르는 이름" maxLength={8} value={name} onChange={(e) => setName(e.target.value)} /></fieldset>
      <fieldset><legend>친구들한테 물어볼 말</legend>
        <div className="n-chips">{ASKS.map((a) => <button key={a} type="button" aria-pressed={ask === a} onClick={() => setAsk(a)}>{a}</button>)}</div>
        <input aria-label="직접 쓰기" placeholder="직접 써도 돼요" maxLength={24} value={ASKS.includes(ask) ? '' : ask} onChange={(e) => setAsk(e.target.value)} />
      </fieldset>
      <fieldset><legend>가방 색</legend><div className="n-swatch six">{BAGS.map(([n, c], i) => <button key={n} type="button" aria-label={n} aria-pressed={color === i} style={{ background: c }} onClick={() => setColor(i)} />)}</div></fieldset>
      <fieldset><legend>키링</legend><div className="n-swatch six charms">{CHARMS.map((n, i) => <button key={n} type="button" aria-label={n} aria-pressed={charm === i} onClick={() => setCharm(i)} dangerouslySetInnerHTML={{ __html: bagSvg({ color, charm: i }).replace('viewBox="0 0 350 300" width="350" height="300"', 'viewBox="125 216 68 68"') }} />)}</div></fieldset>
      <p className="n-err" aria-live="polite">{err}</p>
      <button className="n-btn red" disabled={busy}>{busy ? '만드는 중…' : bag ? '이대로 바꾸기' : '내 가방 만들기'}</button>
      {onClose && <button type="button" className="n-link" onClick={onClose}>그만두기</button>}
    </form></main>
  );
}
