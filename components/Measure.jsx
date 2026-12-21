'use client';

import { micErrorText } from '@/lib/inapp';
import { useEffect, useRef, useState } from 'react';
import { SOUNDS, levelOf } from '@/lib/noise';
import { openMic, sampleFor } from '@/lib/mic';

const DURATION = 10_000; // 10초

export default function Measure({ place, onDone, onClose }) {
  const [phase, setPhase] = useState('ready'); // ready | measuring | result
  const [liveDb, setLiveDb] = useState(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null); // { db, spikes }
  const [sound, setSound] = useState(null);
  const [saving, setSaving] = useState(false);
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
    setSound(null);
    try {
      ctl.current = { stop: false, mic: await openMic() };
    } catch {
      setError(micErrorText('마이크 권한이 필요해요. 브라우저 설정에서 마이크를 허용해 주세요.'));
      return;
    }
    setPhase('measuring');
    const res = await sampleFor(ctl.current.mic, DURATION, (d, p) => { setLiveDb(d); setProgress(p); }, ctl.current);
    ctl.current.mic.close();
    if (res == null) return;
    setResult(res);
    setPhase('result');
  }

  async function save() {
    setSaving(true);
    await onDone(result.db, { spikes: result.spikes, sound });
    setSaving(false);
  }

  const lv = levelOf(phase === 'result' ? result?.db : liveDb);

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

        {phase === 'result' && result && (
          <>
            <div className="gauge" style={{ background: lv?.color }}><span>{lv?.label}</span></div>
            <p style={{ margin: 0 }}>{lv?.desc}</p>
            <p className="muted small" style={{ margin: 0 }}>
              추정값 약 {Math.round(result.db)}dB · 갑자기 튄 소리 {result.spikes}번 (기기마다 차이 있음)
            </p>

            <div className="sound-pick">
              <b>주로 들린 소리는?</b>
              <div className="chips">
                {Object.entries(SOUNDS).map(([k, label]) => (
                  <button key={k} type="button" className={`chip ${sound === k ? 'on' : ''}`} onClick={() => setSound(sound === k ? null : k)}>
                    {label}
                  </button>
                ))}
              </div>
              {sound === 'transient' ? (
                <p className="muted tiny">이 기록은 남기되, 이 장소의 평소 소음 계산에서는 빠져요.</p>
              ) : (
                <p className="muted tiny">골라주면 "어떤 소리가 나는 곳인지"까지 알려줄 수 있어요. 안 골라도 기록돼요.</p>
              )}
            </div>

            <div className="row">
              <button className="btn" onClick={() => { setPhase('ready'); setProgress(0); setResult(null); }}>다시 재기</button>
              <button className="btn primary" disabled={saving} onClick={save}>{saving ? '저장 중…' : '기록하기'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
