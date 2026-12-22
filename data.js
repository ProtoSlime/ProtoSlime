import { FORAGE_SPRITES } from "./forageArt.js";
import { FOREST_LOBBY_MAPS, FOREST_LOBBY_ART } from "./lobbyArt.js";
import { PNG_LOBBY } from "./pngArt.js";
// 데이터 전용 모듈 (Unity: ScriptableObject / JSON 임포트 대상). 로직·렌더 코드 없음.
// 고정 팔레트(16색 + 추가색). 1 = 외곽선(짙은 자두). 이 밖의 색은 아틀라스 생성 단계에서 차단.
// 배색: 120도 삼각 배색 — 분홍빨강(≈345°) · 연두초록(≈105~125°) · 파랑(≈225°)을 세 축으로, 채도는 높게·명도 단계는 고르게.
//   보조축(노랑 45° · 아쿠아 175° · 보라 265°)이 그 사이를 채움. 중립(크림·라일락·보라회색)은 UI 바탕용으로 유지.
//          0 투명     1 외곽선   2 베리     3 딸기     4 파랑     5 하늘     6 아쿠아   7 해바라기(모래)
const BG_PALETTE = ["#00000000","#3b2d4f","#b02f6e","#ff4d7d","#3f63f0","#4aa8ff","#5ff0e8","#ffd55a",
//  8 라임     9 그린     10 틸      11 라벤더  12 크림    13 라일락  14 보라     15 보라회색
  "#b4f25c","#3fd06c","#1aa898","#9a6ff0","#fff7ec","#e8d8f5","#c2a8e0","#7a64a8",
//  16 민트잎(나무 하이라이트) — 코드 그림 전용, 스프라이트 문자열(0~f)에선 미사용
  "#8ff7b8",
//  17 금빛(노랑 적 몸) 18 호박(노랑 적 그늘) — 모래 바닥(7)과 구분되는 진한 노랑
  "#ffb02e", "#c9772a",
//  ── 추가색(코드 그림 전용) ── 필드 풀 · 로비 숲(연두) · 오브젝트 테마 그림자 · 금 · 나무(포장마차) · 마나석
//  19 필드 풀  20 필드 풀 그늘(0.71: 19·20·36 채도 낮춤)  21 연두잎 빛  22 연두잎  23 잎 그늘(초록 그림자)  24 잎 깊은 그늘  25 숲 바닥(가장 어두운 초록)
  "#6fbb52", "#4a8f40", "#c4f050", "#88cb59", "#439954", "#22663a", "#163d2c",
//  26 금 빛  27 금 그림자(갈색)  28 나무 빛  29 나무  30 나무 그늘  31 마나 빛  32 마나 그늘(남색)  33 물 그림자(짙은 청록)  34 돌 그림자(짙은 보라)
  "#fff08a", "#8f4f1c", "#e0a463", "#a2683a", "#5c3726", "#a8ecff", "#2638b8", "#126a6a", "#4c3f74",
//  35 모래 그늘(풀 아래 모래)  36 풀 테두리(필드 풀보다 한 단계 어둡게)
  "#e3b444", "#5aa64a",
//  37 짙은 빨강(빨강 그림자)
  "#6e1f45",
//  (0.71 색 검토) 화면 전체를 덮는 바닥색은 채도·밝기를 낮춤(눈 피로↓, 말랑한 파스텔 톤)
//  38 부드러운 모래(필드 바닥, 예전 7 해바라기) 39 모래 그늘(예전 35)  40 로비 잔디(예전 8 라임) 41 로비 잔디 빛(예전 21)
  "#ecd49a", "#d6b773", "#a2d77c", "#b7e391"];

// ===== 시각 규격 (모든 스프라이트·코드 그림 공통, Unity 포팅 시 그대로 이관) =====
// - 외곽선: 1px (팔레트 어두운 색, 안티앨리어싱 없음)
// - 광원: 왼쪽 위 → 하이라이트는 좌상단, 그림자는 우하단
// - 최소 덩어리: 2도트 이상 (외톨이 1점·체크무늬 디더 금지)
// - 앵커(피벗): 발밑 = 스프라이트 하단 중앙 (정렬·그림자·충돌 기준점)
// - 색: PALETTE 번호만 사용(팔레트 밖 hex 금지) · 확대는 정수배만
export const CFG = {
  combat109:true,
  rebootUi:false, skillIcons:true, legacyLobby:true, forestLobby:false, peacefulElements:false, playerElements:true, switchElements:false, matchups:false, overheadElements:false, creatureMoves:true, livingWorld:true, classicElementPicker:true, legacyFieldArt:false, patterns112:true, stamps112:true, tierPool113:true, scale113:true, chain113:true, explore111:true,absorb110:true,burstForm110:true,choice99:true, live97:{"burst":true,"fields":true,"evolution":true,"balance":true,"duration":0.8,"step":0.4,"first":1.5,"tick":1.5,"fire":0.82,"water":0.46,"grass":0.5,"fieldCd":3,"lavaDps":6,"current":0.45,"root":0.75}, styles96:true,phase96:true,combos96:true,buildCards:true, clearPrizes:true, combat1094:true, autoChest:true, attackVariety:true, goldenSlime:false, tacticalWaves:true, manualUpgrades:false, fastPickup:true, elements: true, elementMobs:true, eliteMobs:true, elementTuning: {stagePower:[1,1.08,1.16,1.30,1.45], lateCost:3,hitCap:2},
  species: true, lobbyV: 2, fork: true, modes: true, pngArt: true, pngLobby: true, pngSlime: false, pngTiles: false, pngObst: true, pngUi: true, pngFx: true, brightMap: true, bossTint: true, spawnTint: true, killRings: false, minionCrown: false,   // (0.903) PNG 슬라임·바닥 타일은 옛 도트로 되돌림(스위치만 남김)   // (0.7) 롤백 스위치: species=false → 시작 슬라임 끔(모두 기본) · lobbyV=1 → 0.6 로비(배치·그림·부화장 없음)
  tick: 1 / 60,
  lobbyDash: { spd: 190, t: 0.1, cd: 0.4 },   // (0.9) 로비 돌진 거리 짧게(40 → 19)   // (0.8) 로비에선 돌진만 사용(Space / 버튼) · 속도·시간·쿨타임
  tile: 16,
  view: { minDots: 190 },        // 화면 짧은 변에 최소 이만큼 도트가 보이도록 정수 배율 결정(가로·세로 공통)
  camera: { dead: 0.14, lobbyDead: 0.32, follow: 7, smooth:true, softDead:0.09, damping:18 },   // 중앙 데드존(화면 짧은 변 비율) · 벗어나면 따라가는 속도
  player: { hp: 6, r: 6, speed: 66, accel: 900, decel: 700, turnMul: 1.6,
            dashSpeed: 240, dashTime: 0.18, dashCarry: 1.25, buffer: 0.15, iframes: 1.2, counterMul: 2 },
  chain: { minSpeed: 60, keep: 0.6, dmg: 3, r: 9 },          // 넉백으로 미끄러진 적이 다른 적과 부딪히면 연쇄 피해
  knight: { r: 30, n: 6, cd: 14, dmg: 40, swing: 52, kb: 46, show: 0.7 },   // 기사(명예 보상): 반경 r 안 적 n마리 이상 = 포위 → 반경 swing 휘두르기(피해·밀치기), 재사용 cd초
  bossFight: { minionHp: [1.3, 1.8, 2.2, 2.5, 2.5], chaseFrom: 110, chaseMax: 2.2 },     // 보스전: 소환 정예 체력 배수(단계별) · 이 거리부터 보스가 빨라짐(최대 +220%)
  spawn: { r: 230, despawn: 420, every: 1.5, minEvery: 0.55, ramp: 0.0045, cap: 22, capPerMin: 5, maxAtk: 5, hpRamp: 212,   // 초반 더 자주(2.0→1.5) · 후반 상한 낮춤(최소 간격 0.38→0.55, 분당 +7→+5) · 동시 공격 최대 5마리   // 적 체력 ×(1 + (t/212)²): 초반은 거의 그대로, 5분 뒤 3배(구 150 = 5배)
          
           groupChance: 0.2, group: [3, 4], eliteEvery: 45, lungeAfter: 12,
          bossSpawnMul: 2.5 },                         // 보스전 중 일반 스폰 간격 배수(덜 나옴)
  targetRange: 150,                                        // 화면 정보가 없을 때(봇) 자동 타겟 거리
  items: { heartDrop: 0.02, cell: 12, cellChance: 0.25, tmpHeart: 10, tmpMax: 3, maxHearts: 10 },   // 임시 하트 동시 최대 3 · 최대 하트 10칸   // tmpHeart = 체력 가득일 때 하트를 먹으면 생기는 임시 하트 유지 시간(초, 마지막 5초 깜빡)  // 하트: 적 드랍 확률 · 맵 배치(12×12칸 구역마다 25%)
  stoneMagnet: 40,
  // 웅덩이 방치 → 원소생물 진화: after초 지난 웅덩이를 근처(r) 일반 원소생물이 흡수 · need만큼 모이면 정예로 진화(색별 능력) · 진화 전에 잡으면 강화석 bonus개
  evo: { after: 5, r: 10, need: 4, warn: 3, hp: 1.5, size: 1.5, bonus: 3, every: 0.2 },   // (0.902) 웅덩이 흡수 진화: 몸집 1.5배·체력 1.5배만(왕관·색별 추가 효과 제거)
  feel: { dashIframes: 0.1, armorIframes: 0.4, stagger: 0.4, comboWindow: 2.5, comboMarks: [10, 25, 50, 100, 200], comboGuard: { at: 50, inv: 1, heal: 1, healCd: 25 },   // 하트는 25초에 한 번(후반 콤보 회복이 피해를 압도)
          multiWindow: 0.4, multiMin: 3, slowmo: 0.35, slowK: 0.3, perfectR: 6 },   // 컨트롤 체감 보정(조준 보정·퍼펙트 회피·슬로모션·콤보)
  earlyStone: { t: 60, mul: 2 },                           // 첫 1분: 강화석 드랍 2배 → 첫 카드가 20~30초 안에
  devourAtk: { normal: 0.03, elite: 0.06 },                // 포식 1회당 공격력 영구 증가(이번 판)                                 // 기술 칸 개방 처치 수: 1칸(시작) · 2칸 · 3칸
};

// 난이도: 워프 게이트에서 선택. 기준 = 보통
export const DIFFS = {
  easy:   { name: "쉬움",   desc: "적 체력 70% · 적이 천천히 늘어남 · 하트 +2", hp: 0.7, spawn: 1.35, hearts: 2, elite: 60, chain: 1 },
  normal: { name: "보통",   desc: "기준 난이도",                                 hp: 1,   spawn: 1,    hearts: 0, elite: 45, chain: 0.85 },
  hard:   { name: "어려움", desc: "적 체력 160% · 성장할수록 적도 단단해짐 · 정예 자주·연속 공격", hp: 1.6, spawn: 0.72, hearts: 0, elite: 18, chain: 0.5, grow: true, attack: 1 },   // (1.13) 어려움만 상향
};
// 슬라임 전용 팔레트: 스킨마다 본체 3색(밝은 면 · 몸 · 그늘). 배경색(라임·그린·틸·모래 등)과 겹치지 않게 별도 인덱스.
// 스프라이트 원본은 8·9·10을 쓰고 아틀라스 단계에서 스킨 색으로 교체. Unity: SkinDef(Color[3])
export const SKINS = {
  base:  { name: "말랑 초록", cols: ["#d6f79a", "#76d14a", "#3a9640"] },   // (0.903) 연두에 가까운 초록
  berry: { name: "딸기",      cols: ["#ffd3df", "#ff5d87", "#b33a6c"] },
  sky:   { name: "하늘",      cols: ["#b0efff", "#4f9cff", "#3a5cc4"] },
  sun:   { name: "해바라기",  cols: ["#fff4b8", "#ffc84a", "#e0873a"] },
  lilac: { name: "라벤더",    cols: ["#f4e4ff", "#b993ee", "#7a58bd"] },
  mint:  { name: "청록",      cols: ["#a4f6ee", "#22b9a9", "#2a7c9c"] },
  hero:  { name: "용사",      cols: ["#d8e6ff", "#5470ff", "#2b2f9e"] },   // 명예의 전당 '용사' 보상
  peach: { name: "복숭아",    cols: ["#ffe3cf", "#ff9a6b", "#c95a45"], mana: 15 },   // mana = 마나석 가격(슬라임 연못에서 구매)
  night: { name: "밤하늘",    cols: ["#c9c4ff", "#5b4bd6", "#2c2380"], mana: 25 },
  lemon: { name: "레몬",      cols: ["#fbffc4", "#e2f23a", "#8fa31c"], mana: 35 },
  cursed: { name: "저주 받은", cols: ["#e6c6ff", "#9b3fd9", "#4e1f80"], curse: 15 },   // 저주 점수 15 이상으로 처음 클리어하면 받음
};
// 업데이트 안내: ver가 바뀐 뒤 처음 실행할 때 한 번 팝업(저장 proto.ver)
// 버전 표기: beta 0.1 · 큰 업데이트 = 소수 1자리(0.2) · 작은 업데이트 = 2자리(0.11) · 버그·수치 = 3자리(0.111) · 정수 = 아주 큰 변화
export const BURST_CREST={
  fire:[
    ["...0..","..020.","..0230","020230","032420","032410",".0340."],
    ["....0.","...020",".0.020","020230","032420","032410",".0340."]
  ],
  water:[
    ["......","...00.","..0120",".01230","012230","02330.",".00..."],
    ["....00","...012","..0120",".01230","01230.","0230..",".00..."]
  ],
  grass:[
    ["..0000",".01220","012320","02330.","0330..","020...","0....."],
    ["......","...000",".00120","012230","02330.","030...","0....."]
  ]
};
export const COMBAT_FEEL={
  capturePower:1.15, captureSpeed:1.40, capturePierce:1, captureRadius:3.5,
  parryWindow:.10, focusTime:2.4, focusPower:1.65, focusSpeed:1.22,
  returnPower:.85, returnSpeed:1.15, strafeSpeed:1.22, strafeThreshold:.65,
  turn:2.25, brake:960, chainWindow:1.65, chainCount:3, dashRefund:.35, chainLock:3,
  normalStage:[83,96,110], bossHealth:[1680,2800,4280], opening:1.32, bossRecovery:.78, heartRate:[.5,.32,.5], clearHeal:1, counterWindow:.22, counterInv:.42, hurtInv:.92
};
export const UPDATE = {ver:"1.23",label:"release",notes:[
  "이벤트 모드 '고대진화': 원소 보스로 변신해 싸우기(보스 전용 기술·분기)",
  "보스마다 고유 패턴 추가 · 2페이즈에 회전 탄과 낙하 공격",
  "큰 유도탄은 대시로 튕겨내면 보스가 기절",
  "일반 몬스터마다 새 공격 2개 추가",
  "카드는 고른 뒤 아래 선택 버튼으로 확정",
  "튜토리얼: 큰 웅덩이를 흡수해 원소폭발 충전 배우기",
  "버튼 말랑한 느낌 복구 · 화면 정리",
  "세로 로비: 점액 제단이 시작 위치와 겹치지 않게 오른쪽 아래로 이동",
  "로비 시설에 가까이 가면 이름표가 노랗게 강조(큰 이름 중복 표시 제거)",
  "충격파·장막·오라·개화·보스 돌진 전용 효과음(부드러운 소리) · 떠돌이 상인 잠시 숨김",
  "원소 컨셉(불 공격 · 물 제어 · 풀 회복)과 원소 전용 갈래 카드 · 원소 밸런스",
  "치장이 몸과 함께 통통 · 바라보는 쪽으로 · 예전 치장 정리 · 데미지 숫자는 맞은 적 옆",
  "로비 세로 배치·시설 부피 · 타이틀 깜빡임 수정 · 개발자 자동 플레이",
  "점액 분신 → 점액 충격파 · 보스가 화면 밖이면 돌진 후 연속 탄막 · 화면 정보 간소화 · ㅋ 글자 수정",
  "새 버전이 올라오면 자동으로 최신 파일을 불러옴",
  "보스 공격 간격이 난이도별로 달라짐(어려움은 쉬지 않고 연속) · 기술 아이콘 색감 진하게",
  "화면 주사율 자동 인식(90·120·144Hz는 그만큼 출력) · 기술 버튼 그리기 최적화",
  "슬라임 강화 창 대신 강화 카드가 더 자주 · 강화석 하나로 통일",
  "보스가 멀어지면 투사체와 함께 장거리 돌진 · 장판 사이 안전 띠 확대",
  "원소색 기술 아이콘 · 원소색 속박 효과 · 크림색 일시정지 버튼",
  "원소를 고르면 슬라임도 그 원소 모습으로 · 연못 치장 탭 개선",
  "역류 → 튕김탄: 탄이 근처 적에게 튕겨 감 · 대시 효과 위치 조정",
  "원소폭발: 2회 강타로 위력 대폭 상승",
  "첫 판 튜토리얼(전용 연습 몬스터) · 보스 체력바·도망 상자 순간이동 버그 수정",
  "강화 카드: 모든 등급이 같은 카드 풀 · 등급은 수치 · 추천 2장까지",
  "어려움 강화 · 보스 장판 연계 · 원소색 기술 버튼 · 상인 품목당 1회",
  "난이도별 탄막과 원소 승리 도장",
  "원소 결정 · 숨은 상자 · 희귀 웅덩이 · 제단과 정예 토벌",
  "탄환 흡수와 반격 · 원소폭발 변신",
  "보스 처치 후 공격 전환 카드 6종의 진화를 선택해요",
  "픽셀 데이터 무손실 압축 · 중복 파일 정리",
  "원소폭발 지속 피해 · 보스 처치 후 카드 진화 · 필드별 웅덩이",
  "원소별 전투 방식 · 추가 조합 3종 · 보스 2페이즈",
  "공격 전환 카드 6종 · 조합 효과 3종",
  "난이도별 승리 수집품 · 탄막 가독성 개선",
  "보스 탄막과 안전지대 · 원소생물 신규 공격",
  "상자 자동 획득 · 난이도별 정산 배율",
  "원소생물별 새 공격 · 보스 원소색 웅덩이",
  "한글 글꼴 가독성 개선",
  "모바일 화면 방향 자동 맞춤",
  "로비 시설 그림자 수정 · 화면 방향에 관계없이 배치 유지",
  "일반 모드 보스의 공격 직후를 노리세요",
  "대시로 탄을 흡수하고 2.4초 안에 공격하세요",
  "퍼펙트 회피와 카운터 후 다음 한 발 강화",
  "옆걸음 사격은 더 빠르게 · 연속 처치로 대시 대기시간 단축",
  "연못 스킨 3종 추가 · 모든 모드 개방",
  "첫 카드에서 이번 판의 원소를 선택하세요",
  "로비 시설 복원과 필드 식생 추가",
  "원소 전환과 상성 해제 · 원소생물 공격 개선",
  "픽셀 인터페이스 정리 및 로비 화면 채우기",
  "숲속 초원 로비 및 시설 애니메이션 추가",
  "원소생물 습성·원소폭발 개선 및 섬 로비 개편",
  "기존 기술창 복원 및 삼원소 직접 강화 연동",
  "ESC 및 키보드 단축키 입력 충돌 수정",
  "기존 UI·로비·타이틀 복원 및 원소 표시 개선",
  "적 밀도 감소·체력·원소 반응 강화, 황금 점액 비활성화",
  "직접 기술 강화 · 카드 진행도 분리 · 카메라와 자원 흡수 개선",
  "정식 UI 아이콘 및 원소 기술 분기 아이콘 적용",
  "삼원소 원정 전용 리부트 · 독립 저장",
  "다섯 원소 필드와 다섯 보스 · 전용 공격 모션",
  "원소 내성과 원소폭발 리워크 · 원소 부착 표시",
  "원소 성소 로비 및 시설 리워크"
] };
// 치장(모자): only = 장착 가능한 스킨. Unity: CosmeticDef
// mana = 상인 가격(마나석) · only 없으면 모든 스킨. shop:false = 상점에 안 나옴(명예 보상 등)
export const CLEAR_PRIZES=[
 {id:"sproutGem",name:"새싹 보석",diff:"easy",need:3},
 {id:"tideCrown",name:"파도 왕관",diff:"normal",need:3},
 {id:"emberHorns",name:"불꽃 뿔",diff:"hard",need:3},
 {id:"aurora",name:"삼색 별관",need:12}
];
export const STAMPS112=[
 {id:"sunWing",name:"태양 날개",element:"fire"},
 {id:"shellPearl",name:"진주 조개",element:"water"},
 {id:"forestCap",name:"숲의 도토리",element:"grass"},
 {id:"starOrbit",name:"별의 궤도"}
];
export const HATS = {
  ...Object.fromEntries(STAMPS112.map(h=>[h.id,{name:h.name,shop:false,sink:2}])) ,
  ...Object.fromEntries(CLEAR_PRIZES.map(h=>[h.id,{name:h.name,shop:false,sink:2}])) ,
  // (1.13) 예전 치장(밀짚·왕관·티아라·캡·베레·마법사·꽃·해적·리본·바이킹·개구리)은 정리 · 도전과제 치장 + 요리사 모자만
  chef:    { name: "요리사 모자", rar: "legend", shop: false, egg: true },   // (0.903) 전설 · 개발자 이스터에그(상인 창 제목 7번 톡톡) · 털모자는 삭제(가진 세이브는 목록에서 빠짐)
};
// 떠돌이 상인(로비 포장마차): 하루마다 치장 최대 3개 · 마나석 refresh개로 즉시 새로고침. Unity: ShopDef
export const SHOP = { name: "떠돌이 상인", slots: 3, refresh: 5 };
// 마나석(필드 채굴): 돌더미에 1~7개 · 공격으로 한 번 칠 때마다 1개씩 튀어나옴 · 가까이 가면 자동으로 주움. 판이 끝나면 영구 보관
// ===== 필드 파밍(전투·드롭과 별개): 고대 유물 상자 · 점액 식물 — 확률·보상은 여기서만 조정 =====
// 골드 = 젤리(판이 끝날 때 정산) · 기술 강화 재료 = 강화석 · 회복 = 하트 · 임시 버프 = 공격/이동/쿨타임 · 희귀 유물 = 이번 판 내내 유지
export const SITE_ART={
 crystal:["......00......",".....0120.....","....011230....","...01122330...","...01222330...","...01242330...","...01242330...","...02242330...","...02242330...","...03242330...","..0002323000..",".013300003230.","00333033333000"],
 hunt:["..000.........",".0414000000...","..04455555400.","..03055115540.","..03051551540.","..03055115540.","..03055555400.","..030000000...","..030.........","..030.........","..030.........",".00300........","0333330......."],
 altar:[".....0440.....","....041140....",".....0440.....","..00......00..",".012000000210.","03333333333330","00000000000000","..0205555020..","..0305555030..","..0300550030..",".003300003300.","01222222222230","03333333333330","00000000000000"]
};
export const EXPLORE={
 start:3,lock:15,reach:24,spawn:62,cost:1,stones:6,huntStones:5,jelly:20,
 hits:2,hitCd:.14,crystalStones:2,rarity:"legend",poolGain:3,poolReach:14,
 colors:{fire:"red",water:"blue",grass:"yellow"},
 layout:[["crystal",0,87],["cache",.46,128],["pool",1.57,116],["altar",3.14,100],["hunt",4.71,110]]
};
export const FORAGE = {
  buffs: {                                                   // 임시 버프 종류(값 = 등급 배수 1일 때)
    atk:   { name: "공격력 강화",  desc: "공격력", v: 0.2,  col: 3 },
    spd:   { name: "이동 속도 강화",  desc: "이동 속도", v: 0.15, col: 5 },
    haste: { name: "쿨타임 가속",    desc: "쿨타임 회복", v: 0.2,  col: 7 },
  },
  relics: [                                                  // 희귀 유물(판 동안 · 같은 유물은 한 번만)
    { id: "core",   name: "고대 점액 핵", desc: "공격력 +12%",      fx: { atk: 0.12 } },
    { id: "feather", name: "바람 깃털",   desc: "이동 속도 +10%",   fx: { spd: 0.1 } },
    { id: "sand",   name: "시간의 모래",  desc: "쿨타임 회복 +12%", fx: { haste: 0.12 } },
    { id: "grail",  name: "생명의 성배",  desc: "최대 하트 +1",     fx: { maxHp: 1 } },
    { id: "lode",   name: "자석 돌",      desc: "끌어오는 범위 +40%", fx: { magnet: 0.4 } },
  ],
  chest: {
    cell: 26, chance: 0.12, minDist: 140, keepDist: 1500, reach: 18,   // 구역(칸 수)마다 확률 · 시작점 근처엔 없음
    rarity: { common: 70, rare: 24, legend: 6 },
    openTime: { common: 1.2, rare: 1.6, legend: 2.0 },       // 꾹 누르고 있어야 하는 시간(초)
    rewards: {                                               // 보상 종류 가중치(합 = 아무 수)
      common: { jelly: 34, stones: 30, heal: 18, buff: 16, relic: 2 },
      rare:   { jelly: 26, stones: 28, heal: 14, buff: 24, relic: 8 },
      legend: { jelly: 18, stones: 20, heal: 10, buff: 27, relic: 25 },
    },
    jelly: { common: [5, 8], rare: [10, 16], legend: [20, 30] },
    stones: { common: [2, 3], rare: [4, 6], legend: [7, 10] },
    heal: { common: 1, rare: 2, legend: 3 },
    buffTime: { common: 20, rare: 30, legend: 45 }, buffMul: { common: 1, rare: 1.25, legend: 1.5 },
  },
  plants: {
    max: 12, every: 7, reach: 10, ring: [90, 260], keepDist: 1100, rareChance: 0,   /* (1.13) 왕관 달린 희귀 식물 없음 */ rareMul: 2,   // 동시 최대 · 새 식물 간격 · 화면 밖 고리에 생성
    kinds: {   // w = 생성 가중치 · regrow = 채집 뒤 같은 자리 재생성(초)
      mushroom: { name: "푸른 버섯", res: "마나 포자", w: 34, regrow: 45, give: { stones: 1 },     col: [5, 4, 12] },
      flower:   { name: "붉은 꽃",   res: "생명 정수", w: 24, regrow: 60, give: { heal: 1 },       col: [3, 2, 12] },
      vine:     { name: "보라색 덩굴", res: "변이 씨앗", w: 18, regrow: 70, give: { buff: 12 },   col: [11, 15, 12] },
      fruit:    { name: "황금 열매", res: "응축 젤리", w: 24, regrow: 50, give: { jelly: 2 },      col: [7, 12, 9] },
    },
  },
};

