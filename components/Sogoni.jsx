'use client';

// 소곤이 v2: 공부 시간만큼 자라는 사막여우.
// stage 1~4 (아기 / 꼬마 / 안경 / 학자), mood: neutral | calm | noisy | sad | happy
import { useId } from 'react';

export { stageInfo } from '@/lib/level';
import { useLook, BRANCHES } from '@/lib/level';
const STAGE_NAMES = ['아기 소곤이', '꼬마 소곤이', '안경 소곤이'];

const C = {
  line: '#7A4B2E', fur1: '#F6CF98', fur2: '#E9A964', back: '#DB9050',
  cream: '#FFF6E8', ear1: '#FFC9B5', ear2: '#F59E8B', eye: '#2E2027',
  blush: '#FF8F8F', nose: '#3A2A2E', tip: '#FFF1DC',
};
const S = `stroke="${C.line}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

function defs(id) {
  return `<defs>
  <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.fur1}"/><stop offset="1" stop-color="${C.fur2}"/></linearGradient>
  <linearGradient id="${id}e" x1="0" y1="1" x2="0.3" y2="0"><stop offset="0" stop-color="${C.ear2}"/><stop offset="1" stop-color="${C.ear1}"/></linearGradient>
  <radialGradient id="${id}c" cx="0.5" cy="0.35" r="0.7"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="${C.cream}"/></radialGradient>
