'use client';

import { useEffect, useRef, useState } from 'react';
import { fmtDuration, fmtMinutes, levelOf, median } from '@/lib/noise';
import { keepScreenOn, openMic, sampleFor, wait } from '@/lib/mic';
import Sogoni, { stageInfo } from '@/components/Sogoni';

const SAMPLE_MS = 10_000; // 한 번 잴 때 10초
const EVERY_MS = 5 * 60_000; // 5분마다
const AWAY_MIN_MS = 15_000; // 15초 넘게 나가면 자리 비움

// 공부 방식: 자유 / 포모도로(집중·휴식 반복)
export const MODES = {
  free: { label: '자유', desc: '끝날 때까지 쭉' },
  pomo: { label: '25분 + 5분', desc: '포모도로', focus: 25, rest: 5 },
  short: { label: '10분 + 2분', desc: '짧게 시작하기', focus: 10, rest: 2 },
};
const MODE_KEY = 'quiet-map-mode';

// 시작부터 지난 시간 중 휴식 시간(ms)
function restMsOf(mode, elapsed) {
  const m = MODES[mode];
  if (!m.focus) return 0;
  const f = m.focus * 60000;
  const r = m.rest * 60000;
  const cycle = f + r;
  const full = Math.floor(elapsed / cycle);
  return full * r + Math.max(0, (elapsed % cycle) - f);
}
// 지금 집중 중인지 휴식 중인지, 그리고 남은 시간
function pomoState(mode, elapsed) {
  const m = MODES[mode];
  if (!m.focus) return null;
  const f = m.focus * 60000;
  const cycle = f + m.rest * 60000;
  const inCycle = elapsed % cycle;
  const resting = inCycle >= f;
  return { resting, left: resting ? cycle - inCycle : f - inCycle, set: Math.floor(elapsed / cycle) + 1 };
}

const FOCUS = [
  { v: 1, label: '😵 잘 안 됐어요' },
  { v: 2, label: '🙂 보통이었어요' },
  { v: 3, label: '🔥 집중 잘 됐어요' },
];