export const TRAIL = { land: { r: 26, dmg: 5, kb: 1 }, vac: { r: 3, cd: 0.2 } };   // (0.9) 점액 나무: 말랑 착지(반경·피해) · 웅덩이 진공(흡수 범위 배수·쿨타임 감소)
export const MANA = { cell: 15, chance: 0.22, min: 1, max: 7, r: 9, hitCd: 0.14, pick: 18, unlocks: [
  { id: "pick2",  name: "광부의 곡괭이", desc: "돌더미를 칠 때 마나석 2개씩 튀어나옴", cost: 30 },
  { id: "magnet", name: "마나 자석",     desc: "마나석을 더 멀리서 끌어와 주움",       cost: 45 },
  { id: "slam",   name: "새 기술: 내려찍기", desc: "도약해 땅을 내려찍는 기술 · 출발 준비에서 시작 기술로 고를 수 있음", cost: 40, skill: "slam" },
] };
export const SLIME_BASE = BG_PALETTE.length;                          // 슬라임 팔레트 시작 인덱스
Object.values(SKINS).forEach((K, i) => { const b = SLIME_BASE + i * 3; K.idx = [b, b + 1, b + 2]; K.map = { 8: b, 9: b + 1, 10: b + 2 }; });
// (0.915) 밝은 맵 색(CFG.brightMap): 기존 번호가 밀리지 않게 팔레트 맨 뒤에 추가 · 이름 → 번호 = BRIGHT
const BRIGHT_COLS = {
  sand: "#fbeec2", sandS: "#efd997", grass: "#b2e687", grassS: "#7fc95c", grassE: "#98d86f",
  leaf: "#d6f2b4", leafS: "#b6df8e", mint: "#98e2c2", mintS: "#5fc2a0", mintE: "#7bd2b0",
  lilac: "#eadffb", lilacS: "#d2c0f0", aqua: "#a5e6ea", aquaS: "#68c2d0", aquaE: "#86d4dd",
  sky: "#d3eafd", skyS: "#b0d2f3", acid: "#e6f7a0", acidS: "#b4d95c", acidE: "#cbe87c",
  tree: "#57b548", treeD: "#3f9a5a",
};
const BRIGHT_AT = BG_PALETTE.length + Object.keys(SKINS).length * 3;
export const BRIGHT = Object.fromEntries(Object.keys(BRIGHT_COLS).map((k, i) => [k, BRIGHT_AT + i]));
export const PALETTE = [...BG_PALETTE, ...Object.values(SKINS).flatMap(K => K.cols), ...Object.values(BRIGHT_COLS)];
// 로비 숲·나무·공격 범위 색 = 고정 팔레트 번호만 사용(픽셀 원칙: 팔레트 밖 색 금지 · 디더/외톨이 점 없음)
export const FOREST = {
  depth: [   // 깊이별 수관 [외곽선, 몸통, 그늘, 빛, 반짝] — 방에서 멀수록 어둡게(연두 → 초록 그림자, 보라 그림자 없음)
    [25, 22, 23, 21, 8],
    [25, 23, 24, 22, 21],
    [25, 24, 25, 23, 22],
    [25, 25, 25, 24, 23],
  ],
  floor: 25, grassShade: 23, grassTuft: 22, edgeShade: 23, lobbyGrass: 40, lobbyGrassLight: 41,   // (0.71) 로비 잔디 = 부드러운 연두
  field: { grass: 19, dark: 20, edge: 36, sandShade: 35 },   // 판 필드 풀(로비보다 진한 초록) · 테두리·그림자 = 같은 색의 어두운 단계
  shadow: { pond: 33, gate: 32, hall: 27, altar: 23, cart: 30, tree: 23 },   // 오브젝트 바닥 그림자 = 테마 색에 맞춘 짙은 색
  // 단독 나무(레퍼런스: 잎 뭉치 수십 개 · 아래는 초록 그늘 · 왼쪽 위 빛) [외곽선, 속 그늘, 그늘, 몸통, 빛, 반짝] / 줄기 [외곽선, 어둠, 몸통, 빛]
  trees: {
    green:  { crown: [25, 24, 23, 22, 21, 8], bark: [30, 30, 29, 28] },
    teal:   { crown: [25, 24, 10, 22, 16, 21], bark: [30, 30, 29, 28] },
    autumn: { crown: [1, 2, 3, 7, 12, 12], bark: [30, 30, 29, 28] },
  },
};
// (0.915) 로비 숲도 밝게: 멀어져도 짙은 초록(24·25)으로 가라앉지 않음
if (CFG.brightMap) Object.assign(FOREST, { depth: [[23, 22, BRIGHT.tree, 21, 8], [23, 22, BRIGHT.tree, 21, 21], [BRIGHT.treeD, BRIGHT.tree, 23, 22, 21], [BRIGHT.treeD, BRIGHT.tree, 23, 22, 22]], floor: 23, edgeShade: 22 });
// (0.8) 판 안 갈림길: 보스를 잡은 뒤(마지막 단계 제외) 셋 중 하나를 고름 · 저주 점수 1점마다 보상 +5%(상점 할인·정예 젤리·수상한 웅덩이 좋은 일 확률) · CFG.fork = false면 끔(롤백)
// (0.9) 모드: CFG.modes=false → 일반만. need = 해금 조건(누적 클리어·판 수). Unity: ModeDef
export const MODES = {
  normal:  { name: "일반 모드", desc: "보스 3종" },
  rush:    { name: "보스 러시", desc: "보스 3종 연속 · 가장 빠른 기록", dur: 12, heal: 3, stones: 23, bossStones: 8, fork: false },
  endless: { name: "무한", desc: "3단계 뒤에도 계속 · 바퀴마다 강해짐", loopTo: 0, hpMul: 0.5, bossHpMul: 0.5, hitAdd: 1, heal: 2 },
  daily:   { name: "오늘의 도전", desc: "날짜마다 같은 판 · 첫 판만 기록" },
  boss:    { name: "고대진화", desc: "이벤트 · 내가 보스!", event: true },   // (1.22) 이벤트: 원소 보스가 되어 플레이(규칙은 일반 모드 · 기록·명예는 따로)
};
export const FORK = {
  curseStep: 0.05,
  shop: { name: "점액 상인", desc: "강화석으로 회복·전설 카드·웅덩이를 삼", items: [
    { id: "heal", name: "하트 2 회복", cost: 6 },
    { id: "legend", name: "전설 카드 1장", cost: 14 },
    { id: "goo", name: "모든 색 웅덩이 +5", cost: 5 },
  ] },
  event: { name: "수상한 웅덩이", desc: "무엇이 나올지 몰라요(좋은 일 70%)", good: 0.7, goodMax: 0.9, outcomes: {
    good: [{ id: "full", text: "하트를 모두 회복했어요" }, { id: "stones", text: "강화석 12개를 주웠어요", n: 12 }, { id: "goo", text: "모든 색 웅덩이가 가득 찼어요", n: 10 }, { id: "card", text: "공짜 강화 카드!" }],
    bad: [{ id: "hurt", text: "앗, 따가워! 하트 1 잃음" }, { id: "lose", text: "강화석 절반을 흘렸어요" }],
  } },
  elite: { name: "강적 사냥", desc: "다음 단계 시작에 정예 3마리 · 모두 잡으면 전설 카드 + 젤리", n: 3, jelly: 30 },
};
// (0.7) 시작 슬라임: 판마다 규칙이 다름(로비 '슬라임 부화장'에서 고름) · unlock = 끝낸 판 수 · CFG.species = false면 모두 기본 규칙(롤백)
export const SPECIES = {
  base:    { name: "말랑 슬라임", desc: "기본 규칙", unlock: 0, egg: [6, 10] },
  swamp:   { name: "늪 슬라임", desc: "웅덩이 흡수 2배 · 하트 절반", unlock: 1, goo: 2, hearts: 0.5, egg: [5, 33] },
  twin:    { name: "쌍둥이 슬라임", desc: "분열 기술을 하나 더 들고 시작 · 분열체가 더 오래 버팀", unlock: 2, extra: "split", miniDur: 1.5, miniHp: 2, egg: [13, 15] },
  thorn:   { name: "가시 슬라임", desc: "모든 피해 +20% · 하트 -1", unlock: 4, atk: 0.2, heartsAdd: -1, egg: [3, 2] },   // (0.914) 새 시작 슬라임(판 4번째부터)
  glutton: { name: "먹보 슬라임", desc: "포식을 하나 더 들고 시작 · 하트 -2 · 포식 외 기술 피해 -30%", unlock: 3, extra: "devour", heartsAdd: -2, otherDmg: -0.3, egg: [7, 18] },
};
// (0.6) 필드 바이옴: 단계마다 바닥·장애물이 다름(적 구성은 STAGES.table) · 색 = 팔레트 번호 · 장애물 = 격자 칸마다 확률로 1개(결정적 해시 → 화면·충돌 일치)
export const BIOMES = {
  meadow: { floor: 38, floorShade: 39, speck: 12, patch: 19, patchDark: 20, patchEdge: 36, flowers: true },
  forest: { floor: 24, floorShade: 25, speck: 23, patch: 10, patchDark: 33, patchEdge: 33, obst: { kind: "stump", cell: 44, chance: 0.16, r: 7, safe: 40 } },
  swamp:  { floor: 15, floorShade: 34, speck: 14, patch: 33, patchDark: 1, patchEdge: 34, obst: { kind: "rock", cell: 40, chance: 0.2, r: 6, safe: 40 } },
  cave:   { floor: 34, floorShade: 1, speck: 57, patch: 33, patchDark: 25, patchEdge: 58, obst: { kind: "crystal", cell: 40, chance: 0.2, r: 6, safe: 40 } },   // (0.91) 5단계 산성 동굴 전용: 어두운 보라 바닥 · 산성 웅덩이 무늬 · 청록 결정
};
// (0.915) 밝은 파스텔 바닥: 들판·언덕 = 크림 모래+연두 · 숲 = 연잎색+민트 · 늪 = 라일락+물빛 · 동굴 = 하늘색+레몬라임. false면 위의 옛 색(롤백)
if (CFG.brightMap) for (const [k, [floor, floorShade, speck, patch, patchDark, patchEdge]] of Object.entries({
  meadow: ["sand", "sandS", 12, "grass", "grassS", "grassE"], forest: ["leaf", "leafS", 12, "mint", "mintS", "mintE"],
  swamp: ["lilac", "lilacS", 12, "aqua", "aquaS", "aquaE"], cave: ["sky", "skyS", 12, "acid", "acidS", "acidE"],
})) Object.assign(BIOMES[k], { floor: BRIGHT[floor], floorShade: BRIGHT[floorShade], speck, patch: BRIGHT[patch], patchDark: BRIGHT[patchDark], patchEdge: BRIGHT[patchEdge] });
// (0.915) 보스 그림 색 바꾸기(CFG.bossTint): map = 원래 색 → 새 색(테두리 #3b2d4f·안쪽 어두운 선 #4c3f74를 보스 몸 색의 짙은 단계로)
// area = 그림 id별 [x0, y0, x1, y1, 색 바꿈] — 같은 색이라도 부위(왕관·자루)마다 다르게. atlas.js가 구울 때 적용
const GOLD = { "#d6b773": "#ffd84a", "#a2683a": "#f09a2a", "#7a64a8": "#f09a2a" }, SACK = { "#d6b773": "#ffb765", "#e0a463": "#ffb765", "#a2683a": "#d9782e" };
export const BOSS_TINT = {
  pBossBug: { map: { "#3b2d4f": "#8a1440", "#4c3f74": "#a01c4c", "#6e1f45": "#a01c4c", "#b02f6e": "#d42e66", "#d6b773": "#ffd84a", "#a2683a": "#f09a2a" } },
  pBossThief: { map: { "#3b2d4f": "#43239c", "#4c3f74": "#6a3fd6", "#7a64a8": "#9b70ff", "#c2a8e0": "#dccbff", "#d6b773": "#dccbff", "#a2683a": "#f09a2a", "#e0a463": "#ffb765" },
    area: { pBossThief0: [[0, 10, 13, 22, SACK], [11, 0, 25, 8, GOLD]], pBossThief1: [[0, 10, 12, 22, SACK], [11, 0, 25, 8, GOLD]], pBossThiefT: [[0, 13, 13, 27, SACK]] } },
  pBoss1: { map: { "#3b2d4f": "#14683f", "#4c3f74": "#1c7f50", "#126a6a": "#1f8f62", "#6e1f45": "#8f4f1c" } },
  pBoss2: { map: { "#3b2d4f": "#0b5c74", "#4c3f74": "#14748c", "#126a6a": "#168a98", "#1aa898": "#2cc4b8", "#4a8f40": "#5fc46a" } },
  pBoss3: { map: { "#3b2d4f": "#3f7a1c", "#4c3f74": "#4f9026", "#126a6a": "#3f7a1c", "#4a8f40": "#5aa64a" } },
};
// (0.92) 로비 스폰 발판을 워프 게이트와 같은 색으로(CFG.spawnTint): edge = 바깥 1px 테두리 · oval = [중심 x, y, 반지름 x, y, 색 바꿈] 안쪽 문양(푸른 빛 웅덩이)
export const SPAWN_TINT = { edge: "#1b1f54",
  map: { "#554479": "#3a2f66", "#6d5c95": "#513f72", "#7c66a3": "#63508f", "#7d76ab": "#725ea5", "#947eb9": "#8068ae", "#a288c4": "#9478bd", "#ad93cd": "#a07fca", "#b49bd6": "#a78acd", "#b79bd5": "#a78acd", "#bba1d8": "#b69bcf", "#c5abdf": "#c7b2e3", "#cfb8e4": "#dccbf2", "#7dd7ec": "#67d6f0", "#83b2e0": "#368ee6", "#939edc": "#356ada" },
  oval: [45, 26, 24.5, 13.6, { "#554479": "#2f327e", "#6d5c95": "#2f327e", "#7c66a3": "#3654c0", "#7d76ab": "#3654c0", "#947eb9": "#3654c0", "#a288c4": "#3654c0", "#ad93cd": "#3654c0", "#b49bd6": "#356ada", "#b79bd5": "#356ada", "#bba1d8": "#356ada", "#c5abdf": "#356ada", "#cfb8e4": "#4bbadc" }] };
