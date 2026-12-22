'use client';

import { useEffect, useRef, useState } from 'react';
import { focusBand, expectedScore } from '@/lib/noise';
import { loadKakao, searchNearby, setLastCenter } from '@/lib/kakao';
import { cellBounds } from '@/lib/social';

const CENTER = { lat: 37.449, lng: 126.703 }; // 인천 구월동 근처
const NEARBY_MAX_LEVEL = 5; // 이보다 멀리 보면 후보 검색 안 함 (쿼터 보호)
const CAFE_MAX_LEVEL = 3; // 카페는 수가 많아서 이만큼 확대했을 때만

const KIND_ICON = { study: '📚', library: '🏛️', cafe: '☕', bookcafe: '📖' };
// 테두리 = 장소 종류, 안쪽 = 소음 단계(기록 없으면 흰색)
export const KIND_COLOR = { study: '#5f3dc4', library: '#1971c2', cafe: '#9c6644', bookcafe: '#2b8a3e', etc: '#495057' };

function dotPin({ ring, label, color }) {
  const el = document.createElement('div');
  el.className = 'pin dot';
  el.title = label;
  el.style.cssText = `width:14px;height:14px;border-radius:50%;cursor:pointer;background:${color || '#fff'};border:3px solid ${ring || '#495057'};box-shadow:0 1px 3px rgba(0,0,0,.35);`;
  return el;
}

function pin({ color, size, selected, hollow, icon, label, name, ring, num, est }) {
  const wrap = document.createElement('div');
  wrap.className = 'pin';
  wrap.title = label;
  wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:pointer;';
  const el = document.createElement('div');
  el.style.cssText =
    `width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;` +
    `font-size:${Math.round(size * (num ? 0.42 : 0.5))}px;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.35);` +
    (num ? 'color:#fff;font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.35);' : '') +
    (est ? `color:#868e96;font-weight:800;font-size:${Math.round(size * 0.4)}px;border-style:dashed !important;` : '') +
    `background:${hollow ? '#fff' : color};border:${selected ? 4 : 3}px solid ${ring || '#495057'};` +
    (selected ? 'outline:2px solid #111;outline-offset:1px;' : '');
  el.textContent = icon || '';
  wrap.appendChild(el);
  if (name) {
    const t = document.createElement('div');
    t.textContent = name.length > 12 ? name.slice(0, 12) + '…' : name;
    t.style.cssText = 'margin-top:2px;font-size:11px;font-weight:700;color:#212529;white-space:nowrap;' +
      'text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;';
    wrap.appendChild(t);
  }
  return wrap;
}

