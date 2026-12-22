'use client';

// 인스타 프로필 링크용 설치 페이지: 지금 폰·브라우저에 맞는 방법 하나만 보여준다
import { useEffect, useState } from 'react';
import { inAppInfo, openExternal } from '@/lib/inapp';

function detect() {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'app';
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const info = inAppInfo();
  if (info) return ios ? 'inapp-ios' : 'inapp-android';
  return ios ? 'ios' : /Android/i.test(ua) ? 'android' : 'pc';
}

export default function Go() {
  const [env, setEnv] = useState(null);
  const [evt, setEvt] = useState(null);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEnv(detect());
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const onPrompt = (e) => { e.preventDefault(); setEvt(e); };
    const onDone = () => setDone(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onDone);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onDone); };
  }, []);

  async function install() {
    evt.prompt();
    await evt.userChoice.catch(() => {});
    setEvt(null);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(`${location.origin}/go`); setCopied(true); } catch {}
  }

  let body = null;
  if (done) body = <p className="go-lead">다 깔았어! 홈 화면에서 소곤이를 눌러봐.</p>;
  else if (evt) body = <button className="go-main" onClick={install}>앱 깔기</button>;
  else if (env === 'inapp-android') body = <><button className="go-main" onClick={() => openExternal(inAppInfo())}>크롬에서 열고 깔기</button><p className="go-note">인스타 안에서는 앱이 안 깔려서 크롬으로 넘어가.</p></>;
  else if (env === 'inapp-ios') body = (
    <>
      <p className="go-lead">인스타 안에서는 안 깔려. 사파리로 열어줘.</p>
      <ol className="go-steps"><li>오른쪽 위 <b>⋯</b> 누르기</li><li><b>외부 브라우저에서 열기</b> 누르기</li><li>열린 화면에서 이어서 깔기</li></ol>
      <button className="go-sub" onClick={copy}>{copied ? '복사됐어! 사파리에 붙여넣어' : '안 되면 주소 복사'}</button>
    </>
  );
  else if (env === 'ios') body = <ol className="go-steps"><li><b>공유 버튼</b>(네모에 위 화살표) 누르기</li><li>아래로 내려서 <b>홈 화면에 추가</b></li><li>오른쪽 위 <b>추가</b> 누르면 끝</li></ol>;
  else if (env === 'android') body = <ol className="go-steps"><li>브라우저 오른쪽 위 <b>⋮</b> 누르기</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b></li><li><b>설치</b> 누르면 끝</li></ol>;
  else if (env === 'pc') body = <p className="go-lead">폰으로 열면 앱처럼 깔 수 있어.</p>;

  return (
    <main className="go">
      <div className="go-paper">
        <h1>소음 조사관<br />소곤이</h1>
        <p className="go-lead">구월동 공부 자리, 얼마나 조용한지 재는 중.</p>
        <img src="/sogoni-inspector.webp" alt="마이크와 카세트를 든 사막여우 소곤이" width="446" height="556" />
        {body}
        <a className="go-link" href="/">{env === 'app' || done ? '앱 열기' : '안 깔고 그냥 써보기'}</a>
        <p className="go-note">가입 없음 · 무료 · 녹음은 저장 안 해</p>
      </div>
    </main>
  );
}
