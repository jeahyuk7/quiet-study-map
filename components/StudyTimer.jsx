'use client';

import { useEffect, useRef, useState } from 'react';
import { fmtDuration, fmtMinutes, levelOf, median } from '@/lib/noise';
import { keepScreenOn, openMic, sampleFor, wait } from '@/lib/mic';
import Sogoni, { stageInfo } from '@/components/Sogoni';

const SAMPLE_MS = 10_000; // 한 번 잴 때 10초
const EVERY_MS = 5 * 60_000; // 5분마다

export default function StudyTimer({ places, initialPlaceId, onSample, onFinish, onGoMap, totalMinutes = 0 }) {
  const [placeId, setPlaceId] = useState(initialPlaceId || places[0]?.id || '');
  const [phase, setPhase] = useState('idle'); // idle | running | done
  const [startAt, setStartAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [nextAt, setNextAt] = useState(null);
  const [sampling, setSampling] = useState(false);
  const [live, setLive] = useState(null);
  const [samples, setSamples] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [sadUntil, setSadUntil] = useState(0);
  const ctl = useRef({});

  // 공부 중에 앱을 나갔다 오면 소곤이가 시무룩
  useEffect(() => {
    if (phase !== 'running') return;
    let leftAt = null;
    const onVis = () => {
      if (document.visibilityState === 'hidden') leftAt = Date.now();
      else if (leftAt && Date.now() - leftAt > 15_000) setSadUntil(Date.now() + 6000);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [phase]);

  useEffect(() => {
    if (initialPlaceId) setPlaceId(initialPlaceId);
  }, [initialPlaceId]);

  useEffect(() => () => cleanup(), []);

  function cleanup() {
    ctl.current.stop = true;
    clearInterval(ctl.current.tick);
    ctl.current.mic?.close();
    ctl.current.release?.();
  }

  async function start() {
    setError('');
    let mic;
    try {
      mic = await openMic();
    } catch {
      setError('마이크 권한이 필요해요. 소음은 숫자로만 기록되고 녹음은 저장되지 않아요.');
      return;
    }
    const t0 = Date.now();
    ctl.current = { stop: false, mic, samples: [], placeId, t0 };
    ctl.current.release = await keepScreenOn();
    ctl.current.tick = setInterval(() => setNow(Date.now()), 1000);
    setStartAt(t0);
    setNow(t0);
    setSamples([]);
    setPhase('running');
    loop();
  }

  async function loop() {
    const c = ctl.current;
    while (!c.stop) {
      setSampling(true);
      const res = await sampleFor(c.mic, SAMPLE_MS, (d) => setLive(d), c);
      setSampling(false);
      if (res == null || c.stop) break;
      const s = { db: res.db, spikes: res.spikes, at: Date.now() };
      c.samples.push(s);
      setSamples([...c.samples]);
      onSample(c.placeId, res.db, res.spikes);
      setNextAt(Date.now() + EVERY_MS - SAMPLE_MS);
      await wait(EVERY_MS - SAMPLE_MS, c);
    }
  }

  function stop() {
    const c = ctl.current;
    cleanup();
    const end = Date.now();
    const minutes = (end - c.t0) / 60000;
    const place = places.find((p) => p.id === c.placeId);
    const session = {
      id: `${c.t0}`,
      place_id: c.placeId,
      place_name: place?.name || '알 수 없는 장소',
      start: new Date(c.t0).toISOString(),
      end: new Date(end).toISOString(),
      minutes,
      median_db: median(c.samples.map((s) => s.db)),
      samples: c.samples.length,
    };
    if (minutes >= 1) onFinish(session);
    setResult(session);
    setPhase('done');
  }

  if (!places.length) {
    return (
      <div className="page">
        <h2>공부 타이머</h2>
        <p className="muted">먼저 지도에서 공부할 장소를 추가해 주세요.</p>
        <button className="btn primary" onClick={onGoMap}>지도로 가기</button>
      </div>
    );
  }

  const place = places.find((p) => p.id === placeId);
  const liveDb = sampling ? live : samples.at(-1)?.db;
  const liveLv = levelOf(liveDb);
  const runningMinutes = phase === 'running' && startAt ? (now - startAt) / 60000 : 0;
  const info = stageInfo(totalMinutes + runningMinutes);
  const mood = now < sadUntil ? 'sad' : liveDb == null ? 'neutral' : liveDb < 55 ? 'calm' : 'noisy';

  return (
    <div className="page">
      {phase === 'idle' && (
        <>
          <h2>공부 타이머</h2>
          <div className="sogoni-box">
            <Sogoni stage={info.stage} mood="neutral" size={140} />
            <div>
              <b>{info.name}</b>
              <div className="muted small">{info.next ? `다음 단계까지 ${fmtMinutes(info.minutesToNext)}` : '최고 단계예요!'}</div>
            </div>
          </div>
          <p className="muted small">공부하는 동안 5분마다 10초씩 주변 소음을 숫자로만 기록해요. 녹음은 저장되지 않고, 기록은 모두의 소음 지도에 보태져요.</p>
          <label className="small muted" htmlFor="placeSel">어디서 공부해요?</label>
          <select id="placeSel" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {error && <p className="error">{error}</p>}
          <button className="btn primary big" onClick={start}>▶ 공부 시작</button>
          <p className="muted tiny">화면이 켜져 있어야 측정돼요. 충전기를 꽂아두면 좋아요.</p>
        </>
      )}

      {phase === 'running' && (
        <>
          <div className="muted small">{place?.name}</div>
          <div className="clock">{fmtDuration(now - startAt)}</div>
          <div className="sogoni-stage">
            <Sogoni stage={info.stage} mood={mood} size={180} />
            <div className="sogoni-say">
              {mood === 'sad' ? '어디 갔었어… 기다렸어요' : mood === 'calm' ? '조용해서 집중 잘 돼요' : mood === 'noisy' ? '으, 좀 시끄러워요' : '같이 공부해요!'}
            </div>
          </div>
          <div className="level-chip" style={{ background: liveLv?.color || '#adb5bd' }}>{liveLv ? `지금 ${liveLv.label}` : '소음 재는 중'}</div>
          <p className="muted small center">
            {sampling ? '지금 소음 재는 중… (10초)' : nextAt ? `다음 측정까지 ${fmtDuration(Math.max(0, nextAt - now))}` : ''}
          </p>
          <div className="spark">
            {samples.map((s, i) => {
              const lv = levelOf(s.db);
              return <div key={i} title={lv.label} style={{ background: lv.color, height: `${Math.min(100, Math.max(15, (s.db - 20) * 1.4))}%` }} />;
            })}
          </div>
          <button className="btn big danger" onClick={stop}>■ 공부 끝</button>
        </>
      )}

      {phase === 'done' && result && (
        <>
          <h2>수고했어요!</h2>
          <div className="stat-row">
            <div className="stat"><div className="muted small">공부 시간</div><b>{fmtMinutes(result.minutes)}</b></div>
            <div className="stat">
              <div className="muted small">평균 소음</div>
              <b style={{ color: levelOf(result.median_db)?.color }}>{levelOf(result.median_db)?.label || '기록 없음'}</b>
            </div>
            <div className="stat"><div className="muted small">소음 기록</div><b>{result.samples}회</b></div>
          </div>
          {result.minutes < 1 && <p className="muted small">1분 미만은 내 기록에 저장되지 않아요.</p>}
          <button className="btn primary big" onClick={() => { setPhase('idle'); setResult(null); }}>새로 시작</button>
        </>
      )}
    </div>
  );
}
