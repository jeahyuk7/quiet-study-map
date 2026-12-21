'use client';

// 카카오로 기록 지키기 (계정 연결 + 자동 백업)
import { useState } from 'react';
import { linkKakao, loginKakao, backupNow, lastBackupAt } from '@/lib/account';

const KakaoMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.4.3.7.6.5l4.3-2.8c.5.1.9.1 1.4.1 5.5 0 10-3.6 10-8S17.5 3 12 3z" fill="#191919"/></svg>
);

function ago(t) {
  if (!t) return '';
  const m = Math.floor((Date.now() - t) / 60000);
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
}

export default function AccountCard({ account, notice, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  if (!account) return null; // 체험 모드거나 아직 확인 중

  async function go(fn) {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) {
      setErr(/manual linking|linking is disabled/i.test(String(e?.message)) ? '지금은 연결을 준비 중이에요. 잠시 후 다시 시도해 주세요.' : '카카오 연결을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  if (account.linked) {
    return (
      <div className="card account linked">
        <div className="row" style={{ alignItems: 'center' }}>
          <span className="kakao-dot"><KakaoMark /></span>
          <div className="grow">
            <b>카카오 연결됨</b>
            <div className="muted tiny">레벨·공부 기록·숨은 소곤이가 자동으로 백업돼요{lastBackupAt() ? ` · 마지막 백업 ${ago(lastBackupAt())}` : ''}</div>
          </div>
          {!compact && <button className="btn small-btn" disabled={busy} onClick={async () => { setBusy(true); await backupNow({ force: true }); setBusy(false); setTick(tick + 1); }}>{busy ? '…' : '지금 백업'}</button>}
        </div>
        {notice?.added > 0 && <p className="small" style={{ margin: '6px 0 0' }}>다른 기기 기록 {notice.added}개를 합쳤어요.</p>}
      </div>
    );
  }

  return (
    <div className="card account">
      {notice?.error === 'taken' ? (
        <>
          <b>이 카카오 계정엔 이미 다른 기기 기록이 있어요</b>
          <p className="muted small" style={{ margin: '4px 0 8px' }}>그 계정으로 들어가면 거기 레벨·닉네임·공부방이 보이고, 이 폰의 공부 기록도 합쳐져요.</p>
          <button className="btn kakao-btn" disabled={busy} onClick={() => go(loginKakao)}><KakaoMark /> 그 기록으로 불러오기</button>
        </>
      ) : (
        <>
          <b>🔒 카카오로 기록 지키기</b>
          {!compact && <p className="muted small" style={{ margin: '4px 0 8px' }}>폰을 바꾸거나 브라우저를 지워도 레벨·공부 기록·숨은 소곤이가 남아요. 닉네임·공부방·땅은 그대로예요.</p>}
          <button className="btn kakao-btn" disabled={busy} onClick={() => go(linkKakao)}><KakaoMark /> {busy ? '카카오로 이동 중…' : '카카오로 연결하기'}</button>
          <button className="link-btn" disabled={busy} onClick={() => go(loginKakao)}>다른 폰에서 쓰던 기록이 있어요</button>
        </>
      )}
      {notice?.error === 'failed' && <p className="error small">카카오 연결이 끝까지 안 됐어요. 다시 한 번 눌러주세요.</p>}
      {err && <p className="error small">{err}</p>}
    </div>
  );
}
