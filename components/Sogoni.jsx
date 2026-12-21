'use client';

// 소곤이: 공부 시간만큼 자라는 사막여우.
// stage 1~4 (아기 / 꼬마 / 안경 / 학자), mood: neutral | calm | noisy | sad | happy

export const STAGES = [
  { stage: 1, name: '아기 소곤이', from: 0 },
  { stage: 2, name: '꼬마 소곤이', from: 10 * 60 },
  { stage: 3, name: '안경 소곤이', from: 50 * 60 },
  { stage: 4, name: '학자 소곤이', from: 150 * 60 },
]; // from: 누적 공부 시간(분)

export function stageInfo(totalMinutes) {
  let cur = STAGES[0];
  for (const s of STAGES) if (totalMinutes >= s.from) cur = s;
  const next = STAGES.find((s) => s.from > totalMinutes) || null;
  const progress = next ? (totalMinutes - cur.from) / (next.from - cur.from) : 1;
  return { ...cur, next, progress, minutesToNext: next ? next.from - totalMinutes : 0 };
}

const FUR = '#F1C98F';
const FACE = '#FFF4E2';
const EAR = '#F4C2B0';
const LINE = '#5A3E2B';
const INK = '#2B2620';
const GLASS = '#3D5A80';

function Ears({ folded }) {
  const p = { fill: FUR, stroke: LINE, strokeWidth: 3.5, strokeLinejoin: 'round' };
  if (folded) {
    return (
      <g>
        <path d="M58 82 L10 54 Q40 42 70 60 Z" {...p} />
        <path d="M58 76 L24 56 Q44 50 64 62 Z" fill={EAR} />
        <path d="M142 82 L190 54 Q160 42 130 60 Z" {...p} />
        <path d="M142 76 L176 56 Q156 50 136 62 Z" fill={EAR} />
      </g>
    );
  }
  return (
    <g>
      <path d="M62 86 L40 14 Q76 34 86 74 Z" {...p} />
      <path d="M65 78 L50 32 Q71 46 79 74 Z" fill={EAR} />
      <path d="M138 86 L160 14 Q124 34 114 74 Z" {...p} />
      <path d="M135 78 L150 32 Q129 46 121 74 Z" fill={EAR} />
    </g>
  );
}

function Eyes({ mood }) {
  const s = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (mood === 'calm') {
    return (
      <g>
        <path d="M70 98 L90 98 M110 98 L130 98" {...s} />
        <circle cx="80" cy="103" r="4" fill={INK} />
        <circle cx="120" cy="103" r="4" fill={INK} />
      </g>
    );
  }
  if (mood === 'noisy') return <path d="M70 94 L86 102 L70 110 M130 94 L114 102 L130 110" {...s} />;
  if (mood === 'happy') return <path d="M71 104 Q81 93 91 104 M109 104 Q119 93 129 104" {...s} />;
  if (mood === 'sad') {
    return (
      <g>
        <circle cx="81" cy="104" r="6" fill={INK} />
        <circle cx="119" cy="104" r="6" fill={INK} />
        <path d="M71 90 L88 95 M129 90 L112 95" {...s} strokeWidth={3} />
      </g>
    );
  }
  return (
    <g>
      <circle cx="81" cy="102" r="7" fill={INK} /><circle cx="83" cy="99" r="2.4" fill="#fff" />
      <circle cx="119" cy="102" r="7" fill={INK} /><circle cx="121" cy="99" r="2.4" fill="#fff" />
    </g>
  );
}

