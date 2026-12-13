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
//  19 필드 풀  20 필드 풀 그늘  21 연두잎 빛  22 연두잎  23 잎 그늘(초록 그림자)  24 잎 깊은 그늘  25 숲 바닥(가장 어두운 초록)
  "#5bbd3c", "#3a8f34", "#c4f050", "#86d63a", "#3f9a3a", "#22663a", "#163d2c",
//  26 금 빛  27 금 그림자(갈색)  28 나무 빛  29 나무  30 나무 그늘  31 마나 빛  32 마나 그늘(남색)  33 물 그림자(짙은 청록)  34 돌 그림자(짙은 보라)
  "#fff08a", "#8f4f1c", "#e0a463", "#a2683a", "#5c3726", "#a8ecff", "#2638b8", "#126a6a", "#4c3f74",
//  35 모래 그늘(풀 아래 모래)  36 풀 테두리(필드 풀보다 한 단계 어둡게)
  "#e3b444", "#4ca636",
//  37 짙은 빨강(빨강 그림자)
  "#6e1f45"];

// ===== 시각 규격 (모든 스프라이트·코드 그림 공통, Unity 포팅 시 그대로 이관) =====
// - 외곽선: 1px (팔레트 어두운 색, 안티앨리어싱 없음)
// - 광원: 왼쪽 위 → 하이라이트는 좌상단, 그림자는 우하단
// - 최소 덩어리: 2도트 이상 (외톨이 1점·체크무늬 디더 금지)
// - 앵커(피벗): 발밑 = 스프라이트 하단 중앙 (정렬·그림자·충돌 기준점)
// - 색: PALETTE 번호만 사용(팔레트 밖 hex 금지) · 확대는 정수배만
export const CFG = {
  tick: 1 / 60,
  tile: 16,
  view: { minDots: 190 },        // 화면 짧은 변에 최소 이만큼 도트가 보이도록 정수 배율 결정(가로·세로 공통)
  camera: { dead: 0.14, lobbyDead: 0.32, follow: 7 },   // 중앙 데드존(화면 짧은 변 비율) · 벗어나면 따라가는 속도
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
  // 웅덩이 방치 → 몬스터 진화: after초 지난 웅덩이를 근처(r) 일반 몬스터가 흡수 · need만큼 모이면 엘리트로 진화(색별 능력) · 진화 전에 잡으면 강화석 bonus개
  evo: { after: 5, r: 10, need: 4, warn: 3, hp: 2.5, size: 1.45, red: 1, blue: 1.6, yellow: 1.35, bonus: 3, every: 0.2 },
  feel: { dashIframes: 0.1, armorIframes: 0.4, stagger: 0.4, comboWindow: 2.5, comboMarks: [10, 25, 50, 100, 200], comboGuard: { at: 50, inv: 1, heal: 1, healCd: 25 },   // 하트는 25초에 한 번(후반 콤보 회복이 피해를 압도)
          multiWindow: 0.4, multiMin: 3, slowmo: 0.35, slowK: 0.3, perfectR: 6 },   // 컨트롤 체감 보정(조준 보정·퍼펙트 회피·슬로모션·콤보)
  earlyStone: { t: 60, mul: 2 },                           // 첫 1분: 강화석 드랍 2배 → 첫 카드가 20~30초 안에
  devourAtk: { normal: 0.03, elite: 0.06 },                // 포식 1회당 공격력 영구 증가(이번 판)                                 // 스킬 칸 개방 처치 수: 1칸(시작) · 2칸 · 3칸
};

