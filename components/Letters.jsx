'use client';

import { useState } from 'react';
import { WHEN, writeLetter, remainText, fmtDate } from '@/lib/letters';

const todayKst = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

// 공부 시작 화면의 "미래의 나에게 한 줄"
export function LetterWrite({ totalMinutes, place, onSaved }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [when, setWhen] = useState('days30');
  const [exam, setExam] = useState('');
  const ok = text.trim() && (when !== 'exam' || (exam && exam > todayKst()));

  function submit() {
    const l = writeLetter({ text, when, examDate: exam, startMinutes: totalMinutes, place });
    if (!l) return;
    setOpen(false); setText(''); setExam('');
    onSaved?.(l);
  }

  if (!open) {
    return <button className="link-btn letter-open-btn" onClick={() => setOpen(true)}>✉️ 미래의 나에게 한 줄 남기기</button>;
  }
  return (
    <div className="modal-bg" onClick={() => setOpen(false)}>
      <div className="modal letter-modal" role="dialog" aria-label="느린 편지 쓰기" onClick={(e) => e.stopPropagation()}>
        <h3>✉️ 느린 편지</h3>
        <p className="muted small">정해진 날이 오기 전까진 나도 못 열어요.</p>
        <textarea className="letter-paper" maxLength={200} rows={4} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="지금의 나는 어떤 마음으로 공부하고 있나요?" />
        <div className="tiny muted" style={{ textAlign: 'right' }}>{text.length}/200</div>
        <div className="small" style={{ margin: '8px 0 4px' }}>언제 열까요?</div>
        <div className="chips">
          {Object.entries(WHEN).map(([k, label]) => (
            <button key={k} type="button" className={`chip ${when === k ? 'on' : ''}`} onClick={() => setWhen(k)}>{label}</button>
          ))}
        </div>
        {when === 'exam' && (
          <input type="date" className="letter-date" aria-label="시험 날짜" min={todayKst()} value={exam} onChange={(e) => setExam(e.target.value)} />
        )}
        <div className="muted tiny" style={{ marginTop: 8 }}>편지는 이 폰에만 저장돼요. 카카오를 연결했다면 백업에도 들어가요.</div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" onClick={() => setOpen(false)}>취소</button>
          <button className="btn primary" disabled={!ok} onClick={submit}>봉투에 넣기</button>
        </div>
      </div>
    </div>
  );
}

// 도착한 편지 (앱 열 때 한 통씩)
export function LetterArrived({ letter, onOpen, onLater }) {
  const [opened, setOpened] = useState(false);
  return (
    <div className="modal-bg">
      <div className="modal letter-modal" role="dialog" aria-label="도착한 편지">
        {!opened ? (
          <>
            <div className="envelope" aria-hidden>✉️</div>
            <h3>{fmtDate(letter.writtenAt)}의 내가 보낸 편지가 도착했어요</h3>
            <p className="muted small">{letter.place ? `${letter.place}에서 쓴 편지예요.` : '그날 공부를 시작하며 쓴 편지예요.'}</p>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" onClick={onLater}>나중에</button>
              <button className="btn primary" onClick={() => { setOpened(true); onOpen(letter.id); }}>열어보기</button>
            </div>
          </>
        ) : (
          <>
            <div className="letter-paper read">{letter.text}</div>
            <div className="tiny muted" style={{ textAlign: 'right' }}>— {fmtDate(letter.writtenAt)}의 나</div>
            <button className="btn primary" style={{ marginTop: 12, width: '100%' }} onClick={onLater}>답장은 공부로 🤫</button>
          </>
        )}
      </div>
    </div>
  );
}

// 기록 탭의 편지함
export function LetterBox({ letters, totalMinutes }) {
  const [show, setShow] = useState(null);
  if (!letters.length) return null;
  const sealed = letters.filter((l) => !l.openedAt);
  const opened = letters.filter((l) => l.openedAt);
  return (
    <section className="card letter-box">
      <h3>✉️ 편지함</h3>
      {sealed.length > 0 && (
        <div className="letter-list">
          {sealed.map((l) => (
            <div key={l.id} className="letter-row sealed">
              <span>🔒 {fmtDate(l.writtenAt)}에 쓴 편지</span>
              <b>{remainText(l, totalMinutes)}</b>
            </div>
          ))}
        </div>
      )}
      {opened.length > 0 && (
        <div className="letter-list">
          {opened.map((l) => (
            <button key={l.id} className="letter-row" onClick={() => setShow(show === l.id ? null : l.id)}>
              <span>📖 {fmtDate(l.writtenAt)}의 나</span>
              <span className="muted tiny">{show === l.id ? '접기' : '다시 읽기'}</span>
              {show === l.id && <div className="letter-paper read" style={{ width: '100%' }}>{l.text}</div>}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
