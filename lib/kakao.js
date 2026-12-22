// 카카오맵 JS SDK 로더 + 장소 검색
// 카카오 정책: 장소 검색 결과는 실시간 호출로만 쓰고 결과를 따로 쌓아두지 않는다.
// (우리 DB에는 이용자가 기록을 남긴 장소의 이름·좌표·카카오 장소 ID만 저장)
export const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
export const HAS_KAKAO = !!KAKAO_KEY;

let loader;
export function loadKakao() {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.kakao?.maps?.services) return Promise.resolve(window.kakao);
  if (!KAKAO_KEY) return Promise.reject(new Error('no_key'));
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&libraries=services&autoload=false`;
      s.onload = () => window.kakao.maps.load(() => resolve(window.kakao));
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return loader;
}

let lastCenter = { lat: 37.449, lng: 126.703 };
export const setLastCenter = (c) => { lastCenter = c; };

// 지도에서 자동으로 보여주지 않을 저가·테이크아웃 위주 프랜차이즈 (검색으로 직접 추가는 가능)
export const TAKEOUT_CHAINS = [
  '메가MGC', '메가커피', '컴포즈', '빽다방', '더벤티', '매머드', '커피에반하다', '하삼동',
  '감성커피', '텐퍼센트', '바나프레소', '요거프레소', '더리터', '공차', '쥬씨', '팔공티', '우지커피', '커피나무',
];
const CHAIN_RE = new RegExp(TAKEOUT_CHAINS.map((n) => n.replace(/\s/g, '\\s*')).join('|'));
export const isTakeoutChain = (name = '') => CHAIN_RE.test(name);

// 카페로 분류되지만 공부하러 가는 곳이 아닌 곳 → 지도에서 아예 뺌 (검색으로 직접 추가는 가능)
const HOBBY_RE = /테마카페|보드카페|만화카페|만화방|보드게임|방탈출|설빙|빙수|아이스크림|디저트|키즈카페|애견카페|고양이카페|룸카페|VR|코인노래/;
export const isHobby = (text = '') => HOBBY_RE.test(text);

// 북카페 + 열람 테이블을 둔 대형 서점만 (자리 없는 동네 서점은 공부 장소가 아니라서 제외)
const BIG_BOOKSTORE_RE = /교보문고|영풍문고|아크앤북|반디앤루니스/;
const BOOKCAFE_RE = /북카페|책카페|북\s*라운지|책방\s*카페/;
export const isBookcafe = (text = '') =>
  (BOOKCAFE_RE.test(text) || (BIG_BOOKSTORE_RE.test(text) && !/핫트랙스|주차장|물류|사무실|센터$/.test(text))) && !isHobby(text);

export const KINDS = {
  bookcafe: { label: '북카페·서점', test: (t) => isBookcafe(t) },
  study: { label: '스터디카페', test: (t) => /스터디|독서실/.test(t) && !/주차장|정류장/.test(t) },
  library: { label: '도서관', test: (t) => /도서관/.test(t) && !/주차장|정류장|입구/.test(t) },
  cafe: { label: '카페', test: () => true },
};

function toItem(d, kind) {
  return {
    kakao_id: d.id,
    name: d.place_name,
    address: d.road_address_name || d.address_name || '',
    phone: d.phone || '',
    category: d.category_name || '',
    place_url: d.place_url || `https://place.map.kakao.com/${d.id}`,
    lat: Number(d.y),
    lng: Number(d.x),
    kind,
  };
}

export function kakaoPlaceUrl(id) {
  return id ? `https://place.map.kakao.com/${id}` : null;
}
export function kakaoDirectionsUrl(name, lat, lng) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name)},${lat},${lng}`;
}

// 키워드 검색 (장소 추가 창)
export async function searchPlaces(query) {
  const kakao = await loadKakao();
  const ps = new kakao.maps.services.Places();
  return new Promise((resolve) => {
    ps.keywordSearch(
      query,
      (data, status) => resolve(status === kakao.maps.services.Status.OK ? data.map((d) => toItem(d, guessKind(d))) : []),
      { location: new kakao.maps.LatLng(lastCenter.lat, lastCenter.lng), size: 15 }
    );
  });
}

function guessKind(d) {
  const t = `${d.place_name} ${d.category_name}`;
  if (KINDS.bookcafe.test(t)) return 'bookcafe';
  if (KINDS.study.test(t)) return 'study';
  if (KINDS.library.test(t)) return 'library';
  return 'cafe';
}

// 한 번의 검색은 최대 45개(15개 × 3페이지). 더 많으면 범위를 4등분해서 다시 검색.
function searchAllPages(kakao, run) {
  return new Promise((resolve) => {
    const out = [];
    run((data, status, pagination) => {
      if (status === kakao.maps.services.Status.OK) out.push(...data);
      if (status === kakao.maps.services.Status.OK && pagination?.hasNextPage && pagination.current < 3) {
        pagination.nextPage();
      } else {
        resolve({ data: out, total: pagination?.totalCount ?? out.length });
      }
    });
  });
}

function splitBounds(kakao, b) {
  const sw = b.getSouthWest();
  const ne = b.getNorthEast();
  const midLat = (sw.getLat() + ne.getLat()) / 2;
  const midLng = (sw.getLng() + ne.getLng()) / 2;
  const LL = (a, c) => new kakao.maps.LatLng(a, c);
  const B = (s, n) => new kakao.maps.LatLngBounds(s, n);
  return [
    B(LL(sw.getLat(), sw.getLng()), LL(midLat, midLng)),
    B(LL(sw.getLat(), midLng), LL(midLat, ne.getLng())),
    B(LL(midLat, sw.getLng()), LL(ne.getLat(), midLng)),
    B(LL(midLat, midLng), LL(ne.getLat(), ne.getLng())),
  ];
}

const cache = new Map(); // 같은 화면을 다시 볼 때 쿼터 아끼기 (이 탭 안에서만, 10분)
const CACHE_MS = 10 * 60_000;

async function searchKeywordInBounds(kakao, ps, query, bounds, depth) {
  const key = `${query}|${bounds.toString()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const res = await searchAllPages(kakao, (cb) => ps.keywordSearch(query, cb, { bounds, size: 15 }));
  let data = res.data;
  if (res.total > 45 && depth < 2) {
    const parts = await Promise.all(
      splitBounds(kakao, bounds).map((b) => searchKeywordInBounds(kakao, ps, query, b, depth + 1))
    );
    data = parts.flat();
  }
  cache.set(key, { at: Date.now(), data });
  return data;
}