// (0.92) 보스가 부른 정예(보라) 몸 색: 왕관 대신 색으로 구분 · PNG 적의 빨간 계열 → 보라
export const WILD_TINT = { "#ff4d7d": "#9a6ff0", "#b02f6e": "#6a3fd6", "#6e1f45": "#43239c" };
// 장애물 그림(바닥 청크에 구움): 문자 → 팔레트 번호 · 1px 외곽선 · 광원 왼쪽 위 · 앵커 = 하단 중앙
export const OBST_ART = {
  crystal: { pal: { o: 1, d: 58, l: 57, t: 12, T: 6 }, rows: ["....oo......", "...oTlo..o..", "...oTlo.oTo.", "..oTlldoTlo.", "..oTlldoTldo", ".ooTlddoTldo", "oTlooddoldoo", "oTlldooddo..", ".ooooooooo.."] },   // (0.91) 산성 동굴 결정(청록 · 왼쪽 위 빛)
  stump: { pal: { o: 30, d: 29, l: 28, t: 7, T: 35 }, rows: [
    "...oooooooo...",
    "..otttttttto..",
    ".otTTTTTTTTto.",
    ".otTttttttTto.",
    ".otTTTTTTTTto.",
    "..otttttttto..",
    ".oolddddddddo.",
    ".olldddddddoo.",
    ".olldddddddddo",
    "oollddddddddo.",
    "oolldddoodddoo",
    ".oo..oo..oo...",
  ] },
  rock: { pal: { o: 34, l: 13, s: 14, f: 15 }, rows: [
    "...oooooo...",
    "..olllsssoo.",
    ".ollssssssfo",
    ".olsssssssfo",
    "olssssssssfo",
    "osssssssssfo",
    "osssssssffoo",
    ".offffffffo.",
    "..oooooooo..",
  ] },
};
export const DANGER = { fill: 3, edge: 3, hot: 12, dark: 2 };   // 붉은 공격 범위(바닥 예고)
// (0.7) 로비 리워크(CFG.lobbyV = 2): 넓은 방 · 가운데 돌 광장에서 시설마다 돌길 · 슬라임 부화장 · 이름표(tag = 이름표 높이, 발밑 기준 위로)
export const LOBBY_V2 = {
  v: 2, w: 336, h: 232, spawn: { x: 168, y: 140 }, plaza: { x: 168, y: 140, rx: 34, ry: 22 },
  objs: [
    { id: "gate", name: "워프 게이트", x: 168, y: 56, box: [-30, -14, 30, 4], reach: 34, tag: 66 },
    { id: "hall", name: "명예의 전당", x: 278, y: 74, box: [-16, -8, 16, 3], reach: 28, tag: 50 },
    { id: "altar", name: "점액 제단", x: 290, y: 146, box: [-12, -8, 12, 4], reach: 28, tag: 40 },
    { id: "cart", name: "떠돌이 상인", x: 266, y: 214, box: [-24, -7, 20, 4], reach: 30, tag: 46 },
    { id: "pond", name: "슬라임 연못", x: 62, y: 94, box: [-26, -7, 26, 6], reach: 34, tag: 22 },
    { id: "hatch", name: "슬라임 부화장", x: 66, y: 186, box: [-18, -8, 18, 4], reach: 30, tag: 30 },
  ],
  deco: [{ id: "tree", v: "autumn", x: 24, y: 36, box: [-5, -4, 5, 2] }, { id: "tree", v: "green", x: 104, y: 40, box: [-5, -4, 5, 2] }, { id: "tree", v: "teal", x: 322, y: 196, box: [-5, -4, 5, 2] }],
  port: { v: 2, w: 208, h: 304, spawn: { x: 104, y: 176 }, plaza: { x: 104, y: 176, rx: 30, ry: 20 },
    objs: [
      { id: "gate", name: "워프 게이트", x: 104, y: 58, box: [-30, -14, 30, 4], reach: 34, tag: 66 },
      { id: "hall", name: "명예의 전당", x: 172, y: 112, box: [-16, -8, 16, 3], reach: 28, tag: 50 },
      { id: "altar", name: "점액 제단", x: 162, y: 182, box: [-12, -8, 12, 4], reach: 28, tag: 40 },
      { id: "pond", name: "슬라임 연못", x: 46, y: 128, box: [-26, -7, 26, 6], reach: 34, tag: 22 },
      { id: "hatch", name: "슬라임 부화장", x: 42, y: 268, box: [-18, -8, 18, 4], reach: 30, tag: 30 },
      { id: "cart", name: "떠돌이 상인", x: 104, y: 288, box: [-24, -7, 20, 4], reach: 30, tag: 46 },
    ],
    deco: [{ id: "tree", v: "autumn", x: 20, y: 34, box: [-5, -4, 5, 2] }] },   // 세로: 아래 나무는 부화장을 가려 뺌
};
// (0.9) 로비 시설 PNG: 그림 크기에 맞춰 충돌 상자(아래쪽 띠)·이름표 높이 다시 계산. CFG.pngLobby=false → 위 값 그대로(롤백)
if (CFG.pngLobby) for (const L of [LOBBY_V2, LOBBY_V2.port]) for (const o of L.objs) { const M = PNG_LOBBY[o.id]; if (!M) continue; const hw = Math.round(M.w * 0.42); o.box = [-hw, -Math.round(M.h * 0.22), hw, 4]; o.tag = M.h - 2; }
if (CFG.pngLobby) LOBBY_V2.objs[0].y = 66;   // 가로: 게이트 그림이 커져 이름표가 화면 위로 잘리던 것 → 조금 아래로
// 로비(0.6까지, CFG.lobbyV = 1): 무한 확장 없는 작은 네모 숲 공간(도트). 오브젝트는 E키(모바일 버튼)로 상호작용
export const LOBBY = {
  w: 256, h: 192, spawn: { x: 128, y: 112 },
  objs: [
    // (1.13) 전당·제단·연못 충돌 상자를 그림 바닥 깊이만큼 뒤로 늘림(뒤편으로 파고들어 종이처럼 보이던 것)
    { id: "gate", name: "워프 게이트", x: 128, y: 52, box: [-30, -14, 30, 4], reach: 34 },
    { id: "hall", name: "명예의 전당", x: 208, y: 64, box: [-21, -22, 21, 3], reach: 28 },      // 게이트 기준 오른쪽 위
    { id: "altar", name: "점액 제단", x: 208, y: 114, box: [-18, -20, 18, 4], reach: 28 },     // 전당 아래
    { id: "pond", name: "슬라임 연못", x: 50, y: 92, box: [-28, -26, 28, 6], reach: 34 },       // 왼쪽 중상단
    { id: "cart", name: "떠돌이 상인", x: 214, y: 178, box: [-24, -7, 20, 4], reach: 30 },     // 점액 제단에서 조금 떨어진 아래(나무 포장마차, 움직이지 않음)
  ],
  deco: [{ id: "tree", v: "autumn", x: 26, y: 40, box: [-5, -4, 5, 2] }, { id: "tree", v: "green", x: 30, y: 168, box: [-5, -4, 5, 2] }],   // 장식 나무(상호작용 없음, 충돌만)
  // 세로 화면(폰 세로): 좁고 긴 방
  port: { w: 176, h: 248, spawn: { x: 88, y: 150 },
    objs: [
      { id: "gate", name: "워프 게이트", x: 88, y: 56, box: [-30, -14, 30, 4], reach: 34 },
      { id: "hall", name: "명예의 전당", x: 146, y: 102, box: [-21, -22, 21, 3], reach: 28 },
      { id: "altar", name: "점액 제단", x: 146, y: 150, box: [-18, -20, 18, 4], reach: 28 },
      { id: "pond", name: "슬라임 연못", x: 40, y: 126, box: [-28, -26, 28, 6], reach: 34 },
      { id: "cart", name: "떠돌이 상인", x: 136, y: 220, box: [-24, -7, 20, 4], reach: 30 },
    ],
    deco: [{ id: "tree", v: "autumn", x: 22, y: 40, box: [-5, -4, 5, 2] }, { id: "tree", v: "green", x: 28, y: 222, box: [-5, -4, 5, 2] }] },
};

// ── 판 밖 성장 ── 판이 끝나면 젤리(재화) 정산 → 점액 제단에서 영구 강화·기술 해금. 도전 과제는 기술·스킨·젤리 보상.
// 조건(test): run = 이번 판 결과, total = 누적. { k: 키, gte: 이상 } / { k, eq }. Unity: MetaDef + SaveData
export const META = {
  name: "젤리",
  earn: { kill: 0.12, boss: 20, clear: 60, absorbed: 0.4, minute: 1, elite: 0.24, fleeMul: 1 },   // 도망가도 전리품은 모두 정산(진행도만 잃음) · 50% · 분당 3→1, 줄인 만큼 보스 15→20 · 정예/정예 처치 = 일반의 약 3배(0.12+0.24)
  diffMul: { easy: 1, normal: 1.5, hard: 2 },
  startSkills: ["dash"],
  // 기술 해금: 단계 보스를 처음 잡으면 그 단계의 unlock 기술이 영구 해금(STAGES[].unlock). 그 판에서도 바로 사용 가능
  // 점액 나무: 영구 강화 = 노드(id·가지 br·부모 parent(배열 = 그중 하나만 있어도 열림)·단계별 비용 cost·효과 mod·배타 그룹 ex·끝 노드 cap)
  // 기존 10종은 id 그대로(저장 호환) · ex가 같은 노드는 둘 중 하나만(이미 둘 다 산 옛 저장은 그대로 유지)
  // 저주(하데스 '열기' 방식): 판 시작 전 점액 제단에서만 켜고 끔 · lv 단계별 fx·pt(점수) · 점수 1당 판 끝 젤리 +10% · 모두 끄면 기존과 같음
  curses: [
    { id: "tough",  name: "단단한 적",   lv: [{ d: "적 체력 +20%", fx: { enHp: 0.2 }, pt: 1 }, { d: "적 체력 +40%", fx: { enHp: 0.4 }, pt: 2 }, { d: "적 체력 +60%", fx: { enHp: 0.6 }, pt: 3 }] },
    { id: "frail",  name: "연약한 몸",   lv: [{ d: "최대 하트 -1", fx: { hearts: 1 }, pt: 1 }, { d: "최대 하트 -2", fx: { hearts: 2 }, pt: 2 }] },
    { id: "swarm",  name: "끝없는 무리", lv: [{ d: "적이 20% 더 자주 나옴", fx: { spawn: 0.2 }, pt: 1 }, { d: "적이 40% 더 자주 나옴", fx: { spawn: 0.4 }, pt: 2 }, { d: "적이 60% 더 자주 나옴", fx: { spawn: 0.6 }, pt: 3 }] },
    { id: "king",   name: "성난 왕",     lv: [{ d: "보스 체력 +30% · 이동 +20%", fx: { bossHp: 0.3, bossSpd: 0.2 }, pt: 2 }] },
    { id: "dry",    name: "마른 웅덩이", lv: [{ d: "웅덩이 지속 -30%", fx: { pool: 0.3 }, pt: 1 }, { d: "웅덩이 지속 -60%", fx: { pool: 0.6 }, pt: 2 }] },
    { id: "greed",  name: "탐욕의 값",   lv: [{ d: "강화 카드에 필요한 강화석 +30%", fx: { cardCost: 0.3 }, pt: 2 }] },
    { id: "boom",   name: "터지는 사체", lv: [{ d: "적이 쓰러진 자리에 작은 폭발(예고 후)", fx: { boom: 1 }, pt: 2 }] },
  ],
  curseJelly: 0.1,                                                     // 점수 1당 젤리 +10%
  curseRewards: [{ pt: 5, mana: 30 }, { pt: 10, mana: 60 }, { pt: 15, skin: "cursed" }],   // 처음으로 그 점수 이상 클리어 = 1회 보상
  curseBoom: { r: 11, tele: 0.7, life: 0.25 },                         // 터지는 사체: 예고 반경·시간
  tree: { branches: [{ id: "atk", name: "공격", col: 3 }, { id: "surv", name: "생존", col: 9 }, { id: "farm", name: "채집", col: 5 }], reset: 20 },
  perks: [
    { id: "atk",      br: "atk",  parent: null,                  ico: "icoAtk",  name: "단단한 점액",   desc: "공격력 +6%",                         cost: [50, 110, 200, 320, 480], mod: { atk: 0.06 } },
    { id: "boss",     br: "atk",  parent: "atk",                 ico: "icoAtk",  name: "왕 사냥꾼",     desc: "보스에게 주는 피해 +10%",            cost: [70, 160, 300],           mod: { boss: 0.1 } },
    { id: "dash2",    br: "atk",  parent: "boss", ex: "dashF",   ico: "icoDash", name: "미끄러운 발",   desc: "돌진 2회 충전(연속 돌진)",           cost: [200],                    mod: { dash: 1 } },
    { id: "dashLong", br: "atk",  parent: "boss", ex: "dashF",   ico: "icoDash", name: "공명 강화",     desc: "공격력 +12%", cost: [200],                    mod: { atk: 0.12 } },   // (0.9) 긴 돌진(거리 +50%) → 리워크(id 유지 = 세이브 호환)
    { id: "chainUp",  br: "atk",  parent: ["dash2", "dashLong"], ico: "icoSpd",  name: "원소 증폭",     desc: "공격력 +8%",     cost: [150, 300],               mod: { atk: 0.08 } },
    { id: "dashPool", br: "atk",  parent: "chainUp", cap: true,  ico: "icoTrail", name: "웅덩이 진공",   desc: "돌진 중 웅덩이 흡수 범위 3배 · 흡수할 때마다 돌진 쿨타임 -0.2초", cost: [600], mod: { dashPool: 1 } },   // (0.9) 점액 발자국 → 리워크(웅덩이 색 시스템과 연결)
    { id: "hp",       br: "surv", parent: null,                  ico: "heart",   name: "말랑 체력",     desc: "최대 하트 +1",                       cost: [60, 150, 320],           mod: { hp: 1 } },
    { id: "inv",      br: "surv", parent: "hp",                  ico: "heart",   name: "질긴 막",       desc: "맞은 뒤 무적 시간 +20%",             cost: [120, 260],               mod: { inv: 0.2 } },
    { id: "heartFind",br: "surv", parent: "inv", ex: "lifeF",    ico: "heart",   name: "하트 냄새",     desc: "필드 하트 발견 +40%",                cost: [100, 220],               mod: { heartFind: 0.4 } },
    { id: "tmpLong",  br: "surv", parent: "inv", ex: "lifeF",    ico: "heartT",  name: "금빛 막",       desc: "임시 하트 지속 +5초",                cost: [100, 220],               mod: { tmpLong: 5 } },
    { id: "revive",   br: "surv", parent: ["heartFind", "tmpLong"], cap: true, ico: "slime", name: "다시 말랑", desc: "하트가 0이 되면 한 번 하트 절반으로 부활", cost: [450],          mod: { revive: 1 } },
    { id: "stone",    br: "farm", parent: null,                  ico: "stone",   name: "강화석 주머니", desc: "시작 강화석 +5",                     cost: [30, 70, 120, 190],       mod: { stones: 5 } },
    { id: "jelly",    br: "farm", parent: "stone",               ico: "slime",   name: "젤리 저금통",   desc: "판을 마칠 때 받는 젤리 10% 더 받기", cost: [100, 220, 400],          mod: { jelly: 0.1 } },
    { id: "magnet",   br: "farm", parent: "jelly", ex: "farmF",  ico: "stone",   name: "끈끈한 혀",     desc: "강화석·웅덩이 끌어오는 범위 +15%",   cost: [40, 90, 170],            mod: { magnet: 0.15 } },
    { id: "luck",     br: "farm", parent: "jelly", ex: "farmF",  ico: "icoCd",   name: "반짝 행운",     desc: "희귀·영웅 카드 확률 +15%",           cost: [80, 180, 340],           mod: { luck: 0.15 } },
    { id: "goo",      br: "farm", parent: ["magnet", "luck"],    ico: "drop@blue", name: "흡수 체질",   desc: "웅덩이 충전량 +20%",                 cost: [60, 140, 260],           mod: { goo: 0.2 } },
    { id: "magnetX",  br: "farm", parent: "goo", cap: true,      ico: "mana",    name: "거대한 혀",     desc: "끌어오는 범위 2배 + 마나석을 멀리서 끌어옴", cost: [500],                  mod: { magnetX: 1 } },
  ],
  achievements: [
    { id: "first",     name: "첫 걸음",       desc: "판 하나 끝내기",                 test: { total: { k: "runs", gte: 1 } },       reward: { jelly: 20 } },
    { id: "boss1",     name: "원소 탐험가",  desc: "보스 3마리 처치",          test: { run: { k: "bossKills", gte: 3 } },   reward: { jelly: 40 } },
    { id: "boss2",     name: "원소 개척자",   desc: "보스 4마리 처치",           test: { run: { k: "bossKills", gte: 4 } },   reward: { jelly: 60 } },
    { id: "clear",     name: "삼원소의 달인",   desc: "5개 필드 돌파",          test: { run: { k: "clear", eq: true } },     reward: { skin: "mint", jelly: 100 } },
    { id: "absorb100", name: "웅덩이 미식가", desc: "웅덩이 누적 100개 흡수",          test: { total: { k: "absorbed", gte: 100 } }, reward: { jelly: 50 } },
    { id: "kill300",   name: "대청소",        desc: "한 판에 300마리 처치",            test: { run: { k: "kills", gte: 300 } },     reward: { skin: "sun" } },
    { id: "chain8",    name: "원소 정복",        desc: "5개 필드 돌파",                   test: { run: { k: "bossKills", gte: 5 } },    reward: { skin: "lilac" } },
    { id: "combo100",  name: "멈추지 않는 손", desc: "콤보 100 달성",                 test: { run: { k: "maxCombo", gte: 100 } },  reward: { jelly: 50 } },
    { id: "hard1",     name: "단단한 각오",   desc: "어려움에서 보스 3마리 처치",       test: { run: { k: "hardBoss", gte: 3 } },    reward: { jelly: 60 } },
  ],
  lockedSkins: ["sun", "lilac", "mint", "hero", "peach", "night", "lemon", "cursed"],    // 과제·명예 보상 스킨 + 마나석 스킨(SKINS[].mana) · 나머지는 처음부터
  // 명예의 전당: 난이도별 첫 클리어 트로피(슬라임 색) → 보상. col = 트로피 [빛, 몸통] 팔레트 번호
  honors: [
    { id: "hero",       name: "용사",   diff: "hard",   desc: "어려움 난이도 첫 클리어", reward: "용사 슬라임 스킨(슬라임 연못)", col: [6, 4] },
    { id: "knight",     name: "기사",   diff: "normal", desc: "보통 난이도 첫 클리어",   reward: "영구 패시브: 원소 피해 +10%", col: [13, 14] },
    { id: "adventurer", name: "모험가", diff: "easy",   desc: "쉬움 난이도 첫 클리어",   reward: "트로피(명예의 전당)", col: [12, 7] },
  ],
};

