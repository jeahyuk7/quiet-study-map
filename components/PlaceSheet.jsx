'use client';

import { useState } from 'react';
import { FACTS, REVIEW_TAGS, SLOTS, SOUNDS, VOTES, levelOf, slotOf, focusScore, focusBand, isRough, expectedScore } from '@/lib/noise';
import PlaceInfo from '@/components/PlaceInfo';
import { kakaoDirectionsUrl, kakaoPlaceUrl } from '@/lib/kakao';

const KIND_LABEL = { study: '스터디카페', library: '도서관', cafe: '카페', bookcafe: '북카페·서점', etc: '기타' };

function Steady({ s }) {
  if (!s) return null;
  return <span className={`steady ${s.tone}`}>{s.label}</span>;
}

function timeAgo(iso) {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}일 전` : new Date(iso).toLocaleDateString('ko-KR');
}

export default function PlaceSheet({
  place, phone, summary, facts, reviews, locks, distance,
  onVote, onFact, onReview, onMeasure, onStudy, onClose,
  visited, fav, onFav, checking, pioneer, score, rank, info, onInfo,
}) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [tags, setTags] = useState([]);
  const [saving, setSaving] = useState(false);
  const nowSlot = slotOf(new Date());
  const band = focusBand(score);
  const recentLv = levelOf(summary?.recent?.db);
  const kakaoUrl = place.place_url || kakaoPlaceUrl(place.kakao_id);

  async function submitReview(e) {
    e.preventDefault();
    if (!text.trim() && !tags.length) return;
    setSaving(true);
    await onReview(text.trim(), tags);
    setSaving(false);
    setWriting(false);
    setText('');
    setTags([]);
  }

  return (
    <div className="sheet detail">
      <div className="sheet-head">
        <div>
          <div className="muted small">
            {KIND_LABEL[place.kind] || place.category}
            {distance != null ? ` · ${distance < 1000 ? `${Math.round(distance)}m` : `${(distance / 1000).toFixed(1)}km`}` : ''}
          </div>
          <h2>{place.name}</h2>
          {place.address && <div className="muted small">{place.address}</div>}
        </div>
        <div className="head-btns">
          <button className={`icon star ${fav ? 'on' : ''}`} onClick={onFav} aria-label={fav ? '즐겨찾기 해제' : '즐겨찾기'} aria-pressed={fav}>{fav ? '★' : '☆'}</button>
          <button className="icon" onClick={onClose} aria-label="닫기">✕</button>
        </div>
      </div>

      <PlaceInfo place={place} info={info} open24={facts?.open24?.verdict === true} onSave={onInfo} />

      <div className={`pioneer-line ${pioneer ? '' : 'open'}`}>
        {pioneer
          ? <>🚩 개척자 <b style={{ color: pioneer.color }}>{pioneer.nickname}</b>{pioneer.isMe ? ' (나)' : ''}</>
          : <>🏳️ 아직 개척자가 없어요 · 여기서 처음 소음을 재면 내 이름이 남아요</>}
      </div>

      <div className="links">
        {visited && <span className="chip visited">📍 방문 인증됨</span>}
        {phone && <a className="chip" href={`tel:${phone}`}>📞 {phone}</a>}
        {kakaoUrl && <a className="chip" href={kakaoUrl} target="_blank" rel="noreferrer">카카오맵 리뷰·사진</a>}
        <a className="chip" href={kakaoDirectionsUrl(place.name, place.lat, place.lng)} target="_blank" rel="noreferrer">길찾기</a>
      </div>

      {/* 소음 */}
      <section>
        <h3>집중 점수 <span className="muted tiny">{SLOTS[nowSlot]} 기준</span></h3>
        {band ? (
          <div className="score-box" style={{ borderColor: band.color }}>
            <div className="score-num" style={{ color: band.color }}>{score}<span>점</span></div>
            <div>
              <b style={{ color: band.color }}>{band.label}</b>
              {isRough(summary) && <div className="rough">기록 {summary?.count || 0}개뿐이라 아직 대략적이에요 · 한 번 재주면 정확해져요</div>}
              {rank && <div className="small">근처 공부 장소 {rank.total}곳 중 <b>{rank.rank}위</b>{rank.top <= 30 ? ` · 상위 ${rank.top}%` : ''}</div>}
              <div className="muted tiny">소음 크기 + 대화·음악·튀는 소리 + 다녀온 사람들 투표로 매긴 점수</div>
            </div>
          </div>
        ) : (
          <div className="score-box est">
            <div className="score-num">{expectedScore(place.kind)}<span>점</span></div>
            <div>
              <b>예상 점수</b>
              <div className="small">아직 아무도 안 쟀어요. {KIND_LABEL[place.kind] || '이런 곳'} 평균으로 깔아둔 점수예요.</div>
              <div className="muted tiny">처음 재면 실제 점수로 바뀌고, 내가 1호 개척자가 돼요 🚩</div>
            </div>
          </div>
        )}
        {summary?.recent && (
          <div className="recent" style={{ borderColor: recentLv.color }}>
            <span className="slot-dot" style={{ background: recentLv.color }} />
            {timeAgo(new Date(Date.now() - summary.recent.minutesAgo * 60000))} 측정: <b>{recentLv.label}</b>
          </div>
        )}
        <div className="tags">
          {summary?.overall != null && <span className="tag" title="폰마다 마이크가 달라 대략적인 값이에요">참고 약 {Math.round(summary.overall)}dB</span>}
          <Steady s={summary?.steady} />
          <Steady s={summary?.spikes} />
          {summary?.count ? <span className="tag">측정 {summary.count}회</span> : null}
        </div>
        {summary?.sound && (
          <div className="sound-line">
            주로 들리는 소리: <b>{SOUNDS[summary.sound.key]}</b>
            <span className="muted tiny"> ({summary.sound.total}명 중 {summary.sound.count}명)</span>
          </div>
        )}
        {summary?.excluded > 0 && (
          <div className="muted tiny">잠깐 튄 소리로 표시된 기록 {summary.excluded}개는 평소 소음 계산에서 뺐어요.</div>
        )}
        <div className="slots">
          {Object.entries(SLOTS).map(([key, label]) => {
            const s = summary?.bySlot[key];
            const sc = s?.median != null ? focusScore(summary, key, s.median) : null;
            const lv = focusBand(sc);
            return (
              <div key={key} className={`slot ${key === nowSlot ? 'now' : ''}`}>
                <div className="small">{label}{key === nowSlot ? ' · 지금' : ''}</div>
                <div className="slot-dot" style={{ background: lv ? lv.color : '#dee2e6' }} />
                <div className="small">{lv ? <><b>{sc}점</b> {lv.label.replace('집중 ', '')}</> : '정보 없음'}</div>
                <Steady s={s?.steady} />
              </div>
            );
          })}
        </div>
        <div className="votes">
          <div className="small muted">다녀왔다면 3초 투표</div>
          <div className="row">
            {Object.entries(VOTES).map(([v, label]) => (
              <button key={v} className="btn vote" disabled={locks.vote} onClick={() => onVote(Number(v))}>
                {label}<span className="muted tiny"> {summary?.votes?.[v] || 0}</span>
              </button>
            ))}
          </div>
          {locks.vote && <div className="muted tiny">투표 고마워요! 이 장소는 3시간 뒤에 다시 투표할 수 있어요.</div>}
        </div>
      </section>

      {/* 편의 정보 */}
      <section>
        <h3>편의 정보 <span className="muted tiny">이용자 제보</span></h3>
        <div className="facts">
          {Object.entries(FACTS).map(([k, label]) => {
            const f = facts?.[k] || { yes: 0, no: 0, verdict: null };
            const locked = locks.facts?.[k];
            return (
              <div key={k} className="fact">
                <div className="fact-name">{label}</div>
                <div className={`fact-verdict ${f.verdict === true ? 'yes' : f.verdict === false ? 'no' : ''}`}>
                  {f.verdict === true ? '있어요' : f.verdict === false ? '없어요' : f.yes || f.no ? '의견 갈림' : '정보 없음'}
                </div>
                <div className="fact-btns">
                  <button disabled={locked} onClick={() => onFact(k, true)} aria-label={`${label} 있어요`}>⭕ {f.yes}</button>
                  <button disabled={locked} onClick={() => onFact(k, false)} aria-label={`${label} 없어요`}>❌ {f.no}</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 리뷰 */}
      <section>
        <div className="sec-head">
          <h3>리뷰 <span className="muted tiny">{reviews.length}개</span></h3>
          {!writing && (
            <button className="chip" disabled={locks.review} onClick={() => setWriting(true)}>
              {locks.review ? '오늘 작성 완료' : '✏️ 리뷰 쓰기'}
            </button>
          )}
        </div>
        {writing && (
          <form className="review-form" onSubmit={submitReview}>
            <div className="chips">
              {REVIEW_TAGS.map((t) => (
                <button type="button" key={t} className={`chip ${tags.includes(t) ? 'on' : ''}`}
                  onClick={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))}>{t}</button>
              ))}
            </div>
            <textarea maxLength={300} rows={3} placeholder="공부하기 어땠어요? (최대 300자)" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="row">
              <button type="button" className="btn" onClick={() => setWriting(false)}>취소</button>
              <button className="btn primary" disabled={saving || (!text.trim() && !tags.length)}>{saving ? '저장 중…' : '올리기'}</button>
            </div>
          </form>
        )}
        {!reviews.length && !writing && <p className="muted small">아직 리뷰가 없어요. 첫 리뷰를 남겨주세요.</p>}
        {!visited && <p className="muted tiny">투표·편의 정보·리뷰는 이 장소에 직접 와 있거나 24시간 안에 다녀온 경우에만 남길 수 있어요.</p>}
        {reviews.slice(0, 20).map((r) => (
          <div key={r.id} className="review">
            {r.tags?.length > 0 && <div className="chips">{r.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>}
            {r.text && <p>{r.text}</p>}
            <div className="muted tiny">{timeAgo(r.created_at)}</div>
          </div>
        ))}
      </section>

      <div className="sheet-actions">
        <button className="btn" onClick={onMeasure} disabled={checking}>{checking ? '📍 위치 확인 중…' : '🎙️ 10초 재기'}</button>
        <button className="btn primary" onClick={onStudy}>⏱️ 여기서 공부 시작</button>
      </div>
    </div>
  );
}
