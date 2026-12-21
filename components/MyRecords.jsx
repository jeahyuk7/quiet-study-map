'use client';

import { fmtMinutes, levelOf, median } from '@/lib/noise';
import Sogoni, { stageInfo } from '@/components/Sogoni';

function startOfWeek() {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // 월요일 시작
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
}

export default function MyRecords({ sessions, onGoTimer, onShowGuide }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const week = startOfWeek();
  const sum = (list) => list.reduce((a, s) => a + s.minutes, 0);
  const todayMin = sum(sessions.filter((s) => new Date(s.start) >= today));
  const weekMin = sum(sessions.filter((s) => new Date(s.start) >= week));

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

  const info = stageInfo(sum(sessions));

  return (
    <div className="page">
      <h2>내 기록</h2>
      <div className="sogoni-card">
        <Sogoni stage={info.stage} mood={sessions.length ? 'happy' : 'neutral'} size={150} />
        <div className="grow">
          <div className="muted small">Lv.{info.stage}</div>
          <b className="sogoni-name">{info.name}</b>
          <div className="rec-bar"><div style={{ width: `${Math.round(info.progress * 100)}%`, background: '#2f9e44' }} /></div>
          <div className="muted small">
            {info.next ? `${info.next.name}까지 ${fmtMinutes(info.minutesToNext)} 남았어요` : '최고 단계! 공부 장인이에요'}
          </div>
        </div>
      </div>
      <p className="muted tiny">이 기기에만 저장돼요.</p>
      <div className="stat-row">
        <div className="stat"><div className="muted small">오늘</div><b>{fmtMinutes(todayMin)}</b></div>
        <div className="stat"><div className="muted small">이번 주</div><b>{fmtMinutes(weekMin)}</b></div>
        <div className="stat"><div className="muted small">전체</div><b>{fmtMinutes(sum(sessions))}</b></div>
      </div>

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
                  <div className="muted small">{d.getMonth() + 1}/{d.getDate()} {d.getHours()}:{String(d.getMinutes()).padStart(2, '0')}</div>
                </span>
                <span className="small">{fmtMinutes(s.minutes)}</span>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
