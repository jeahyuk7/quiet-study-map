'use client';

import { useState } from 'react';
import { HAS_KAKAO, searchPlaces } from '@/lib/kakao';

const KINDS = [['study', '스터디카페'], ['library', '도서관'], ['cafe', '카페'], ['bookcafe', '북카페·서점'], ['etc', '기타']];

// pickedLatLng 이 있으면 지도에서 찍은 위치에 이름만 붙여 추가, 없으면 카카오 검색
export default function AddPlaceForm({ pickedLatLng, onChoose, onSubmit, onPickOnMap, onCancel }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState(HAS_KAKAO ? '' : '카카오 키가 없어 검색을 쓸 수 없어요. 지도에서 직접 찍어 주세요.');
  const [name, setName] = useState('');
  const [kind, setKind] = useState('study');
  const [saving, setSaving] = useState(false);

  async function search(e) {
    e.preventDefault();
    if (!q.trim() || !HAS_KAKAO) return;
    setSearching(true);
    setMsg('');
    try {
      const items = await searchPlaces(q.trim());
      if (!items.length) setMsg('검색 결과가 없어요. "동네 이름 + 가게 이름"으로 다시 검색해 보세요.');
      setResults(items);
    } catch {
      setMsg('검색에 실패했어요.');
    }
    setSearching(false);
  }

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    await onSubmit({ name: name.trim(), kind, category: KINDS.find((k) => k[0] === kind)[1], ...pickedLatLng });
    setSaving(false);
  }

  return (
    <div className="modal-bg" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {!pickedLatLng ? (
          <>
            <h3>장소 검색</h3>
            <form className="row" onSubmit={search}>
              <input autoFocus placeholder="예: 구월동 스터디카페" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn primary" style={{ flex: 'none' }} disabled={searching || !HAS_KAKAO}>{searching ? '…' : '검색'}</button>
            </form>
            {msg && <p className="muted small">{msg}</p>}
            <div>
              {results.map((r) => (
                <button key={r.kakao_id} className="list-item" onClick={() => onChoose(r)}>
                  <span className="grow">
                    <b>{r.name}</b>
                    <div className="muted small">{r.address}</div>
                  </span>
                </button>
              ))}
            </div>
            <div className="row">
              <button className="btn" onClick={onCancel}>취소</button>
              <button className="btn" onClick={onPickOnMap}>지도에서 직접 찍기</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3>찍은 위치에 장소 추가</h3>
            <input autoFocus placeholder="장소 이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            <div className="chips">
              {KINDS.map(([k, label]) => (
                <button type="button" key={k} className={`chip ${k === kind ? 'on' : ''}`} onClick={() => setKind(k)}>{label}</button>
              ))}
            </div>
            <div className="row">
              <button type="button" className="btn" onClick={onCancel}>취소</button>
              <button className="btn primary" disabled={saving || !name.trim()}>{saving ? '저장 중…' : '추가'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
