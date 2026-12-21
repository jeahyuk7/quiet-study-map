'use client';

// 개척: 우리 동네 공부 장소를 처음 재서 이름 남기기 + 개척왕 랭킹 + 땅따먹기
import { OPEN_BADGE_LIMIT } from '@/lib/social';

export default function Pioneer({ me, ranking, region, myCells, onShowTerritory, onOpenPlace, onGoMap, event }) {
  const mine = ranking?.find((r) => r.user_id === me?.id);
  const top = ranking?.slice(0, 10) || [];
  const badgeLeft = Math.max(0, OPEN_BADGE_LIMIT - (ranking?.length || 0));
  const pct = region?.total ? Math.round((region.done / region.total) * 100) : 0;

  return (
    <div className="page">
      <h2>🚩 개척</h2>
      <p className="muted small" style={{ marginTop: -6 }}>아직 아무도 안 잰 공부 장소에 가서 처음 소음을 재면, 그곳에 내 이름이 개척자로 남아요.</p>

      {event && (
        <div className="card contest">
          <div className="sec-head"><b>🏆 {event.title}</b><span className="small">{event.phase === 'soon' ? `D-${event.dday}` : event.phase === 'live' ? `마감 D-${event.dday}` : '종료'}</span></div>
          <div className="small"><b>{event.prize}</b></div>
          <div className="muted tiny" style={{ margin: '2px 0 8px' }}>
            {new Date(event.start).getMonth() + 1}/{new Date(event.start).getDate()} ~ {new Date(event.end).getMonth() + 1}/{new Date(event.end).getDate()} · 구월동 일대
          </div>
          {event.ranking === null || event.ranking === undefined ? <p className="muted small">불러오는 중…</p> : event.ranking.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>아직 땅 주인이 없어요. 구월동 공부 장소에서 공부하면 바로 1등!</p>
          ) : (
            <div className="member-list">
              {event.ranking.slice(0, 5).map((r, i) => (
                <div key={r.user_id} className={`member ${r.user_id === event.me ? 'me' : ''}`}>
                  <span className="rank">{i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
                  <span className="avatar" style={{ background: r.color }}>{r.nickname.slice(0, 1)}</span>
                  <div className="grow"><b>{r.nickname}{r.user_id === event.me ? ' (나)' : ''}</b></div>
                  <b>{r.cells}칸</b>
                </div>
              ))}
            </div>
          )}
          {event.ranking?.length > 5 && event.ranking.findIndex((r) => r.user_id === event.me) >= 5 && (
            <p className="small center">나는 {event.ranking.findIndex((r) => r.user_id === event.me) + 1}위 · {event.ranking.find((r) => r.user_id === event.me).cells}칸</p>
          )}
          <ul className="rules">{event.rules.map((t) => <li key={t}>{t}</li>)}{event.contact && <li>당첨자는 {event.contact}로 DM 주세요.</li>}</ul>
        </div>
      )}

      <div className="card pioneer-region">
        {region ? (
          <>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <b>{region.dong} 개척 현황</b>
              <span className="small"><b>{region.done}</b> / {region.total}곳</span>
            </div>
            <div className="bar"><div style={{ width: `${pct}%` }} /></div>
            <div className="muted tiny">스터디카페·독서실·도서관 기준 · {pct}% 개척됨{region.total ? '' : ' (이 동네에서 찾은 곳이 없어요)'}</div>
            {region.left?.length > 0 && (
              <>
                <div className="small" style={{ marginTop: 8 }}>아직 아무도 안 간 곳</div>
                <div className="chips">
                  {region.left.slice(0, 6).map((p) => (
                    <button key={p.kakao_id} className="chip" onClick={() => onOpenPlace(p)}>🏳️ {p.name}</button>
                  ))}
                </div>
              </>
            )}
            <div className="muted tiny" style={{ marginTop: 6 }}>지도를 다른 동네로 옮기면 그 동네 현황으로 바뀌어요.</div>
          </>
        ) : (
          <div className="muted small">지도를 동네 크기로 확대하면 개척 현황이 보여요. <button className="link-btn" onClick={onGoMap}>지도 열기</button></div>
        )}
      </div>

      <div className="card my-pioneer">
        {mine ? (
          <>
            <div className={`badge-big ${mine.badge_no <= OPEN_BADGE_LIMIT ? 'gold' : ''}`}>
              {mine.badge_no <= OPEN_BADGE_LIMIT ? `🏅 오픈 개척자 #${mine.badge_no}` : `🚩 개척자 #${mine.badge_no}`}
            </div>
            <div className="stat-row">
              <div className="stat"><div className="muted small">개척한 곳</div><b>{mine.places}곳</b></div>
              <div className="stat"><div className="muted small">내 땅</div><b>{myCells}칸</b></div>
              <div className="stat"><div className="muted small">순위</div><b>{ranking.indexOf(mine) + 1}위</b></div>
            </div>
          </>
        ) : (
          <>
            <b>아직 개척한 곳이 없어요</b>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {badgeLeft > 0
                ? `처음 개척한 ${OPEN_BADGE_LIMIT}명에게만 "오픈 개척자" 배지를 줘요. 남은 자리 ${badgeLeft}개!`
                : '공부 장소에 가서 처음으로 소음을 재보세요.'}
            </p>
          </>
        )}
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <b>🟩 땅따먹기</b>
          <button className="btn small-btn" onClick={onShowTerritory}>지도에서 보기</button>
        </div>
        <p className="muted small" style={{ margin: '6px 0 0' }}>
          지도를 약 270m 칸으로 나눠서, 최근 30일 동안 그 칸 안 공부 장소에서 가장 많이 공부한 사람이 땅 주인이 돼요.
          공부 1분 = 1점, 소음 측정 1번 = 5점. 공부를 쉬면 땅을 뺏길 수 있어요!
        </p>
      </div>

      <h3 style={{ marginBottom: 4 }}>👑 개척왕 TOP 10</h3>
      {ranking === null && <p className="muted">불러오는 중…</p>}
      {ranking?.length === 0 && <p className="muted small">아직 개척자가 없어요. 1호 개척자가 돼보세요!</p>}
      <div className="member-list">
        {top.map((r, i) => (
          <div key={r.user_id} className={`member ${r.user_id === me?.id ? 'me' : ''}`}>
            <span className="rank">{i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
            <span className="avatar" style={{ background: r.color }}>{r.nickname.slice(0, 1)}</span>
            <div className="grow">
              <b>{r.nickname}{r.user_id === me?.id ? ' (나)' : ''}</b>
              {r.badge_no <= OPEN_BADGE_LIMIT && <div className="tiny gold-text">오픈 개척자 #{r.badge_no}</div>}
            </div>
            <b>{r.places}곳</b>
          </div>
        ))}
      </div>
      {mine && ranking.indexOf(mine) >= 10 && <p className="small center">나는 {ranking.indexOf(mine) + 1}위 · {mine.places}곳</p>}
    </div>
  );
}
