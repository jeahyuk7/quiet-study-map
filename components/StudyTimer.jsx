'use client';

import { micErrorText } from '@/lib/inapp';
import { useEffect, useRef, useState } from 'react';
import { fmtDuration, fmtMinutes, levelOf, median } from '@/lib/noise';
import { keepScreenOn, openMic, sampleFor, wait } from '@/lib/mic';
import TouchSogoni from '@/components/TouchSogoni';
import Sogoni, { stageInfo } from '@/components/Sogoni';
import { useLook } from '@/lib/level';
import { checkNear, markVisit, nearMessage, MEASURE_RADIUS } from '@/lib/geo';
import { MY_KINDS, isMySpot } from '@/lib/store';

const LEAVE_RADIUS = 300; // 공부 중 이보다 멀어지면 소음을 지도에 안 올림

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

export default function StudyTimer({
  places, favs = [], mySpots = [], onAddMySpot, onRemoveMySpot,
  initialPlaceId, onSample, onFinish, onRate, onGoMap, totalMinutes = 0,
  onStart, onBeat, onStopped, onShare, header, onEgg, renderExtra,
}) {
  const allSpots = [...mySpots, ...places];
  const [placeId, setPlaceId] = useState(initialPlaceId || favs.find((f) => places.some((p) => p.id === f)) || mySpots[0]?.id || places[0]?.id || '');
  const [adding, setAdding] = useState(false);
  const [spotName, setSpotName] = useState('');
  const [spotKind, setSpotKind] = useState('home');
  const [starting, setStarting] = useState(false);
  const [leftArea, setLeftArea] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  useEffect(() => setConfirmRemove(false), [placeId]);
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
  const look = useLook();
  const pendingStart = useRef(false);
  const [cover, setCover] = useState(false);
  const [awayTip, setAwayTip] = useState(false);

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
          setAwayTip(true);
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
    const target = allSpots.find((p) => p.id === placeId);
    if (!target) return setError('공부할 장소를 골라주세요.');
    const mine = isMySpot(placeId);
    // 공개 장소는 근처에 있어야 시작 (내 공간은 지도에 안 올라가니 확인 안 함)
    if (!mine) {
      setStarting(true);
      const res = await checkNear(target, MEASURE_RADIUS);
      setStarting(false);
      if (!res.ok) return setError(`${nearMessage(res, MEASURE_RADIUS)} 집이나 학교라면 "내 공간"을 추가해서 공부해요.`);
      markVisit(target);
    }
    let mic;
    try {
      mic = await openMic();
    } catch {
      setError(micErrorText('마이크 권한이 필요해요. 소음은 숫자로만 기록되고 녹음은 저장되지 않아요.'));
      return;
    }
    const t0 = Date.now();
    ctl.current = { stop: false, mic, samples: [], placeId, t0, mode, away: { count: 0, ms: 0 }, mine, target };
    setLeftArea(false);
    ctl.current.release = await keepScreenOn();
    ctl.current.tick = setInterval(() => setNow(Date.now()), 1000);
    lastRest.current = null;
    setStartAt(t0);
    setNow(t0);
    setSamples([]);
    setAway({ count: 0, ms: 0 });
    setRated(null);
    setPhase('running');
    onStart?.(target, mine);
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
      // 공개 장소 + 아직 그 근처일 때만 모두의 지도에 보탬
      if (!c.mine) {
        const near = await checkNear(c.target, LEAVE_RADIUS);
        if (near.ok) { onSample(c.placeId, res.db, res.spikes, near.dist); setLeftArea(false); }
        else setLeftArea(true);
      }
      onBeat?.();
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
    const place = allSpots.find((p) => p.id === c.placeId);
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
    onStopped?.();
    setCover(false);
    setAwayTip(false);
    setResult(session);
    setPhase('done');
  }

  function rate(v) {
    setRated(v);
    if (result && result.minutes >= 1) onRate(result.id, v);
  }

  function saveSpot(e) {
    e.preventDefault();
    if (!spotName.trim()) return;
    onAddMySpot({ name: spotName.trim(), kind: spotKind });
    setSpotName('');
    setAdding(false);
  }
  // 방금 추가한 내 공간 자동 선택
  useEffect(() => {
    if (!placeId && allSpots[0]) setPlaceId(allSpots[0].id);
    const last = mySpots[mySpots.length - 1];
    if (last && Date.now() - parseInt(last.id.slice(3), 36) < 3000) setPlaceId(last.id);
  }, [mySpots.length]);
  // 장소 목록이 늦게 불러와지거나 고른 장소가 사라지면, 화면에 보이는 첫 장소로 맞춤
  useEffect(() => {
    if (phase !== 'idle' || allSpots.some((p) => p.id === placeId)) return;
    const first = mySpots[0] || places.find((p) => favs.includes(p.id)) || places[0];
    if (first) setPlaceId(first.id);
  }, [allSpots.length, placeId, phase]);

  const place = allSpots.find((p) => p.id === placeId);
  // 원탭 시작: 내 공간이 만들어지고 선택되면 바로 시작
  useEffect(() => {
    if (pendingStart.current && place && isMySpot(placeId) && phase === 'idle') {
      pendingStart.current = false;
      start();
    }
  }, [placeId, place, phase]);
  function quickStart(kind, name) {
    pendingStart.current = true;
    const exist = mySpots.find((s) => s.kind === kind);
    if (exist) setPlaceId(exist.id);
    else onAddMySpot({ name, kind });
  }
  const favPlaces = places.filter((p) => favs.includes(p.id));
  const otherPlaces = places.filter((p) => !favs.includes(p.id));
  const liveDb = sampling ? live : samples.at(-1)?.db;
  const liveLv = levelOf(liveDb);
  const elapsed = phase === 'running' && startAt ? now - startAt : 0;
  const ps = phase === 'running' ? pomoState(mode, elapsed) : null;
  const pureMs = Math.max(0, elapsed - restMsOf(mode, elapsed) - away.ms);
  const info = stageInfo(totalMinutes + pureMs / 60000, look.branch);
  const mood = now < sadUntil ? 'sad' : ps?.resting ? 'happy' : sampling ? 'measure' : liveDb == null ? 'neutral' : liveDb < 55 ? 'calm' : 'noisy';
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
          {header}
          <div className="sogoni-box">
            <TouchSogoni stage={info.stage} mood="neutral" size={140} onEgg={onEgg} />
            <div>
              <b>Lv.{info.level} {info.name}</b>
              <div className="muted small">{info.next ? `다음 레벨까지 ${fmtMinutes(info.minutesToNext)}` : '최고 레벨이에요!'}</div>
            </div>
          </div>
          {renderExtra?.(allSpots.find((p) => p.id === placeId)?.name || null)}
          <label className="small muted" htmlFor="placeSel">어디서 공부해요?</label>
          {allSpots.length === 0 && (
            <div className="quick-start">
              <button className="btn primary big" onClick={() => quickStart('home', '우리집')}>🏠 집에서 바로 시작</button>
              <div className="row">
                <button className="btn" onClick={() => quickStart('school', '학교')}>🏫 학교에서</button>
                <button className="btn" onClick={() => quickStart('academy', '학원·독서실')}>📝 학원·독서실</button>
              </div>
              <button className="link-btn" onClick={onGoMap}>☕ 카페·도서관·스터디카페라면 지도에서 골라요</button>
            </div>
          )}
          {allSpots.length > 0 ? (
            <select id="placeSel" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
              {mySpots.length > 0 && (
                <optgroup label="내 공간 (지도에 안 올라가요)">
                  {mySpots.map((p) => <option key={p.id} value={p.id}>{MY_KINDS[p.kind]?.split(' ')[0]} {p.name}</option>)}
                </optgroup>
              )}
              {favPlaces.length > 0 && (
                <optgroup label="⭐ 즐겨찾기">
                  {favPlaces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </optgroup>
              )}
              {otherPlaces.length > 0 && (
                <optgroup label="지도 장소">
                  {otherPlaces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </optgroup>
              )}
            </select>
          ) : null}
          {allSpots.length > 0 && <div className="row">
            <button className="btn" onClick={() => setAdding((v) => !v)}>{adding ? '취소' : '＋ 집·학교 추가'}</button>
            <button className="btn" onClick={onGoMap}>🗺️ 지도에서 고르기</button>
          </div>}
          {adding && (
            <form className="sound-pick" onSubmit={saveSpot}>
              <b>내 공간 추가</b>
              <div className="chips">
                {Object.entries(MY_KINDS).map(([k, label]) => (
                  <button type="button" key={k} className={`chip ${spotKind === k ? 'on' : ''}`} onClick={() => { setSpotKind(k); if (!spotName || Object.values(MY_KINDS).some((l) => l.endsWith(spotName))) setSpotName(label.split(' ').slice(1).join(' ')); }}>{label}</button>
                ))}
              </div>
              <input aria-label="내 공간 이름" placeholder="이름 (예: 우리집 책상, ○○고 자습실)" value={spotName} onChange={(e) => setSpotName(e.target.value)} maxLength={30} />
              <p className="muted tiny">이 폰에만 저장되고 위치는 저장하지 않아요. 여기서 잰 소음은 모두의 지도에 올라가지 않고, 내 기록과 소곤이 성장에만 쓰여요.</p>
              <button className="btn primary" disabled={!spotName.trim()}>추가</button>
            </form>
          )}
          {isMySpot(placeId) && (
            <button className="link-btn" onClick={() => {
              if (!confirmRemove) return setConfirmRemove(true);
              onRemoveMySpot(placeId); setPlaceId(''); setConfirmRemove(false);
            }}>{confirmRemove ? '정말 지울까요? 한 번 더 누르면 지워져요 (공부 기록은 남아요)' : '이 내 공간 지우기'}</button>
          )}
          <div className="small muted">공부 방식</div>
          <div className="mode-pick">
            {Object.entries(MODES).map(([k, m]) => (
              <button key={k} className={`mode ${mode === k ? 'on' : ''}`} onClick={() => pickMode(k)}>
                <b>{m.label}</b><span>{m.desc}</span>
              </button>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          {allSpots.length > 0 && <button className="btn primary big" onClick={start} disabled={starting || !place}>{starting ? '📍 위치 확인 중…' : '▶ 공부 시작'}</button>}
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
            <TouchSogoni stage={info.stage} mood={mood} size={170} studying say={say} />
          </div>
          <div className="level-chip" style={{ background: liveLv?.color || '#adb5bd' }}>{liveLv ? `지금 ${liveLv.label}` : '소음 재는 중'}</div>
          <p className="muted small center">
            {sampling ? '지금 소음 재는 중… (10초)' : nextAt ? `다음 측정까지 ${fmtDuration(Math.max(0, nextAt - now))}` : ''}
            {away.count > 0 && ` · 자리 비움 ${away.count}번`}
          </p>
          {isMySpot(placeId) && <p className="muted tiny center" style={{ margin: 0 }}>내 공간이라 소음은 내 기록에만 남아요</p>}
          {leftArea && <p className="error small center" style={{ margin: 0 }}>장소에서 멀어져서 지금 소음은 지도에 안 올리고 있어요</p>}
          <div className="spark">
            {samples.map((s, i) => {
              const lv = levelOf(s.db);
              return <div key={i} title={lv.label} style={{ background: lv.color, height: `${Math.min(100, Math.max(15, (s.db - 20) * 1.4))}%` }} />;
            })}
          </div>
          {awayTip && (
            <div className="away-tip">
              화면을 잠그거나 다른 앱에 다녀온 시간은 공부 시간에서 빠져요. 폰을 엎어두고 공부할 땐 <b>🌙 화면 가리기</b>를 켜두세요.
              <button className="icon" aria-label="안내 닫기" onClick={() => setAwayTip(false)}>✕</button>
            </div>
          )}
          <button className="btn big cover-btn" onClick={() => { setCover(true); setAwayTip(false); }}>🌙 화면 가리기 (폰 엎어두기)</button>
          <button className="btn big danger" onClick={stop}>■ 공부 끝</button>
          {cover && (
            <div className="cover" role="dialog" aria-label="화면 가리기" onDoubleClick={() => setCover(false)}>
              <div className="cover-clock">{fmtDuration(pureMs)}</div>
              <div className="cover-hint">화면은 켜둔 채 까맣게 가렸어요 · 폰을 엎어둬도 계속 기록돼요</div>
              <button className="cover-back" onClick={() => setCover(false)}>돌아가기</button>
            </div>
          )}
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
          {result.minutes >= 1 && <button className="btn big share-btn" onClick={() => onShare?.(result)}>📸 공부 인증 카드 만들기</button>}
          <button className="btn primary big" onClick={() => { setPhase('idle'); setResult(null); }}>새로 시작</button>
        </>
      )}
    </div>
  );
}