// 웨이브 단계: dur초마다 적 구성이 바뀌고 끝에 보스. 마지막 보스 처치 = 클리어. table: 가중치 w, from = 단계 안에서 등장 시작(초), pack = 대열
// Unity: StageDef(ScriptableObject) 배열
// unlock = 이 단계 보스를 처음 잡으면 영구 해금되는 기술(보스 1 = 기술 1). 초반은 짧게 → 새 기술이 빨리 열림
export const STAGES = [
  { name: "말랑 들판", dur: 75, boss: "bossBug", clearHeal: 2, unlock: "shot", spawnMul: 1.15, capMul: 0.85, softContact: true, maxAtk: 3,   // 동시 공격 3마리(초보 사망 대부분 = 벌레 여러 마리 동시 돌진)   // 첫 단계: 적이 천천히·적게 · 몸통 접촉은 밀치기만(예고된 공격만 아픔 → 예고 읽는 법을 배움)
    table: [{ kind: "bug", w: 10 }, { kind: "frog", from: 15, w: 2.2 }, { kind: "thief", from: 35, w: 1.4 }] },
  { name: "웅덩이 언덕", dur: 90, boss: "bossThief", clearHeal: 2, unlock: "devour", spawnMul: 1.0, capMul: 1.0,
    table: [{ kind: "bug", w: 10 }, { kind: "frog", w: 2 }, { kind: "thief", w: 1.8 }, { kind: "shroom", from: 15, w: 1.6 }, { kind: "spitter", from: 40, w: 1.4 }] },
  { name: "끈적 숲", biome: "forest", dur: 110, boss: "boss1", clearHeal: 1, unlock: "glob", spawnMul: 0.75, capMul: 1.1, heartMul: 0.2, maxAtk: 6,   // 후반: 하트 드랍·맵 하트 줄임(처치가 많아 회복이 피해를 압도하던 문제)
    table: [{ kind: "bug", w: 7.5 }, { kind: "snail", w: 1.5 }, { kind: "frog", w: 1.6 }, { kind: "shroom", w: 1.4 }, { kind: "thief", w: 1.5 }, { kind: "spitter", w: 2 }, { kind: "ant", from: 35, w: 1.4, pack: [4, 5] }] },
  { name: "끈적 늪", biome: "swamp", dur: 120, boss: "boss2", clearHeal: 0, unlock: "acid", spawnMul: 0.8, capMul: 1.2, maxAtk: 8, hit: 2.25, heartMul: 0.2, healCdMul: 2,   // 4단계부터 맞으면 하트 2개
    table: [{ kind: "bug", w: 8 }, { kind: "frog", w: 1.4 }, { kind: "shroom", w: 1.6 }, { kind: "thief", w: 1.5 }, { kind: "spitter", w: 2.4 }, { kind: "ant", w: 1.6, pack: [4, 6] }] },
  { name: "산성 동굴", biome: "cave", dur: 150, boss: "boss3", clearHeal: 0, unlock: "split", spawnMul: 0.8, capMul: 1.25, maxAtk: 9, hit: 3, heartMul: 0.15, healCdMul: 3,
    table: [{ kind: "bat", w: 2.2 }, { kind: "bug", w: 7 }, { kind: "thief", w: 1.5 }, { kind: "spitter", w: 2.2 }, { kind: "ant", w: 1.6, pack: [4, 6] }, { kind: "snail", from: 10, w: 1.5 }, { kind: "frog", w: 1.4 }, { kind: "shroom", w: 1.6 }] },
];

// 적: 고정 HP. tier normal = 포식 가능, elite = 포식 시 큰 피해만(3강 이상 + 20% 이하면 처치)
// ai: chase(추적 + 돌진) · ranged(거리 유지 + 조준 후 탄) · layer(위치 예고 후 독 장판) · thief(웅덩이를 훔쳐 먹고 커짐)
// frames: 걷기 2프레임(원본 8·9·10 대신 2·3 = 적 색, 웅덩이 색으로 교체) · colored: 적 색 사용. 임시 도트 → 같은 이름으로 교체
export const ENEMIES = {
  bug:    { name: "벌레", frames: ["bug0", "bug1"], colored: true, hp: 8, r: 4, speed: 28, contact: 1, atkCd: 1.0, tier: "normal", stone: 0.3, ai: "chase",
            lunge: { range: 30, tele: 0.5, time: 0.3, speed: 120, rest: 0.8 } },
  beetle: { name: "딱정벌레", frames: ["beetle", "beetle"], hp: 70, r: 7, speed: 17, contact: 1, atkCd: 1.0, tier: "elite", stone: 1, stoneN: 4, ai: "chase",
            lunge: { range: 40, tele: 0.8, time: 0.45, speed: 110, rest: 1.2 } },
  // 원거리형: 72도트 거리를 유지하며 옆으로 맴돌다가, 0.6초 조준(빨간 점선 예고) 후 느린 점액탄. 조준 중 돌진하면 카운터
  spitter:{ name: "침뱉이", frames: ["spit0", "spit1"], colored: true, hp: 12, r: 4, speed: 24, contact: 1, atkCd: 1.0, tier: "normal", stone: 0.35, ai: "ranged",
            ranged: { keep: 72, range: 140, tele: 0.6, cd: 3.0, speed: 78, r: 2, life: 2.6, dmg: 1 } },
  // 돌격 무리형: 4~6마리 대열로 등장, 한 마리가 사거리에 들면 무리 전체가 같은 방향으로 0.8초 예고(점선) 후 일직선 돌격
  ant:    { name: "돌격개미", frames: ["ant0", "ant1"], colored: true, hp: 6, r: 3, speed: 36, contact: 1, atkCd: 0.8, tier: "normal", stone: 0.15, ai: "chase", packSync: true,
            lunge: { range: 95, tele: 0.8, time: 0.55, speed: 175, rest: 1.4 } },
  // 장판형: 느리게 다가와, 플레이어 자리에 0.9초 예고 원을 그린 뒤 4초짜리 독 장판(밟으면 피해)
  snail:  { name: "독달팽이", frames: ["snail0", "snail1"], colored: true, hp: 26, r: 5, speed: 10, contact: 1, atkCd: 1.0, tier: "normal", stone: 0.5, ai: "layer",
            layer: { range: 95, tele: 0.9, cd: 4.5, r: 18, life: 4 } },
  // ── 보스: tier boss = 포식 불가(큰 피해만) · 넉백 거의 없음 · 시간 체력 보정 없음(난이도 배수만).
  // patterns를 순서대로 반복. 각 패턴은 tele(예고) → 실행. scale = 그림 배율(임시: 기존 적 도트 확대) · enter = 하늘에서 떨어지는 등장 연출
  bossBug:   { name: "대왕벌레", frames: ["bug0", "bug1"], colored: true, hp: 120,   // 1:1 보스전 전환으로 150 → 120
              r: 9, speed: 18, contact: 1, atkCd: 1.2, tier: "boss", stone: 1, stoneN: 8, ai: "boss", scale: 2,
            enter: 1.2, gap: 2.2, patterns: ["charge", "summon", "charge"],            // 첫 보스: 돌진만으로도 잡히게(느린 예고·긴 쉬는 시간)
            charge: { tele: 1.3, time: 0.5, speed: 110 }, summon: { tele: 0.8, kind: "bug", n: 1 }, lunge: { time: 0.6 },
            slam: { tele: 1.2, r: 20, dmg: 1 }, phase2: { at: 0.4, gap: 0.85, speed: 1.15, add: ["slam"] } },   // 초보 사망 1위 → 예고 1.1→1.3초 · 소환 2→1 · 분노 늦게·약하게   // 체력 절반 = 2페이즈(분노): 빨라지고 패턴 추가
  bossThief: { name: "도둑 대장", frames: ["thief0", "thief1"], colored: true, hp: 420, r: 10, speed: 20, contact: 1, atkCd: 1.0, tier: "boss", stone: 1, stoneN: 10, ai: "boss", scale: 2.5,
            enter: 1.3, gap: 1.5, patterns: ["prism", "charge", "summon", "ring"], prismMul: 1.5,
            prism: { tele: 0.7, drops: 4, spread: 36 }, charge: { tele: 0.9, time: 0.6, speed: 160 }, summon: { tele: 0.8, kind: "thief", n: 3 },
            ring: { tele: 0.8, n: 10, speed: 56, r: 2, life: 3, dmg: 1 }, lunge: { time: 0.6 },
            pools: { tele: 0.6, n: 3, r: 14, spread: 30, life: 3.5 }, phase2: { at: 0.5, gap: 0.7, speed: 1.3, add: ["pools"] } },
  boss1:  { name: "왕딱정벌레", frames: ["beetle", "beetle"], hp: 650, r: 12, speed: 16, contact: 1, atkCd: 1.0, tier: "boss", stone: 1, stoneN: 12, ai: "boss", scale: 2,
            enter: 1.4, gap: 1.6, patterns: ["charge", "summon", "charge", "slam"],
            charge: { tele: 1.0, time: 0.7, speed: 160 }, summon: { tele: 0.8, kind: "bug", n: 5 }, slam: { tele: 1.1, r: 28, dmg: 1 },
            lunge: { time: 0.7 }, ring: { tele: 0.8, n: 12, speed: 60, r: 2, life: 3, dmg: 1 }, phase2: { at: 0.5, gap: 0.7, speed: 1.35, add: ["ring", "charge"] } },
  boss2:  { name: "독침 여왕", frames: ["spit0", "spit1"], colored: true, hp: 1150, r: 10, speed: 18, contact: 1, atkCd: 1.0, tier: "boss", stone: 1, stoneN: 16, ai: "boss", scale: 2.5,
            enter: 1.4, gap: 1.4, patterns: ["ring", "pools", "ring", "summon"],
            ring: { tele: 0.8, n: 14, speed: 62, r: 2, life: 3.2, dmg: 1, twice: true }, pools: { tele: 0.6, n: 4, r: 16, spread: 34, life: 4 }, summon: { tele: 0.8, kind: "ant", n: 5 },
            lunge: { time: 0.6 }, charge: { tele: 0.9, time: 0.6, speed: 150 }, slam: { tele: 1.0, r: 26, dmg: 1 }, phase2: { at: 0.5, gap: 0.7, speed: 1.3, add: ["charge", "slam"] } },
  // 최종 보스(핵심 시스템 연동): 일정 시간마다 몸 색이 바뀌고 그 색 웅덩이를 뿌림. 같은 색 효과가 켜져 있으면 받는 피해 ×prismMul
  boss3:  { name: "프리즘 킹", frames: ["thief0", "thief1"], colored: true, hp: 1900, r: 12, speed: 20, contact: 1, atkCd: 1.0, tier: "boss", stone: 1, stoneN: 20, ai: "boss", scale: 3,
            enter: 1.6, gap: 1.2, patterns: ["prism", "slam", "ring", "charge", "prism", "pools"], prismMul: 1.8,
            prism: { tele: 0.7, drops: 5, spread: 40 }, slam: { tele: 1.0, r: 30, dmg: 1 }, ring: { tele: 0.7, n: 16, speed: 70, r: 2, life: 3, dmg: 1 },
            charge: { tele: 0.9, time: 0.6, speed: 180 }, pools: { tele: 0.6, n: 5, r: 15, spread: 40, life: 4 },
            lunge: { time: 0.6 }, summon: { tele: 0.8, kind: "shroom", n: 4 }, phase2: { at: 0.5, gap: 0.65, speed: 1.3, add: ["summon", "slam"] } },
  // 점프개구리: 다가오다 0.7초 예고(바닥 붉은 원) → 그 자리로 뛰어올라 내려찍기(공중엔 판정 없음)
  frog:   { name: "점프개구리", frames: ["frog0", "frog1"], colored: true, hp: 14, r: 4, speed: 20, contact: 1, atkCd: 1.0, tier: "normal", stone: 0.35, ai: "hop",
            hop: { range: 72, tele: 0.7, air: 0.45, r: 14, dmg: 1, rest: 0.7, cd: 2.4 } },
  // 폭탄버섯: 빠르게 달려와 0.9초 부풀며 예고(붉은 원) → 자폭. 주변 적도 휘말림 · 예고 중 돌진하면 카운터(기절)
  shroom: { name: "폭탄버섯", frames: ["shroom0", "shroom1"], colored: true, hp: 10, r: 4, speed: 34, contact: 1, atkCd: 1.0, tier: "normal", stone: 0.35, ai: "bomber",
            bomb: { range: 20, tele: 0.9, r: 22, dmg: 1, hurt: 8 } },
  // 웅덩이 도둑(핵심 시스템 연동): 플레이어보다 먼저 근처 웅덩이로 가서 0.6초 핥아먹음(예고) → 회복 + 커지고 색이 바뀜.
  // 처치하면 훔친 만큼 큰 웅덩이(충전량 1 + 훔친 수)를 떨굼
  thief:  { name: "웅덩이 도둑", frames: ["thief0", "thief1"], colored: true, hp: 16, r: 4, speed: 32, contact: 1, atkCd: 1.0, tier: "normal", stone: 0.4, ai: "thief",
            thief: { seek: 170, slurp: 0.6, heal: 0.5, grow: 0.15, maxSize: 1.6 } },
  // (0.912) 산성 박쥐: 5단계 동굴 전용. 빠르게 날아와 짧은 예고 뒤 급강하(돌진). 손도트(pngArt.js bat0·bat1)
  bat:    { name: "산성 박쥐", frames: ["bat0", "bat1"], teleFrame: "batT", hurtFrame: "batH", colored: true, hp: 9, r: 4, speed: 40, contact: 1, atkCd: 0.9, tier: "normal", stone: 0.3, ai: "chase",
            lunge: { range: 60, tele: 0.45, time: 0.35, speed: 165, rest: 1.0 } },
  // (0.912) 1단계 사건 '도망 상자': 플레이어를 피해 달아나다 14초 뒤 사라짐. 잡으면 강화석 4개 · 몸통 박치기 피해 없음
  chest:  { name: "도망 상자", frames: ["chest0", "chest1"], teleFrame: "chestT", hurtFrame: "chestH", hp: 30, r: 5, speed: 30, contact: 0, atkCd: 9, tier: "normal", stone: 1, stoneN: 4, ai: "flee", flee: { life: 14, near: 150 } },
  // (0.912) 2단계 사건 '황금 점액': 큰 금빛 슬라임 정예. 잡으면 젤리 보너스
  gslime: { name: "황금 점액", frames: ["gslime0", "gslime1"], teleFrame: "gslimeT", hurtFrame: "gslimeH", hp: 60, r: 6, speed: 16, contact: 1, atkCd: 1.0, tier: "elite", stone: 1, stoneN: 5, ai: "chase", jelly: 20,
            lunge: { range: 50, tele: 0.7, time: 0.4, speed: 120, rest: 1.2 } },
};
export const STAGE_EVENTS = { 0: { kind: "chest", at: 0.45, msg: ["보물 상자가 도망쳐요!", "잡으면 강화석 4개"] }, 1: { kind: "gslime", at: 0.45, msg: ["황금 점액 등장!", "잡으면 젤리 보너스"] },
  2: { kind: "chest", at: 0.6, msg: ["숲속에서 상자가 뛰어나와요!", "잡으면 강화석 4개"] }, 3: { kind: "gslime", at: 0.5, msg: ["늪에서 황금 점액이 솟아요!", "잡으면 젤리 보너스"] } };   // (0.914) 3·4단계에도 사건 하나씩   // (0.912) 1·2단계 작은 사건(판마다 한 번)
