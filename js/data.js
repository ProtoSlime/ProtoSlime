// 데이터 전용 모듈 (Unity: ScriptableObject / JSON 임포트 대상). 로직·렌더 코드 없음.
// 고정 팔레트(16색 + 추가 1색)(채도 높인 캔디 톤). 1 = 외곽선(짙은 자두). 이 밖의 색은 아틀라스 생성 단계에서 차단.
//          0 투명     1 외곽선   2 베리     3 딸기     4 파랑     5 하늘     6 아쿠아   7 해바라기(모래)
const BG_PALETTE = ["#00000000","#3b2d4f","#8a3f6b","#ff6b8b","#4a6fd8","#5ea8ff","#7fe7f2","#ffd97a",
//  8 라임     9 그린     10 틸      11 라벤더  12 크림    13 라일락  14 보라     15 보라회색
  "#b6f37a","#55d27a","#2fa79a","#9a7fd6","#fff7ec","#e8d8f5","#c2a8e0","#7a64a8",
//  16 민트잎(나무 하이라이트: 라임 바닥과 구분) — 코드 그림 전용, 스프라이트 문자열(0~f)에선 미사용
  "#8ff0c0",
//  17 금빛(노랑 적 몸) 18 호박(노랑 적 그늘) — 모래 바닥(7)과 구분되는 진한 노랑
  "#ffb02e", "#c9772a"];

export const CFG = {
  tick: 1 / 60,
  tile: 16,
  view: { minDots: 190 },        // 화면 짧은 변에 최소 이만큼 도트가 보이도록 정수 배율 결정(가로·세로 공통)
  camera: { dead: 0.14, follow: 7 },   // 중앙 데드존(화면 짧은 변 비율) · 벗어나면 따라가는 속도
  player: { hp: 6, r: 6, speed: 66, accel: 900, decel: 700, turnMul: 1.6,
            dashSpeed: 240, dashTime: 0.18, dashCarry: 1.25, buffer: 0.15, iframes: 1.2, counterMul: 2 },
  chain: { minSpeed: 60, keep: 0.6, dmg: 3, r: 9 },          // 넉백으로 미끄러진 적이 다른 적과 부딪히면 연쇄 피해
  spawn: { r: 230, despawn: 420, every: 2.0, minEvery: 0.38, ramp: 0.007, cap: 28, capPerMin: 7, hpRamp: 150,   // 적 체력 ×(1 + (t/150)²): 초반은 거의 그대로, 2분 반 뒤 2배, 5분 뒤 5배
          
           groupChance: 0.2, group: [3, 4], eliteEvery: 45, lungeAfter: 55 },
  targetRange: 150,                                        // 화면 정보가 없을 때(봇) 자동 타겟 거리
  items: { heartDrop: 0.02, cell: 12, cellChance: 0.25 },  // 하트: 적 드랍 확률 · 맵 배치(12×12칸 구역마다 25%)
  stoneMagnet: 40,
  slotUnlock: [0, 20, 60],
  feel: { dashIframes: 0.1, armorIframes: 0.4, stagger: 0.4, comboWindow: 2.5, comboMarks: [10, 25, 50, 100, 200],
          multiWindow: 0.4, multiMin: 3, slowmo: 0.35, slowK: 0.3, perfectR: 6 },   // 컨트롤 체감 보정(조준 보정·퍼펙트 회피·슬로모션·콤보)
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
};
export const SLIME_BASE = BG_PALETTE.length;                          // 슬라임 팔레트 시작 인덱스
Object.values(SKINS).forEach((K, i) => { const b = SLIME_BASE + i * 3; K.idx = [b, b + 1, b + 2]; K.map = { 8: b, 9: b + 1, 10: b + 2 }; });
export const PALETTE = [...BG_PALETTE, ...Object.values(SKINS).flatMap(K => K.cols)];
// 로비: 무한 확장 없는 작은 네모 숲 공간(도트). 오브젝트는 E키(모바일 버튼)로 상호작용
export const LOBBY = {
  w: 256, h: 192, spawn: { x: 128, y: 156 },
  objs: [
    { id: "gate", name: "워프 게이트", x: 128, y: 52, box: [-30, -14, 30, 4], reach: 34 },
    { id: "wardrobe", name: "옷장 나무", x: 54, y: 118, box: [-12, -8, 12, 4], reach: 28 },
  ],
};

