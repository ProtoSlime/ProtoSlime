# ProtoSlime(프로토슬라임) 인수인계서 beta 0.914 — 새 채팅용 단일 문서

작성일: 2026-12-15 · 구 이름 GOO · data.js `UPDATE.ver = "0.914"`, `label = "beta"`
흐름: 타이틀 → 로비(워프 게이트·명예의 전당·점액 제단·슬라임 연못·떠돌이 상인·슬라임 부화장·가운데 스폰 발판, 로비 돌진) → 출발 준비(**모드** + 시작 기술 + 난이도) → 5단계(들판·언덕·끈적 숲·끈적 늪·산성 동굴) + 보스 5종 → 보스마다 전설 카드 + 갈림길 → 결과 → 판 밖 성장(점액 나무·저주)

## 0. 시작하는 법
- 게임 아티팩트 slug `2fddbb7f-3045-4018-94e1-d239d36c30fa` (https://claude.ai/artifact/6upeV7xDKW7g2k18h32Uvd) · 배포: GitHub Pages `protoslime.github.io/ProtoSlime/` (저장소 `protoslime/ProtoSlime`, 사용자가 index.html만 교체)
- 문서: 개선점 보고서 https://claude.ai/artifact/YQwFC187rxQskW4wCSHoWS · 점수 보고서 https://claude.ai/artifact/VsqtSLen8mGhCiAFCS4pe4 · 에셋·음악 주문서 https://claude.ai/artifact/Lc32Pt27AqQDFdidPXD3Gc · 옛 평가 보고서(0.401) https://claude.ai/artifact/L3D7BJvX3LY8GHr9JKWTNn
- 파일: `dev.html`(개발용) · `index.html`(빌드 결과, 직접 수정 금지) · `js/{forageArt,pngArt,data,atlas,pixelui,forage,core,render,input,sfx,juice,meta,i18n,main}.js` · `tools/{build.mjs,bot.mjs,font.py,forage_art.py,export_sprites.py,png_art.py}` · `assets/png_src/`(받은 PNG 원본 전부) · `assets/png_cut/unused_art.json`(꺼 둔 PNG 슬라임·바닥 타일 보관)
- 수정 흐름: `js/*.js`·`dev.html` 수정 → (문구 추가) `python3 -I tools/font.py` → (PNG 원본 추가·변경) `python3 -I tools/png_art.py [미리보기.png] [로비미리보기.png]` → `node tools/build.mjs`(순서: forageArt, pngArt, data, …) → 아티팩트에 바뀐 파일만 publish(base_version은 get_artifact로).
- 헤드리스: `/usr/bin/google-chrome` + python playwright. 디버그 훅 `window.__goo`: state·scene·start·goLobby·openDim·closeDim·interact·sprites. 저장 미리 넣기 시 `proto.ver`를 현재 버전으로(아니면 업데이트 창이 뜸).
- jelly 버튼 테스트 주의: 창 안 스크롤 직후(180ms) 누르면 '스크롤'로 보고 무시함 → 입력 뒤 0.5초 기다렸다 클릭.
- 오류 검사: eslint(`/opt/node-tools/node_modules/.bin/eslint`, no-undef · no-dupe-keys). i18n.js 중복 키 주의. 전역에 TextEncoder·TextDecoder 추가 필요.

## 1. 작업 규칙 (사용자 지정)
- 대충 말해도 맥락으로 바로 진행, 확인·스크린샷·부가 작업 최소, 답변 짧게. "아니야 다시"면 그 건만 꼼꼼히.
- **인수인계서·보고서·zip은 사용자가 요구할 때만.**
- 단계마다 봇 PASS/FAIL. 데이터·로직 분리, Unity 포팅 전제. 변경한 부분만 보고.
- 픽셀 원칙: 팔레트 번호만 · 1px 외곽선 · 광원 왼쪽 위 · 앵커 발밑. **PNG 에셋은 예외**(자체 팔레트 ≤15색, 적·보스·장애물은 게임 팔레트 최근접색으로 맞춤).
- **슬라임은 기존 손도트 화풍 유지**(PNG 슬라임 사용 안 함). 말랑 초록 = 연두빛(#d6f79a/#76d14a/#3a9640).
- 새 버튼에 말캉+효과음, 가로/세로·PC/모바일, `--ui` 배율 고려. UI가 다른 것을 가리지 않게.
- 세이브 호환 유지. 롤백 스위치(CFG) 남기기. 처치마다 멈칫하는 히트스톱·슬로 금지(보스 처치만).
- 버전: 큰 = 0.9 · 작은 = 0.91 · 버그·수치 = 0.901. 새 문구는 i18n.js D/RULES에 영·일 추가.
- data.js·main.js 한 줄 중간 `//` 주석 금지(뒤 코드가 묻힘). render.js의 한 줄 if/else 뒤 주석은 `/* */`로.

## 2. 롤백 스위치 (data.js CFG)
| 스위치 | 현재 | 뜻 |
|---|---|---|
| modes | true | 모드 선택(보스 러시·무한·오늘의 도전) |
| pngArt | true | PNG 적·정예·보스·새 적. false면 새 적 3종은 옛 도트로 대체 |
| pngLobby | true | 로비 시설 6종 + 스폰 발판 PNG |
| pngSlime | false | PNG 슬라임(데이터는 unused_art.json으로 빠져 있음) |
| pngTiles | false | PNG 바닥 타일(데이터 빠져 있음) |
| pngObst | true | 그루터기·바위·동굴 결정 PNG |
| pngUi | true | 아이콘 PNG(하트·점액탄·포식·산성액·내려찍기는 제외 = 옛 도트) |
| pngFx | true | 이펙트 스프라이트 애니(불꽃·얼음·번개·터짐·튐·반짝임) |

## 3. 모듈 요점
| 파일 | 요점 |
|---|---|
| data.js | MODES · STAGE_EVENTS(0~3단계 사건) · BIOMES(cave 추가) · ENEMIES(bat·chest·gslime, teleFrame·hurtFrame) · SPECIES(thorn 추가) · CARDS(새 10장) · HATS(털모자 삭제, 요리사 = 전설 egg) · STAGES(healCdMul, 4·5단계 hit 2.25/3) |
| core.js | 모드(s.gm·s.loop·stageDur·loopMul) · AI.flee(도망 상자) · 단계 사건 스폰 · K.jelly 보너스 · contact 0이면 몸통 피해 없음 |
| atlas.js | PNG 색을 팔레트 뒤 번호로 · hurtFrame/teleFrame도 흰 깜빡임 생성 |
| render.js | 적 좌우 뒤집기(faceFlip, PNG = 오른쪽 기준) · 모자 = 스프라이트 맨윗줄 + sink, 왼쪽 보면 반전 · 보스 그림자(bossShadow: 스프라이트 평균색 어둡게, 발밑 폭) · 일반 적 그림자 = 적 색 · 체력바는 맞았고 만피 아닐 때만 · 접촉 예고 '!' · 때린 적 붉은 고리 · 사망 녹은 웅덩이 · 화면 밖 적 생략 · PNG 이펙트(st.anims) · 로비 PNGL |
| main.js | 모드 UI(drawDiffs) · daily() · 로비 나갈 때 중간 정산(settlePart) · 저장 백업(PSLIME1. + base64) · 저사양 모드(goo.low) · 카드 더블탭 확정 · 요리사 모자 이스터에그(상인 창 제목 7번) · 단계별 곡(stageSong) |
| meta.js | settle(중간 정산분 차감·모드 기록·명예는 일반 모드만) · settlePart · shopToday(없는 모자 제거) |
| sfx.js | 합성 BGM 6곡(lobby·battle·battle2·swamp·cave·boss) |
| tools/png_art.py | 모든 PNG 처리: 프레임 자르기 · 배경 지우기(unbg) · 면적 축소 · ≤15색 · 외곽선 · 팔레트 맞춤 · 로비 4프레임 색 물결 · 미사용분 분리 |

## 4. 0.9 → 0.914 변경 요약
- 0.9: 모드 3종 · 난이도 재조정 · 처치 슬로 제거 · 로비 중간 정산 · PNG 적·보스·로비 · 점액 나무 리워크(말랑 착지·웅덩이 진공) · 로비 돌진 짧게
- 0.901~0.904: 적 좌우 방향 · 모자 위치 · 보스 2·3 PNG · 장애물·아이콘·이펙트·모자 PNG · 웅덩이 진화 = 몸집·체력 1.5배 · 사망 연출 · 기본 언어 한국어 · 화면 밖 생략 · 하트 아이콘 원복
- 0.91: 4·5단계 곡 · 저장 백업 · 동굴 바닥·결정 · 때린 적 표시 · 저사양 모드
- 0.911: 카드 더블탭 · 접촉 예고 '!' · 구매 버튼 간격 · 기술 아이콘 4종 원복
- 0.912~0.913: 산성 박쥐 · 도망 상자 · 황금 점액(받은 시트) · 적 색 팔레트 통일 · 영·일 줄바꿈 · 새 스폰 발판
- 0.914: 새 카드 10장 · 가시 슬라임 · 3·4단계 사건 · 용어 통일(기술·정예·칸) · 명예의 전당 비밀 힌트 · 보스 그림자 리워크 · 미사용 PNG 분리 · 도망 상자 보상 4개

## 5. 봇
- `node tools/bot.mjs [판수] [제한분]`(20판 13분 약 2.5분, 포그라운드 timeout 580초) · `MODE=rush|endless` · `SPC=` · `CURSE=`
- **현재 10/10 PASS**(보통 13분 생존 90%, 카드 25.9장 — 둘 다 상한 근처라 보상을 더 늘리면 FAIL 가능) · 러시 보통 50% · 무한 보통 2.4바퀴

## 6. 남은 일
- 음악 8곡(주문서) 받으면 파일 재생 + 합성음은 스위치 뒤로.
- 침뱉이·분열체 PNG(주문서에 추가 필요) · 스킨 4종(hero·peach·night·cursed) 다듬기.
- 보스 쓰러짐 프레임(시트 5~7번) 연출 · 무한 4바퀴 이후 가속 · 오늘의 도전 순위표(서버).
- 영·일 문장 사람 검수. pngArt.js 약 160KB(로비 4프레임 반복이 큼 → 차분 저장 검토).