// 난이도: 워프 게이트에서 선택. 기준 = 보통
export const DIFFS = {
  easy:   { name: "쉬움",   desc: "적 체력 70% · 적이 천천히 늘어남 · 하트 +2", hp: 0.7, spawn: 1.35, hearts: 2, elite: 60 },
  normal: { name: "보통",   desc: "기준 난이도",                                 hp: 1,   spawn: 1,    hearts: 0, elite: 45 },
  hard:   { name: "어려움", desc: "적 체력 140% · 적이 빨리 늘어남 · 엘리트 자주", hp: 1.4, spawn: 0.75, hearts: 0, elite: 30 },
};
// 슬라임 전용 팔레트: 스킨마다 본체 3색(밝은 면 · 몸 · 그늘). 배경색(라임·그린·틸·모래 등)과 겹치지 않게 별도 인덱스.
// 스프라이트 원본은 8·9·10을 쓰고 아틀라스 단계에서 스킨 색으로 교체. Unity: SkinDef(Color[3])
export const SKINS = {
  base:  { name: "말랑 초록", cols: ["#a3f7b4", "#36cf8c", "#1d8f7a"] },
  berry: { name: "딸기",      cols: ["#ffd3df", "#ff5d87", "#b33a6c"] },
  sky:   { name: "하늘",      cols: ["#b0efff", "#4f9cff", "#3a5cc4"] },
  sun:   { name: "해바라기",  cols: ["#fff4b8", "#ffc84a", "#e0873a"] },
  lilac: { name: "라벤더",    cols: ["#f4e4ff", "#b993ee", "#7a58bd"] },
  mint:  { name: "청록",      cols: ["#a4f6ee", "#22b9a9", "#2a7c9c"] },
  hero:  { name: "용사",      cols: ["#d8e6ff", "#5470ff", "#2b2f9e"], gear: "helm" },   // 명예의 전당 '용사' 보상(금빛 투구 기본 장착)
  peach: { name: "복숭아",    cols: ["#ffe3cf", "#ff9a6b", "#c95a45"], mana: 15 },   // mana = 마나석 가격(슬라임 연못에서 구매)
  night: { name: "밤하늘",    cols: ["#c9c4ff", "#5b4bd6", "#2c2380"], mana: 25 },
  lemon: { name: "레몬",      cols: ["#fbffc4", "#e2f23a", "#8fa31c"], mana: 35 },
};
// 업데이트 안내: ver가 바뀐 뒤 처음 실행할 때 한 번 팝업(저장 proto.ver)
// 버전 표기: beta 0.1 · 큰 업데이트 = 소수 1자리(0.2) · 작은 업데이트 = 2자리(0.11) · 버그·수치 = 3자리(0.111) · 정수 = 아주 큰 변화
export const UPDATE = { ver: "0.201", label: "beta", notes: [
  "웅덩이를 방치하면 몬스터가 먹고 엘리트로 진화 · 포식하면 몸집이 커짐(최대 2배) · 최대 하트 10칸·임시 하트 3칸 · 화면 멈춤 연출 제거 · 해금한 기술은 판 중에도 교체",
  "새 기술 내려찍기(마나석 해금) · 점액탄·점액 폭탄·분열·산성액 5단계 트리 리워크 · 포식·내려찍기 애니메이션",
  "돌진 잔상 = 그림자 색 · 언어 선택 창이 안 뜨던 문제 수정 · 4~5단계 난이도 강화",
  "난이도 조정: 첫 보스·1단계가 쉬워지고 3단계가 더 매서워요",
  "돌진 잔상이 슬라임 스킨 색을 따라가요 · 타이틀 글씨 정리",
  "언어 선택: 영어(기본)·한국어·일본어 · 도트 글꼴 내장 · 새 타이틀 화면",
  "도망가도 젤리·마나석은 모두 정산(진행도만 잃음) · 게임 아이콘",
  "산성액 오류(화면이 초록색만 보이던 문제) · 돌진이 두 번 나가던 문제 수정 · 프레임 안정화",
  "진행도 자동 저장 + 클라우드 저장(다른 기기에서도 이어서)",
  "체력이 가득할 때 하트 = 10초 임시 하트 · 하트 표시 오류 수정",
  "결과 화면 아이템 결산 · 은은한 조명 · 마나석 결정 그림",
  "마나석: 필드 곳곳 돌더미를 공격해 캐고 F(줍기)로 주워요",
  "떠돌이 상인: 매일 바뀌는 치장 3개 · 마나석 5개로 즉시 새로고침",
  "치장 12종 추가(왕관·티아라·털모자·캡모자 등) · 마나석 스킨 3종",
  "로비 새 배치 · 명예의 전당 황금 트로피 · 숲과 풀 색 정리",
  "적 등장 곡선 완화: 초반 더 많이, 후반 동시 공격 줄임",
] };
// 치장(모자): only = 장착 가능한 스킨. Unity: CosmeticDef
// mana = 상인 가격(마나석) · only 없으면 모든 스킨. shop:false = 상점에 안 나옴(명예 보상 등)
export const HATS = {
  straw:   { name: "밀짚모자", only: ["base"], shop: false },
  crown:   { name: "왕관",       mana: 14, rar: "common" },
  tiara:   { name: "티아라",     mana: 12, rar: "common" },
  ushanka: { name: "털모자",     mana: 10, rar: "common" },
  cap:     { name: "캡모자",     mana: 8,  rar: "common" },
  beret:   { name: "베레모",     mana: 8,  rar: "common" },
  wizard:  { name: "마법사 모자", mana: 12, rar: "common" },
  flowers: { name: "꽃 머리띠",  mana: 9,  rar: "common" },
  pirate:  { name: "해적 모자",  mana: 11, rar: "common" },
  bow:     { name: "리본",       mana: 7,  rar: "common" },
  viking:  { name: "바이킹 투구", mana: 13, rar: "common" },
  chef:    { name: "요리사 모자", mana: 9,  rar: "common" },
  frog:    { name: "개구리 모자", mana: 10, rar: "common" },
};
// 떠돌이 상인(로비 포장마차): 하루마다 치장 최대 3개 · 마나석 refresh개로 즉시 새로고침. Unity: ShopDef
export const SHOP = { name: "떠돌이 상인", slots: 3, refresh: 5 };
// 마나석(필드 채굴): 돌더미에 1~7개 · 공격으로 한 번 칠 때마다 1개씩 튀어나옴 · F(줍기)로 주움. 판이 끝나면 영구 보관
export const MANA = { cell: 15, chance: 0.22, min: 1, max: 7, r: 9, hitCd: 0.14, pick: 18, unlocks: [
  { id: "pick2",  name: "광부의 곡괭이", desc: "돌더미를 칠 때 마나석 2개씩 튀어나옴", cost: 30 },
  { id: "magnet", name: "마나 자석",     desc: "가까운 마나석을 자동으로 주움",       cost: 45 },
  { id: "slam",   name: "새 기술: 내려찍기", desc: "도약해 땅을 내려찍는 기술 · 출발 준비에서 시작 기술로 고를 수 있음", cost: 40, skill: "slam" },
] };
export const SLIME_BASE = BG_PALETTE.length;                          // 슬라임 팔레트 시작 인덱스
Object.values(SKINS).forEach((K, i) => { const b = SLIME_BASE + i * 3; K.idx = [b, b + 1, b + 2]; K.map = { 8: b, 9: b + 1, 10: b + 2 }; });
export const PALETTE = [...BG_PALETTE, ...Object.values(SKINS).flatMap(K => K.cols)];
// 로비 숲·나무·공격 범위 색 = 고정 팔레트 번호만 사용(픽셀 원칙: 팔레트 밖 색 금지 · 디더/외톨이 점 없음)
export const FOREST = {
  depth: [   // 깊이별 수관 [외곽선, 몸통, 그늘, 빛, 반짝] — 방에서 멀수록 어둡게(연두 → 초록 그림자, 보라 그림자 없음)
    [25, 22, 23, 21, 8],
    [25, 23, 24, 22, 21],
    [25, 24, 25, 23, 22],
    [25, 25, 25, 24, 23],
  ],
  floor: 25, grassShade: 23, grassTuft: 22, edgeShade: 23,
  field: { grass: 19, dark: 20, edge: 36, sandShade: 35 },   // 판 필드 풀(로비보다 진한 초록) · 테두리·그림자 = 같은 색의 어두운 단계
  shadow: { pond: 33, gate: 32, hall: 27, altar: 23, cart: 30, tree: 23 },   // 오브젝트 바닥 그림자 = 테마 색에 맞춘 짙은 색
  // 단독 나무(레퍼런스: 잎 뭉치 수십 개 · 아래는 초록 그늘 · 왼쪽 위 빛) [외곽선, 속 그늘, 그늘, 몸통, 빛, 반짝] / 줄기 [외곽선, 어둠, 몸통, 빛]
  trees: {
    green:  { crown: [25, 24, 23, 22, 21, 8], bark: [30, 30, 29, 28] },
    teal:   { crown: [25, 24, 10, 22, 16, 21], bark: [30, 30, 29, 28] },
    autumn: { crown: [1, 2, 3, 7, 12, 12], bark: [30, 30, 29, 28] },
  },
};
export const DANGER = { fill: 3, edge: 3, hot: 12, dark: 2 };   // 붉은 공격 범위(바닥 예고)
// 로비: 무한 확장 없는 작은 네모 숲 공간(도트). 오브젝트는 E키(모바일 버튼)로 상호작용
export const LOBBY = {
  w: 256, h: 192, spawn: { x: 128, y: 112 },
  objs: [
    { id: "gate", name: "워프 게이트", x: 128, y: 52, box: [-30, -14, 30, 4], reach: 34 },
    { id: "hall", name: "명예의 전당", x: 208, y: 64, box: [-16, -8, 16, 3], reach: 28 },      // 게이트 기준 오른쪽 위
    { id: "altar", name: "점액 제단", x: 208, y: 114, box: [-12, -8, 12, 4], reach: 28 },     // 전당 아래
    { id: "pond", name: "슬라임 연못", x: 50, y: 92, box: [-26, -7, 26, 6], reach: 34 },       // 왼쪽 중상단
    { id: "cart", name: "떠돌이 상인", x: 214, y: 178, box: [-24, -7, 20, 4], reach: 30 },     // 점액 제단에서 조금 떨어진 아래(나무 포장마차, 움직이지 않음)
  ],
  deco: [{ id: "tree", v: "autumn", x: 26, y: 40, box: [-5, -4, 5, 2] }, { id: "tree", v: "green", x: 30, y: 168, box: [-5, -4, 5, 2] }],   // 장식 나무(상호작용 없음, 충돌만)
  // 세로 화면(폰 세로): 좁고 긴 방
  port: { w: 176, h: 248, spawn: { x: 88, y: 150 },
    objs: [
      { id: "gate", name: "워프 게이트", x: 88, y: 56, box: [-30, -14, 30, 4], reach: 34 },
      { id: "hall", name: "명예의 전당", x: 146, y: 102, box: [-16, -8, 16, 3], reach: 28 },
      { id: "altar", name: "점액 제단", x: 146, y: 150, box: [-12, -8, 12, 4], reach: 28 },
      { id: "pond", name: "슬라임 연못", x: 40, y: 126, box: [-26, -7, 26, 6], reach: 34 },
      { id: "cart", name: "떠돌이 상인", x: 136, y: 220, box: [-24, -7, 20, 4], reach: 30 },
    ],
    deco: [{ id: "tree", v: "autumn", x: 22, y: 40, box: [-5, -4, 5, 2] }, { id: "tree", v: "green", x: 28, y: 222, box: [-5, -4, 5, 2] }] },
};