</defs>`;
}

// 귀: 왼쪽 귀를 그리고 오른쪽은 좌우 반전. angle = 접힘 정도
function ear(id, side, [angle, k]) {
  const flip = side === 'r' ? 'translate(200 0) scale(-1 1)' : '';
  return `<g transform="${flip}"><g transform="translate(74 80) rotate(${angle}) scale(${k}) translate(-74 -80)">
    <path d="M60 86 C44 66 26 34 24 8 C24 4 28 3 31 5 C54 20 80 44 92 70 Z" fill="url(#${id}f)" ${S}/>
    <path d="M64 80 C52 64 39 40 35 20 C52 34 72 52 82 70 Z" fill="url(#${id}e)"/>
    <path d="M60 82 C54 74 52 66 54 58 C58 66 62 72 66 76 C66 68 66 62 70 56 C72 64 74 70 76 74 C78 68 80 64 84 62 C84 70 84 76 82 80 Z" fill="${C.cream}"/>
  </g></g>`;
}

function earAngle(mood) {
  const one = { calm: [3, 1], noisy: [-58, 0.72], sad: [-38, 0.84], happy: [-8, 1], neutral: [0, 1],
    surprised: [4, 1], annoyed: [-24, 0.94], sleepy: [-32, 0.9], shh: [3, 1], night: [-18, 0.95], cool: [-6, 1], petted: [-26, 0.92] }[mood];
  if (mood === 'dizzy') return [[-42, 0.85], [6, 0.94]];
  return [one || [0, 1], one || [0, 1]];
}

function tail(id) {
  return `<path d="M128 182 C156 182 178 166 182 140 C184 124 176 110 166 104 C170 122 160 142 140 152 C132 156 126 160 122 166 Z" fill="url(#${id}f)" ${S}/>
  <path d="M166 104 C176 110 184 124 182 140 C180 150 175 158 168 164 C172 148 172 124 166 104 Z" fill="${C.tip}"/>`;
}

function body(id, stage) {
  return `<path d="M62 176 C60 152 78 138 100 138 C122 138 140 152 138 176 C137 192 122 198 100 198 C78 198 63 192 62 176 Z" fill="url(#${id}f)" ${S}/>
  <path d="M82 158 C82 148 118 148 118 158 C120 176 112 190 100 190 C88 190 80 176 82 158 Z" fill="url(#${id}c)"/>
  <ellipse cx="82" cy="197" rx="14" ry="7.5" fill="${C.fur2}" ${S}/>
  <ellipse cx="118" cy="197" rx="14" ry="7.5" fill="${C.fur2}" ${S}/>`;
}

function head(id) {
  // 볼털이 삐죽 나온 넓은 얼굴
  return `<path d="M86 70 Q90 50 100 58 Q108 46 114 70 Z" fill="${C.fur1}" ${S}/>
  <path d="M100 60 C130 60 152 76 156 100 C162 104 166 112 160 118 C164 124 160 132 152 132 C144 148 124 156 100 156 C76 156 56 148 48 132 C40 132 36 124 40 118 C34 112 38 104 44 100 C48 76 70 60 100 60 Z" fill="url(#${id}f)" ${S}/>
  <path d="M100 96 C86 88 62 94 58 114 C56 134 78 150 100 150 C122 150 144 134 142 114 C138 94 114 88 100 96 Z" fill="url(#${id}c)"/>`;
}

function eyes(mood) {
  const open = (x) => `<ellipse cx="${x}" cy="108" rx="9" ry="11" fill="${C.eye}"/>
    <circle cx="${x - 3}" cy="103.5" r="3.6" fill="#fff"/><circle cx="${x + 3.5}" cy="112.5" r="1.6" fill="#fff"/>`;
  const arc = (x) => `<path d="M${x - 9} 111 Q${x} 99 ${x + 9} 111" fill="none" stroke="${C.eye}" stroke-width="3.6" stroke-linecap="round"/>`;
  const lids = (x) => `<ellipse cx="${x}" cy="110" rx="8.5" ry="8" fill="${C.eye}"/><circle cx="${x - 2.5}" cy="112" r="2.2" fill="#fff"/>
        <path d="M${x - 11} 106 Q${x} 101 ${x + 11} 106 L${x + 11} 100 L${x - 11} 100 Z" fill="${C.cream}"/>
        <path d="M${x - 10} 106 Q${x} 102 ${x + 10} 106" fill="none" stroke="${C.eye}" stroke-width="3" stroke-linecap="round"/>`;
  switch (mood) {
    case 'petted':
      return arc(78) + arc(122);
    case 'surprised':
      return [78, 122].map((x) => `<circle cx="${x}" cy="107" r="11" fill="#fff" stroke="${C.eye}" stroke-width="2.6"/><circle cx="${x}" cy="108" r="5" fill="${C.eye}"/><circle cx="${x - 1.6}" cy="106.4" r="1.6" fill="#fff"/>`).join('');
    case 'annoyed':
      return `<path d="M69 110 L87 110 M113 110 L131 110" stroke="${C.eye}" stroke-width="4" stroke-linecap="round"/>
        <path d="M68 99 L86 104 M132 99 L114 104" stroke="${C.line}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="80" cy="113" rx="4" ry="2" fill="${C.eye}"/><ellipse cx="120" cy="113" rx="4" ry="2" fill="${C.eye}"/>`;
    case 'dizzy':
      return [78, 122].map((x) => `<path d="M${x} 108 m-2 0 a2 2 0 1 1 4 0 a4 4 0 1 1 -8 0 a6 6 0 1 1 12 0 a8 8 0 1 1 -16 0" fill="none" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/>`).join('');
    case 'sleepy':
      return [78, 122].map((x) => `<path d="M${x - 9} 107 Q${x} 115 ${x + 9} 107" fill="none" stroke="${C.eye}" stroke-width="3.4" stroke-linecap="round"/>`).join('');
    case 'shh':
      return arc(78) + open(122);
    case 'night':
      return lids(78) + lids(122) + `<path d="M69 121 Q78 126 87 121 M113 121 Q122 126 131 121" fill="none" stroke="#9775FA" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`;
    case 'cool':
      return `<path d="M62 101 L94 101 L92 112 C91 119 66 120 64 112 Z M106 101 L138 101 L136 112 C134 120 109 119 108 112 Z" fill="#212529" stroke="#000" stroke-width="2"/>
        <path d="M94 104 Q100 100 106 104" fill="none" stroke="#000" stroke-width="3"/><path d="M68 105 l8 0 M112 105 l8 0" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>`;
    case 'happy':
      return [78, 122].map((x) => `<path d="M${x - 9} 111 Q${x} 99 ${x + 9} 111" fill="none" stroke="${C.eye}" stroke-width="3.6" stroke-linecap="round"/>`).join('');
    case 'calm': // 차분하게 집중: 눈꺼풀 반쯤
      return [78, 122].map((x) => `<ellipse cx="${x}" cy="110" rx="8.5" ry="8" fill="${C.eye}"/><circle cx="${x - 2.5}" cy="112" r="2.2" fill="#fff"/>
        <path d="M${x - 11} 106 Q${x} 101 ${x + 11} 106 L${x + 11} 100 L${x - 11} 100 Z" fill="${C.cream}"/>
        <path d="M${x - 10} 106 Q${x} 102 ${x + 10} 106" fill="none" stroke="${C.eye}" stroke-width="3" stroke-linecap="round"/>`).join('');
    case 'noisy': // 질끈 > <
      return `<path d="M70 102 L84 109 L70 116" fill="none" stroke="${C.eye}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M130 102 L116 109 L130 116" fill="none" stroke="${C.eye}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'sad':
      return [78, 122].map((x) => `${open(x)}`).join('') +
        `<path d="M68 96 Q76 92 86 96" fill="none" stroke="${C.line}" stroke-width="2.6" stroke-linecap="round" transform="rotate(-12 77 95)"/>
         <path d="M114 96 Q124 92 132 96" fill="none" stroke="${C.line}" stroke-width="2.6" stroke-linecap="round" transform="rotate(12 123 95)"/>
         <path d="M86 118 C84 124 84 128 87 130 C90 128 90 124 86 118 Z" fill="#8FD3FF" stroke="#4BA3E3" stroke-width="1.4"/>`;
    default:
      return open(78) + open(122);
  }
}

function face(mood) {
  const nose = `<path d="M94 121 C94 118 106 118 106 121 C106 125 102 127 100 127 C98 127 94 125 94 121 Z" fill="${C.nose}"/><ellipse cx="98" cy="120.5" rx="2.2" ry="1.2" fill="#fff" opacity=".7"/>`;
  const blush = `<ellipse cx="64" cy="126" rx="9" ry="5" fill="${C.blush}" opacity=".45"/><ellipse cx="136" cy="126" rx="9" ry="5" fill="${C.blush}" opacity=".45"/>`;
  const mouth = {
    happy: `<path d="M91 130 Q100 146 109 130 Z" fill="#9B3B45" stroke="${C.eye}" stroke-width="2.4" stroke-linejoin="round"/><path d="M95 136 Q100 133 105 136 Q103 141 100 141 Q97 141 95 136 Z" fill="#FF8A93"/>`,
    noisy: `<path d="M90 135 q3 -4 6 0 t6 0 t6 0" fill="none" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/>`,
    sad: `<path d="M93 136 Q100 130 107 136" fill="none" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/>`,
    calm: `<path d="M95 131 Q100 135 100 130 Q100 135 105 131" fill="none" stroke="${C.eye}" stroke-width="2.4" stroke-linecap="round"/>`,
    neutral: `<path d="M93 130 Q100 137 100 130 Q100 137 107 130" fill="none" stroke="${C.eye}" stroke-width="2.4" stroke-linecap="round"/>`,
    surprised: `<ellipse cx="100" cy="135" rx="4.5" ry="5.5" fill="#9B3B45" stroke="${C.eye}" stroke-width="2.2"/>`,
    annoyed: `<path d="M94 136 Q100 131 106 136" fill="none" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="136" cy="128" rx="10" ry="7" fill="${C.blush}" opacity=".55"/>`,
    dizzy: `<path d="M92 133 q4 4 8 0 t8 0" fill="none" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/><path d="M104 136 q2 6 -1 8" fill="none" stroke="#FF8A93" stroke-width="3" stroke-linecap="round"/>`,
    sleepy: `<ellipse cx="100" cy="133" rx="3" ry="2.4" fill="#9B3B45"/><circle cx="110" cy="127" r="6.5" fill="#BDE7FF" stroke="#74C0FC" stroke-width="1.4" opacity=".85"/><circle cx="108" cy="125" r="1.6" fill="#fff"/>`,
    shh: `<path d="M95 132 Q100 136 105 132" fill="none" stroke="${C.eye}" stroke-width="2.4" stroke-linecap="round"/>`,
    night: `<path d="M92 133 L108 133" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/>`,
    cool: `<path d="M93 131 Q103 137 109 127" fill="none" stroke="${C.eye}" stroke-width="2.6" stroke-linecap="round"/>`,
    petted: `<path d="M93 130 Q100 137 100 130 Q100 137 107 130" fill="none" stroke="${C.eye}" stroke-width="2.4" stroke-linecap="round"/>`,
  }[mood] || '';
  return blush + nose + mouth;
}

function fx(mood) {
  if (mood === 'noisy') return `<g fill="none" stroke="#E8590C" stroke-width="2.6" stroke-linecap="round">
      <path d="M18 92 l8 -4 l-2 8 l8 -4"/><path d="M174 92 l8 -4 l-2 8 l8 -4"/><path d="M14 112 l10 2"/><path d="M176 114 l10 -2"/></g>
      <path d="M150 74 C146 82 147 87 151 88 C155 87 156 82 150 74 Z" fill="#8FD3FF" stroke="#4BA3E3" stroke-width="1.4"/>`;
  if (mood === 'happy') return `<g fill="#FFD43B" stroke="#F59F00" stroke-width="1.2" stroke-linejoin="round">
      <path d="M22 60 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z"/><path d="M176 52 l2.4 5.6 l5.6 2.4 l-5.6 2.4 l-2.4 5.6 l-2.4 -5.6 l-5.6 -2.4 l5.6 -2.4 Z"/></g>`;
  if (mood === 'annoyed') return `<g fill="none" stroke="#E03131" stroke-width="3" stroke-linecap="round"><path d="M150 66 q6 2 6 8 M162 66 q-6 2 -6 8 M150 84 q6 -2 6 -8 M162 84 q-6 -2 -6 -8"/></g>`;
  if (mood === 'dizzy') return `<ellipse cx="100" cy="62" rx="40" ry="9" fill="none" stroke="#FCC419" stroke-width="2" stroke-dasharray="4 6"/><g fill="#FFD43B" stroke="#F59F00" stroke-width="1.2"><path d="M60 62 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2 Z"/><path d="M140 60 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2 Z"/><path d="M100 52 l1.6 3 l3 1.6 l-3 1.6 l-1.6 3 l-1.6 -3 l-3 -1.6 l3 -1.6 Z"/></g>`;
  if (mood === 'sleepy') return `<g fill="#748FFC" font-family="Arial, sans-serif" font-weight="900"><text x="148" y="70" font-size="20">Z</text><text x="166" y="52" font-size="15">z</text><text x="180" y="38" font-size="11">z</text></g>`;
  if (mood === 'petted') return `<g fill="#FF6B8B" stroke="#E64980" stroke-width="1.2"><path d="M30 70 c-6 -8 -16 0 -8 8 l8 8 l8 -8 c8 -8 -2 -16 -8 -8 Z"/><path d="M168 58 c-4 -6 -12 0 -6 6 l6 6 l6 -6 c6 -6 -2 -12 -6 -6 Z"/></g>`;
  if (mood === 'shh') return `<ellipse cx="100" cy="146" rx="11" ry="9" fill="${C.fur1}" ${S}/><rect x="95.5" y="118" width="9" height="28" rx="4.5" fill="${C.fur1}" ${S}/><path d="M97 120 q3 -2 6 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>`;
  if (mood === 'night') return `<g transform="translate(118 158)"><path d="M4 6 L30 6 L28 30 C28 34 6 34 6 30 Z" fill="#fff" ${S}/><path d="M30 12 C38 12 38 24 29 24" fill="none" ${S}/><path d="M7 12 L28 12" stroke="#8C5A3C" stroke-width="5"/><path d="M12 0 q-3 -5 0 -9 M20 0 q-3 -5 0 -9" fill="none" stroke="#ADB5BD" stroke-width="2" stroke-linecap="round"/></g>
    <ellipse cx="122" cy="176" rx="8" ry="7.5" fill="${C.fur1}" ${S}/><path d="M22 32 a12 12 0 1 0 10 18 a9 9 0 1 1 -10 -18 Z" fill="#FFE066" stroke="#F59F00" stroke-width="1.4"/>`;
  if (mood === 'calm') return `<g fill="none" stroke="#69DB7C" stroke-width="2.4" stroke-linecap="round" opacity=".9">
      <path d="M12 40 q5 6 0 12"/><path d="M5 36 q8 10 0 20"/><path d="M188 40 q-5 6 0 12"/><path d="M195 36 q-8 10 0 20"/></g>`;
  return '';
}