// (0.9) PNG 엔티티 에셋을 쓰면 정예·보스 3종은 전용 그림(걷기 2 + 예고 자세) · 확대 없이 원래 크기. CFG.pngArt=false → 기존 도트(롤백)
if (!CFG.pngArt) Object.assign(ENEMIES.bat, { frames: ["spit0", "spit1"], teleFrame: null, hurtFrame: null }), Object.assign(ENEMIES.chest, { frames: ["beetle", "beetle"], teleFrame: null, hurtFrame: null }), Object.assign(ENEMIES.gslime, { frames: ["slime@sun", "slimeU@sun"], teleFrame: null, hurtFrame: null, scale: 1.5 });   // (0.914) PNG를 끄면 새 적은 옛 도트로 대신 그림(롤백 안전)
if (CFG.pngArt) for (const [k, f] of Object.entries({ beetle: ["pBeetle0", "pBeetle1"], bossBug: ["pBossBug0", "pBossBug1", "pBossBugT"], bossThief: ["pBossThief0", "pBossThief1", "pBossThiefT"], boss1: ["pBoss10", "pBoss11", "pBoss1T"], boss2: ["pBoss20", "pBoss21", "pBoss2T"], boss3: ["pBoss30", "pBoss31", "pBoss3T"] })) Object.assign(ENEMIES[k], { frames: f.slice(0, 2), teleFrame: f[2], scale: 1 });

// 기술: 칸 3칸(버튼 3개). 처음엔 1번 칸에 돌진만 장착, 어떤 기술이든 교체 가능. lv 0~4 = 기본~4단계, 5 = 분기(A/B). 비용은 다음 단계로 올리는 강화석 수.
export const SLOT_N = 3;
export const SKILL_COST = [5, 10, 16, 24, 34];
export const SKILLS = {
  dash: { name: "돌진", icon: "icoDash", color: 9, tag: "근접 돌파·카운터",
    base: { cd: 0.55, dmg: 9, knock: 16, wave: { r: 16, dmg: 4 }, charges: 1, magnet: { r: 72, cone: 0.7 } },
    lv: ["바라보는 방향(마우스는 커서 방향)으로 몸통 박치기 · 예고 중인 적은 카운터 2배", "쿨타임 20% 감소", "피해 50% 증가",
         "돌진 끝에 작은 충격파", "돌진 후 무적 시간 증가 · 돌진하는 적도 카운터"],
    branch: { A: { name: "연속 돌진", desc: "돌진 2회 충전(연달아 사용)" },
              B: { name: "충격파 돌진", desc: "넉백 2배 · 끝 충격파 대폭 강화 + 둔화" } } },
  shot: { name: "점액탄", icon: "icoShot", color: 9, tag: "점액 묻히기·연쇄 폭발",
    // 5단계 트리(lv 4칸 = 1~4단계, 분기 = 5단계). 점액(goop) = 적에게 묻는 상태 · 감염(inf)·응축(cond) = 분기
    base: { cd: 0.6, speed: 160, dmg: 4, r: 3, life: 0.9, pierce: 0, pierceMul: 1, n: 1, spread: 0.26, range: 140,
            slow: { t: 2, k: 0.8 }, goopT: 6, splash: { n: 2, r: 44 }, fuse: 3, pop: { r: 18, dmg: 6 }, pool: { r: 9, life: 3, dps: 3, slow: 0.6 },
            inf: { touch: 22, cd: 0.4, dot: 4, burst: 26, dmg: 8, per: 1.6, cap: 16, chainN: 5, chainWin: 2.5, giant: { r: 70, dmg: 26 } },   // (0.5) 전염 범위 5→22 · 감염 지속 피해 4/초 · 거대 폭발 8→5연쇄
            cond: { max: 3, slow: 0.12, hold: 0.6, dmg: 64, r: 38, aoe: 12 } },   // (0.5) 응축 4→3중첩 · 가둔 뒤 폭발 1.0→0.6초
    lv: ["가장 가까운 적에게 점액탄 · 적중 시 2초간 이동 속도 20% 감소", "적중한 적에게 점액이 묻음 · 점액 묻은 적이 죽으면 주변 적 2마리에게 튐",
         "점액 묻은 적은 3초 뒤 폭발 · 주변 피해 + 점액 확산", "적중 지점에 작은 점액 웅덩이(둔화·지속 피해)"],
    branch: { A: { name: "점액 재앙", desc: "감염: 근처 적에게 전염 · 감염되면 지속 피해 · 죽으면 대폭발(감염 수만큼 강해짐) · 5연쇄면 거대 폭발" },
              B: { name: "점액 폭군", desc: "응축: 맞을수록 느려짐 · 3중첩이면 점액 구체에 가뒀다가 압축 폭발 + 주변 끌어당김" } } },
  devour: { name: "포식", icon: "icoDevour", color: 3, tag: "근접 처치·스택 회복",
    // 1마리만 삼키지만 주변(area) 적 모두에게 피해 · 시전 시 대상에게 짧게 돌진(lunge)
    grow: { max: 1 },   // (0.8) 몸집 = 삼킨 수에 비례: 7마리면 2배(0.42의 7배는 화면을 가려 되돌림) · 뱉은 만큼 다시 작아짐
    base: { cd: 2.2, range: 26, area: { r: 34, dmg: 6 }, lunge: { d: 16, t: 0.08 }, need: 3, healCd: 8,   // 회복은 8초에 한 번(후반 처치 폭주 시 무한 회복 방지)
            eliteDmg: 25, cast: 0.3, spray: { r: 22, dmg: 3, slow: 1.5 }, sated: 3, shield: 2, aura: { r: 26, dps: 4 },   // (밸런스 0.4) 특수 소화: 13분 생존 100% → 하향
            spit: { max: 7, cd: 0.45, dmg: 14, speed: 190, r: 5, life: 0.9, boom: 16 } },   // 뱉기: 삼킨 적(최대 7)을 근처에 적이 없을 때 탄으로 되쏨
    lv: ["근처 일반 적 1마리에게 짧게 돌진해 삼킴 + 주변 적 모두 피해 · 3스택마다 하트 1 회복 · 삼킬 때마다 공격력 영구 +3% · 근처에 적이 없으면 삼킨 적을 뱉어 공격(최대 7) · 삼킨 만큼 커지고(최대 2배) 뱉은 만큼 작아짐", "사거리·주변 피해 범위 증가 · 시전 중 피해 50% 감소", "포식 시 소화액: 주변 약한 피해 + 1.5초 둔화",
         "체력 20% 이하 정예도 포식(2스택)", "회복 시 3초 '포만감': 이동·공격 속도 증가"],
    branch: { A: { name: "폭식", desc: "회복 요구 2스택 · 포식 쿨타임 감소" },
              B: { name: "특수 소화", desc: "회복 시 5초 방어막 + 방사능 오라 지속 피해" } } },
  split: { name: "분열", icon: "icoSplit", color: 8, tag: "분열체 소환·물량",
    // 누르면 분열체(미니) n마리 소환 · 본체는 그대로 · 분열체는 적에게 돌진해 접촉 피해(본체 공격력 atk의 mul배) · 적 공격을 맞으면 소멸
    base: { cd: 3.5, dur: 7, n: 2, max: 3, atk: 10, mul: 0.3, hitCd: 0.6, speed: 120, ring: 12, born: 0.3,
            bond: { r: 26, rate: 1.5 }, latch: { dps: 3 }, boom: { r: 14, dmg: 5 }, rush: { at: 6, cd: 3, mul: 2 }, grow: 0.05, growCap: 1,
            twin: { max: 2, mul: 1.6, hp: 12, dur: 2, reach: 34, hitR: 14, hitCd: 0.7, boom: { r: 34, dmg: 40 } } },
    lv: ["분열체 2마리 소환 · 가까운 적에게 돌진해 접촉 피해(본체 공격력 30%)", "분열체가 적을 처치하면 확률로 새 분열체 · 최대 4마리 · 지속시간 증가",
         "본체가 공격하면 분열체도 같은 대상을 공격 · 피해 40%", "분열체끼리 가까우면 공격 속도 증가 · 적에게 달라붙어 지속 피해 · 사라질 때 작은 폭발"],
    branch: { A: { name: "무한 증식", desc: "최대 6마리 · 처치 시 확률로 2마리 · 처치할수록 공격력 증가 · 6마리 이상이면 동시 돌진" },
              B: { name: "완전체 복제", desc: "최대 2마리 · 본체 기술을 똑같이 복제해 사용 · 공격력·체력 대폭 증가 · 사라질 때 강력한 폭발" } } },
  glob: { name: "점액 폭탄", icon: "icoGlob", color: 9, tag: "시한 폭발·군중 제어",
    // 포물선 투척 → 착탄 후 fuse초 뒤 폭발 · 분기 A = 블랙홀 · B = 점액 군락(자폭 슬라임)
    base: { cd: 1.2, range: 160, fwd: 60, flight: 0.55, fuse: 1.5, r: 24, dmg: 12, slow: { t: 2, k: 0.65 },
            drops: { n: 4, d: 22, r: 8, dmg: 4 }, pool: { r: 18, life: 5, dps: 4, slow: 0.6 }, seek: { n: 3, speed: 80, life: 2.5, r: 12, dmg: 6 },
            hole: { r: 62, t: 1.4, pull: 120, dps: 16, boom: 55, per: 4, cap: 100, br: 56 },
            blob: { n: 3, max: 8, life: 9, speed: 75, r: 14, dmg: 9, again: 0.35 } },
    lv: ["착탄 1.5초 뒤 폭발 · 주변 피해 + 둔화", "폭발과 함께 점액 파편 4개가 사방으로 튀어 추가 피해",
         "폭발 지점에 5초간 점액 웅덩이(이동 속도 40% 감소·지속 피해)", "폭발 지점에서 작은 점액 폭탄 3개가 적을 추적해 폭발"],
    branch: { A: { name: "점액 블랙홀", desc: "폭발하면 소용돌이가 적을 끌어당기며 지속 피해 · 1.4초 뒤 흡수한 적 수만큼 강한 대폭발" },
              B: { name: "점액 군락", desc: "폭발 지점에서 작은 슬라임 3마리 탄생 · 적을 쫓아가 자폭 · 처치 시 확률로 증식(최대 8)" } } },
  acid: { name: "산성액", icon: "icoAcid", color: 6, tag: "부식·지속 피해·보스 공략",
    // 산성 = 지속 피해(본체 공격력 atk의 dotMul) + 방어력 감소(받는 피해 증가, 합계 최대 armMax)
    base: { cd: 1.1, speed: 140, life: 0.9, r: 3, atk: 10, hit: 3, dotMul: 0.4, dur: 3, arm: 0.15, armMax: 0.3,
            pop: { r: 16, mul: 0.5, gen: 2 }, pool: { r: 13, life: 5, stack: 3 },
            plague: { pool: 1.8, r: 22, cd: 0.5, boom: { r: 28, dmg: 18 }, chainN: 10, giant: { r: 70, dmg: 30 } },
            melt: { max: 2, arm: 0.08, dmg: 70, boss: 1.6, keep: 1, r: 32, aoe: 30 } },   // (0.5) 용해 4→3중첩 · 폭발이 주변에도 피해(r·aoe)
    lv: ["전방으로 산성액 발사 · 적중한 적에게 피해 + 3초 지속 피해(본체 공격력 40%)", "산성에 걸린 적의 방어력 15% 감소 · 지속시간 +2초 · 다시 맞히면 갱신",
         "산성이 끝나면 작은 폭발 · 주변 적에게 산성 전염(지속 피해의 50%)", "산성액이 바닥에 5초간 고임 · 지대 안 적 지속 피해 + 방어력 감소 · 겹치면 피해 증가"],
    branch: { A: { name: "부식성 재앙", desc: "산성 지대 대폭 확대 · 주변에 자동 전염 · 산성 걸린 적이 죽으면 산성 폭발 · 10연쇄면 거대 폭발" },
              B: { name: "절대 용해", desc: "맞힐수록 산성 중첩(방어력 감소 증가, 최대 30%) · 최대 중첩이면 몸을 녹이는 폭발(보스 추가 피해)" } } },
  slam: { name: "내려찍기", icon: "icoSlam", color: 7, tag: "도약·충격파·마무리",
    // 웅크림(crouch) → 도약(air, 무적) → 착지 충격파. 착지 지점 = 가까운 적 쪽으로 최대 leap 도트
    base: { cd: 2.4, crouch: 0.16, air: 0.34, leap: 34, r: 24, dmg: 12,
            crack: { n: 4, len: 44, w: 6, dmg: 6 }, rocks: { n: 6, r: 7, dmg: 5, d: [18, 40] }, cross: { len: 84, speed: 170, every: 14, delay: 0.12, r: 11, dmg: 7 },
            doom: { max: 95, speed: 300, dmg: 6, boss: 1.4, lift: 0.4, cdMul: 1.3, quake: { t: 1.5, dps: 1.5 } },   // (밸런스 0.4) 봇 측정: 13분 생존 100% → 하향
            spike: { r: 10, dmg: 55, pin: 2.2, pop: { r: 26, dmg: 22 }, boss: { r: 34, dmg: 44 } } },
    lv: ["균열 강타: 도약 후 내려찍어 작은 충격파 · 주변 적 피해", "지진의 파동: 충격파 범위 증가 · 균열이 퍼져 경로의 적도 피해",
         "운석 낙하: 더 높이 도약 · 낙하 피해 증가 · 착지 지점에 바위 파편", "대지의 분노: 십자형 지진파 · 지나간 자리에 추가 폭발"],
    branch: { A: { name: "종말의 심판", desc: "화면 끝까지 퍼지는 거대 충격파 · 지나간 자리에 지진 지속 · 일반 원소생물는 공중으로 · 보스 추가 피해" },
              B: { name: "천공의 쐐기", desc: "거대 암석 기둥: 좁은 범위 큰 단일 피해 + 속박 · 속박된 적을 때리면 기둥 폭발 · 보스는 기둥이 부서지며 대폭발" } } },
};