// ── 판 밖 성장 ── 판이 끝나면 젤리(재화) 정산 → 점액 제단에서 영구 강화·스킬 해금. 도전 과제는 스킬·스킨·젤리 보상.
// 조건(test): run = 이번 판 결과, total = 누적. { k: 키, gte: 이상 } / { k, eq }. Unity: MetaDef + SaveData
export const META = {
  name: "젤리",
  earn: { kill: 0.12, boss: 20, clear: 60, absorbed: 0.4, minute: 1, elite: 0.24, fleeMul: 1 },   // 도망가도 전리품은 모두 정산(진행도만 잃음) · 50% · 분당 3→1, 줄인 만큼 보스 15→20 · 정예/엘리트 처치 = 일반의 약 3배(0.12+0.24)
  diffMul: { easy: 0.8, normal: 1, hard: 1.4 },
  startSkills: ["dash"],
  // 스킬 해금: 단계 보스를 처음 잡으면 그 단계의 unlock 스킬이 영구 해금(STAGES[].unlock). 그 판에서도 바로 사용 가능
  perks: [                                          // 영구 강화(단계별 비용) · 젤리 쓸 곳 = 기본 5종 + 특수 5종(합계 약 7,600젤리)
    { id: "hp",     name: "말랑 체력",     desc: "최대 하트 +1",                  cost: [60, 150, 320],           mod: { hp: 1 } },
    { id: "atk",    name: "단단한 점액",   desc: "공격력 +6%",                    cost: [50, 110, 200, 320, 480], mod: { atk: 0.06 } },
    { id: "dash2",  name: "미끄러운 발",   desc: "돌진 2회 충전(연속 돌진)",      cost: [200],                    mod: { dash: 1 } },   // 행동 변화형(구 이동 속도 +5%)
    { id: "stone",  name: "강화석 주머니", desc: "시작 강화석 +5",                cost: [30, 70, 120, 190],       mod: { stones: 5 } },
    { id: "goo",    name: "흡수 체질",     desc: "웅덩이 충전량 +20%",            cost: [60, 140, 260],           mod: { goo: 0.2 } },
    { id: "magnet", name: "끈끈한 혀",     desc: "강화석·웅덩이 끌어오는 범위 +15%", cost: [40, 90, 170],         mod: { magnet: 0.15 } },
    { id: "luck",   name: "반짝 행운",     desc: "희귀·영웅 카드 확률 +15%",      cost: [80, 180, 340],           mod: { luck: 0.15 } },
    { id: "boss",   name: "왕 사냥꾼",     desc: "보스에게 주는 피해 +10%",       cost: [70, 160, 300],           mod: { boss: 0.1 } },
    { id: "jelly",  name: "젤리 저금통",   desc: "판을 마칠 때 받는 젤리 10% 더 받기",               cost: [100, 220, 400],          mod: { jelly: 0.1 } },
    { id: "revive", name: "다시 말랑",     desc: "쓰러지면 한 번 하트 절반으로 부활", cost: [450],                mod: { revive: 1 } },
  ],
  achievements: [
    { id: "first",     name: "첫 걸음",       desc: "판 하나 끝내기",                 test: { total: { k: "runs", gte: 1 } },       reward: { jelly: 20 } },
    { id: "boss1",     name: "벌레 왕 퇴치",  desc: "3단계 왕딱정벌레 처치",          test: { run: { k: "bossKills", gte: 3 } },   reward: { jelly: 40 } },
    { id: "boss2",     name: "여왕의 몰락",   desc: "4단계 독침 여왕 처치",           test: { run: { k: "bossKills", gte: 4 } },   reward: { jelly: 60 } },
    { id: "clear",     name: "프리즘 정복",   desc: "프리즘 킹 처치(클리어)",          test: { run: { k: "clear", eq: true } },     reward: { skin: "mint", jelly: 100 } },
    { id: "absorb100", name: "웅덩이 미식가", desc: "웅덩이 누적 100개 흡수",          test: { total: { k: "absorbed", gte: 100 } }, reward: { jelly: 50 } },
    { id: "kill300",   name: "대청소",        desc: "한 판에 300마리 처치",            test: { run: { k: "kills", gte: 300 } },     reward: { skin: "sun" } },
    { id: "chain8",    name: "도미노",        desc: "연쇄 ×8 달성",                   test: { run: { k: "maxChain", gte: 8 } },    reward: { skin: "lilac" } },
    { id: "combo100",  name: "멈추지 않는 손", desc: "콤보 100 달성",                 test: { run: { k: "maxCombo", gte: 100 } },  reward: { jelly: 50 } },
    { id: "hard1",     name: "단단한 각오",   desc: "어려움에서 왕딱정벌레 처치",       test: { run: { k: "hardBoss", gte: 3 } },    reward: { jelly: 60 } },
  ],
  lockedSkins: ["sun", "lilac", "mint", "hero", "peach", "night", "lemon"],    // 과제·명예 보상 스킨 + 마나석 스킨(SKINS[].mana) · 나머지는 처음부터
  // 명예의 전당: 난이도별 첫 클리어 트로피(슬라임 색) → 보상. col = 트로피 [빛, 몸통] 팔레트 번호
  honors: [
    { id: "hero",       name: "용사",   diff: "hard",   desc: "어려움 난이도 첫 클리어", reward: "용사 슬라임 스킨(슬라임 연못)", col: [6, 4] },
    { id: "knight",     name: "기사",   diff: "normal", desc: "보통 난이도 첫 클리어",   reward: "영구 패시브: 포위당하면 기사가 나와 크게 휘두르기", col: [13, 14] },
    { id: "adventurer", name: "모험가", diff: "easy",   desc: "쉬움 난이도 첫 클리어",   reward: "치장: 밀짚모자(기본 슬라임 전용)", col: [12, 7] },
  ],
};