// 단계별 소품
function propsBack(stage) {
  if (stage === 2) return `<path d="M64 150 C56 156 54 176 62 186 L70 184 C66 172 66 160 72 152 Z" fill="#4DABF7" ${S}/><path d="M136 150 C144 156 146 176 138 186 L130 184 C134 172 134 160 128 152 Z" fill="#4DABF7" ${S}/>`;
  return '';
}
function propsFront(stage, branch, outfit) {
  let out = '';
  if (stage === 4 && branch && branch !== 'scholar') return branchFront(branch, outfit);
  if (stage === 2) {
    out += `<g transform="rotate(-28 128 172)"><rect x="122" y="150" width="10" height="38" rx="2" fill="#FFD43B" ${S}/><path d="M122 188 L127 198 L132 188 Z" fill="#FFE8CC" ${S}/><rect x="122" y="146" width="10" height="7" rx="2" fill="#FF8787" ${S}/></g>
      <ellipse cx="124" cy="172" rx="8" ry="7" fill="${C.fur1}" ${S}/>`;
  }
  if (stage >= 3) {
    out += `<path d="M70 168 L100 162 L130 168 L130 190 L100 184 L70 190 Z" fill="${stage === 4 ? '#5F3DC4' : '#2F9E44'}" ${S}/>
      <path d="M74 168 L100 164 L100 182 L74 186 Z M126 168 L100 164 L100 182 L126 186 Z" fill="#FFFDF7" ${S} stroke-width="1.6"/>
      <path d="M79 172 L95 169.5 M79 177 L95 174.5 M105 169.5 L121 172 M105 174.5 L121 177" stroke="#ADB5BD" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="70" cy="176" rx="8" ry="7.5" fill="${C.fur1}" ${S}/><ellipse cx="130" cy="176" rx="8" ry="7.5" fill="${C.fur1}" ${S}/>`;
  }
  if (stage === 4 && !outfit.neck) {
    out += `<path d="M66 146 C80 154 120 154 134 146 L136 156 C120 164 80 164 64 156 Z" fill="#E03131" ${S}/><path d="M112 156 L116 176 L124 174 L120 154 Z" fill="#C92A2A" ${S}/>`;
  }
  return out;
}