export default function KakaoMap({
  places, summaries, scores = {}, selectedKey, onSelect, addMode, onPick, onCandidate, onCandidates,
  kinds, myPos, focus, onZoomHint, moodIds, favIds, onView, cells, myId, mode = 'explore', topKeys,
}) {
  const el = useRef(null);
  const map = useRef(null);
  const overlays = useRef([]);
  const candOverlays = useRef([]);
  const meOverlay = useRef(null);
  const cellShapes = useRef([]);
  const cb = useRef({});
  const kindsRef = useRef(kinds);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [candidates, setCandidates] = useState([]);
  cb.current = { addMode, onPick, onSelect, onCandidate, onCandidates, onZoomHint, onView };
  kindsRef.current = kinds;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  async function refreshNearby() {
    const m = map.current;
    if (!m) return;
    const c = m.getCenter();
    setLastCenter({ lat: c.getLat(), lng: c.getLng() });
    const level = m.getLevel();
    const b = m.getBounds();
    cb.current.onView?.({
      lat: c.getLat(), lng: c.getLng(), level,
      minLat: b.getSouthWest().getLat(), maxLat: b.getNorthEast().getLat(),
      minLng: b.getSouthWest().getLng(), maxLng: b.getNorthEast().getLng(),
    });
    const k = kindsRef.current;
    if (modeRef.current === 'mine') { cb.current.onZoomHint?.(false); setCandidates([]); return; }
    if (level > NEARBY_MAX_LEVEL || k.onlyMood) {
      cb.current.onZoomHint?.(k.onlyMood ? false : 'far');
      setCandidates([]);
      return;
    }
    const cafeHidden = k.cafe && level > CAFE_MAX_LEVEL;
    cb.current.onZoomHint?.(cafeHidden ? 'cafe' : false);
    const found = await searchNearby(m.getBounds(), { ...k, cafe: k.cafe && !cafeHidden });
    setCandidates(found);
  }

  useEffect(() => {
    let dead = false;
    let timer;
    loadKakao()
      .then((kakao) => {
        if (dead || map.current) return;
        const m = new kakao.maps.Map(el.current, {
          center: new kakao.maps.LatLng(CENTER.lat, CENTER.lng),
          level: 4,
        });
        map.current = m;
        kakao.maps.event.addListener(m, 'click', (e) => {
          const { addMode, onPick } = cb.current;
          if (addMode) onPick({ lat: e.latLng.getLat(), lng: e.latLng.getLng() });
        });
        kakao.maps.event.addListener(m, 'idle', () => {
          clearTimeout(timer);
          timer = setTimeout(refreshNearby, 400);
        });
        setReady(true);
        refreshNearby();
      })
      .catch(() => setFailed(true));
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, []);

  // 종류 필터 바뀌면 다시 검색
  useEffect(() => {
    if (ready) refreshNearby();
  }, [ready, kinds.study, kinds.library, kinds.cafe, kinds.bookcafe, kinds.onlyMood, mode]);

  // 등록 안 된 후보만 목록으로 올려 보내기
  const registeredIds = new Set(places.map((p) => p.kakao_id).filter(Boolean));
  const fresh = candidates.filter((c) => !registeredIds.has(c.kakao_id));
  useEffect(() => {
    cb.current.onCandidates?.(fresh);
  }, [candidates, places]);

  // 등록된 장소 (소음 색)
  useEffect(() => {
    if (!ready) return;
    const { kakao } = window;
    overlays.current.forEach((o) => o.setMap(null));
    overlays.current = places
      .filter((p) => kinds[p.kind] !== false && (!kinds.onlyMood || moodIds?.has(p.id)))
      .map((p) => {
        const sc = scores[p.id];
        const lv = focusBand(sc);
        const selected = selectedKey === `p:${p.id}`;
        const small = mode === 'explore' && !selected && !topKeys?.has(`p:${p.id}`) && !favIds?.includes(p.id);
        const content = small ? dotPin({ ring: KIND_COLOR[p.kind], color: lv?.color, label: `${p.name} · ${lv ? `${sc}점` : `예상 ${expectedScore(p.kind)}점`}` }) : pin({
          color: lv ? lv.color : '#868e96',
          size: selected ? 38 : 32,
          selected,
          hollow: sc == null,
          icon: String(sc != null ? sc : expectedScore(p.kind)),
          num: sc != null,
          est: sc == null,
          name: (favIds?.includes(p.id) ? '⭐ ' : '') + p.name,
          ring: KIND_COLOR[p.kind],
          label: `${p.name} · ${lv ? `집중 점수 ${sc}점 ${lv.label}` : `예상 ${expectedScore(p.kind)}점 · 아직 아무도 안 쟀어요`}`,
        });
        content.addEventListener('click', (e) => { e.stopPropagation(); cb.current.onSelect(p); });
        const o = new kakao.maps.CustomOverlay({
          position: new kakao.maps.LatLng(p.lat, p.lng),
          content, xAnchor: 0.5, yAnchor: small ? 0.5 : 0.3, zIndex: selected ? 20 : small ? 6 : 10, clickable: true,
        });
        o.setMap(map.current);
        return o;
      });
  }, [ready, places, summaries, selectedKey, kinds, moodIds, favIds, mode, topKeys]);

  // 아직 기록 없는 근처 장소 (흰 핀) — 저장하지 않고 화면에만
  useEffect(() => {
    if (!ready) return;
    const { kakao } = window;
    candOverlays.current.forEach((o) => o.setMap(null));
    candOverlays.current = fresh.map((c) => {
      const selected = selectedKey === `k:${c.kakao_id}`;
      const small = !selected && !topKeys?.has(`k:${c.kakao_id}`);
      const content = small ? dotPin({ ring: KIND_COLOR[c.kind], label: `${c.name} · 예상 ${expectedScore(c.kind)}점` }) : pin({ hollow: true, est: true, selected, size: selected ? 36 : 30, icon: String(expectedScore(c.kind)), name: c.name, ring: KIND_COLOR[c.kind], label: `${c.name} · 예상 ${expectedScore(c.kind)}점 · 아직 아무도 안 쟀어요` });
      content.addEventListener('click', (e) => { e.stopPropagation(); cb.current.onCandidate(c); });
      const o = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(c.lat, c.lng),
        content, xAnchor: 0.5, yAnchor: small ? 0.5 : 0.3, zIndex: selected ? 20 : small ? 4 : 5, clickable: true,
      });
      o.setMap(map.current);
      return o;
    });
  }, [ready, candidates, places, selectedKey, topKeys]);

  // 땅따먹기: 칸마다 주인 색 (내 땅은 진하게)
  useEffect(() => {
    if (!ready) return;
    const { kakao } = window;
    cellShapes.current.forEach((o) => o.setMap(null));
    cellShapes.current = (cells || []).flatMap((c) => {
      const b = cellBounds(c);
      const mine = c.user_id === myId;
      const rect = new kakao.maps.Rectangle({
        bounds: new kakao.maps.LatLngBounds(new kakao.maps.LatLng(b.south, b.west), new kakao.maps.LatLng(b.north, b.east)),
        strokeWeight: mine ? 3 : 1, strokeColor: c.color, strokeOpacity: 0.9,
        fillColor: c.color, fillOpacity: mine ? 0.38 : 0.22, zIndex: 1,
      });
      rect.setMap(map.current);
      const tag = document.createElement('div');
      tag.className = 'cell-tag';
      tag.textContent = `${mine ? '🚩 내 땅' : c.nickname}`;
      tag.style.borderColor = c.color;
      const label = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(b.north, (b.west + b.east) / 2), content: tag, xAnchor: 0.5, yAnchor: 0, zIndex: 2,
      });
      label.setMap(map.current);
      return [rect, label];
    });
  }, [ready, cells, myId]);

  // 내 위치
  useEffect(() => {
    if (!ready || !myPos) return;
    const { kakao } = window;
    meOverlay.current?.setMap(null);
    const dot = document.createElement('div');
    dot.className = 'me-dot';
    meOverlay.current = new kakao.maps.CustomOverlay({
      position: new kakao.maps.LatLng(myPos.lat, myPos.lng), content: dot, xAnchor: 0.5, yAnchor: 0.5, zIndex: 30,
    });
    meOverlay.current.setMap(map.current);
  }, [ready, myPos]);

  // 특정 위치로 이동 (선택한 장소, 내 위치)
  useEffect(() => {
    if (!ready || !focus) return;
    const ll = new window.kakao.maps.LatLng(focus.lat, focus.lng);
    if (focus.zoom && map.current.getLevel() > focus.zoom) map.current.setLevel(focus.zoom);
    map.current.panTo(ll);
  }, [ready, focus]);

  return (
    <>
      <div ref={el} className="map" />
      {failed && <div className="banner error">카카오맵을 불러오지 못했어요. JavaScript 키와 등록한 도메인을 확인해 주세요.</div>}
    </>
  );
}
