'use client';

// 공부 인증 카드: 소곤이 + 오늘 집중 시간 이미지를 만들어 공유하거나 저장
import { useEffect, useRef, useState } from 'react';
import Sogoni from '@/components/Sogoni';
import { fmtMinutes, levelOf } from '@/lib/noise';

const W = 1080;
const H = 1350;
const SITE = 'quiet-study-map.vercel.app';

function svgToImage(svg) {
  if (svg.tagName === 'IMG') {
    // 그림 파일 소곤이: 같은 주소로 다시 불러와 캔버스에 그림
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = svg.currentSrc || svg.src;
    });
  }
  return new Promise((resolve, reject) => {
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '600');
    clone.setAttribute('height', '630');
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, text, cx, y, bg, fg = '#fff') {
  ctx.font = '700 38px sans-serif';
  const w = ctx.measureText(text).width + 56;
  roundRect(ctx, cx - w / 2, y, w, 72, 36);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 37);
  return w;
}

async function draw(canvas, svg, card) {
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff4e2');
  g.addColorStop(1, '#ffe3c2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8a6a4b';
  ctx.font = '600 40px sans-serif';
  ctx.fillText(card.dateText, W / 2, 110);

  ctx.fillStyle = '#2b2620';
  let fs = 150;
  ctx.font = `800 ${fs}px sans-serif`;
  while (ctx.measureText(card.big).width > W - 120 && fs > 60) { fs -= 6; ctx.font = `800 ${fs}px sans-serif`; }
  ctx.fillText(card.big, W / 2, 290);
  ctx.fillStyle = '#5a3e2b';
  let ls = 46;
  ctx.font = `700 ${ls}px sans-serif`;
  while (ctx.measureText(card.bigLabel).width > W - 120 && ls > 26) { ls -= 2; ctx.font = `700 ${ls}px sans-serif`; }
  ctx.fillText(card.bigLabel, W / 2, 360);

  try {
    const img = await svgToImage(svg);
    if (img.naturalWidth && img.naturalWidth === img.naturalHeight) ctx.drawImage(img, (W - 588) / 2, 395, 588, 588);
    else ctx.drawImage(img, (W - 560) / 2, 395, 560, 588);
  } catch {}

  // 장소 · 소음 · 연속
  const chips = card.chips.filter(Boolean);
  let y = 1000;
  for (const c of chips.slice(0, 3)) {
    pill(ctx, c.text, W / 2, y, c.bg, c.fg);
    y += 86;
  }

  ctx.fillStyle = '#8a6a4b';
  ctx.font = '600 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${card.nickname ? card.nickname + ' · ' : ''}${card.stageName} · ${SITE}`, W / 2, H - 50);
}

export default function ShareCard({ card, onClose, title, note }) {
  const svgBox = useRef(null);
  const canvas = useRef(null);
  const [url, setUrl] = useState(null);
  const [blob, setBlob] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let dead = false;
    (async () => {
      const svg = svgBox.current?.querySelector('img.sogoni-img, svg');
      if (!svg || !canvas.current) return;
      await draw(canvas.current, svg, card);
      canvas.current.toBlob((b) => {
        if (dead || !b) return;
        setBlob(b);
        setUrl(URL.createObjectURL(b));
      }, 'image/png');
    })();
    return () => { dead = true; };
  }, [card]);

  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);

  const file = blob ? new File([blob], 'quiet-study.png', { type: 'image/png' }) : null;
  const canShare = !!(file && navigator.canShare?.({ files: [file] }));

  async function share() {
    try {
      await navigator.share({ files: [file], text: card.shareText || `${card.bigLabel} ${card.big} · ${SITE}` });
    } catch (e) {
      if (e?.name !== 'AbortError') setMsg('공유하지 못했어요. 저장해서 올려 주세요.');
    }
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal share-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="공유 카드">
        <div ref={svgBox} style={{ position: 'absolute', left: -9999, top: 0 }} aria-hidden>
          <Sogoni stage={card.stage} mood={card.mood || 'happy'} size={200} mine />
        </div>
        <canvas ref={canvas} width={W} height={H} style={{ display: 'none' }} />
        {title && <h3 className="center" style={{ margin: 0 }}>{title}</h3>}
        {url ? <img src={url} alt="공부 인증 카드" className="share-img" /> : <div className="share-img muted center">카드 만드는 중…</div>}
        <div className="row">
          {canShare && <button className="btn primary grow" onClick={share}>📤 공유하기</button>}
          {url && <a className={`btn grow ${canShare ? '' : 'primary'}`} href={url} download="quiet-study.png">💾 이미지 저장</a>}
        </div>
        <p className="muted tiny center" style={{ margin: 0 }}>{note || '인스타 스토리·카톡에 올려서 친구를 공부방에 불러보세요. 집·학교 이름은 카드에 안 나와요.'}</p>
        {msg && <p className="error small">{msg}</p>}
        <button className="btn" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}

// 세션/오늘 기록 → 카드 내용
export function buildCard({ minutes, label, placeName, isPrivate, medianDb, streak, stage, stageName, nickname }) {
  const lv = levelOf(medianDb);
  const d = new Date();
  return {
    big: fmtMinutes(minutes),
    bigLabel: label,
    dateText: `${d.getMonth() + 1}월 ${d.getDate()}일 공부 인증`,
    chips: [
      { text: isPrivate ? '내 공간에서 공부' : placeName ? `${placeName}`.slice(0, 18) : null, bg: '#5a3e2b' },
      lv ? { text: `평균 소음 · ${lv.label}`, bg: lv.color } : null,
      streak >= 2 ? { text: `${streak}일 연속 공부`, bg: '#e8590c' } : null,
    ].filter((c) => c && c.text),
    stage, stageName, nickname,
  };
}