// ── 판 안 무작위 선택(카드) ── 강화석이 cost[뽑은 횟수]만큼 모이면 카드 3장 중 1장. Unity: CardDef(ScriptableObject) + CardDraft
// kind: skill(장착 기술 강화, 자동 생성) · passive(본체) · goo(웅덩이 색) · syn(시너지: req 충족 시에만 등장, 가중치 ×synergyMul)
// rarity 가중치로 뽑힘 · max = 이번 판 최대 횟수 · icon = 아틀라스 이름. 효과(fx)는 core.js applyCard에서 읽음
export const EVOLUTION99={
 healCount:8,split:.28,blast:{r:23,power:.48},feast:{r:33,power:.75},
 twinOffset:12,copyTime:3,copyPower:.65,fanPower:.34,rapidPower:.60,rapidGap:.08,
 turn:7,echo:.5,delay:1.6,
 options:{
  "cleave95": [
    [
      "오갈래",
      "첫 명중에 파편 5개 발사"
    ],
    [
      "연쇄 분열",
      "파편 2개가 명중하면 각각 한 번 더 분열"
    ]
  ],
  "reflux95": [
    [
      "튕김 폭발",
      "튕긴 탄이 처음 맞힌 적 주변에 폭발"
    ],
    [
      "생명 흡수",
      "주탄이 8번 튕겨 맞힐 때마다 하트 1개 회복"
    ]
  ],
  "mirror95": [
    [
      "넓은 충격파",
      "충격파 반경 1.5배"
    ],
    [
      "여진",
      "0.35초 뒤 같은 자리에 충격파 한 번 더"
    ]
  ],
  "fan95": [
    [
      "부채 난사",
      "두 번째 공격마다 측면탄 4발 추가"
    ],
    [
      "집중 연사",
      "두 번째 공격마다 정면에 3발 연사"
    ]
  ],
  "feast95": [
    [
      "폭식",
      "흡수 후 거대 탄이 첫 명중에 폭발"
    ],
    [
      "관통의 핵",
      "흡수 후 거대 탄이 모든 적을 관통"
    ]
  ],
  "nova95": [
    [
      "별 추적",
      "원소폭발의 별 12개가 적을 추적"
    ],
    [
      "메아리",
      "1.6초 뒤 위력 50%로 원소폭발 반복"
    ]
  ]
}};
export const BUILD_RULES={
  cap:3,shots:36,shard:.45,angle:.58,recall:.55,bounceRange:96,clone:.55,period:.38,cloneCount:3,wave:34,wavePower:.9,
  volley:.48,interval:3,feed:1.45,burst:.72,spokes:8
};
export const BUILD_CARDS=[
 {id:"cleave95",evolved:"첫 적중 시 세 갈래로 분열",name:"분열 탄환",desc:"첫 적중 시 두 갈래로 분열",pair:"reflux95",combo:"파편도 튕겨 나감"},
 {id:"reflux95",evolved:"튕긴 탄이 적 5명 연쇄 타격",name:"튕김탄",desc:"적중하거나 사거리가 끝나면 근처 적에게 튕겨 감",pair:"cleave95",combo:"파편도 튕겨 나감"},
 {id:"mirror95",evolved:"대시가 끝나면 더 강한 원소 충격파",name:"점액 충격파",desc:"대시가 끝난 자리에 원소 충격파",pair:"fan95",combo:"충격파 때 네 방향 탄 발사"},
 {id:"fan95",evolved:"공격 2회마다 양옆에 탄 추가",name:"세 갈래",desc:"세 번째 공격마다 양옆에 탄 추가",pair:"mirror95",combo:"충격파 때 네 방향 탄 발사"},
 {id:"feast95",evolved:"흡수 후 적 4명을 관통하는 거대 탄",name:"포식탄",desc:"웅덩이 흡수 후 거대 관통탄 발사",pair:"nova95",combo:"원소폭발 추가탄도 관통"},
 {id:"nova95",evolved:"원소폭발 시 12방향 발사",name:"별똥비",desc:"원소폭발 시 여덟 방향으로 탄 발사",pair:"feast95",combo:"원소폭발 추가탄도 관통"}
];
export const CARDS = {
  cost: [2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24],   // n번째 카드 비용(끝 이후 마지막 값 + 2씩)
  rarity: {
    common: { name: "일반", w: 62, fr: "cream" },
    rare:   { name: "희귀", w: 28, fr: "sky" },
    epic:   { name: "영웅", w: 10, fr: "butter" },
    legend: { name: "전설", w: 10, fr: "pink" },
  },
  // 등급 먼저 뽑고 → 그 등급 카드 중에서 고름(등급 확률이 그대로 체감되게). 평소엔 영웅까지만
  tier: { common: 60, rare: 30, epic: 10 },
  // 보스 처치 보상 카드: 1장은 전설 확정, 나머지 2장은 아래 확률(전설 포함)
  tierBoss: { common: 30, rare: 10, epic: 30, legend: 30 },
  synergyMul: 2.2,                          // 시너지 카드·켜진 색 카드 가중치
  skillRarity: ["common", "common", "rare", "rare", "epic"],   // 장착 기술 Lv0→1 … Lv4→분기
  pool: [
    // (1.13) 원소 전용 갈래: 고른 원소에서만 나옴 · 고점(실력이 받쳐주면 강함) / 저점(가만히 있어도 꾸준) · 장마다 단계 +1(최대 3)
    { id: "fireHigh",  el: "fire",  line: "high", kind: "passive", rarity: "rare",   max: 3, icon: "icoAtk", name: "열기 축적", desc: "연속 명중마다 피해 +3% 쌓임(1.5초 끊기면 초기화 · 단계마다 최대 6중첩 증가)", fx: {} },
    { id: "fireLow",   el: "fire",  line: "low",  kind: "passive", rarity: "common", max: 3, icon: "icoGlob", name: "불꽃 오라", desc: "1초마다 주변 적에게 불꽃 피해(단계마다 위력 증가)", fx: {} },
    { id: "waterHigh", el: "water", line: "high", kind: "passive", rarity: "rare",   max: 3, icon: "icoShot", name: "정밀 반사", desc: "대시로 흡수해 되쏜 탄 위력 +50%(단계마다 +50%)", fx: {} },
    { id: "waterLow",  el: "water", line: "low",  kind: "passive", rarity: "common", max: 3, icon: "heart",   name: "물의 장막", desc: "피해를 한 번 막는 장막이 주기적으로 생김(단계마다 빨리)", fx: {} },
    { id: "grassHigh", el: "grass", line: "high", kind: "passive", rarity: "rare",   max: 3, icon: "icoShot", name: "개화 일격", desc: "0.5초 멈춰 있다 쏜 원소탄 위력 +40%(단계마다 +40%)", fx: {} },
    { id: "grassLow",  el: "grass", line: "low",  kind: "passive", rarity: "common", max: 3, icon: "heart",   name: "광합성",   desc: "주기적으로 하트 1 회복(단계마다 빨리)", fx: {} },
    { id: "hp",     kind: "passive", rarity: "common", max: 3, icon: "heart",   name: "말랑 심장",   desc: "최대 하트 +1, 하트 1 회복",     fx: { maxHp: 1, heal: 1 } },
    { id: "snack",  kind: "passive", rarity: "common", max: 9, icon: "heart",   name: "젤리 간식",   desc: "하트 2 회복",                  fx: { heal: 2 }, need: "hurt" },
    { id: "spd",    kind: "passive", rarity: "common", max: 3, icon: "icoSpd",  name: "미끄덩",      desc: "이동 속도 +8%",                fx: { spd: 0.08 } },
    { id: "atk",    kind: "passive", rarity: "rare",   max: 4, icon: "icoAtk",  name: "단단해짐",    desc: "모든 피해 +10%",               fx: { atk: 0.1 } },
    { id: "cdr",    kind: "passive", rarity: "rare",   max: 3, icon: "icoCd",   name: "빠른 반죽",   desc: "모든 쿨타임 8% 빨리 참",        fx: { rate: 0.08 } },
    { id: "magnet", kind: "passive", rarity: "common", max: 2, icon: "stone",   name: "끈끈 자석",   desc: "강화석·웅덩이 흡수 범위 +60%",  fx: { magnet: 0.6 } },
    { id: "red",    kind: "goo", col: "red",    rarity: "common", max: 3, icon: "drop@red",    name: "불타는 점액", desc: "빨강 효과: 화상 피해 +60%",        fx: { burn: 0.6 } },
    { id: "blue",   kind: "goo", col: "blue",   rarity: "common", max: 3, icon: "drop@blue",   name: "차가운 점액", desc: "파랑 효과: 둔화 더 강하고 길게",    fx: { chill: 1 } },
    { id: "yellow", kind: "goo", col: "yellow", rarity: "common", max: 3, icon: "drop@yellow", name: "번쩍 점액",   desc: "노랑 효과: 쿨타임 가속 +15%",      fx: { haste: 0.15 } },
    { id: "need",   kind: "goo", rarity: "rare", max: 2, icon: "drop@wild", name: "예민한 혀",   desc: "색 효과가 켜지는 칸 -1",          fx: { need: 1 } },
    { id: "keep",   kind: "goo", rarity: "rare", max: 2, icon: "drop@wild", name: "오래 머금기", desc: "색 게이지가 35% 천천히 줄어듦",   fx: { decay: 0.35 } },
    { id: "gulp",   kind: "goo", rarity: "common", max: 2, icon: "drop@wild", name: "큰 입",     desc: "웅덩이 1개당 충전 +30%",          fx: { goo: 0.3 } },
    { id: "burnBoom", kind: "syn", rarity: "epic", max: 1, icon: "drop@red",  req: { card: "red" },  name: "화염 터짐", desc: "화상 중인 적이 쓰러지면 폭발",       fx: { burnBoom: 1 } },
    { id: "shatter",  kind: "syn", rarity: "epic", max: 1, icon: "drop@blue", req: { card: "blue" }, name: "얼음 깨기", desc: "둔화된 적이 받는 피해 +30%",        fx: { shatter: 0.3 } },
    { id: "zap",      kind: "syn", rarity: "epic", max: 1, icon: "drop@yellow", req: { card: "yellow" }, name: "과충전", desc: "노랑이 켜져 있으면 이동 +15%·피해 +15%", fx: { zap: 0.15 } },
    { id: "rainbow",  kind: "syn", rarity: "epic", max: 1, icon: "drop@wild", req: { goos: 2 }, name: "무지개 점액", desc: "세 색이 모두 켜지면 피해 +40%",   fx: { rainbow: 0.4 } },
    { id: "tasty",    kind: "syn", rarity: "rare", max: 1, icon: "icoDevour", req: { skill: "devour" }, name: "맛있는 웅덩이", desc: "포식하면 삼킨 적 색 게이지 +2", fx: { tasty: 2 } },
    { id: "splash",   kind: "syn", rarity: "rare", max: 1, icon: "icoDash",   req: { skill: "dash" },   name: "물보라 돌진",  desc: "돌진 중엔 웅덩이를 3배 넓게 흡수", fx: { splash: 3 } },
    { id: "tough",    kind: "passive", rarity: "epic", max: 2, icon: "heart",  name: "탱탱한 껍질", desc: "최대 하트 +1 · 모든 피해 +8%",  fx: { maxHp: 1, atk: 0.08 } },
    { id: "swift",    kind: "passive", rarity: "epic", max: 2, icon: "icoSpd", name: "번개 점액",   desc: "이동 +10% · 쿨타임 10% 빨리 참", fx: { spd: 0.1, rate: 0.1 } },
    // 전설: 보스를 잡았을 때만 나옴(판마다 한 번씩)
    // (0.914) 새 카드 10장(기존 효과 조합)
    { id: "stickyStep", kind: "passive", rarity: "common", max: 2, icon: "icoSpd", name: "끈적 발걸음", desc: "이동 +5% · 흡수 범위 +30%", fx: { spd: 0.05, magnet: 0.3 } },
    { id: "rubber",     kind: "passive", rarity: "common", max: 3, icon: "icoCd",  name: "고무 반죽",   desc: "쿨타임 5% 빨리 참 · 피해 +4%", fx: { rate: 0.05, atk: 0.04 } },
    { id: "gooShield",  kind: "passive", rarity: "rare",   max: 2, icon: "heart",  name: "점액 방패",   desc: "최대 하트 +1 · 하트 2 회복", fx: { maxHp: 1, heal: 2 } },
    { id: "deepGulp",   kind: "goo",     rarity: "rare",   max: 2, icon: "drop@wild", name: "깊은 흡수", desc: "웅덩이 충전 +20% · 게이지 20% 천천히 줄어듦", fx: { goo: 0.2, decay: 0.2 } },
    { id: "hotTongue",  kind: "syn", rarity: "rare", max: 1, icon: "drop@red",    req: { card: "red" },    name: "뜨거운 혀",   desc: "화상 피해 +40% · 웅덩이 충전 +15%", fx: { burn: 0.4, goo: 0.15 } },
    { id: "frostSkin",  kind: "syn", rarity: "rare", max: 1, icon: "drop@blue",   req: { card: "blue" },   name: "서리 피부",   desc: "둔화 더 강하게 · 둔화된 적 피해 +15%", fx: { chill: 1, shatter: 0.15 } },
    { id: "sparkJelly", kind: "syn", rarity: "rare", max: 1, icon: "drop@yellow", req: { card: "yellow" }, name: "전기 젤리",   desc: "쿨타임 가속 +10% · 이동 +5%", fx: { haste: 0.1, spd: 0.05 } },
    { id: "bigBelly",   kind: "syn", rarity: "epic", max: 1, icon: "icoDevour",   req: { skill: "devour" }, name: "포식가의 위장", desc: "포식하면 색 게이지 +2 · 하트 1 회복", fx: { tasty: 2, heal: 1 } },
    { id: "dashMuscle", kind: "syn", rarity: "rare", max: 2, icon: "icoDash",     req: { skill: "dash" },   name: "돌진 근육",   desc: "피해 +8% · 이동 +5%", fx: { atk: 0.08, spd: 0.05 } },
    { id: "jellyStorm", kind: "passive", rarity: "legend", max: 1, icon: "icoAtk", name: "젤리 폭풍", desc: "피해 +20% · 쿨타임 15% 빨리 참 · 이동 +10%", fx: { atk: 0.2, rate: 0.15, spd: 0.1 } },
    { id: "crown",    kind: "passive", rarity: "legend", max: 1, icon: "icoAtk",    name: "왕의 점액",   desc: "모든 피해 +35%",                         fx: { atk: 0.35 } },
    { id: "overclock",kind: "passive", rarity: "legend", max: 1, icon: "icoCd",     name: "폭주 반죽",   desc: "모든 쿨타임 30% 빨리 참",                 fx: { rate: 0.3 } },
    { id: "undying",  kind: "passive", rarity: "legend", max: 1, icon: "heart",     name: "불사의 젤리", desc: "쓰러지면 한 번 하트 절반으로 부활",       fx: { revive: 1 } },
    { id: "golden",   kind: "passive", rarity: "legend", max: 1, icon: "heart",     name: "황금 심장",   desc: "최대 하트 +2, 하트 모두 회복",            fx: { maxHp: 2, heal: 99 } },
    { id: "prismGoo", kind: "goo",     rarity: "legend", max: 1, icon: "drop@wild", name: "삼원색 폭주", desc: "세 색 게이지 즉시 가득 · 줄어드는 속도 절반", fx: { fillGoo: 1, decay: 0.5 } },
  ],
};

// 기준 그림: 팔레트 인덱스 그리드(16진 1글자 = 1도트, '.' = 투명). 광원은 왼쪽 위.
export const SPRITES = {
  ...FORAGE_SPRITES,                                   // 고대 유물 상자·점액 식물 프레임(tools/forage_art.py 생성)
  slime: [
    "................","................","................",
    "......1111......",
    "....11888811....",
    "...1889999981...",
    "..188999999991..",
    ".18991991999991.",
    ".18991991999AA1.",
    ".1899999999AAA1.",
    ".199999999AAAA1.",
    "..1999999AAAA1..",
    "...1111111111...",
    "................","................","................",
  ],
  // 바라보는 방향별 눈 위치(7·8행만 교체). 광원은 그대로 왼쪽 위 — 좌우 반전 대신 직접 그림
  slimeFace: {
    R: [".18999991991991.", ".18999991991AA1."],
    L: [".18919919999991.", ".18919919999AA1."],
    U: [".18999999999991.", ".18999999999AA1."],
  },
  // 포식: 커지며 입을 크게 벌린 얼굴(정면) · 내려찍기: 웅크린 몸(납작·눈 질끈). 스킨 색은 atlas에서 교체
  slimeO: ["................","................","......1111......","....11888811....","...1889999981...","..189199199991..",".18999999999AA1.",".18911111111AA1.",".18912222221AA1.",".19912233221AA1.",".19991111119AA1.","..1999999AAAA1..","...1111111111...","................","................","................"],
  slimeC: ["................","................","................","................","................","................",".....111111.....","...1188888811...","..188999999981..",".18911991199991.","1899999999999AA1","199999999999AAA1",".1999999999AAA1.","..111111111111..","................","................"],
  mini: ["..1111..", ".188881.", "18999991", "19191991", "199999A1", "19999AA1", ".111111.", "........"],
  mini1: ["........", "..1111..", ".188881.", "19191991", "199999A1", "1999AAA1", ".111111.", "........"],   // 분열체 이동 프레임(납작하게 디딤)
  mini2: ["..1111..", ".188881.", ".189991.", "1919191.", "1999991.", ".19AA1..", "..111...", "........"],   // 분열체 이동 프레임(앞으로 쭉 늘어남)
  bug0: ["..2222..",".2C3332.","2C313132","23333332",".233322.","2.2..2.2","........","........"],
  // 신규 적 임시 도트(2 = 그늘, 3 = 몸 → 적 색으로 교체, 1 = 외곽선, C = 크림, D·E = 라일락)
  spit0: ["..2222..", ".233332.", "23C33332", "23111132", "23133132", ".233332.", "..2..2..", ".22..22."],
  spit1: ["........", "..2222..", ".233332.", "23C33332", "23111132", ".233332.", "..2..2..", ".22..22."],
  ant0: ["...22...", "..2332..", ".2C3132.", ".233332.", "..2332..", ".2.22.2.", "........", "........"],
  ant1: ["...22...", "..2332..", ".2C3132.", ".233332.", "..2332..", "2..22..2", "........", "........"],
  snail0: ["....1111..", "...1EDDE1.", "..1EDEEDE1", "..1EDDDEE1", "2.1EEEEEE1", "C32111111.", "333333332.", ".22222222."],
  snail1: ["....1111..", "...1EDDE1.", "..1EDEEDE1", "..1EDDDEE1", ".21EEEEEE1", "2C3111111.", "333333332.", ".22222222."],
  frog0: ["........", ".1C11C1.", "13333331", "13111131", "13333331", ".333333.", "2.2..2.2", "........"],
  frog1: ["........", ".1C11C1.", "13333331", "13111131", "13333331", ".333333.", "22....22", "........"],
  shroom0: ["..2222..", ".23C332.", "233333C2", "22222222", "..1CC1..", "..1CC1..", "..1111..", "........"],
  shroom1: [".222222.", "233C3332", "23333C32", "22222222", ".1CCCC1.", "..1CC1..", "..1111..", "........"],
  uiPause: ["........", ".111.111", ".1C1.1C1", ".1C1.1C1", ".1C1.1C1", ".1C1.1C1", ".111.111", "........"],
  thief0: ["........", "..2222..", ".233332.", "23C33332", "21333312", "23311332", ".222222.", "........"],
  thief1: ["........", "........", ".222222.", "23C33332", "21333312", "23311332", ".222222.", "........"],
  bug1: ["..2222..",".2C3332.","2C313132","23333332",".233322.",".2.22.2.","........","........"],
  beetle: [
    "....1111....",
    "..11DDDD11..",
    ".1DCDDDDDE1.",
    "1DDDEDDEDDE1",
    "1DDDEDDEDDE1",
    "1EDDEDDEDEE1",
    "1E1EEEEEE1E1",
    ".1EEEEEEEE1.",
    "..11111111..",
    "..1.1..1.1..",
    "............",
    "............",
  ],
  stone: ["..11..", ".1C61.", "1C6651", "165541", ".1541.", "..11.."],
  // UI 아이콘 (픽셀)
  uiGear:  [".....111.....", "..11.1d1.11..", ".1d11ddd11e1.", ".1ddddddeee1.", "..1dd111ee1..", "11dd1...1ee11", "1ddd1...1eee1", "11de1...1ee11", "..1ee111ee1..", ".1eeeeeeeee1.", ".1e11eee11e1.", "..11.1e1.11..", ".....111....."],   // 톱니 8개 + 가운데 구멍(왼쪽 위 빛)
  uiGlobe: ["...1111...", ".11599511.", ".16995551.", "1559955951", "1599555591", "1559959551", "1555599551", ".15559951.", ".11555511.", "...1111..."],   // 지구본(언어)
  mana:    ["..111..", ".1c651.", "1c66551", "1665541", "1665441", "1655441", ".16541.", "..141..", "...1..."],   // 마나석 결정(육각 크리스탈, 왼쪽 위 빛)
  manaS:   [".111.", "1c651", "16541", "16541", "16441", ".141.", "..1.."],                                        // 돌더미에 박힌 작은 결정
  uiClose: ["1......1", ".1....1.", "..1..1..", "...11...", "...11...", "..1..1..", ".1....1.", "1......1"],
  uiSound: ["...1....", "..11..1.", "1111.1..", "1CC1.1.1", "1CC1.1.1", "1111.1..", "..11..1.", "...1...."],
  uiMute:  ["...1....", "..11....", "1111.1.1", "1CC1..1.", "1CC1..1.", "1111.1.1", "..11....", "...1...."],
  uiPlus:  ["........", "...11...", "...11...", ".111111.", ".111111.", "...11...", "...11...", "........"],
  uiKey:   ["........", ".111111.", "1CCCCCC1", "1C1CC1C1", "1CCCCCC1", "1C1111C1", "1CCCCCC1", ".111111."],
  uiPhone: ["..1111..", ".1CCCC1.", ".1C55C1.", ".1C55C1.", ".1C55C1.", ".1CCCC1.", ".1C11C1.", "..1111.."],
  // 치장·명예 보상(코드가 아닌 스프라이트 = 같은 이름 PNG로 교체 가능)
  hat_crown: [".1...1...1.", "171.171.171", "17717c71771", "17777777771", "17377577371", ".111111111."],
  hat_tiara: [".....1.....", "....161....", "..1.1c1.1..", ".1c1ddd1c1.", "1ddddddddd1", ".111111111."],
  hat_ushanka: ["...1111111...", "..133333331..", ".13333333331.", "1ccccccccccc1", "1cc1.....1cc1", "1cc1.....1cc1", ".11.......11."],
  hat_cap: ["...111111...", "..14555541..", ".1444444441.", ".1444c44441.", "144444444441", ".1111111111."],
  hat_beret: ["....11.....", "..1133311..", ".133333331.", "13333333331", "12222222221", ".111111111."],
  hat_wizard: [".......11..", "......1e1..", ".....1ee1..", "....1eee1..", "...1e7ee1..", "..1eeeee1..", "1bbbbbbbbb1", ".111111111."],
  hat_flowers: [".1...1...1.", "131.171.151", "19919991991", ".111111111."],
  hat_pirate: ["...11111...", "..1eeeee1..", ".1eeeceee1.", "1eeeeeeeee1", "1fffffffff1", ".111111111."],
  hat_bow: ["11.....11", "1331.1331", "133313331", "133121331", "1331.1331", "11.....11"],
  hat_viking: ["1.........1", "c1..111..1c", "1c11ddd11c1", ".1fdddddf1.", ".1fffffff1.", ".111111111."],
  hat_chef: ["..11.11..", ".1cc1cc1.", "1ccccccc1", "1ccccccc1", ".1ccccc1.", ".1ddddd1.", ".1111111."],
  hat_frog: [".11.....11.", "1c11...11c1", "19911111991", "19999999991", "18888888881", ".111111111."],
  hat_straw: ["....11111....", "...1c77771...", "...1333331...", ".117777777711", "17777777777c1", ".11111111111."],
  helm:      ["...33....", "..333....", "..11111..", ".1777771.", "177c77771", "171111171", "1.......1"],
  knight:    ["....33....", "...333....", "..111111..", ".1dddddd1.", ".1d1111d1.", ".1dddddd1.", "..111111..", ".14444441.", "1c144441c1", ".14444441.", "..11..11..", "..1e..e1..", "..11..11.."],
  heart: [".11...11.", "1331.1331", "13C333331", "133333321", ".1333321.", "..13321..", "...121...", "....1...."],   // 외곽선 = 게임 외곽선색
  // UI 아이콘 8×8 (기술)
  icoShot:   ["........", "....1111", "...18891", ".D.19991", "D..19991", ".D.11991", "....1111", "........"],
  icoDevour: ["..1111..", ".133331.", "1C1C1C31", "11111131", "11111131", "1C1C1C31", ".133331.", "..1111.."],
  icoSplit:  ["........", ".111....", "18881...", "199911..", "11111881", "...19991", "...19991", "....1111"],
  icoGlob:   ["..1111..", ".188881.", "18899991", "18999991", "1999A9A1", "199AAAA1", ".1AAAA1.", "..1111.."],
  icoSlam:   ["..1111..", ".177771.", ".177771.", "..1771..", "..1771..", "11177111", "1CC11CC1", ".11..11."],
  icoTrail:  ["........", "....111.", "...18891", ".11.1991", "1881.11.", "19991...", ".1111...", "........"],   // 점액 발자국(점액 나무): 비스듬히 이어진 웅덩이 2개
  icoAcid:   ["...1....", "..161...", "..161...", ".16661..", "1665561.", "1655551.", ".15551..", "..111..."],
  uiArrow: ["..1111..", "..1771..", "..1771..", "1117711.", "17777771", ".177771.", "..1771..", "...11..."],   // 아래를 가리키는 화살표(새 버튼 눌러요)
  // 회전 안내: 폰 세로(10×16) → 가로(16×10)
  phoneV: ["1111111111", "1CCCCCCCC1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1C555555C1", "1CCC1111C1", "1CCCCCCCC1", "1111111111"],
  // 카드 아이콘(임시 도트): 물방울(3·2 = 빨강 → 아틀라스에서 색 교체) · 발 · 주먹 · 시계
  drop:    ["...1....", "..131...", ".13331..", ".13C31..", "1333321.", "1333221.", ".12221..", "..111..."],
  icoSpd:  ["........", "...1111.", "..19991.", ".D199991", "D.199991", ".D111111", "........", "........"],
  icoAtk:  ["..1111..", ".133331.", "13131331", "13333331", "13333321", ".133221.", "..1111..", "........"],
  icoCd:   ["..1111..", ".1CCCC1.", "1CC1CCC1", "1CC1CCC1", "1CC111C1", "1CCCCCC1", ".1CCCC1.", "..1111.."],
  icoDash:   ["........", "..1111..", "D188881.", ".1899991", "D1999991", ".1999AA1", "D.11111.", "........"],
};