// 웨이브 단계: dur초마다 적 구성이 바뀌고 끝에 보스. 마지막 보스 처치 = 클리어. table: 가중치 w, from = 단계 안에서 등장 시작(초), pack = 대열
// Unity: StageDef(ScriptableObject) 배열
// unlock = 이 단계 보스를 처음 잡으면 영구 해금되는 스킬(보스 1 = 스킬 1). 초반은 짧게 → 새 기술이 빨리 열림
export const STAGES = [
  { name: "말랑 들판", dur: 75, boss: "bossBug", clearHeal: 2, unlock: "shot", spawnMul: 1.15, capMul: 0.85, softContact: true, maxAtk: 3,   // 동시 공격 3마리(초보 사망 대부분 = 벌레 여러 마리 동시 돌진)   // 첫 단계: 적이 천천히·적게 · 몸통 접촉은 밀치기만(예고된 공격만 아픔 → 예고 읽는 법을 배움)
    table: [{ kind: "bug", w: 10 }, { kind: "frog", from: 15, w: 2.2 }, { kind: "thief", from: 35, w: 1.4 }] },
  { name: "웅덩이 언덕", dur: 90, boss: "bossThief", clearHeal: 2, unlock: "devour", spawnMul: 1.0, capMul: 1.0,
    table: [{ kind: "bug", w: 10 }, { kind: "frog", w: 2 }, { kind: "thief", w: 1.8 }, { kind: "shroom", from: 15, w: 1.6 }, { kind: "spitter", from: 40, w: 1.4 }] },
  { name: "끈적 숲", dur: 110, boss: "boss1", clearHeal: 1, unlock: "glob", spawnMul: 0.75, capMul: 1.1, heartMul: 0.3, hit: 2, maxAtk: 6,   // 후반: 하트 드랍·맵 하트 줄임(처치가 많아 회복이 피해를 압도하던 문제)
    table: [{ kind: "bug", w: 9 }, { kind: "frog", w: 1.6 }, { kind: "shroom", w: 1.4 }, { kind: "thief", w: 1.5 }, { kind: "spitter", w: 2 }, { kind: "ant", from: 35, w: 1.4, pack: [4, 5] }] },
  { name: "끈적 늪", dur: 120, boss: "boss2", clearHeal: 0, unlock: "acid", spawnMul: 0.75, capMul: 1.1, maxAtk: 6, hit: 2, heartMul: 0.2,   // 4단계부터 맞으면 하트 2개
    table: [{ kind: "bug", w: 8 }, { kind: "frog", w: 1.4 }, { kind: "shroom", w: 1.6 }, { kind: "thief", w: 1.5 }, { kind: "spitter", w: 2.4 }, { kind: "ant", w: 1.6, pack: [4, 6] }] },
  { name: "산성 동굴", dur: 150, boss: "boss3", clearHeal: 0, unlock: "split", spawnMul: 0.72, capMul: 1.15, maxAtk: 6, hit: 2, heartMul: 0.15,
    table: [{ kind: "bug", w: 7 }, { kind: "thief", w: 1.5 }, { kind: "spitter", w: 2.2 }, { kind: "ant", w: 1.6, pack: [4, 6] }, { kind: "snail", from: 10, w: 1.5 }, { kind: "frog", w: 1.4 }, { kind: "shroom", w: 1.6 }] },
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
};

