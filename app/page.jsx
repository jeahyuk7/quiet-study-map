'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAll, addPlace, addMeasurement, addVote, addFact, addReview, addPlaceInfo, isDemo,
  cooldownLeft, markCooldown, loadSessions, saveSession, updateSession,
  loadFavs, toggleFav, loadMySpots, addMySpot, removeMySpot, isMySpot,
} from '@/lib/store';
import {
  loadMyProfile, saveMyProfile, knownErr, setStudying, heartbeat, logStudy, pioneerRanking, placePioneers, territory,
} from '@/lib/social';
import { summarize, summarizeFacts, slotOf, focusScore, focusBand, isRough, expectedScore, sortScore, localRank, distanceM, SLOTS, FACTS, MOOD_TAG, streakOf, fmtMinutes } from '@/lib/noise';
import { HAS_KAKAO, regionAt, regionStudyPlaces } from '@/lib/kakao';
import { checkNear, nearMessage, markVisit, visitedRecently, MEASURE_RADIUS, VISIT_RADIUS } from '@/lib/geo';
import { latestInfo, openStatus } from '@/lib/hours';
import DailyDraw from '@/components/DailyDraw';
import PlaceSheet from '@/components/PlaceSheet';
import Measure from '@/components/Measure';
import AddPlaceForm from '@/components/AddPlaceForm';
import StudyTimer from '@/components/StudyTimer';
import MyRecords from '@/components/MyRecords';
import InstallButton from '@/components/InstallButton';
import InAppBanner from '@/components/InAppBanner';
import AccountCard from '@/components/AccountCard';
import { readReturn, syncOnOpen, backupNow } from '@/lib/account';
import Onboarding, { ONBOARD_KEY } from '@/components/Onboarding';
import { LetterWrite, LetterArrived, LetterBox } from '@/components/Letters';
import { loadLetters, arrived, markOpened } from '@/lib/letters';
import Sogoni, { stageInfo } from '@/components/Sogoni';
import StudyRooms from '@/components/StudyRooms';
import Pioneer from '@/components/Pioneer';
import ShareCard, { buildCard } from '@/components/ShareCard';
import { EGGS, EGG_KEYS, loadEggs } from '@/lib/eggs';
import { EVENT, eventState, cellRanking } from '@/lib/event';
import { lockBranch, branchMix, levelOf as lvOf, stageOfLevel, ITEMS, BRANCHES, getLook, reloadLook } from '@/lib/level';

// 지도는 브라우저에서만. 카카오 키가 없으면 OpenStreetMap 체험 지도.
const MapView = dynamic(
  () => (HAS_KAKAO ? import('@/components/KakaoMap') : import('@/components/NoiseMap')),
  { ssr: false }
);

const KIND_LABEL = { study: '스터디카페', library: '도서관', cafe: '카페', bookcafe: '북카페·서점', etc: '기타' };
const KIND_CHIPS = [['study', '📚 스터디카페'], ['library', '🏛️ 도서관'], ['cafe', '☕ 카페'], ['bookcafe', '📖 북카페·서점']];
const CD = { measure: 10, vote: 180, fact: 1440, review: 1440 }; // 분
const TABS = [['timer', '⏱️', '타이머'], ['map', '🗺️', '지도'], ['room', '👥', '공부방'], ['pioneer', '🚩', '개척'], ['me', '📊', '기록']];
const WORLD = { minLat: 33, maxLat: 39, minLng: 124, maxLng: 132 };
const dayKeyOf = (d) => new Date(d).toLocaleDateString('sv-SE');

