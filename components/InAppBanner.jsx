'use client';

import { useEffect, useState } from 'react';
import { inAppInfo, openExternal } from '@/lib/inapp';

const KEY = 'quiet-map-inapp-tried';

export default function InAppBanner() {
  const [info, setInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [hide, setHide] = useState(false);

  useEffect(() => {
    const i = inAppInfo();
    setInfo(i);
    // 카톡은 한 번 자동으로 외부 브라우저로 넘김 (이 창에서는 안내만 남음)
    try {
      if (i?.app === 'kakao' && !sessionStorage.getItem(KEY)) {
        sessionStorage.setItem(KEY, '1');
        openExternal(i);
      }
    } catch {}
  }, []);

  if (!info || hide) return null;
  const canOpen = info.app === 'kakao' || info.android;

  async function copy() {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); } catch {}
  }

  return (
    <div className="inapp" role="alert">
      <div className="grow">
        <b>{info.name} 안에서 열려 있어요</b>
        <div className="small">이 안에서는 소음 측정(마이크)·위치·앱 설치가 막힐 수 있어요.{' '}
          {canOpen ? '아래 버튼으로 크롬·사파리에서 열어주세요.' : `오른쪽 위 ··· 를 눌러 "외부 브라우저로 열기"(또는 Safari로 열기)를 골라주세요.`}
        </div>
      </div>
      <div className="inapp-btns">
        {canOpen && <button className="btn primary" onClick={() => openExternal(info)}>밖에서 열기</button>}
        <button className="btn" onClick={copy}>{copied ? '복사됨!' : '링크 복사'}</button>
        <button className="icon" aria-label="안내 닫기" onClick={() => setHide(true)}>✕</button>
      </div>
    </div>
  );
}
