'use client';

import { useEffect, useState } from 'react';
import { kakaoPlaceUrl } from '@/lib/kakao';
import { DAY_NAMES, bookingOk, hhmm, openStatus, toMin, won } from '@/lib/hours';

// 장소 상세 맨 위: 지금 열었는지 · 가격 · 예약
export default function PlaceInfo({ place, info, open24, onSave }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [f, setF] = useState(null);
  const kakaoUrl = place.place_url || kakaoPlaceUrl(place.kakao_id);
  const st = openStatus(info, open24);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  function begin() {
    setErr('');
    setF({
      is24: !!info?.is24, open: info?.open_min != null ? hhmm(info.open_min) : '', close: info?.close_min != null ? hhmm(info.close_min) : '',
      days: info?.closed_days || [], p2: info?.price_2h ?? '', pd: info?.price_day ?? '', url: info?.booking_url || '',
    });
    setEdit(true);
  }
  async function save(e) {
    e.preventDefault();
    if (!f.is24 && !!f.open !== !!f.close) return setErr('여는 시간과 닫는 시간을 둘 다 적어주세요.');
    if (!f.is24 && f.open && f.open === f.close) return setErr('하루 종일 열면 24시간을 눌러주세요.');
    const url = f.url.trim();
    if (url && !bookingOk(url)) return setErr('네이버 예약 주소(https://booking.naver.com/…)만 넣을 수 있어요.');
    const hours = !f.is24 && f.open;
    if (!f.is24 && !hours && f.p2 === '' && f.pd === '' && !url) return setErr('하나 이상 적어주세요.');
    setBusy(true);
    const ok = await onSave({
      is24: f.is24, open_min: hours ? toMin(f.open) : null, close_min: hours ? toMin(f.close) || 1440 : null,
      closed_days: f.days, price_2h: f.p2 === '' ? null : Number(f.p2), price_day: f.pd === '' ? null : Number(f.pd), booking_url: url || null,
    });
    setBusy(false);
    if (ok) setEdit(false);
  }

  return (
    <div className="pinfo">
      <div className={`open-line ${st.state}`} role="status">{st.text}</div>
      {(info?.price_2h != null || info?.price_day != null) && (
        <div className="prices">
          {info.price_2h != null && <span>2시간 <b>{won(info.price_2h)}</b></span>}
          {info.price_day != null && <span>하루 <b>{won(info.price_day)}</b></span>}
        </div>
      )}
      <div className="row">
        {info?.booking_url
          ? <a className="btn naver" href={info.booking_url} target="_blank" rel="noreferrer">네이버 예약</a>
          : kakaoUrl && <a className="btn kakao-info" href={kakaoUrl} target="_blank" rel="noreferrer">카카오맵에서 가격 보기</a>}
        <button className="btn" onClick={() => (edit ? setEdit(false) : begin())}>{edit ? '취소' : info ? '정보 고치기' : '정보 적기'}</button>
      </div>
      {info && <div className="muted tiny">{new Date(info.created_at).toLocaleDateString('ko-KR')} 이용자 제보 기준이에요. 공휴일은 다를 수 있어요.</div>}
      {edit && (
        <form className="sound-pick" onSubmit={save}>
          <button type="button" className={`chip ${f.is24 ? 'on' : ''}`} aria-pressed={f.is24} onClick={() => set('is24', !f.is24)}>24시간 열어요</button>
          {!f.is24 && (
            <>
              <div className="row">
                <label className="small">여는 시간<input type="time" value={f.open} onChange={(e) => set('open', e.target.value)} /></label>
                <label className="small">닫는 시간<input type="time" value={f.close} onChange={(e) => set('close', e.target.value)} /></label>
              </div>
              <div className="small">쉬는 요일</div>
              <div className="chips days">{DAY_NAMES.map((d, i) => <button type="button" key={d} className={`chip ${f.days.includes(i) ? 'on' : ''}`} aria-pressed={f.days.includes(i)} onClick={() => set('days', f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i])}>{d}</button>)}</div>
            </>
          )}
          <div className="row">
            <label className="small">2시간 가격<input type="number" inputMode="numeric" min="0" max="100000" placeholder="원" value={f.p2} onChange={(e) => set('p2', e.target.value)} /></label>
            <label className="small">하루 가격<input type="number" inputMode="numeric" min="0" max="200000" placeholder="원" value={f.pd} onChange={(e) => set('pd', e.target.value)} /></label>
          </div>
          <label className="small">네이버 예약 주소 (있으면)<input type="url" placeholder="https://booking.naver.com/…" value={f.url} onChange={(e) => set('url', e.target.value)} /></label>
          {err && <p className="error small">{err}</p>}
          <button className="btn primary" disabled={busy}>{busy ? '저장 중…' : '저장'}</button>
        </form>
      )}
    </div>
  );
}
