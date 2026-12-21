// 카톡·인스타 등 앱 안 브라우저 감지 → 마이크·위치·설치가 막히는 경우가 많아 외부 브라우저로 유도
export function inAppInfo() {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  const apps = [
    ['kakao', /KAKAOTALK/i, '카카오톡'],
    ['instagram', /Instagram/i, '인스타그램'],
    ['facebook', /FBAN|FBAV|FB_IAB/i, '페이스북'],
    ['naver', /NAVER\(inapp|NAVER\//i, '네이버 앱'],
    ['line', /\bLine\//i, '라인'],
    ['everytime', /everytime/i, '에브리타임'],
    ['daangn', /daangn|karrot/i, '당근'],
    ['band', /BAND\//i, '밴드'],
    ['threads', /Barcelona/i, '스레드'],
  ];
  const hit = apps.find(([, re]) => re.test(ua));
  if (!hit) return null;
  return { app: hit[0], name: hit[2], ios: /iPhone|iPad|iPod/i.test(ua), android: /Android/i.test(ua) };
}

export function openExternal(info, url = location.href) {
  if (info?.app === 'kakao') {
    location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url);
    return true;
  }
  if (info?.android) {
    const u = new URL(url);
    location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
    return true;
  }
  return false; // iOS 인스타 등은 직접 열 수 없음 → 안내
}

export function micErrorText(fallback) {
  const i = inAppInfo();
  return i ? `${i.name} 안에서는 마이크가 막혀요. 위 안내대로 크롬·사파리에서 열어주세요.` : fallback;
}
