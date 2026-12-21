# 출시 체크리스트

순서가 중요해요. 위에서부터 차례대로.

1. **푸시** — 이 폴더를 덮어쓴 뒤
   ```
   npm install
   git add .
   git commit -m "소곤이 v2, 집중 점수, 인앱 대응, 대회 준비"
   git push
   ```
   1~2분 뒤 https://quiet-study-map.vercel.app 새로고침해서 열리는지 확인.
2. **개인정보 SQL** — 푸시가 배포된 *뒤에* `supabase/privacy.sql`을 Supabase SQL Editor에서 실행.
   (먼저 실행하면 예전 버전 사이트가 데이터를 못 읽어서 깨져요.)
3. **링크 미리보기 확인** — 카톡 나에게 보내기로 주소를 보내서 소곤이 미리보기가 뜨는지 확인.
   예전 미리보기가 남아 있으면 카카오 [공유 디버거](https://developers.kakao.com/tool/debugger/sharing)에서 캐시 초기화.
4. **시드 깔기** — 구월동 공부 장소 20곳 직접 측정 (닉네임 먼저 바꾸기).
5. **대회 켜기 (원할 때)** — `lib/event.js`에서 `ENABLED = true`, 상금·기간·`contact`(인스타 계정) 확인 후 푸시.
   켜기 전에 `?event=preview`를 주소 뒤에 붙이면 미리 볼 수 있어요.

## 이미 적용된 것 (서버)
- `supabase/social.sql` — 익명 계정, 공부방(5명), 개척 랭킹, 땅따먹기
- `supabase/security.sql` 중 조작 방지 부분 — 기록 도배·하루 16시간 초과·과거 날짜·욕설 닉네임 차단
- 아직: `supabase/privacy.sql` (위 2번)
