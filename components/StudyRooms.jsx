'use client';

// 같이 공부방: 친구 최대 5명. 오늘·이번 주 공부 시간과 지금 공부 중인지 보여줌.
import { useEffect, useState } from 'react';
import { myRooms, createRoom, joinRoom, leaveRoom, roomStatus, errText, ROOM_MAX, COLORS } from '@/lib/social';
import { fmtMinutes } from '@/lib/noise';

const SITE = 'https://quiet-study-map.vercel.app';

function ProfileEdit({ me, onSave }) {
  const [open, setOpen] = useState(false);
  const [nick, setNick] = useState(me?.nickname || '');
  const [color, setColor] = useState(me?.color || COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setNick(me?.nickname || ''); setColor(me?.color || COLORS[0]); }, [me]);
  if (!me) return <div className="card muted small">계정 준비 중…</div>;
  return (
    <div className="card profile-card">
      <div className="row" style={{ alignItems: 'center' }}>
        <span className="avatar" style={{ background: me.color }}>{me.nickname.slice(0, 1)}</span>
        <div className="grow"><b>{me.nickname}</b><div className="muted tiny">공부방·랭킹·땅따먹기에 보이는 이름이에요</div></div>
        <button className="btn small-btn" onClick={() => setOpen((v) => !v)}>{open ? '닫기' : '바꾸기'}</button>
      </div>
      {open && (
        <form className="col" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setErr('');
          try { await onSave({ nickname: nick, color }); setOpen(false); } catch (er) { setErr(errText(er)); }
          setBusy(false);
        }}>
          <input aria-label="닉네임" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} placeholder="닉네임 (16자까지)" />
          <div className="chips">
            {COLORS.map((c) => (
              <button type="button" key={c} aria-label={`색 ${c}`} className={`color-dot ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
          </div>
          <p className="muted tiny" style={{ margin: 0 }}>실명·학교 이름은 넣지 않는 걸 추천해요. 고른 색이 땅따먹기 내 땅 색이 돼요.</p>
          {err && <p className="error small">{err}</p>}
          <button className="btn primary" disabled={busy || !nick.trim()}>저장</button>
        </form>
      )}
    </div>
  );
}

function Seats({ members }) {
  return (
    <div className="seats" aria-label={`${members.length}/${ROOM_MAX}명`}>
      {Array.from({ length: ROOM_MAX }, (_, i) => {
        const m = members[i];
        return (
          <span key={i} className={`seat ${m ? 'taken' : ''} ${m?.studying ? 'live' : ''}`} style={m ? { background: m.color } : undefined} title={m ? m.nickname : '빈자리'}>
            {m ? m.nickname.slice(0, 1) : ''}
          </span>
        );
      })}
    </div>
  );
}

function RoomView({ room, onBack, onLeft }) {
  const [members, setMembers] = useState(null);
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);

  async function load() {
    try { setMembers(await roomStatus(room.id)); setErr(''); } catch (e) { setErr(errText(e)); }
  }
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 30_000);
    return () => clearInterval(t);
  }, [room.id]);

  const link = `${SITE}/?room=${room.code}`;
  async function invite() {
    const text = `조용한 공부 지도 공부방 "${room.name}"에 들어와! 코드: ${room.code}`;
    try {
      if (navigator.share) return await navigator.share({ text, url: link });
    } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text}\n${link}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }

  const live = members?.filter((m) => m.studying).length || 0;
  return (
    <>
      <button className="link-btn" onClick={onBack}>← 내 공부방</button>
      <div className="room-head">
        <h2 style={{ margin: 0 }}>{room.name}</h2>
        <div className="muted small">코드 <b className="code">{room.code}</b> · {members ? `${members.length}/${ROOM_MAX}명` : ''}{live ? ` · 🟢 ${live}명 공부 중` : ''}</div>
      </div>
      {members && <Seats members={members} />}
      {err && <p className="error small">{err}</p>}
      {!members && !err && <p className="muted">불러오는 중…</p>}
      <div className="member-list">
        {members?.map((m, i) => (
          <div key={m.user_id} className={`member ${m.is_me ? 'me' : ''}`}>
            <span className="rank">{i + 1}</span>
            <span className="avatar" style={{ background: m.color }}>{m.nickname.slice(0, 1)}</span>
            <div className="grow">
              <b>{m.nickname}{m.is_me ? ' (나)' : ''}</b>
              <div className="tiny">{m.studying ? <span className="live-dot">🟢 지금 공부 중{m.studying_place ? ` · ${m.studying_place}` : ''}</span> : <span className="muted">쉬는 중</span>}</div>
            </div>
            <div className="right">
              <b>{fmtMinutes(m.today)}</b>
              <div className="muted tiny">이번 주 {fmtMinutes(m.week)}</div>
            </div>
          </div>
        ))}
      </div>
      {members && members.length < ROOM_MAX && (
        <button className="btn primary big" onClick={invite}>{copied ? '초대 링크를 복사했어요!' : `친구 초대하기 (${ROOM_MAX - members.length}자리 남음)`}</button>
      )}
      <p className="muted tiny">공부 타이머를 켜면 방 친구들에게 "공부 중"으로 보여요. 집·학교 같은 내 공간 이름은 보이지 않아요. 30초마다 새로고침돼요.</p>
      <button className="link-btn danger-text" onClick={async () => {
        if (!confirm) return setConfirm(true);
        try { await leaveRoom(room.id); onLeft(); } catch (e) { setErr(errText(e)); }
      }}>{confirm ? '정말 나갈까요? 한 번 더 누르면 나가져요' : '방 나가기'}</button>
    </>
  );
}

export default function StudyRooms({ me, onSaveProfile, initialCode, demo, account }) {
  const [rooms, setRooms] = useState(null);
  const [open, setOpen] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState(initialCode || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function load() {
    try { setRooms(await myRooms()); } catch (e) { setErr(errText(e)); setRooms([]); }
  }
  useEffect(() => { load(); }, []);
  useEffect(() => { if (initialCode) setCode(initialCode); }, [initialCode]);

  async function run(fn) {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(errText(e)); }
    setBusy(false);
  }

  if (open) return <div className="page"><RoomView room={open} onBack={() => { setOpen(null); load(); }} onLeft={() => { setOpen(null); load(); }} /></div>;

  return (
    <div className="page">
      <h2>👥 같이 공부방</h2>
      <p className="muted small" style={{ marginTop: -6 }}>친한 친구 딱 5명까지. 서로 오늘 몇 시간 했는지, 지금 공부 중인지 보여요.</p>
      <ProfileEdit me={me} onSave={onSaveProfile} />
      {account}

      {rooms === null && <p className="muted">불러오는 중…</p>}
      {rooms?.map((r) => (
        <button key={r.id} className="list-item room-item" onClick={() => setOpen(r)}>
          <span className="grow"><b>{r.name}</b><div className="muted tiny">코드 {r.code}</div></span>
          <span className="small">{r.members}/{ROOM_MAX}명 ›</span>
        </button>
      ))}
      {rooms?.length === 0 && <div className="empty-room">아직 들어간 방이 없어요. 방을 만들고 친구에게 코드를 보내보세요.</div>}

      <form className="card col" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await createRoom(name); setName(''); await load(); setOpen(r); }); }}>
        <b>새 공부방 만들기</b>
        <input aria-label="공부방 이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="방 이름 (예: 3반 독서실팟)" />
        <button className="btn primary" disabled={busy}>만들기</button>
      </form>

      <form className="card col" onSubmit={(e) => { e.preventDefault(); if (code.trim()) run(async () => { await joinRoom(code); setCode(''); const list = await myRooms(); setRooms(list); const r = list.find((x) => x.code === code.trim().toUpperCase()); if (r) setOpen(r); }); }}>
        <b>코드로 들어가기</b>
        <input aria-label="공부방 코드" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="6자리 코드" className="code-input" />
        <button className="btn" disabled={busy || code.trim().length < 6}>들어가기</button>
        {demo && <p className="muted tiny" style={{ margin: 0 }}>체험 모드에서는 다른 사람 방에 들어갈 수 없어요.</p>}
      </form>
      {err && <p className="error small">{err}</p>}
    </div>
  );
}
