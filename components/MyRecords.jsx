'use client';

import { useEffect, useState } from 'react';
import { SOUNDS, fmtMinutes, focusInsights, levelOf, median, streakOf } from '@/lib/noise';
import { loadGoal, saveGoal } from '@/lib/store';
import Sogoni, { stageInfo } from '@/components/Sogoni';
import TouchSogoni from '@/components/TouchSogoni';
import { EGGS, EGG_KEYS, loadEggs } from '@/lib/eggs';
import { useLook, wear, ITEMS, SLOTS, BRANCHES, STAGE_AT } from '@/lib/level';

const GOALS = [60, 120, 180, 240, 360];
const FOCUS_LABEL = { 1: '😵', 2: '🙂', 3: '🔥' };

function startOfWeek() {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // 월요일 시작
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
}

export default function MyRecords({ sessions, onGoTimer, onShowGuide, soundOfPlace, onShareToday, onEgg, eggTick = 0, mix = [], account, letters }) {
  const look = useLook();
  const [slot, setSlot] = useState('head');
  const [eggs, setEggs] = useState({});
  useEffect(() => { setEggs(loadEggs()); }, [eggTick]);
  const [goal, setGoal] = useState(120);
  useEffect(() => setGoal(loadGoal()), []);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const week = startOfWeek();
  const sum = (list) => list.reduce((a, s) => a + s.minutes, 0);
  const todayMin = sum(sessions.filter((s) => new Date(s.start) >= today));
  const weekMin = sum(sessions.filter((s) => new Date(s.start) >= week));
  const info = stageInfo(sum(sessions), look.branch);
  const streak = streakOf(sessions);
  const goalPct = Math.min(100, Math.round((todayMin / goal) * 100));
  const ins = focusInsights(sessions, soundOfPlace);

  // 장소별 집계
  const byPlace = {};
  for (const s of sessions) {
    const k = s.place_id;
    byPlace[k] ||= { name: s.place_name, minutes: 0, count: 0, dbs: [] };
    byPlace[k].minutes += s.minutes;
    byPlace[k].count += 1;
    if (s.median_db != null) byPlace[k].dbs.push(s.median_db);
  }
  const places = Object.values(byPlace).sort((a, b) => b.minutes - a.minutes);
  const maxMin = places[0]?.minutes || 1;

  function changeGoal(m) {
    setGoal(m);
    saveGoal(m);
  }

  return (
    <div className="page">
      <h2>내 기록</h2>
      <div className="sogoni-card">
        <TouchSogoni stage={info.stage} mood={todayMin >= goal ? 'happy' : sessions.length ? 'calm' : 'neutral'} size={140} onEgg={onEgg} />
        <div className="grow">
          <div className="muted small">Lv.{info.level}{streak.days ? ` · 🔥 ${streak.days}일 연속` : ''}</div>
          <b className="sogoni-name">{info.name}</b>
          <div className="rec-bar"><div style={{ width: `${Math.round(info.progress * 100)}%`, background: '#2f9e44' }} /></div>
          <div className="muted small">
            {info.next ? `Lv.${info.next.level}까지 ${fmtMinutes(info.minutesToNext)}` : '최고 레벨! 공부 장인이에요'}
          </div>
          {info.nextStage && <div className="muted tiny">Lv.{info.nextStage.level}에 {info.nextStage.level === 20 ? '최종 진화' : '진화'}!</div>}
        </div>
      </div>

      {account}
      {letters}

      {/* 오늘 목표 */}
      <div className="goal-card">
        <div className="sec-head">
          <b>오늘 목표</b>
          <select aria-label="오늘 목표 시간" value={goal} onChange={(e) => changeGoal(Number(e.target.value))}>
            {GOALS.map((g) => <option key={g} value={g}>{fmtMinutes(g)}</option>)}
          </select>
        </div>
        <div className="goal-bar"><div style={{ width: `${goalPct}%` }} /></div>
        <div className="small">
          <b>{fmtMinutes(todayMin)}</b> / {fmtMinutes(goal)}
          <span className="muted"> · {todayMin >= goal ? '오늘 목표 달성! 🎉' : `${fmtMinutes(goal - todayMin)} 남았어요`}</span>
        </div>
        <div className="muted tiny">
          {streak.days
            ? `하루 10분 이상 공부한 날이 ${streak.days}일째 이어지고 있어요${streak.todayDone ? '' : ' · 오늘도 이어가요!'}`
            : '하루 10분 이상 공부하면 연속 기록이 시작돼요'}
        </div>
        {onShareToday && <button className="btn share-btn" onClick={onShareToday}>📸 오늘 공부 인증 카드</button>}
      </div>

      {/* 최종 진화 예고 / 결과 */}
      <div className="card">
        {look.branch ? (
          <>
            <div className="sec-head"><b>🌟 최종 진화: {BRANCHES[look.branch].name}</b></div>
            <p className="muted small" style={{ margin: 0 }}>{BRANCHES[look.branch].desc}.</p>
          </>
        ) : (
          <>
            <div className="sec-head"><b>🔮 최종 진화 예고</b><span className="small">Lv.{STAGE_AT[3]}에 결정</span></div>
            <p className="muted small" style={{ margin: '0 0 8px' }}>가장 많이 공부한 장소에 따라 다른 모습으로 진화해요.</p>
            <div className="branch-grid">
              {mix.map((m, i) => (
                <div key={m.branch} className={`branch ${i === 0 && m.minutes > 0 ? 'lead' : ''}`}>
                  <Sogoni stage={4} branch={m.branch} outfit={{}} mood="neutral" size={58} />
                  <b>{BRANCHES[m.branch].name.replace(' 소곤이', '')}</b>
                  <span className="tiny">{BRANCHES[m.branch].where}</span>
                  <div className="mini-bar"><div style={{ width: `${Math.round(m.share * 100)}%` }} /></div>
                  <span className="tiny">{Math.round(m.share * 100)}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 꾸미기 */}
      <div className="card">
        <div className="sec-head"><b>🎀 소곤이 꾸미기</b><span className="small">{ITEMS.filter((it) => info.level >= it.lv).length} / {ITEMS.length}</span></div>
        <div className="chips" role="tablist" style={{ marginBottom: 8 }}>
          {Object.entries(SLOTS).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={slot === k} className={`chip ${slot === k ? 'on' : ''}`} onClick={() => setSlot(k)}>{label}</button>
          ))}
        </div>
        <div className="item-grid">
          {ITEMS.filter((it) => it.slot === slot).map((it) => {
            const open = info.level >= it.lv;
            const on = look.outfit?.[slot] === it.id;
            return (
              <button key={it.id} className={`item ${on ? 'on' : ''} ${open ? '' : 'locked'}`} disabled={!open} aria-pressed={on} onClick={() => wear(slot, it.id)}>
                <Sogoni stage={info.stage} mine outfit={{ ...look.outfit, [slot]: it.id }} size={60} />
                <b>{it.name}</b>
                <span className="tiny">{open ? (on ? '착용 중' : '눌러서 착용') : `🔒 Lv.${it.lv}`}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="sec-head"><b>🥚 숨은 소곤이</b><span className="small">{EGG_KEYS.filter((k) => eggs[k]).length} / {EGG_KEYS.length}</span></div>
        <div className="egg-grid">
          {EGG_KEYS.map((k) => eggs[k] ? (
            <button key={k} className="egg" onClick={() => onEgg?.(k, info.stage, true)}>
              <Sogoni stage={info.stage} mood={k} size={56} mine />
              <b>{EGGS[k].name}</b>
            </button>
          ) : (
            <div key={k} className="egg locked"><span className="q" aria-hidden="true">?</span><span>{EGGS[k].hint}</span></div>
          ))}
        </div>
        <p className="muted tiny" style={{ margin: '6px 0 0' }}>소곤이를 이리저리 만져보면 숨은 모습이 나와요. 공부 중엔 방해하지 않아요.</p>
      </div>

      <div className="stat-row">
        <div className="stat"><div className="muted small">오늘</div><b>{fmtMinutes(todayMin)}</b></div>
        <div className="stat"><div className="muted small">이번 주</div><b>{fmtMinutes(weekMin)}</b></div>
        <div className="stat"><div className="muted small">전체</div><b>{fmtMinutes(sum(sessions))}</b></div>
      </div>
      <p className="muted tiny" style={{ margin: 0 }}>모두 휴식과 자리 비움을 뺀 순수 집중 시간이에요. 이 기기에만 저장돼요.</p>

      {/* 집중 리포트 */}
      <h3>나에게 맞는 공부 환경</h3>
      {!ins.ready ? (
        <div className="insight empty">
          <p style={{ margin: 0 }}>공부를 끝낼 때 "집중 어땠어요?"를 <b>{ins.need}번</b> 더 골라주면, 나한테 맞는 장소와 소음을 찾아줄게요.</p>
        </div>
      ) : (
        <div className="insight">
          {ins.level && (
            <div className="ins-row">
              <span className="slot-dot" style={{ background: levelOf(ins.level.key === '아주 조용' ? 30 : ins.level.key === '조용' ? 50 : ins.level.key === '조금 시끄러움' ? 60 : 80)?.color }} />
              <span>소음이 <b>{ins.level.key}</b>일 때 가장 집중이 잘 돼요</span>
            </div>
          )}
          {ins.sound && (
            <div className="ins-row"><span>🎧</span><span><b>{SOUNDS[ins.sound.key]}</b> 소리가 나는 곳이 잘 맞아요</span></div>
          )}
          {ins.awayHurts && (
            <div className="ins-row"><span>📵</span><span>앱을 안 나간 날 집중이 확실히 좋았어요. 폰은 멀리!</span></div>
          )}
          {ins.places.length > 0 && (
            <>
              <div className="small muted" style={{ marginTop: 6 }}>집중 잘 된 장소 TOP {ins.places.length}</div>
              {ins.places.map((p, i) => (
                <div key={p.key} className="ins-row">
                  <b>{i + 1}</b>
                  <span className="grow">{p.name}</span>
                  <span className="small">{FOCUS_LABEL[Math.round(p.score)]} · {fmtMinutes(p.minutes)}</span>
                </div>
              ))}
            </>
          )}
          <div className="muted tiny">집중 평가 {ins.count}번 기준이에요. 많이 쌓일수록 정확해져요.</div>
        </div>
      )}

      <h3>내가 공부한 장소</h3>
      {!places.length && (
        <>
          <p className="muted">아직 기록이 없어요. 타이머로 첫 공부를 시작해 보세요.</p>
          <button className="btn primary" onClick={onGoTimer}>타이머 열기</button>
        </>
      )}
      {places.map((p) => {
        const lv = levelOf(median(p.dbs));
        return (
          <div key={p.name} className="rec">
            <div className="rec-top">
              <b>{p.name}</b>
              <span className="small" style={{ color: lv?.color }}>{lv?.label || ''}</span>
            </div>
            <div className="rec-bar"><div style={{ width: `${(p.minutes / maxMin) * 100}%`, background: lv?.color || '#adb5bd' }} /></div>
            <div className="muted small">{fmtMinutes(p.minutes)} · {p.count}회</div>
          </div>
        );
      })}

      <button className="btn" style={{ marginTop: 16 }} onClick={onShowGuide}>앱 사용법 다시 보기</button>

      {sessions.length > 0 && (
        <>
          <h3>최근 공부</h3>
          {sessions.slice(0, 10).map((s) => {
            const lv = levelOf(s.median_db);
            const d = new Date(s.start);
            return (
              <div key={s.id} className="list-item static">
                <span className="slot-dot" style={{ background: lv?.color || '#dee2e6' }} />
                <span className="grow">
                  <b>{s.place_name}</b>
                  <div className="muted small">
                    {d.getMonth() + 1}/{d.getDate()} {d.getHours()}:{String(d.getMinutes()).padStart(2, '0')}
                    {s.away_count ? ` · 자리 비움 ${s.away_count}번` : ''}
                  </div>
                </span>
                <span className="small">{s.focus ? `${FOCUS_LABEL[s.focus]} ` : ''}{fmtMinutes(s.minutes)}</span>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