// 스킬: 슬롯 3칸(버튼 3개). 처음엔 1번 칸에 돌진만 장착, 어떤 스킬이든 교체 가능. lv 0~4 = 기본~4단계, 5 = 분기(A/B). 비용은 다음 단계로 올리는 강화석 수.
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
            inf: { touch: 4, cd: 0.5, burst: 24, dmg: 5, per: 1.2, cap: 12, chainN: 8, chainWin: 2.5, giant: { r: 70, dmg: 26 } },
            cond: { max: 5, slow: 0.12, hold: 1.4, dmg: 34, r: 30, aoe: 8 } },
    lv: ["가장 가까운 적에게 점액탄 · 적중 시 2초간 이동 속도 20% 감소", "적중한 적에게 점액이 묻음 · 점액 묻은 적이 죽으면 주변 적 2마리에게 튐",
         "점액 묻은 적은 3초 뒤 폭발 · 주변 피해 + 점액 확산", "적중 지점에 작은 점액 웅덩이(둔화·지속 피해)"],
    branch: { A: { name: "점액 재앙", desc: "감염: 닿은 적에게 전염 · 감염된 적이 죽으면 대폭발(감염 수만큼 강해짐) · 8연쇄면 거대 폭발" },
              B: { name: "점액 폭군", desc: "응축: 맞을수록 느려짐 · 5중첩이면 점액 구체에 가뒀다가 압축 폭발 + 주변 끌어당김" } } },
  devour: { name: "포식", icon: "icoDevour", color: 3, tag: "근접 처치·스택 회복",
    // 1마리만 삼키지만 주변(area) 적 모두에게 피해 · 시전 시 대상에게 짧게 돌진(lunge)
    grow: { per: 0.14, elite: 0.3, max: 1, hold: 4, decay: 0.12 },   // 삼킬 때마다 몸집 +14%(최대 2배) · 4초 안 먹으면 초당 12%씩 줄어듦
    base: { cd: 2.2, range: 26, area: { r: 34, dmg: 6 }, lunge: { d: 16, t: 0.08 }, need: 3, healCd: 8,   // 회복은 8초에 한 번(후반 처치 폭주 시 무한 회복 방지)
            eliteDmg: 25, cast: 0.3, spray: { r: 22, dmg: 3, slow: 1.5 }, sated: 3, shield: 5, aura: { r: 26, dps: 6 },
            spit: { max: 3, cd: 0.45, dmg: 14, speed: 190, r: 5, life: 0.9, boom: 16 } },   // 뱉기: 삼킨 적(최대 3)을 근처에 적이 없을 때 탄으로 되쏨
    lv: ["근처 일반 적 1마리에게 짧게 돌진해 삼킴 + 주변 적 모두 피해 · 3스택마다 하트 1 회복 · 삼킬 때마다 공격력 영구 +3% · 근처에 적이 없으면 삼킨 적을 뱉어 공격(최대 3)", "사거리·주변 피해 범위 증가 · 시전 중 피해 50% 감소", "포식 시 소화액: 주변 약한 피해 + 1.5초 둔화",
         "체력 20% 이하 엘리트도 포식(2스택)", "회복 시 3초 '포만감': 이동·공격 속도 증가"],
    branch: { A: { name: "폭식", desc: "회복 요구 2스택 · 포식 쿨타임 감소" },
              B: { name: "특수 소화", desc: "회복 시 5초 방어막 + 방사능 오라 지속 피해" } } },
  split: { name: "분열", icon: "icoSplit", color: 8, tag: "분열체 소환·물량",
    // 누르면 분열체(미니) n마리 소환 · 본체는 그대로 · 분열체는 적에게 돌진해 접촉 피해(본체 공격력 atk의 mul배) · 적 공격을 맞으면 소멸
    base: { cd: 3.5, dur: 7, n: 2, max: 3, atk: 10, mul: 0.3, hitCd: 0.6, speed: 120, ring: 12, born: 0.3,
            bond: { r: 26, rate: 1.5 }, latch: { dps: 3 }, boom: { r: 14, dmg: 5 }, rush: { at: 6, cd: 3, mul: 2 }, grow: 0.05, growCap: 1,
            twin: { max: 2, mul: 0.7, hp: 6, dur: 2, boom: { r: 34, dmg: 24 } } },
    lv: ["분열체 2마리 소환 · 가까운 적에게 돌진해 접촉 피해(본체 공격력 30%)", "분열체가 적을 처치하면 확률로 새 분열체 · 최대 4마리 · 지속시간 증가",
         "본체가 공격하면 분열체도 같은 대상을 공격 · 피해 40%", "분열체끼리 가까우면 공격 속도 증가 · 적에게 달라붙어 지속 피해 · 사라질 때 작은 폭발"],
    branch: { A: { name: "무한 증식", desc: "최대 8마리 · 처치 시 확률로 2마리 · 처치할수록 공격력 증가 · 6마리 이상이면 동시 돌진" },
              B: { name: "완전체 복제", desc: "최대 2마리 · 본체 스킬을 똑같이 복제해 사용 · 공격력·체력 대폭 증가 · 사라질 때 강력한 폭발" } } },
  glob: { name: "점액 폭탄", icon: "icoGlob", color: 9, tag: "시한 폭발·군중 제어",
    // 포물선 투척 → 착탄 후 fuse초 뒤 폭발 · 분기 A = 블랙홀 · B = 점액 군락(자폭 슬라임)
    base: { cd: 1.2, range: 160, fwd: 60, flight: 0.55, fuse: 1.5, r: 24, dmg: 12, slow: { t: 2, k: 0.65 },
            drops: { n: 4, d: 22, r: 8, dmg: 4 }, pool: { r: 18, life: 5, dps: 4, slow: 0.6 }, seek: { n: 3, speed: 80, life: 2.5, r: 12, dmg: 6 },
            hole: { r: 56, t: 3, pull: 70, dps: 4, boom: 26, per: 3, cap: 60, br: 52 },
            blob: { n: 3, max: 8, life: 9, speed: 75, r: 14, dmg: 9, again: 0.35 } },
    lv: ["착탄 1.5초 뒤 폭발 · 주변 피해 + 둔화", "폭발과 함께 점액 파편 4개가 사방으로 튀어 추가 피해",
         "폭발 지점에 5초간 점액 웅덩이(이동 속도 40% 감소·지속 피해)", "폭발 지점에서 작은 점액 폭탄 3개가 적을 추적해 폭발"],
    branch: { A: { name: "점액 블랙홀", desc: "폭발하면 소용돌이가 적을 끌어당기며 지속 피해 · 3초 뒤 흡수한 적 수만큼 강한 대폭발" },
              B: { name: "점액 군락", desc: "폭발 지점에서 작은 슬라임 3마리 탄생 · 적을 쫓아가 자폭 · 처치 시 확률로 증식(최대 8)" } } },
  acid: { name: "산성액", icon: "icoAcid", color: 6, tag: "부식·지속 피해·보스 공략",
    // 산성 = 지속 피해(본체 공격력 atk의 dotMul) + 방어력 감소(받는 피해 증가, 합계 최대 armMax)
    base: { cd: 1.1, speed: 140, life: 0.9, r: 3, atk: 10, hit: 3, dotMul: 0.4, dur: 3, arm: 0.15, armMax: 0.3,
            pop: { r: 16, mul: 0.5, gen: 2 }, pool: { r: 13, life: 5, stack: 3 },
            plague: { pool: 1.8, r: 20, cd: 0.6, boom: { r: 26, dmg: 12 }, chainN: 10, giant: { r: 70, dmg: 30 } },
            melt: { max: 6, arm: 0.05, dmg: 36, boss: 1.6, keep: 2 } },
    lv: ["전방으로 산성액 발사 · 적중한 적에게 피해 + 3초 지속 피해(본체 공격력 40%)", "산성에 걸린 적의 방어력 15% 감소 · 지속시간 +2초 · 다시 맞히면 갱신",
         "산성이 끝나면 작은 폭발 · 주변 적에게 산성 전염(지속 피해의 50%)", "산성액이 바닥에 5초간 고임 · 지대 안 적 지속 피해 + 방어력 감소 · 겹치면 피해 증가"],
    branch: { A: { name: "부식성 재앙", desc: "산성 지대 대폭 확대 · 주변에 자동 전염 · 산성 걸린 적이 죽으면 산성 폭발 · 10연쇄면 거대 폭발" },
              B: { name: "절대 용해", desc: "맞힐수록 산성 중첩(방어력 감소 증가, 최대 30%) · 최대 중첩이면 몸을 녹이는 폭발(보스 추가 피해)" } } },
  slam: { name: "내려찍기", icon: "icoSlam", color: 7, tag: "도약·충격파·마무리",
    // 웅크림(crouch) → 도약(air, 무적) → 착지 충격파. 착지 지점 = 가까운 적 쪽으로 최대 leap 도트
    base: { cd: 2.4, crouch: 0.16, air: 0.34, leap: 34, r: 24, dmg: 12,
            crack: { n: 4, len: 44, w: 6, dmg: 6 }, rocks: { n: 6, r: 7, dmg: 5, d: [18, 40] }, cross: { len: 84, speed: 170, every: 14, delay: 0.12, r: 11, dmg: 7 },
            doom: { max: 190, speed: 320, dmg: 18, boss: 2, lift: 0.7, quake: { t: 2.5, dps: 5 } },
            spike: { r: 10, dmg: 55, pin: 2.2, pop: { r: 26, dmg: 22 }, boss: { r: 34, dmg: 44 } } },
    lv: ["균열 강타: 도약 후 내려찍어 작은 충격파 · 주변 적 피해", "지진의 파동: 충격파 범위 증가 · 균열이 퍼져 경로의 적도 피해",
         "운석 낙하: 더 높이 도약 · 낙하 피해 증가 · 착지 지점에 바위 파편", "대지의 분노: 십자형 지진파 · 지나간 자리에 추가 폭발"],
    branch: { A: { name: "종말의 심판", desc: "화면 끝까지 퍼지는 거대 충격파 · 지나간 자리에 지진 지속 · 일반 몬스터는 공중으로 · 보스 추가 피해" },
              B: { name: "천공의 쐐기", desc: "거대 암석 기둥: 좁은 범위 큰 단일 피해 + 속박 · 속박된 적을 때리면 기둥 폭발 · 보스는 기둥이 부서지며 대폭발" } } },
};