const paws = (y = 176) => `<ellipse cx="70" cy="${y}" rx="8" ry="7.5" fill="${C.fur1}" ${S}/><ellipse cx="130" cy="${y}" rx="8" ry="7.5" fill="${C.fur1}" ${S}/>`;
function branchFront(branch, outfit) {
  if (branch === 'barista') {
    return `<path d="M78 150 L122 150 L128 196 L72 196 Z" fill="#2B8A3E" ${S}/><path d="M86 150 L82 140 M114 150 L118 140" stroke="#2B8A3E" stroke-width="4" stroke-linecap="round"/>
      <rect x="90" y="176" width="20" height="12" rx="3" fill="#237032"/><path d="M97 158 l3 -3 l3 3 l-3 3 Z" fill="#FFE066"/>
      <g transform="translate(86 152)"><path d="M2 6 L26 6 L24 28 C24 31 4 31 4 28 Z" fill="#FFF9F0" ${S}/><path d="M26 11 C33 11 33 22 25 22" fill="none" ${S}/><path d="M3 12 L25 12" stroke="#C08552" stroke-width="5"/><path d="M10 0 q-3 -5 0 -9 M18 0 q-3 -5 0 -9" fill="none" stroke="#ADB5BD" stroke-width="2" stroke-linecap="round"/></g>
      <ellipse cx="86" cy="172" rx="8" ry="7.5" fill="${C.fur1}" ${S}/><ellipse cx="114" cy="172" rx="8" ry="7.5" fill="${C.fur1}" ${S}/>`;
  }
  if (branch === 'ninja') {
    return (outfit.neck ? '' : `<path d="M64 146 C80 156 120 156 136 146 L138 158 C120 168 80 168 62 158 Z" fill="#364FC7" ${S}/>`) +
      `<g transform="rotate(-6 100 178)"><rect x="70" y="168" width="60" height="18" rx="3" fill="#FFF3D6" ${S}/><rect x="64" y="166" width="8" height="22" rx="4" fill="#C08552" ${S}/><rect x="128" y="166" width="8" height="22" rx="4" fill="#C08552" ${S}/>
      <path d="M80 174 L120 174 M80 180 L110 180" stroke="#868E96" stroke-width="1.8" stroke-linecap="round"/></g>` + paws(177);
  }
  if (branch === 'pajama') {
    return `<path d="M74 146 L100 160 L84 166 Z M126 146 L100 160 L116 166 Z" fill="#A5D8FF" ${S}/>
      <circle cx="100" cy="170" r="2.6" fill="#fff" stroke="${C.line}" stroke-width="1.4"/><circle cx="100" cy="182" r="2.6" fill="#fff" stroke="${C.line}" stroke-width="1.4"/>
      <g transform="translate(60 160) rotate(-8)"><rect x="0" y="6" width="34" height="24" rx="10" fill="#FFF0F6" ${S}/><path d="M6 12 q11 6 22 0" fill="none" stroke="#FCC2D7" stroke-width="2"/></g>
      ${paws(178)}`;
  }
  return '';
}

