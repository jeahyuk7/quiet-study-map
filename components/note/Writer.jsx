'use client';

// 쓰기 → 봉투 꾸미기 → 봉하기
import { useEffect, useState } from 'react';
import { PAPERS, STAMPS, WORDS, checkText, isCare, isClosed, myBag, myName, noteErr, rememberName, share, writeNote } from '@/lib/note';
import { call, daysLeft, iga } from '@/lib/noteTime';
import { play } from '@/lib/noteSound';
import { Care, Envelope, MailForm, Say } from './Kit';

const START = { friend: ['사실은', '내년에도 우리', '올해 네가 제일'], me: ['올해 제일 잘한 건', '내년에는 꼭', '이건 두고 가자'] };
const HAN = (s) => `${s}한테`;

export default function Writer({ bag = null, to: firstTo = '', onClose }) {
  const [step, setStep] = useState('write');
  const [kind, setKind] = useState(bag ? 'bag' : 'friend');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(firstTo);
  const [body, setBody] = useState('');
  const [look, setLook] = useState({ paper: 0, stamp: 0, word: 0 });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(null);
  const [mine, setMine] = useState(null);
  const [mail, setMail] = useState(false);
  const [sent, setSent] = useState('');

  useEffect(() => { setFrom(myName()); myBag().then(setMine).catch(() => {}); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  if (isClosed()) return <main className="note"><h1 className="n-title">쪽지가<br />벌써 다 열렸어요</h1><Say pose="lying">다 나눠줬어. 가방 가벼워.</Say></main>;

  const toName = bag ? bag.name : kind === 'me' ? '새해의 나' : to.trim();
  function next(e) {
    e.preventDefault();
    if (!from.trim()) { setErr('내 이름을 적어주세요.'); return; }
    if (kind === 'friend' && !to.trim()) { setErr('친구 이름을 적어주세요.'); return; }
    if (!body.trim()) { setErr('한 글자라도 써야 봉할 수 있어요.'); return; }
    try { checkText(`${from} ${to}`); checkText(body); } catch (x) { if (isCare(x)) setStep('care'); else setErr(noteErr(x)); return; }
    rememberName(from); setErr(''); setStep('look');
  }
  async function seal() {
    setBusy(true); setErr('');
    try { setCode(await writeNote({ kind, bag: bag?.code, to: to || from, from, body, ...look })); play('seal'); setStep('done'); } catch (x) { if (isCare(x)) setStep('care'); else setErr(noteErr(x)); }
    setBusy(false);
  }
  async function send() {
    const r = await share(`${iga(from.trim())} 너한테 쪽지를 썼어요. 1월 1일 0시에 열려요.`, `${location.origin}/note/e/${code}`);
    setSent(r === 'copied' ? '링크를 복사했어요. 친구한테 붙여넣어 주세요.' : r === 'manual' ? `이 주소를 보내주세요: ${location.origin}/note/e/${code}` : '');
  }

  if (step === 'care') return <Care onBack={() => setStep('write')} />;

  if (step === 'write') {
    return (
      <main className="note"><form className="n-form" onSubmit={next}>
        <div><h1 className="n-title left">{bag ? <>{call(bag.name)} 가방에<br />넣을 쪽지</> : '새해에 열리는 쪽지'}</h1><p className="n-sub left">1월 1일 0시에 열려요.</p></div>
        {bag && <p className="n-ask">{bag.ask}</p>}
        {!bag && (
          <div className="n-two" role="group" aria-label="누구한테 쓸까요">
            {[['friend', '친구'], ['me', '새해의 나']].map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} className={`n-btn ${kind === k ? 'dark' : ''}`} onClick={() => setKind(k)}>{l}</button>)}
          </div>
        )}
        <div className={kind === 'friend' ? 'n-two' : ''}>
          {kind === 'friend' && <input aria-label="친구 이름" placeholder="친구 이름" maxLength={8} value={to} onChange={(e) => setTo(e.target.value)} />}
          <input aria-label="내 이름" placeholder="내 이름" maxLength={8} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <textarea className="n-paper" aria-label="쪽지 내용" placeholder="여기에 써요" maxLength={100} value={body} onChange={(e) => { setBody(e.target.value); setErr(''); }} />
        <div className="n-row"><span>첫마디가 안 떠오르면</span><span>{body.length}/100</span></div>
        <div className="n-chips">{START[kind === 'me' ? 'me' : 'friend'].map((s) => <button key={s} type="button" onClick={() => setBody(`${s} `)}>{s}</button>)}</div>
        {bag && <p className="n-small">서로의 가방에 한 장씩 넣으면 쪽지의 첫 글자만 먼저 보여요. 나머지는 새해에 열려요.</p>}
        <Say>안 훔쳐봐. 빨리 써.</Say>
        <p className="n-err" aria-live="polite">{err}</p>
        <button className="n-btn red">봉투 고르기</button>
        {onClose && <button type="button" className="n-link" onClick={onClose}>안 쓸래요</button>}
      </form></main>
    );
  }
  if (step === 'look') {
    const pick = (k, v) => setLook((l) => ({ ...l, [k]: v }));
    return (
      <main className="note"><div className="n-form">
        <h1 className="n-title left">봉투 꾸미기</h1>
        <Envelope from={from.trim()} to={toName} {...look} />
        <fieldset><legend>봉투</legend><div className="n-swatch five">{PAPERS.map(([n, c], i) => <button key={n} type="button" aria-label={n} aria-pressed={look.paper === i} style={{ background: c }} onClick={() => pick('paper', i)} />)}</div></fieldset>
        <fieldset><legend>우표</legend><div className="n-swatch four stamps">{STAMPS.map(([n, s], i) => <button key={n} type="button" aria-pressed={look.stamp === i} onClick={() => pick('stamp', i)}><img src={s} alt={n} /></button>)}</div></fieldset>
        <fieldset><legend>겉에 찍을 도장</legend><div className="n-swatch three words">{WORDS.map((w, i) => <button key={w} type="button" aria-pressed={look.word === i} onClick={() => pick('word', i)}>{w}</button>)}</div></fieldset>
        <p className="n-err" aria-live="polite">{err}</p>
        <button type="button" className="n-btn red" disabled={busy} onClick={seal}>{busy ? '봉하는 중…' : '소곤이한테 맡기기'}</button>
        <p className="n-small center">봉하고 나면 나도 못 고쳐요.</p>
        <button type="button" className="n-link" onClick={() => setStep('write')}>쪽지 다시 고치기</button>
      </div></main>
    );
  }
  const again = () => { setBody(''); setCode(null); setSent(''); setMail(false); setStep('write'); };
  return (
    <main className="note"><div className="n-form">
      <div><h1 className="n-title">{bag ? <>{call(bag.name)} 가방에<br />넣었어요</> : '봉했어요'}</h1><p className="n-sub">{daysLeft() > 1 ? <>열리는 날까지 <b className="n-days">{daysLeft()}일</b></> : <b className="n-days">오늘 밤 0시에 열려요</b>}</p></div>
      <Envelope from={from.trim()} to={toName} {...look} postmark />
      <Say pose="wrap">새해까지…? 알았어.</Say>
      {kind === 'friend' && <><button type="button" className="n-btn yellow" onClick={send}>봉투 보내기</button><p className="n-small center" aria-live="polite">{sent || '친구한테는 봉투만 보여요. 내용은 안 보여요.'}</p></>}
      {kind === 'me' && <MailForm code={code} role="to" />}
      {(bag || kind === 'friend') && (
        <section className="n-card turn">
          <h2>{mine ? '내 가방도 확인해 볼까요?' : '이제 내 차례예요'}</h2>
          <p>{bag ? `내 가방이 있으면 ${iga(bag.name)} 답장을 넣을 수 있어요. 서로 한 장씩 넣으면 첫 글자가 열려요.` : '내 가방을 만들면 친구들이 쪽지를 넣어줄 수 있어요.'}</p>
          <a className="n-btn red" href={mine ? `/note/b/${mine}` : '/note#make'}>{mine ? '내 가방 보기' : '나도 가방 만들기'}</a>
        </section>
      )}
      {kind !== 'me' && (mail ? <MailForm code={code} role="from" title="열리는 날 알려줄까요?" desc={`${HAN(toName)} 쓴 쪽지가 열리면 메일로 알려줄게요.`} /> : <button type="button" className="n-link" onClick={() => setMail(true)}>쪽지가 열리는 날 나한테도 알려주기</button>)}
      <button type="button" className="n-link" onClick={again}>한 장 더 쓰기</button>
    </div></main>
  );
}