function Mouth({ mood }) {
  const s = { fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round' };
  if (mood === 'calm') return <path d="M95 124 L105 124" {...s} />;
  if (mood === 'noisy') return <path d="M92 126 Q96 122 100 126 Q104 130 108 126" {...s} />;
  if (mood === 'sad') return <path d="M94 127 Q100 121 106 127" {...s} />;
  if (mood === 'happy') return <path d="M92 121 Q100 132 108 121 Z" fill="#E8716B" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
  return <path d="M94 122 Q100 128 106 122" {...s} />;
}

function Head({ stage, mood }) {
  return (
    <g>
      <Ears folded={mood === 'noisy' || mood === 'sad'} />
      <ellipse cx="100" cy="106" rx="48" ry="40" fill={FUR} stroke={LINE} strokeWidth="3.5" />
      <ellipse cx="100" cy="120" rx="28" ry="19" fill={FACE} />
      <Eyes mood={mood} />
      {stage >= 3 && (
        <g fill="none" stroke={GLASS} strokeWidth="3.5">
          <circle cx="81" cy="102" r="14" />
          <circle cx="119" cy="102" r="14" />
          <path d="M95 102 Q100 98 105 102" />
        </g>
      )}
      <ellipse cx="100" cy="116" rx="5" ry="3.6" fill={INK} />
      <Mouth mood={mood} />
      {mood !== 'noisy' && (
        <g fill="#F4A99A" opacity=".75">
          <ellipse cx="68" cy="118" rx="7" ry="4.5" />
          <ellipse cx="132" cy="118" rx="7" ry="4.5" />
        </g>
      )}
      {stage === 4 && (
        <g>
          <path d="M64 64 L100 50 L136 64 L100 78 Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="84" y="68" width="32" height="10" fill={INK} />
          <path d="M136 64 L136 84" stroke="#F7D25C" strokeWidth="3" strokeLinecap="round" />
          <circle cx="136" cy="88" r="5" fill="#F7D25C" />
        </g>
      )}
    </g>
  );
}

export default function Sogoni({ stage = 1, mood = 'neutral', size = 160, title }) {
  const label = title || `${STAGES[stage - 1]?.name || '소곤이'}`;
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 200 210" role="img" aria-label={label} className={`sogoni mood-${mood}`}>
      <ellipse cx="100" cy="198" rx={stage === 1 ? 54 : 66} ry="8" fill="#EADFCB" />
      {mood === 'calm' && (
        <g fill="#2f9e44">
          <path d="M24 40 L28 50 L38 54 L28 58 L24 68 L20 58 L10 54 L20 50 Z" />
          <path d="M176 64 L179 71 L186 74 L179 77 L176 84 L173 77 L166 74 L173 71 Z" />
        </g>
      )}
      {mood === 'noisy' && <path d="M20 22 L32 36 M38 14 L42 30 M12 42 L28 46" stroke="#E03131" strokeWidth="3.5" strokeLinecap="round" />}

      {stage === 1 ? (
        <g>
          <g transform="translate(-15 10) scale(1.15)"><Head stage={1} mood={mood} /></g>
          <ellipse cx="78" cy="188" rx="12" ry="7" fill={FUR} stroke={LINE} strokeWidth="3" />
          <ellipse cx="122" cy="188" rx="12" ry="7" fill={FUR} stroke={LINE} strokeWidth="3" />
        </g>
      ) : (
        <g>
          <path d="M140 176 Q186 170 182 128 Q176 150 150 156 Z" fill={FUR} stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M182 128 Q182 144 168 150 Q178 140 176 126 Z" fill={FACE} />
          {stage === 4 && (
            <g stroke={LINE} strokeWidth="3">
              <rect x="128" y="160" width="58" height="12" rx="3" fill={GLASS} />
              <rect x="132" y="172" width="54" height="12" rx="3" fill="#F08C00" />
              <rect x="126" y="184" width="62" height="12" rx="3" fill="#2f9e44" />
            </g>
          )}
          <ellipse cx="100" cy="166" rx="42" ry="31" fill={FUR} stroke={LINE} strokeWidth="3.5" />
          {stage < 4 && <ellipse cx="100" cy="174" rx="22" ry="18" fill={FACE} />}
          {stage === 4 && (
            <g stroke={LINE} strokeWidth="3" strokeLinejoin="round" fill="#E03131">
              <path d="M64 140 Q100 158 136 140 L136 152 Q100 170 64 152 Z" />
              <path d="M116 152 L122 184 L110 182 Z" />
            </g>
          )}
          <Head stage={stage} mood={mood} />
          {stage === 2 && (
            <g>
              <g transform="rotate(-28 49 156)">
                <rect x="44" y="128" width="10" height="56" rx="3" fill="#F7D25C" stroke={LINE} strokeWidth="3" />
                <path d="M57 184 L54 196 L64 189 Z" fill={LINE} />
              </g>
              <ellipse cx="68" cy="160" rx="11" ry="9" fill={FUR} stroke={LINE} strokeWidth="3" />
              <ellipse cx="132" cy="166" rx="11" ry="9" fill={FUR} stroke={LINE} strokeWidth="3" />
            </g>
          )}
          {stage === 3 && (
            <g>
              <path d="M58 150 L100 158 L142 150 L142 186 L100 194 L58 186 Z" fill="#fff" stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" />
              <path d="M100 158 L100 194" stroke={LINE} strokeWidth="3" />
              <path d="M68 164 L90 168 M68 172 L90 176 M110 168 L132 164 M110 176 L132 172" stroke="#C9BBA6" strokeWidth="2.5" strokeLinecap="round" />
              <rect x="52" y="182" width="96" height="8" rx="3" fill="#2f9e44" stroke={LINE} strokeWidth="3" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
