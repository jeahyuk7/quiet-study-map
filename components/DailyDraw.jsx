'use client';

import { useEffect, useState } from 'react';
import { RELICS, RELIC_KEYS, drawOne, drawnToday, loadDraws } from '@/lib/draws';

export default function DailyDraw({ refresh = 0 }) {
  const [key, setKey] = useState(undefined); // undefined = 아직 모름
  const [got, setGot] = useState({});
  const [open, setOpen] = useState(false);
  useEffect(() => { setKey(drawnToday()); setGot(loadDraws()); }, [refresh]);

  function pull() {
    const r = drawOne();
    setKey(r.key);
    setGot(loadDraws());
    try { navigator.vibrate?.(20); } catch {}
  }
  if (key === undefined) return null;
  const n = RELIC_KEYS.filter((k) => got[k]).length;
  const r = key && RELICS[key];
  return (
    <div className="draw">
      <div className="draw-head"><b>소곤이네 문방구</b><button className="link-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>모은 물건 {n}/{RELIC_KEYS.length}</button></div>
      {r ? (
        <div className="draw-got" aria-live="polite">
          <span className="draw-icon" aria-hidden="true">{r.icon}</span>
          <div><b>{r.name}</b><div className="small">“{r.line}”</div><div className="tiny draw-sub">내일 또 하나 뽑으러 와</div></div>
        </div>
      ) : (
        <>
          <div className="small">공부 안 해도 괜찮아. 하루 한 장, 옛날 물건을 뽑아 봐.</div>
          <div className="draw-row">{[0, 1, 2, 3].map((i) => <button key={i} className="ticket" onClick={pull} aria-label={`${i + 1}번 종이 뽑기`}>?</button>)}</div>
        </>
      )}
      {open && <div className="relics">{RELIC_KEYS.map((k) => <div key={k} className={got[k] ? '' : 'none'}><span aria-hidden="true">{got[k] ? RELICS[k].icon : '?'}</span>{got[k] ? RELICS[k].name : '아직'}</div>)}</div>}
    </div>
  );
}