function outfitHead(id) {
  switch (id) {
    case 'beanie': return `<path d="M66 78 C66 46 134 46 134 78 Z" fill="#FF8787" ${S}/><path d="M80 56 L82 76 M100 52 L100 76 M120 56 L118 76" stroke="#FA5252" stroke-width="2.4"/><rect x="62" y="70" width="76" height="13" rx="6.5" fill="#FA5252" ${S}/><circle cx="100" cy="46" r="8" fill="#fff" ${S}/>`;
    case 'headphones': return `<path d="M50 110 C46 52 154 52 150 110" fill="none" stroke="#343A40" stroke-width="7" stroke-linecap="round"/><rect x="38" y="98" width="18" height="30" rx="8" fill="#4DABF7" ${S}/><rect x="144" y="98" width="18" height="30" rx="8" fill="#4DABF7" ${S}/>`;
    case 'flower': return `<g transform="translate(126 74)"><circle cx="0" cy="-7" r="6" fill="#FFC9E3" ${S} stroke-width="1.6"/><circle cx="6.7" cy="-2" r="6" fill="#FFC9E3" ${S} stroke-width="1.6"/><circle cx="4" cy="6" r="6" fill="#FFC9E3" ${S} stroke-width="1.6"/><circle cx="-4" cy="6" r="6" fill="#FFC9E3" ${S} stroke-width="1.6"/><circle cx="-6.7" cy="-2" r="6" fill="#FFC9E3" ${S} stroke-width="1.6"/><circle cx="0" cy="0" r="4.4" fill="#FFD43B" stroke="#F59F00" stroke-width="1.4"/></g>`;
    case 'crown': return `<path d="M72 74 L76 50 L89 63 L100 44 L111 63 L124 50 L128 74 Z" fill="#FFD43B" stroke="#E67700" stroke-width="2.4" stroke-linejoin="round"/><circle cx="100" cy="66" r="4" fill="#E03131"/><circle cx="84" cy="69" r="2.8" fill="#4DABF7"/><circle cx="116" cy="69" r="2.8" fill="#4DABF7"/>`;
  }
  return '';
}
function outfitNeck(id) {
  if (id === 'ribbon') return `<path d="M100 150 L80 140 L82 162 Z M100 150 L120 140 L118 162 Z" fill="#FA5252" ${S}/><circle cx="100" cy="151" r="6" fill="#E03131" ${S}/>`;
  if (id === 'bandana') return `<path d="M68 146 C84 154 116 154 132 146 L100 178 Z" fill="#339AF0" ${S}/><circle cx="92" cy="156" r="2" fill="#fff"/><circle cx="108" cy="156" r="2" fill="#fff"/><circle cx="100" cy="166" r="2" fill="#fff"/>`;
  return '';
}
function backdrop(id) {
  const fill = { mint: '#C3FAE8', sky: '#D0EBFF', lavender: '#E5DBFF', night: '#2C2F6B' }[id];
  if (!fill) return '';
  const stars = id === 'night' ? `<g fill="#FFE066"><circle cx="40" cy="60" r="2"/><circle cx="164" cy="44" r="2.4"/><circle cx="170" cy="120" r="1.6"/><circle cx="30" cy="130" r="1.8"/><circle cx="60" cy="30" r="1.4"/></g>` : '';
  return `<circle cx="100" cy="112" r="96" fill="${fill}"/>${stars}`;
}
function propsHead(stage, noGlasses, branch, outfit) {
  let out = '';
  const glasses = stage === 3 || (stage === 4 && (!branch || branch === 'scholar'));
  if (!glasses) noGlasses = true;
  if (stage >= 3 && !noGlasses) {
    out += `<g fill="rgba(255,255,255,.18)" stroke="#3D3A5C" stroke-width="3"><circle cx="78" cy="109" r="15"/><circle cx="122" cy="109" r="15"/></g>
      <path d="M93 107 Q100 102 107 107" fill="none" stroke="#3D3A5C" stroke-width="3" stroke-linecap="round"/>
      <path d="M70 101 l6 -2" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><path d="M114 101 l6 -2" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`;
  }
  if (outfit.head) return out + outfitHead(outfit.head);
  if (stage === 4 && branch === 'barista') {
    return out + `<g transform="rotate(-10 104 64)"><ellipse cx="104" cy="66" rx="36" ry="12" fill="#8C5A3C" ${S}/><path d="M74 66 C80 54 128 54 134 66" fill="#A9754F" ${S}/><path d="M104 54 l0 -7" stroke="${C.line}" stroke-width="3.4" stroke-linecap="round"/></g>`;
  }
  if (stage === 4 && branch === 'ninja') {
    return out + `<path d="M46 96 C66 80 134 80 154 96 L154 106 C134 90 66 90 46 106 Z" fill="#364FC7" ${S}/><rect x="90" y="84" width="20" height="10" rx="2" fill="#CED4DA" stroke="#495057" stroke-width="1.6"/>
      <path d="M152 98 C166 96 174 104 180 112 M152 102 C162 106 166 116 168 124" fill="none" stroke="#364FC7" stroke-width="5" stroke-linecap="round"/>`;
  }
  if (stage === 4 && branch === 'pajama') {
    return out + `<path d="M70 76 C68 48 110 36 146 60 C152 64 156 72 152 78 C140 66 128 62 130 76 Z" fill="#74C0FC" ${S}/><path d="M86 52 L92 74 M104 46 L110 74 M122 50 L124 72" stroke="#E7F5FF" stroke-width="4" stroke-linecap="round"/>
      <rect x="66" y="70" width="68" height="12" rx="6" fill="#E7F5FF" ${S}/><circle cx="154" cy="82" r="7" fill="#fff" ${S}/>`;
  }
  if (stage === 4) {
    out += `<path d="M70 64 L100 50 L130 64 L100 78 Z" fill="#343A40" ${S}/><path d="M82 70 L82 80 C90 86 110 86 118 80 L118 70 L100 78 Z" fill="#495057" ${S}/>
      <path d="M100 64 L134 72 L136 90" fill="none" stroke="#FCC419" stroke-width="2.6" stroke-linecap="round"/><circle cx="136" cy="92" r="4" fill="#FCC419" stroke="#E67700" stroke-width="1.4"/>`;
  }
  if (stage === 1 && !outfit.head) {
    out += `<path d="M100 62 C100 54 96 48 90 46 C96 46 100 50 101 54 C103 48 108 45 113 46 C107 49 103 54 102 62 Z" fill="#69DB7C" stroke="#2B8A3E" stroke-width="1.8" stroke-linejoin="round"/>`;
  }
  return out;
}

