'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { PAPERS, deleteBag, getBag, isClosed, isOpen, isTaken, noteErr, removeFromBag, setTaken, share } from '@/lib/note';
import { storyImage } from '@/lib/bagArt';
import { call, iga, kDate } from '@/lib/noteTime';
import { play } from '@/lib/noteSound';
import Send, { KeyCard } from '@/components/note/Send';
import Next from '@/components/note/Next';
import Maker from '@/components/note/Maker';
import Writer from '@/components/note/Writer';
import { BagArt, FirstLetter, MailForm, Say } from '@/components/note/Kit';

export default function Bag({ code }) {
  const [bag, setBag] = useState(undefined);
  const [mode, setMode] = useState('view'); // view | write | edit
  const [tap, setTap] = useState(null);
  const [taken, setTook] = useState(false);
  useEffect(() => setTook(isTaken(code)), [code]);
  const [mail, setMail] = useState(false);
  const [msg, setMsg] = useState('');
  const [story, setStory] = useState(null);
  const saved = useRef(null);
  const load = useCallback(async () => { try { setBag(await getBag(code)); } catch { setBag('err'); } }, [code]);
  useEffect(() => { load(); if (location.hash === '#new') setMode('send'); }, [load]);
  // 친구가 넣고 간 걸 바로 볼 수 있게, 화면으로 돌아오면 다시 불러온다
  useEffect(() => { const f = () => document.visibilityState === 'visible' && load(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [load]);
  useEffect(() => () => { if (story) URL.revokeObjectURL(story); }, [story]);

  if (bag === undefined) return <main className="note"><p className="n-sub">가방 여는 중…</p></main>;
  if (bag === 'err') return <main className="note"><h1 className="n-title">연결이 불안정해요</h1><button className="n-btn" onClick={load}>다시 열기</button></main>;
  if (!bag) return <main className="note"><h1 className="n-title">없어진 가방이에요</h1><Say pose="lying">여긴 아무것도 없어.</Say><a className="n-btn red" href="/note">내 가방 만들기</a></main>;
  if (mode === 'write') return <Writer bag={bag} onClose={() => { setMode('view'); load(); }} />;
  if (mode === 'send' && bag.mine && !isClosed()) return <Send bag={bag} onDone={() => { history.replaceState(null, '', `/note/b/${bag.code}`); setMode('view'); window.scrollTo(0, 0); }} />;
  if (mode === 'edit') return <Maker bag={bag} onDone={async () => { await load(); setMode('view'); setStory(null); }} onClose={() => setMode('view')} />;

  const url = `${location.origin}/note/b/${bag.code}`;
  const title = `${call(bag.name)} 가방에 쪽지 넣어줘`;
  async function sendLink() {
    const r = await share(title, url);
    setMsg(r === 'copied' ? '링크를 복사했어요.' : r === 'manual' ? `이 주소를 보내주세요: ${url}` : '');
  }
  async function makeStory() {
    setMsg('그림 만드는 중…');
    try {
      const blob = await storyImage({ title: [`${call(bag.name)} 가방에`, '쪽지 넣어줘'], ask: bag.ask, color: bag.color, charm: bag.charm, out: bag.out, papers: bag.letters.map((l) => PAPERS[l.paper][1]) });
      try { await navigator.clipboard.writeText(url); saved.current = true; } catch { saved.current = false; }
      setStory(URL.createObjectURL(blob));
      setMsg('');
      const file = new File([blob], 'sogoni-bag.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
    } catch { setMsg('그림을 못 만들었어요. 링크 보내기를 써주세요.'); }
  }
  async function take(report) {
    try { await removeFromBag(tap.id, report); setTap(null); await load(); } catch (x) { setMsg(noteErr(x)); }
  }
  const words = !tap ? (bag.out ? '무거워서 나왔어.' : '무거워. 그래도 넣어.') : tap.own ? '이건 내가 쓴 거야. 비밀.' : `${tap.from} 거야. 새해에 봐.`;

  if (bag.mine && isOpen()) {
    if (!taken && bag.letters.length > 0) {
      return (
        <main className="note"><div className="n-form">
          <div><h1 className="n-title">새해예요<br />이제 꺼내도 돼요</h1></div>
          <BagArt {...bag} letters={bag.letters.slice(0, 8)} onTap={setTap} />
          <p className="n-bubble">무거웠어. 빨리 가져가.</p>
          <button type="button" className="n-btn red" onClick={() => { play('open'); setTaken(code); setTook(true); window.scrollTo(0, 0); }}>쪽지 꺼내기</button>
        </div></main>
      );
    }
    return (
      <main className="note"><div className="n-form">
        <div><h1 className="n-title">새해예요<br />가방이 열렸어요</h1></div>
        <Say pose="mic">무거웠어. 이제 가져가.</Say>
        {bag.letters.length === 0 && <p className="n-sub">들어온 쪽지가 없어요. 소곤이가 대신 새해 인사를 해요.</p>}
        {bag.letters.map((l, i) => <article key={l.id} className="n-letter in" style={{ animationDelay: `${Math.min(i, 6) * 0.18 + 0.35}s` }}><p>{l.body}</p><footer>{l.at && kDate(l.at)}, {l.from}</footer></article>)}
        <Next from="bag" />
      </div></main>
    );
  }
  if (!bag.mine) {
    return (
      <main className="note"><div className="n-form">
        <div><h1 className="n-title">{call(bag.name)} 가방에<br />쪽지 넣어줘</h1><p className="n-sub">1월 1일 0시에 다 같이 열려요.</p></div>
        <p className="n-ask">{bag.ask}</p>
        <BagArt {...bag} onTap={setTap} />
        <p className="n-bubble" aria-live="polite">{words}</p>
        {isClosed() ? <p className="n-sub">쪽지가 벌써 다 열렸어요.</p> : <button type="button" className="n-btn red" onClick={() => setMode('write')}>가방에 쪽지 넣기</button>}
        <a className="n-link" href="/note#make">나도 가방 만들기</a>
      </div></main>
    );
  }
  const seen = new Set();
  const friends = bag.letters.filter((l) => l.reply && !seen.has(l.reply) && seen.add(l.reply));
  return (
    <main className="note"><div className="n-form">
      <div><h1 className="n-title">내 가방</h1><p className="n-sub">{bag.letters.length ? '봉투를 누르면 누가 넣었는지 보여요.' : '아직 소곤이가 쓴 쪽지뿐이에요. 친구한테 돌려보세요.'}</p></div>
      <p className="n-ask">{bag.ask}</p>
      <BagArt {...bag} onTap={setTap} />
      <p className="n-bubble" aria-live="polite">{words}</p>
      {tap && !tap.own && !bag.byKey && <div className="n-two"><button type="button" className="n-link" onClick={() => take(false)}>이 봉투 빼기</button><button type="button" className="n-link" onClick={() => take(true)}>빼고 신고하기</button></div>}
      {!bag.out && <p className="n-small center">3명이 넣으면 소곤이가 가방에서 나와요.</p>}

      {!isClosed() && <><button type="button" className="n-btn red" onClick={makeStory}>스토리에 올릴 그림 만들기</button><button type="button" className="n-btn yellow" onClick={sendLink}>링크 보내기</button></>}
      <p className="n-small center" aria-live="polite">{msg}</p>
      {story && (
        <section className="n-card story">
          <h2>스토리에 이렇게 올려요</h2>
          <ol><li>그림을 길게 눌러 저장해요.</li><li>인스타 스토리에 올려요.</li><li>스티커에서 <b>링크</b>를 골라 붙여넣어요.{saved.current ? ' 내 가방 주소는 이미 복사해뒀어요.' : ''}</li></ol>
          <img src={story} alt="내 가방 스토리 그림" />
        </section>
      )}

      {friends.map((l) => (
        <section key={l.id} className="n-card pair">
          <div className="n-row"><h2>{iga(l.from)} 쓴 쪽지</h2><FirstLetter ch={l.first} /></div>
          {l.replied ? <p>서로 한 장씩 넣어서 첫 글자가 열렸어요.</p> : <><p>{l.from}도 가방을 만들었어요. 나도 한 장 넣으면 둘 다 첫 글자가 열려요.</p>{!isClosed() && <a className="n-btn green" href={`/note/b/${l.reply}`}>{l.from} 가방에 넣기</a>}</>}
        </section>
      ))}

      {!bag.byKey && !isClosed() && <KeyCard />}
      {bag.byKey ? null : bag.mailed && !mail ? <p className="n-small center">1월 1일에 쪽지를 메일로 보낼게요. <button type="button" className="n-link inline" onClick={() => setMail(true)}>주소 바꾸기</button></p>
        : <MailForm bag={bag.code} desc="앱을 안 열어도 쪽지가 메일로 가요. 적어두면 폰을 바꿔도 안 잃어버려요." onDone={() => setMail(true)} />}
      {bag.byKey ? <p className="n-small center">꾸미기나 없애기는 가방을 만든 브라우저에서 할 수 있어요.</p> : <div className="n-two">
        <button type="button" className="n-link" onClick={() => setMode('edit')}>가방 다시 꾸미기</button>
        <button type="button" className="n-link" onClick={async () => { if (confirm('가방과 안에 든 쪽지가 모두 사라져요. 되돌릴 수 없어요. 없앨까요?')) { try { await deleteBag(); location.href = '/note'; } catch (x) { setMsg(noteErr(x)); } } }}>가방 없애기</button>
      </div>}
    </div></main>
  );
}
