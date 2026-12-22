'use client';

import { useState } from 'react';
import Sogoni from '@/components/Sogoni';

export const ONBOARD_KEY = 'quiet-map-onboarded-v1';

const STEPS = [
  {
    art: <Sogoni stage={1} mood="happy" size={150} />,
    title: '반가워요, 소곤이예요!',
    body: '귀가 커서 작은 소리에도 예민한 사막여우예요. 같이 조용한 공부 장소를 찾고, 공부한 시간만큼 함께 자라요.',
  },
  {
    art: (
      <div className="ob-legend">
        <div><span className="ob-pin" style={{ borderColor: '#5f3dc4' }}>📚</span>스터디카페</div>
        <div><span className="ob-pin" style={{ borderColor: '#1971c2' }}>🏛️</span>도서관</div>
        <div><span className="ob-pin" style={{ borderColor: '#9c6644' }}>☕</span>카페</div>
        <div className="ob-scale">
          <span style={{ background: '#2f9e44' }} /><span style={{ background: '#94b816' }} />
          <span style={{ background: '#f59f00' }} /><span style={{ background: '#e03131' }} />
        </div>
        <div className="muted small">집중 점수: 최고(80+) → 어려움</div>
      </div>
    ),
    title: '지도 보는 법',
    body: '핀의 테두리는 장소 종류, 안쪽 숫자는 집중 점수(0~100)예요. 소음 크기에 대화·음악·튀는 소리와 다녀온 사람들 투표까지 합친 점수라 폰마다 마이크가 달라도 덜 흔들려요. 흰 핀은 아직 아무도 안 잰 곳이라, 처음 기록하면 개척자가 돼요.',
  },
  {
    art: <Sogoni stage={2} mood="calm" size={150} />,
    title: '재고, 남기고, 공부하기',
    body: '장소를 눌러 10초 소음 재기, 3초 투표, 콘센트 같은 정보와 리뷰를 남길 수 있어요. 공부 타이머를 켜두면 5분마다 소음이 자동으로 기록돼요. 녹음은 저장하지 않고 소리 크기 숫자만 남겨요.',
  },
  {
    art: <Sogoni stage={4} mood="happy" size={150} />,
    title: '공부할수록 자라는 소곤이',
    body: '공부한 시간만큼 레벨이 올라 아기 → 꼬마 → 안경 소곤이로 자라고, Lv.20엔 가장 많이 공부한 장소에 따라 학자·바리스타·닌자·파자마 소곤이로 최종 진화해요. 3레벨마다 꾸미기 아이템도 열려요.',
  },
];

export default function Onboarding({ onClose, first = false }) {
  const [i, setI] = useState(0);
  const [full, setFull] = useState(!first); // 처음엔 한 장만, 원하면 전체 사용법
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  function finish() {
    try { localStorage.setItem(ONBOARD_KEY, '1'); } catch {}
    onClose();
  }

  return (
    <div className="modal-bg" role="dialog" aria-modal="true" aria-label="앱 사용 안내">
      <div className="modal onboarding">
        <button className="icon ob-skip" onClick={finish} aria-label="안내 닫기">✕</button>
        <div className="ob-art">{step.art}</div>
        <h3>{step.title}</h3>
        <p className="ob-body">{step.body}</p>
        {!full ? (
          <div className="row">
            <button className="btn" onClick={() => { setFull(true); setI(1); }}>사용법 보기</button>
            <button className="btn primary" onClick={finish}>바로 시작</button>
          </div>
        ) : (<>
        <div className="ob-dots" aria-hidden="true">
          {STEPS.map((_, n) => <span key={n} className={n === i ? 'on' : ''} />)}
        </div>
        <div className="row">
          {i > 0 ? <button className="btn" onClick={() => setI(i - 1)}>이전</button> : <button className="btn" onClick={finish}>건너뛰기</button>}
          <button className="btn primary" onClick={() => (last ? finish() : setI(i + 1))}>{last ? '시작하기' : '다음'}</button>
        </div>
        </>)}
      </div>
    </div>
  );
}
