'use client';

import { useEffect, useState } from 'react';

// 서비스워커 등록 + "앱 설치" 버튼 (안드로이드/PC 크롬은 바로 설치, 아이폰은 안내)
export default function InstallButton() {
  const [evt, setEvt] = useState(null);
  const [installed, setInstalled] = useState(true);
  const [ios, setIos] = useState(false);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    setInstalled(!!standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e) => { e.preventDefault(); setEvt(e); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || (!evt && !ios)) return null;

  async function install() {
    if (evt) {
      evt.prompt();
      await evt.userChoice.catch(() => {});
      setEvt(null);
    } else {
      setGuide(true);
    }
  }

  return (
    <>
      <button className="chip install" onClick={install}>📲 앱 설치</button>
      {guide && (
        <div className="modal-bg" onClick={() => setGuide(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>아이폰에 설치하기</h3>
            <ol className="guide">
              <li><b>사파리</b>로 이 페이지를 열어요</li>
              <li>아래쪽 <b>공유 버튼</b>(네모에 화살표)을 눌러요</li>
              <li><b>홈 화면에 추가</b>를 눌러요</li>
            </ol>
            <button className="btn primary" onClick={() => setGuide(false)}>알겠어요</button>
          </div>
        </div>
      )}
    </>
  );
}
