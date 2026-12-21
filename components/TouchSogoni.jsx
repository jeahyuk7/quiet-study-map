'use client';

// 만지면 반응하는 소곤이. 공부 중에는 "쉿"만. 숨은 반응 4가지(이스터에그).
import { useEffect, useRef, useState } from 'react';
import Sogoni from '@/components/Sogoni';
import { EGGS, findEgg, addTap, loadEggs } from '@/lib/eggs';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SHH = ['쉿… 지금은 공부 시간이야 🤫', '소곤소곤… 집중 집중!', '쉿! 나 지금 귀 쫑긋하고 있어', '이따 놀아줘~ 지금은 공부!'];
const TAP = {
  surprised: ['꺅! 깜짝이야!', '귀 건드리지 마아~', '나 귀 예민하다구!', '뭐야뭐야?'],
  happy: ['헤헤 반가워!', '오늘도 같이 공부하자!', '조용한 데 찾으러 갈까?', '히잉 간지러워~'],
};
const STAGE_LINES = {
  1: ['나 아직 새싹이야… 키워줘!'],
  2: ['연필 꽉 쥐었어! 준비 완료'],
  3: ['안경 고쳐 쓰는 중… 에헴'],
  4: ['공부 장인 소곤이 님이시다 에헴'],
};
const ANNOYED = ['그만 찔러어 💢', '흥, 삐질 거야', '귀 아파아~'];
const PET = ['헤헤… 좋아…', '더 쓰다듬어 줘…'];

const buzz = (ms = 12) => { try { navigator.vibrate?.(ms); } catch {} };

export default function TouchSogoni({ stage, mood = 'neutral', size = 160, studying = false, say, onEgg, className = '' }) {
  const [react, setReact] = useState(null); // { mood, say }
  const timer = useRef(null);
  const taps = useRef([]);
  const press = useRef({});

  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(press.current.t1); clearTimeout(press.current.t2); }, []);

  function show(m, text, ms = 1800) {
    clearTimeout(timer.current);
    setReact({ mood: m, say: text });
    timer.current = setTimeout(() => setReact(null), ms);
  }
  function egg(k, ms = 3200) {
    show(k, EGGS[k].line, ms);
    buzz([20, 40, 20]);
    if (findEgg(k)) onEgg?.(k, stage);
  }

  function tap() {
    if (press.current.long) { press.current.long = false; return; }
    buzz();
    if (studying) return show('shh', pick(SHH), 2200);
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    const total = addTap();
    const found = loadEggs();
    const hour = new Date().getHours();
    if (hour < 5 && !found.night) return egg('night');
    if (total >= 50 && !found.cool) return egg('cool');
    if (taps.current.length >= 10) { taps.current = []; return egg('dizzy'); }
    if (taps.current.length >= 5) return show('annoyed', pick(ANNOYED));
    if (hour < 5) return show('night', '졸려… 너도 얼른 자…');
    if (Math.random() < 0.25) return show('happy', pick(STAGE_LINES[stage] || TAP.happy));
    const m = Math.random() < 0.5 ? 'surprised' : 'happy';
    show(m, pick(TAP[m]));
  }

  function down() {
    if (studying) return;
    press.current.long = false;
    press.current.t1 = setTimeout(() => { press.current.long = true; buzz(); show('petted', pick(PET), 60_000); }, 600);
    press.current.t2 = setTimeout(() => egg('sleepy', 4000), 3000);
  }
  function up() {
    clearTimeout(press.current.t1);
    clearTimeout(press.current.t2);
    if (press.current.long && react?.mood === 'petted') show('petted', pick(PET), 1200);
  }

  const m = react?.mood || mood;
  const text = react?.say || say;
  return (
    <div className={`touch-sogoni ${className}`}>
      <button
        type="button"
        className={`sogoni-btn ${react ? 'pop' : ''}`}
        aria-label={studying ? '소곤이 (공부 중)' : '소곤이 만지기'}
        onClick={tap}
        onPointerDown={down}
        onPointerUp={up}
        onPointerLeave={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Sogoni stage={stage} mood={m} size={size} mine />
      </button>
      {text && <div className={`sogoni-say ${react ? 'live' : ''}`} aria-live="polite">{text}</div>}
    </div>
  );
}
