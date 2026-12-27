'use client';

import { useCallback, useEffect, useState } from 'react';
import { deleteNote, getNote, isClosed, isTaken, noteErr, refuseNote, setTaken, share } from '@/lib/note';
import { iga, kDate } from '@/lib/noteTime';
import { play } from '@/lib/noteSound';
import Next from '@/components/note/Next';
import { Envelope, MailForm, Say } from '@/components/note/Kit';

export default function View({ code }) {
  const [n, setN] = useState(undefined);
  const [mode, setMode] = useState('view'); // view | mail | refuse
  const [taken, setTook] = useState(false);
  useEffect(() => setTook(isTaken(code)), [code]);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => { try { setN(await getNote(code)); } catch { setN('err'); } }, [code]);
  useEffect(() => { load(); }, [load]);

  if (n === undefined) return <main className="note"><p className="n-sub">봉투 찾는 중…</p></main>;
  if (n === 'err') return <main className="note"><h1 className="n-title">연결이 불안정해요</h1><button className="n-btn" onClick={load}>다시 열기</button></main>;
  if (!n || n.refused) return <main className="note"><h1 className="n-title">{n ? '돌려보낸 쪽지예요' : '없어진 쪽지예요'}</h1><Say pose="lying">여긴 아무것도 없어.</Say><a className="n-btn red" href="/note">새해에 열리는 쪽지 쓰기</a></main>;

  const act = async (f) => { try { await f(); await load(); setMode('view'); } catch (x) { setMsg(noteErr(x)); } };
  if (n.body && !taken) {
    return (
      <main className="note"><div className="n-form">
        <h1 className="n-title">새해예요<br />이제 뜯어도 돼요</h1>
        <Envelope {...n} to={n.kind === 'me' ? '새해의 나' : n.to} postmark />
        <Say pose="mic">안 열어봤어. 진짜야.</Say>
        <button type="button" className="n-btn red" onClick={() => { play('open'); setTaken(code); setTook(true); window.scrollTo(0, 0); }}>봉투 뜯기</button>
      </div></main>
    );
  }
  if (n.body) {
    return (
      <main className="note"><div className="n-form">
        <h1 className="n-title">{iga(n.from)} {kDate(n.at)}에<br />쓴 쪽지예요</h1>
        <Say pose="mic">이제 네 거야.</Say>
        <article className="n-letter in" style={{ animationDelay: '0.35s' }}><p className="n-to">{n.to}에게</p><p>{n.body}</p><footer>{kDate(n.at)}, {n.from}</footer></article>
        <Next from="note" />
      </div></main>
    );
  }
  if (n.mine) {
    return (
      <main className="note"><div className="n-form">
        <h1 className="n-title">{n.kind === 'me' ? '새해의 나한테' : `${n.to}한테`}<br />쓴 쪽지예요</h1>
        <Envelope {...n} to={n.kind === 'me' ? '새해의 나' : n.to} postmark />
        <Say pose="wrap">나도 못 열어. 기다려.</Say>
        {n.kind === 'friend' && <button type="button" className="n-btn yellow" onClick={async () => { const r = await share(`${iga(n.from)} 너한테 쪽지를 썼어요. 1월 1일 0시에 열려요.`, location.href.split('?')[0]); setMsg(r === 'copied' ? '링크를 복사했어요.' : ''); }}>봉투 보내기</button>}
        {mode === 'mail' ? <MailForm code={code} role={n.kind === 'me' ? 'to' : 'from'} /> : <button type="button" className="n-link" onClick={() => setMode('mail')}>열리는 날 알림 받기</button>}
        <p className="n-small center" aria-live="polite">{msg}</p>
        <button type="button" className="n-link" onClick={() => { if (confirm('쪽지가 완전히 사라져요. 되돌릴 수 없어요. 없앨까요?')) act(() => deleteNote(code)); }}>쪽지 없애기</button>
      </div></main>
    );
  }
  return (
    <main className="note"><div className="n-form">
      <h1 className="n-title">{iga(n.from)} 너한테<br />쪽지를 썼어요</h1>
      <Envelope {...n} postmark />
      <p className="n-title small">뭐라고 썼는지는<br />1월 1일 0시에 알려줄게요</p>
      <Say pose="bag">난 전달만 해. 묻지 마.</Say>
      {mode === 'mail' ? <MailForm code={code} role="to" from={n.from} /> : <button type="button" className="n-btn yellow" onClick={() => setMode('mail')}>1월 1일에 알림 받기</button>}
      {!isClosed() && <><a className="n-btn red" href={`/note/write?to=${encodeURIComponent(n.from)}`}>나도 {n.from}한테 쓰기</a><a className="n-link" href="/note#make">나도 가방 만들기</a></>}
      {mode === 'refuse' ? (
        <section className="n-card"><h2>이 쪽지를 안 받을까요?</h2><p>쪽지와 적어둔 메일 주소가 바로 지워져요. 보낸 사람한테는 돌려보낸 쪽지라고 보여요.</p>
          <button type="button" className="n-btn" onClick={() => act(() => refuseNote(code, false))}>안 받기</button>
          <button type="button" className="n-btn" onClick={() => act(() => refuseNote(code, true))}>안 받고 신고하기</button>
          <button type="button" className="n-link" onClick={() => setMode('view')}>그냥 둘래요</button>
          <p className="n-small">신고하면 소곤이 운영자가 쪽지 내용을 확인해요.</p></section>
      ) : <button type="button" className="n-link" onClick={() => setMode('refuse')}>받고 싶지 않아요</button>}
      <p className="n-small center" aria-live="polite">{msg}</p>
    </div></main>
  );
}
