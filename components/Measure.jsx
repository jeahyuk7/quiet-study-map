'use client';

import { useEffect, useRef, useState } from 'react';
import { levelOf } from '@/lib/noise';
import { openMic, sampleFor } from '@/lib/mic';

const DURATION = 10_000; // 10초

export default function Measure({ place, onDone, onClose }) {
  const [phase, setPhase] = useState('ready'); // ready | measuring | result
  const [liveDb, setLiveDb] = useState(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const ctl = useRef({});

  useEffect(
    () => () => {
      ctl.current.stop = true;
      ctl.current.mic?.close();
    },
    []
  );

  async function start() {
    setError('');
    try {
      ctl.current = { stop: false, mic: await openMic() };
    } catch {
      setError('마이크 권한이 필요해요. 브라우저 설정에서 마이크를 허용해 주세요.');
      return;
    }
    setPhase('measuring');
    const db = await sampleFor(ctl.current.mic, DURATION, (d, p) => { setLiveDb(d); setProgress(p); }, ctl.current);
    ctl.current.mic.close();
    if (db == null) return;
    setResult(db); // 순간적인 큰 소리에 덜 흔들리게 중앙값
    setPhase('result');
  }

  const lv = levelOf(phase === 'result' ? result : liveDb);

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{place.name}</h3>
        <p className="muted small">10초 동안 주변 소리 크기를 재요. 녹음은 저장되지 않아요.</p>

        {phase === 'ready' && (
          <>
            {error && <p className="error">{error}</p>}
            <button className="btn primary big" onClick={start}>🎙️ 측정 시작</button>
          </>
        )}

        {phase === 'measuring' && (
          <>
            <div className="gauge" style={{ background: lv?.color }}><span>{lv?.label}</span></div>
            <div className="bar"><div style={{ width: `${progress * 100}%` }} /></div>
            <p className="muted small">폰을 테이블 위에 두고 조용히 기다려 주세요</p>
          </>
        )}

        {phase === 'result' && (
          <>
            <div className="gauge" style={{ background: lv?.color }}><span>{lv?.label}</span></div>
            <p>{lv?.desc}</p>
            <p className="muted small">추정값 약 {Math.round(result)}dB (기기마다 차이 있음)</p>
            <div className="row">
              <button className="btn" onClick={() => { setPhase('ready'); setProgress(0); }}>다시 재기</button>
              <button className="btn primary" onClick={() => onDone(result)}>기록하기</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
