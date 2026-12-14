# ProtoSlime(프로토슬라임) 인수인계서 beta 0.801 — 새 채팅용 단일 문서

작성일: 2026-12-14 · 구 이름 GOO · data.js `UPDATE.ver = "0.801"`, `label = "beta"`
흐름: 타이틀(이어하기·언어) → 로비(워프 게이트·명예의 전당·점액 제단·슬라임 연못·떠돌이 상인·슬라임 부화장, 로비에서 돌진 가능) → 출발 준비(시작 기술 + 난이도, 저주는 제단에서) → 5단계(들판·언덕·끈적 숲·끈적 늪·산성 동굴) + 보스 5종(1:1) → 보스마다 전설 카드 + 갈림길 → 결과(얻은 전리품만) → 판 밖 성장(점액 나무·저주)

## 0. 시작하는 법
- 아티팩트 slug `2fddbb7f-3045-4018-94e1-d239d36c30fa` (https://claude.ai/artifact/6upeV7xDKW7g2k18h32Uvd) · 배포: GitHub Pages `protoslime.github.io/ProtoSlime/` (저장소 `protoslime/ProtoSlime`, 사용자가 index.html만 직접 교체)
- 평가·개선 보고서(문서): https://claude.ai/artifact/L3D7BJvX3LY8GHr9JKWTNn — 점수표, 버전별 반영 목록, 용어 정리 제안, PNG 에셋 주문서
- **주의**: GitHub 저장소 루트의 core.js·main.js 등은 옛 파일(미사용). 최신 원본은 `js/` 폴더 또는 최신 zip. 작업 전 아티팩트 버전과 zip이 같은지 확인(list_files의 sha256 비교).
- 파일: `dev.html`(개발용, ES 모듈) · `index.html`(배포용 = 빌드 결과, 직접 수정 금지) · `js/{forageArt,data,atlas,pixelui,forage,core,render,input,sfx,juice,meta,i18n,main}.js` · `tools/{build.mjs,bot.mjs,font.py,forage_art.py,export_sprites.py}` · `assets/forage/`(상자·식물 PNG, Unity용) · `assets/lobby/`(연못·전당 PNG, Unity용)
- 수정 흐름: `js/*.js`·`dev.html` 수정 → (문구 추가 시) `python3 -I tools/font.py` → `node tools/build.mjs` → 아티팩트에 바뀐 파일만 publish(list_files 먼저) + index.html·zip 전달.
- 헤드리스: `/usr/bin/google-chrome` + python playwright. 디버그 훅 `window.__goo`: state·scene·start·goLobby·openDim·closeDim·interact·sprites(구운 스프라이트 PNG).
- 오류 검사: eslint(`/opt/node-tools/node_modules/.bin/eslint`, no-undef · no-dupe-keys · no-use-before-define{variables:false} · no-unused-vars). i18n.js 중복 키 자주 생김 → 매번 no-dupe-keys.
- 저장 미리 넣기: `proto.meta`(jelly·mana·skills·perks·curses·total.runs) · `goo.orientAsked=1` · `proto.ver=0.801`(업데이트 팝업 끔) · `goo.devUnlock=1` · `goo.lang=ko|en|ja` · `goo.species` · `proto.guide`(첫 판 안내 완료 키) · `proto.run`(저장된 판).

## 1. 작업 규칙 (사용자 지정)
- 대충 말해도 맥락으로 바로 진행, 확인·스크린샷·부가 작업 최소, 답변 짧게. "아니야 다시"면 그 건만 꼼꼼히. 인수인계서는 요청할 때만.
- 단계마다 봇 PASS/FAIL 보고. 데이터(data.js)·로직 분리, Unity 포팅 전제. 변경한 부분만 보고.
- **픽셀 원칙**: 팔레트 번호만 · 외톨이 1점 금지 · 1px 외곽선 · 광원 왼쪽 위 · 앵커 발밑 · 정수 확대만. SPRITES 문자열은 0~f(16색)만.
- 새 버튼·노드에 말캉(jelly)+효과음, UI 고정 px, 가로/세로 모두. 창·HUD는 `zoom: var(--ui)`(0.75~1.25)로 커지므로 높이·위치 계산에 배율을 넣을 것(PC 1280×720에서 확인). **알림·버튼·이름표가 오브젝트나 다른 UI를 가리지 않게**(세로 화면 꼭 확인). PC 클릭·모바일 터치 둘 다.
- 기존 세이브 호환 유지. 롤백 여지 남기기(CFG 스위치).
- **버전 규칙**: 큰 업데이트 = 소수 1자리(0.8) · 작은 = 2자리(0.81) · 버그·수치 = 3자리(0.801). 새 문구는 i18n.js D/RULES에 영어·일본어 추가(텍스트 노드 단위로 번역 → `<b>` 등으로 쪼개면 조각마다 키 필요, 앞뒤 공백은 잘림).
- **data.js·main.js 한 줄 중간에 // 주석 금지**(0.421 멈춤 오류 원인: 복원 코드가 주석 뒤에 묻힘).

## 2. 모듈
| 파일 | 역할 |
|---|---|
| data.js | 팔레트(BG 0~41)·CFG(롤백 스위치 species·lobbyV·fork, lobbyDash)·DIFFS·LOBBY(v1)·LOBBY_V2·SPECIES·FORK·BIOMES·OBST_ART·GOO(awake·sector)·STAGES(biome)·SKILLS·META·UPDATE |
| core.js | 게임 로직. 각성(gooAwake/awakeHit), 방향별 색(pickColor), 바이옴 장애물(obstAt 캐시·obstPush), 시작 슬라임(createGame opt.species), 갈림길(forkChoose·forkBuy·forkCost, s.fork·s.hunt), 로비 돌진(stepLobby) |
| render.js | 바이옴 바닥 청크(buildGround)·장애물 굽기·로비 v2 바닥(광장)·부화장·스프라이트 캐시(baked/blit, ring 캐시, 직선 예고 캐시) |
| main.js | 루프(120Hz면 로직 1/120 스텝, 애니 프레임 시간 기준)·첫 판 안내(GUIDE)·카드 이중 확인(slotHtml·wireSlots·selectSlot)·갈림길 창(drawFork)·부화장 창(drawHatch)·로비 이름표(lobbyTags)·이어하기/새 게임(saveRun·abandonRun·syncRunBtn)·개발자 옵션(베타: 설정 토글, 이후: 타이틀 제목 7번) |

## 3. 조작
- PC: WASD · Space/E/Shift 스킬 · F 상호작용/상자 · Esc · 카드·갈림길 1·2·3 = 고르기, 같은 숫자 다시 또는 Enter = 확정. 로비: Space = 돌진, Enter = 시작(이어하기), G = 새 게임(저장된 판이 있을 때).
- 모바일: 조이스틱 · 스킬 3개 · 상자 '열기' · 로비 돌진 버튼(상호작용 버튼 위). 마나석은 자동 줍기(버튼 없음).
- 개발자 옵션: 베타 동안 설정의 '개발자 옵션 켬/끔'. 정식(label≠beta)엔 타이틀 제목 빠르게 7번.

## 4. 0.401 → 0.8 변경 요약
- 0.41~0.42: 숫자키 연출 토글은 개발자만 · 타이틀 로고 ProtoSlime 통일(테두리 없음) · 로비에서 슬라임 정면 · 첫 판 안내 · 잠긴 스킬 칸 '보스 N' · 웅덩이 처음부터 · 마나석 자동 줍기 · 모든 스킬로 채굴 · 3단계 완화(hit 2 제거) · 보스 처치 슬로 단축
- 0.421: 이어하기 후 `s.gen.has` 멈춤 오류(주석에 묻힌 복원 코드) 수정
- 0.5: 색 각성(가장 많이 모은 켜진 색 1개 → 불꽃 폭발·얼음 빙결·번개 연쇄, 스킬별 배수) · 방향별 적 색(50%) · 약한 분기 개편(점액 재앙·폭군·블랙홀·절대 용해)
- 0.6: 바이옴(끈적 숲=그루터기, 끈적 늪·산성 동굴=바위, 충돌) · 연못·전당 스프라이트 굽기 + PNG · 글꼴 라이선스 표시
- 0.7: 시작 슬라임(늪·쌍둥이·먹보, 판 1·2·3번 해금) · 로비 v2(넓은 방·돌 광장·재배치·부화장·이름표)
- 0.801: PC에서 창이 화면보다 커져 위(X 버튼)가 잘리던 문제 — `.panel` 최대 높이를 배율(`--ui`, zoom)로 나눔 · 카드 고를 때 빨간 포커스 점선 제거
- 0.8: 갈림길(상인·수상한 웅덩이·강적 사냥, 저주 1점당 보상 +5%) · 카드/갈림길 이중 확인 · 도망=판 저장(로비 이어하기 + 흰 '새 게임') · 바닥색 채도↓ · 포식 몸집 최대 2배 · 120Hz 대응·최적화 · 카드 자동 선택 항상 켜짐 · 로비 돌진 · 클리어! 통통한 글씨 · 설정 순서(자주 쓰는 순) · 이름표 크기 조정 · 안내 말풍선은 HUD 바로 아래(겹침 없음) · 새 게임 G키 · 미사용 코드 정리

## 5. 봇
- `node tools/bot.mjs [판수] [제한분]`(20판 13분 약 2.5~5분, 백그라운드로 돌리면 세션이 끊어 결과가 사라짐 → 포그라운드 timeout 580초)
- `SPC=swamp|twin|glutton` 시작 슬라임 측정 · `CURSE=5|10|max` · `PROF=shot:A,... N=6 CAP=13` 스킬 프로필
- 기준 변경: 초보 처치 속도 상한 140, 카드 6~27장.
- **현재 0.8: 7/10 PASS.** 포식 몸집을 7배→2배로 되돌린 뒤 쉬워짐 → FAIL: 보통 13분 생존 95~100%(기준 40~90), 처치 속도 상한 근소 초과. 보통 체력 1.04~1.08, 늦은 단계 하트 드롭 감소는 효과 없거나 봇 편차에 묻힘. 다음 후보: 각성 위력(GOO.awake.srcMul) 하향, 4~5단계 적 공격 동시 수(maxAtk) 상향.

## 6. 남은 일
- 난이도 재조정(위 봇 FAIL).
- 용어 통일(보고서 '용어 정리 제안' — 사용자 확인 후 적용): 스킬/기술, 엘리트/정예, 슬롯/칸, 게임 오버, 출격 준비, 오늘의 코스튬 등.
- PNG 에셋: 보고서 '에셋 주문서' 순서대로 Gemini에서 받아 교체(플레이어 슬라임 → 시작 슬라임 → 적 → 엘리트 → 보스 → 로비 시설 → 장애물·바닥 → 아이콘 → 이펙트).
- 다음 계획: 0.9 보스 러시·무한 모드·일일 시드 / 1.0 단계별 BGM·저사양 모드·현지화 검수.
- 실기기 확인: 120Hz 체감, 카드 이중 확인 손맛, 세로 화면 이름표·카드 배치, 로비 돌진 버튼 위치.