// ── 판 안 무작위 선택(카드) ── 강화석이 cost[뽑은 횟수]만큼 모이면 카드 3장 중 1장. Unity: CardDef(ScriptableObject) + CardDraft
// kind: skill(장착 스킬 강화, 자동 생성) · passive(본체) · goo(웅덩이 색) · syn(시너지: req 충족 시에만 등장, 가중치 ×synergyMul)
// rarity 가중치로 뽑힘 · max = 이번 판 최대 횟수 · icon = 아틀라스 이름. 효과(fx)는 core.js applyCard에서 읽음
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
  skillRarity: ["common", "common", "rare", "rare", "epic"],   // 장착 스킬 Lv0→1 … Lv4→분기
  pool: [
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
    { id: "crown",    kind: "passive", rarity: "legend", max: 1, icon: "icoAtk",    name: "왕의 점액",   desc: "모든 피해 +35%",                         fx: { atk: 0.35 } },
    { id: "overclock",kind: "passive", rarity: "legend", max: 1, icon: "icoCd",     name: "폭주 반죽",   desc: "모든 쿨타임 30% 빨리 참",                 fx: { rate: 0.3 } },
    { id: "undying",  kind: "passive", rarity: "legend", max: 1, icon: "heart",     name: "불사의 젤리", desc: "쓰러지면 한 번 하트 절반으로 부활",       fx: { revive: 1 } },
    { id: "golden",   kind: "passive", rarity: "legend", max: 1, icon: "heart",     name: "황금 심장",   desc: "최대 하트 +2, 하트 모두 회복",            fx: { maxHp: 2, heal: 99 } },
    { id: "prismGoo", kind: "goo",     rarity: "legend", max: 1, icon: "drop@wild", name: "삼원색 폭주", desc: "세 색 게이지 즉시 가득 · 줄어드는 속도 절반", fx: { fillGoo: 1, decay: 0.5 } },
  ],
};

