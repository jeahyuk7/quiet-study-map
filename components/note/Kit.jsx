'use client';

import { useState } from 'react';
import { PAPERS, STAMPS, WORDS, addMail, beTester, hasMail, noteErr } from '@/lib/note';
import { SLOTS, bagSvg, envSvg } from '@/lib/bagArt';
import { iga } from '@/lib/noteTime';
import { inAppInfo } from '@/lib/inapp';

export function Say({ pose = 'crossed', children, live }) {
  return (
    <div className="n-say">
      <img src={`/sogoni/${pose}.webp`} alt="소곤이" width="104" height="104" />
      <p aria-live={live ? 'polite' : undefined}>{children}</p>
    </div>
  );
}

export function BagArt({ color = 0, charm = 0, letters = [], out = false, onTap }) {
  const show = letters.length ? letters : [{ paper: 4, from: '소곤이', own: true }];
  return (
    <div className={`n-bag ${show.length < 3 && !out ? 'low' : ''}`}>
      {show.slice(0, SLOTS.length).map((l, i) => {
        const [x, y, r] = SLOTS[i];
        return (
          <button key={l.id || i} type="button" className="n-bag-letter" aria-label={`${l.from}의 봉투`} onClick={() => onTap?.(l)}
            style={{ left: `${(x / 350) * 100}%`, top: `${(y / 372) * 100}%`, transform: `rotate(${r}deg)`, zIndex: SLOTS.length - i }}
            dangerouslySetInnerHTML={{ __html: envSvg(PAPERS[l.paper]?.[1] || PAPERS[4][1]) }} />
        );
      })}
      {out && <img className="n-bag-fox" src="/sogoni/head.webp" alt="가방에서 나온 소곤이" />}
      <div className="n-bag-body" role="img" aria-label={out ? '쪽지가 든 가방' : '소곤이가 숨어 있는 가방'} dangerouslySetInnerHTML={{ __html: bagSvg({ color, charm, out }) }} />
    </div>
  );
}

export function Envelope({ from, to, paper, stamp, word, postmark }) {
  return (
    <div className="n-env" style={{ background: PAPERS[paper][1] }}>
      <div className="n-env-from"><small>보낸 사람</small><b>{from}</b></div>
      <div className="n-env-stamp"><img src={STAMPS[stamp][1]} alt={`${STAMPS[stamp][0]} 우표`} /></div>
      {postmark && (
        <svg className="n-env-mark" viewBox="0 0 96 96" role="img" aria-label="2027년 1월 1일 소인">
          <g fill="none" stroke="#a02f1f"><circle cx="48" cy="48" r="44" strokeWidth="2.5" /><circle cx="48" cy="48" r="35" strokeWidth="1.5" /></g>
          <g fill="#a02f1f" textAnchor="middle" fontFamily="Jua, sans-serif"><text x="48" y="44" fontSize="18">2027</text><text x="48" y="63" fontSize="16">1. 1.</text></g>
        </svg>
      )}
      <span className="n-env-word">{WORDS[word]}</span>
      <div className="n-env-to"><small>받는 사람</small><b>{to}</b></div>
    </div>
  );
}

// 접힌 쪽지: 서로 넣으면 첫 글자만 보인다
export const FirstLetter = ({ ch }) => (
  <span className="n-first" aria-label={ch ? `첫 글자는 ${ch}` : '아직 가려진 쪽지'}><i className={ch ? 'on' : ''}>{ch || '?'}</i><i /><i /><i /><i /><i /></span>
);

function saveDay(from) {
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//sogoni//note//KO', 'BEGIN:VEVENT', `UID:${Date.now()}@sogoni`, 'DTSTAMP:20261228T000000Z', 'DTSTART;VALUE=DATE:20270101', `SUMMARY:${from ? `${iga(from)} 쓴 쪽지` : '소곤이 가방 쪽지'} 열리는 날`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'sogoni-note.ics'; a.click();
}

