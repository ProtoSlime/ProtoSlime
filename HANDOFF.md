# ProtoSlime(프로토슬라임) 인수인계서 beta 0.9 — 새 채팅용 단일 문서

작성일: 2026-12-14 · 구 이름 GOO · data.js `UPDATE.ver = "0.9"`, `label = "beta"`
흐름: 타이틀(이어하기·언어) → 로비(워프 게이트·명예의 전당·점액 제단·슬라임 연못·떠돌이 상인·슬라임 부화장, 로비 돌진) → 출발 준비(**모드** + 시작 기술 + 난이도) → 5단계(들판·언덕·끈적 숲·끈적 늪·산성 동굴) + 보스 5종 → 보스마다 전설 카드 + 갈림길 → 결과(얻은 전리품만) → 판 밖 성장(점액 나무·저주)

## 0. 시작하는 법
- 아티팩트 slug `2fddbb7f-3045-4018-94e1-d239d36c30fa` (https://claude.ai/artifact/6upeV7xDKW7g2k18h32Uvd) · 배포: GitHub Pages `protoslime.github.io/ProtoSlime/` (저장소 `protoslime/ProtoSlime`, 사용자가 index.html만 직접 교체)
- 평가·개선 보고서(문서): https://claude.ai/artifact/L3D7BJvX3LY8GHr9JKWTNn — 점수표, 용어 정리 제안, PNG 에셋 주문서
- **주의**: GitHub 저장소 루트의 core.js·main.js 등은 옛 파일(미사용). 최신 원본은 `js/` 폴더 또는 최신 zip.
- 파일: `dev.html`(개발용, ES 모듈) · `index.html`(배포용 = 빌드 결과, 직접 수정 금지) · `js/{forageArt,pngArt,data,atlas,pixelui,forage,core,render,input,sfx,juice,meta,i18n,main}.js` · `tools/{build.mjs,bot.mjs,font.py,forage_art.py,export_sprites.py,png_art.py}` · `assets/png_src/`(사용자가 준 PNG 원본) · `assets/forage/`·`assets/lobby/`(Unity용 옛 PNG)
- 수정 흐름: `js/*.js`·`dev.html` 수정 → (문구 추가 시) `python3 -I tools/font.py` → (PNG 원본 바꿀 때) `python3 -I tools/png_art.py [미리보기.png] [로비미리보기.png]` → `node tools/build.mjs` → 아티팩트 publish + index.html·zip 전달.
- 헤드리스: `/usr/bin/google-chrome` + python playwright. 디버그 훅 `window.__goo`: state·scene·start·goLobby·openDim·closeDim·interact·sprites.
- 오류 검사: eslint(`/opt/node-tools/node_modules/.bin/eslint`, no-undef · no-dupe-keys · no-use-before-define{variables:false} · no-unused-vars). i18n.js 중복 키 → 매번 no-dupe-keys.
- 저장 미리 넣기: `proto.meta`(jelly·mana·skills·perks·curses·total.runs·total.clears·best·daily) · `goo.orientAsked=1` · `proto.ver=0.9` · `goo.devUnlock=1` · `goo.lang` · `goo.species` · `proto.guide` · `proto.run` · `proto.mode`(normal|rush|endless|daily).

## 1. 작업 규칙 (사용자 지정)
- 대충 말해도 맥락으로 바로 진행, 확인·스크린샷·부가 작업 최소, 답변 짧게. "아니야 다시"면 그 건만 꼼꼼히.
- **인수인계서·보고서·zip은 사용자가 요구할 때만 올림.**
- 단계마다 봇 PASS/FAIL 보고. 데이터(data.js)·로직 분리, Unity 포팅 전제. 변경한 부분만 보고.
- 픽셀 원칙: 팔레트 번호만 · 외톨이 1점 금지 · 1px 외곽선 · 광원 왼쪽 위 · 앵커 발밑 · 정수 확대만. SPRITES 문자열은 0~f만. **예외: PNG 에셋(js/pngArt.js)은 스프라이트마다 자체 팔레트 ≤15색(atlas가 팔레트 뒤에 덧붙임).**
- 새 버튼·노드에 말캉(jelly)+효과음, UI 고정 px, 가로/세로 모두, `zoom: var(--ui)` 배율 고려(PC 1280×720 확인). 알림·버튼·이름표가 다른 것을 가리지 않게. PC 클릭·모바일 터치 둘 다.
- 기존 세이브 호환 유지. 롤백 여지(CFG 스위치).
- 버전 규칙: 큰 업데이트 = 0.9 · 작은 = 0.91 · 버그·수치 = 0.901. 새 문구는 i18n.js D/RULES에 영어·일본어.
- data.js·main.js 한 줄 중간에 // 주석 금지(0.421 멈춤 오류 원인).
- 연출 방향: 처치마다 멈칫하는 히트 스톱·슬로 금지(로그라이크 손맛 우선). 보스 처치만 짧은 슬로.

## 2. 모듈
| 파일 | 역할 |
|---|---|
| data.js | 팔레트·CFG(롤백 스위치 species·lobbyV·fork·**modes·pngArt·pngLobby**, lobbyDash)·DIFFS·LOBBY_V2(pngLobby면 상자·이름표를 그림 크기로 재계산)·SPECIES·**MODES**·FORK·STAGES(healCdMul)·ENEMIES(pngArt면 정예·보스 3종 frames/teleFrame/scale 교체)·TRAIL(말랑 착지·웅덩이 진공)·META·UPDATE |
| pngArt.js | tools/png_art.py 생성물. PNG_ART(슬라임 7스킨×6방향, 적 6종×3색×2프레임, 정예·보스, 로비 시설 6종×4프레임) · PNG_LOBBY(크기) |
| core.js | 게임 로직. `s.gm`(모드)·`s.loop`(무한 바퀴)·`stageDur(s)`·loopMul(무한 체력 배수)·bossDown(러시 회복·강화석, 무한 루프) |
| atlas.js | 팔레트 스프라이트 + PNG 스프라이트(색을 팔레트 뒤 번호로) → 아틀라스 |
| render.js | 적 그림자 = 적 색(SHADOW_OF/SHADOW_KIND) · 체력바는 맞았고 최대 체력 아닐 때만 · PNG 로비(PNGL: 4프레임 + 반짝이·거품·불꽃·물결 고리) · teleFrame |
| meta.js | settle(중간 정산분 paid 차감·모드 기록 best/daily, 명예·누적 클리어는 일반 모드만) · settlePart(로비로 나갈 때) |
| main.js | 모드 선택(drawDiffs 맨 위 줄)·daily()(날짜 → 시드·슬라임·기술, 보통 고정, 저주 없음)·runInfo·결과 화면 모드/새 기록 |

## 3. 조작
- PC: WASD · Space/E/Shift 스킬 · F 상호작용/상자 · Esc · 카드·갈림길 1·2·3 고르기, 같은 숫자 다시 또는 Enter 확정. 로비: Space 돌진, Enter 시작(이어하기), G 새 게임.
- 모바일: 조이스틱 · 스킬 3개 · 상자 '열기' · 로비 돌진 버튼.
- 개발자 옵션: 베타 동안 설정의 '개발자 옵션 켬/끔'(켜면 모드도 전부 열림).

## 4. 0.801 → 0.9 변경
- 난이도(봇 10/10 PASS): 각성 위력 srcMul 전체 약 25%↓ · 4단계 maxAtk 8·5단계 9 · 4~5단계 spawnMul 0.8·capMul 1.2/1.25 · 피격 하트 4단계 2·5단계 2.5 · 콤보/포식 회복 간격 4단계 ×2·5단계 ×3(STAGES.healCdMul).
- 모드(CFG.modes): 보스 러시(12초 정비·회복 3·시작 강화석 23·보스마다 +8, 가진 기술로 칸 3개, 갈림길 없음, 기록 = 최단 클리어) · 무한(5단계 뒤 3단계로, 바퀴마다 적 체력 +50%·보스 +50%·피격 하트 +1, 기록 = 최다 바퀴) · 오늘의 도전(dayKey 해시 시드, 슬라임·기술 고정, 보통·저주 없음, 그날 첫 판만 meta.daily). 해금: 러시·무한 = 일반 클리어 1회, 오늘 = 1판.
- 처치 슬로 제거(JUICE.killFx slow/perfect/multi t=0), 디버그 '0'키도 히트 스톱은 안 켬.
- 로비로 나가기 = 중간 정산(settlePart, s.paid 기록) → 클리어·사망·새 게임 때는 차액만(이중 지급 없음, 단위 테스트 확인).
- PNG 엔티티(CFG.pngArt): 슬라임 스킨 base·berry·sky·sun·mint·lilac·lemon(나머지 스킨은 옛 도트), 적 bug·ant·snail·frog·shroom·thief(빨·파·노), 정예 beetle, 보스 bossBug·bossThief·boss1(예고 자세 프레임). spitter·boss2·boss3·분열체는 옛 도트.
- PNG 로비(CFG.pngLobby): 시설 6종 교체, 4프레임 색 물결 + 코드 연출. 가로 로비 게이트 y 56→66.
- 체력이 가득 찬 적은 체력바 숨김 · 적/보스 그림자 = 적 색, 크기 = 그림 너비.
- 점액 나무 리워크: 긴 돌진(거리 +50%) → **말랑 착지**(돌진 끝 반경 26 피해 5×공격력·밀침) · 점액 발자국 → **웅덩이 진공**(돌진 중 흡수 범위 3배, 흡수마다 돌진 쿨 -0.2초). 노드 id는 그대로(세이브 호환).
- 로비 돌진 짧게(spd 190·t 0.1).
- 출발 준비 창: 모드 줄 추가, 난이도 버튼 높이 220→140.

## 5. 봇
- `node tools/bot.mjs [판수] [제한분]` (20판 13분 약 2.5분, 포그라운드 timeout 580초)
- `MODE=rush|endless` 모드 측정(러시 기준 보통 클리어 30~70%, 무한 기준 보통 평균 1.5~3바퀴) · `SPC=` · `CURSE=` · `PROF=`
- 현재: 일반 10/10 PASS · 러시 보통 50% PASS(초보 10%·숙련 100%, 클리어 약 110초) · 무한(35분 상한, hitAdd 1) 보통 평균 2.4바퀴 PASS(생존 중앙 33분, 숙련 4.2바퀴).

## 6. 남은 일
- 무한 모드: 숙련이 35분 넘게 버팀 → 4바퀴 이후 배수 가속 검토.
- PNG 미교체분: spitter·boss2·boss3·분열체·나머지 스킨(hero·peach·night·cursed)·장애물·아이콘·이펙트(보고서 '에셋 주문서' 순서).
- 보스 쓰러짐 프레임(PNG 시트 5~7번) 연출에 쓰기.
- 용어 통일(보고서 제안, 사용자 확인 후).
- 다음 계획: 1.0 단계별 BGM·저사양 모드·현지화 검수.
- 실기기 확인: PNG 적 크기·가독성, 로비 시설 겹침(세로), 모드 창 배치, 로비 돌진 거리.