export default function Home() {
  const [view, setView] = useState('timer'); // timer | map | room | pioneer | me
  const [db, setDb] = useState({ places: [], measurements: [], votes: [], facts: [], reviews: [], place_info: [] });
  const [sessions, setSessions] = useState([]);
  const [sheet, setSheet] = useState(null); // { placeId } | { cand }
  const [candidates, setCandidates] = useState([]);
  const [kinds, setKinds] = useState({ study: true, library: true, cafe: false, bookcafe: true, onlyMood: false });
  const [adding, setAdding] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [picked, setPicked] = useState(null);
  const [measuring, setMeasuring] = useState(false);
  const [showList, setShowList] = useState(false);
  const [listSort, setListSort] = useState('quiet');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [timerPlaceId, setTimerPlaceId] = useState(null);
  const [myPos, setMyPos] = useState(null);
  const [focus, setFocus] = useState(null);
  const [zoomHint, setZoomHint] = useState(false);
  const [toast, setToast] = useState('');
  const [tick, setTick] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const [favs, setFavs] = useState([]);
  const [letters, setLetters] = useState([]);
  const [letterLater, setLetterLater] = useState(false);
  const [mapMode, setMapModeRaw] = useState('explore'); // mine | explore
  const setMapMode = (m) => { setMapModeRaw(m); try { localStorage.setItem('quiet-map-mode', m); } catch {} };
  const [mySpots, setMySpots] = useState([]);
  const [onlyFav, setOnlyFav] = useState(false);
  const [checking, setChecking] = useState(false);
  const measureDist = useRef(null);
  const [levelUp, setLevelUp] = useState(null);
  const [me, setMe] = useState(null);
  const [ranking, setRanking] = useState(null);
  const [mapView, setMapView] = useState(null);
  const [regionInfo, setRegionInfo] = useState(null); // { region, items }
  const [territoryOn, setTerritoryOn] = useState(false);
  const [cells, setCells] = useState([]);
  const [myCells, setMyCells] = useState(0);
  const [shareCard, setShareCard] = useState(null);
  const [eggTick, setEggTick] = useState(0);
  const [studyingNow, setStudyingNow] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [ev, setEv] = useState(null);
  const [account, setAccount] = useState(null);
  const [accNotice, setAccNotice] = useState(null);
  const [contest, setContest] = useState(null);

  const { places } = db;
  const totalMinutes = useMemo(() => sessions.reduce((a, s) => a + s.minutes, 0), [sessions]);

  useEffect(() => {
    fetchAll().then(setDb).catch(() => setToast('데이터를 불러오지 못했어요.'));
    const ss = loadSessions();
    const fv = loadFavs();
    setSessions(ss);
    setFavs(fv);
    setMySpots(loadMySpots());
    setLetters(loadLetters());
    // 지도 첫 화면: 즐겨찾기나 공부한 장소가 있으면 '내 지도', 없으면 '둘러보기'
    try {
      const saved = localStorage.getItem('quiet-map-mode');
      setMapModeRaw(saved || (fv.length || ss.some((x) => x.place_id && !isMySpot(x.place_id)) ? 'mine' : 'explore'));
    } catch {}
    try { if (!localStorage.getItem(ONBOARD_KEY)) setShowGuide('first'); } catch {}
    setEv(eventState());
    // 카카오에서 돌아왔으면 결과 표시 + 기록 합치기
    const ret = readReturn();
    if (ret) { setAccNotice(ret); setView('me'); }
    syncOnOpen().then((r) => {
      if (!r) return;
      setAccount(r);
      if (r.added) { setSessions(loadSessions()); setFavs(loadFavs()); setMySpots(loadMySpots()); setLetters(loadLetters()); reloadLook(); setEggTick((t) => t + 1); }
      setAccNotice((n) => ({ ...(n || {}), added: r.added }));
      if (ret?.ok === 'linked') setToast('카카오 연결 완료! 이제 기록이 자동 백업돼요');
      if (ret?.ok === 'restored') setToast(r.added ? `다른 기기 기록 ${r.added}개를 불러왔어요` : '카카오 계정으로 들어왔어요');
    }).finally(() => loadMyProfile().then(setMe).catch(() => {}));
    // 앱을 내릴 때마다 백업 (연결된 계정만, 1분에 한 번)
    const onHide = () => { if (document.visibilityState === 'hidden') backupNow(); };
    document.addEventListener('visibilitychange', onHide);
    // 초대 링크(?room=코드)로 들어오면 공부방 탭으로
    try {
      const code = new URLSearchParams(location.search).get('room');
      if (code) {
        setRoomCode(code.toUpperCase().slice(0, 6));
        setView('room');
        history.replaceState(null, '', location.pathname);
      }
    } catch {}
    // 위치 권한을 이미 줬다면 바로 내 위치 표시
    navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') locate(false); }).catch(() => {});
  }, []);

  // 지도 탭을 처음 열 때 한 번만 내 위치 묻기 (다른 동네에서 온 사람도 자기 동네부터 보이게)
  useEffect(() => {
    if (view !== 'map') return;
    try {
      if (localStorage.getItem('quiet-map-loc-asked')) return;
      localStorage.setItem('quiet-map-loc-asked', '1');
    } catch { return; }
    locate(true);
  }, [view]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const byPlace = useMemo(() => {
    const group = (list) => list.reduce((a, x) => ((a[x.place_id] ||= []).push(x), a), {});
    return {
      m: group(db.measurements), v: group(db.votes), f: group(db.facts), r: group(db.reviews),
    };
  }, [db]);

  // 리뷰에서 '분위기 좋음' 태그가 붙은 장소
  const moodIds = useMemo(() => new Set(db.reviews.filter((r) => r.tags?.includes(MOOD_TAG)).map((r) => r.place_id)), [db.reviews]);

  const summaries = useMemo(() => {
    const out = {};
    for (const p of places) out[p.id] = summarize(byPlace.m[p.id] || [], byPlace.v[p.id] || []);
    return out;
  }, [places, byPlace]);

  // 시간대는 브라우저에서만 계산 (빌드 때 박힌 시간과 달라 화면이 어긋나는 것 방지), 10분마다 갱신
  const [nowSlot, setNowSlot] = useState(null);
  useEffect(() => {
    const upd = () => setNowSlot(slotOf(new Date()));
    upd();
    const t = setInterval(upd, 10 * 60_000);
    return () => clearInterval(t);
  }, []);
  // 집중 점수 (지금 시간대 기준)
  const scores = useMemo(() => Object.fromEntries(places.map((p) => [p.id, focusScore(summaries[p.id], nowSlot)])), [places, summaries, nowSlot]);

  // ---- 지도 보기: 내 지도 / 둘러보기 ----
  const mineIds = useMemo(() => new Set([...favs, ...sessions.map((s) => s.place_id).filter((id) => id && !isMySpot(id))]), [favs, sessions]);
  const mapPlaces = useMemo(() => (mapMode === 'mine' ? places.filter((p) => mineIds.has(p.id)) : places), [mapMode, places, mineIds]);
  // 둘러보기에서 크게 보여줄 5곳: 실제 점수 높은 곳 먼저, 없으면 예상 점수 높은 종류 중 화면 가운데에 가까운 순
  const topKeys = useMemo(() => {
    if (mapMode !== 'explore') return new Set();
    const c = mapView ? { lat: mapView.lat, lng: mapView.lng } : myPos;
    const inView = (x) => !mapView || (x.lat >= mapView.minLat && x.lat <= mapView.maxLat && x.lng >= mapView.minLng && x.lng <= mapView.maxLng);
    const rows = [
      ...places.filter((p) => kinds[p.kind] !== false && inView(p)).map((p) => ({ key: `p:${p.id}`, x: p, s: scores[p.id] })),
      ...candidates.filter(inView).map((k) => ({ key: `k:${k.kakao_id}`, x: k, s: null })),
    ];
    rows.sort((a, b) => sortScore(b.s, b.x.kind) - sortScore(a.s, a.x.kind) || (c ? distanceM(c, a.x) - distanceM(c, b.x) : 0));
    return new Set(rows.slice(0, 5).map((r) => r.key));
  }, [mapMode, places, candidates, scores, kinds, mapView, myPos]);

  // ---- 느린 편지 ----
  const nextLetter = useMemo(() => (letterLater ? null : arrived(letters, totalMinutes)[0] || null), [letters, totalMinutes, letterLater]);

  // ---- 영업·가격·예약 ----
  const infos = useMemo(() => latestInfo(db.place_info), [db.place_info]);
  const [minuteTick, setMinuteTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setMinuteTick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  const openOf = (id) => openStatus(id ? infos[id] : null, id ? summarizeFacts(byPlace.f[id] || []).open24?.verdict === true : false);
  // 고민 없이 한 곳만: 지금 열려 있는 곳 중 집중 점수가 가장 높은 곳
  const goOne = useMemo(() => {
    if (nowSlot == null) return null;
    return places
      .filter((p) => scores[p.id] != null && ['open', 'soon'].includes(openOf(p.id).state) && (!myPos || distanceM(myPos, p) < 3000))
      .sort((a, b) => scores[b.id] - scores[a.id])[0] || null;
  }, [places, scores, infos, byPlace, myPos, nowSlot, minuteTick]);

  // ---- 개척 ----
  const [pioneers, setPioneers] = useState({});
  const pioneerOf = (placeId) => {
    const p = placeId && pioneers[placeId];
    if (!p) return null;
    const isMe = p.user_id === me?.id;
    return { nickname: isMe ? me.nickname : p.nickname, color: isMe ? me.color : p.color, isMe };
  };
  const refreshRanking = () => {
    pioneerRanking(db.measurements).then(setRanking).catch(() => setRanking((r) => r || []));
    placePioneers(db.measurements).then(setPioneers).catch(() => {});
  };
  useEffect(() => {
    const t = setTimeout(refreshRanking, 800);
    return () => clearTimeout(t);
  }, [db.measurements.length, me?.id]);

  // 지금 보는 동네 개척 현황
  useEffect(() => {
    if (!HAS_KAKAO || !mapView || mapView.level > 6) return;
    const t = setTimeout(async () => {
      try {
        const region = await regionAt(mapView.lat, mapView.lng);
        if (!region) return;
        if (regionInfo?.region.code === region.code) return;
        const items = await regionStudyPlaces(region);
        setRegionInfo({ region, items });
      } catch {}
    }, 700);
    return () => clearTimeout(t);
  }, [mapView]);
  const region = useMemo(() => {
    if (!regionInfo) return null;
    const byKakao = Object.fromEntries(places.filter((p) => p.kakao_id).map((p) => [p.kakao_id, p]));
    const done = regionInfo.items.filter((it) => byKakao[it.kakao_id] && pioneers[byKakao[it.kakao_id].id]);
    const left = regionInfo.items.filter((it) => !(byKakao[it.kakao_id] && pioneers[byKakao[it.kakao_id].id]));
    return { dong: regionInfo.region.dong, total: regionInfo.items.length, done: done.length, left };
  }, [regionInfo, places, pioneers]);

  // 땅따먹기
  async function loadCells() {
    if (!territoryOn || !mapView) return setCells([]);
    if (mapView.level > 7) { setCells([]); return setToast('땅은 지도를 조금 더 확대해야 보여요'); }
    try { setCells(await territory(mapView, db)); } catch { setToast('땅 정보를 불러오지 못했어요.'); }
  }
  useEffect(() => {
    const t = setTimeout(loadCells, 500);
    return () => clearTimeout(t);
  }, [territoryOn, mapView]);
  async function countMyCells() {
    if (!me) return;
    try { setMyCells((await territory(WORLD, db)).filter((c) => c.user_id === me.id).length); } catch {}
  }
  useEffect(() => { if (view === 'pioneer') { countMyCells(); refreshRanking(); loadContest(); } }, [view, me?.id]);
  async function loadContest() {
    if (!ev) return;
    try { setContest(cellRanking(await territory(EVENT.area, db))); } catch { setContest([]); }
  }

  // 오늘 공부 · 연속
  const todayMinutes = useMemo(() => {
    const k = dayKeyOf(Date.now());
    return sessions.filter((x) => dayKeyOf(x.start) === k).reduce((a, x) => a + x.minutes, 0);
  }, [sessions]);
  const streak = useMemo(() => streakOf(sessions).days || 0, [sessions]);

  // 최종 진화 갈래: 어디서 제일 많이 공부했는지
  const findPlace = (id) => (isMySpot(id) ? mySpots.find((s) => s.id === id) : places.find((p) => p.id === id));
  const mix = useMemo(() => branchMix(sessions, findPlace), [sessions, places, mySpots]);
  const topBranch = (m) => (m[0]?.minutes > 0 ? m[0].branch : 'scholar');
  useEffect(() => { if (lvOf(totalMinutes) >= 20) lockBranch(topBranch(mix)); }, [totalMinutes, mix]);

  // 현재 열린 상세
  const sheetPlace = sheet?.placeId ? places.find((p) => p.id === sheet.placeId) : null;
  const sheetItem = sheetPlace || sheet?.cand || null;
  const sheetPhone = sheet?.cand?.phone || candidates.find((c) => c.kakao_id && c.kakao_id === sheetPlace?.kakao_id)?.phone;
  const selectedKey = sheetPlace ? `p:${sheetPlace.id}` : sheet?.cand ? `k:${sheet.cand.kakao_id}` : null;

  const lockFor = (kind, id) => (id ? cooldownLeft(kind, id, CD[kind]) > 0 : false);
  const locks = useMemo(() => {
    const id = sheetPlace?.id;
    return {
      vote: lockFor('vote', id),
      review: lockFor('review', id),
      facts: Object.fromEntries(Object.keys(FACTS).map((k) => [k, lockFor(`fact-${k}`, id)])),
    };
  }, [sheetPlace?.id, tick]);

  // 목록: 기록 있는 곳 + 근처 기록 없는 곳
  const listRows = useMemo(() => {
    const rows = [
      ...mapPlaces.filter((p) => kinds[p.kind] !== false && (!kinds.onlyMood || moodIds.has(p.id)) && (!onlyFav || favs.includes(p.id)) && (!onlyOpen || ['open', 'soon'].includes(openOf(p.id).state))).map((p) => ({ key: `p:${p.id}`, place: p, score: scores[p.id], s: summaries[p.id] })),
      ...(kinds.onlyMood || onlyFav || onlyOpen ? [] : candidates).map((c) => ({ key: `k:${c.kakao_id}`, cand: c, place: c, score: null })),
    ].map((r) => ({ ...r, dist: myPos ? distanceM(myPos, r.place) : null }));
    return rows.sort((a, b) =>
      listSort === 'near' && myPos ? a.dist - b.dist : sortScore(b.score, b.place.kind) - sortScore(a.score, a.place.kind) || (a.dist ?? 0) - (b.dist ?? 0)
    );
  }, [mapPlaces, candidates, scores, summaries, kinds, listSort, myPos, moodIds, onlyFav, favs, onlyOpen, infos, byPlace, minuteTick]);

  function locate(move = true) {
    if (!navigator.geolocation) return setToast('이 기기에서는 위치를 쓸 수 없어요.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setMyPos(p);
        if (move) setFocus({ ...p, zoom: 4, t: Date.now() });
      },
      () => move && setToast('위치 권한을 허용해 주세요.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function openPlace(p) {
    setSheet({ placeId: p.id });
    setShowList(false);
    setFocus({ lat: p.lat, lng: p.lng, t: Date.now() });
  }
  function openCandidate(c) {
    const existing = places.find((p) => p.kakao_id && p.kakao_id === c.kakao_id);
    if (existing) return openPlace(existing);
    setSheet({ cand: c });
    setShowList(false);
    setFocus({ lat: c.lat, lng: c.lng, t: Date.now() });
  }

  // 기록 없는 장소에 처음 뭔가 남길 때 등록
  async function ensurePlace() {
    if (sheetPlace) return sheetPlace;
    const c = sheet?.cand;
    if (!c) return null;
    const existing = places.find((p) => p.kakao_id === c.kakao_id);
    if (existing) return existing;
    const place = await addPlace({ ...c, category: KIND_LABEL[c.kind] || '기타' });
    setDb((d) => ({ ...d, places: [place, ...d.places] }));
    setSheet({ placeId: place.id });
    return place;
  }

  async function act(fn, errMsg) {
    try {
      const place = await ensurePlace();
      if (place) await fn(place);
    } catch (e) {
      setToast(knownErr(e) || errMsg);
    }
  }
  const push = (table, row) => setDb((d) => ({ ...d, [table]: [row, ...d[table]] }));

  // 투표·편의 정보·리뷰: 최근 방문 인증이 있거나 지금 근처여야
  async function requireVisit() {
    const target = sheetItem;
    if (!target) return false;
    if (visitedRecently(target)) return true;
    setChecking(true);
    const res = await checkNear(target, VISIT_RADIUS);
    setChecking(false);
    if (!res.ok) { setToast(`${nearMessage(res, VISIT_RADIUS)} 다녀온 곳은 24시간 동안 남길 수 있어요.`); return false; }
    markVisit(target);
    return true;
  }
  const gated = (fn) => async (...args) => { if (await requireVisit()) fn(...args); };

  const handleVote = (value) => act(async (p) => {
    push('votes', await addVote({ place_id: p.id, value }));
    markCooldown('vote', p.id); setTick((n) => n + 1);
  }, '투표를 저장하지 못했어요.');

  const handleFact = (key, value) => act(async (p) => {
    push('facts', await addFact({ place_id: p.id, key, value }));
    markCooldown(`fact-${key}`, p.id); setTick((n) => n + 1);
  }, '정보를 저장하지 못했어요.');

  const handleInfo = async (row) => {
    let ok = false;
    await act(async (p) => {
      push('place_info', await addPlaceInfo({ ...row, place_id: p.id }));
      setToast('적어줘서 고마워요!');
      ok = true;
    }, '정보를 저장하지 못했어요. 잠시 후 다시 해주세요.');
    return ok;
  };

  const handleReview = (text, tags) => act(async (p) => {
    push('reviews', await addReview({ place_id: p.id, text, tags }));
    markCooldown('review', p.id); setTick((n) => n + 1);
    setToast('리뷰 고마워요!');
  }, '리뷰를 저장하지 못했어요.');

  async function openMeasure() {
    if (sheetPlace) {
      const left = cooldownLeft('measure', sheetPlace.id, CD.measure);
      if (left) return setToast(`이 장소는 ${Math.ceil(left / 60000)}분 뒤에 다시 잴 수 있어요.`);
    }
    setChecking(true);
    const res = await checkNear(sheetItem, MEASURE_RADIUS);
    setChecking(false);
    if (!res.ok) return setToast(nearMessage(res, MEASURE_RADIUS));
    markVisit(sheetItem);
    measureDist.current = res.dist;
    setTick((n) => n + 1);
    setMeasuring(true);
  }
  const handleMeasured = (value, extra = {}) => act(async (p) => {
    const wasOpen = !pioneers[p.id];
    const row = await addMeasurement({ place_id: p.id, db: value, source: 'quick', spikes: extra.spikes, sound: extra.sound, dist_m: measureDist.current });
    push('measurements', row);
    markCooldown('measure', p.id);
    setMeasuring(false);
    const firstHere = wasOpen && extra.sound !== 'transient' && !!me;
    if (firstHere) setPioneers((x) => ({ ...x, [p.id]: { user_id: me.id, nickname: me.nickname, color: me.color } }));
    if (!firstHere) setToast('기록했어요. 고마워요!');
    if (firstHere) {
      const info = stageInfo(totalMinutes, getLook().branch);
      const count = Object.values(pioneers).filter((x) => x.user_id === me.id).length + 1;
      setTimeout(() => setShareCard({
        big: p.name, bigLabel: '1호 개척자가 됐어요!', dateText: '🚩 개척 성공',
        chips: [
          { text: `내가 개척한 곳 ${count}곳`, bg: '#e8590c' },
          region ? { text: `${region.dong} 개척 ${Math.min(region.total, region.done + 1)}/${region.total}`, bg: '#5a3e2b' } : null,
        ].filter(Boolean),
        stage: info.stage, stageName: info.name, nickname: me.nickname, mood: 'happy',
        shareText: `${p.name} 1호 개척자 됐다 🚩 너네 동네 공부 장소도 개척해봐 → quiet-study-map.vercel.app`,
        title: '🚩 개척 성공!',
        note: '이 장소 상세에 내 이름이 개척자로 남았어요. 친구에게 자랑하고 같이 동네를 개척해봐요.',
      }), 600);
    }
    if (territoryOn) loadCells();
  }, '측정값을 저장하지 못했어요.');

  const handleFav = () => act(async (p) => { setFavs(toggleFav(p.id)); }, '즐겨찾기를 저장하지 못했어요.');

  const handleStudy = () => act(async (p) => { setTimerPlaceId(p.id); setView('timer'); }, '장소를 저장하지 못했어요.');

  async function handleTimerSample(placeId, value, spikes, dist) {
    try { push('measurements', await addMeasurement({ place_id: placeId, db: value, source: 'timer', spikes, dist_m: dist })); } catch {}
  }

  async function handleChooseSearch(item) {
    setAdding(false);
    openCandidate(item);
  }
  async function handleAddPicked(data) {
    try {
      const place = await addPlace(data);
      setDb((d) => ({ ...d, places: [place, ...d.places] }));
      setPicked(null);
      setPickMode(false);
      openPlace(place);
    } catch {
      setToast('장소를 저장하지 못했어요.');
    }
  }

  function resetMapUi() {
    setSheet(null);
    setShowList(false);
    setAdding(false);
    setPickMode(false);
  }

  const openSharer = (r) => {
    const info = stageInfo(totalMinutes, getLook().branch);
    setShareCard(buildCard({
      minutes: r.minutes, label: r.label || '순수 집중', placeName: r.place_name, isPrivate: isMySpot(r.place_id),
      medianDb: r.median_db, streak, stage: info.stage, stageName: info.name, nickname: me?.nickname,
    }));
  };

  // 숨은 소곤이 발견 → 자랑 팝업 (again: 도감에서 다시 열기)
  const openEgg = (k, stage, again = false) => {
    const n = EGG_KEYS.filter((x) => loadEggs()[x]).length;
    setEggTick((t) => t + 1);
    setShareCard({
      big: EGGS[k].name, bigLabel: `"${EGGS[k].line}"`, dateText: `숨은 소곤이 발견! (${n}/${EGG_KEYS.length})`,
      chips: [{ text: `도감 ${n} / ${EGG_KEYS.length}`, bg: '#e8590c' }, { text: '너도 찾을 수 있어?', bg: '#5a3e2b' }],
      stage, stageName: '숨은 소곤이', nickname: me?.nickname, mood: k,
      shareText: `숨은 소곤이 "${EGGS[k].name}" 찾았다! 너도 찾아봐 → quiet-study-map.vercel.app`,
      title: again ? EGGS[k].name : '🥚 숨은 소곤이를 찾았어요!',
      note: `아직 ${EGG_KEYS.length - n}마리가 더 숨어 있어요. 친구한테 자랑하고 누가 먼저 다 찾나 내기해봐요.`,
    });
  };

  const myContest = contest && me ? contest.findIndex((r) => r.user_id === me.id) : -1;
  const eventBanner = ev && (
    <button className={`event-banner ${ev.phase}`} onClick={() => setView('pioneer')}>
      <b>🏆 {EVENT.title}</b>
      <span>{ev.phase === 'soon' ? `D-${ev.dday} · ${new Date(EVENT.start).getMonth() + 1}월 ${new Date(EVENT.start).getDate()}일 시작` : ev.phase === 'live' ? `진행 중 · 마감 D-${ev.dday}${myContest >= 0 ? ` · 지금 ${myContest + 1}위` : ''}` : '종료 · 결과 발표를 기다려요'}</span>
    </button>
  );

  const timerHeader = (
    <>
    {eventBanner}
    <DailyDraw refresh={eggTick} />
    {goOne && (
      <button className="go-one" onClick={() => { setView('map'); openPlace(goOne); }}>
        <span className="muted small">고르기 귀찮으면 여기로</span>
        <b>{goOne.name} · {scores[goOne.id]}점</b>
        <span className={`open-tag ${openOf(goOne.id).state}`}>{openOf(goOne.id).text}</span>
      </button>
    )}
    <div className="today-row">
      <span>오늘 <b>{fmtMinutes(todayMinutes)}</b></span>
      {streak > 0 && <span>🔥 <b>{streak}일</b> 연속</span>}
      {region && <button className="chip" onClick={() => setView('pioneer')}>🚩 {region.dong} {region.done}/{region.total} 개척</button>}
    </div>
    </>
  );

  return (
    <div className="app">
      <div className="content">
        <div className="map-wrap" style={{ visibility: view === 'map' ? 'visible' : 'hidden' }}>
          <header className="top">
            <div className="top-row">
              <div>
                <h1>🤫 조용한 공부 지도</h1>
                <div className="muted small">{nowSlot ? `지금은 ${SLOTS[nowSlot]}` : '\u00a0'}{isDemo ? ' · 체험 모드' : ''}</div>
              </div>
              <InstallButton />
            </div>
            <div className="mode-toggle" role="tablist" aria-label="지도 보기">
              <button role="tab" aria-selected={mapMode === 'mine'} className={mapMode === 'mine' ? 'on' : ''} onClick={() => setMapMode('mine')}>⭐ 내 지도</button>
              <button role="tab" aria-selected={mapMode === 'explore'} className={mapMode === 'explore' ? 'on' : ''} onClick={() => setMapMode('explore')}>🔎 둘러보기</button>
            </div>
            <div className="chips kind-chips" style={{ display: mapMode === 'mine' ? 'none' : undefined }}>
              {KIND_CHIPS.map(([k, label]) => (
                <button key={k} className={`chip kind-${k} ${kinds[k] ? 'on' : ''}`} onClick={() => setKinds((s) => ({ ...s, [k]: !s[k] }))}>{label}</button>
              ))}
              <button className={`chip mood ${kinds.onlyMood ? 'on' : ''}`} onClick={() => setKinds((s) => ({ ...s, onlyMood: !s.onlyMood }))}>✨ 분위기 좋은 곳</button>
            </div>
          </header>

          <MapView
            places={mapPlaces}
            mode={mapMode}
            topKeys={topKeys}
            summaries={summaries}
            scores={scores}
            selectedKey={selectedKey}
            onSelect={openPlace}
            onCandidate={openCandidate}
            onCandidates={setCandidates}
            addMode={pickMode}
            onPick={(ll) => setPicked(ll)}
            kinds={kinds}
            myPos={myPos}
            focus={focus}
            onZoomHint={setZoomHint}
            moodIds={moodIds}
            favIds={favs}
            onView={setMapView}
            cells={territoryOn ? cells : []}
            myId={me?.id}
          />

          {!pickMode && !sheet && !showList && (
            <div className="map-tools">
              <button className={`chip territory ${territoryOn ? 'on' : ''}`} onClick={() => setTerritoryOn((v) => !v)}>🟩 땅따먹기{territoryOn ? ` · 내 땅 ${cells.filter((c) => c.user_id === me?.id).length}칸` : ''}</button>
              {region && <button className="chip region" onClick={() => setView('pioneer')}>🚩 {region.dong} {region.done}/{region.total}</button>}
            </div>
          )}

          {pickMode && <div className="banner">추가할 위치를 지도에서 눌러 주세요</div>}
          {!pickMode && !sheet && !showList && mapMode === 'mine' && mapPlaces.length === 0 && (
            <div className="banner mine-empty">
              아직 내 장소가 없어요. 둘러보기에서 다니는 곳을 ⭐ 즐겨찾기하면 여기엔 그곳만 떠요.
              <button className="btn primary" onClick={() => setMapMode('explore')}>🔎 둘러보기</button>
            </div>
          )}
          {!pickMode && !sheet && !showList && HAS_KAKAO && mapMode === 'explore' && (
            <div className="hint">{
              kinds.onlyMood
                ? (moodIds.size ? `리뷰에서 '분위기 좋음'을 받은 ${moodIds.size}곳` : "아직 '분위기 좋음' 리뷰가 없어요 · 리뷰에서 태그를 골라주세요")
                : zoomHint === 'far' ? '지도를 확대하면 근처 공부 장소가 다 보여요'
                : zoomHint === 'cafe' ? '카페는 조금 더 확대하면 보여요 (가게가 많아서)'
                : '큰 핀 = 이 화면의 상위 5곳 · 작은 점을 누르면 이름이 보여요 · 점선은 예상 점수'
            }</div>
          )}

          <div className="fabs" style={{ display: sheet && !showList ? 'none' : undefined }}>
            <button className="btn round" onClick={() => locate(true)} aria-label="내 위치">📍</button>
            <button className="btn" onClick={() => { const v = !showList; resetMapUi(); setShowList(v); }}>
              {showList ? '지도 보기' : '📋 목록'}
            </button>
            <button className={`btn ${pickMode ? '' : 'primary'}`} onClick={() => { if (pickMode) return resetMapUi(); resetMapUi(); setAdding(true); }}>
              {pickMode ? '취소' : '＋ 추가'}
            </button>
          </div>

          {showList && (
            <div className="sheet list">
              <div className="sec-head">
                <div className="row-between">
                  <h2>{nowSlot ? `${SLOTS[nowSlot]} · ` : ''}{mapMode === 'mine' ? '내 장소' : '공부 장소'}</h2>
                  <button className="icon" onClick={() => setShowList(false)} aria-label="목록 닫기">✕</button>
                </div>
                <div className="chips">
                  <button className={`chip ${listSort === 'quiet' ? 'on' : ''}`} onClick={() => setListSort('quiet')}>집중 점수 순</button>
                  <button className={`chip ${listSort === 'near' ? 'on' : ''}`} onClick={() => { setListSort('near'); if (!myPos) locate(false); }}>가까운 순</button>
                  <button className={`chip ${onlyFav ? 'on' : ''}`} onClick={() => setOnlyFav((v) => !v)}>⭐ 즐겨찾기</button>
                  <button className={`chip ${onlyOpen ? 'on' : ''}`} onClick={() => setOnlyOpen((v) => !v)}>지금 연 곳만</button>
                </div>
              </div>
              {listRows.length === 0 && onlyOpen && <p className="muted">지금 열린 걸로 확인된 곳이 아직 없어요. 장소를 눌러 영업시간을 적어주면 여기에 나와요.</p>}
              {listRows.length === 0 && !onlyOpen && <p className="muted">지도를 확대하거나 옮겨서 근처 공부 장소를 찾아보세요.</p>}
              {listRows.map(({ key, place, cand, score, s, dist }) => {
                const lv = focusBand(score);
                const op = openOf(cand ? null : place.id);
                return (
                  <button key={key} className="list-item" onClick={() => (cand ? openCandidate(cand) : openPlace(place))}>
                    <span className="slot-dot" style={{ background: lv ? lv.color : '#fff', border: lv ? 'none' : '2px solid #adb5bd' }} />
                    <span className="grow">
                      <b>{favs.includes(place.id) ? '⭐ ' : ''}{place.name}</b>
                      <span className="muted small"> {KIND_LABEL[place.kind] || ''}{dist != null ? ` · ${dist < 1000 ? `${Math.round(dist)}m` : `${(dist / 1000).toFixed(1)}km`}` : ''}</span>
                      {op.state !== 'unknown' && <div className={`open-tag ${op.state}`}>{op.text}</div>}
                      {s?.recent && <div className="tiny" style={{ color: lv?.color }}>{s.recent.minutesAgo}분 전 측정</div>}
                    </span>
                    <span className="small list-score">{lv ? <><b style={{ color: lv.color }}>{isRough(s) ? '약 ' : ''}{score}점</b> {lv.label}</> : <span className="muted">예상 {expectedScore(place.kind)}점 · 미개척</span>}</span>
                  </button>
                );
              })}
            </div>
          )}

          {sheetItem && !showList && (
            <PlaceSheet
              key={selectedKey}
              place={sheetItem}
              phone={sheetPhone}
              summary={sheetPlace ? summaries[sheetPlace.id] : null}
              score={sheetPlace ? scores[sheetPlace.id] : null}
              rank={sheetPlace ? localRank(sheetPlace.id, places, scores) : null}
              facts={summarizeFacts(sheetPlace ? byPlace.f[sheetPlace.id] || [] : [])}
              reviews={sheetPlace ? byPlace.r[sheetPlace.id] || [] : []}
              locks={locks}
              distance={myPos ? distanceM(myPos, sheetItem) : null}
              info={sheetPlace ? infos[sheetPlace.id] : null}
              onInfo={handleInfo}
              onVote={gated(handleVote)}
              onFact={gated(handleFact)}
              onReview={async (t, g) => { if (await requireVisit()) await handleReview(t, g); }}
              visited={visitedRecently(sheetItem)}
              fav={sheetPlace ? favs.includes(sheetPlace.id) : false}
              onFav={handleFav}
              checking={checking}
              onMeasure={openMeasure}
              pioneer={pioneerOf(sheetPlace?.id)}
              onStudy={handleStudy}
              onClose={() => setSheet(null)}
            />
          )}
        </div>

        <div style={{ display: view === 'timer' ? 'contents' : 'none' }}>
          <StudyTimer
            places={places}
            favs={favs}
            mySpots={mySpots}
            onAddMySpot={(spot) => setMySpots(addMySpot(spot))}
            onRemoveMySpot={(id) => setMySpots(removeMySpot(id))}
            initialPlaceId={timerPlaceId}
            onSample={handleTimerSample}
            onFinish={(s) => {
              const before = lvOf(totalMinutes);
              const all = saveSession(s);
              setSessions(all);
              const after = lvOf(all.reduce((a, x) => a + x.minutes, 0));
              if (after > before) {
                const evolve = stageOfLevel(after) > stageOfLevel(before);
                if (after >= 20 && before < 20) lockBranch(topBranch(branchMix(all, findPlace)));
                setLevelUp({
                  level: after, stage: stageOfLevel(after), evolve,
                  items: ITEMS.filter((it) => it.lv > before && it.lv <= after),
                  branch: getLook().branch,
                });
              }
              logStudy({ place_id: isMySpot(s.place_id) ? null : s.place_id, minutes: s.minutes, at: s.start })
                .then(() => territoryOn && loadCells()).catch(() => {});
              backupNow({ force: true });
            }}
            onStart={(target, mine) => { setStudyingNow(true); setStudying(mine ? '' : target.name); }}
            onBeat={heartbeat}
            onStopped={() => { setStudyingNow(false); setStudying(null); }}
            onShare={openSharer}
            header={timerHeader}
            renderExtra={(placeName) => (
              <LetterWrite totalMinutes={totalMinutes} place={placeName} onSaved={(l) => {
                setLetters(loadLetters());
                setToast(l.when === 'hours100' ? '봉투에 넣었어요 · 공부 100시간 더 하면 열려요' : `봉투에 넣었어요 · ${l.when === 'exam' ? '시험 날' : '30일 뒤'} 열려요`);
                backupNow({ force: true });
              }} />
            )}
            onEgg={openEgg}
            totalMinutes={totalMinutes}
            onRate={(id, focus) => setSessions(updateSession(id, { focus }))}
            onGoMap={() => setView('map')}
          />
        </div>
        {view === 'room' && <StudyRooms account={account && !account.linked ? <AccountCard account={account} notice={accNotice} compact /> : null} me={me} demo={isDemo} initialCode={roomCode} onSaveProfile={async (p) => { const next = await saveMyProfile(p); setMe(next); refreshRanking(); if (territoryOn) loadCells(); }} />}
        {view === 'pioneer' && (
          <Pioneer
            me={me}
            ranking={ranking}
            region={region}
            myCells={myCells}
            onShowTerritory={() => { setTerritoryOn(true); setView('map'); }}
            onOpenPlace={(p) => { setView('map'); openCandidate(p); }}
            onGoMap={() => setView('map')}
            event={ev && { ...EVENT, ...ev, ranking: contest, me: me?.id }}
          />
        )}
        {view === 'me' && <MyRecords letters={<LetterBox letters={letters} totalMinutes={totalMinutes} />} account={<AccountCard account={account} notice={accNotice} />} mix={mix} onEgg={openEgg} eggTick={eggTick} onShareToday={todayMinutes >= 1 ? () => openSharer({ minutes: todayMinutes, place_name: null, place_id: null, median_db: null, label: '오늘 공부' }) : null} sessions={sessions} onGoTimer={() => setView('timer')} onShowGuide={() => setShowGuide(true)} soundOfPlace={(id) => summaries[id]?.sound?.key ?? null} />}
      </div>

      {nextLetter && !showGuide && !levelUp && (
        <LetterArrived key={nextLetter.id} letter={nextLetter}
          onOpen={(id) => { markOpened(id); backupNow({ force: true }); }}
          onLater={() => { setLetters(loadLetters()); setLetterLater(true); }} />
      )}

      <nav className="tabs">
        {TABS.map(([k, icon, label]) => (
          <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>
            <span>{k === 'timer' && studyingNow && view !== 'timer' ? '🟢' : icon}</span>{label}
          </button>
        ))}
      </nav>

      <InAppBanner />
      {toast && <div className="toast">{toast}</div>}

      {shareCard && <ShareCard card={shareCard} title={shareCard.title} note={shareCard.note} onClose={() => setShareCard(null)} />}

      {showGuide && <Onboarding first={showGuide === 'first'} onClose={() => setShowGuide(false)} />}

      {levelUp && (
        <div className="modal-bg" onClick={() => setLevelUp(null)}>
          <div className="modal levelup" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="레벨업">
            <div className="ob-art"><Sogoni stage={levelUp.stage} mood="happy" size={170} mine /></div>
            <h3>{levelUp.evolve
              ? (levelUp.stage === 4 ? `${BRANCHES[levelUp.branch]?.name || '소곤이'}로 최종 진화!` : '소곤이가 진화했어요!')
              : `Lv.${levelUp.level} 달성!`}</h3>
            <p className="ob-body">
              {levelUp.evolve && levelUp.stage === 4 && levelUp.branch ? `${BRANCHES[levelUp.branch].desc}. ` : ''}
              {levelUp.evolve ? `이제 Lv.${levelUp.level}이에요.` : '조금씩 쌓이고 있어요. 계속 같이 공부해요!'}
            </p>
            {levelUp.items.length > 0 && (
              <div className="levelup-items">
                {levelUp.items.map((it) => (
                  <div key={it.id} className="item on"><Sogoni stage={levelUp.stage} mine outfit={{ ...getLook().outfit, [it.slot]: it.id }} size={70} /><b>🎁 {it.name}</b></div>
                ))}
                <p className="muted tiny" style={{ margin: 0, width: '100%', textAlign: 'center' }}>기록 탭 › 소곤이 꾸미기에서 입혀보세요</p>
              </div>
            )}
            <button className="btn primary big" onClick={() => setLevelUp(null)}>좋아요</button>
          </div>
        </div>
      )}

      {adding && (
        <AddPlaceForm
          onChoose={handleChooseSearch}
          onPickOnMap={() => { setAdding(false); setPickMode(true); }}
          onCancel={() => setAdding(false)}
        />
      )}
      {picked && (
        <AddPlaceForm
          pickedLatLng={picked}
          onSubmit={handleAddPicked}
          onCancel={() => setPicked(null)}
        />
      )}
      {measuring && sheetItem && (
        <Measure place={sheetItem} onDone={handleMeasured} onClose={() => setMeasuring(false)} />
      )}
    </div>
  );
}
