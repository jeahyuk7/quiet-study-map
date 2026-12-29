'use client';

// 가방을 만든 직후: 열쇠 챙기기 → 친구 3명한테 보내기
import { useEffect, useState } from 'react';
import { keyLink, myKey, noteErr, share } from '@/lib/note';
import { call } from '@/lib/noteTime';
import { BagArt, Say } from './Kit';

const SAY = ['야 나한테 할 말 있으면 여기 써. 1월 1일까지 나도 못 봄 ㅋㅋ', '니가 1번으로 써줘. 나도 니 거 써줄게', '올해 나 어땠는지 한 줄만. 1월 1일에 열림'];
const told = (r, ok, url) => (r === 'copied' ? ok : r === 'manual' ? `이 주소를 길게 눌러 복사해 주세요: ${url}` : '');

export function KeyCard({ onSent, first }) {
  const [msg, setMsg] = useState('');
  const [url, setUrl] = useState('');
  // 공유 창은 누른 순간 바로 떠야 해서 열쇠를 미리 받아둔다
  useEffect(() => { myKey().then((k) => setUrl(keyLink(k))).catch((x) => setMsg(noteErr(x))); }, []);
  async function send() {
    const t = '내 가방 열쇠. 나만 보기. 1월 1일 0시에 열기';
    const r = await share(t, url, `${t}\n${url}`);
    setMsg(told(r, '복사했어요. 카톡 나와의 채팅에 붙여넣어 주세요.', url));
    if (r) onSent?.();
  }
  return (
    <section className="n-card n-key">
      {!first && <h2>가방 열쇠를 챙겨두세요</h2>}
      <p>이 링크만 있으면 어느 폰에서든 내 가방이 열려요. 카톡 <b>나와의 채팅</b>에 보내두고 1월 1일에 누르세요.</p>
      <button type="button" className="n-btn yellow" disabled={!url} onClick={send}>열쇠를 내 카톡에 보내두기</button>
      <p className="n-small center" aria-live="polite">{msg}</p>
      <p className="n-small">친구한테는 보내지 마세요. 열쇠가 있으면 쪽지를 다 읽을 수 있어요.</p>
    </section>
  );
}

export default function Send({ bag, onDone }) {
  const [step, setStep] = useState(1);
  const [kept, setKept] = useState(false);
  const [pick, setPick] = useState(0);
  const [msg, setMsg] = useState('');
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const url = `${location.origin}/note/b/${bag.code}`;
  if (step === 1) {
    return (
      <main className="note"><div className="n-form">
        <div><p className="n-sub">1 / 2</p><h1 className="n-title">가방 열쇠부터<br />챙기세요</h1></div>
        <Say pose="crossed">잃어버리면 나도 못 열어.</Say>
        <KeyCard first onSent={() => setKept(true)} />
        <button type="button" className={kept ? 'n-btn red' : 'n-link'} onClick={() => setStep(2)}>{kept ? '챙겼어요. 친구한테 보내기' : '나중에 챙길게요'}</button>
      </div></main>
    );
  }
  return (
    <main className="note"><div className="n-form">
      <div><p className="n-sub">2 / 2</p><h1 className="n-title">친한 친구<br />3명한테 보내세요</h1></div>
      <BagArt {...bag} />
      <fieldset><legend>같이 보낼 말</legend>
        <div className="n-says">{SAY.map((s, i) => <button key={s} type="button" aria-pressed={pick === i} onClick={() => setPick(i)}>{s}</button>)}</div>
      </fieldset>
      <button type="button" className="n-btn red" onClick={async () => setMsg(told(await share(SAY[pick], url, `${SAY[pick]}\n${url}`), '말이랑 링크를 복사했어요. 친구 카톡에 붙여넣어 주세요.', url))}>친구한테 보내기</button>
      <p className="n-small center" aria-live="polite">{msg || '3명이 넣으면 소곤이가 가방에서 나와요.'}</p>
      <section className="n-card"><h2>까먹을까 봐요?</h2><p>1월 1일 0시에 소곤이 인스타 스토리로 알려줄게요.</p><a className="n-btn" href="https://www.instagram.com/sogoni_map/" target="_blank" rel="noreferrer">sogoni_map 팔로우하기</a></section>
      <button type="button" className="n-link" onClick={onDone}>{call(bag.name)} 가방 보기</button>
    </div></main>
  );
}
