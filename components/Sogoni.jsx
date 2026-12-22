'use client';

// 소곤이: 재혁 님이 피그마로 그린 6가지 포즈를 그대로 씀 (public/sogoni/*.webp)
// 기분(mood)마다 어울리는 포즈를 고른다. 진화 단계·갈래·꾸미기 값은 이름표에만 쓰인다.
export { stageInfo } from '@/lib/level';
import { useLook, BRANCHES } from '@/lib/level';

const STAGE_NAMES = ['아기 소곤이', '꼬마 소곤이', '안경 소곤이'];

// crossed 팔짱 · wrap 귀로 몸 감싸기 · mic 마이크 측정 · floppy 귀 한쪽 처짐 · bag 가방에 숨기 · lying 엎드림
export const POSE = {
  neutral: 'crossed', calm: 'crossed', annoyed: 'crossed', cool: 'crossed',
  happy: 'mic', surprised: 'mic', measure: 'mic',
  noisy: 'wrap',
  sleepy: 'floppy', night: 'floppy', dizzy: 'floppy',
  shh: 'bag', petted: 'bag',
  sad: 'lying',
};
export const poseSrc = (mood) => `/sogoni/${POSE[mood] || 'crossed'}.webp`;

const MOOD_LABEL = { neutral: '', calm: '집중 중인', noisy: '시끄러워서 귀로 몸을 감싼', sad: '시무룩하게 엎드린', happy: '신난', shh: '가방에 숨은', surprised: '깜짝 놀란', annoyed: '삐진', petted: '행복한', measure: '소음 재는', sleepy: '졸린' };

export default function Sogoni({ stage = 1, mood = 'neutral', size = 160, title, mine = false, branch }) {
  const look = useLook();
  const b = branch ?? (mine ? look.branch : null);
  const name = stage === 4 ? BRANCHES[b]?.name || '최종 진화 소곤이' : STAGE_NAMES[stage - 1];
  const label = title || `${MOOD_LABEL[mood] ? MOOD_LABEL[mood] + ' ' : ''}${name}`;
  return (
    <img
      className={`sogoni sogoni-img mood-${mood}`}
      src={poseSrc(mood)}
      alt={label}
      width={size}
      height={size}
      draggable={false}
      style={{ display: 'inline-block', objectFit: 'contain', userSelect: 'none' }}
    />
  );
}