// ── 핵심 시스템: 웅덩이 색 흡수 ── 적마다 색이 있고, 처치 자리에 같은 색 웅덩이. 밟으면 게이지 충전,
// need 이상인 색은 모든 기술 피해에 효과가 붙음. 게이지는 서서히 줄어 계속 밟아야 유지. Unity: GooColorDef
export const GOO = {
  r: 9, max: 10, need: 5, decay: 0.12,        // 흡수 반경(도트) · 게이지 최대 · 발동 기준 · 초당 감소
  splatGain: { bug: 1, beetle: 2 },           // 웅덩이 1개당 충전량(정예 = 전 색 +2)
  spawn: { red: 1, blue: 1, yellow: 1 },      // 일반 적 색 비율
  colors: {
    red:    { name: "빨강", fx: "화상", pal: [3, 2],   burn: { dps: 3, t: 2 } },
    blue:   { name: "파랑", fx: "둔화", pal: [5, 4],   slow: { k: 0.55, t: 1.2 } },
    yellow: { name: "노랑", fx: "공속", pal: [17, 18], cdRate: 1.3 },
    wild:   { name: "보라", fx: "전체", pal: [14, 15] },          // 정예: 흡수 시 모든 색 충전
  },
  sprite: { red: {}, blue: { 3: 5, 2: 4 }, yellow: { 3: 17, 2: 18 } },   // 벌레 색 교체(원본 = 빨강)
  // (0.5) 각성: 켜진 색 중 가장 많이 모은 1색이 모든 기술의 성질을 바꿈(나머지 켜진 색은 기본 효과만) → 어느 색을 모을지 고르게 됨
  awake: {
    red:    { name: "불꽃 각성", desc: "불타는 적을 기술로 맞히면 폭발", boom: { r: 14, mul: 0.25, cd: 1.0 } },
    blue:   { name: "얼음 각성", desc: "둔화된 적을 기술로 맞히면 잠깐 얼어붙음", freeze: { t: 0.35, cd: 3.5 } },
    yellow: { name: "번개 각성", desc: "기술이 맞힌 적에서 번개가 옆 적에게 튐", chain: { r: 48, mul: 0.25, cd: 0.6 } },
    srcMul: { dash: 1.1, slam: 1.1, devour: 1.0, glob: 0.9, crit: 0.8, king: 0.8, chain: 0.8, shot: 0.6, spit: 0.6, blob: 0.6, split: 0.5, acid: 0.4, pool: 0.3, aura: 0.3 },   // 기술마다 각성 위력(한 방 큰 기술 ↑ · 지속 피해 ↓)
  },
  sector: { share: 0.5, turn: 0.05 },        // (0.5) 등장 방향마다 색이 정해짐(50%) · 방향이 천천히 돎 → 어느 쪽 웅덩이로 갈지 선택
};

// 연출(쥬스) 튜닝값 — 모든 수치 여기 한 곳. on = 디버그 키(1~7)로 하나씩 끄고 켜기. Unity: FeelSettings + JuiceManager
export const JUICE = {
  spring: { k: 420, d: 16 },
  dashStretch: 0.45, landSquash: 0.3, hopH: 2, hopRate: 11, gulp: 9,
  ghostEvery: 2,
  priority: { kill: 3, dash: 2, hit: 1 },                                    // 한 프레임에 몰리면 가장 높은 단계만 연출
  hitstop:  { on: false, key: "1", name: "히트 스톱", hit: 0.04, dash: 0.08, kill: 0.1, max: 0.12, hitGap: 0.12, killGap: 0.3,   // 간격: 연사·연쇄 처치 때 계속 멈추지 않게
              noStop: { glob: 1, crit: 1, acid: 1, pool: 1, burn: 1, chain: 1, aura: 1, spit: 1, split: 1, burnboom: 1, pop: 1, acidPop: 1, blob: 1, slam: 1 } },                    // 광역·지속 피해 처치는 스톱 없음(폭탄 렉 체감 방지)
  flash:    { on: true, key: "2", name: "흰 번쩍임", dur: 0.06, color: 12, blinks: 2, blinkStep: 0.06, invRing: CFG.brightMap ? 15 : 13 },
  knockback:{ on: true, key: "3", name: "넉백", dur: 0.1, px: { shot: 4, dash: 12, glob: 6, crit: 6, king: 10, knight: 46, chain: 6, split: 2, devour: 4, spit: 8, default: 4 } },
  sound:    { on: true, key: "4", name: "효과음 피치·합치기", pitch: 0.08, merge: 0.05 },
  shake:    { on: true, key: "5", name: "화면 흔들림", dash: [2, 0.1], kill: [3, 0.15], hurt: [4, 0.2], elite: [4, 0.25], big: [2, 0.12], dead: [5, 0.3], boss: [5, 0.45], bossSlam: [3, 0.2] },
  debris:   { on: true, key: "6", name: "파편·숫자", n: [4, 6], size: 2, life: 0.3, speed: 70, merge: 0.35 },
  killFx:   { on: true, key: "7", name: "쇼크웨이브·슬로", ring: 10, ringBig: 30, bossDie: { t: 0.35, k: 0.55 }, slow: { t: 0, k: 1 }, perfect: { t: 0, k: 1 }, multi: { t: 0, k: 1 } },   // (0.9) 일반·정예·연속 처치 슬로 제거(처치마다 멈칫하던 느낌) · 보스 처치만 짧은 슬로
};

// 0.93. Append palette entries after the legacy skin and biome indices.
function tones(...colors) {
  return colors.map(c => PALETTE.push("#" + c) - 1);
}
export const ELEMENTS = {
  fire: { name:"불", key:"Z", col:"red", pal:tones("783248","fff2a0","ff8555","da4545","ffcf47") },
  water:{ name:"물", key:"X", col:"blue", pal:tones("304379","c8ffff","49cafa","437ae7","fcffff") },
  grass:{ name:"풀", key:"C", col:"yellow", pal:tones("235344","e4ff99","76d14a","2a9957","c6f56b") }   // (1.13) 강조색도 초록(노란 탄 버그)
};
// Reuse the existing sprite palettes without shifting saved palette indices.
for(const [id,name] of Object.entries({fire:"불 슬라임",water:"물 슬라임",grass:"풀 슬라임"})){
  const idx=ELEMENTS[id].pal.slice(1,4);
  SKINS[id]={name,idx,cols:idx.map(i=>PALETTE[i]),map:{8:idx[0],9:idx[1],10:idx[2]},effectColor:id};
}
export const STYLE96={
 fire:{interval:3,r:24,power:.65,trail:10,time:1.6,dps:3},
 water:{reach:74,power:.55,window:.64,second:.12},
 grass:{delay:.85,r:19,power:.46,force:68,root:.55,cap:6},
 refund:8,echo:.6
};
export const PAIRS96={
 cleave95:["fan95","측면 탄도 분열"],
 mirror95:["nova95","원소폭발 때 충격파도 터짐"],
 reflux95:["feast95","포식탄이 튕겨 맞히면 충전 +8"]
};
export const PHASE96={
 fire:["field","volley","ring","field","native"],
 water:["field","native","volley","field","ring","volley"],
 grass:["field","ring","native","field","volley"]
};
export const FIRST_ELEMENTS=[
  {element:"fire",fr:"pink",desc:"공격형 · 원소 피해 +35% · 세 번째 적중에 폭발"},   // (1.13) 원소 컨셉을 앞에
  {element:"water",fr:"sky",desc:"제어형 · 맞힌 적 둔화 · 물방울 도탄 · 한 번 더 돌진"},
  {element:"grass",fr:"mint",desc:"회복형 · 30마리 처치마다 하트 1 · 씨앗 발아"}
];
export const ELEMENT_MATCHUPS = {
  fire:{grass:1.6,water:0.55,fire:0.7,electric:1,ice:1.6}, water:{fire:1.6,grass:0.55,water:0.7,electric:0.65,ice:0.65}, grass:{water:1.6,fire:0.55,grass:0.7,electric:1.35,ice:1}
};
function theme(...colors) {
  const [floor,floorShade,patch,patchDark,patchEdge] = tones(...colors);
  return {floor,floorShade,patch,patchDark,patchEdge,speck:12};
}
export const FIELD_DEFS = {
  lava:{name:"용암지대", affinity:"fire", boss:"boss1", size:1.16, theme:theme("ffe2bd","eebd99","f6ae87","d87e71","ffcc96")},
  abyss:{name:"해저협곡", affinity:"water", boss:"bossThief", size:1.16, theme:theme("c7ecf5","98cde3","87d8d4","5dadbc","b3ece3")},
  rainforest:{name:"고대우림", affinity:"grass", boss:"boss2", size:1.16, theme:theme("edf0b4","c7dc98","9ed989","67ad72","bde790")},
  thunder:{name:"번개구름 언덕", affinity:"electric", imbue:0.32, boss:"boss3", size:1.16, theme:theme("fff1b1","f6d591","d2c6fa","ab9edf","efe2ff")},
  frost:{name:"혹한의 설산", affinity:"ice", imbue:0.32, boss:"bossBug", size:1.16, theme:theme("f2fcff","c6eafa","c4d8fa","9ebaea","d7fbff")}
};
const reaction = (name,desc,fx) => ({name,desc,trigger:"hit",icd:0,dmg:0,time:0,r:0,...fx});
export const FIELD_REACTIONS = {
  lava:{
    fire:reaction("공명","공격 위력 증가",{trigger:"passive",power:1.32}),
    water:reaction("증발","직격 시 수증기 폭발",{dmg:13,r:29,icd:1.35}),
    grass:reaction("연소","주변으로 번지는 화상",{dot:4.5,time:3,r:32,spread:1,icd:1.5})
  },
  abyss:{
    fire:reaction("증기","가속과 회피, 적중 시 밀치기",{move:1.18,evade:0.14,push:1.4,r:24,icd:1.1}),
    water:reaction("해류","가속과 빠른 유도탄",{trigger:"passive",move:1.14,speed:1.32,turn:9,power:1.12}),
    grass:reaction("부유·정화","넓은 정화 지대와 회복",{zone:2.4,r:32,time:3,heal:1,icd:9,area:1.4})
  },
  rainforest:{
    fire:reaction("산불·연소","불길이 남아 지속 피해",{zone:4.5,r:34,time:3,icd:1.9}),
    water:reaction("수분·성장","쿨타임 가속과 회복 지대",{rate:1.22,zone:2,r:29,time:3.6,heal:1,icd:8}),
    grass:reaction("맹아","영역과 흡수 거리, 지속시간 증가",{trigger:"passive",area:1.45,magnet:1.75,duration:1.6,power:1.14})
  },
  thunder:{
    fire:reaction("과부하","폭발로 밀치고 경직",{dmg:8,r:32,push:1.25,stun:0.48,icd:1.65}),
    water:reaction("감전","가까운 적 셋까지 연쇄",{dmg:7,r:45,chain:3,icd:1.1}),
    grass:reaction("성장","범위와 지속시간, 충전량 증가",{trigger:"passive",area:1.35,duration:1.5,gain:1.45,power:1.12})
  },
  frost:{
    fire:reaction("융해","강한 일격, 결빙 해제 시 추가 피해",{dmg:14,thaw:12,icd:1.35}),
    water:reaction("빙결·한파","주변 적을 얼리고 둔화",{slow:0.22,freeze:0.72,r:26,time:2.2,icd:2.4}),
    grass:reaction("동토·보존","보호막과 오래가는 회복 지대",{shield:1.35,heal:1,zone:2.5,r:28,time:5,icd:9})
  }
};
export const SKILL_DEFS = {
  shot:{name:"원소탄",icon:"icoShot",cd:0.36,dmg:5.5,r:3,speed:176,life:1.15,
    fire:{dot:2.6,time:1.6},water:{slow:0.65,time:1.2,turn:2.4},grass:{zone:2.8,radius:17,time:1.8}},
  dash:{name:"원소 대시",icon:"icoDash",cd:0.8,dmg:7,armorLevel:3,counterInv:1.5,
    fire:{dot:4,time:2},water:{slow:0.6,time:1.6,push:0.55},grass:{zone:3.3,radius:21,time:2.5}},
  ult:{name:"원소폭발",icon:"icoGlob",dmg:38,radius:72,
    fire:{dot:6,time:3},water:{slow:0.32,time:3,push:0.95},grass:{zone:5,radius:30,time:4}}
};
export const SKILL_BRANCHES = {
  shot:{max:5,per:0.22,haste:0.045,upgrade:"탄 피해와 연사 속도 증가",
    A:{name:"탄 · 꽃불",desc:"명중 지점에 광역 피해",radius:30,power:1},
    B:{name:"탄 · 송곳",desc:"한 적에게 위력 집중",power:1.7}},
  dash:{max:5,per:0.21,haste:0.06,upgrade:"대시 피해 증가, 쿨타임 감소",
    A:{name:"대시 · 올가미",desc:"관통한 적을 잠시 속박",root:0.95,power:1.1},
    B:{name:"대시 · 늪",desc:"관통한 적 주변까지 둔화",slow:0.42,time:2.4,radius:26,power:1.16}},
  ult:{max:5,per:0.23,haste:0,upgrade:"원소폭발 피해 증가",
    A:{name:"원소폭발 · 파도",desc:"슬라임 주변 넓은 범위에 원소 피해 2연타",radius:72,power:1.2},
    B:{name:"원소폭발 · 쐐기",desc:"적을 추적하는 거대한 원소 구체",radius:0,power:2.35}}
};
export const ULTIMATE_CONFIG = {max:100,cost:100,pool:9,kill:1.8,hit:1.3,bossHit:4,counter:20,counterIcd:1.5,hitIcd:0.23,inv:1.05,shop:45};

export const CREATURE_MOVES={
  bug:{push:145},ant:{biteRadius:11,tele:.38,life:.12},
  frog:{splash:14,r:7,tele:.42,life:.65},
  snail:{radius:8,delay:.23,life:1.35},
  shroom:{count:5,speed:42,life:1.25,r:2},
  thief:{tele:.62,range:84,cd:2.9,speed:96,life:1.05,r:2}
};
export const SALVO112={
 easy:{tele:1.06,spread:1.3,trim:2,land:false},
 normal:{tele:.79,spread:1,trim:0,land:true},
 hard:{tele:.88,spread:1,trim:0,land:true,follow:.56,shift:.5,track:true}
};
export const BOSS_COMBAT={
  cycle:["volley","native","volley","field","volley","ring"],
  slam:{range:32,r:32,tele:.72,life:1.18,cd:6},   // (1.13) 내려찍기 32 · 고리 안쪽 60 → 사이 28도트 안전 띠
  ring:{inner:60,r:112,tele:1.32,life:.46},
  // (1.13) rest = 공격 뒤 쉬는 시간 · gap = 다음 공격까지 · 어려움은 거의 쉬지 않고 이어 씀
  easy:{gap:1.0,rest:1.0,extra:0,speed:1.04},normal:{guard:18,gap:.69,rest:.78,extra:2,speed:1.10},hard:{guard:14,gap:.12,rest:.14,extra:4,speed:1.17},
  landing:{r:11,tele:.48,life:1.65},
  fire:{muzzle:[0,-24],spread:.222,reach:141,glyph:"flare"},
  water:{muzzle:[15,-10],spread:.168,reach:156,glyph:"wave"},
  grass:{muzzle:[12,-5],spread:.258,reach:135,glyph:"bud"}
};
export const SIGNATURES={
  bug:"scissors",beetle:"broadside",ant:"surround",bat:"sonar",frog:"leapfrog",
  snail:"spiral",spitter:"crossfire",thief:"blades",shroom:"bloom",chest:"jackpot"
};
export const EXTRA_ATTACKS={
  bug:{mode:"fork",glyph:"fang",range:54,tele:.62,cd:1.6,speed:80,reach:66},
  beetle:{mode:"rail",glyph:"horn",range:76,tele:.8,cd:1.8,speed:98,reach:90},
  ant:{mode:"pincer",glyph:"fang",range:46,tele:.68,cd:1.55,speed:74,reach:55},
  bat:{mode:"echo",glyph:"wave",range:62,tele:.65,cd:1.65,speed:86,reach:78},
  frog:{mode:"splash",glyph:"drop",range:74,tele:.86,cd:1.9,r:10,life:.68},
  snail:{mode:"wall",glyph:"shell",range:70,tele:.88,cd:2.4,r:10,life:1.7},
  spitter:{mode:"fan",glyph:"drop",range:96,tele:.78,cd:2,speed:86,reach:108},
  thief:{mode:"return",glyph:"blade",range:76,tele:.78,cd:2,speed:92,reach:84},
  shroom:{mode:"radial",glyph:"spore",range:51,tele:.8,cd:2,speed:51,reach:62},
  chest:{mode:"coins",glyph:"coin",range:68,tele:.76,cd:2.7,speed:61,reach:76},
  boss1:{mode:"rift",glyph:"flare",range:112,tele:1,life:1.65,r:15},
  bossThief:{mode:"current",glyph:"wave",range:112,tele:1.05,speed:88,reach:128},
  boss2:{mode:"roots",glyph:"bud",range:112,tele:1.08,life:1.9,r:14}
};
export const ORE_SPACE={half:15,above:21,below:6,gap:3};
export const FIELD_FLORA={
  lava:{plants:["grass","mushroom","pinkflower"],tones:["733d54","b66554","f49255","ffce73","fff0b2"],density:.54},
  abyss:{plants:["grass","flower","grass"],tones:["295178","357999","40adb6","78dccc","d4f8dc"],density:.64},
  rainforest:{plants:["grass","flower","pinkflower","mushroom"],tones:["33534b","488559","77b948","b7dd62","fff1a1"],density:.78}
};
export const ELEMENT_MOBS = {fps:8, kinds:{bug:"beetle",ant:"ant",frog:"frog",snail:"snail",shroom:"mushroom",thief:"ninja"}};