// 1월 1일에 어디로 보낼까요?
export function MailForm({ bag, code, role = 'to', from, title, desc, onDone, onSkip }) {
  const [email, setEmail] = useState('');
  const [keep, setKeep] = useState(false);
  const [news, setNews] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState(null);
  const [tester, setTester] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!keep) { setErr('필수 동의에 체크해야 보낼 수 있어요.'); return; }
    setBusy(true); setErr('');
    try { setRes(await addMail({ bag, code, role, email, news })); onDone?.(); } catch (x) { setErr(noteErr(x)); }
    setBusy(false);
  }
  if (!hasMail) {
    if (inAppInfo()) return <p className="n-small center">1월 1일 0시에 이 링크를 다시 열면 쪽지가 보여요.</p>;
    return <section className="n-card"><h2>1월 1일에 까먹지 않게</h2><p>0시가 지나고 이 링크를 다시 열면 쪽지가 보여요.</p><button type="button" className="n-btn" onClick={() => saveDay(from)}>캘린더에 저장하기</button></section>;
  }
  if (res) {
    return (
      <section className="n-card">
        <h2>잘 맡았어요</h2>
        <p>{email}로 1월 1일에 보낼게요.{res.sent ? ' 확인 메일을 방금 보냈으니, 안 보이면 스팸함도 봐주세요.' : ''}</p>
        {news && /Android/i.test(navigator.userAgent) && (
          <div className="n-tester">
            <b>앱을 2주 먼저 써볼래요?</b>
            <button type="button" className="n-btn green" disabled={tester} onClick={async () => { setTester(true); try { await beTester(res.token); } catch { setTester(false); } }}>{tester ? '신청했어요' : '먼저 써볼래요'}</button>
          </div>
        )}
        {!inAppInfo() && <button type="button" className="n-link" onClick={() => saveDay(from)}>캘린더에도 저장하기</button>}
      </section>
    );
  }
  return (
    <form className="n-card" onSubmit={submit} noValidate>
      <h2>{title || '1월 1일에 어디로 보낼까요?'}</h2>
      <p>{desc || '까먹고 있어도 쪽지가 메일로 가요.'}</p>
      <input type="email" inputMode="email" autoComplete="email" aria-label="이메일" placeholder="자주 쓰는 이메일" value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} />
      <label><input type="checkbox" checked={keep} onChange={(e) => { setKeep(e.target.checked); setErr(''); }} /><span>(필수) 만 14세 이상이고, 쪽지를 보내려고 이메일을 보관하는 데 동의해요. <a href="/privacy" target="_blank" rel="noreferrer">자세히</a></span></label>
      <label><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /><span>(선택) 앱이 나오면 이메일로 알려주세요. 광고성 정보 수신 동의예요.</span></label>
      <p className="n-err" aria-live="polite">{err}</p>
      <button className="n-btn red" disabled={busy}>{busy ? '맡기는 중…' : '메일로 받기'}</button>
      {onSkip && <button type="button" className="n-link" onClick={onSkip}>나중에 할래요</button>}
    </form>
  );
}

export function Care({ onBack }) {
  return (
    <main className="note"><section className="n-card n-care">
      <h1>이 말은 새해까지 묻어두지 않을게요</h1>
      <p>쪽지에 많이 힘들다는 말이 보여서 잠깐 멈췄어요. 이 쪽지는 새해에야 열려서, 지금은 아무도 읽을 수 없어요.</p>
      <p>지금 바로 얘기할 수 있는 곳이 있어요. 전화해서 뭐라고 할지 정하지 않아도 괜찮아요.</p>
      <a className="n-btn green" href="tel:109">109 자살예방상담전화</a>
      <a className="n-btn" href="tel:1388">1388 청소년상담전화</a>
      <p className="n-small">두 곳 다 24시간 받아요. 지금 위험하면 119에 전화해 주세요.</p>
      <button type="button" className="n-link" onClick={onBack}>그런 뜻이 아니었어요. 쪽지로 돌아가기</button>
    </section></main>
  );
}