export default function StudyTimer({ places, initialPlaceId, onSample, onFinish, onRate, onGoMap, totalMinutes = 0 }) {
  const [placeId, setPlaceId] = useState(initialPlaceId || places[0]?.id || '');
  const [mode, setMode] = useState('free');
  const [phase, setPhase] = useState('idle'); // idle | running | done
  const [startAt, setStartAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [nextAt, setNextAt] = useState(null);
  const [sampling, setSampling] = useState(false);
  const [live, setLive] = useState(null);
  const [samples, setSamples] = useState([]);
  const [away, setAway] = useState({ count: 0, ms: 0 });
  const [result, setResult] = useState(null);
  const [rated, setRated] = useState(null);
  const [error, setError] = useState('');
  const [sadUntil, setSadUntil] = useState(0);
  const ctl = useRef({});

  useEffect(() => {
    try { const m = localStorage.getItem(MODE_KEY); if (m && MODES[m]) setMode(m); } catch {}
  }, []);

  // 공부 중에 앱을 나갔다 오면: 자리 비움 기록 + 소곤이 시무룩
  useEffect(() => {
    if (phase !== 'running') return;
    let leftAt = null;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        leftAt = Date.now();
      } else if (leftAt) {
        const gone = Date.now() - leftAt;
        leftAt = null;
        if (gone > AWAY_MIN_MS) {
          ctl.current.away = { count: (ctl.current.away?.count || 0) + 1, ms: (ctl.current.away?.ms || 0) + gone };
          setAway(ctl.current.away);
          setSadUntil(Date.now() + 6000);
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [phase]);

  // 포모도로: 집중/휴식이 바뀔 때 진동
  const lastRest = useRef(null);
  useEffect(() => {
    if (phase !== 'running') return;
    const ps = pomoState(mode, now - startAt);
    if (!ps) return;
    if (lastRest.current !== null && lastRest.current !== ps.resting) {
      try { navigator.vibrate?.([200, 100, 200]); } catch {}
    }
    lastRest.current = ps.resting;
  }, [now, phase, mode, startAt]);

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

  function pickMode(m) {
    setMode(m);
    try { localStorage.setItem(MODE_KEY, m); } catch {}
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
    ctl.current = { stop: false, mic, samples: [], placeId, t0, mode, away: { count: 0, ms: 0 } };
    ctl.current.release = await keepScreenOn();
    ctl.current.tick = setInterval(() => setNow(Date.now()), 1000);
    lastRest.current = null;
    setStartAt(t0);
    setNow(t0);
    setSamples([]);
    setAway({ count: 0, ms: 0 });
    setRated(null);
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
    const elapsed = end - c.t0;
    const restMs = restMsOf(c.mode, elapsed);
    const awayMs = c.away?.ms || 0;
    // 순수 집중 시간 = 전체 − 휴식 − 자리 비움
    const minutes = Math.max(0, elapsed - restMs - awayMs) / 60000;
    const place = places.find((p) => p.id === c.placeId);
    const spikes = c.samples.filter((s) => s.spikes != null).map((s) => s.spikes);
    const session = {
      id: `${c.t0}`,
      place_id: c.placeId,
      place_name: place?.name || '알 수 없는 장소',
      start: new Date(c.t0).toISOString(),
      end: new Date(end).toISOString(),
      minutes,
      total_minutes: elapsed / 60000,
      mode: c.mode,
      away_count: c.away?.count || 0,
      away_minutes: awayMs / 60000,
      median_db: median(c.samples.map((s) => s.db)),
      spikes_avg: spikes.length ? spikes.reduce((a, b) => a + b, 0) / spikes.length : null,
      samples: c.samples.length,
      focus: null,
    };
    if (minutes >= 1) onFinish(session);
    setResult(session);
    setPhase('done');
  }

  function rate(v) {
    setRated(v);
    if (result && result.minutes >= 1) onRate(result.id, v);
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
  const elapsed = phase === 'running' && startAt ? now - startAt : 0;
  const ps = phase === 'running' ? pomoState(mode, elapsed) : null;
  const pureMs = Math.max(0, elapsed - restMsOf(mode, elapsed) - away.ms);
  const info = stageInfo(totalMinutes + pureMs / 60000);
  const mood = now < sadUntil ? 'sad' : ps?.resting ? 'happy' : liveDb == null ? 'neutral' : liveDb < 55 ? 'calm' : 'noisy';
  const say =
    mood === 'sad' ? '어디 갔었어… 기다렸어요'
      : ps?.resting ? '쉬는 시간! 기지개 켜고 물 한 잔'
      : mood === 'calm' ? '조용해서 집중 잘 돼요'
      : mood === 'noisy' ? '으, 좀 시끄러워요'
      : '같이 공부해요!';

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
          <label className="small muted" htmlFor="placeSel">어디서 공부해요?</label>
          <select id="placeSel" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <div className="small muted">공부 방식</div>
          <div className="mode-pick">
            {Object.entries(MODES).map(([k, m]) => (
              <button key={k} className={`mode ${mode === k ? 'on' : ''}`} onClick={() => pickMode(k)}>
                <b>{m.label}</b><span>{m.desc}</span>
              </button>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn primary big" onClick={start}>▶ 공부 시작</button>
          <p className="muted tiny">5분마다 10초씩 소음을 숫자로만 기록해요(녹음 저장 안 함). 휴식 시간과 앱을 나간 시간은 공부 시간에서 빠져요. 화면이 켜져 있어야 측정돼요.</p>
        </>
      )}

      {phase === 'running' && (
        <>
          <div className="muted small center">{place?.name} · {MODES[mode].label}</div>
          {ps ? (
            <>
              <div className={`pomo-badge ${ps.resting ? 'rest' : ''}`}>{ps.resting ? '휴식' : '집중'} · {ps.set}세트</div>
              <div className="clock">{fmtDuration(ps.left)}</div>
              <div className="muted small center">순수 집중 {fmtDuration(pureMs)}</div>
            </>
          ) : (
            <>
              <div className="clock">{fmtDuration(pureMs)}</div>
              <div className="muted small center">순수 집중 시간</div>
            </>
          )}
          <div className="sogoni-stage">
            <Sogoni stage={info.stage} mood={mood} size={170} />
            <div className="sogoni-say">{say}</div>
          </div>
          <div className="level-chip" style={{ background: liveLv?.color || '#adb5bd' }}>{liveLv ? `지금 ${liveLv.label}` : '소음 재는 중'}</div>
          <p className="muted small center">
            {sampling ? '지금 소음 재는 중… (10초)' : nextAt ? `다음 측정까지 ${fmtDuration(Math.max(0, nextAt - now))}` : ''}
            {away.count > 0 && ` · 자리 비움 ${away.count}번`}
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
            <div className="stat"><div className="muted small">순수 집중</div><b>{fmtMinutes(result.minutes)}</b></div>
            <div className="stat">
              <div className="muted small">평균 소음</div>
              <b style={{ color: levelOf(result.median_db)?.color }}>{levelOf(result.median_db)?.label || '기록 없음'}</b>
            </div>
            <div className="stat"><div className="muted small">자리 비움</div><b>{result.away_count}번</b></div>
          </div>
          <p className="muted small" style={{ margin: 0 }}>
            전체 {fmtMinutes(result.total_minutes)}
            {result.total_minutes - result.minutes >= 1 ? ` 중 휴식·자리 비움 ${fmtMinutes(result.total_minutes - result.minutes)} 제외` : ''}
          </p>
          {result.minutes >= 1 ? (
            <div className="sound-pick">
              <b>오늘 {result.place_name}에서 집중 어땠어요?</b>
              <div className="chips">
                {FOCUS.map((f) => (
                  <button key={f.v} className={`chip ${rated === f.v ? 'on' : ''}`} onClick={() => rate(f.v)}>{f.label}</button>
                ))}
              </div>
              <p className="muted tiny">{rated ? '기록했어요! 쌓이면 "나한테 맞는 장소"를 알려줄게요.' : '골라주면 내 기록에서 나에게 맞는 장소와 소음을 분석해줘요.'}</p>
            </div>
          ) : (
            <p className="muted small">1분 미만은 내 기록에 저장되지 않아요.</p>
          )}
          <button className="btn primary big" onClick={() => { setPhase('idle'); setResult(null); }}>새로 시작</button>
        </>
      )}
    </div>
  );
}
