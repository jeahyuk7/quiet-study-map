'use client';

// 카카오 키가 없을 때 쓰는 체험용 지도 (OpenStreetMap)
import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, Rectangle, useMap, useMapEvents } from 'react-leaflet';
import { cellBounds } from '@/lib/social';
import { focusBand, expectedScore } from '@/lib/noise';

const CENTER = [37.449, 126.703];

function Events({ addMode, onPick, focus, onView }) {
  const map = useMap();
  const report = () => {
    const b = map.getBounds();
    const c = map.getCenter();
    onView?.({ lat: c.lat, lng: c.lng, level: 19 - map.getZoom(), minLat: b.getSouth(), maxLat: b.getNorth(), minLng: b.getWest(), maxLng: b.getEast() });
  };
  useMapEvents({ click(e) { if (addMode) onPick(e.latlng); }, moveend: report });
  useEffect(() => { report(); }, []);
  useEffect(() => {
    if (focus) map.panTo([focus.lat, focus.lng]);
  }, [focus, map]);
  return null;
}

export default function NoiseMap({ places, summaries, scores = {}, selectedKey, onSelect, addMode, onPick, kinds, myPos, focus, moodIds, onView, cells, myId }) {
  return (
    <MapContainer center={CENTER} zoom={15} className="map" zoomControl={false}>
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Events addMode={addMode} onPick={onPick} focus={focus} onView={onView} />
      {(cells || []).map((c) => {
        const b = cellBounds(c);
        const mine = c.user_id === myId;
        return (
          <Rectangle key={`${c.cy}:${c.cx}`} bounds={[[b.south, b.west], [b.north, b.east]]}
            pathOptions={{ color: c.color, weight: mine ? 3 : 1, fillColor: c.color, fillOpacity: mine ? 0.38 : 0.22 }}>
            <Tooltip permanent direction="top">{mine ? '🚩 내 땅' : c.nickname}</Tooltip>
          </Rectangle>
        );
      })}
      {places.filter((p) => kinds[p.kind] !== false && (!kinds.onlyMood || moodIds?.has(p.id))).map((p) => {
        const lv = focusBand(scores[p.id]);
        const selected = selectedKey === `p:${p.id}`;
        return (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={selected ? 14 : 10}
            pathOptions={{ color: selected ? '#111' : '#fff', weight: selected ? 3 : 2, fillColor: lv ? lv.color : '#adb5bd', fillOpacity: 0.9 }}
            eventHandlers={{ click: () => onSelect(p) }}
          >
            <Tooltip direction="top" offset={[0, -8]}>{p.name} · {lv ? `${scores[p.id]}점 ${lv.label}` : `예상 ${expectedScore(p.kind)}점`}</Tooltip>
          </CircleMarker>
        );
      })}
      {myPos && <CircleMarker center={[myPos.lat, myPos.lng]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#1c7ed6', fillOpacity: 1 }} />}
    </MapContainer>
  );
}