export const ELITE_ATTACKS = {
  bug:{art:"beetle",mode:"charge",range:39,tele:0.65,strike:0.32,rest:0.38,cd:1.5,reach:44,width:8},
  beetle:{art:"beetle",mode:"charge",range:45,tele:0.75,strike:0.38,rest:0.46,cd:1.4,reach:52,width:9},
  ant:{art:"ant",mode:"bite",range:22,tele:0.55,strike:0.14,rest:0.34,cd:1.25,reach:24,width:8},
  snail:{art:"snail",mode:"charge",range:52,tele:0.8,strike:0.48,rest:0.5,cd:2.0,reach:62,width:9},
  frog:{art:"frog",mode:"tongue",range:46,tele:0.65,strike:0.14,rest:0.38,cd:1.65,reach:49,width:5},
  shroom:{art:"mushroom",mode:"spore",range:64,tele:0.75,strike:0.14,rest:0.4,cd:2.3,reach:72,width:3,speed:76,spread:0.28},
  thief:{art:"ninja",mode:"slash",range:29,tele:0.6,strike:0.14,rest:0.32,cd:1.4,reach:32,width:13}
};
export const ELITE_SPAWN_KINDS=["beetle","ant","snail","frog","shroom","thief"];
export const CARD_RECOMMEND_RARITY={common:0,rare:2,epic:4,legend:6};
// (1.13) 등급 공유 카드 풀: 모든 카드가 모든 등급으로 나오고 등급이 수치만 정함(CFG.tierPool113)
// mul = 등급 배율(카드 원래 등급의 수치가 그 등급 배율과 같게 환산) · fixed = 수치가 없는 카드는 원래 등급 이상에서만
// skill = 기술 카드 추가 위력(레벨당 위력 × (배율-1)) · near = 추천 동점 범위(점수 차가 이 안이면 함께 추천)
// (1.13) 성장 비례 체력: 강화(기술 레벨 + 패시브 카드) 1개마다 일반·정예 +6%, 보스 +4% · 공격 연계(chain113)
// (1.13) 거리 벌리기 방지: 보스가 멀어진 채 wait초가 지나면 투사체를 쏘며 장거리 돌진(쿨타임 cd)
export const RUSH113={far:118,wait:.6,cd:4.5,reach:240,tele:.5,shots:3,spread:.22,speed:105,follow:2};   // 화면 밖·멀면: 몸통 돌진으로 붙은 뒤 탄막 follow번을 쉬지 않고 연속
// (1.13) 원소 컨셉: 불 = 공격력 · 물 = 제어(맞힌 적 둔화) · 풀 = 회복(처치 누적 회복) · 원소 전용 갈래 카드 수치
export const ELEMENT_CONCEPT113={
  fire:{name:"공격",desc:"원소 피해 +35%",power:1.35},
  water:{name:"제어",desc:"맞힌 적을 잠시 12% 둔화 · 원소 피해 -12%",slow:.88,slowT:.6,power:.88},
  grass:{name:"회복",desc:"적 30마리 처치마다 하트 1 회복",healKills:30},
  lines:{heat:{per:.03,cap:6,gap:1.5},aura:{r:30,every:1,power:.22},reflect:.5,veil:{every:16,step:3.5},bloom:{still:.5,power:.4},photo:{every:26,step:6}},
};
export const SCALE113={per:0.05,boss:0.035,eliteChain:0.5};   // 어려움(DIFFS.hard.grow)에서만
export const TIER113={cost:{base:2,step:.7},order:["common","rare","epic","legend"],mul:{common:1,rare:1.5,epic:2.2,legend:3.2},fixed:["undying","golden","prismGoo","snack"],near:1.2,
  rec:{atk:30,rate:30,spd:14,maxHp:5,heal:1.6,magnet:3,goo:6,decay:3,revive:10,fillGoo:3,splash:1,skill:9,branch:12,build:8}};

// 1.0 reboot tuning and encounter definitions.
export const TACTICAL_WAVES = {
  cap:[8,10,12,14,16], interval:[2.45,2.25,2.05,1.9,1.75],
  maxAttack:[2,3,3,4,4], groupChance:0.14, groupMax:2,
  normalHp:2.35, eliteHp:1.42, stoneBase:1, stoneBonusChance:0.55, killCharge:3.2
};
export const PICKUP_TUNING={stoneSpeed:300,manaSpeed:125,manaDelay:0.32,manaDropSpeed:95};
export const REACTION_LABELS={
  fire:{fill:"#ff9080",edge:"#771d29"},
  water:{fill:"#a5edff",edge:"#193e72"},
  grass:{fill:"#d1fb9b",edge:"#28583b"}
};
export const REBOOT = { bossHp:[220,510,900,950,1350], normalHp:1.55, markTime:3.5, reactionScale:1.05, burstRadius:72, orbSpeed:155, orbLife:4 };
export const BOSS_DEFS = {
 boss1:{name:"화산거북",art:"fire_tortoise",affinity:"fire",patterns:[{id:"jaw_slam",mode:"line",reach:34,width:16,tele:0.85},{id:"eruption",mode:"projectile",reach:110,width:10,count:5,speed:82,tele:1.1}]},
 bossThief:{name:"심해아귀",art:"water_angler",affinity:"water",patterns:[{id:"abyssal_snap",mode:"charge",reach:55,width:14,tele:0.85},{id:"pressure_jet",mode:"projectile",reach:104,width:12,count:3,speed:115,tele:1.1}]},
 boss2:{name:"고대 사슴",art:"grass_stag",affinity:"grass",patterns:[{id:"antler_charge",mode:"charge",reach:66,width:13,tele:0.9},{id:"root_burst",mode:"projectile",reach:115,width:10,count:3,speed:90,tele:1.15}]},
 boss3:{name:"뇌전독수리",art:"electric_eagle",affinity:"electric",patterns:[{id:"talon_strike",mode:"charge",reach:70,width:12,tele:0.85},{id:"lightning_discharge",mode:"cross",reach:82,width:7,tele:1.05}]},
 bossBug:{name:"빙하매머드",art:"ice_mammoth",affinity:"ice",patterns:[{id:"glacier_stomp",mode:"area",reach:42,tele:1.05},{id:"frost_breath",mode:"fan",reach:78,width:11,tele:1.15}]}
};
for(const [id,B] of Object.entries(BOSS_DEFS)) Object.assign(ENEMIES[id],{name:B.name,scale:1,prismMul:0,contact:0});
export const SANCTUARY_NAMES={gate:"워프 게이트",hall:"명예의 전당",altar:"점액 제단",cart:"떠돌이 상인",pond:"슬라임 연못",hatch:"슬라임 부화장"};
export const SANCTUARY={...LOBBY_V2,deco:[],objs:LOBBY_V2.objs.map(o=>({...o,y:o.id==="gate"?o.y+17:o.id==="hall"?o.y+10:o.y,name:SANCTUARY_NAMES[o.id],box:[-19,-9,19,4],tag:44})),port:{...LOBBY_V2.port,deco:[],objs:LOBBY_V2.port.objs.map(o=>({...o,name:SANCTUARY_NAMES[o.id],box:[-19,-9,19,4],tag:48}))}};

// Island hub terrain is exclusively composed of the supplied 32px tiles.
// The earlier hub and nature sheet provide all facilities and vegetation.
const forestFacility=(id,x,y)=>{
  const a=FOREST_LOBBY_ART["forest_"+id];
  const hw=Math.floor(a.w*.40);
  const depth=id==="gate"?14:Math.round(a.h*.42);   // (1.13) 그림 바닥 깊이만큼 충돌(전당·제단·연못 뒤로 파고들어 종이처럼 보이던 것)
  return {id,name:SANCTUARY_NAMES[id],x,y,box:[-hw,-depth,hw,3],reach:Math.max(34,hw+12,depth+12),tag:a.h+7};
};
if(CFG.legacyLobby && !CFG.forestLobby){
  for(const L of [LOBBY_V2,LOBBY_V2.port]){
    const ys=L===LOBBY_V2?{gate:76,hall:65,altar:143,cart:221}:{gate:71,hall:109,altar:268}   /* (1.22) 세로: 제단이 스폰과 겹쳐 오른쪽 아래(상인 자리)로 */;
    for(const o of L.objs){
      const a=FOREST_LOBBY_ART["forest_"+o.id];
      if(!a)continue;
      const shape=forestFacility(o.id,o.x,ys[o.id]??o.y);
      Object.assign(o,{y:shape.y,box:shape.box,reach:shape.reach,tag:a.h-2});
    }
  }
}
const forestDeco=(art,x,y,solid=false)=>({id:"forestDeco",art,x,y,box:solid?[-6,-5,6,3]:[0,0,0,0],decorative:!solid});
const forestRoom=(key,spawn,facilities,deco)=>{
  const map=FOREST_LOBBY_MAPS[key],w=map.w*32,h=map.h*32;
  return {v:2,w,h,forest:key,walk:[64,64,w-64,h-64],spawn:{x:spawn[0],y:spawn[1]},plaza:{x:spawn[0],y:spawn[1]},objs:facilities.map(a=>forestFacility(...a)),deco:deco.map(a=>forestDeco(...a))};
};
export const FOREST_HUB={v:2,w:480,h:320,forest:"meadow",walk:[40,45,440,275],spawn:{x:240,y:168},plaza:{x:240,y:168},objs:[
  ["gate",240,113],["pond",120,125],["hall",360,125],
  ["hatch",120,248],["altar",360,248],["cart",240,248]
].map(a=>forestFacility(...a)),deco:[]};
// Same physical clearing on both orientations; camera follows on narrow screens.
FOREST_HUB.port={...FOREST_HUB};
export const ELEMENT_BEHAVIOR={wanderSpeed:.24, turnRate:.55, reactCd:.4};
// (1.22) 보스 고유 패턴 + 2페이즈 상시 위협 + 일반 몬스터 추가 패턴. CFG.x122=false → 이전 패턴만(롤백)
CFG.x122=true;
export const X122={
  every:1,   // diff: n 탄 수 · tele 예고 · rain 낙하 간격 · orb 큰 유도탄 피해 · rest 고유 패턴 뒤 추가 빈틈 · gap 연속 타격 간격
  // 보스: 고유 패턴과 기존 공격을 번갈아(첫 공격 = 고유 패턴)
  diff:{easy:{n:.5,speed:.68,tele:1.5,rain:2.6,orb:1,rest:.6,gap:1.7},normal:{n:.65,speed:.78,tele:1.35,rain:2.1,orb:1,rest:.45,gap:1.5},hard:{n:1.35,speed:1.12,tele:.85,rain:.7}},
  nova:{tele:.7,n:16,waves:3,gap:.34,speed:150,life:1.5},          // 전방향 빠른 탄 — 간격 두고 여러 번
  spiral:{tele:.6,time:1.5,every:.07,arms:3,turn:5.2,speed:118,life:1.6},   // 회전 나선 연사
  sweep:{tele:.82,r:84,half:1.047,life:.24,second:.38},            // 120도 큰 휩쓸기(두 번째는 반대편)
  meteor:{tele:.5,n:6,r:16,fall:.95,step:.16,life:1.2,around:58},  // 하늘에서 떨어지는 불덩이 → 장판
  thorns:{tele:.7,outer:[46,96],inner:40,delay:.55,life:.6},       // 바깥 가시 고리 → 곧이어 안쪽
  seeds:{tele:.6,n:3,speed:58,home:2.2,life:3.2,r:5,pool:14},       // 느린 유도 씨앗 → 터지면 장판
  orb:{tele:.9,speed:62,home:1.5,life:6.5,r:10,dmg:2,back:240,hurt:.07,stun:1.4},   // 큰 유도탄: 돌진으로만 튕겨냄(튕기면 보스 큰 피해 + 기절)
  orbit:{n:3,rad:[24,46],spin:2.6,breathe:1.7,r:5},                 // 2페이즈: 보스 주위를 도는 탄 3개
  rain:{every:2.6,n:2,r:13,fall:1.05,life:1.1,around:70},           // 2페이즈: 보스가 안 때려도 떨어지는 탄·장판
  boss:{
    boss1:{moves:["nova","meteor","orb"],rain:"meteor"},        // 화산거북: 분화 탄막 · 운석 · 거대 불덩이
    bossThief:{moves:["sweep","spiral","orb"],rain:"geyser"},   // 심해아귀: 꼬리 휩쓸기 · 소용돌이 · 거대 물방울
    boss2:{moves:["sweep","thorns","seeds","nova"],rain:"seed"} // 고대사슴: 뿔 휩쓸기 · 가시 고리 · 유도 씨앗 · 꽃가루 폭발
  },
  // 일반 몬스터: 기존 2개(기본·시그니처) + 아래 2개 = 4개를 돌아가며 씀. 값은 그 몬스터 기본값 위에 덮어씀
  modes:{
    trail:{r:9,life:.5},          // 내 앞에서 플레이어 쪽으로 차례로 터지는 장판 줄
    homing:{speed:50,reach:120},  // 느린 유도탄 2개
    wave:{speed:70,reach:96},     // 넓게 퍼진 평행 탄 벽
    burst:{speed:58,reach:70},    // 날아가다 6갈래로 터지는 탄
    snipe:{speed:150,reach:150},  // 잠깐 멈췄다 빠르게 쏘는 저격탄
    cage:{r:10,life:.6},          // 플레이어 사방 장판 → 가운데 늦게
    rain:{r:9,life:.55},          // 플레이어 주변에 늦게 떨어지는 장판 3개
    xcross:{speed:96,reach:70}    // 플레이어를 X자로 가로지르는 탄
  },
  mobs:{bug:["trail","homing"],beetle:["wave","burst"],ant:["snipe","cage"],bat:["homing","rain"],frog:["cage","trail"],
    snail:["trail","burst"],spitter:["burst","snipe"],thief:["snipe","xcross"],shroom:["rain","burst"],chest:["rain","homing"]}
};

// (1.22) 이벤트 '고대진화': 원소를 고르면 그 원소의 보스로 변신. 체력 1.6배 · 몸집 큼 · 3갈래 탄 · 대시 끝 충격파
// 원소폭발 = 보스 전용 기술(불 분화 탄막 · 물 소용돌이 · 풀 고목 강림) · 보스 전용 패시브 = 몸 주위를 도는 구체
export const BOSS_FORM={
  hpMul:1.6,size:1.3,speed:.92,art:{fire:"fire_tortoise",water:"water_angler",grass:"grass_stag"},
  fan:{n:2,spread:.3,power:.5},shock:{r:30,power:.9},
  orbit:{n:3,per:2,rad:22,spin:3.2,hit:8,cd:.45,power:.5},
  nova:{n:16,waves:2,gap:.3,speed:150,life:.9,power:.2},spiral:{time:1.6,every:.07,arms:3,turn:5,speed:140,life:.9,power:.09},
  grove:{r:62,time:2.4,power:.55,root:1.6},
  forms:{
    fire:{name:"화산거북",passive:"수호 불씨",
      shot:{name:"분화탄",up:"3갈래 분화탄 피해·연사 증가",A:["분화탄 · 용암비","3갈래 탄 · 명중 지점 광역 피해"],B:["분화탄 · 마그마 창","3갈래 탄 · 한 적에게 위력 집중"]},
      dash:{name:"등껍질 돌진",up:"돌진·충격파 피해 증가",A:["돌진 · 지진 포박","끝에 충격파 · 관통한 적 속박"],B:["돌진 · 불길 늪","끝에 충격파 · 주변 적 둔화"]},
      ult:{name:"대분화",up:"보스 전용: 대분화 피해 증가",A:["대분화 · 연속 분화","전방향 탄막을 간격 두고 여러 번"],B:["대분화 · 거대 운석","추적하는 거대 불덩이 + 탄막"]}},
    water:{name:"심해아귀",passive:"수호 물방울",
      shot:{name:"수압탄",up:"3갈래 수압탄 피해·연사 증가",A:["수압탄 · 물보라","3갈래 탄 · 명중 지점 광역 피해"],B:["수압탄 · 고압 분사","3갈래 탄 · 한 적에게 위력 집중"]},
      dash:{name:"심해 돌진",up:"돌진·충격파 피해 증가",A:["돌진 · 촉수 포박","끝에 충격파 · 관통한 적 속박"],B:["돌진 · 수렁","끝에 충격파 · 주변 적 둔화"]},
      ult:{name:"심해 소용돌이",up:"보스 전용: 소용돌이 피해 증가",A:["소용돌이 · 해류","회전 탄막을 길게 뿜음"],B:["소용돌이 · 해일","거대 물방울 + 회전 탄막"]}},
    grass:{name:"고대 사슴",passive:"수호 씨앗",
      shot:{name:"꽃가루탄",up:"3갈래 꽃가루탄 피해·연사 증가",A:["꽃가루탄 · 만개","3갈래 탄 · 명중 지점 광역 피해"],B:["꽃가루탄 · 가시","3갈래 탄 · 한 적에게 위력 집중"]},
      dash:{name:"뿔 돌진",up:"돌진·충격파 피해 증가",A:["돌진 · 뿌리 포박","끝에 충격파 · 관통한 적 속박"],B:["돌진 · 덩굴 늪","끝에 충격파 · 주변 적 둔화"]},
      ult:{name:"고목 강림",up:"보스 전용: 고목 강림 피해 증가",A:["고목 강림 · 숲의 분노","넓은 가시밭 + 꽃가루 탄막"],B:["고목 강림 · 대지의 뿌리","적을 오래 묶는 가시밭"]}}
  }
};
