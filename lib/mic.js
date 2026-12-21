import { countSpikes, median, rmsToDb } from './noise';

// 마이크 열기. 녹음 파일은 만들지 않고 소리 크기만 읽는다.
export async function openMic() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      return rmsToDb(Math.sqrt(sum / buf.length));
    },
    close() {
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
    },
  };
}

// ms 동안 0.1초마다 읽고 { db: 중앙값, spikes: 튄 소리 횟수 } 반환. signal.stop 이 true가 되면 null.
export function sampleFor(mic, ms, onTick, signal = {}) {
  return new Promise((resolve) => {
    const samples = [];
    const t0 = Date.now();
    const id = setInterval(() => {
      if (signal.stop) {
        clearInterval(id);
        resolve(null);
        return;
      }
      const db = mic.read();
      samples.push(db);
      const p = Math.min(1, (Date.now() - t0) / ms);
      onTick?.(db, p);
      if (p >= 1) {
        clearInterval(id);
        resolve({ db: median(samples), spikes: countSpikes(samples) });
      }
    }, 100);
  });
}

// ms 동안 기다리되 signal.stop 이면 바로 끝
export function wait(ms, signal = {}) {
  return new Promise((resolve) => {
    const end = Date.now() + ms;
    const id = setInterval(() => {
      if (signal.stop || Date.now() >= end) {
        clearInterval(id);
        resolve();
      }
    }, 500);
  });
}

// 화면 꺼짐 방지 (지원 브라우저에서만)
export async function keepScreenOn() {
  let lock = null;
  const request = async () => {
    try {
      lock = await navigator.wakeLock?.request('screen');
    } catch {}
  };
  const onVis = () => {
    if (document.visibilityState === 'visible') request();
  };
  await request();
  document.addEventListener('visibilitychange', onVis);
  return () => {
    document.removeEventListener('visibilitychange', onVis);
    lock?.release().catch(() => {});
  };
}