async function searchCategoryInBounds(kakao, ps, code, bounds) {
  const key = `cat:${code}|${bounds.toString()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const res = await searchAllPages(kakao, (cb) => ps.categorySearch(code, cb, { bounds, size: 15 }));
  cache.set(key, { at: Date.now(), data: res.data });
  return res.data;
}

// 지금 보이는 범위 안의 공부 장소 후보
export async function searchNearby(bounds, kinds) {
  const kakao = await loadKakao();
  const ps = new kakao.maps.services.Places();
  const jobs = [];
  if (kinds.study) {
    for (const q of ['스터디카페', '독서실']) {
      jobs.push(searchKeywordInBounds(kakao, ps, q, bounds, 0).then((ds) =>
        ds.filter((d) => KINDS.study.test(`${d.place_name} ${d.category_name}`)).map((d) => toItem(d, 'study'))));
    }
  }
  if (kinds.library) {
    jobs.push(searchKeywordInBounds(kakao, ps, '도서관', bounds, 0).then((ds) =>
      ds.filter((d) => KINDS.library.test(`${d.place_name} ${d.category_name}`)).map((d) => toItem(d, 'library'))));
  }
  const text = (d) => `${d.place_name} ${d.category_name}`;
  if (kinds.cafe) {
    jobs.push(searchCategoryInBounds(kakao, ps, 'CE7', bounds).then((ds) =>
      ds.filter((d) => !KINDS.study.test(text(d)) && !isHobby(text(d)) && !isBookcafe(text(d)) && !isTakeoutChain(d.place_name))
        .map((d) => toItem(d, 'cafe'))));
  }
  if (kinds.bookcafe) {
    for (const q of ['북카페', '교보문고', '영풍문고']) {
      jobs.push(searchKeywordInBounds(kakao, ps, q, bounds, 0).then((ds) =>
        ds.filter((d) => isBookcafe(text(d))).map((d) => toItem(d, 'bookcafe'))));
    }
  }
  const seen = new Set();
  return (await Promise.all(jobs)).flat().filter((it) => (seen.has(it.kakao_id) ? false : seen.add(it.kakao_id)));
}

// ---- 동네 개척: 지금 보는 동(법정동)의 스터디카페·독서실·도서관 목록 ----
// 결과는 화면 표시에만 쓰고 저장하지 않는다 (이 탭 안에서 10분 캐시).
const regionCache = new Map();
export async function regionAt(lat, lng) {
  const kakao = await loadKakao();
  const geo = new kakao.maps.services.Geocoder();
  return new Promise((resolve) => {
    geo.coord2RegionCode(lng, lat, (res, status) => {
      if (status !== kakao.maps.services.Status.OK) return resolve(null);
      const b = res.find((r) => r.region_type === 'B') || res[0];
      resolve(b ? { code: b.code, dong: b.region_3depth_name, full: [b.region_1depth_name, b.region_2depth_name, b.region_3depth_name].filter(Boolean).join(' ') } : null);
    });
  });
}

export async function regionStudyPlaces(region) {
  if (!region?.dong) return [];
  const hit = regionCache.get(region.code);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const kakao = await loadKakao();
  const ps = new kakao.maps.services.Places();
  const seen = new Map();
  for (const q of ['스터디카페', '독서실', '도서관']) {
    const res = await searchAllPages(kakao, (cb) => ps.keywordSearch(`${region.full} ${q}`, cb, { size: 15 }));
    for (const d of res.data) {
      const kind = guessKind(d);
      if (kind !== 'study' && kind !== 'library') continue;
      // 지번 주소에 이 동 이름이 들어간 곳만
      if (!(d.address_name || '').split(' ').includes(region.dong)) continue;
      seen.set(d.id, toItem(d, kind));
    }
  }
  const data = [...seen.values()];
  regionCache.set(region.code, { at: Date.now(), data });
  return data;
}
