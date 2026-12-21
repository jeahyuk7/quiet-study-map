'use client';

// 카카오 키가 없을 때 쓰는 체험용 지도 (OpenStreetMap)
import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { levelOf } from '@/lib/noise';

const CENTER = [37.449, 126.703];

function Events({ addMode, onPick, focus }) {
  const map = useMap();
  useMapEvents({ click(e) { if (addMode) onPick(e.latlng); } });
  useEffect(() => {
    if (focus) map.panTo([focus.lat, focus.lng]);
  }, [focus, map]);
  return null;
}

export default function NoiseMap({ places, summaries, selectedKey, onSelect, addMode, onPick, kinds, myPos, focus, moodIds }) {
  return (
    <MapContainer center={CENTER} zoom={15} className="map" zoomControl={false}>
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Events addMode={addMode} onPick={onPick} focus={focus} />
      {places.filter((p) => kinds[p.kind] !== false && (!kinds.onlyMood || moodIds?.has(p.id))).map((p) => {
        const lv = levelOf(summaries[p.id]?.overall);
        const selected = selectedKey === `p:${p.id}`;
        return (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={selected ? 14 : 10}
            pathOptions={{ color: selected ? '#111' : '#fff', weight: selected ? 3 : 2, fillColor: lv ? lv.color : '#adb5bd', fillOpacity: 0.9 }}
            eventHandlers={{ click: () => onSelect(p) }}
          >
            <Tooltip direction="top" offset={[0, -8]}>{p.name} · {lv ? lv.label : '측정 전'}</Tooltip>
          </CircleMarker>
        );
      })}
      {myPos && <CircleMarker center={[myPos.lat, myPos.lng]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#1c7ed6', fillOpacity: 1 }} />}
    </MapContainer>
  );
}