function sogoniSvg({ stage = 1, mood = 'neutral', size = 200, id = 'sg', label, branch = null, outfit = {} } = {}) {
  outfit = outfit || {};
  const [al, ar] = earAngle(mood);
  const k = stage === 1 ? 0.9 : 1; // 아기는 살짝 작게
  const inner = `${tail(id)}${propsBack(stage)}${body(id, stage)}${ear(id, 'l', al)}${ear(id, 'r', ar)}${head(id)}${eyes(mood)}${face(mood)}${propsHead(stage, mood === 'cool', branch, outfit)}${mood === 'night' ? '' : propsFront(stage, branch, outfit)}${outfitNeck(outfit.neck)}${fx(mood)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="sogoni mood-${mood}" width="${size}" height="${Math.round(size * 1.05)}" viewBox="0 0 200 210" role="img" aria-label="${label || '소곤이'}">${defs(id)}${backdrop(outfit.bg)}<ellipse cx="102" cy="203" rx="58" ry="6" fill="#000" opacity=".08"/><g transform="translate(100 205) scale(${k}) translate(-100 -205)">${inner}</g></svg>`;
}

export { sogoniSvg };

const MOOD_LABEL = { neutral: '', calm: '집중 중인', noisy: '시끄러워하는', sad: '시무룩한', happy: '신난', shh: '쉿 하는', surprised: '깜짝 놀란', annoyed: '삐진', petted: '행복한' };

// mine: 내 소곤이(확정된 진화 갈래 + 착용 아이템 적용)
export default function Sogoni({ stage = 1, mood = 'neutral', size = 160, title, mine = false, branch, outfit }) {
  const look = useLook();
  const id = 'sg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const b = branch ?? (mine ? look.branch : null);
  const o = outfit ?? (mine ? look.outfit : {});
  const name = stage === 4 ? BRANCHES[b]?.name || '최종 진화 소곤이' : STAGE_NAMES[stage - 1];
  const label = title || `${MOOD_LABEL[mood] ? MOOD_LABEL[mood] + ' ' : ''}${name}`;
  return (
    <span
      style={{ display: 'inline-flex', lineHeight: 0 }}
      dangerouslySetInnerHTML={{ __html: sogoniSvg({ stage, mood, size, id, label, branch: b, outfit: o }) }}
    />
  );
}