// 기준 그림: 팔레트 인덱스 그리드(16진 1글자 = 1도트, '.' = 투명). 광원은 왼쪽 위.
export const SPRITES = {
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
  // UI 아이콘 8×8 (스킬)
  icoShot:   ["........", "....1111", "...18891", ".D.19991", "D..19991", ".D.11991", "....1111", "........"],
  icoDevour: ["..1111..", ".133331.", "1C1C1C31", "11111131", "11111131", "1C1C1C31", ".133331.", "..1111.."],
  icoSplit:  ["........", ".111....", "18881...", "199911..", "11111881", "...19991", "...19991", "....1111"],
  icoGlob:   ["..1111..", ".188881.", "18899991", "18999991", "1999A9A1", "199AAAA1", ".1AAAA1.", "..1111.."],
  icoSlam:   ["..1111..", ".177771.", ".177771.", "..1771..", "..1771..", "11177111", "1CC11CC1", ".11..11."],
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
// need 이상인 색은 모든 스킬 피해에 효과가 붙음. 게이지는 서서히 줄어 계속 밟아야 유지. Unity: GooColorDef
export const GOO = {
  r: 9, max: 10, need: 5, decay: 0.12,        // 흡수 반경(도트) · 게이지 최대 · 발동 기준 · 초당 감소
  splatGain: { bug: 1, beetle: 2 },           // 웅덩이 1개당 충전량(엘리트 = 전 색 +2)
  spawn: { red: 1, blue: 1, yellow: 1 },      // 일반 적 색 비율
  colors: {
    red:    { name: "빨강", fx: "화상", pal: [3, 2],   burn: { dps: 3, t: 2 } },
    blue:   { name: "파랑", fx: "둔화", pal: [5, 4],   slow: { k: 0.55, t: 1.2 } },
    yellow: { name: "노랑", fx: "공속", pal: [17, 18], cdRate: 1.3 },
    wild:   { name: "보라", fx: "전체", pal: [14, 15] },          // 엘리트: 흡수 시 모든 색 충전
  },
  sprite: { red: {}, blue: { 3: 5, 2: 4 }, yellow: { 3: 17, 2: 18 } },   // 벌레 색 교체(원본 = 빨강)
};

// 연출(쥬스) 튜닝값 — 모든 수치 여기 한 곳. on = 디버그 키(1~7)로 하나씩 끄고 켜기. Unity: FeelSettings + JuiceManager
export const JUICE = {
  spring: { k: 420, d: 16 },
  dashStretch: 0.45, landSquash: 0.3, hopH: 2, hopRate: 11, gulp: 9,
  ghostEvery: 2,
  priority: { kill: 3, dash: 2, hit: 1 },                                    // 한 프레임에 몰리면 가장 높은 단계만 연출
  hitstop:  { on: false, key: "1", name: "히트 스톱", hit: 0.04, dash: 0.08, kill: 0.1, max: 0.12, hitGap: 0.12, killGap: 0.3,   // 간격: 연사·연쇄 처치 때 계속 멈추지 않게
              noStop: { glob: 1, crit: 1, acid: 1, pool: 1, burn: 1, chain: 1, aura: 1, spit: 1, split: 1, burnboom: 1, pop: 1, acidPop: 1, blob: 1, slam: 1 } },                    // 광역·지속 피해 처치는 스톱 없음(폭탄 렉 체감 방지)
  flash:    { on: true, key: "2", name: "흰 번쩍임", dur: 0.06, color: 12, blinks: 2, blinkStep: 0.06, invRing: 13 },
  knockback:{ on: true, key: "3", name: "넉백", dur: 0.1, px: { shot: 4, dash: 12, glob: 6, crit: 6, king: 10, knight: 46, chain: 6, split: 2, devour: 4, spit: 8, default: 4 } },
  sound:    { on: true, key: "4", name: "효과음 피치·합치기", pitch: 0.08, merge: 0.05 },
  shake:    { on: true, key: "5", name: "화면 흔들림", dash: [2, 0.1], kill: [3, 0.15], hurt: [4, 0.2], elite: [4, 0.25], big: [2, 0.12], dead: [5, 0.3], boss: [5, 0.45], bossSlam: [3, 0.2] },
  debris:   { on: true, key: "6", name: "파편·숫자", n: [4, 6], size: 2, life: 0.3, speed: 70, merge: 0.35 },
  killFx:   { on: true, key: "7", name: "쇼크웨이브·슬로", ring: 10, ringBig: 30, bossDie: { t: 0.8, k: 0.25 }, slow: { t: 0.3, k: 0.3 }, perfect: { t: 0.35, k: 0.3 }, multi: { t: 0.25, k: 0.3 } },
};