// 적: 고정 HP. tier normal = 포식 가능, elite = 포식 시 큰 피해만(3강 이상 + 20% 이하면 처치)
export const ENEMIES = {
  bug:    { sprite: "bug", hp: 8, r: 4, speed: 28, contact: 1, atkCd: 1.0, tier: "normal", claim: 1, stone: 0.3,
            lunge: { range: 30, tele: 0.5, time: 0.3, speed: 120, rest: 0.8 } },
  beetle: { sprite: "beetle", hp: 70, r: 7, speed: 17, contact: 1, atkCd: 1.0, tier: "elite", claim: 2, stone: 1, stoneN: 4,
            lunge: { range: 40, tele: 0.8, time: 0.45, speed: 110, rest: 1.2 } },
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
  shot: { name: "점액탄", icon: "icoShot", color: 9, tag: "원거리 연사·관통",
    base: { cd: 0.6, speed: 150, dmg: 4, r: 2, life: 0.9, pierce: 0, pierceMul: 0.7, n: 1, spread: 0.26, range: 140,
            boom: { r: 12, mul: 0.5, slow: 1 } },
    lv: ["가장 가까운 적에게 점액 방울 발사", "발사 속도·탄속 증가", "1회 관통(두 번째 적 70%)", "3발 부채꼴 발사", "적중·사거리 끝에서 작게 폭발 + 1초 둔화"],
    branch: { A: { name: "기관총 모드", desc: "연사력 폭증·무제한 관통, 탄 데미지·크기 감소" },
              B: { name: "거대 점액포", desc: "연사력 감소, 거대 탄이 경로의 모든 적을 밀치며 큰 피해" } } },
  devour: { name: "포식", icon: "icoDevour", color: 3, tag: "근접 처치·스택 회복",
    base: { cd: 2.2, range: 14, need: 3, eliteDmg: 25, cast: 0.3, spray: { r: 22, dmg: 3, slow: 1.5 }, sated: 3, shield: 5, aura: { r: 26, dps: 6 },
            spit: { max: 3, cd: 0.45, dmg: 14, speed: 190, r: 5, life: 0.9, boom: 16 } },   // 뱉기: 삼킨 적(최대 3)을 근처에 적이 없을 때 탄으로 되쏨
    lv: ["근처 일반 적 1마리 즉시 삼킴 · 3스택마다 하트 1 회복 · 삼킬 때마다 공격력 영구 +3% · 근처에 적이 없으면 삼킨 적을 뱉어 공격(최대 3)", "사거리 증가 · 시전 중 피해 50% 감소", "포식 시 소화액: 주변 약한 피해 + 1.5초 둔화",
         "체력 20% 이하 엘리트도 포식(2스택)", "회복 시 3초 '포만감': 이동·공격 속도 증가"],
    branch: { A: { name: "폭식", desc: "회복 요구 2스택 · 포식 쿨타임 감소" },
              B: { name: "특수 소화", desc: "회복 시 5초 방어막 + 방사능 오라 지속 피해" } } },
  split: { name: "분열", icon: "icoSplit", color: 8, tag: "고기방패·견제",
    // 누르면 본체가 사라지고 미니 슬라임 n마리로 분열. 적 공격은 미니가 대신 1대씩 맞고 소멸. 시간이 끝나거나 전멸하면 다시 합체
    base: { cd: 10, dur: 6, n: [2, 4, 6, 8, 10], max: 10, ring: 10, speed: 130,
            shot: { cd: 0.9, speed: 140, dmg: 1, r: 1, life: 0.7, slow: 0.5, slowK: 0.85 },   // 점액탄(4)보다 현저히 약함 · 미약한 둔화
            boom: { r: 12, dmg: 3 }, king: { hp: 12, r: 10, slam: { r: 26, dmg: 10, cd: 1.5 }, respawn: 8 } },
    lv: ["본체가 미니 슬라임 2마리로 분열(6초) · 적 공격을 1대씩 대신 맞는 고기방패 · 약한 점액탄(미약한 둔화)", "분열 4마리", "분열 6마리 · 미니가 소멸할 때 작은 폭발",
         "분열 8마리 · 미니 점액탄 연사 증가", "분열 10마리 · 분열 시간 +3초"],
    branch: { A: { name: "군단화", desc: "분열 시간 2배 · 미니 점액탄 2회 관통" },
              B: { name: "변이 융합", desc: "분열 대신 거대 킹 슬라임 동료: 어그로 + 광역 내려찍기" } } },
  glob: { name: "점액질 폭탄", icon: "icoGlob", color: 9, tag: "광역 폭발·군중 제어",
    // 기본 쿨타임 = 점액탄(0.6초)의 1.5배
    base: { cd: 0.9, range: 160, fwd: 60, flight: 0.6, r: 22, dmg: 10, slow: { t: 2, k: 0.7 }, drops: { n: 4, d: 20, r: 7, dmg: 3 },
            core: 0.4, root: 1, crit: 1.5, fan: 0.35, pull: 140 },
    lv: ["전방 목표 지점에 묵직한 점액 덩어리를 포물선 투척 · 넓은 범위 폭발", "폭발 범위 +25% · 휘말린 적 2초간 30% 둔화",
         "착탄 시 사방으로 작은 점액 방울 4개", "폭발 중심부의 적은 1초 '속박'(이동·공격 불가)", "둔화·속박 상태의 적에게 치명타 1.5배"],
    branch: { A: { name: "집속탄", desc: "한 번에 3발 부채꼴 투척 (탄당 피해 소폭 감소)" },
              B: { name: "메가톤 점액탄", desc: "거대 투사체 · 범위와 피해 2배 · 폭발 지점으로 강하게 끌어당김 · 쿨타임 소폭 증가" } } },
  acid: { name: "산성액", icon: "icoAcid", color: 6, tag: "장판·투척",
    base: { cd: 2.6, range: 120, every: 12, trail: { r: 5, life: 2.2 }, bomb: { r: 16, dmg: 8, flight: 0.5 }, pool: { r: 12, life: 3 }, dps: 3.5,
            vuln: 1.2, drops: { n: 6, r: 30, dmg: 3 } },
    lv: ["이동 경로에 산성 장판(지속 피해) + 주기적 산성 폭탄 투척", "장판 지속시간·크기 증가", "장판 위 적이 받는 피해 20% 증가",
         "폭탄 2연속 + 착탄 시 산성 방울 튐", "장판 위에서 죽은 적 자리에 새 장판(연쇄 확장)"],
    branch: { A: { name: "맹독성 부식", desc: "장판 피해·주기 대폭 증가 + 강한 둔화" },
              B: { name: "산성 유탄 발사기", desc: "투척 주기 대폭 단축·사거리 증가, 직격 시 큰 폭발" } } },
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
  mini: ["..1111..", ".188881.", "18999991", "19191991", "199999A1", "19999AA1", ".111111.", "........"],
  bug0: ["..2222..",".2C3332.","2C313132","23333332",".233322.","2.2..2.2","........","........"],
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
  uiGear:  ["...11...", ".1.EE.1.", "..1EE1..", "1EE11EE1", "1EE11EE1", "..1EE1..", ".1.EE.1.", "...11..."],
  uiClose: ["1......1", ".1....1.", "..1..1..", "...11...", "...11...", "..1..1..", ".1....1.", "1......1"],
  uiSound: ["...1....", "..11..1.", "1111.1..", "1CC1.1.1", "1CC1.1.1", "1111.1..", "..11..1.", "...1...."],
  uiMute:  ["...1....", "..11....", "1111.1.1", "1CC1..1.", "1CC1..1.", "1111.1.1", "..11....", "...1...."],
  uiPlus:  ["........", "...11...", "...11...", ".111111.", ".111111.", "...11...", "...11...", "........"],
  uiKey:   ["........", ".111111.", "1CCCCCC1", "1C1CC1C1", "1CCCCCC1", "1C1111C1", "1CCCCCC1", ".111111."],
  uiPhone: ["..1111..", ".1CCCC1.", ".1C55C1.", ".1C55C1.", ".1C55C1.", ".1CCCC1.", ".1C11C1.", "..1111.."],
  heart: [".11...11.", "1331.1331", "13C333331", "133333321", ".1333321.", "..13321..", "...121...", "....1...."],   // 외곽선 = 게임 외곽선색
  // UI 아이콘 8×8 (스킬)
  icoShot:   ["........", "....1111", "...18891", ".D.19991", "D..19991", ".D.11991", "....1111", "........"],
  icoDevour: ["..1111..", ".133331.", "1C1C1C31", "11111131", "11111131", "1C1C1C31", ".133331.", "..1111.."],
  icoSplit:  ["........", ".111....", "18881...", "199911..", "11111881", "...19991", "...19991", "....1111"],
  icoGlob:   ["..1111..", ".188881.", "18899991", "18999991", "1999A9A1", "199AAAA1", ".1AAAA1.", "..1111.."],
  icoAcid:   ["...1....", "..161...", "..161...", ".16661..", "1665561.", "1655551.", ".15551..", "..111..."],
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
  hitstop:  { on: true, key: "1", name: "히트 스톱", hit: 0.04, dash: 0.08, kill: 0.1, max: 0.12, hitGap: 0.12 },   // hitGap: 연사 시 일반 타격 스톱 최소 간격
  flash:    { on: true, key: "2", name: "흰 번쩍임", dur: 0.06, color: 12, blinks: 2, blinkStep: 0.06, invRing: 13 },
  knockback:{ on: true, key: "3", name: "넉백", dur: 0.1, px: { shot: 4, dash: 12, glob: 6, crit: 6, king: 10, chain: 6, split: 2, devour: 4, spit: 8, default: 4 } },
  sound:    { on: true, key: "4", name: "효과음 피치·합치기", pitch: 0.08, merge: 0.05 },
  shake:    { on: true, key: "5", name: "화면 흔들림", dash: [2, 0.1], kill: [3, 0.15], hurt: [4, 0.2], elite: [4, 0.25], big: [2, 0.12], dead: [5, 0.3] },
  debris:   { on: true, key: "6", name: "파편·숫자", n: [4, 6], size: 2, life: 0.3, speed: 70, merge: 0.35 },
  killFx:   { on: true, key: "7", name: "쇼크웨이브·슬로", ring: 10, ringBig: 30, slow: { t: 0.3, k: 0.3 }, perfect: { t: 0.35, k: 0.3 }, multi: { t: 0.25, k: 0.3 } },
};
