import {exploreStep,bountyKill,clearSites,siteHit} from "./explore.js";
import {COMBAT_FEEL as FEEL,ELEMENTS as CAP_ELEMENTS,SKINS as SKIN_DEFS,TIER113,SCALE113,ELEMENT_CONCEPT113 as EC} from "./data.js";
import {bossStep,bossChoice,bossRest} from "./bosses.js";
import {setX122,xShot,xMobZones,inWedge,xStart} from "./x122.js";
import {X122,BOSS_FORM} from "./data.js";
import {setBossMode,bmShot,bmStep} from "./bossmode.js";
import {grantStones,pullPickup,oreOverlap,separatePlant} from "./resources.js";
import {EVOLUTION99 as E99,STYLE96,PAIRS96,BUILD_CARDS,BUILD_RULES as BR,BOSS_COMBAT as BC,SIGNATURES,EXTRA_ATTACKS,CREATURE_MOVES as MOVES,REBOOT,SANCTUARY,BOSS_DEFS,TACTICAL_WAVES as TW,PICKUP_TUNING as PICK} from "./data.js";
import {eliteAttack,eliteStep} from "./elite.js";
// 순수 게임 로직: DOM·렌더 의존 없음. 같은 seed + 같은 입력 → 같은 결과 (Unity C# 1:1 포팅 대상).
// 오픈월드(무한 맵) · 적 고정 HP · 기술 칸 3칸(버튼 3개, 처음엔 돌진) · 강화석으로 강화 · 처치 자리에 적 색 웅덩이
import * as El from "./elements.js";
import { FOREST_HUB, ELEMENT_BEHAVIOR, CARD_RECOMMEND_RARITY, ELITE_SPAWN_KINDS, ULTIMATE_CONFIG as UC, SKILL_DEFS, SKILL_BRANCHES, CFG, ENEMIES, SKILLS, SKILL_COST, SLOT_N, DIFFS, LOBBY, LOBBY_V2, GOO, JUICE, STAGES, CARDS, MANA, TRAIL, META, BIOMES, SPECIES, FORK, MODES, STAGE_EVENTS } from "./data.js";
// (0.6) 바이옴 장애물: 격자 칸마다 결정적 해시로 0~1개 → 화면(render)과 충돌이 같은 위치를 씀
const ohash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const biomeOf = stage => BIOMES[(STAGES[stage] || STAGES[0]).biome || "meadow"];
const obstC = {};                                                    // (0.8) 바이옴별·칸별 결과 캐시(같은 칸을 매 스텝 9번씩 해시하지 않게) · 키 = 칸 좌표를 겹치지 않는 정수로
export function obstAt(B, cx, cy) {
  const O = B && B.obst; if (!O) return null;
  const M = obstC[O.kind] || (obstC[O.kind] = new Map()), key = (cx + 32768) * 65536 + (cy + 32768); let v = M.get(key);
  if (v === undefined) { if (M.size > 4000) M.clear(); v = obstAt0(O, cx, cy); M.set(key, v); }
  return v;
}
function obstAt0(O, cx, cy) {
  if (ohash(cx, cy, 1) >= O.chance) return null;
  const x = cx * O.cell + 8 + Math.floor(ohash(cx, cy, 2) * (O.cell - 16)), y = cy * O.cell + 8 + Math.floor(ohash(cx, cy, 3) * (O.cell - 16));
  return Math.hypot(x, y) < O.safe ? null : { x, y, r: O.r };          // 원점(첫 출발 자리) 근처는 비움
}
function placeOre(s,o){
  const B=biomeOf(s.el?(s.el.field==="rainforest"?2:0):s.stage);
  if(B.obst){
    const size=B.obst.cell;
    const free=(x,y)=>{
      const gx=Math.floor(x/size),gy=Math.floor(y/size),pos={x,y};
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        const q=obstAt(B,gx+i,gy+j);
        if(q&&oreOverlap(pos,q.x,q.y,9,15,4))return false;
      }
      if(s.forage?.chests.some(c=>c.cache111&&Math.hypot(c.x-x,c.y-y)<32))return false;
      return !s.ores.some(other=>other!==o&&oreOverlap(other,x,y,15,21,6));
    };
    if(!free(o.x,o.y)){
      search:for(let ring=1;ring<=10;ring++)for(let i=0;i<8;i++){
        const a=i*Math.PI/4,x=o.x+Math.cos(a)*ring*16,y=o.y+Math.sin(a)*ring*16;
        if(free(x,y)){o.x=x;o.y=y;break search;}
      }
    }
  }
}
function obstPush(s, o, r) {                                          // 몸(원)이 장애물(원, 발밑 기준)과 겹치면 밖으로 밀어냄
  const B = biomeOf(s.el ? (s.el.field==="rainforest"?2:0) : s.stage), O = B.obst; if (!O) return;
  const cx = Math.floor(o.x / O.cell), cy = Math.floor(o.y / O.cell);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const q = obstAt(B, cx + i, cy + j); if (!q) continue;
    const dx = o.x - q.x, dy = o.y - (q.y - 2), d = Math.hypot(dx, dy) || 0.01, m = q.r + r * 0.6;
    if (d < m) { o.x = q.x + dx / d * m; o.y = q.y - 2 + dy / d * m; }
  }
}
const CURSE_BOOM = META.curseBoom;
import { forageInit, forageStep } from "./forage.js";
const CURSE0 = { enHp: 0, hearts: 0, spawn: 0, bossHp: 0, bossSpd: 0, pool: 0, cardCost: 0, boom: 0 };   // 저주 없음 = 기존과 동일

const P = CFG.player, T = CFG.tile, SPN = CFG.spawn, FE = CFG.feel;
const rand = s => { // mulberry32, 상태는 s.rs
  let t = (s.rs = (s.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 격자(16도트 칸)에서 (x,y) 주변 반경 R 안 칸의 적 목록(정확한 거리 검사는 호출한 쪽에서)
const GN = [];
function gridNear(G, x, y, R) {
  GN.length = 0; const c = Math.ceil(R / 16), cx = x >> 4, cy = y >> 4;
  for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) { const a = G.get((((cx + i) & 0xffff) * 65536) + ((cy + j) & 0xffff)); if (a) for (const o of a) GN.push(o); }
  return GN.slice();
}
const say = (s, x, y, msg, c = "#fff7ec") => s.ev.push({ type: "text", x, y, msg, c });
export const tileKey = (tx, ty) => tx * 100003 + ty;          // 맵 구역 키 (Unity: Vector2Int)

export function createGame(seed = 1, opt = {}) {
  const s = {
    rs: seed | 0, t: 0, mode: "play", nid: 1,
    p: { x: 8, y: 8, vx: 0, vy: 0, fx: 1, fy: 0, dx: 1, dy: 0, hp: P.hp, max: P.hp, inv: 0, dashT: 0, buf: 0, bax: 0, bay: 0,
         hitIds: [], flash: 0, size: 1, castT: 0, satedT: 0, shieldT: 0, auraT: 0, auraAcc: 0, trailAcc: 0 },
    en: [], shots: [], bombs: [], pools: [], minis: [], king: null, kingCd: 0, drops: [], items: [], gen: new Set(), ores: [], mana: [], manaGot: 0, atkN: 0,
    splats: [], view: null, dashCh: 1, globs: [], splitT: 0, gbombs: [], seeks: [], holes: [], blobs: [], cracks: [], rocks: [], qwaves: [], qbooms: [], doom: null, quake: null, pillars: [], later: [], splitGrow: 0, atkMul: 1, freeStones: !!opt.freeStones,
    stones: 0, slots: Array(SLOT_N).fill(null), slotOpen: 1, preset: opt.preset || ["dash", null, null], lv: {}, branch: {}, cd: {}, stacks: 0, acidAcc: 0,
    spawnT: 1.5, eliteT: SPN.eliteEvery, spawnR: opt.spawnR || SPN.r, ev: [],
    diff: DIFFS[opt.diff] ? opt.diff : "normal", combo: 0, comboT: 0, comboMark: 0, recent: [], skin: opt.skin || "base",
    stats: { kills: 0, eats: 0, hurt: 0, stones: 0, maxChain: 0, absorbed: 0 },
    goo: { red: 0, blue: 0, yellow: 0 }, belly: [], eshots: [], epools: [],   // 적 탄 · 적 독 장판
    event: opt.mode === "boss" ? "boss" : null,   // (1.22) 이벤트: 규칙은 일반 모드 그대로 + 플레이어만 보스
    gm: CFG.modes && MODES[opt.mode] && opt.mode !== "boss" ? opt.mode : "normal", loop: 0,       // (0.9) 모드 · 무한 모드 바퀴 수
    stage: 0, stageT: 0, boss: null, bossKills: 0,                         // 웨이브 단계 · 현재 보스 id
    unlocked: opt.unlocked || null,                                        // 판 밖에서 해금한 기술(null = 전부: 봇·개발용)
    mods: { hp: 0, atk: 0, spd: 0, stones: 0, goo: 0, magnet: 0, luck: 0, boss: 0, revive: 0, dash: 0, dashLen: 0, dashLand: 0, chainUp: 0, dashPool: 0, inv: 0, heartFind: 0, tmpLong: 0, magnetX: 0, ...(opt.mods || {}) },   // 영구 강화 보정
    cards: {}, picks: 0, offer: null, newSkills: [], booms: [],            // 판 안 카드: 뽑은 횟수 · 현재 제시된 3장 · 이번 판 새로 해금한 기술
    cm: { spd: 0, atk: 0, rate: 0, magnet: 0, burn: 0, chill: 0, haste: 0, need: 0, decay: 0, goo: 0, burnBoom: 0, shatter: 0, zap: 0, rainbow: 0, tasty: 0, splash: 0 },   // 카드 누적 효과
  };
  if (s.unlocked) s.unlocked = [...s.unlocked];
  s.species = CFG.species && SPECIES[opt.species] ? opt.species : "base"; const SPC = s.spc = SPECIES[s.species];   // (0.7) 시작 슬라임 규칙
  if (SPC.start && s.unlocked) s.unlocked[0] = SPC.start;               // 먹보: 시작 기술 고정
  if (SPC.extra && s.unlocked && !s.unlocked.includes(SPC.extra)) s.unlocked.push(SPC.extra);   // 쌍둥이: 기술 하나 더
  for (const k in SKILLS) { s.lv[k] = 0; s.cd[k] = 0.6; }
  // 판 시작: 로비에서 고른 기술 1개만(unlocked = [시작 기술]). 보스를 잡을 때마다 기술 1개씩 추가 → 칸 = 가진 기술 수(최대 3)
  // unlocked 미지정(null) = 개발용: 전 기술 · 칸 3개
  s.owned = opt.owned || null;
  s.feat = { goo: true, ...(opt.features || {}) };                       // 처음 몇 판은 기능을 하나씩(goo = 웅덩이 색)                                            // 영구 해금 목록(처음 잡은 보스의 기술을 영구 해금할 때 비교)
  s.preset = s.preset.map(id => (id && canUse(s, id) ? id : null));
  s.slots[0] = s.unlocked ? s.unlocked[0] : s.preset[0] || "dash";
  s.slotOpen = s.unlocked ? Math.min(SLOT_N, s.unlocked.length) : SLOT_N;
  if (!s.unlocked) s.preset.forEach((id, i) => { if (i && id && !s.slots.includes(id)) s.slots[i] = id; });
  else s.unlocked.forEach((id, i) => { if (i && i < s.slotOpen) s.slots[i] = id; });
  s.curse = { ...CURSE0, ...((opt.curse && opt.curse.fx) || {}) }; s.cursePt = (opt.curse && opt.curse.pt) || 0;   // 저주(공명 제단)
  const D = DIFFS[s.diff], M = s.mods; s.p.max = s.p.hp = Math.max(1, Math.min(CFG.items.maxHearts, P.hp + D.hearts + M.hp) - s.curse.hearts); s.eliteT = D.elite;
  if (M.dash) s.dashCh = 2;                                          // 돌진 2회 충전: 시작부터 2회
  if (SPC.hearts) s.p.max = s.p.hp = Math.max(1, Math.ceil(s.p.max * SPC.hearts));   // 늪: 하트 절반
  if (SPC.heartsAdd) s.p.max = s.p.hp = Math.max(1, s.p.max + SPC.heartsAdd);   // 먹보: 하트 -2
  s.atkMul = (1 + M.atk) * (1 + (SPC.atk || 0)); s.stones = M.stones; s.cm.magnet += M.magnet; s.revives = M.revive;
  if (M.magnetX) s.cm.magnet = (1 + s.cm.magnet) * 2 - 1; s.trail = [];   // 점액 나무: 거대한 혀(범위 2배) · 점액 발자국
  s.mineK = opt.unlocks && opt.unlocks.includes("pick2") ? 2 : 1; s.manaMagnet = !!(opt.unlocks && opt.unlocks.includes("magnet")) || !!M.magnetX;   // 마나석 해금
  s.knight = !!opt.knight; s.knightCd = 3; s.hat = opt.hat || null;   // 명예 보상: 기사 패시브 · 치장                    // 지난 판 프리셋 이어쓰기(열린 칸만)
  if (s.gm === "rush") s.stones += MODES.rush.stones;                 // 보스 러시: 시작 강화석(카드 몇 장)
  s.ev.length = 0;
  if (opt.elements !== false) El.init(s,rand);
  if(s.el&&CFG.manualUpgrades)s.cardProgress=s.stones;
  forageInit(s, seed);                                                // 필드 파밍(상자·식물) — 전용 난수
  return s;
}

// ---------- 기술 관리 (UI 팝업에서 호출) ----------
export function restoreElements(s) {
  for(const q of s.splats||[])if(q.bossPool&&!q.affinity){
    const center=s.splats.find(c=>c.t===q.t&&BOSS_DEFS[c.kind]);
    q.affinity=BOSS_DEFS[center?.kind]?.affinity;
  }
  if(s.el && s.stage>=3){s.stage=2;s.stageT=0;s.boss=null;s.en=s.en.filter(e=>ENEMIES[e.kind].tier!=="boss");s.eshots=[];s.epools=[];}
  if(s.el && s.en.some(e=>["boss3","bossBug"].includes(e.kind))){s.en=s.en.filter(e=>!["boss3","bossBug"].includes(e.kind));s.boss=null;s.eshots=[];s.epools=[];}
  El.init(s,rand,true);
  if(s.offer?.[0]?.kind==="evolve"){
    s.offer=null;
    offer99(s);
  }
  if(s.el&&CFG.manualUpgrades)s.cardProgress=Math.max(0,Number.isFinite(s.cardProgress)?s.cardProgress:s.stones||0);
  else if(s.el&&Number.isFinite(s.cardProgress)){s.stones=Math.max(0,Math.min(s.stones||0,s.cardProgress));delete s.cardProgress;}   // (1.13) 예전 저장: 카드 진행도를 강화석 하나로 합침(쌓인 강화석이 카드로 쏟아지지 않게)
  if(!CFG.goldenSlime)s.en=s.en.filter(e=>e.kind!=="gslime");
}
export const has = (s, id) => s.slots.includes(id);
export const canUse = (s, id) => !s.unlocked || s.unlocked.includes(id) || !!(s.owned && s.owned.includes(id));   // 한 번 영구 해금한 기술은 판 중에도 강화 창에서 교체 가능
export function equip(s, slot, id) {
  if (s.el) return false;
  if (slot >= s.slotOpen || !canUse(s, id)) return false;   // 잠긴 칸 · 해금 안 된 기술
  const at = s.slots.indexOf(id);
  if (at >= 0) s.slots[at] = s.slots[slot];          // 이미 다른 칸에 있으면 자리 교환
  s.slots[slot] = id; s.cd[id] = Math.max(s.cd[id], 0.4);
  s.preset = [...s.slots];
  s.ev.push({ type: "equip", id, slot });
  return true;
}
export const unequip = (s, slot) => { if (s.el) return; s.slots[slot] = null; s.preset = [...s.slots]; };
const brAt = id => SKILLS[id].lv.length - 1;                      // 분기(최종 진화) 레벨: 5단계 트리 = 3 · 6단계(돌진·포식) = 4
export const skillMax = id => brAt(id) + 1;
export const upgradeCost = (s, id) => (s.lv[id] > brAt(id) ? null : SKILL_COST[s.lv[id]]);
export function upgrade(s, id, branch) {
  if (s.el) return false;
  const c = upgradeCost(s, id);
  if (c == null || (!s.freeStones && s.stones < c)) return false;   // 개발자 옵션: 강화석 무제한
  if (s.lv[id] === brAt(id)) { if (!SKILLS[id].branch[branch]) return false; s.branch[id] = branch; }
  if (!s.freeStones) s.stones -= c;
  s.lv[id]++;
  s.ev.push({ type: "upgrade", id, lv: s.lv[id] });
  return true;
}

// ---------- 기술 수치 (레벨·분기 반영) ----------
function dashP(s) {
  if (s.el) return {...SKILLS.dash.base, cd:El.cooldown(s,"dash"),charges:s.mods.dash?2:1,armor:s.lv.dash>=SKILL_DEFS.dash.armorLevel,wave:null};
  const l = s.lv.dash, br = s.branch.dash, o = { ...SKILLS.dash.base, wave: l >= 3 ? { ...SKILLS.dash.base.wave } : null };
  if (l >= 1) o.cd *= 0.8;
  if (l >= 2) o.dmg *= 1.5;
  o.armor = l >= 4;
  if (br === "A") o.charges = 2;
  if (s.mods.dash) o.charges = (o.charges || 1) + 1;                 // 영구 강화: 돌진 2회 충전
  if (br === "B") { o.knock *= 2; o.wave = { r: 28, dmg: 9, slow: 1.5 }; }
  return o;
}
function shotP(s) {
  const l = s.lv.shot, br = s.branch.shot, o = { ...SKILLS.shot.base };
  o.goop = l >= 1; o.fuseOn = l >= 2; o.poolOn = l >= 3; o.infOn = br === "A"; o.condOn = br === "B";   // (수정) 설정 객체 o.inf와 이름 분리
  return o;
}
function devP(s) {
  const l = s.lv.devour, br = s.branch.devour, o = { ...SKILLS.devour.base };
  if (l >= 1) { o.range = 34; o.area = { ...o.area, r: 44 }; }
  if (br === "A") { o.need = 2; o.cd *= 0.6; }
  return o;
}
function splitP(s) {
  const l = s.lv.split, br = s.branch.split, b = SKILLS.split.base, o = { ...b };
  o.twinOn = br === "B"; o.rushOn = br === "A";
  o.max = br === "A" ? 6 : o.twinOn ? b.twin.max : l >= 1 ? 4 : b.max;
  o.n = o.twinOn ? b.twin.max : b.n;
  o.dur = b.dur + (l >= 1 ? 3 : 0) + (o.twinOn ? b.twin.dur * 4 : 0);
  o.mul = l >= 2 ? 0.4 : b.mul;
  o.breed = l >= 1 ? (o.rushOn ? 0.28 : 0.25) : 0;   // (밸런스 0.4) 무한 증식 처치/분 157 → 하향 o.breedN = o.rushOn ? 2 : 1;
  o.mirror = l >= 2; o.swarm = l >= 3;
  return o;
}
function globP(s) {
  const l = s.lv.glob, br = s.branch.glob, o = { ...SKILLS.glob.base };
  o.dropsOn = l >= 1; o.poolOn = l >= 2; o.seekOn = l >= 3; o.holeOn = br === "A"; o.blobOn = br === "B";   // (수정) o.hole(설정 객체)을 true로 덮어써 블랙홀 지속·피해가 깨지던 오류
  return o;
}
function acidP(s) {
  const l = s.lv.acid, br = s.branch.acid, b = SKILLS.acid.base, o = { ...b };
  o.armOn = l >= 1; o.dur = b.dur + (l >= 1 ? 2 : 0); o.popOn = l >= 2; o.poolOn = l >= 3; o.plague = br === "A" ? b.plague : null; o.melt = br === "B" ? b.melt : null;
  o.dps = b.atk * b.dotMul; o.poolR = b.pool.r * (o.plague ? b.plague.pool : 1);
  return o;
}
function slamP(s) {
  const l = s.lv.slam, br = s.branch.slam, b = SKILLS.slam.base, o = { ...b };
  if (l >= 1) o.r = 34;
  if (l >= 2) { o.air *= 1.45; o.dmg *= 1.5; o.leap = 44; }
  o.crackOn = l >= 1; o.rocksOn = l >= 2; o.crossOn = l >= 3; o.doomOn = br === "A"; o.spikeOn = br === "B"; if (o.doomOn) o.cd *= o.doom.cdMul || 1;   // (수정) o.doom(설정 객체)을 true로 덮어써 종말의 심판 피해가 NaN → 적이 안 죽던 오류
  return o;
}

// ---------- 공통 ----------
// 자동 타겟: 화면(시야) 안의 적만, 가까운 순. 화면 정보가 없으면(봇) 거리 기준
function inView(s, e) {
  const v = s.view;
  return v ? Math.abs(e.x - v.x) < v.hw && Math.abs(e.y - v.y) < v.hh : dist(e, s.p) < CFG.targetRange;
}
const viewTarget = (s, x, y, skip) => nearest(s, x, y, 1e9, e => e !== skip && inView(s, e));

const tuned=s=>CFG.combat109&&s.el&&s.gm==="normal";
const heartRate=s=>(STAGES[s.stage]?.heartMul??1)*(tuned(s)?FEEL.heartRate[s.stage]??1:1);
function rewardDodge(s,kind) {
  const p=s.p;
  if(!CFG.combat109 || !s.el || p.rewarded)return;
  p.rewarded=true;
  p.focusEnd=s.t+FEEL.focusTime;
  s.stats[kind]=(s.stats[kind]||0)+1;
  if(kind==="reflect"&&!CFG.absorb110)say(s,p.x,p.y-17,"반사!","#91efff");
  s.ev.push({type:"focus",kind,x:p.x,y:p.y});
}
function releaseCapture(s,aim){
  const p=s.p,q=p.caught110;
  if(!q)return false;
  delete p.caught110;
  if(!CFG.absorb110||!CFG.combat109||q.until<=s.t||q.field!==s.el.field)return false;
  const source=q.owner!=null&&s.en.find(e=>e.id===q.owner&&!e.dead&&!e.air&&e.st!=="enter"&&inView(s,e));
  const a=source?Math.atan2(source.y-p.y,source.x-p.x):aim;
  const k=SKILL_DEFS.shot,v=k.speed*FEEL.captureSpeed;
  const cast=El.cast(s,"shot");
  cast.damage*=FEEL.capturePower*(1+EC.lines.reflect*(s.cards.waterHigh||0));   // (1.13) 정밀 반사
  cast.turn=cast.radius=0;
  s.shots.push({cast,returned:true,captured:q.element,x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,
    life:k.life,r:FEEL.captureRadius,pierce:FEEL.capturePierce,hits:0,hitIds:[]});
  s.stats.released110=(s.stats.released110||0)+1;
  return true;
}
function reflectShot(s,b,oldX,oldY) {
  const p=s.p;
  if(!CFG.combat109||!s.el||p.reflected||s.t-p.dashStart>FEEL.parryWindow+1e-7||
     !Number.isFinite(p.dashStart)||b.life<=0||b.vx*(oldX-b.x)+b.vy*(oldY-b.y)<=0)return;
  const v=Math.hypot(b.vx,b.vy);
  if(!v)return;
  p.reflected=true;
  if(CFG.absorb110){
    if(p.caught110)return;
    const element=Object.hasOwn(CAP_ELEMENTS,b.affinity)?b.affinity:s.el.id;
    p.caught110={owner:b.owner,element,until:s.t+FEEL.focusTime,field:s.el.field};
    p.focusEnd=p.caught110.until;
    s.stats.caught110=(s.stats.caught110||0)+1;
    b.absorbed110=true;
    s.ev.push({type:"capture110",element,x:p.x,y:p.y});
    rewardDodge(s,"reflect");
    return;
  }
  rewardDodge(s,"reflect");
  const src=b.owner!=null&&s.en.find(e=>e.id===b.owner&&!e.dead&&e.st!=="enter");
  const a=src?Math.atan2(src.y-b.y,src.x-b.x):Math.atan2(-b.vy,-b.vx);
  const k=SKILL_DEFS.shot, speed=k.speed*FEEL.returnSpeed;
  const cast=El.cast(s,"shot");
  cast.damage*=FEEL.returnPower;
  cast.radius=0;
  cast.turn=0;
  s.shots.push({cast,returned:true,x:b.x,y:b.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:k.life,r:k.r,pierce:0,hits:0,hitIds:[]});
}
// (1.13) 튕김탄 대상: 아직 안 맞힌 가장 가까운 적(사거리 BR.bounceRange)
function bounceTarget(s,b){
  let best=null,bd=(BR.bounceRange||96)**2;
  for(const e of s.en){
    if(e.dead||e.st==="enter"||b.hitIds.includes(e.id)||peacefulCreature(s,e))continue;
    const d=(e.x-b.x)**2+(e.y-b.y)**2; if(d<bd){bd=d;best=e;}
  }
  return best;
}
function hurtPlayer(s, n) {
  const p = s.p;
  if (p.inv > 0 || s.mode !== "play") return;
  if (p.dashT > 0) return;                                          // 돌진 중엔 항상 무적(돌진할 때마다 맞는 문제 방지)
  if (s.el && El.reaction(s).evade && rand(s)<El.reaction(s).evade) {p.inv=0.5; s.ev.push({type:"block",x:p.x,y:p.y}); return;}
  if (p.shieldT > 0) { p.inv = 0.5; s.ev.push({ type: "block", x: p.x, y: p.y }); return; }
  if (p.veil113) { p.veil113 = false; p.inv = 0.6; s.ev.push({ type: "block", x: p.x, y: p.y }); return; }   // (1.13) 물의 장막
  if (p.castT > 0 && s.lv.devour >= 1 && rand(s) < 0.5) { p.inv = 0.5; s.ev.push({ type: "block", x: p.x, y: p.y }); return; }
  if (s.splitT > 0) return;                                        // 분열 중: 본체 없음(미니가 대신 맞음)
  const H = Math.min(s.el ? CFG.elementTuning.hitCap : Infinity,STAGES[s.stage]?.hit || 1) + (s.loop ? s.loop * MODES.endless.hitAdd : 0); n = Math.max(n, Math.floor(H) + (rand(s) < H % 1 ? 1 : 0));   // 3단계 1.5 = 절반 확률로 하트 2개
  if (p.tmp > 0) { const a = Math.min(p.tmp, n); p.tmp -= a; n -= a; if (n <= 0) { p.inv = (tuned(s)?FEEL.hurtInv:P.iframes) * (1 + s.mods.inv); s.stats.hurt++; s.ev.push({ type: "hurt", x: p.x, y: p.y, hp: p.hp, tmp: true }); return; } }   // 임시 하트가 먼저 막음                        // 후반 단계: 한 번에 하트 2개
  p.hp -= n; p.inv = (tuned(s)?FEEL.hurtInv:P.iframes) * (1 + s.mods.inv); s.stats.hurt++;
  s.ev.push({ type: "hurt", x: p.x, y: p.y, hp: p.hp });
  if (p.hp <= 0 && s.revives > 0) { s.revives--; p.hp = Math.ceil(p.max / 2); p.inv = 2.5; s.ev.push({ type: "revive", x: p.x, y: p.y, hp: p.hp }); return; }   // 영구 강화: 다시 말랑(부활)
  if (p.hp <= 0) { s.mode = "dead"; s.ev.push({ type: "dead" }); }
}

// Same element creatures are neutral until directly or indirectly hurt by the player.
export const peacefulCreature=(s,e)=>!!(e.tut113&&s.tut113||CFG.peacefulElements&&s.el&&e.affinity===s.el.id&&!e.provoked&&e.kind!=="chest");
const peacefulAttack=(s,a)=>!!(CFG.peacefulElements&&s.el&&!a.boom&&!a.provoked&&
  (a.affinity||({red:"fire",blue:"water",yellow:"grass"})[a.col])===s.el.id);
function neutralStep(s,e,K,dt,rooted) {
  if(e.st==="enter") { if(e.tm<=0){e.st="walk";s.ev.push({type:"bossLand",x:e.x,y:e.y,name:K.name});} return; }
  if(e.st!=="walk") {e.st="walk";e.tm=0;e.air=false;e.prey=null;e.cd=Math.max(e.cd,ELEMENT_BEHAVIOR.reactCd);}
  if(rooted||K.speed<=0)return;
  const angle=e.id*2.39996+Math.sin(s.t*ELEMENT_BEHAVIOR.turnRate+e.id)*1.6;
  e.x+=Math.cos(angle)*K.speed*ELEMENT_BEHAVIOR.wanderSpeed*dt;
  e.y+=Math.sin(angle)*K.speed*ELEMENT_BEHAVIOR.wanderSpeed*dt;
}

function dmgEnemy(s, e, n, kx = 0, ky = 0, src = "") {
  if (e.dead) return;
  n *= 1 + Math.min(SKILLS.acid.base.armMax, (e.acidT > 0 ? e.arm || 0 : 0) + (e.poolArmT > 0 ? e.poolArm || 0 : 0));   // 산성 = 방어력 감소(받는 피해 증가, 합계 최대 30%)
  n *= (s.el&&s.knight?1.10:1) * s.atkMul * (1 + s.cm.atk) * (1 + (s.boon ? s.boon.atk : 0));   // 파밍 버프·유물                                   // 포식으로 쌓인 영구 공격력 · 카드
  if (s.cm.shatter && e.slowT > 0) n *= 1 + s.cm.shatter;          // 시너지: 얼음 깨기
  if (s.spc && s.spc.otherDmg && src in COLOR_SRC && src !== "devour" && src !== "spit") n *= 1 + s.spc.otherDmg;   // 먹보: 포식 외 기술 약화
  if (s.cm.zap && gooOn(s, "yellow")) n *= 1 + s.cm.zap;           // 시너지: 과충전
  if (s.cm.rainbow && gooOn(s, "red") && gooOn(s, "blue") && gooOn(s, "yellow")) n *= 1 + s.cm.rainbow;   // 시너지: 무지개
  if(tuned(s)&&e.st==="rest"&&BOSS_DEFS[e.kind]&&["shot","ult","dash"].includes(src))n*=FEEL.opening;
  n = Math.round(n * 10) / 10;
  if (e.st === "enter") return;                                      // 보스 등장 연출 중 무적
  const BK = ENEMIES[e.kind];
  if (BK.tier === "boss") n *= 1 + s.mods.boss;                      // 영구 강화: 보스 사냥꾼
  if (BK.prismMul && src in COLOR_SRC && gooOn(s, e.col)) n *= BK.prismMul;   // 최종 보스: 같은 색 효과가 켜져 있으면 큰 피해
  if(s.el && n>0) e.provoked=true;
  e.hp -= n; e.hurtT = 2.5;
  if (kx || ky) knock(e, kx, ky, src);
  if (!s.el && src in COLOR_SRC) { gooHit(s, e); awakeHit(s, e, n, src); }   // 흡수한 색 효과(화상·둔화) + 각성 색이 바꾼 기술 성질
  if (e.pinT > 0 && !NOPIN[src]) pillarPop(s, e);                  // 천공의 쐐기: 속박된 적을 때리면 기둥 폭발
  if (src === "dash" || src === "glob" || src === "crit" || src === "chain" || src === "devour" || src === "king" || src === "slam" || src === "spike" || src === "pop")
    e.atkCd = Math.max(e.atkCd, FE.stagger);                       // 큰 타격만 경직(지속 피해·약한 탄은 제외)
  s.ev.push({ type: "dmg", id: e.id, x: e.x, y: e.y, n, src, col: e.col, elite: ENEMIES[e.kind].tier === "elite" });
  if (e.hp <= 0) kill(s, e, false, src);
}

// 넉백: 거리(px)·시간 고정 ease-out. 세기 = (kx,ky) 길이(1 = 기본). 넉백 중엔 적 AI 이동 정지. Unity: 코루틴/트윈
const blocked = (s, x, y) => false;                                 // 오픈월드엔 벽 없음 → 벽이 생기면 여기서 충돌 판정
function knock(e, kx, ky, src) {
  const K = JUICE.knockback; if (!K.on) return;
  const m = Math.hypot(kx, ky), d = (K.px[src] ?? K.px.default) * m * (ENEMIES[e.kind].tier === "boss" ? 0.15 : 1); if (d <= 0) return;
  const left = e.kb ? e.kb.dist * (1 - ease(e.kb.t / e.kb.dur)) : 0;
  if (d < left) return;                                             // 더 센 넉백 진행 중이면 유지
  e.kb = { dx: kx / m, dy: ky / m, dist: d, t: 0, dur: K.dur };
}
const ease = u => 1 - (1 - u) * (1 - u);                            // ease-out 감속 곡선
// 웅덩이 색 효과
const NOPIN = { spike: 1, pool: 1, acid: 1, burn: 1, aura: 1, burnboom: 1 };   // 지속 피해는 기둥을 터뜨리지 않음
const COLOR_SRC = { shot: 1, dash: 1, glob: 1, crit: 1, chain: 1, devour: 1, split: 1, king: 1, aura: 1, acid: 1, pool: 1, spit: 1, slam: 1, blob: 1 };
export const gooNeed = s => GOO.need - ((s.cm && s.cm.need) || 0);
const gooOn = (s, c) => s.goo && s.goo[c] >= gooNeed(s);
function gooHit(s, e) {
  if (gooOn(s, "red")) { const B = GOO.colors.red.burn; e.burnT = B.t; }
  if (gooOn(s, "blue")) { const S = GOO.colors.blue.slow, c = s.cm.chill, k = Math.max(0.25, S.k - 0.1 * c); e.slowT = Math.max(e.slowT, S.t + 0.5 * c); e.slowK = Math.min(e.slowT > 0 ? e.slowK : 1, k); }
}
// (0.5) 각성 색 = 켜진 색 중 게이지가 가장 높은 1색(같으면 빨강→파랑→노랑 순)
export const gooAwake = s => { let best = null, bv = -1; for (const c of ["red", "blue", "yellow"]) if (gooOn(s, c) && s.goo[c] > bv) { bv = s.goo[c]; best = c; } return best; };
function awakeHit(s, e, n, src) {
  const c = gooAwake(s); if (!c || e.dead) return;
  const A = GOO.awake, m = A.srcMul[src] ?? 1, t = s.t;
  if (c === "red" && e.burnT > 0 && !(e.awT > t)) { const B = A.red.boom; e.awT = t + B.cd; s.booms.push({ x: e.x, y: e.y, r: B.r, dmg: Math.max(1, n * B.mul * m), src: "burnboom" }); s.ev.push({ type: "fx", k: "awRed", x: e.x, y: e.y, r: B.r }); }
  else if (c === "blue" && e.slowT > 0 && !(e.awT > t) && ENEMIES[e.kind].tier !== "boss") { const F = A.blue.freeze; e.awT = t + F.cd; e.rootT = Math.max(e.rootT || 0, F.t * m); e.atkCd = Math.max(e.atkCd, F.t * m); s.ev.push({ type: "fx", k: "awFreeze", x: e.x, y: e.y }); }
  else if (c === "yellow" && !(e.awT > t)) {
    const Z = A.yellow.chain; let q = null, qd = Z.r;
    for (const o of s.en) { if (o === e || o.dead || o.st === "enter") continue; const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < qd) { qd = d; q = o; } }
    if (q) { e.awT = t + Z.cd; s.ev.push({ type: "fx", k: "awZap", sx: e.x, sy: e.y, x: q.x, y: q.y }); dmgEnemy(s, q, Math.max(1, n * Z.mul * m), 0, 0, "zap"); }
  }
}
function gooAdd(s, col, n, x, y, quiet, affinity, bossPool=false) {
  if(s.el) {
    if(!quiet&&CFG.buildCards&&s.cards.feast95)s.p.fed=true;
    const k=CFG.live97;
    if(!quiet&&k.fields&&s.t>=(s.el.fieldReady97||0)){
      s.el.fieldReady97=s.t+k.fieldCd;
      if(s.el.field==="lava"){
        El.zone(s,{element:"fire"},s.p,23,1.5,k.lavaDps);
      }else if(s.el.field==="abyss"){
        s.cd.dash=Math.max(0,s.cd.dash-k.current);
        El.effect(s,{element:"water"},s.p,14,"pulse");
      }else if(s.el.field==="rainforest"){
        for(const o of s.en)if(!o.dead&&!BOSS_DEFS[o.kind]&&dist(o,s.p)<38)o.rootT=Math.max(o.rootT||0,k.root);
        El.effect(s,{element:"grass"},s.p,38,"pulse");
      }
    }
    El.charge(s,UC.pool*n*(1+s.mods.goo+s.cm.goo)*(s.spc?.goo||1));
    if(!quiet) {s.stats.absorbed++; s.ev.push({type:"absorb",col,affinity,bossPool,x,y,first:s.stats.absorbed===1});}
    return;
  }
  const cols = col === "wild" ? Object.keys(s.goo) : [col];
  for (const c of cols) {
    const was = gooOn(s, c); s.goo[c] = Math.min(GOO.max, s.goo[c] + n * (1 + s.mods.goo + s.cm.goo) * ((s.spc && s.spc.goo) || 1));   // 늪 슬라임 = 흡수 2배
    if (!was && gooOn(s, c)) { s.ev.push({ type: "gooOn", col: c }); say(s, s.p.x, s.p.y - 18, `${GOO.colors[c].name}: ${GOO.colors[c].fx}!`, "#fff7ec"); }
  }
  if (quiet) return;
  s.stats.absorbed++; s.ev.push({ type: "absorb", col, bossPool, x, y, first: s.stats.absorbed === 1 });
}
function pickColor(s, x, y) {
  if (x != null && rand(s) < GOO.sector.share) {                     // (0.5) 방향별 색: 플레이어 기준 각도를 3등분(천천히 회전)
    const a = Math.atan2(y - s.p.y, x - s.p.x) + s.t * GOO.sector.turn, k = ((Math.floor(a / (Math.PI * 2 / 3)) % 3) + 3) % 3;
    return ["red", "blue", "yellow"][k];
  }
  const W = GOO.spawn, tot = Object.values(W).reduce((a, b) => a + b, 0); let r = rand(s) * tot;
  for (const k in W) if ((r -= W[k]) < 0) return k;
  return "red";
}

function kill(s, e, eaten, src = "") {
  if (e.dead) return;
  bountyKill(s,e);
  if (ENEMIES[e.kind].tier === "boss") bossDown(s, e);
  if (s.el) El.charge(s,CFG.tacticalWaves?TW.killCharge:UC.kill);
  const K = ENEMIES[e.kind];
  e.dead = true; s.stats.kills++;
  if(CFG.combat109 && s.el && ENEMIES[e.kind].tier==="normal" && e.kind!=="chest" && !(s.t<s.chainLock)){
    s.chainN=s.t<=s.chainEnd?(s.chainN||0)+1:1;
    s.chainEnd=s.t+FEEL.chainWindow;
    if(s.chainN>=FEEL.chainCount){
      s.chainN=0;
      s.chainLock=s.t+FEEL.chainLock;
      if(s.cd.dash>0){
        s.cd.dash=Math.max(0,s.cd.dash-FEEL.dashRefund);
        say(s,s.p.x,s.p.y-20,"대시 가속!","#b8ff9c");
        s.stats.refunds=(s.stats.refunds||0)+1;
      }
    }
  }
  if (e.evo > 0 && !e.evolved) for (let i = 0; i < CFG.evo.bonus; i++) { const a = rand(s) * Math.PI * 2; s.drops.push({ x: e.x, y: e.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, v: 1 }); }   // 진화 전에 막음 = 보너스 강화석
  if (e.evo > 0 && !e.evolved) s.ev.push({ type: "evoStop", x: e.x, y: e.y });
  if (K.tier === "elite" || e.eliteSpawn || e.minion || e.evolved) s.stats.elites = (s.stats.elites || 0) + 1;   // 정예·정예 = 젤리 3배
  if (K.jelly && s.forage) { s.forage.jelly += K.jelly; s.ev.push({ type: "bonusJelly", x: e.x, y: e.y, n: K.jelly }); }   // (0.912) 황금 점액: 젤리 보너스
  if (e.hunt && s.hunt && --s.hunt.left <= 0) { if (s.forage) s.forage.jelly += s.hunt.jelly; s.bossOffer = true; s.ev.push({ type: "huntDone", jelly: s.hunt.jelly }); s.hunt = null; }   // (0.8) 강적 사냥 완료
  // 콤보·멀티킬: 별것 아닌 플레이도 화려하게
  s.combo++; s.comboT = FE.comboWindow; s.stats.maxCombo = Math.max(s.stats.maxCombo || 0, s.combo);
  const mk = FE.comboMarks.find(m => m > s.comboMark && s.combo >= m);
  if (mk) { s.comboMark = mk; s.ev.push({ type: "comboMark", n: mk }); }
  const CG = FE.comboGuard; if (mk === CG.at) { const p = s.p; p.inv = Math.max(p.inv, CG.inv); if (p.hp < p.max && s.t >= (s.cgAt || 0)) { s.cgAt = s.t + (CG.healCd || 0) * (STAGES[s.stage].healCdMul || 1); p.hp = Math.min(p.max, p.hp + CG.heal); s.ev.push({ type: "heal", x: p.x, y: p.y, hp: p.hp }); } }   // 콤보 50: 1초 무적 + 하트 1
  s.recent = s.recent.filter(t => s.t - t < FE.multiWindow); s.recent.push(s.t);
  if (s.recent.length >= FE.multiMin && !s.multiShown) { s.multiShown = true; s.ev.push({ type: "multi", n: s.recent.length, x: e.x, y: e.y }); }
  if (s.recent.length === 1) s.multiShown = false;
  s.ev.push({ type: "combo", n: s.combo });
  if (eaten) s.stats.eats++;
  if (eaten) { const SP = SKILLS.devour.base.spit; s.belly.push(e.col); if (s.belly.length > SP.max) s.belly.shift();   // 삼킨 적 = 뱉기 탄
    const EH = s.spc && s.spc.eatHeal; if (EH && (s.eatN = (s.eatN || 0) + 1) % EH === 0 && s.p.hp < s.p.max) { s.p.hp++; s.ev.push({ type: "heal", hp: s.p.hp }); } }   // 먹보: 삼키면 회복
  else s.splats.push({ x: e.x, y: e.y, kind: e.kind, col: e.col, bossPool:K.tier==="boss", affinity:BOSS_DEFS[e.kind]?.affinity||(s.el?e.affinity:undefined), t: s.t, seed: e.id, n: e.loot ? 1 + e.loot : e.eliteSpawn ? 2 : 0 });   // 쓰러진 자리: 적 색 웅덩이(흡수 대상, 도둑은 훔친 만큼 큼)
  if (s.splats.length > 160) s.splats.shift();
  const tacticalLoot=s.el&&CFG.tacticalWaves&&K.tier==="normal"&&e.kind!=="chest"&&!e.eliteSpawn&&!e.evolved&&!e.minion;
  const nStones=tacticalLoot?TW.stoneBase+(rand(s)<TW.stoneBonusChance?1:0):e.kind==="chest"||e.eliteSpawn||rand(s)<K.stone*(s.t<CFG.earlyStone.t?CFG.earlyStone.mul:1)?(e.eliteSpawn?ENEMIES.beetle.stoneN:K.stoneN||1):0;
  for(let i=0;i<nStones;i++){
    const a = rand(s) * Math.PI * 2;
    s.drops.push({ x: e.x, y: e.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, v: 1 });
  }
  if (s.cm.burnBoom && e.burnT > 0) s.booms.push({ x: e.x, y: e.y });   // 시너지: 화염 터짐(연쇄 재귀 방지: 틱 끝에 처리)
  if (e.goopT > 0 && has(s, "shot") && s.lv.shot >= 1 && !e.inf) s.later.push({ k: "splash", x: e.x, y: e.y });   // 점액탄 2단계
  if (e.inf && has(s, "shot")) s.later.push({ k: "inf", x: e.x, y: e.y });                                          // 점액 재앙
  if (e.acidT > 0 && has(s, "acid") && s.branch.acid === "A") s.later.push({ k: "acidDie", x: e.x, y: e.y });        // 부식성 재앙
  if (src === "split" && has(s, "split")) { const SPL = splitP(s); if (SPL.rushOn) s.splitGrow = (s.splitGrow || 0) + SPL.grow;   // 무한 증식: 처치할수록 강해짐
    if (SPL.breed && rand(s) < SPL.breed) for (let i = 0; i < SPL.breedN && s.minis.length < SPL.max; i++) addMini(s, SPL, e.x, e.y); }
  if (src === "blob" && has(s, "glob")) { const G = globP(s); if (G.blobOn && s.blobs.length < G.blob.max && rand(s) < G.blob.again) addBlob(s, G, e.x, e.y); }
  if (rand(s) < CFG.items.heartDrop * heartRate(s)) s.items.push({ x: e.x, y: e.y, kind: "heart", pop: 0.3 });
  if (s.curse && s.curse.boom && K.tier !== "boss") { const B = CURSE_BOOM; s.epools.push({ x: e.x, y: e.y + 2, r: B.r, tele: B.tele, max: B.tele, life: B.life, col: "red", at: s.t, boom: true }); }   // 저주: 터지는 사체
  s.ev.push({ type: "kill", id: e.id, x: e.x, y: e.y, kind: e.kind, col: e.col, eaten, src, elite: K.tier !== "normal" || !!e.evolved || !!e.eliteSpawn, evolved:e.evolved, eliteSpawn:e.eliteSpawn, minion:e.minion, fieldScale:e.fieldScale, affinity:e.affinity, size:e.size, boss: K.tier === "boss" });
}

function aoe(s, x, y, r, dmg, slow = 0, slowK = 0.5, src = "") {
  if (src !== "burnboom" && src !== "aura") oreHit(s, x, y, r);   // 광역 공격은 돌더미도 캠
  for (const e of s.en) if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + ENEMIES[e.kind].r) {
    if (slow) { e.slowT = Math.max(e.slowT, slow); e.slowK = slowK; }
    const d = Math.hypot(e.x - x, e.y - y) || 1;
    dmgEnemy(s, e, dmg, (e.x - x) / d, (e.y - y) / d, src);
  }
}
const nearest = (s, x, y, range, pred = () => true) => {
  let best = null, bd = range;
  for (const e of s.en) if (!e.dead && pred(e)) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
  return best;
};
function addPool(s, x, y, r, life, kind = "acid", src = "acid") {
  if (s.curse && s.curse.pool) life *= 1 - s.curse.pool;             // 저주: 마른 웅덩이
  s.pools.push({ x, y, r, life, max: life, kind, src });
  if (s.pools.length > 80) s.pools.shift();
}
function killMini(s, m) {                                            // 분열체가 적 공격을 맞음: 체력이 남으면 버팀
  if ((m.hp || 1) > 1) { m.hp--; m.dead = false; s.ev.push({ type: "fx", k: "miniHurt", x: m.x, y: m.y }); return; }
  m.dead = true; if (has(s, "split")) miniGone(s, m, splitP(s)); else s.ev.push({ type: "miniDie", x: m.x, y: m.y });
}

// 동시 공격 제한: 예고·돌진 중인 일반 적이 maxAtk 이상이면 다음 공격을 잠깐 미룸(여러 마리가 한꺼번에 덮쳐 어지럽던 문제)
function atkFree(s, e) {
  if (ENEMIES[e.kind].tier === "boss" || s.atkN < (s.el&&CFG.tacticalWaves?TW.maxAttack[s.stage]+(DIFFS[s.diff].attack||0):(STAGES[s.stage].maxAtk ?? SPN.maxAtk))) { s.atkN++; return true; }
  e.cd = 0.25 + rand(s) * 0.35; return false;
}
// ---------- 점액 나무 끝 노드: 점액 발자국(돌진한 자리에 장판) ----------
// ---------- 마나석 돌더미 (필드 채굴) ----------
// 공격(돌진·탄·광역)이 닿으면 한 번에 mineK개씩 튀어나와 바닥에 떨어짐 → F(줍기)로 주움. 다 캐면 부서짐
function oreStrike(s, o, x, y) {
  if(o.site)return siteHit(s,o);
  if (o.dead || o.cd > 0) return false;
  o.cd = MANA.hitCd;
  const k = Math.min(o.n, s.mineK || 1);
  for (let i = 0; i < k; i++) { const a = rand(s) * Math.PI * 2, v = 30 + rand(s) * 30; s.mana.push({ id: s.nid++, x: o.x, y: o.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, z: 6, vz: 70 + rand(s) * 40, t: 0 }); }
  o.n -= k; const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
  s.ev.push({ type: "oreHit", id: o.id, x: o.x, y: o.y, left: o.n, nx: dx / d, ny: dy / d });
  if (o.n <= 0) { o.dead = true; s.ev.push({ type: "oreBreak", id: o.id, x: o.x, y: o.y }); }
  return true;
}
const oreNear = (s, x, y, r) => { let best = null, bd = r; for (const o of s.ores) { if (o.dead||o.site&&o.site!=="crystal") continue; const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } } return best; };   // (0.42) 적이 없을 때 기술이 노릴 돌더미
function oreHit(s, x, y, r) { for (const o of s.ores) if (!o.dead && Math.hypot(o.x - x, o.y - y) < r + MANA.r) oreStrike(s, o, x, y); }

// ---------- 적 AI (ai 종류별). 모두 예고(tele) 상태를 거쳐 행동 → 플레이어가 피하거나 카운터할 시간 ----------
function hazard(s,e,x,y,r,tele,life){
  s.epools.push({x,y,r,tele,max:tele,life,col:e.col,affinity:e.affinity,provoked:!!e.provoked,at:s.t});
}
function creatureShot(s,e,m,angle,shape){
  s.eshots.push({x:e.x,y:e.y-2,vx:Math.cos(angle)*m.speed,vy:Math.sin(angle)*m.speed,
    r:m.r,life:m.life,dmg:1,col:e.col,affinity:e.affinity,provoked:!!e.provoked,shape});
}
// Snapshot the danger zones once. Simulation, telegraphs and bot share the same geometry.
function variantStep(s,e,t,d,elite,dt){
  const boss=BOSS_DEFS[e.kind],choice=boss?(e.alt?.mode||bossChoice(s,e,d)):null;
  const area=choice==="ring"||choice==="slam";
  const a0=area?BC[choice]:EXTRA_ATTACKS[e.kind];
  if(!a0)return false;
  const a=e.alt?.over?{...a0,...e.alt.over}:a0;
  if(e.alt && e.st!=="tele")delete e.alt;
  if(e.alt){
    if(e.kind==="chest")e.life=(e.life??ENEMIES.chest.flee.life)-dt;
    if(e.tm>0)return true;
    const {zones,glyph,affinity}=e.alt;
    const meta={bossCast:!!boss,glyph,affinity,col:e.col,owner:e.id,provoked:!!e.provoked,at:s.t};
    for(const z of zones){
      if(z.circ){
        const [x,y,r]=z.circ;
        s.epools.push({...meta,x,y,r,inner:z.inner||0,round:!!z.round,tele:z.delay||0,max:z.delay||a.tele,life:a.life});
        s.ev.push({type:"layOn",x,y,r});
      }else{
        const [x,y,dx,dy,len,w]=z.path,turn=["blades","return"].includes(e.alt.mode)?len/a.speed:0;
        s.eshots.push({...meta,x,y,vx:dx*a.speed,vy:dy*a.speed,r:w/2,dmg:1,life:len/a.speed+turn,turn,...(z.x||{})});
      }
    }
    if(a.speed)s.ev.push({type:"eshoot",x:e.x,y:e.y});
    const done=e.alt.mode;delete e.alt;
    e.st=boss?"rest":"walk";
    e.tm=boss?(tuned(s)?bossRest(s):.55):0;
    e.cd=a.cd||0;
    if(boss){
      e.restStart=e.tm;
      s.ev.push({type:"bossLand",affinity,x:e.x,y:e.y,name:boss.name,cast:true});
    }
    if(boss&&tuned(s)&&!(CFG.chain113&&!e.chained113&&(done==="ring"||done==="slam")))s.ev.push({type:"opening",x:e.x,y:e.y});
    // (1.13) 연계: 보스 장판 두 개(바깥 고리 ↔ 몸 주변 내려찍기)는 끝나자마자 반대쪽이 바로 이어짐 · 정예는 절반 확률로 곧장 한 번 더
    if(CFG.chain113&&s.gm==="normal"&&!e.chained113){
      if(boss&&(done==="ring"||done==="slam")){e.chain113=done==="ring"?"slam":"ring";e.st="walk";e.tm=0;e.cd=0;e.slamReady=0;e.chained113=true;return true;}
      if(elite&&DIFFS[s.diff].grow&&rand(s)<SCALE113.eliteChain){e.cd=.12;e.specialNext=true;e.chained113=true;return true;}
    }
    e.chained113=false;
    return true;
  }
  if(e.st!=="walk"||e.cd>0||d>(boss?131:a.range)||!inView(s,e))return false;
  if(choice&&!area&&choice!=="field")return false;
  if(e.kind==="chest" && (e.life??2)<a.tele)return false;
  if(!choice&&!e.specialNext&&e.kind!=="chest"&&!(e.kind==="bug"&&!e.lunge&&e.id%2===0))return false;
  if(!atkFree(s,e))return false;
  if(boss&&s.gm==="normal"&&xStart(s,e,t,d))return true;   // (1.22) 장판 공격 차례에도 고유 패턴이 끼어듦
  const u=Math.atan2(t.y-e.y,t.x-e.x),dx=Math.cos(u),dy=Math.sin(u),zones=[];
  const strong=!!elite||!!boss&&e.hp<=e.max*.5;
  const side=((e.sequence||0)+e.id)%2?1:-1;
  let A=a;
  const ray=(angle,x=e.x,y=e.y)=>zones.push({path:[x,y,Math.cos(angle),Math.sin(angle),A.reach,boss?8:6]});
  const spot=(forward,lateral)=>zones.push({circ:[t.x+dx*forward-dy*lateral,t.y+dy*forward+dx*lateral,A.r]});
  const signature=CFG.combat1094&&!boss&&SIGNATURES[e.kind]&&((e.sequence||0)+(e.style||0))%2===1;
  const x4=CFG.x122&&!boss&&!area&&X122.mobs[e.kind];   // (1.22) 일반 몬스터: 기본 → 시그니처 → 추가 2개 순환
  const slot=((e.sequence||0)+(e.id||0))%4;   // 개체마다 시작 패턴이 다름(금방 쓰러져도 새 패턴이 보이게)
  const mode=area?choice:x4?[a.mode,SIGNATURES[e.kind]||a.mode,...x4][slot]:signature?SIGNATURES[e.kind]:a.mode;
  const over=x4&&X122.modes[mode]||null;
  if(over)A={...a,...over};
  if(boss){
    delete e.volley;
    e.castMotion=choice==="slam"?0:1;
    e.lastCast=choice;delete e.chain113;
    if(choice==="slam")e.slamReady=s.t+BC.slam.cd;
    else if(choice)e.turn=(e.turn||0)+1;
  }
  if(!(over&&xMobZones(mode,{e,t,u,dx,dy,side,strong,A,ray,zones})))switch(mode){
    case "slam":case "ring":
      zones.push({circ:[e.x,e.y,a.r],round:true,inner:a.inner||0});break;
    case "scissors":
      for(const k of [-1,1])ray(u-k*.52,e.x-dy*k*17,e.y+dx*k*17);break;
    case "broadside":
      for(const k of [-1,1])for(const j of [-14,0,14])ray(u+k*Math.PI/2,t.x+dx*j+dy*k*44,t.y+dy*j-dx*k*44);break;
    case "surround":
      for(let i=0;i<3;i++){const v=u+i*2*Math.PI/3;ray(v+Math.PI,t.x+Math.cos(v)*42,t.y+Math.sin(v)*42);}break;
    case "sonar":
      for(const k of [-1,1])for(const j of [1,2])ray(u+k*j*.22);break;
    case "leapfrog":
      for(let i=-1;i<=1;i++)spot(i*19,i*13*side);break;
    case "spiral":
      for(let i=0;i<5;i++)spot(i*5*Math.cos(i*1.55),i*5*Math.sin(i*1.55)*side);break;
    case "crossfire":
      for(const k of [-1,1])for(const j of [-1,1])ray(u+k*.34,e.x-dy*18*j,e.y+dx*18*j);break;
    case "blades":
      for(const k of [-1,1])ray(u+k*.29);break;
    case "bloom":
      for(let i=0;i<6;i++){const v=u+i*Math.PI/3;ray(v+Math.PI,t.x+Math.cos(v)*48,t.y+Math.sin(v)*48);}break;
    case "jackpot":
      for(const k of [-1,0,1])ray(u+k*.54);break;
    case "fork":
      ray(u);ray(u+.42*side);if(strong)ray(u-.42*side);break;
    case "rail":
      for(const k of [-10,0,10])ray(u,e.x-dy*k,e.y+dx*k);break;
    case "pincer":
      for(const k of [-1,1])ray(u-k*Math.atan2(13,d),e.x-dy*k*13,e.y+dx*k*13);
      if(strong)ray(u);break;
    case "echo":
      for(const k of [-1,0,1])ray(u+k*2.0944);break;
    case "splash":
      spot(0,0);spot(16,side*11);spot(16,-side*11);if(strong)spot(-16,0);break;
    case "wall":
      for(let i=strong?-2:-1;i<=(strong?2:1);i++)spot(0,i*15);break;
    case "fan":
      for(const k of [-2,-1,0,1,2])ray(u+k*.24);break;
    case "return":
      ray(u);if(strong)ray(u+side*.36);break;
    case "radial":{
      const n=strong?8:5;
      for(let i=0;i<n;i++)ray(u+i*Math.PI*2/n);
      break;
    }
    case "coins":
      if(side>0){ray(u-.23);ray(u+.23);}else ray(u);
      break;
    case "rift":
      if(CFG.phase96&&e.awake96){spot(0,0);for(const k of [-1,1])for(const j of [-1,1])for(const n of [16,32])spot(k*n,j*n);break;}
      for(let i=-2;i<=(strong?2:1);i++)spot(i*21,side*(i%2)*7);break;
    case "current":
      if(CFG.phase96&&e.awake96){
        for(let i=0;i<8;i++){
          const v=u+i*Math.PI/4;
          ray(v+Math.PI+side*.14,t.x+Math.cos(v)*64,t.y+Math.sin(v)*64);
        }
        break;
      }
      for(const k of [-1,1])for(const j of (strong?[-22,0,22]:[0,22*side]))
        ray(u+k*Math.PI/2,t.x+dx*j+dy*k*64,t.y+dy*j-dx*k*64);
      break;
    case "roots":
      if(CFG.phase96&&e.awake96){
        spot(0,0);
        for(let i=1;i<8;i++)spot(side*34*Math.cos(i*Math.PI/4),34*Math.sin(i*Math.PI/4));
        break;
      }
      spot(0,0);
      for(const k of [-1,1]){spot(k*24,0);spot(0,k*24);}
      if(strong)for(const k of [-1,1])spot(k*20,side*20);
      break;
  }
  const affinity=boss?.affinity||e.affinity||({blue:"water",yellow:"grass"})[e.col]||"fire";
  e.alt={zones,mode,over,motion:e.castMotion,tele:a.tele,affinity,glyph:"atk_"+(area?BC[affinity].glyph:a.glyph)+"_"+affinity};
  e.sequence=(e.sequence||0)+1;
  e.specialNext=false;
  if(elite)e.eliteActive=true;
  Object.assign(e,{st:"tele",tm:a.tele*(e.chained113?(DIFFS[s.diff].chain||.6):1),dx,dy,tx:t.x,ty:t.y,dodged:false});
  return true;
}
setBossMode({dmg:(s,e,n,kx,ky,src)=>dmgEnemy(s,e,n,kx,ky,src)});
setX122({rand,hurt:(s,n)=>hurtPlayer(s,n),dmg:(s,e,n,kx,ky,src)=>dmgEnemy(s,e,n,kx,ky,src)});   // (1.22)
const AI = {
  // (0.912) 도망형(도망 상자): 가까우면 반대로 달아나고 멀면 느긋하게 · 수명이 다하면 사라짐(보상 없음)
  flee(s, e, K, tgt, d, sp, dt) {
    const F = K.flee, k = d < F.near ? 1 : 0.35, nx = e.x - (tgt.x - e.x) / d * sp * k * dt, ny = e.y - (tgt.y - e.y) / d * sp * k * dt;
    if (!blocked(s, nx, ny)) { e.x = nx; e.y = ny; } else { e.x += (tgt.y - e.y) / d * sp * dt; e.y -= (tgt.x - e.x) / d * sp * dt; }
    if ((e.life = (e.life ?? F.life) - dt) <= 0) { e.dead = true; s.ev.push({ type: "fx", k: "pop", x: e.x, y: e.y }); s.ev.push({ type: "escape", name: K.name }); }
  },
  // 추적 + 돌진(벌레·딱정벌레·돌격개미). packSync: 무리 한 마리가 예고하면 무리 전체가 같은 방향으로
  chase(s, e, K, tgt, d, sp, dt) {
    const L = K.lunge;
    if (e.st === "walk") {
      e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt;
      if (e.lunge && d < L.range && e.cd <= 0 && atkFree(s, e)) {
        const dx = (tgt.x - e.x) / d, dy = (tgt.y - e.y) / d;
        for (const o of K.packSync && e.pack ? s.en.filter(o => o.pack === e.pack && o.st === "walk" && !o.dead && !peacefulCreature(s,o)) : [e]) { o.st = "tele"; if(CFG.combat109)o.dodged=false; o.tm = L.tele; o.dx = dx; o.dy = dy; }
        if (K.packSync) s.ev.push({ type: "rushTele", x: e.x, y: e.y });
      }
    } else if (e.st === "tele") { if (e.tm <= 0) { e.st = "lunge"; e.tm = L.time; } }
    else if (e.st === "lunge") { e.x += e.dx * L.speed * dt; e.y += e.dy * L.speed * dt; if (e.tm <= 0) {
      if(s.el&&CFG.creatureMoves&&e.kind==="ant"){
        const m=MOVES.ant;
        hazard(s,e,e.x+e.dx*5,e.y+e.dy*5,m.biteRadius,m.tele,m.life);
      }
      e.st = "rest"; e.tm = L.rest;
    } }
    else if (e.st === "rest" && e.tm <= 0) { e.st = "walk"; e.cd = 0.8; }
  },
  // 원거리: 거리 유지 + 옆으로 맴돌기 → 조준(방향 고정) → 발사
  ranged(s, e, K, tgt, d, sp, dt) {
    const R = K.ranged;
    if (e.st === "tele") {
      if (e.tm <= 0) {
        s.eshots.push({ x: e.x, y: e.y - 2, vx: e.dx * R.speed, vy: e.dy * R.speed, r: R.r, life: R.life, dmg: R.dmg, col: e.col, affinity:e.affinity, provoked:!!e.provoked, owner:e.id });
        s.ev.push({ type: "eshoot", x: e.x, y: e.y }); e.st = "walk"; e.cd = R.cd;
      }
      return;
    }
    const k = d > R.keep + 8 ? 1 : d < R.keep - 8 ? -1 : 0, side = e.id % 2 ? 1 : -1;
    e.x += ((tgt.x - e.x) / d * k - (tgt.y - e.y) / d * 0.5 * side) * sp * dt;
    e.y += ((tgt.y - e.y) / d * k + (tgt.x - e.x) / d * 0.5 * side) * sp * dt;
    if (e.cd <= 0 && d < R.range && inView(s, e) && atkFree(s, e)) { e.st = "tele"; e.tm = R.tele; e.dx = (tgt.x - e.x) / d; e.dy = (tgt.y - e.y) / d; }
  },
  // 장판: 다가오다 사거리 안이면 멈춰서 플레이어 자리에 예고 원 → 독 장판
  layer(s, e, K, tgt, d, sp, dt) {
    const L = K.layer;
    if (e.st === "tele") { if (e.tm <= 0) { e.st = "walk"; e.cd = L.cd; } return; }
    if (d > L.range * 0.6) { e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt; }
    if (e.cd <= 0 && d < L.range && atkFree(s, e)) {
      e.st = "tele"; e.tm = L.tele;
      s.epools.push({ x: tgt.x, y: tgt.y + 2, r: L.r, tele: L.tele, max: L.tele, life: L.life, col: e.col, affinity:e.affinity, provoked:!!e.provoked, owner:e.id, at: s.t });
      if(s.el&&CFG.creatureMoves&&e.kind==="snail"){
        const m=MOVES.snail;
        if(d>32)hazard(s,e,(e.x+tgt.x)/2,(e.y+tgt.y)/2,m.radius,L.tele*.65,m.life);
        if(d>55)hazard(s,e,e.x,e.y,m.radius,m.delay,m.life);
      }
      s.ev.push({ type: "layTele", x: tgt.x, y: tgt.y });
    }
  },
  // 웅덩이 도둑: 근처 웅덩이로 → 핥기(예고) → 먹고 회복·성장·색 변화. 웅덩이가 없으면 플레이어 추적
  thief(s, e, K, tgt, d, sp, dt) {
    const T = K.thief, m=MOVES.thief;
    if(e.throwing&&e.st==="tele"){
      if(e.tm<=0){
        creatureShot(s,e,m,Math.atan2(e.dy,e.dx),"star");
        e.st="walk";e.throwing=false;e.cd=m.cd;
        s.ev.push({type:"eshoot",x:e.x,y:e.y});
      }
      return;
    }
    e.throwing=false;
    if (e.st === "tele") {
      const q = e.prey;
      if (!q || q.got) { e.st = "walk"; e.prey = null; return; }                // 플레이어가 먼저 먹음 → 취소
      if (e.tm <= 0) {
        q.got = true; e.prey = null; e.st = "walk"; e.cd = 0.3;
        e.size = Math.min(T.maxSize, (e.size || 1) + T.grow); e.hp = Math.min(e.max * 1.5, e.hp + e.max * T.heal);
        if (q.col !== "wild") {e.col=q.col; El.tuneEnemy(s,e,rand);} e.loot = (e.loot || 0) + (q.n || GOO.splatGain[q.kind] || 1);
        s.ev.push({ type: "steal", x: q.x, y: q.y, col: q.col, id: e.id, first: e.loot <= 2 });
      }
      return;
    }
    let best = null, bd = T.seek;
    for (const q of s.splats) if (!q.got && q.col && s.t - q.t < 40) { const qd = Math.hypot(q.x - e.x, q.y - e.y); if (qd < bd) { bd = qd; best = q; } }
    if(s.el&&CFG.creatureMoves&&!best&&e.cd<=0&&d>22&&d<m.range&&inView(s,e)&&atkFree(s,e)){
      e.st="tele";e.throwing=true;e.tm=m.tele;e.dx=(tgt.x-e.x)/d;e.dy=(tgt.y-e.y)/d;
      return;
    }
    if (best) {
      if (bd < 4) { e.st = "tele"; e.tm = T.slurp; e.prey = best; return; }
      e.x += (best.x - e.x) / bd * sp * 1.2 * dt; e.y += (best.y - e.y) / bd * sp * 1.2 * dt;
    } else { e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt; }
  },
};
// 점프개구리: 예고(착지 지점 고정) → 공중(판정 없음) → 착지 범위 피해
AI.hop = (s, e, K, tgt, d, sp, dt) => {
  const H = K.hop;
  if (e.st === "tele") { if (e.tm <= 0) { e.st = "jump"; e.tm = H.air; e.sx = e.x; e.sy = e.y; e.air = true; } return; }
  if (e.st === "jump") {
    const k = 1 - Math.max(0, e.tm) / H.air; e.x = e.sx + (e.tx - e.sx) * k; e.y = e.sy + (e.ty - e.sy) * k;
    if (e.tm <= 0) {
      if(s.el&&CFG.creatureMoves){
        const m=MOVES.frog,angle=Math.atan2(e.ty-e.sy,e.tx-e.sx);
        for(const side of [-1,1])hazard(s,e,e.x-side*Math.sin(angle)*m.splash,e.y+side*Math.cos(angle)*m.splash,m.r,m.tele,m.life);
      }
      e.air = false; e.st = "rest"; e.tm = H.rest; const p = s.p;
      if (s.splitT <= 0 && Math.hypot(p.x - e.x, (p.y - e.y) / 0.7) < H.r) hurtPlayer(s, H.dmg);
      for (const m of s.minis) if (!m.dead && Math.hypot(m.x - e.x, m.y - e.y) < H.r) killMini(s, m);
      s.minis = s.minis.filter(m => !m.dead); s.ev.push({ type: "hopLand", x: e.x, y: e.y, r: H.r });
    }
    return;
  }
  if (e.st === "rest") { if (e.tm <= 0) { e.st = "walk"; e.cd = H.cd; } return; }
  e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt;
  if (e.cd <= 0 && d < H.range) { e.st = "tele"; e.tm = H.tele; e.tx = tgt.x; e.ty = tgt.y; }
};
// 폭탄버섯: 붙으면 부풀며 예고 → 자폭(플레이어·주변 적 모두 피해)
AI.bomber = (s, e, K, tgt, d, sp, dt) => {
  const B = K.bomb;
  if (e.st === "tele") {
    if (e.tm <= 0) {
      const p = s.p; e.st = "walk";
      if (s.splitT <= 0 && Math.hypot(p.x - e.x, (p.y - e.y) / 0.7) < B.r) hurtPlayer(s, B.dmg);
      for (const m of s.minis) if (!m.dead && Math.hypot(m.x - e.x, m.y - e.y) < B.r) killMini(s, m);
      if(s.el&&CFG.creatureMoves){
        const m=MOVES.shroom;
        for(let i=0;i<m.count;i++)creatureShot(s,e,m,(i+e.id*.37)*Math.PI*2/m.count,"spore");
      }
      s.ev.push({ type: "shroomBoom", x: e.x, y: e.y, r: B.r });
      s.booms.push({ x: e.x, y: e.y, r: B.r, dmg: B.hurt, src: "chain" });   // 주변 적 피해는 틱 끝에(재귀 방지)
      kill(s, e, false, "self");
    }
    return;
  }
  if (e.st === "rest") { if (e.tm <= 0) { e.st = "walk"; e.cd = 0.5; } return; }
  e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt;
  if (e.cd <= 0 && d < B.range) { e.st = "tele"; e.tm = B.tele; }
};
// ---------- 보스 ----------
function spawnBoss(s) {
  const id = El.field(s)?.boss || STAGES[s.stage].boss, K = ENEMIES[id], p = s.p;
  spawnEnemy(s, id, p.x + p.fx * 50, p.y + p.fy * 30);
  for (const o of s.en) if (ENEMIES[o.kind].tier !== "boss") { o.dead = true; s.ev.push({ type: "poof", x: o.x, y: o.y }); }   // 보스 등장 = 일반 원소생물 흩어짐(보상 없음) → 1:1
  s.en = s.en.filter(o => !o.dead);
  const e = s.en[s.en.length - 1]; e.st = "enter"; e.tm = K.enter; e.pi = 0; e.cd = K.gap;
  if(tuned(s)&&p.hp<=p.max/2&&!(p.tmp>0)&&BC[s.diff]?.guard){
    p.tmp=1;p.tmpT=BC[s.diff].guard;
    s.ev.push({type:"tmpHeart",x:p.x,y:p.y});
  }
  s.boss = e.id; s.ev.push({ type: "bossWarn", name: K.name, stage: s.stage, x: e.x, y: e.y });
}
function bossDown(s, e) {
  const K = ENEMIES[e.kind], ST = STAGES[s.stage], p = s.p;
  s.boss = null; s.bossKills++;
  if(s.bossKills===1&&evolved97(s))say(s,p.x,p.y-18,"카드 진화","#fff7ec");
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; s.splats.push({ x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 10, kind: "beetle", col: "wild", bossPool:true, bossKind:e.kind, affinity:BOSS_DEFS[e.kind]?.affinity||e.affinity, t: s.t, seed: s.nid++ }); }
  for (const q of s.eshots) q.life = 0; for (const q of s.epools) { q.tele = 0; q.life = 0; }   // 보스 공격 정리
  const U = ST.unlock;                                               // 처음 잡은 보스 = 그 단계 기술 영구 해금(로비에서 시작 기술로 고를 수 있음)
  if (!s.el && U && s.owned && !s.owned.includes(U) && !s.newSkills.includes(U)) s.newSkills.push(U);
  if (!s.el && s.unlocked) {                                         // 이번 판: 보스마다 기술 1개 추가(이미 가졌으면 순서상 다음 기술)
    const G = !s.unlocked.includes(U) ? U : GRANT.find(k => !s.unlocked.includes(k));
    if (G) {
      s.unlocked.push(G);
      const open = Math.min(SLOT_N, s.unlocked.length), i = open > s.slotOpen ? s.slotOpen : -1;
      s.slotOpen = open; if (i >= 0) { s.slots[i] = G; s.cd[G] = 0; }
      s.preset = [...s.slots];
      s.ev.push({ type: "skillUnlock", id: G, slot: i, perm: s.newSkills.includes(G) });
    }
  }
  const MD = MODES[s.gm] || {}, last = s.stage >= (s.el?3:STAGES.length) - 1;
  if (last && s.gm !== "endless") { s.mode = "clear"; s.ev.push({ type: "gameClear", name: K.name }); return; }
  p.hp = Math.min(p.max, p.hp + (MD.heal ?? (tuned(s)?FEEL.clearHeal:ST.clearHeal))); s.ev.push({ type: "heal", hp: p.hp });
  if (MD.bossStones) grantStones(s,MD.bossStones);
  if (last) { s.loop++; s.stage = MD.loopTo; } else s.stage++;      // (0.9) 무한: 마지막 보스 뒤 loopTo 단계로 돌아가 한 바퀴 더(바퀴마다 적 체력↑)
  if(s.explore)clearSites(s);
  s.stageT = 0; El.enterField(s,rand);
  s.ev.push({ type: "stageClear", name: K.name, next: El.field(s)?.name || STAGES[s.stage].name, stage: s.stage, loop: last ? s.loop : 0 });
  s.bossOffer = true;                                                // 보스 보상: 전설 1장 확정 카드(강화석 없이)
  if (CFG.fork && MD.fork !== false) s.fork = true;                                       // (0.8) 갈림길: 카드 고른 뒤 셋 중 하나(main이 창을 띄움)
}
// ── (0.8) 판 안 갈림길 ── 저주 점수 1점 = 보상 +5%
const forkMul = s => 1 + (s.cursePt || 0) * FORK.curseStep;
export const forkCost = (s, it) => Math.max(1, Math.round(it.cost / forkMul(s)));
export function forkChoose(s, kind) {
  if (!s.fork) return null; s.fork = false; s.forkBought = {};   // (1.13) 상인: 방문마다 품목당 1회
  if (kind === "elite") {
    const E = FORK.elite; s.hunt = { left: E.n, jelly: Math.round(E.jelly * forkMul(s)) };
    for (let i = 0; i < E.n; i++) { const c = ringPos(s); spawnElite(s,c.x,c.y); s.en[s.en.length - 1].hunt = true; }
    s.ev.push({ type: "elite" }); return { kind };
  }
  if (kind === "event") {
    const V = FORK.event, good = rand(s) < Math.min(V.goodMax, V.good * forkMul(s)), L = V.outcomes[good ? "good" : "bad"], o = L[Math.floor(rand(s) * L.length)], p = s.p;
    if (o.id === "full") { p.hp = p.max; s.ev.push({ type: "heal", hp: p.hp }); }
    else if (o.id === "stones") grantStones(s,o.n);
    else if (s.el && o.id==="goo") { El.charge(s, UC.shop); return {kind,good,text:"원소폭발 충전",id:o.id}; }
    else if (o.id === "goo") { for (const c of ["red", "blue", "yellow"]) s.goo[c] = Math.min(GOO.max, s.goo[c] + o.n); }
    else if (o.id === "card") s.bossOffer = "free";
    else if (o.id === "hurt") { if (p.hp > 1) p.hp--; s.ev.push({ type: "heal", hp: p.hp }); }
    else if (o.id === "lose") s.stones = Math.floor(s.stones / 2);
    return { kind, good, text: o.text, id: o.id };
  }
  return { kind: "shop" };
}
export function forkBuy(s, id) {
  const it = FORK.shop.items.find(q => q.id === id); if (!it) return false;
  const c = forkCost(s, it), p = s.p; if (s.stones < c || s.forkBought?.[id]) return false;
  if (id === "heal" && p.hp >= p.max) return false;
  s.stones -= c; (s.forkBought ??= {})[id] = true;
  if (id === "heal") { p.hp = Math.min(p.max, p.hp + 2); s.ev.push({ type: "heal", hp: p.hp }); }
  else if (id === "legend") s.bossOffer = true;
  else if(s.el && id==="goo") El.charge(s,UC.shop);
  else if (id === "goo") for (const k of ["red", "blue", "yellow"]) s.goo[k] = Math.min(GOO.max, s.goo[k] + 5);
  return true;
}
// (0.9) 모드 보조: 단계 길이(보스 러시는 짧은 정비) · 무한 바퀴 체력 배수
export const stageDur = s => (s.gm === "rush" ? MODES.rush.dur : CFG.combat109&&s.el&&s.gm==="normal" ? FEEL.normalStage[s.stage]??STAGES[s.stage].dur : STAGES[s.stage].dur);
const loopMul = (s, boss) => (s.loop ? 1 + s.loop * (boss ? MODES.endless.bossHpMul : MODES.endless.hpMul) : 1);
const GRANT = ["dash", "shot", "devour", "glob", "acid", "split"];     // 판 안 기술 지급 순서(단계 보상과 겹칠 때)
// 보스 AI: 등장 → (걷기 gap초 → 패턴 예고 → 실행) 반복
const BOSS_PAT = {
  charge: { start(s, e, P, tgt, d) { e.dx = (tgt.x - e.x) / d; e.dy = (tgt.y - e.y) / d; },
            act(s, e, P) { e.st = "lunge"; e.tm = P.time; } },
  summon: { act(s, e, P) { for (let i = 0; i < P.n; i++) { const a = i / P.n * Math.PI * 2; spawnEnemy(s, P.kind, e.x + Math.cos(a) * 22, e.y + Math.sin(a) * 16); const m = s.en[s.en.length - 1]; m.minion = true; m.hp = m.max = Math.round(m.hp * CFG.bossFight.minionHp[Math.min(s.stage, 4)]); m.col = "wild"; } /* 보스 소환 = 정예(체력↑·보라 웅덩이·왕관 표시) */ s.ev.push({ type: "bossSummon", x: e.x, y: e.y }); } },
  slam:   { start(s, e, P, tgt) { e.sx = e.x; e.sy = e.y; e.tx = tgt.x; e.ty = tgt.y; e.air = true; },
            act(s, e, P) { e.air = false; e.x = e.tx; e.y = e.ty; const p = s.p;
              if (s.splitT <= 0 && Math.hypot(p.x - e.x, (p.y - e.y) / 0.7) < P.r) hurtPlayer(s, P.dmg);
              for (const m of s.minis) if (Math.hypot(m.x - e.x, m.y - e.y) < P.r) { m.dead = true; killMini(s, m); }
              s.minis = s.minis.filter(m => !m.dead); s.ev.push({ type: "bossSlam", x: e.x, y: e.y, r: P.r }); } },
  ring:   { act(s, e, P) { const shots = n => { const o = rand(s) * Math.PI; for (let i = 0; i < n; i++) { const a = o + i / n * Math.PI * 2;
              s.eshots.push({ x: e.x, y: e.y - 4, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed, r: P.r, life: P.life, dmg: P.dmg, col: e.col, affinity:e.affinity, provoked:!!e.provoked, owner:e.id }); } };
              shots(P.n); if (P.twice) e.ring2 = 0.45; s.ev.push({ type: "eshoot", x: e.x, y: e.y, big: true }); } },
  pools:  { act(s, e, P, tgt) { for (let i = 0; i < P.n; i++) { const a = i / P.n * Math.PI * 2 + rand(s), r = i ? P.spread : 0;
              s.epools.push({ x: tgt.x + Math.cos(a) * r, y: tgt.y + 2 + Math.sin(a) * r * 0.7, r: P.r, tele: 0.9, max: 0.9, life: P.life, col: e.col, affinity:e.affinity, provoked:!!e.provoked, owner:e.id, at: s.t }); }
              if(s.el&&CFG.creatureMoves&&e.kind==="snail"){
        const m=MOVES.snail;
        if(d>32)hazard(s,e,(e.x+tgt.x)/2,(e.y+tgt.y)/2,m.radius,L.tele*.65,m.life);
        if(d>55)hazard(s,e,e.x,e.y,m.radius,m.delay,m.life);
      }
      s.ev.push({ type: "layTele", x: tgt.x, y: tgt.y }); } },
  prism:  { act(s, e, P) {                                            // 몸 색을 바꾸고 그 색 웅덩이를 뿌림 → 흡수해서 같은 색으로 맞추면 큰 피해
              const cols = Object.keys(GOO.spawn).filter(c => c !== e.col); e.col = cols[Math.floor(rand(s) * cols.length)];
              for (let i = 0; i < P.drops; i++) { const a = i / P.drops * Math.PI * 2 + rand(s); s.splats.push({ x: e.x + Math.cos(a) * P.spread, y: e.y + Math.sin(a) * P.spread * 0.7, kind: "bug", col: e.col, t: s.t, seed: s.nid++ }); }
              s.ev.push({ type: "prism", x: e.x, y: e.y, col: e.col }); } },
};
AI.boss = (s, e, K, tgt, d, sp, dt) => {
  if (e.ring2 > 0 && (e.ring2 -= dt) <= 0) BOSS_PAT.ring.act(s, e, { ...K.ring, twice: false });
  if (e.st === "enter") { if (e.tm <= 0) { e.st = "walk"; s.ev.push({ type: "bossLand", x: e.x, y: e.y, name: K.name }); } return; }
  if (e.st === "tele") {
    const P = K[e.pat];
    if (e.air) { const k = 1 - Math.max(0, e.tm) / P.tele; e.x = e.sx + (e.tx - e.sx) * k; e.y = e.sy + (e.ty - e.sy) * k; }   // 내려찍기: 공중 이동
    if (e.tm <= 0) { e.st = "walk"; e.cd = K.gap * (e.phase2 ? K.phase2.gap : 1); BOSS_PAT[e.pat].act(s, e, P, tgt, d); }
    return;
  }
  if (e.st === "lunge") { const P = K.charge; e.x += e.dx * P.speed * dt; e.y += e.dy * P.speed * dt; if (e.tm <= 0) { e.st = "rest"; e.tm = 0.6; } return; }
  if (e.st === "rest") { if (e.tm <= 0) { e.st = "walk"; e.cd = K.gap * (e.phase2 ? K.phase2.gap : 1); } return; }
  const P2 = K.phase2;
  if (P2 && !e.phase2 && e.hp <= e.max * P2.at) {                      // 2페이즈(분노): 빨라지고 패턴 추가 · 짧게 포효
    e.phase2 = true; e.cd = 0.8; s.ev.push({ type: "bossPhase", x: e.x, y: e.y, name: K.name }); return;
  }
  const spd = e.phase2 ? P2.speed : 1, pats = e.phase2 ? K.patterns.concat(P2.add) : K.patterns;
  e.x += (tgt.x - e.x) / d * sp * spd * dt; e.y += (tgt.y - e.y) / d * sp * spd * dt;
  if (e.cd <= 0) {
    e.pat = pats[e.pi++ % pats.length]; const P = K[e.pat];
    e.st = "tele"; e.tm = P.tele; BOSS_PAT[e.pat].start?.(s, e, P, tgt, d);
    s.ev.push({ type: "bossTele", pat: e.pat, x: e.x, y: e.y });
  }
};

function pickSpawn(s) {                                             // 현재 단계 등장표에서 단계 시간 조건을 만족하는 항목을 가중치로
  const L = STAGES[s.stage].table.filter(T => s.stageT >= (T.from || 0)), tot = L.reduce((a, T) => a + T.w, 0); let r = rand(s) * tot;
  for (const T of L) if ((r -= T.w) < 0) return T;
  return L[0];
}

// (1.13) 플레이어가 쌓은 강화 수: 기술 레벨 합 + 기술 외 카드 수
const growth113 = s => Object.values(s.lv || {}).reduce((a, v) => a + (v || 0), 0) + Object.entries(s.cards || {}).reduce((a, [k, v]) => a + (k.startsWith("el:") ? 0 : v || 0), 0);
function spawnEnemy(s, kind, x, y, eliteSpawn=false) {
  const K = ENEMIES[kind];
  const grow = CFG.scale113 && s.el && DIFFS[s.diff].grow && kind !== "chest" ? 1 + growth113(s) * (K.tier === "boss" ? SCALE113.boss : SCALE113.per) : 1;
  const base = eliteSpawn ? ENEMIES.beetle : K;
  const cu = s.curse || CURSE0, hp = Math.round((s.el && K.tier==="boss" ? (tuned(s)?FEEL.bossHealth[s.stage]:REBOOT.bossHp[s.stage]) : base.hp*(s.el&&K.tier==="normal"&&!eliteSpawn&&kind!=="chest"?(CFG.tacticalWaves?TW.normalHp:REBOOT.normalHp):s.el&&CFG.tacticalWaves&&eliteSpawn?TW.eliteHp:1)) * DIFFS[s.diff].hp * (K.tier === "boss" ? 1 + cu.bossHp : (1 + (s.t / SPN.hpRamp) ** 2) * (1 + cu.enHp)) * loopMul(s, K.tier === "boss") * grow);   // 저주: 적·보스 체력   // 시간이 갈수록 단단해짐(초반은 완만) · 보스는 고정
  s.en.push({ id: s.nid++, kind, x, y, hp, max: hp, st: "walk", tm: 0, cd: rand(s), dx: 0, dy: 0, kb: null, burnT: 0, burnAcc: 0,
              eliteSpawn, col: eliteSpawn || K.tier === "elite" || (K.tier === "boss" && !K.colored) ? "wild" : pickColor(s, x, y), slowT: 0, slowK: 1, acidT: 0, atkCd: 0, tcd: 0, chain: 0, hurtT: 0, anim: rand(s) * 10,
              lunge: s.t > SPN.lungeAfter || kind !== "bug", size: 1, dead: false });
  El.tuneEnemy(s,s.en[s.en.length-1],rand);
  const fresh=s.en[s.en.length-1];
  fresh.style=(fresh.id>>1)&1;
  fresh.specialNext=!BOSS_DEFS[kind] && (kind==="shroom"||fresh.id%2===0);
}
// (1.13) 튜토리얼 전용 몬스터: 약하고 공격하지 않는 연습 상대 3마리 유지 · 원소폭발 단계는 게이지를 채우고 정예 4마리를 바짝 붙임
// (1.13) 원소 컨셉·전용 갈래의 시간 효과
function concept113(s, dt) {
  const p = s.p, C = s.cards, L = EC.lines;
  if (s.heat113 && s.t - (s.heatT113 || 0) > L.heat.gap) s.heat113 = 0;
  p.still113 = Math.hypot(p.vx, p.vy) < 8 && p.dashT <= 0 ? (p.still113 || 0) + dt : 0;
  if (C.fireLow && (s.aura113 = (s.aura113 ?? L.aura.every) - dt) <= 0) {
    s.aura113 = L.aura.every; const c = El.cast(s, "shot"), n = c.damage * L.aura.power * C.fireLow;
    for (const e of [...s.en]) if (!e.dead && e.st !== "enter" && dist(e, p) <= L.aura.r && !peacefulCreature(s, e)) El.elementalDamage(s, c, e, n, dmgEnemy, 0, 0, "aura");
    s.ev.push({ type: "aura113", x: p.x, y: p.y, r: L.aura.r });
  }
  if (C.waterLow && !p.veil113 && (s.veil113 = (s.veil113 ?? 0) - dt) <= 0) { p.veil113 = true; s.veil113 = L.veil.every - L.veil.step * (C.waterLow - 1); s.ev.push({ type: "veil113", x: p.x, y: p.y }); }
  if (C.grassLow && (s.photo113 = (s.photo113 ?? L.photo.every - L.photo.step * (C.grassLow - 1)) - dt) <= 0) { s.photo113 = L.photo.every - L.photo.step * (C.grassLow - 1); if (p.hp < p.max) { p.hp++; s.ev.push({ type: "heal", hp: p.hp }); } }
  if (s.el.id === "grass") { const k = s.stats.kills || 0; s.kc113 ??= k; if (k - s.kc113 >= EC.grass.healKills) { s.kc113 = k; if (p.hp < p.max) { p.hp++; s.ev.push({ type: "heal", hp: p.hp }); } } }
}
function tutStep113(s, dt) {
  const p = s.p, near = (r, a) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  if (s.tut113 === "ult") {
    if (!s.tutUlt113) {
      s.tutUlt113 = true;   // (1.22) 게이지를 그냥 채우지 않음: 큰 웅덩이를 밟아 흡수하면 즉시 가득
      const hp = Math.round(El.cast(s, "ult").damage * 2.6);
      for (let i = 0; i < 4; i++) { const c = near(50, i * Math.PI / 2 + .4); spawnElite(s, c.x, c.y); const e = s.en[s.en.length - 1]; e.tut113 = true; e.hp = e.max = hp; }
      s.ev.push({ type: "elite" });
    }
    if (s.el.charge < UC.cost && !s.tutFed113 && !s.splats.some(q => q.tutFill && !q.got && s.t - q.t < 30)) {   // 놓치거나 사라지면 다시 생김
      const w = near(22, .4 + Math.PI / 4), col = ({ fire: "red", water: "blue", grass: "yellow" })[s.el.id] || "red";
      s.splats.push({ x: w.x, y: w.y, kind: "beetle", col, affinity: s.el.id, t: s.t, seed: 9001, n: 2, tutFill: true });
    }
    return;
  }
  const live = s.en.filter(e => e.tut113 && !e.dead).length;
  if (live < 3 && (s.tutT113 = (s.tutT113 ?? 0) - dt) <= 0) {
    s.tutT113 = 0.7;
    const c = near(85, rand(s) * Math.PI * 2), T = pickSpawn(s);
    spawnEnemy(s, T.kind === "chest" ? "bug" : T.kind, c.x, c.y);
    const e = s.en[s.en.length - 1]; e.tut113 = true; e.hp = e.max = Math.max(4, Math.round(El.cast(s, "shot").damage * 1.8));
  }
}
function spawnElite(s,x,y) {
  const kinds=ELITE_SPAWN_KINDS;
  const kind=CFG.eliteMobs?kinds[Math.floor(rand(s)*kinds.length)]:"beetle";
  spawnEnemy(s,kind,x,y,CFG.eliteMobs);
}
function ringPos(s) {
  const a = rand(s) * Math.PI * 2;
  return { x: s.p.x + Math.cos(a) * s.spawnR, y: s.p.y + Math.sin(a) * s.spawnR };
}

// ---------- 메인 틱 ----------
// 기사(명예 '기사' 영구 패시브): 포위(반경 r 안 n마리↑)되면 잠깐 나와 크게 휘둘러 피해 + 밀치기
function knightStep(s, dt) {
  const C = CFG.knight, p = s.p;
  if (s.el || !s.knight || (s.knightCd -= dt) > 0) return;
  let n = 0, sx = 0, sy = 0;
  for (const e of s.en) if (!e.dead && dist(e, p) < C.r) { n++; sx += e.x - p.x; sy += e.y - p.y; }
  if (n < C.n) return;
  s.knightCd = C.cd;
  for (const e of s.en) { const d = dist(e, p); if (e.dead || d > C.swing || e.st === "enter") continue; dmgEnemy(s, e, C.dmg, (e.x - p.x) / (d || 1), (e.y - p.y) / (d || 1), "knight"); }
  s.ev.push({ type: "knight", x: p.x, y: p.y, a: Math.atan2(sy, sx), n });
}
// ---------- 기술 보조(5단계 트리) ----------
// 점액탄 적중: 둔화 → 점액 묻힘(2) → 3초 뒤 폭발 예약(3) → 웅덩이(4) · A 감염 · B 응축
function gooShotHit(s, b, e) {
  const o = shotP(s), v = Math.hypot(b.vx, b.vy) || 1;
  e.slowT = Math.max(e.slowT, o.slow.t); e.slowK = Math.min(e.slowK < 1 && e.slowT > 0 ? e.slowK : 1, o.slow.k);
  if (o.condOn && !(e.encT > 0)) {                                    // B: 응축 중첩 → 최대면 점액 구체에 가둠(보스는 짧게 묶음)
    { e.cond = Math.min(o.cond.max, (e.cond || 0) + 1); e.slowK = Math.min(e.slowK, Math.max(0.3, 1 - o.cond.slow * e.cond)); e.slowT = Math.max(e.slowT, 2.5);
      if (e.cond >= o.cond.max) { e.cond = 0; e.encT = o.cond.hold; e.rootT = Math.max(e.rootT || 0, o.cond.hold * (ENEMIES[e.kind].tier === "boss" ? 0.35 : 1)); s.ev.push({ type: "fx", k: "encase", x: e.x, y: e.y, snd: "absorb" }); } }
  }
  if (o.goop) { e.goopT = o.goopT; if (o.fuseOn && !(e.fuseT > 0) && !e.popped) e.fuseT = o.fuse; }
  if (o.infOn && !e.inf) { e.inf = true; e.infCd = 0.3; }
  dmgEnemy(s, e, b.dmg, b.vx / v, b.vy / v, "shot");
  if (o.poolOn) addPool(s, e.x, e.y, o.pool.r, o.pool.life, "goo", "shot");
  s.ev.push({ type: "fx", k: "goopHit", x: b.x, y: b.y, dx: b.vx / v, dy: b.vy / v });
}
// 산성 적중: 피해 + 산성(지속 피해·방어력 감소) · B 중첩 → 용해 폭발
function acidShotHit(s, b, e) {
  const A = acidP(s); dmgEnemy(s, e, b.dmg, 0, 0, "acid"); if (e.dead) { if (A.poolOn) addPool(s, b.x, b.y, A.poolR, A.pool.life, "acid"); return; }
  acidOn(s, e, A, 0);
  if (A.melt) {
    e.melt = Math.min(A.melt.max, (e.melt || 0) + 1);
    if (e.melt >= A.melt.max) { e.melt = A.melt.keep; s.later.push({ k: "melt", e, x: e.x, y: e.y }); }
  }
  if (A.poolOn) addPool(s, b.x, b.y, A.poolR, A.pool.life, "acid");
  s.ev.push({ type: "fx", k: "acidSplat", x: b.x, y: b.y });
}
function acidOn(s, e, A, gen) {                                      // 산성 걸기(다시 맞으면 갱신)
  e.acidT = A.dur; e.acidOn = true; e.acidDps = A.dps; e.acidGen = Math.min(e.acidGen ?? gen, gen); e.acidAcc = e.acidAcc || 0;
  e.arm = A.armOn ? (A.melt ? A.arm + A.melt.arm * (e.melt || 0) : A.arm) : 0;
}
const cmOf = c => (c.twin ? SKILLS.split.base.twin.mul : 1);           // 시전자 피해 배수(본체 1 · 완전체 분신 0.7)
function addMini(s, SPL, x, y) {
  s.minis.push({ id: s.nid++, x, y, t: SPL.dur * ((s.spc && s.spc.miniDur) || 1), cd: 0.2, dashT: 0, rush: 0, born: SPL.born, hp: (SPL.twinOn ? SPL.twin.hp : 3) + ((s.spc && s.spc.miniHp) || 0), twin: SPL.twinOn, hop: rand(s) * 6, latch: null, focus: null });
  s.ev.push({ type: "miniSpawn", x, y });
}
const miniMul = (s, SPL) => 1 + Math.min(SPL.growCap, s.splitGrow || 0);
function miniGone(s, m, SPL) {                                       // 분열체가 사라질 때: 4단계 작은 폭발 · B 강력한 폭발
  const B = m.twin ? SPL.twin.boom : SPL.swarm ? SPL.boom : null;
  if (B) { aoe(s, m.x, m.y, B.r, B.dmg, 0, 0, "split"); s.ev.push({ type: "fx", k: m.twin ? "bigPop" : "pop", x: m.x, y: m.y, r: B.r, snd: m.twin ? "globLand" : "boom", big: m.twin }); }
  else s.ev.push({ type: "miniDie", x: m.x, y: m.y });
}
// 점액 폭탄 폭발: 피해·둔화(1) · 파편 4(2) · 웅덩이(3) · 추적 폭탄 3(4) · A 블랙홀 · B 군락
function globBoom(s, G, x, y, mul) {
  aoe(s, x, y, G.r, G.dmg * mul, G.slow.t, G.slow.k, "glob");
  s.ev.push({ type: "globLand", x, y, r: G.r, mega: false });
  if (G.dropsOn) for (let i = 0; i < G.drops.n; i++) {
    const a = i / G.drops.n * Math.PI * 2 + Math.PI / 4, dx = x + Math.cos(a) * G.drops.d, dy = y + Math.sin(a) * G.drops.d * 0.75;
    aoe(s, dx, dy, G.drops.r, G.drops.dmg * mul, 0, 0, "glob"); s.ev.push({ type: "globDrop", x: dx, y: dy, sx: x, sy: y, first: i === 0 });
  }
  if (G.poolOn) addPool(s, x, y, G.pool.r, G.pool.life, "goo", "glob");
  if (G.seekOn) for (let i = 0; i < G.seek.n; i++) { const a = i / G.seek.n * Math.PI * 2 + rand(s); s.seeks.push({ x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: G.seek.life, mul }); }
  if (G.holeOn) s.holes.push({ x, y, t: G.hole.t, n: 0, ids: new Set(), mul });
  if (G.blobOn) for (let i = 0; i < G.blob.n && s.blobs.length < G.blob.max; i++) addBlob(s, G, x + (rand(s) - 0.5) * 10, y + (rand(s) - 0.5) * 8, mul);
}
function addBlob(s, G, x, y, mul = 1) { s.blobs.push({ x, y, life: G.blob.life, hop: rand(s) * 6, mul }); s.ev.push({ type: "fx", k: "blobBorn", x, y }); }
// 내려찍기 착지
function slamLand(s, o, x, y) {
  if (o.spikeOn) {                                                     // B: 암석 기둥 — 좁은 범위 단일 큰 피해 + 속박
    const K = o.spike, e = s.en.find(q => q.id === s.p.slam.tgt && !q.dead && Math.hypot(q.x - x, q.y - y) < K.r + ENEMIES[q.kind].r + 8) || nearest(s, x, y, K.r + 12);
    aoe(s, x, y, 14, o.dmg * 0.5, 0, 0, "slam");
    if (e) {
      const boss = ENEMIES[e.kind].tier === "boss"; dmgEnemy(s, e, K.dmg, 0, 0, "spike");
      if (boss && !e.dead) { aoe(s, e.x, e.y, K.boss.r, K.boss.dmg, 0, 0, "spike"); s.ev.push({ type: "fx", k: "pillarBreak", x: e.x, y: e.y, r: K.boss.r, snd: "globLand", big: true }); }
      else if (!e.dead) { e.pinT = K.pin; e.rootT = Math.max(e.rootT || 0, K.pin); s.pillars.push({ x: e.x, y: e.y, t: K.pin, e }); }
      s.ev.push({ type: "fx", k: "pillar", x: e.x, y: e.y });
    }
  } else aoe(s, x, y, o.r, o.dmg, 0, 0, "slam");
  if (o.crackOn) {                                                     // 2단계: 균열 — 경로상의 적도 피해
    const a0 = rand(s) * Math.PI, hit = new Set(), C = o.crack;
    for (let i = 0; i < C.n; i++) { const a = a0 + i / C.n * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a) * 0.75;
      s.cracks.push({ x, y, ux, uy, len: C.len, t: 0.7 });
      for (const e of s.en) { if (e.dead || hit.has(e.id)) continue; const rx = e.x - x, ry = e.y - y, u = rx * ux + ry * uy, v = Math.abs(-rx * uy + ry * ux);
        if (u > 0 && u < C.len && v < C.w + ENEMIES[e.kind].r) { hit.add(e.id); dmgEnemy(s, e, C.dmg, ux * 0.5, uy * 0.5, "slam"); } } }
  }
  if (o.rocksOn) for (let i = 0; i < o.rocks.n; i++) { const a = rand(s) * Math.PI * 2, d = o.rocks.d[0] + rand(s) * (o.rocks.d[1] - o.rocks.d[0]); s.rocks.push({ sx: x, sy: y, tx: x + Math.cos(a) * d, ty: y + Math.sin(a) * d * 0.75, t: 0, dur: 0.28 + rand(s) * 0.12 }); }
  if (o.crossOn) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.qwaves.push({ x, y, dx, dy, d: 0, last: 0 });
  if (o.doomOn) { s.doom = { x, y, r: o.r, hit: new Set() }; s.ev.push({ type: "fx", k: "doom", x, y }); }
  s.ev.push({ type: "slam", x, y, r: o.doomOn ? 40 : o.r, big: s.lv.slam >= 2 });
}
function slamStep(s, dt) {
  const o = slamP(s);
  for (const c of s.cracks) c.t -= dt; if (s.cracks.length) s.cracks = s.cracks.filter(c => c.t > 0);
  for (const r of s.rocks) { r.t += dt; if (r.t >= r.dur && !r.done) { r.done = true; aoe(s, r.tx, r.ty, o.rocks.r, o.rocks.dmg, 0, 0, "slam"); s.ev.push({ type: "fx", k: "rock", x: r.tx, y: r.ty }); } }
  if (s.rocks.length) s.rocks = s.rocks.filter(r => !r.done);
  const X = o.cross;
  for (const w of s.qwaves) { w.d += X.speed * dt; while (w.d - w.last >= X.every && w.last < X.len) { w.last += X.every; s.qbooms.push({ x: w.x + w.dx * w.last, y: w.y + w.dy * w.last * 0.75, t: X.delay }); } }
  if (s.qwaves.length) s.qwaves = s.qwaves.filter(w => w.last < X.len);
  for (const b of s.qbooms) if ((b.t -= dt) <= 0) { b.done = true; aoe(s, b.x, b.y, X.r, X.dmg, 0, 0, "slam"); s.ev.push({ type: "fx", k: "qboom", x: b.x, y: b.y, snd: "boom" }); }
  if (s.qbooms.length) s.qbooms = s.qbooms.filter(b => !b.done);
  if (s.doom) {                                                        // A: 화면 끝까지 퍼지는 충격파
    const D = o.doom, w = s.doom; w.r += D.speed * dt;
    for (const e of s.en) { if (e.dead || w.hit.has(e.id)) continue; const d = Math.hypot(e.x - w.x, (e.y - w.y) / 0.75); if (d > w.r) continue;
      w.hit.add(e.id); const boss = ENEMIES[e.kind].tier === "boss"; dmgEnemy(s, e, D.dmg * (boss ? D.boss : 1), (e.x - w.x) / (d || 1), (e.y - w.y) / (d || 1), "slam");
      if (!boss && !e.dead) { e.airT = D.lift; e.airMax = D.lift; e.rootT = Math.max(e.rootT || 0, D.lift); } }
    if (w.r >= D.max) { s.quake = { x: w.x, y: w.y, r: D.max, t: D.quake.t, acc: 0 }; s.doom = null; }
  }
  if (s.quake) { const q = s.quake; q.t -= dt;
    if ((q.acc += dt) >= 0.25) { q.acc = 0; for (const e of s.en) if (!e.dead && Math.hypot(e.x - q.x, (e.y - q.y) / 0.75) < q.r) dmgEnemy(s, e, o.doom.quake.dps * 0.25, 0, 0, "pool"); }
    if (q.t <= 0) s.quake = null; }
  for (const k of s.pillars) { k.t -= dt; if (k.e.dead || k.e.pinT <= 0) k.t = Math.min(k.t, 0); }
  if (s.pillars.length) s.pillars = s.pillars.filter(k => k.t > 0);
}
function pillarPop(s, e) {                                           // B: 속박된 적을 때리면 기둥 폭발
  const K = SKILLS.slam.base.spike.pop; e.pinT = 0; e.rootT = 0;
  for (const k of s.pillars) if (k.e === e) k.t = 0;
  s.booms.push({ x: e.x, y: e.y, r: K.r, dmg: K.dmg, src: "spike" }); s.ev.push({ type: "fx", k: "pillarPop", x: e.x, y: e.y, r: K.r, snd: "globLand", big: true });
}
// 적 상태(점액·감염·응축·산성·속박·공중) — 적 AI 루프에서 매 틱
function statusStep(s, e, dt) {
  if (e.goopT > 0) e.goopT -= dt;
  if (e.airT > 0) e.airT -= dt;
  if (e.pinT > 0) e.pinT -= dt;
  if (e.fuseT > 0 && (e.fuseT -= dt) <= 0) { e.popped = true; s.later.push({ k: "pop", e, x: e.x, y: e.y }); }
  if (e.encT > 0 && (e.encT -= dt) <= 0) s.later.push({ k: "cond", e, x: e.x, y: e.y });
  if (e.inf && has(s, "shot") && (e.infCd -= dt) <= 0) {             // A 감염: 닿은 적에게 전염
    const I = SKILLS.shot.base.inf; e.infCd = I.cd;
    for (const o of s.en) if (o !== e && !o.dead && !o.inf && dist(o, e) < ENEMIES[e.kind].r + ENEMIES[o.kind].r + I.touch) { o.inf = true; o.infCd = I.cd; o.goopT = SKILLS.shot.base.goopT; s.ev.push({ type: "fx", k: "infect", x: o.x, y: o.y }); }
    if (I.dot) { dmgEnemy(s, e, I.dot * I.cd, 0, 0, "pool"); if (e.dead) return; }   // (0.5) 감염 = 지속 피해(죽기 전에도 효과)
  }
  if (e.acidOn) {
    if ((e.acidAcc += dt) >= 0.5 && e.acidT > 0) { e.acidAcc = 0; dmgEnemy(s, e, e.acidDps * 0.5, 0, 0, "acid"); if (e.dead) return; }
    const A = has(s, "acid") ? acidP(s) : null;
    if (A && A.plague && e.acidT > 0 && (e.plCd = (e.plCd || 0) - dt) <= 0) {   // A: 주변 자동 전염
      e.plCd = A.plague.cd; const o = nearest(s, e.x, e.y, A.plague.r + 6, q => q !== e && !(q.acidT > 0)); if (o) { acidOn(s, o, A, (e.acidGen || 0)); s.ev.push({ type: "fx", k: "acidSpread", x: o.x, y: o.y, sx: e.x, sy: e.y }); }
    }
    if (e.acidT <= 0) {                                                // 산성 종료 → 3단계 작은 폭발·전염
      e.acidOn = false; e.arm = 0;
      if (A && A.popOn && (e.acidGen || 0) < A.pop.gen + (A.plague ? 1 : 0)) s.later.push({ k: "acidPop", e, x: e.x, y: e.y, dmg: e.acidDps * A.dur * A.pop.mul, gen: (e.acidGen || 0) + 1 });
      e.acidGen = undefined;
    }
  }
}
// 웅덩이 진화: 오래 방치된 웅덩이를 근처 일반 원소생물이 흡수 → 게이지 need 도달 시 정예(빨강 = 공격력 · 파랑 = 체력 · 노랑 = 이동 속도)
function evoStep(s) {
  const E = CFG.evo;
  for (const q of s.splats) {
    if (q.got || !q.col || s.t - q.t < E.after || s.t - q.t > 40) continue;
    let best = null, bd = E.r;
    for (const e of s.en) { if (e.dead || e.evolved || e.eliteSpawn || ENEMIES[e.kind].tier !== "normal" || e.kind === "thief" || e.kind==="chest") continue; const d = Math.hypot(e.x - q.x, e.y - q.y); if (d < bd) { bd = d; best = e; } }
    if (!best) continue;
    const e = best; q.got = true; e.evo = (e.evo || 0) + (q.n || GOO.splatGain[q.kind] || 1);
    if (q.col !== "wild") e.evoCol = q.col; else e.evoCol = e.evoCol || e.col;
    s.ev.push({ type: "evoSip", x: q.x, y: q.y, id: e.id, col: e.evoCol, first: !s.evoSeen }); s.evoSeen = true;
    if (e.evo >= E.need) {
      e.evolved = true; const c = e.evoCol; e.col = c === "wild" ? e.col : c; El.tuneEnemy(s,e,rand);
      e.max = Math.round(e.max * E.hp); e.hp = e.max; e.size = (e.size || 1) * E.size;
      s.ev.push({ type: "evolve", x: e.x, y: e.y, id: e.id, col: e.col });
    }
  }
}
// 연쇄 효과는 틱 끝에 모아서 처리(재귀·무한 연쇄 방지, 틱당 최대 40개)
function laterStep(s) {
  for (let guard = 0; s.later.length && guard < 40; guard++) {
    const L = s.later.shift(), e = L.e;
    if (L.k === "pop") {                                               // 점액탄 3단계: 폭발 + 점액 확산
      const o = shotP(s); aoe(s, L.x, L.y, o.pop.r, o.pop.dmg, 0, 0, "pop");
      for (const q of s.en) if (!q.dead && !q.popped && Math.hypot(q.x - L.x, q.y - L.y) < o.pop.r + ENEMIES[q.kind].r) { q.goopT = o.goopT; if (!(q.fuseT > 0)) q.fuseT = o.fuse; }
      s.ev.push({ type: "fx", k: "pop", x: L.x, y: L.y, r: o.pop.r, snd: "boom" });
    } else if (L.k === "splash") {                                     // 점액탄 2단계: 죽으면 주변 2마리에게 튐
      const o = shotP(s), near = s.en.filter(q => !q.dead && !(q.goopT > 0) && Math.hypot(q.x - L.x, q.y - L.y) < o.splash.r).sort((a, b) => dist(a, L) - dist(b, L)).slice(0, o.splash.n);
      for (const q of near) { q.goopT = o.goopT; if (o.fuseOn && !(q.fuseT > 0) && !q.popped) q.fuseT = o.fuse; if (o.infOn) { q.inf = true; q.infCd = 0.3; } s.ev.push({ type: "fx", k: "goopFly", x: q.x, y: q.y, sx: L.x, sy: L.y }); }
    } else if (L.k === "inf") {                                        // A: 감염된 적 사망 → 감염 수만큼 강한 폭발 + 주변 감염 · 연쇄 8 = 거대 폭발
      const I = SKILLS.shot.base.inf, n = s.en.filter(q => q.inf && !q.dead).length;
      aoe(s, L.x, L.y, I.burst, Math.min(I.dmg + I.per * n, I.dmg + I.per * I.cap), 0.8, 0.7, "pop");
      for (const q of s.en) if (!q.dead && Math.hypot(q.x - L.x, q.y - L.y) < I.burst + ENEMIES[q.kind].r) { q.inf = true; q.infCd = I.cd; q.goopT = SKILLS.shot.base.goopT; }
      s.infN = s.t - (s.infT || -9) < I.chainWin ? (s.infN || 0) + 1 : 1; s.infT = s.t;
      s.ev.push({ type: "fx", k: "infBoom", x: L.x, y: L.y, r: I.burst, snd: "boom" });
      if (s.infN >= I.chainN) { s.infN = 0; aoe(s, L.x, L.y, I.giant.r, I.giant.dmg, 1.5, 0.5, "pop"); s.ev.push({ type: "fx", k: "giantGoo", x: L.x, y: L.y, r: I.giant.r, snd: "globLand", big: true }); say(s, L.x, L.y - 16, "점액 재앙!", "#b4f25c"); }
    } else if (L.k === "cond") {                                       // B: 압축 폭발 — 단일 큰 피해 + 주변 끌어당김
      const C = SKILLS.shot.base.cond; if (e && !e.dead) dmgEnemy(s, e, C.dmg, 0, 0, "pop");
      for (const q of s.en) { if (q.dead || q === e) continue; const d = Math.hypot(q.x - L.x, q.y - L.y); if (d > C.r + ENEMIES[q.kind].r) continue; dmgEnemy(s, q, C.aoe, 0, 0, "pop"); if (!q.dead && d > 2) knock(q, (L.x - q.x) / d * 1.2, (L.y - q.y) / d * 1.2, "glob"); }
      s.ev.push({ type: "fx", k: "condBoom", x: L.x, y: L.y, r: C.r, snd: "globLand", big: true });
    } else if (L.k === "acidPop") {                                    // 산성 3단계: 종료 폭발 + 전염
      const A = acidP(s); aoe(s, L.x, L.y, A.pop.r, L.dmg, 0, 0, "acidPop");
      for (const q of s.en) if (!q.dead && q !== e && Math.hypot(q.x - L.x, q.y - L.y) < A.pop.r + ENEMIES[q.kind].r) acidOn(s, q, A, L.gen);
      s.ev.push({ type: "fx", k: "acidPop", x: L.x, y: L.y, r: A.pop.r, snd: "bombLand" });
    } else if (L.k === "acidDie") {                                    // A: 산성 걸린 적 사망 → 산성 폭발 · 10연쇄 = 거대 폭발
      const A = acidP(s), P = A.plague; aoe(s, L.x, L.y, P.boom.r, P.boom.dmg, 0, 0, "acidPop");
      for (const q of s.en) if (!q.dead && Math.hypot(q.x - L.x, q.y - L.y) < P.boom.r + ENEMIES[q.kind].r) acidOn(s, q, A, 0);
      s.acN = s.t - (s.acT || -9) < 2.5 ? (s.acN || 0) + 1 : 1; s.acT = s.t;
      s.ev.push({ type: "fx", k: "acidPop", x: L.x, y: L.y, r: P.boom.r, snd: "bombLand" });
      if (s.acN >= P.chainN) { s.acN = 0; aoe(s, L.x, L.y, P.giant.r, P.giant.dmg, 0, 0, "acidPop"); s.ev.push({ type: "fx", k: "giantAcid", x: L.x, y: L.y, r: P.giant.r, snd: "globLand", big: true }); say(s, L.x, L.y - 16, "부식성 재앙!", "#5ff0e8"); }
    } else if (L.k === "melt") {                                       // B: 최대 중첩 → 용해 폭발(보스 추가 피해)
      const M = SKILLS.acid.base.melt; if (e && !e.dead) { dmgEnemy(s, e, M.dmg * (ENEMIES[e.kind].tier === "boss" ? M.boss : 1), 0, 0, "acidPop"); if (!e.dead) acidOn(s, e, acidP(s), 0); }
      if (M.aoe) aoe(s, L.x, L.y, M.r, M.aoe, 0, 0, "acidPop");   // (0.5) 용해 폭발 = 주변 피해
      s.ev.push({ type: "fx", k: "melt", x: L.x, y: L.y, r: 20, snd: "bombLand", big: true });
    }
  }
  if (s.later.length > 120) s.later.length = 120;
}

function bloom96(s,c,pos,k,root=false){
  El.effect(s,c,pos,k.r,"pulse");
  for(const o of s.en){
    if(o.dead||o.st==="enter"||dist(pos,o)>k.r)continue;
    El.elementalDamage(s,c,o,c.damage*k.power,dmgEnemy,0,0,"shot");
    if(root&&!BOSS_DEFS[o.kind])o.rootT=Math.max(o.rootT||0,k.root);
  }
}
function styleHit96(s,b,e){
  const c=b.cast,p=s.p,base=STYLE96[c.element];
  const k=CFG.live97.balance?{...base,power:CFG.live97[c.element]}:base;
  if(c.element==="fire"){
    p.heat96=((p.heat96||0)+1)%k.interval;
    if(!p.heat96)bloom96(s,c,e,k);
  }else if(c.element==="water"){
    let best=null,d=k.reach;
    for(const o of s.en){
      if(o===e||o.dead||o.st==="enter")continue;
      const r=dist(e,o);
      if(r<d){best=o;d=r;}
    }
    if(best)secondary(s,e,Math.atan2(best.y-e.y,best.x-e.x),k.power,"bounce",e.id);
  }else if(c.element==="grass"){
    const seeds=s.el.seeds??=[];
    if(seeds.length>=k.cap)seeds.shift();
    seeds.push({x:e.x,y:e.y,cast:c,at:s.t+k.delay});
  }
}
function grow96(s){
  const seeds=s.el.seeds,k=STYLE96.grass;
  if(!seeds)return;
  for(let i=seeds.length-1;i>=0;i--){
    const z=seeds[i],forced=s.p.dashT>0&&dist(s.p,z)<=k.force;
    if(!forced&&s.t<z.at)continue;
    seeds.splice(i,1);
    bloom96(s,z.cast,z,CFG.live97.balance?{...k,power:CFG.live97.grass}:k,forced);
  }
}
function extra96(s,c){
  if(!CFG.combos96)return "";
  for(const [a,[b,label]] of Object.entries(PAIRS96)){
    if((c.id===a&&s.cards[b])||(c.id===b&&s.cards[a]))return label;
  }
  return "";
}
function secondary(s,pos,a,power,kind,skip=0,pierce=0){
  if(s.shots.length>=BR.shots)return;
  const cast=El.cast(s,"shot"),v=SKILL_DEFS.shot.speed;
  cast.damage*=power;
  cast.turn=kind==="nova"&&path99(s,"nova95")==="A"?E99.turn:0;
  s.shots.push({cast,secondary:kind,x:pos.x,y:pos.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.8,r:2.5,pierce,hits:0,hitIds:skip?[skip]:[]});
}
function wings(s,pos,a,scale=1){
  for(const d of [-1,1])secondary(s,pos,a+d*.32,BR.volley*scale,"fan");
}
function evolved97(s){
  return CFG.buildCards&&CFG.live97.evolution&&s.bossKills>=1;
}
function path99(s,id){
  return CFG.choice99&&evolved97(s)&&s.cards[id]?s.evo99?.[id]:null;
}
function offer99(s){
  if(!CFG.choice99||!s.el||s.offer||s.bossOffer||!evolved97(s)||s.mode!=="play")return;
  const card=BUILD_CARDS.find(c=>s.cards[c.id]&&!path99(s,c.id));
  if(!card)return;
  s.offer=E99.options[card.id].map(([name,desc],i)=>({
    kind:"evolve",base:card.id,parent:card.name,id:card.id+"_"+i,
    path:i?"B":"A",name,desc,rarity:"epic",fx:{}
  }));
  s.ev.push({type:"offer",n:2});
}
function buildTick(s){
  const q=s.el.rapid99;
  if(q&&q.next<=s.t){
    secondary(s,s.p,q.angle,E99.rapidPower,"fan");
    if(--q.count<=0)delete s.el.rapid99;
    else q.next+=E99.rapidGap;
  }
  delete s.el.clone;                                                  // (1.13) 예전 저장의 분신 정리
  const w=s.el.wave113;
  if(w&&s.t>=w.at){delete s.el.wave113;if(w.field===s.el.field)shockAt(s,w.x,w.y,w.r,w.power,false);}
}
// (1.13) 점액 충격파: 대시가 끝난 자리에서 원소 충격파(구 점액 분신 대체 · 카드 id mirror95 유지)
// 진화 A 넓은 충격파(반경 1.5배) · B 여진(0.35초 뒤 같은 자리 한 번 더) · 세 갈래와 조합: 충격파 때 4방향 탄
function shock113(s){
  const p=s.p,mode=path99(s,"mirror95"),r=BR.wave*(mode==="A"?1.5:1),power=BR.wavePower*(evolved97(s)?1.25:1);
  shockAt(s,p.x,p.y,r,power,true);s.ev.push({type:"shock113",x:p.x,y:p.y});
  if(mode==="B")s.el.wave113={x:p.x,y:p.y,r,power:power*.8,at:s.t+.35,field:s.el.field};
}
function shockAt(s,x,y,r,power,first){
  const c=s.p.castDash||El.cast(s,"dash");
  bloom96(s,c,{x,y},{r,power});
  if(first&&s.cards.fan95)for(let i=0;i<4;i++)secondary(s,{x,y},i*Math.PI/2+Math.PI/4,BR.clone,"fan");
}
export function step(s, inp, dt) {
  const ev0 = s.ev.length, r = stepCore(s, inp, dt);
  if (s.event && s.mode === "play") bmStep(s, dt, ev0);   // (1.22) 고대진화
  return r;
}
function stepCore(s, inp, dt) {
  if(s.el?.pending)return;
  if (s.mode !== "play") return;
  const previousCharge=s.el?.charge;
  if(s.el&&CFG.styles96)grow96(s);
  if(s.el) El.tick(s,inp,dt,viewTarget,dmgEnemy,knock);
  if(s.el&&CFG.buildCards){
    buildTick(s);
    if(s.cards.nova95&&s.el.charge<previousCharge&&inp.skill?.[2]){
      if(CFG.combos96&&s.cards.mirror95)shockAt(s,s.p.x,s.p.y,BR.wave,BR.wavePower,false);   // 별똥비 + 충격파 조합
      const spokes=BR.spokes+(evolved97(s)?4:0);
      for(let i=0;i<spokes;i++)secondary(s,s.p,Math.atan2(s.p.fy,s.p.fx)+i*Math.PI*2/spokes,BR.burst,"nova",0,s.cards.feast95?2:0);
    }
  }
  if(s.mode!=="play") return;
  knightStep(s, dt);
  // 히트 스톱·슬로모션은 연출(JuiceManager)이 timeScale로 처리 → 로직은 받은 dt만 사용(봇·Unity 동일)
  if ((s.comboT -= dt) <= 0 && s.combo) { s.combo = 0; s.comboMark = 0; s.ev.push({ type: "comboEnd" }); }
  s.t += dt;
  const p = s.p, sated = p.satedT > 0;

  // 분열 페널티(크기·속도), 포만감 버프
  const SPL = has(s, "split") ? splitP(s) : null;
  { const G = SKILLS.devour.grow, SP = SKILLS.devour.base.spit; p.size = 1 + G.max * Math.min(s.belly.length, SP.max) / SP.max; if (s.bm) p.size *= BOSS_FORM.size; }   // 포식 성장(최대 2배)
  const yOn = gooOn(s, "yellow"), CM = s.cm;
  const env=El.reaction(s);
  const spdMul = (env.move||1) * (sated ? 1.3 : 1) * (1 + s.mods.spd + CM.spd + (yOn ? CM.zap : 0) + (s.boon ? s.boon.spd : 0)), rate = (env.rate||1) * (sated ? 1.5 : 1) * (1 + CM.rate + (s.boon ? s.boon.haste : 0)) * (yOn ? GOO.colors.yellow.cdRate + CM.haste : 1);   // 노랑 = 공격 속도

  // 입력 → 이동
  const ml = Math.hypot(inp.mx, inp.my);
  if (ml > 0.15) { p.fx = inp.mx / ml; p.fy = inp.my / ml; }
  for (const id of s.slots) if (id && id!=="ult") s.cd[id] -= dt * rate;   // 기술마다 독립 쿨타임(서로 막지 않음)
  const pressed = id => { const i = s.slots.indexOf(id); return i >= 0 && !!(inp.skill && inp.skill[i]); };
  s.castNow = false;
  const want = id => { const w = pressed(id) && s.cd[id] <= 0 && !(p.slam && id !== "slam"); if (w && id !== "split") s.castNow = true; return w; };   // 내려찍기 도약 중엔 다른 기술 대기

  // ── 돌진(기술): 버퍼 + 조준(마우스) ──
  const priorX=p.x,priorY=p.y;
  if(p.caught110&&(!CFG.combat109||!CFG.absorb110||!s.el||p.caught110.until<=s.t||p.caught110.field!==s.el.field))delete p.caught110;
  const DP = has(s, "dash") ? dashP(s) : null;
  const dPress = DP && pressed("dash"), dEdge = dPress && !s.dashPrev; s.dashPrev = dPress;   // 누르는 순간에만 입력 버퍼(꾹 누르고 있으면 쿨타임 끝나자마자 한 번 더 나가던 문제)
  if (dEdge) { const al = Math.hypot(inp.ax || 0, inp.ay || 0); p.buf = P.buffer; p.bax = al ? inp.ax / al : 0; p.bay = al ? inp.ay / al : 0; }
  const surf=CFG.styles96&&CFG.playerElements&&s.el?.id==="water"&&p.surfUntil>s.t;
  if (DP && p.buf > 0 && (s.cd.dash <= 0||surf) && p.dashT <= 0 && !p.slam) {
    if (p.bax || p.bay) { p.fx = p.bax; p.fy = p.bay; }
    else {                                                           // 조준 보정: 바라보는 방향 부채꼴 안의 가장 가까운 적 쪽으로 살짝 꺾음
      const M = DP.magnet; let best = null, bd = M.r;
      for (const e of s.en) { if (e.dead) continue; const d = dist(e, p); if (d > bd) continue;
        const dot = ((e.x - p.x) * p.fx + (e.y - p.y) * p.fy) / (d || 1); if (dot > Math.cos(M.cone)) { bd = d; best = e; } }
      if (best) { const d = dist(best, p) || 1; p.fx = (best.x - p.x) / d; p.fy = (best.y - p.y) / d; }
    }
    if (s.el) p.castDash=El.cast(s,"dash");
    if(CFG.combat109&&s.el){p.rewarded=false;p.reflected=false;p.dashStart=s.t;}
    p.dashT = surf?STYLE96.water.second:P.dashTime; p.trail96=0; p.buf = 0; p.dx = p.fx; p.dy = p.fy; p.hitIds = []; p.armor = DP.armor;
    if(CFG.styles96&&CFG.playerElements&&s.el?.id==="water")p.surfUntil=surf?0:s.t+STYLE96.water.window;
    if(surf)s.cd.dash=Math.max(s.cd.dash,STYLE96.water.second);
    else if (DP.charges > 1 && s.dashCh > 1) { s.dashCh--; s.cd.dash = 0.12; } else { s.dashCh = DP.charges; s.cd.dash = DP.cd; }
    s.ev.push({ type: "dash", dx: p.dx, dy: p.dy });
  }
  if (p.tmp > 0 && (p.tmpT -= dt) <= 0) { p.tmp = 0; s.ev.push({ type: "tmpGone" }); }   // 임시 하트 10초
  p.buf -= dt; p.inv -= dt; p.flash -= dt; p.castT -= dt; p.satedT -= dt; p.shieldT -= dt; p.auraT -= dt;
  if (p.dashT > 0) {
    if(CFG.styles96&&CFG.playerElements&&s.el&&p.castDash?.element==="fire"&&(p.trail96-=dt)<=0){
      const k=STYLE96.fire;
      El.zone(s,p.castDash,p,k.trail,k.time,k.dps);
      p.trail96+=P.dashTime/3;
    }
    p.dashT -= dt;
    p.x += p.dx * P.dashSpeed * dt; p.y += p.dy * P.dashSpeed * dt;
    if (p.dashT <= 0) {
      p.vx = p.dx * P.speed * P.dashCarry; p.vy = p.dy * P.speed * P.dashCarry; s.ev.push({ type: "dashEnd" });
      if (s.el && CFG.buildCards && s.cards.mirror95) shock113(s);   // (1.13) 점액 충격파(구 점액 분신)
      if (s.mods.dashLand) { aoe(s, p.x, p.y, TRAIL.land.r, TRAIL.land.dmg * s.atkMul, 0, 0.5, "slam"); s.ev.push({ type: "fx", k: "rush", x: p.x, y: p.y, snd: "split" }); }   // (0.9) 말랑 착지
      p.inv = Math.max(p.inv, p.armor ? FE.armorIframes : FE.dashIframes);      // 돌진 직후 짧은 무적 → 박고 바로 맞지 않음
      if (DP && DP.wave) { aoe(s, p.x, p.y, DP.wave.r, DP.wave.dmg, DP.wave.slow || 0, 0.5, "dash"); s.ev.push({ type: "wave", x: p.x, y: p.y, r: DP.wave.r }); }
    }
  } else if (p.slam) {                                              // 내려찍기: 웅크림(정지) → 도약(목표 지점으로 포물선, 무적) → 착지
    const S = p.slam; S.t -= dt;
    if (S.ph === 0 && S.t <= 0) { S.ph = 1; S.t = S.air; s.ev.push({ type: "fx", k: "leap", x: p.x, y: p.y, snd: "dash" }); }
    else if (S.ph === 1) { const k = 1 - Math.max(0, S.t) / S.air; p.x = S.sx + (S.tx - S.sx) * k; p.y = S.sy + (S.ty - S.sy) * k; p.inv = Math.max(p.inv, 0.05);
      if (S.t <= 0) { slamLand(s, slamP(s), p.x, p.y); p.slam = null; p.inv = Math.max(p.inv, 0.25); } }
    p.vx = p.vy = 0;
  } else {
    const k = Math.min(1, ml), sp = P.speed * spdMul * (s.bm ? BOSS_FORM.speed : 1), tx = (ml ? inp.mx / ml : 0) * k * sp, ty = (ml ? inp.my / ml : 0) * k * sp;
    const responsive=CFG.combat109&&s.el;
    let a = tx || ty ? P.accel : responsive?FEEL.brake:P.decel;
    if (tx * p.vx + ty * p.vy < 0) {
      if(responsive&&Math.hypot(p.vx,p.vy)>P.speed*.6&&!(s.t<p.turnEnd)){
        s.ev.push({type:"turn",dx:p.vx/P.speed,dy:p.vy/P.speed});
        p.turnEnd=s.t+.14;
      }
      a *= responsive?FEEL.turn:P.turnMul;
    }
    const ex = tx - p.vx, ey = ty - p.vy, el = Math.hypot(ex, ey), m = a * dt;
    if (el <= m) { p.vx = tx; p.vy = ty; } else { p.vx += ex / el * m; p.vy += ey / el * m; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  if (p.lungeT > 0) { const L = p.lunge, k = Math.min(dt, p.lungeT); p.x += L.dx * k; p.y += L.dy * k; p.lungeT -= dt; }   // 포식 짧은 돌진
  if (!p.slam || p.slam.ph !== 1) obstPush(s, p, P.r * (p.size || 1));   // (0.6) 바이옴 장애물(내려찍기 공중일 땐 넘어감)
  const casters = SPL && SPL.twinOn && s.minis.length ? [p, ...s.minis.slice(0, SPL.twin.max)] : [p];   // 완전체 복제(B): 분신도 본체 기술을 복제 시전

  // ── 점액탄: 적중 = 둔화 · 점액(2단계) · 3초 뒤 폭발(3단계) · 웅덩이(4단계) · A 감염 / B 응축 ──
  if (s.el && want("shot")) {
    const o=SKILL_DEFS.shot,c=El.cast(s,"shot"),t=viewTarget(s,p.x,p.y);
    const mineral=!t&&s.explore&&s.ores.find(o=>o.site==="crystal"&&!o.dead&&dist(o,p)<78&&inView(s,o));
    const a=t?Math.atan2(t.y-p.y,t.x-p.x):mineral?Math.atan2(mineral.y-4-p.y,mineral.x-p.x):Math.atan2(p.fy,p.fx),v=o.speed*(env.speed||1);
    const big=!!(CFG.combat109&&p.focusEnd>s.t);
    const strafe=CFG.combat109&&t&&Math.abs(p.vx*Math.sin(a)-p.vy*Math.cos(a))>P.speed*FEEL.strafeThreshold;
    const speed=v*(big?FEEL.focusSpeed:strafe?FEEL.strafeSpeed:1);
    if(big){
      p.focusEnd=0;
      c.damage*=FEEL.focusPower;
      s.stats.powerShots=(s.stats.powerShots||0)+1;
    }
    s.cd.shot=El.cooldown(s,"shot");
    const fed=!!(CFG.buildCards&&s.cards.feast95&&p.fed);
    if(fed){c.damage*=BR.feed;p.fed=false;}
    if(CFG.buildCards&&s.cards.fan95){
      p.fanIndex=((p.fanIndex||0)+1)%(evolved97(s)?2:BR.interval);
      if(p.fanIndex===0){
        const mode=path99(s,"fan95");
        if(mode==="B")s.el.rapid99={angle:a,count:3,next:s.t+E99.rapidGap};
        else if(mode==="A")for(const d of [-2,-1,1,2])secondary(s,p,a+d*.24,E99.fanPower,"fan");
        else wings(s,p,a);
      }
    }
    if(s.cards.grassHigh&&(p.still113||0)>=EC.lines.bloom.still){c.damage*=1+EC.lines.bloom.power*s.cards.grassHigh;p.still113=0;s.ev.push({type:"bloom113",x:p.x,y:p.y});}   // (1.13) 개화 일격
    s.shots.push({cast:c,primary:true,big:big||fed,fed,x:p.x,y:p.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:o.life*v/speed,r:fed?6:o.r,pierce:fed?(path99(s,"feast95")==="B"?Number.MAX_SAFE_INTEGER:evolved97(s)?4:2):0,hits:0,hitIds:[]});
    if(s.bm)bmShot(s,a,speed,c);   // (1.22) 고대진화: 3갈래 탄
    const counter110=releaseCapture(s,a);
    s.ev.push({type:"shoot",dx:Math.cos(a),dy:Math.sin(a),big,counter110});
  } else if (!s.el && want("shot")) {
    const o = shotP(s); s.cd.shot = o.cd; let base = 0;
    for (const c of casters) {                                         // 적이 없으면 바라보는 방향으로 발사
      const t = viewTarget(s, c.x, c.y);
      base = t ? Math.atan2(t.y - c.y, t.x - c.x) : Math.atan2(p.fy, p.fx);
      s.shots.push({ x: c.x, y: c.y, vx: Math.cos(base) * o.speed, vy: Math.sin(base) * o.speed, life: o.life, r: o.r, dmg: o.dmg * cmOf(c),
                     pierce: 0, pierceMul: 1, hits: 0, hitIds: [], goo: true });
    }
    s.ev.push({ type: "shoot", dx: Math.cos(base), dy: Math.sin(base), big: false });
  }
  for (const b of s.shots) {
    if(b.home){                                                       // (1.13) 튕김탄: 플레이어 쪽으로 돌아오지 않고 근처 적에게 튕김
      let t=b.target!=null&&s.en.find(e=>e.id===b.target&&!e.dead&&e.st!=="enter"&&!b.hitIds.includes(e.id));
      if(!t){t=bounceTarget(s,b);b.target=t?t.id:null;}
      if(!t){b.life=0;continue;}
      const d=dist(t,b)||1,speed=SKILL_DEFS.shot.speed*1.25;
      b.vx=(t.x-b.x)/d*speed;b.vy=(t.y-b.y)/d*speed;
    }else if(b.cast?.turn) {
      const t=viewTarget(s,b.x,b.y);
      if(t) {
        const v=Math.hypot(b.vx,b.vy),a=Math.atan2(b.vy,b.vx),d=Math.atan2(t.y-b.y,t.x-b.x)-a;
        const turn=b.cast.turn*dt,angle=a+Math.max(-turn,Math.min(turn,Math.atan2(Math.sin(d),Math.cos(d))));
        b.vx=v*Math.cos(angle); b.vy=v*Math.sin(angle);
      }
    }
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const e of s.en) {
      if (e.dead || b.hits > b.pierce || b.hitIds.includes(e.id) || Math.hypot(e.x - b.x, e.y - b.y) > b.r + ENEMIES[e.kind].r*(e.fieldScale||1)) continue;
      const v = Math.hypot(b.vx, b.vy) || 1, kn = b.mini ? 0.5 : b.push ? 2.5 : 1;
      if (b.slow) { e.slowT = Math.max(e.slowT, b.slow); e.slowK = Math.min(e.slowT > b.slow ? e.slowK : 1, b.slowK); }
      if (b.cast) {
        if(CFG.combat109&&e.st!=="enter")s.ev.push({type:"strike",x:e.x,y:e.y,dx:b.vx/v,dy:b.vy/v,big:b.big||b.returned,element:b.cast.element});
        if(b.captured&&!b.hits&&e.st!=="enter"){
          s.stats.counterHits110=(s.stats.counterHits110||0)+1;
          s.ev.push({type:"impact110",element:b.captured,x:e.x,y:e.y,dx:b.vx/v,dy:b.vy/v});
        }
        if(b.secondary||b.home||b.captured)El.elementalDamage(s,b.cast,e,b.cast.damage,dmgEnemy,0,0,"shot");
        else El.impact(s,b.cast,e,dmgEnemy,knock);
        if(!b.hits&&e.st!=="enter"&&b.cast.field===s.el?.field){
          if(b.home&&path99(s,"reflux95")==="A")bloom96(s,b.cast,e,E99.blast);
          if(b.home&&b.primary&&path99(s,"reflux95")==="B"){
            s.el.caught99=((s.el.caught99||0)+1)%E99.healCount;
            if(!s.el.caught99&&p.hp<p.max){p.hp++;s.ev.push({type:"heal",hp:p.hp});}
          }
          if(b.home&&CFG.combos96&&b.fed)El.charge(s,STYLE96.refund);
          if(!b.home&&b.fed&&path99(s,"feast95")==="A")bloom96(s,b.cast,e,E99.feast);
          if(!b.home&&b.secondary==="shard"&&path99(s,"cleave95")==="B"){
            for(const side of [-1,1])secondary(s,b,Math.atan2(b.vy,b.vx)+side*BR.angle,E99.split,"chip",e.id);
          }
        }
        if(CFG.styles96&&CFG.playerElements&&b.primary&&!b.home&&!b.hits&&e.st!=="enter")styleHit96(s,b,e);
        if(CFG.buildCards&&(b.primary||(CFG.combos96&&b.secondary==="fan"))&&!b.home&&!b.hits&&s.cards.cleave95&&e.st!=="enter"){
          const a=Math.atan2(b.vy,b.vx);
          const mode=path99(s,"cleave95");
          const offsets=mode==="A"?[-2,-1,0,1,2]:mode==="B"||!evolved97(s)?[-1,1]:[-1,0,1];
          for(const side of offsets)secondary(s,b,a+side*BR.angle,mode==="A"?E99.split:BR.shard,"shard",e.id);
        }
      }
      else if (b.goo) gooShotHit(s, b, e);
      else if (b.acid) acidShotHit(s, b, e);
      else dmgEnemy(s, e, b.dmg * (b.hits >= 1 ? b.pierceMul : 1), b.vx / v * kn, b.vy / v * kn, b.spit ? "spit" : b.mini ? "split" : "shot");
      b.hitIds.push(e.id); b.hits++; if (b.home) b.target = null;
      if (b.hits > b.pierce) { if (b.spit) spitLand(s, b); b.life = 0; b.hitE = true; break; }
    }
    if (b.life > 0) for (const o of s.ores) {                                  // 탄이 돌더미에 맞으면 캐고 소모
      if (o.dead || (o.site&&o.site!=="crystal") || (b.oreIds && b.oreIds.includes(o.id)) || Math.hypot(o.x - b.x, o.y - 4 - b.y) > b.r + MANA.r) continue;
      (b.oreIds || (b.oreIds = [])).push(o.id); oreStrike(s, o, b.x - b.vx * 0.02, b.y - b.vy * 0.02); b.hits++;
      if (b.hits > b.pierce) b.life = 0; break;
    }
    if(b.life<=0&&CFG.buildCards&&s.cards.reflux95&&!b.home&&(b.primary||b.secondary==="shard")&&b.cast.field===s.el.field){
      const t=bounceTarget(s,b);
      if(t){b.home=true;b.target=t.id;b.life=1.45;b.cast={...b.cast,damage:b.cast.damage*BR.recall,turn:0};
        b.hits=0;b.hitE=false;b.pierce=evolved97(s)?4:1;}
    }
    if (b.life <= 0 && !b.hitE && b.spit) spitLand(s, b);
    if (b.life <= 0 && !b.hitE && b.acid) { const A = acidP(s); if (A.poolOn) addPool(s, b.x, b.y, A.poolR, A.pool.life, "acid"); s.ev.push({ type: "fx", k: "acidSplat", x: b.x, y: b.y }); }   // 빗나가도 바닥에 고임
  }
  s.shots = s.shots.filter(b => b.life > 0);

  // ── 포식: 가장 가까운 1마리에게 짧게 돌진해 삼킴 + 주변 적 모두 피해 · 대상이 없으면 삼킨 적 뱉기 · 분열 중엔 미니마다 ──
  if (want("devour")) {
    const o = devP(s), l = s.lv.devour; let any = false;
    s.cd.devour = 0.5;
    for (const c of casters) {
      const sz = c === p ? p.size : 0.8;
      const e = nearest(s, c.x, c.y, o.range + 8, e => Math.hypot(e.x - c.x, e.y - c.y) < o.range * sz + ENEMIES[e.kind].r);
      if (!e) {
        const ore = oreNear(s, c.x, c.y, o.range * sz + MANA.r + 6);   // (0.42) 근처에 적이 없으면 돌더미를 깨물어 캠
        if (ore) {
          any = true; s.cd.devour = o.cd * 0.5;
          const d = Math.hypot(ore.x - c.x, ore.y - c.y) || 1, go = Math.min(o.lunge.d, Math.max(0, d - MANA.r));
          if (c === p) { p.lunge = { dx: (ore.x - p.x) / d * go / o.lunge.t, dy: (ore.y - p.y) / d * go / o.lunge.t }; p.lungeT = o.lunge.t; p.castT = o.cast; }
          else { c.x += (ore.x - c.x) / d * go; c.y += (ore.y - c.y) / d * go; }
          s.ev.push({ type: "devour", x: ore.x, y: ore.y, lunge: true }); oreStrike(s, ore, c.x, c.y); continue;
        }
        if (!s.belly.length) continue;
        const SP = o.spit, col = s.belly.shift(), t = viewTarget(s, c.x, c.y), a = t ? Math.atan2(t.y - c.y, t.x - c.x) : Math.atan2(p.fy, p.fx);
        s.shots.push({ x: c.x, y: c.y, vx: Math.cos(a) * SP.speed, vy: Math.sin(a) * SP.speed, life: SP.life, r: SP.r, dmg: SP.dmg * cmOf(c), pierce: 0, pierceMul: 1, hits: 0, hitIds: [], spit: col });
        s.ev.push({ type: "spit", col, dx: Math.cos(a), dy: Math.sin(a), left: s.belly.length });
        s.cd.devour = Math.max(s.cd.devour, o.spit.cd); any = true; continue;
      }
      any = true; s.cd.devour = o.cd;
      // 짧은 돌진: 대상 쪽으로 lunge.d(도트)만큼(대상에 닿기 직전까지)
      const d = Math.hypot(e.x - c.x, e.y - c.y) || 1, go = Math.min(o.lunge.d, Math.max(0, d - 4));
      if (c === p) { p.lunge = { dx: (e.x - p.x) / d * go / o.lunge.t, dy: (e.y - p.y) / d * go / o.lunge.t }; p.lungeT = o.lunge.t; p.castT = o.cast; }
      else { c.x += (e.x - c.x) / d * go; c.y += (e.y - c.y) / d * go; }
      const K = ENEMIES[e.kind], ex = e.x, ey = e.y;
      s.ev.push({ type: "devour", x: ex, y: ey, lunge: true });
      let gain = 0;
      if (K.tier === "normal" && !e.evolved && !e.eliteSpawn && !eliteAttack(e)) { kill(s, e, true); gain = 1; }
      else if ((K.tier === "elite" || e.evolved || eliteAttack(e)) && l >= 3 && e.hp <= e.max * 0.2) { kill(s, e, true); gain = 2; }
      else dmgEnemy(s, e, o.eliteDmg * cmOf(c), 0, 0, "devour");
      for (const q of s.en) if (q !== e && !q.dead && Math.hypot(q.x - ex, q.y - ey) < o.area.r + ENEMIES[q.kind].r) {   // 주변 모두 피해
        const qd = Math.hypot(q.x - ex, q.y - ey) || 1; dmgEnemy(s, q, o.area.dmg * cmOf(c), (q.x - ex) / qd, (q.y - ey) / qd, "devour");
      }
      oreHit(s, ex, ey, o.area.r);
      if (l >= 2) aoe(s, ex, ey, o.spray.r, o.spray.dmg * cmOf(c), o.spray.slow, 0.5, "devour");
      if (gain && c === p) { const G = SKILLS.devour.grow, SP = SKILLS.devour.base.spit; s.ev.push({ type: "grow", size: 1 + G.max * Math.min(s.belly.length, SP.max) / SP.max }); }
      if (gain) {                                                       // 포식 = 영구 공격력 소폭 증가 + 회복 스택
        const add = gain > 1 ? CFG.devourAtk.elite : CFG.devourAtk.normal;
        s.atkMul = Math.round((s.atkMul + add) * 1000) / 1000; s.ev.push({ type: "atkUp", mul: s.atkMul });
        if (s.cm.tasty) gooAdd(s, e.col, s.cm.tasty, ex, ey, true);     // 시너지: 맛있는 웅덩이
        s.stacks += gain; say(s, p.x, p.y - 14, `포식 ${Math.min(s.stacks, o.need)}/${o.need}`, "#3fd06c");
        if (s.stacks >= o.need) {
          s.stacks = 0; if (s.t >= (s.devHealAt || 0) && p.hp < p.max) { p.hp++; s.devHealAt = s.t + (o.healCd || 0) * (STAGES[s.stage].healCdMul || 1); s.ev.push({ type: "heal", hp: p.hp }); }
          if (l >= 4) p.satedT = o.sated;
          if (s.branch.devour === "B") { p.shieldT = o.shield; p.auraT = o.shield; }
        }
      }
    }
    if (!any) { p.castT = o.cast * 0.5; s.ev.push({ type: "devour", x: p.x + p.fx * 10, y: p.y + p.fy * 10, empty: true }); }   // 헛입질(연출만)
  }
  if (p.auraT > 0 && (p.auraAcc += dt) >= 0.25) {
    p.auraAcc = 0; const A = SKILLS.devour.base.aura;
    for (const e of s.en) if (!e.dead && dist(e, p) < A.r) dmgEnemy(s, e, A.dps * 0.25, 0, 0, "aura");
  }



  // ── 분열: 분열체(미니) 소환 → 적에게 돌진해 접촉 피해 · 본체는 그대로 ──
  if (SPL) {
    if (want("split") && s.minis.length < SPL.max) {
      const n = Math.min(SPL.n, SPL.max - s.minis.length);
      for (let i = 0; i < n; i++) addMini(s, SPL, p.x + (rand(s) - 0.5) * 8, p.y + (rand(s) - 0.5) * 6);
      s.cd.split = SPL.cd; s.ev.push({ type: "split", x: p.x, y: p.y, n: s.minis.length });
    }
    if (s.castNow && SPL.mirror && !SPL.twinOn) {                     // 3단계: 본체가 공격하면 같은 대상을 함께 공격
      const t = viewTarget(s, p.x, p.y);
      if (t) for (const m of s.minis) if (!m.latch) { m.focus = t; m.cd = Math.min(m.cd, 0.05); m.dashT = 0.16; }
    }
    if (SPL.rushOn && s.minis.length >= SPL.rush.at && (s.rushCd = (s.rushCd || 0) - dt) <= 0) {   // A: 일정 수 이상이면 동시 돌진
      s.rushCd = SPL.rush.cd; for (const m of s.minis) { m.latch = null; m.dashT = 0.3; m.rush = 0.5; m.cd = 0; }
      s.ev.push({ type: "fx", k: "rush", x: p.x, y: p.y, snd: "split" });
    }
    const n = s.minis.length, rot = s.t * 1.6;
    s.minis.forEach((m, k) => {
      m.t -= dt; m.cd -= dt * rate; m.dashT -= dt; m.rush -= dt; m.born -= dt;
      if (m.t <= 0) { m.dead = true; miniGone(s, m, SPL); return; }
      if (SPL.twinOn) {                                              // B: 본체 양옆을 따라다니며 기술을 복제 시전(casters)
        const a = k ? 1 : -1, tx = p.x + a * 16, ty = p.y + 2, d = Math.hypot(tx - m.x, ty - m.y) || 1, sp = Math.min(SPL.speed * 1.4, d * 8);
        m.x += (tx - m.x) / d * sp * dt; m.y += (ty - m.y) / d * sp * dt;
        const T = SPL.twin, e2 = m.cd <= 0 && nearest(s, m.x, m.y, T.reach);   // (밸런스) 분신도 가까운 적을 직접 때림(점액 파동)
        if (e2) { m.cd = T.hitCd; aoe(s, e2.x, e2.y, T.hitR, SPL.atk * T.mul * miniMul(s, SPL), 0, 0, "split"); s.ev.push({ type: "fx", k: "miniHit", x: e2.x, y: e2.y }); }
        else if (m.cd <= 0) { const o = oreNear(s, m.x, m.y, T.reach); if (o) { m.cd = T.hitCd; oreStrike(s, o, m.x, m.y); s.ev.push({ type: "fx", k: "miniHit", x: o.x, y: o.y }); } }   // (0.42) 적이 없으면 돌더미
        return;
      }
      if (m.latch && (m.latch.dead || dist(m, m.latch) > 30)) m.latch = null;
      if (m.focus && m.focus.dead) m.focus = null;
      const e = m.latch || m.focus || nearest(s, m.x, m.y, 110, q => dist(q, p) < 170);
      const ore = m.born <= 0 && !e ? oreNear(s, p.x, p.y, 80) : null;   // (0.42) 적이 없으면 본체 근처 돌더미를 캠
      if (ore) {
        const d = dist(m, ore) || 1;
        if (d > MANA.r + 3) { m.x += (ore.x - m.x) / d * Math.min(SPL.speed * dt, d); m.y += (ore.y - m.y) / d * Math.min(SPL.speed * dt, d); }
        else if (m.cd <= 0) { m.cd = SPL.hitCd; oreStrike(s, ore, m.x, m.y); s.ev.push({ type: "fx", k: "miniHit", x: ore.x, y: ore.y }); }
        return;
      }
      if (m.born > 0 || !e) {                                        // 대기: 본체 주위를 돎
        const a = rot + k / Math.max(1, n) * Math.PI * 2, rr = SPL.ring + n, tx = p.x + Math.cos(a) * rr, ty = p.y + Math.sin(a) * rr * 0.75;
        const d = Math.hypot(tx - m.x, ty - m.y) || 1, sp = Math.min(SPL.speed, d * 9); m.x += (tx - m.x) / d * sp * dt; m.y += (ty - m.y) / d * sp * dt; return;
      }
      const R0 = ENEMIES[e.kind].r;
      if (m.latch) { m.x = e.x + m.ox; m.y = e.y + m.oy; }           // 4단계: 달라붙어 지속 피해
      else { const d = dist(m, e) || 1, sp = SPL.speed * (m.dashT > 0 ? 2.4 : 1); if (d > R0 + 2) { m.x += (e.x - m.x) / d * Math.min(sp * dt, d); m.y += (e.y - m.y) / d * Math.min(sp * dt, d); } }
      if (m.latch && SPL.swarm && (m.lat = (m.lat || 0) + dt) >= 0.5) { m.lat = 0; dmgEnemy(s, e, SPL.latch.dps * 0.5 * miniMul(s, SPL), 0, 0, "split"); }
      if (m.cd <= 0 && dist(m, e) < R0 + 5) {
        const bond = SPL.swarm && s.minis.some(o => o !== m && dist(o, m) < SPL.bond.r);   // 4단계: 서로 가까우면 공격 속도 증가
        m.cd = SPL.hitCd / (bond ? SPL.bond.rate : 1);
        const d = dist(m, e) || 1; dmgEnemy(s, e, SPL.atk * SPL.mul * miniMul(s, SPL) * (m.rush > 0 ? SPL.rush.mul : 1), (e.x - m.x) / d * 0.6, (e.y - m.y) / d * 0.6, "split");
        s.ev.push({ type: "fx", k: "miniHit", x: e.x, y: e.y });
        if (SPL.swarm && !m.latch && !e.dead) { m.latch = e; m.ox = (m.x - e.x) * 0.6; m.oy = (m.y - e.y) * 0.6; }
      }
    });
    if (s.minis.some(m => m.dead)) s.minis = s.minis.filter(m => !m.dead);
  } else if (s.minis.length) s.minis = [];

  // ── 점액 폭탄: 포물선 투척 → 착탄 후 fuse초 뒤 폭발 ──
  if (has(s, "glob") && want("glob")) {
    const G = globP(s);
    for (const c of casters) {
      let t = viewTarget(s, c.x, c.y);
      if (!t || dist(t, c) >= G.range) t = oreNear(s, c.x, c.y, G.range) || t;   // (0.42) 적이 없으면 가까운 돌더미로 던짐
      const tx = t && dist(t, c) < G.range ? t.x : c.x + p.fx * G.fwd, ty = t && dist(t, c) < G.range ? t.y : c.y + p.fy * G.fwd;
      s.globs.push({ sx: c.x, sy: c.y, tx, ty, t: 0, dur: G.flight, mul: cmOf(c) });
    }
    s.cd.glob = G.cd; s.ev.push({ type: "globThrow", n: 1 });
  }
  if (s.globs.length || s.gbombs.length || s.seeks.length || s.holes.length || s.blobs.length) {
    const G = globP(s);
    for (const g of s.globs) {                                          // 착탄 → 시한폭탄(바닥에 붙어 부풀어 오름)
      g.t += dt; if (g.t < g.dur) continue;
      g.done = true; s.gbombs.push({ x: g.tx, y: g.ty, t: G.fuse, fuse: G.fuse, mul: g.mul }); s.ev.push({ type: "globDrop", x: g.tx, y: g.ty, sx: g.tx, sy: g.ty, first: true });
    }
    s.globs = s.globs.filter(g => !g.done);
    for (const b of s.gbombs) if ((b.t -= dt) <= 0) { b.done = true; globBoom(s, G, b.x, b.y, b.mul || 1); }
    if (s.gbombs.some(b => b.done)) s.gbombs = s.gbombs.filter(b => !b.done);
    for (const q of s.seeks) {                                          // 4단계: 추적 점액 폭탄
      q.life -= dt; const e = nearest(s, q.x, q.y, 120);
      if (e) { const d = dist(q, e) || 1, ax = (e.x - q.x) / d, ay = (e.y - q.y) / d; q.vx += (ax * G.seek.speed - q.vx) * Math.min(1, dt * 6); q.vy += (ay * G.seek.speed - q.vy) * Math.min(1, dt * 6); if (d < ENEMIES[e.kind].r + 3) q.life = 0; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.life <= 0) { aoe(s, q.x, q.y, G.seek.r, G.seek.dmg * q.mul, 0.6, 0.7, "glob"); s.ev.push({ type: "fx", k: "pop", x: q.x, y: q.y, r: G.seek.r, snd: "boom" }); }
    }
    if (s.seeks.length) s.seeks = s.seeks.filter(q => q.life > 0);
    for (const h of s.holes) {                                          // A: 블랙홀 — 끌어당김 + 지속 피해 → 흡수 수만큼 대폭발
      h.t -= dt; const H = G.hole;
      for (const e of s.en) {
        if (e.dead) continue; const d = Math.hypot(e.x - h.x, e.y - h.y); if (d > H.r + ENEMIES[e.kind].r) continue;
        if (!h.ids.has(e.id)) { h.ids.add(e.id); h.n++; }
        const k = ENEMIES[e.kind].tier === "boss" ? 0.15 : 1; if (d > 3) { e.x += (h.x - e.x) / d * Math.min(d - 2, H.pull * k * dt); e.y += (h.y - e.y) / d * Math.min(d - 2, H.pull * k * dt); }
      }
      if ((h.acc = (h.acc || 0) + dt) >= 0.25) { h.acc = 0; for (const e of s.en) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < H.r * 0.7) dmgEnemy(s, e, H.dps * 0.25 * h.mul, 0, 0, "pool"); }
      if (h.t <= 0) { const dmg = Math.min(H.cap, H.boom + H.per * h.n) * h.mul; aoe(s, h.x, h.y, H.br, dmg, 1.5, 0.5, "glob"); s.ev.push({ type: "fx", k: "holeBoom", x: h.x, y: h.y, r: H.br, snd: "globLand", big: true }); }
    }
    if (s.holes.length) s.holes = s.holes.filter(h => h.t > 0);
    const BL = G.blob;                                                  // B: 점액 군락 — 자폭 슬라임
    for (const m of s.blobs) {
      m.life -= dt; m.hop += dt * 9;
      const e = nearest(s, m.x, m.y, 140);
      if (e) { const d = dist(m, e) || 1; m.x += (e.x - m.x) / d * BL.speed * dt; m.y += (e.y - m.y) / d * BL.speed * dt; if (d < ENEMIES[e.kind].r + 4) m.life = 0; }
      else { const d = dist(m, p) || 1; if (d > 20) { m.x += (p.x - m.x) / d * BL.speed * dt; m.y += (p.y - m.y) / d * BL.speed * dt; } }
      if (m.life <= 0) { m.dead = true; aoe(s, m.x, m.y, BL.r, BL.dmg * m.mul, 0.8, 0.7, "blob"); s.ev.push({ type: "fx", k: "blobPop", x: m.x, y: m.y, r: BL.r, snd: "boom" }); }
    }
    if (s.blobs.length) s.blobs = s.blobs.filter(m => !m.dead);
  }

  // ── 산성액: 전방 발사 → 지속 피해·방어력 감소 · 3단계 끝나면 폭발 전염 · 4단계 바닥에 고임 ──
  if (has(s, "acid") && want("acid")) {
    const A = acidP(s); s.cd.acid = A.cd;
    for (const c of casters) {
      const t = viewTarget(s, c.x, c.y), a = t ? Math.atan2(t.y - c.y, t.x - c.x) : Math.atan2(p.fy, p.fx);
      s.shots.push({ x: c.x, y: c.y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, life: A.life, r: A.r, dmg: A.hit * cmOf(c), pierce: 0, pierceMul: 1, hits: 0, hitIds: [], acid: true });
    }
    s.ev.push({ type: "bomb" });
  }
  s.bombs.length = 0;
  for (const q of s.pools) q.life -= dt;
  s.pools = s.pools.filter(q => q.life > 0);
  if (s.pools.length && (s.poolAcc = (s.poolAcc || 0) + dt) >= 0.25) {   // 바닥 웅덩이: 산성(겹치면 강해짐, 최대 stack) · 점액(둔화)
    s.poolAcc = 0; const A = acidP(s), SH = shotP(s), GL = globP(s);
    for (const e of s.en) {
      if (e.dead) continue;
      let na = 0, goo = null;
      for (const q of s.pools) if (Math.hypot(e.x - q.x, (e.y - q.y) * 1.3) < q.r + ENEMIES[e.kind].r * 0.5) { if (q.kind === "acid") na++; else goo = q; }
      if (na) { dmgEnemy(s, e, A.dps * 0.25 * Math.min(A.pool.stack, na), 0, 0, "pool"); if (A.armOn) { e.poolArm = A.arm; e.poolArmT = 0.35; } if (e.dead) continue; }
      if (goo) { const P0 = goo.src === "glob" ? GL.pool : SH.pool; dmgEnemy(s, e, P0.dps * 0.25, 0, 0, "pool"); e.slowT = Math.max(e.slowT, 0.35); e.slowK = Math.min(e.slowK < 1 ? e.slowK : 1, P0.slow); }
    }
  }

  // ── 내려찍기: 웅크림 → 도약(무적) → 착지 충격파 ──
  if (has(s, "slam") && want("slam") && !p.slam && p.dashT <= 0) {
    const o = slamP(s), e = nearest(s, p.x, p.y, o.leap + 40), d = e ? dist(e, p) || 1 : 1, go = e ? Math.min(o.leap, d) : o.leap * 0.5;
    const ux = e ? (e.x - p.x) / d : p.fx, uy = e ? (e.y - p.y) / d : p.fy;
    p.slam = { ph: 0, t: o.crouch, sx: p.x, sy: p.y, tx: p.x + ux * go, ty: p.y + uy * go, air: o.air, tgt: e ? e.id : 0 };
    p.vx = p.vy = 0; s.cd.slam = o.cd; s.ev.push({ type: "fx", k: "crouch", x: p.x, y: p.y, snd: "globThrow" });
  }
  if (s.qwaves.length || s.qbooms.length || s.rocks.length || s.doom || s.quake || s.cracks.length || s.pillars.length) slamStep(s, dt);

  // ── 적 AI ──
  const C = CFG.chain;
  // 겹침 밀어내기용 격자(16도트 칸): 적끼리 전부 비교(n²) 대신 주변 9칸만 → 적이 많아도 일정
  const GRID = new Map(), gk = (x, y) => ((x >> 4) & 0xffff) * 65536 + ((y >> 4) & 0xffff);
  for (const e of s.en) if (!e.dead) { const k = gk(e.x, e.y); let a = GRID.get(k); if (!a) GRID.set(k, (a = [])); a.push(e); }
  s.atkN = 0; for (const e of s.en) if (!e.dead && !peacefulCreature(s,e) && (e.st === "tele" || e.st === "lunge") && ENEMIES[e.kind].tier !== "boss") s.atkN++;
  let miniDead = false;
  for (const e of s.en) {
    if (e.dead) continue;
    const K = ENEMIES[e.kind];
    statusStep(s, e, dt); if (e.dead) continue;
    e.anim += dt; e.tm -= dt; e.cd -= dt; e.slowT -= dt; e.acidT -= dt; e.poolArmT = (e.poolArmT || 0) - dt; e.atkCd -= dt; e.tcd -= dt; e.hurtT -= dt; e.rootT = (e.rootT || 0) - dt;
    if (e.slowT <= 0) e.slowK = 1;
    let kv = 0;
    if (e.kb) {                                                            // 넉백 진행(ease-out)
      const k = e.kb, t0 = k.t; k.t = Math.min(k.dur, k.t + dt);
      const mv = (ease(k.t / k.dur) - ease(t0 / k.dur)) * k.dist, nx = e.x + k.dx * mv, ny = e.y + k.dy * mv;
      if (blocked(s, nx, ny)) e.kb = null; else { e.x = nx; e.y = ny; kv = mv / dt; }
      if (e.kb && k.t >= k.dur) e.kb = null;
    }
    if (!s.el && kv > C.minSpeed && e.kb) for (const o of gridNear(GRID, e.x, e.y, C.r + K.r * 0.5 + 4)) {   // 연쇄: 밀려난 적이 부딪힘(격자 주변 칸만 → 광역 넉백 때 프레임 튐 방지)
      if (o === e || o.dead || o.tcd > 0 || dist(e, o) > C.r + K.r * 0.5) continue;
      o.tcd = 0.3; o.chain = e.chain + 1; s.stats.maxChain = Math.max(s.stats.maxChain, o.chain + 1);
      dmgEnemy(s, o, C.dmg * (1 + s.mods.chainUp), e.kb.dx * C.keep, e.kb.dy * C.keep, "chain");
      if (o.chain >= 1) say(s, o.x, o.y - 10, `연쇄 ×${o.chain + 1}`, "#ffd55a");
      e.kb.dist *= 0.5;
    } else if (!e.kb) e.chain = 0;
    if (e.burnT > 0) { e.burnT -= dt; if ((e.burnAcc += dt) >= 0.5) { e.burnAcc = 0; dmgEnemy(s, e, GOO.colors.red.burn.dps * 0.5 * (1 + s.cm.burn), 0, 0, "burn"); if (e.dead) continue; } }
    // 목표: 킹 슬라임이 가까우면 어그로
    const tgt = s.king && dist(e, s.king) < dist(e, p) + 30 ? s.king : p, d = dist(e, tgt) || 1;
    const far = K.tier === "boss" && tgt === p ? Math.max(0, d - CFG.bossFight.chaseFrom) : 0;   // 보스전 1:1 — 도망가도 따라옴(멀수록 빨라짐)
    const sp = K.speed * (K.tier === "boss" && s.curse ? 1 + s.curse.bossSpd : 1) * (e.spdMul || 1) * (e.slowT > 0 ? e.slowK : 1) * (1 + Math.min(CFG.bossFight.chaseMax, far / 60)), rooted = e.rootT > 0 || !!e.kb;   // 넉백 중엔 AI 이동 정지
    if (e.rootT > 0) { e.tm += dt; e.cd += dt; }                         // 속박: 이동·공격 정지(상태 타이머도 멈춤)
    const elite=eliteAttack(e);
    if (!elite && e.eliteActive) {e.eliteActive=false;e.st="walk";e.tm=0;}
    const neutral=peacefulCreature(s,e);
    if(e.alt && (!s.el||!CFG.attackVariety||neutral)){
      delete e.alt;
      e.st="walk";
      e.cd=.5;
    }
    if(CFG.phase96&&s.el&&BOSS_DEFS[e.kind]&&!e.awake96&&e.hp<=e.max*.5&&e.st==="walk"){
      e.awake96=true;e.turn=0;
      El.effect(s,{element:BOSS_DEFS[e.kind].affinity},e,32,"pulse");
    }
    if(neutral) neutralStep(s,e,K,dt,rooted);
    else if (!rooted && !(s.el && CFG.attackVariety && variantStep(s,e,tgt,d,elite,dt))) {
      if(s.el && BOSS_DEFS[e.kind]) bossStep(s,e,K,tgt,d,sp,dt,hurtPlayer);
      else if(elite) eliteStep(s,e,elite,tgt,d,Math.min(sp,24),dt,atkFree,hurtPlayer);
      else AI[K.ai || "chase"](s, e, K, tgt, d, sp, dt);
    }
    if (e.st === "tele" && e._ps !== "tele") {
      e.teleAt=s.t;
      if(!e.alt)e.specialNext=true;
    }            // 예고 시작 시각 → 바닥 하이라이트 겹침 순서(늦게 시전한 게 위)
    e._ps = e.st;
    const big = K.r > 8;                                                  // 보스는 칸보다 커서 전체 비교
    for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) for (const o of (big ? (gx || gy ? [] : s.en) : GRID.get(gk(e.x + gx * 16, e.y + gy * 16)) || [])) if (o !== e && !o.dead) {
      const q = dist(e, o), m = (K.r + ENEMIES[o.kind].r) * 0.9;
      if (q > 0 && q < m) { e.x += (e.x - o.x) / q * (m - q) * 0.5; e.y += (e.y - o.y) / q * (m - q) * 0.5; }
    }
    if (!neutral && !rooted && e.atkCd <= 0) for (const m of s.minis) if (!m.dead && m.born <= 0 && dist(e, m) < K.r + 4) {   // 분열체: 적 공격을 맞으면 체력 감소 → 소멸
      m.dead = true; e.atkCd = K.atkCd; killMini(s, m); miniDead = miniDead || m.dead; break;
    }
    if (!neutral && s.king && dist(e, s.king) < K.r + 10 && e.atkCd <= 0) { e.atkCd = K.atkCd; s.king.hp--; s.ev.push({ type: "kingHit", x: s.king.x, y: s.king.y }); }
    if (!e.air && ENEMIES[e.kind].tier !== "boss") obstPush(s, e, ENEMIES[e.kind].r);   // (0.6) 바이옴 장애물(보스·공중은 무시)
    if (dist(e, p) > SPN.despawn) { if (ENEMIES[e.kind].ai === "flee") { e.dead = true; s.ev.push({ type: "escape", name: ENEMIES[e.kind].name }); } else Object.assign(e, ringPos(s), { kb: null }); }   // 멀어진 적은 주변으로 재배치 · (1.13) 도망 상자는 순간이동 대신 도망 성공(튀어 돌아오던 버그)
  }
  if (miniDead) s.minis = s.minis.filter(m => !m.dead);              // 적마다 배열 새로 만들던 것 → 틱당 한 번

  // 퍼펙트 회피: 돌진 중 달려드는 적을 아슬아슬하게 스침 → 슬로모션 + 돌진 쿨 초기화
  if (p.dashT > 0) for (const e of s.en) {
    if (e.dead || e.st !== "lunge" || e.dodged) continue;
    if(CFG.combat109&&s.el&&BOSS_DEFS[e.kind]&&BOSS_DEFS[e.kind].patterns[e.piPattern||0].mode!=="charge")continue;
    if (dist(e, p) < P.r + ENEMIES[e.kind].r + FE.perfectR) {
      e.dodged = true;
      if(CFG.combat109&&s.el&&p.rewarded)continue;
      s.cd.dash = 0;
      rewardDodge(s,"perfectDodge");
      s.ev.push({ type: "perfect", x: p.x, y: p.y }); say(s, p.x, p.y - 16, "퍼펙트!", "#fff7ec");
    }
  }
  // 돌진 타격 / 접촉 피해
  const pr = P.r * p.size;
  for (const e of s.en) {
    if (e.dead) continue;
    const K = ENEMIES[e.kind], d = dist(e, p);
    if (d >= pr + K.r*(e.fieldScale||1) || e.st === "enter" || e.air) continue;           // 보스 등장 중·공중엔 판정 없음
    const nx = (e.x - p.x) / (d || 1), ny = (e.y - p.y) / (d || 1);
    if (p.dashT > 0) {
      if (p.hitIds.includes(e.id)) continue;
      p.hitIds.push(e.id);
      const ctr = e.st === "tele" && (!CFG.combat109||!s.el||e.tm<=FEEL.counterWindow) || e.st === "lunge" && (p.armor || e.tm > (ENEMIES[e.kind].lunge?.time || 0.3) - 0.12);   // 예고 + 돌진 막 시작한 적도 카운터(관대)
      if (ctr && s.el) {
        rewardDodge(s,"counterHit");
        p.inv=Math.max(p.inv,tuned(s)?FEEL.counterInv:SKILL_DEFS.dash.counterInv);
        if(s.t>=(s.el.counterAt||0)) { El.charge(s,UC.counter); s.el.counterAt=s.t+UC.counterIcd; }
      }
      if (ctr) say(s, e.x, e.y - 12, "카운터!", "#5ff0e8");
      s.ev.push({ type: "hit", id: e.id, x: e.x, y: e.y, nx, ny, counter: ctr });
      const D = DP || SKILLS.dash.base;
      const kx = nx * 0.5 + p.dx, ky = ny * 0.5 + p.dy, kl = Math.hypot(kx, ky) || 1, km = D.knock / SKILLS.dash.base.knock;
      if(s.el && p.castDash) El.impact(s,p.castDash,e,dmgEnemy,knock,ctr?P.counterMul:1,kx/kl*km,ky/kl*km);
      else dmgEnemy(s, e, D.dmg * (ctr ? P.counterMul : 1), kx / kl * km, ky / kl * km, "dash");
      if (ctr && !e.dead && K.tier !== "boss") {
        if(e.alt){
          delete e.alt;
          e.cd=1.2;
          e.st="walk";
          e.rootT=Math.max(e.rootT||0,1.2);
        }else{e.st="rest";e.tm=1.2;}
      }
    } else if (!peacefulCreature(s,e) && !eliteAttack(e) && e.st !== "rest" && !(e.rootT > 0) && e.atkCd <= 0) {
      if (STAGES[s.stage].softContact && e.st === "walk" && K.tier !== "boss") { e.atkCd = 0.5; p.vx -= nx * 90; p.vy -= ny * 90; s.ev.push({ type: "bump", x: e.x, y: e.y }); }   // 첫 단계: 걷는 적과 부딪히면 밀리기만
      else if (K.contact) {
        const hits=s.stats.hurt;
        hurtPlayer(s,K.contact+(e.dmgAdd||0));e.atkCd=K.atkCd;
        if(s.el&&CFG.creatureMoves&&e.kind==="bug"&&e.st==="lunge"&&s.stats.hurt>hits){
          p.vx+=e.dx*MOVES.bug.push;p.vy+=e.dy*MOVES.bug.push;
        }
      }
    }
  }

  // 웅덩이 색 흡수: 밟으면 게이지 충전(웅덩이 소멸) · 게이지는 서서히 감소
  for (const c in s.goo) if (s.goo[c] > 0) { const was = gooOn(s, c); s.goo[c] = Math.max(0, s.goo[c] - GOO.decay * (1 - s.cm.decay) * dt); if (was && !gooOn(s, c)) s.ev.push({ type: "gooOff", col: c }); }
  const gr0 = (env.magnet||1) * GOO.r * (1 + s.cm.magnet) * (p.dashT > 0 && s.cm.splash ? s.cm.splash : 1) * (p.dashT > 0 && s.mods.dashPool ? TRAIL.vac.r : 1);   // (0.9) 웅덩이 진공
  if (s.feat.goo) for (const q of s.splats) if (!q.got && q.col && s.t - q.t < 40 && (Math.hypot(q.x - p.x, q.y + 2 - p.y) < gr0 || s.minis.some(m => Math.hypot(q.x - m.x, q.y + 1 - m.y) < 8))) {   // 분열체가 밟아도 흡수
    q.got = true; gooAdd(s, q.col, q.n || GOO.splatGain[q.kind] || 1, q.x, q.y, false, q.affinity,q.bossPool);
    if (q.tutFill && s.el) { s.tutFed113 = true; s.el.charge = Math.max(s.el.charge, UC.cost); s.ev.push({ type: "ultReady" }); }   // (1.22) 튜토리얼 웅덩이 = 원소폭발 즉시 충전 if (s.mods.dashPool && p.dashT > 0) s.cd.dash = Math.max(0, s.cd.dash - TRAIL.vac.cd);
  }
  if ((s.evoAcc = (s.evoAcc || 0) + dt) >= CFG.evo.every) { s.evoAcc = 0; evoStep(s); }   // 방치된 웅덩이 → 원소생물이 흡수해 진화
  if (s.splats.some(q => q.got)) s.splats = s.splats.filter(q => !q.got);

  // 강화석
  for (const g of s.drops) {
    const d = dist(g, p);
    if(CFG.fastPickup&&(g.pull||d<CFG.stoneMagnet*(1+s.cm.magnet))){
      g.pull=true;
      if(pullPickup(g,p,dt,PICK.stoneSpeed,7)){g.got=true;grantStones(s,g.v);s.stats.stones+=g.v;s.ev.push({type:"stone",n:s.stones});}
      continue;
    }
    if (d < CFG.stoneMagnet * (1 + s.cm.magnet)) { g.vx += (p.x - g.x) / (d || 1) * 600 * dt; g.vy += (p.y - g.y) / (d || 1) * 600 * dt; }
    g.vx *= 1 - 4 * dt; g.vy *= 1 - 4 * dt; g.x += g.vx * dt; g.y += g.vy * dt;
    if (d < 7) { g.got = true; grantStones(s,g.v); s.stats.stones += g.v; s.ev.push({ type: "stone", n: s.stones }); }
  }
  s.drops = s.drops.filter(g => !g.got);
  // 회복 하트: 맵 구역마다 배치(처음 가까워질 때 생성) + 적 드랍. 체력이 가득이면 그대로 남음
  const IC = CFG.items.cell * T, gx = Math.floor(p.x / IC), gy = Math.floor(p.y / IC), gr = Math.ceil(s.spawnR / IC);
  for (let y = gy - gr; y <= gy + gr; y++) for (let x = gx - gr; x <= gx + gr; x++) {
    const k = tileKey(x, y); if (s.gen.has(k)) continue; s.gen.add(k);
    if ((x || y) && rand(s) < CFG.items.cellChance * heartRate(s) * (1 + s.mods.heartFind)) s.items.push({ x: (x + 0.15 + rand(s) * 0.7) * IC, y: (y + 0.15 + rand(s) * 0.7) * IC, kind: "heart", pop: 0 });
  }
  // 마나석 돌더미: 구역(MANA.cell 칸)마다 확률로 배치(처음 가까워질 때) · 돌진으로도 캠 · 멀어지면 정리
  const zone=s.el?.field||String(s.stage);
  const recheck=s.oreZone!==zone;
  const beforeOre=s.ores.length;
  const MC = MANA.cell * T, mx0 = Math.floor(p.x / MC), my0 = Math.floor(p.y / MC), mr = Math.ceil(s.spawnR / MC);
  for (let y = my0 - mr; y <= my0 + mr; y++) for (let x = mx0 - mr; x <= mx0 + mr; x++) {
    const k = "m" + x + "," + y; if (s.gen.has(k)) continue; s.gen.add(k);
    if ((x || y) && rand(s) < MANA.chance) s.ores.push({ id: s.nid++, x: (x + 0.2 + rand(s) * 0.6) * MC, y: (y + 0.2 + rand(s) * 0.6) * MC, n: MANA.min + Math.floor(rand(s) * (MANA.max - MANA.min + 1)), cd: 0, dead: false });
  }
  if(recheck||beforeOre!==s.ores.length){
    for(let i=recheck?0:beforeOre;i<s.ores.length;i++)placeOre(s,s.ores[i]);
    for(const q of s.forage?.plants||[])separatePlant(s,q);
    s.oreZone=zone;
  }
  exploreStep(s,inp,placeOre,spawnElite,gooAdd,stageDur(s)-s.stageT);
  for (const o of s.ores) { o.cd -= dt; if (p.dashT > 0 && !o.dead && Math.hypot(o.x - p.x, o.y - 3 - p.y) < P.r * p.size + MANA.r && !p.hitIds.includes("o" + o.id)) { p.hitIds.push("o" + o.id); oreStrike(s, o, p.x, p.y); } }
  s.ores = s.ores.filter(o => !o.dead && (o.site||Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 1400));
  for (const m of s.mana) {
    if(CFG.fastPickup&&(m.pull||(m.t>=PICK.manaDelay&&dist(m,p)<MANA.pick*(s.manaMagnet?2.4:1.4)))){
      m.pull=true;m.z=Math.max(0,m.z-PICK.manaDropSpeed*dt);
      if(pullPickup(m,p,dt,PICK.manaSpeed,7)&&m.z<=2)m.got=true;
      continue;
    }
    m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - 3 * dt; m.vy *= 1 - 3 * dt;
    if (m.z > 0 || m.vz > 0) { m.vz -= 300 * dt; m.z += m.vz * dt; if (m.z <= 0) { m.z = 0; m.vz = Math.abs(m.vz) > 40 ? -m.vz * 0.4 : 0; if (m.vz) s.ev.push({ type: "manaBounce", x: m.x, y: m.y }); } }
    const d = dist(m, p);
    const pr = MANA.pick * (s.manaMagnet ? 2.4 : 1.4);                       // 자동 줍기: 근처면 빨려 들어옴(자석 해금 = 더 멀리서)
    if (m.t > 0.3 && m.z <= 0 && d < pr) { m.x += (p.x - m.x) / (d || 1) * 120 * dt; m.y += (p.y - m.y) / (d || 1) * 160 * dt; if (d < 8) m.got = true; }
  }
  if (s.mana.some(m => m.got)) { const n = s.mana.filter(m => m.got).length; s.manaGot += n; s.ev.push({ type: "manaPick", n, total: s.manaGot, x: p.x, y: p.y }); s.mana = s.mana.filter(m => !m.got); }
  if (s.mana.length > 80) s.mana.splice(0, s.mana.length - 80);
  for (const it of s.items) {
    it.pop -= dt;
    if (it.pop <= 0 && dist(it, p) < 9) {
      if (p.hp < p.max) { it.got = true; p.hp++; s.ev.push({ type: "heal", hp: p.hp, x: it.x, y: it.y, item: true }); }
      else if ((p.tmp | 0) < CFG.items.tmpMax) { it.got = true; p.tmp = (p.tmp | 0) + 1; p.tmpT = CFG.items.tmpHeart + s.mods.tmpLong; s.ev.push({ type: "tmpHeart", x: it.x, y: it.y }); }   // 체력 가득: 임시 하트 1칸(10초)
    }
  }
  s.items = s.items.filter(it => !it.got && Math.abs(it.x - p.x) + Math.abs(it.y - p.y) < 1400);
  // 적 점액탄: 미니가 대신 막음 · 돌진 중엔 튕겨냄 · 맞으면 피해
  for (const b of s.eshots) {
    if(b.life<=0)continue;
    if(b.turn&&b.life<=b.turn){b.vx=-b.vx;b.vy=-b.vy;b.turn=0;}
    if(peacefulAttack(s,b)){b.life=0;continue;}
    if((b.x122||b.home||b.wait||b.split||b.seed)&&xShot(s,b,dt,P.r*p.size*.8))continue;   // (1.22) 유도·지연·분열·회전·패링 탄
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if(b.land&&b.life<=0){
      s.epools.push({...BC.landing,x:b.x,y:b.y,affinity:b.affinity,owner:b.owner,provoked:true,bossCast:true,at:s.t,max:BC.landing.tele,glyph:"atk_"+BC[b.affinity].glyph+"_"+b.affinity});
      continue;
    }
    const m = s.minis.find(m => !m.dead && Math.hypot(m.x - b.x, m.y - b.y) < b.r + 4);
    if (m) { m.dead = true; killMini(s, m); b.life = 0; continue; }
    if (s.splitT <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < P.r * p.size * 0.8 + b.r) {
      if(p.dashT>0)reflectShot(s,b,CFG.absorb110?priorX+b.vx*dt:p.x,CFG.absorb110?priorY+b.vy*dt:p.y);
      b.life = 0;
      if(b.absorbed110)continue;
      if (p.dashT > 0) s.ev.push({ type: "block", x: b.x, y: b.y }); else hurtPlayer(s, b.dmg);
    }
  }
  for(const b of s.eshots)if(!b.absorbed110&&b.shape==="bossBolt"&&b.life<=0)s.ev.push({type:"boltEnd",x:b.x,y:b.y,affinity:b.affinity});
  if (s.eshots.length) { s.eshots = s.eshots.filter(b => b.life > 0); s.minis = s.minis.filter(m => !m.dead); }
  // 적 독 장판: 예고(tele) 동안은 무해, 이후 life 동안 밟으면 피해(무적 시간이 간격 역할)
  for (const q of s.epools) {
    if(q.life<=0)continue;
    if(peacefulAttack(s,q)){q.tele=q.life=0;continue;}
    if (q.tele > 0) { if ((q.tele -= dt) <= 0) s.ev.push({ type: "layOn", x: q.x, y: q.y, r: q.r }); continue; }
    q.life -= dt;
    const distance=Math.hypot(p.x-q.x,(p.y-q.y)/(q.round?1:.6));
    if(s.splitT<=0&&distance<q.r&&distance>=(q.inner||0)&&inWedge(q,p.x,p.y))hurtPlayer(s,1);   // (1.22) 부채꼴 장판
  }
  if (s.epools.length) s.epools = s.epools.filter(q => q.tele > 0 || q.life > 0);
  s.en = s.en.filter(e => !e.dead);

  // 웨이브 단계: dur가 지나면 보스 등장(일반 스폰은 줄어듦)
  if (s.mode !== "play") return;                                    // 클리어·사망 직후엔 다음 보스를 부르지 않음
  if (s.el && s.mode === "play") concept113(s, dt);
  const tutOn = !!(s.el && s.tut113 && s.tut113 !== "boss" && !s.boss);   // (1.13) 튜토리얼 중: 보스 시계 멈춤 · 전용 몬스터만
  if (tutOn) tutStep113(s, dt); else s.stageT += dt;
  { const SE = STAGE_EVENTS[s.stage]; if (SE && (CFG.goldenSlime||SE.kind!=="gslime") && s.gm !== "rush" && !(s.evDone || (s.evDone = {}))[s.stage] && !s.boss && s.stageT >= stageDur(s) * SE.at) {   // (0.912) 1·2단계 작은 사건
    s.evDone[s.stage] = 1; const P = ringPos(s); spawnEnemy(s, SE.kind, s.p.x + (P.x - s.p.x) * 0.55, s.p.y + (P.y - s.p.y) * 0.55); s.ev.push({ type: "stageEvent", title: SE.msg[0], sub: SE.msg[1] }); } }
  if (!s.boss && s.stageT >= stageDur(s)) spawnBoss(s);
  // 스폰: 무리 구성 + 시간에 따라 빨라짐
  if (!tutOn && !s.boss && (s.spawnT -= dt) <= 0) {                          // 보스전엔 일반 스폰 없음(보스가 부르는 정예만)
    const STG = STAGES[s.stage];                                     // 단계별 스폰 배수(초반 단계는 느리고 적게)
    const tactical=!!(s.el&&CFG.tacticalWaves);
    s.spawnT = (tactical?TW.interval[s.stage]:Math.max(SPN.minEvery, SPN.every - s.t * SPN.ramp)) * DIFFS[s.diff].spawn * (s.boss ? SPN.bossSpawnMul : 1) * (STG.spawnMul || 1) / (1 + (s.curse ? s.curse.spawn : 0));   // 저주: 끝없는 무리
    const cap=tactical?TW.cap[s.stage]:Math.ceil((SPN.cap+SPN.capPerMin*Math.floor(s.t/60))*(STG.capMul||1));
    const room=cap-s.en.length;
    if(room>0){
      const c = ringPos(s), T = pickSpawn(s);
      if (T.pack) {                                                     // 무리: 플레이어를 향한 방향에 수직인 대열
        const n = tactical?Math.min(room,TW.groupMax):T.pack[0]+Math.floor(rand(s)*(T.pack[1]-T.pack[0]+1)), d = dist(c, p) || 1, ux = -(p.y - c.y) / d, uy = (p.x - c.x) / d, pack = s.nid;
        for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 9; spawnEnemy(s, T.kind, c.x + ux * o, c.y + uy * o); s.en[s.en.length - 1].pack = pack; }
      } else {
        const n = tactical?Math.min(room,rand(s)<TW.groupChance?TW.groupMax:1):T.kind==="bug"&&rand(s)<SPN.groupChance?SPN.group[0]+Math.floor(rand(s)*(SPN.group[1]-SPN.group[0]+1)):1;
        for (let i = 0; i < n; i++) spawnEnemy(s, T.kind, c.x + (rand(s) - 0.5) * 20, c.y + (rand(s) - 0.5) * 20);
      }
    }
  }
  if (!tutOn && !s.boss && (s.eliteT -= dt) <= 0 && (!s.el||!CFG.tacticalWaves||s.en.length<TW.cap[s.stage])) { s.eliteT = DIFFS[s.diff].elite; const c = ringPos(s); spawnElite(s,c.x,c.y); s.ev.push({ type: "elite" }); }
  if (s.booms.length) { const B = s.booms.splice(0, 8); for (const b of B) { aoe(s, b.x, b.y, b.r || 16, b.dmg || 6, 0, 0, b.src || "burnboom"); if (!b.src) s.ev.push({ type: "boom", x: b.x, y: b.y, fire: true }); } s.booms.length = 0; }
  if (s.later.length) laterStep(s);
  offer99(s);
  if (!s.offer && s.bossOffer) { const free = s.bossOffer === "free"; s.bossOffer = false; s.offer = rollOffer(s, !free); s.offer.boss = true; s.ev.push({ type: "offer", n: s.offer.length, boss: true }); }
  forageStep(s, inp, dt);                                           // 상자·식물(강화석 보상이 이번 틱 카드 판정에 들어가게 여기서)
  if (!s.offer && (s.el&&CFG.manualUpgrades?(s.cardProgress??s.stones):s.stones) >= cardCost(s)) {      // 강화석이 모이면 카드 3장 제시(고를 때까지 다음 제시 없음)
    if(s.el&&CFG.manualUpgrades)s.cardProgress=(s.cardProgress??s.stones)-cardCost(s);else s.stones-=cardCost(s); s.picks++; s.offer = rollOffer(s); s.ev.push({ type: "offer", n: s.offer.length });
  }
}

// ---------- 판 안 카드: 강화석 → 3장 중 1장 (기술 강화 · 패시브 · 웅덩이 색 · 시너지) ----------
export const cardCost = s => { const C = CARDS.cost, n = CFG.tierPool113 && s.el && !CFG.manualUpgrades ? Math.round(TIER113.cost.base + TIER113.cost.step * s.picks) : s.picks < C.length ? C[s.picks] : C[C.length - 1] + (s.el?CFG.elementTuning.lateCost:2) * (s.picks - C.length + 1); /* (1.13) 강화 창 없이 카드로만 → 카드 자주 */ return s.curse && s.curse.cardCost ? Math.ceil(n * (1 + s.curse.cardCost)) : n; };   // 저주: 탐욕의 값
const cardN = (s, id) => s.cards[id] || 0;
function reqOk(s, R) {
  if (!R) return true;
  if (R.card && !cardN(s, R.card)) return false;
  if (R.skill && !has(s, R.skill)) return false;
  if (R.goos && ["red", "blue", "yellow", "need", "keep", "gulp"].reduce((a, k) => a + (cardN(s, k) ? 1 : 0), 0) < R.goos) return false;
  return true;
}
export function cardList(s) {                                        // 지금 뽑힐 수 있는 카드 + 가중치
  const RW = CARDS.rarity, out = s.el?El.cards(s):[];
  if (!s.el) for (const id of s.slots) if (id) {
    const K = SKILLS[id], l = s.lv[id];
    const B = brAt(id);
    if (l < B) out.push({ id: "up:" + id, kind: "skill", skill: id, rarity: CARDS.skillRarity[l], icon: K.icon, name: `${K.name} Lv${l + 1}`, desc: K.lv[l + 1], w: RW[CARDS.skillRarity[l]].w * 1.4 });
    else if (l === B) for (const b in K.branch) out.push({ id: `br:${id}:${b}`, kind: "skill", skill: id, branch: b, rarity: "epic", icon: K.icon, name: `${K.name} 진화: ${K.branch[b].name}`, desc: K.branch[b].desc, w: RW.epic.w * 1.6 });
  }
  for (const C of CARDS.pool) {
    if (s.el && ((C.kind==="goo" && C.id!=="gulp") || C.req?.card || C.req?.goos)) continue;
    if (C.el && C.el !== s.el?.id) continue;                           // (1.13) 원소 전용 갈래
    if (!s.feat.goo && (C.kind === "goo" || (C.req && (C.req.card || C.req.goos)))) continue;   // 웅덩이 색을 배우기 전엔 색 카드 없음
    if (cardN(s, C.id) >= C.max || !reqOk(s, C.req) || (C.need === "hurt" && s.p.hp >= s.p.max)) continue;
    if (C.fx && C.fx.maxHp && !C.fx.atk && s.p.max >= CFG.items.maxHearts) continue;   // 최대 하트 10칸이면 하트 늘리는 카드 제외
    let w = RW[C.rarity].w * (C.rarity !== "common" ? 1 + s.mods.luck : 1);   // 영구 강화: 행운
    if (C.kind === "syn" || (C.col && s.goo[C.col] > 0)) w *= CARDS.synergyMul;   // 시너지 · 지금 모으는 색
    out.push({ ...C, syn: C.kind === "syn", w });
  }
  return out;
}
// 카드 3장: 등급을 먼저 뽑고(CARDS.tier) 그 등급 카드 중 가중치로 고름. 그 등급이 비면 남은 등급끼리 다시 비율 맞춤.
// boss = 보스 처치 보상: 전설 1장 확정 + 나머지는 CARDS.tierBoss(전설 포함)
// (1.13) 등급 공유 풀: 슬롯마다 등급을 먼저 굴리고, 그 등급으로 나올 수 있는 모든 카드 중 하나를 그 등급 수치로 제시
const T113_SCALE = ["atk", "rate", "spd", "magnet", "goo", "decay", "maxHp", "heal"], T113_INT = ["maxHp", "heal"];
const t113Fixed = c => c.kind !== "skill" && (TIER113.fixed.includes(c.id) || !Object.keys(c.fx || {}).some(k => T113_SCALE.includes(k)));
const t113Ok = (c, t) => !t113Fixed(c) || TIER113.order.indexOf(t) >= TIER113.order.indexOf(c.rarity);
const pct = v => Math.round(v * 100);
function t113Desc(fx) {
  const L = { atk: v => `모든 피해 +${pct(v)}%`, rate: v => `모든 쿨타임 ${pct(v)}% 빨리 참`, spd: v => `이동 속도 +${pct(v)}%`, magnet: v => `강화석·웅덩이 흡수 범위 +${pct(v)}%`,
    goo: v => `웅덩이 충전 +${pct(v)}%`, decay: v => `게이지 ${pct(v)}% 천천히 줄어듦`, maxHp: v => `최대 하트 +${v}`, heal: v => v >= 99 ? "하트 모두 회복" : `하트 ${v} 회복` };
  return Object.entries(fx).filter(([k]) => L[k]).map(([k, v]) => L[k](v)).join(" · ");
}
export function tierCard(s, c, t) {
  const m = TIER113.mul;
  if (c.kind === "skill") {
    const bonus = (m[t] - 1) * SKILL_BRANCHES[c.skill].per;
    return { ...c, rarity: t, pow113: bonus, desc: c.desc + (bonus > 0 ? ` · 추가 위력 +${pct(bonus)}%` : "") };
  }
  if (t113Fixed(c)) return { ...c, rarity: t };
  const k = m[t] / (m[c.rarity] || 1), fx = {};
  for (const [key, v] of Object.entries(c.fx)) fx[key] = !T113_SCALE.includes(key) || (key === "heal" && v >= 99) ? v : T113_INT.includes(key) ? Math.max(1, Math.round(v * k)) : Math.round(v * k * 100) / 100;
  return { ...c, rarity: t, fx, desc: t113Desc(fx) };
}
function rollOffer113(s, boss) {
  const L = cardList(s).filter(c => c.kind !== "build"), pick = [], T = boss ? CARDS.tierBoss : CARDS.tier;
  const tiers = Object.keys(T);
  const roll = () => { let r = rand(s) * tiers.reduce((a, t) => a + T[t], 0); for (const t of tiers) if ((r -= T[t]) < 0) return t; return tiers[tiers.length - 1]; };
  const take = (c, t) => { L.splice(L.indexOf(c), 1); pick.push(tierCard(s, c, t)); if (c.branch) for (let k = L.length - 1; k >= 0; k--) if (L[k].skill === c.skill && L[k].branch) L.splice(k, 1); };
  const branches = L.filter(c => c.branch);
  if (!boss && branches.length) {                                     // 분기 선택은 두 장 같은 등급으로(고르는 건 방향만)
    const first = branches[Math.floor(rand(s) * branches.length)], t = roll();
    for (const c of branches.filter(c => c.skill === first.skill)) { L.splice(L.indexOf(c), 1); pick.push(tierCard(s, c, t)); }
    for (let k = L.length - 1; k >= 0; k--) if (L[k].branch) L.splice(k, 1);
  }
  for (let guard = 0; pick.length < 3 && L.length && guard < 30; guard++) {
    const t = boss && !pick.some(c => c.rarity === "legend") ? "legend" : roll();
    const C = L.filter(c => t113Ok(c, t) && !(c.branch && pick.some(p => p.skill === c.skill)));
    if (!C.length) continue;
    const w = c => c.kind === "skill" ? 1.4 : 1;
    let r = rand(s) * C.reduce((a, c) => a + w(c), 0), c = C[C.length - 1];
    for (const q of C) if ((r -= w(q)) < 0) { c = q; break; }
    take(c, t);
  }
  // (1.13) 강화 창이 없어졌으니 기술 강화가 밀리지 않게: 기술 카드가 하나도 없으면 한 장을 기술 카드로
  if (!boss && !pick.some(c => c.kind === "skill")) { const S = L.filter(c => c.kind === "skill" && !c.branch); if (S.length && pick.length) { const c = S[Math.floor(rand(s) * S.length)]; pick[0] = tierCard(s, c, pick[0].rarity); } }
  return pick;
}
function rollOffer(s, boss = false) {
  if (CFG.tierPool113 && s.el) return withBuild(s, boss, rollOffer113(s, boss));
  const L = cardList(s).filter(c => boss || c.rarity !== "legend"), pick = [], T = boss ? CARDS.tierBoss : CARDS.tier;
  const take = c => { L.splice(L.indexOf(c), 1); pick.push(c); if (c.branch) for (let k = L.length - 1; k >= 0; k--) if (L[k].skill === c.skill && L[k].branch) L.splice(k, 1); };   // 분기 카드는 한 장만
  const fromTier = t => { const C = L.filter(c => c.rarity === t); let r = rand(s) * C.reduce((a, c) => a + c.w, 0); for (const c of C) if ((r -= c.w) < 0) return c; return C[C.length - 1]; };
  if (boss && L.some(c => c.rarity === "legend")) take(fromTier("legend"));
  if(s.el && !boss) {
    const branches=L.filter(c=>c.branch);
    if(branches.length) {
      const first=branches[Math.floor(rand(s)*branches.length)];
      const pair=branches.filter(c=>c.skill===first.skill);
      for(const c of pair) {pick.push(c); L.splice(L.indexOf(c),1);}
    }
  }
  if (!s.el && !boss && s.picks === 1) { const c = L.find(c => c.kind === "skill"); if (c) take(c); }   // 첫 카드: 지금 기술 강화 1장 보장(바로 체감)
  while (pick.length < 3 && L.length) {
    const tiers = Object.keys(T).filter(t => L.some(c => c.rarity === t));
    if (!tiers.length) break;
    let r = rand(s) * tiers.reduce((a, t) => a + T[t], 0), t = tiers[tiers.length - 1];
    for (const k of tiers) if ((r -= T[k]) < 0) { t = k; break; }
    take(fromTier(t));
  }
  return withBuild(s, boss, pick);
}
function withBuild(s, boss, pick) {
  if(CFG.buildCards&&s.el&&!boss&&s.picks%2===1){
    let index=s.picks===1?pick.length-1:-1;
    for(let j=pick.length-1;index<0&&j>=0;j--)if(pick[j].kind!=="skill"&&!pick[j].fx?.heal)index=j;
    const dice={rs:s.rs|0};
    const available=BUILD_CARDS.filter(c=>!s.cards[c.id]);
    if(index>=0&&available.length&&BUILD_CARDS.length-available.length<BR.cap){
      const pairs=available.filter(c=>s.cards[c.pair]||extra96(s,c));
      const choices=pairs.length&&rand(dice)<.64?pairs:available;
      const card=choices[Math.floor(rand(dice)*choices.length)];
      const extra=extra96(s,card),syn=!!(s.cards[card.pair]||extra);
      pick[index]={...card,desc:evolved97(s)&&!CFG.choice99?card.evolved:card.desc,combo:extra||card.combo,bonus96:extra&&s.cards[card.pair]?card.combo:"",kind:"build",icon:"icoAtk",rarity:syn?"epic":"rare",syn,fx:{}};
    }
  }
  if (!pick.length) pick.push({ id: "tiny", kind: "passive", rarity: "common", icon: "icoAtk", name: "점액 덩어리", desc: "모든 피해 +4%", fx: { atk: 0.04 } });
  return pick;
}
export const elementUpgradeCost=(s,id)=>SKILL_BRANCHES[id]&&s.lv[id]<SKILL_BRANCHES[id].max?SKILL_COST[s.lv[id]]:null;
export function manualElementUpgrade(s,skill,branch=null) {
  if(!s.el||(!CFG.manualUpgrades&&!s.freeStones)||s.offer)return false;
  const cost=elementUpgradeCost(s,skill);
  if(cost==null||(!s.freeStones&&s.stones<cost))return false;
  const card=El.cards(s).find(c=>c.skill===skill&&c.branch===branch);
  if(!card)return false;
  if(!s.freeStones)s.stones-=cost;
  s.offer=[card];
  return pickCard(s,0);
}
export const devElementUpgrade=(s,skill,branch=null)=>s.freeStones&&manualElementUpgrade(s,skill,branch);
export function pickCard(s, i) {
  const c = s.offer && s.offer[i]; if (!c) return false;
  if(c.kind==="evolve"){
    if(!s.cards[c.base]||path99(s,c.base)||!CFG.choice99||!evolved97(s)||!E99.options[c.base]||!["A","B"].includes(c.path))return false;
    (s.evo99??={})[c.base]=c.path;
    s.offer=null;
    offer99(s);
    return true;
  }
  if(s.el?.pending||c.kind==="element"){
    if(!s.el?.pending||c.kind!=="element"||!["fire","water","grass"].includes(c.element))return false;
    s.el.id=c.element;s.el.pending=false;s.offer=null;
    if(SKIN_DEFS[c.element])s.skin=c.element;                              // (1.13) 고른 원소 = 슬라임 외형
    s.ev.push({type:"element"});
    return true;
  }
  if(s.el && c.kind==="skill" && (s.lv[c.skill]>=SKILL_BRANCHES[c.skill].max || (c.branch && s.branch[c.skill]) || (!c.branch && !s.branch[c.skill]))) return false;
  if(c.kind==="build"&&(!s.el||s.cards[c.id]||BUILD_CARDS.filter(q=>s.cards[q.id]).length>=BR.cap))return false;
  s.offer = null; s.cards[c.id] = cardN(s, c.id) + 1;
  if (c.kind === "skill") { if (c.branch) s.branch[c.skill] = c.branch; s.lv[c.skill]++; if (c.pow113) (s.pow113 ??= {})[c.skill] = (s.pow113[c.skill] || 0) + c.pow113; s.ev.push({ type: "upgrade", id: c.skill, lv: s.lv[c.skill] }); }
  else for (const k in c.fx) {
    const v = c.fx[k], p = s.p;
    if (k === "maxHp") { p.max = s.bm ? p.max + v : Math.min(CFG.items.maxHearts, p.max + v); p.hp = Math.min(p.max, p.hp + v); s.ev.push({ type: "maxHp" }); }
    else if (k === "heal") { p.hp = Math.min(p.max, p.hp + v); s.ev.push({ type: "heal", hp: p.hp }); }
    else if (k === "revive") s.revives = (s.revives || 0) + v;
    else if (k === "fillGoo") for (const c in s.goo) { s.goo[c] = GOO.max; s.ev.push({ type: "gooOn", col: c }); }
    else s.cm[k] += v;
  }
  s.ev.push({ type: "card", id: c.id, kind: c.kind, rarity: c.rarity });
  if(c.kind!=="skill"||c.rarity)offer99(s);
  return true;
}

function spitLand(s, b) {                                          // 뱉은 적 착탄: 폭발 + 그 색 웅덩이를 남김(다시 흡수 가능)
  const SP = SKILLS.devour.base.spit;
  aoe(s, b.x, b.y, SP.boom, b.dmg * 0.5, 0, 0, "spit");
  s.splats.push({ x: b.x, y: b.y, kind: "bug", col: b.spit, t: s.t, seed: s.nid++ });
  s.ev.push({ type: "spitLand", x: b.x, y: b.y, col: b.spit });
}


// ---------- 로비: 무한 확장 없는 작은 네모 숲. 이동 + 오브젝트 충돌 + 근처 오브젝트 감지 ----------
export const lobbyLayout = portrait => { const B = CFG.forestLobby ? FOREST_HUB : CFG.legacyLobby ? (CFG.lobbyV===2 ? LOBBY_V2 : LOBBY) : SANCTUARY; return portrait && B.port ? B.port : B; };   // (1.13) 세로 화면은 세로용 배치
export const lobbyRoom = (portrait, hide = []) => { const B = lobbyLayout(portrait); return hide.length ? { ...B, base: B, objs: B.objs.filter(o => !hide.includes(o.id)) } : B; };   // 아직 안 열린 오브젝트는 숨김
export function createLobby(opt = {}) {
  const L = lobbyRoom(opt.portrait, opt.hide);
  return { lobby: L, mode: "lobby", t: 0, ev: [], eshots: [], epools: [], skin: opt.skin || "base", species: opt.species || "base", hat: opt.hat || null, flags: opt.flags || {}, near: null, splitT: 0, view: null,
    p: { x: L.spawn.x, y: L.spawn.y, vx: 0, vy: 0, fx: 0, fy: 1, dx: 0, dy: 1, hp: 1, max: 1, inv: 0, dashT: 0, flash: 0, size: 1, shieldT: 0, auraT: 0, satedT: 0 },
    en: [], shots: [], globs: [], bombs: [], pools: [], minis: [], drops: [], items: [], splats: [], king: null };
}
export function stepLobby(s, inp, dt) {
  const p = s.p, L = s.lobby; s.t += dt;
  const ml = Math.hypot(inp.mx, inp.my);
  if (ml > 0.15) { p.fx = inp.mx / ml; p.fy = inp.my / ml; }
  const k = Math.min(1, ml), tx = (ml ? inp.mx / ml : 0) * k * P.speed, ty = (ml ? inp.my / ml : 0) * k * P.speed;
  const LD = CFG.lobbyDash; s.dashCd = Math.max(0, (s.dashCd || 0) - dt);   // (0.8) 로비 돌진: 다른 기술은 없음
  if (inp.skill && inp.skill[0] && !s.dashCd) { s.dashCd = LD.cd; p.dashT = LD.t; p.vx = p.fx * LD.spd; p.vy = p.fy * LD.spd; s.ev.push({ type: "dash" }); }
  if (p.dashT > 0) p.dashT -= dt;
  else {
    const a = tx || ty ? P.accel : P.decel, ex = tx - p.vx, ey = ty - p.vy, el = Math.hypot(ex, ey), m = a * dt;
    if (el <= m) { p.vx = tx; p.vy = ty; } else { p.vx += ex / el * m; p.vy += ey / el * m; }
  }
  for (const ax of ["x", "y"]) {                                   // 축별 이동 + 오브젝트 상자 충돌
    const o = p[ax]; p[ax] += (ax === "x" ? p.vx : p.vy) * dt;
    for (const b of [...L.objs, ...(L.deco || [])]) {
      if(b.decorative)continue;
      const [x0, y0, x1, y1] = b.box;
      if (p.x > b.x + x0 - 5 && p.x < b.x + x1 + 5 && p.y > b.y + y0 - 3 && p.y < b.y + y1 + 3) { p[ax] = o; if (ax === "x") p.vx = 0; else p.vy = 0; }
    }
  }
  const [l,t,r,b]=L.walk||[8,10,L.w-8,L.h-6];
  p.x=Math.max(l,Math.min(r,p.x));p.y=Math.max(t,Math.min(b,p.y));
  const n = L.objs.find(b => Math.hypot(p.x - b.x, p.y - (b.y + 6)) < b.reach);
  if ((n && n.id) !== s.near) { s.near = n ? n.id : null; s.ev.push({ type: "near", id: s.near }); }
}

// (1.13) 추천: 실제 수치 기준 점수 · 최고점과 TIER113.near 안이면 함께 추천(최대 2장)
function score113(s,c) {
  const R=TIER113.rec,m=TIER113.mul[c.rarity]||1,p=s.p;
  if(c.kind==="element")return 0;
  if(c.kind==="skill")return (c.branch?R.branch:R.skill)*.33*m;
  if(c.kind==="build")return R.build*(c.syn?1.35:1);
  if(c.el)return 3.2*m;   // 원소 전용 갈래
  let v=0;
  for(const [k,x] of Object.entries(c.fx||{})){
    if(k==="heal"){const miss=p.max-p.hp;v+=R.heal*Math.min(x,miss)*(p.hp<=p.max/2?2:1);}
    else if(k==="maxHp")v+=R.maxHp*x*(p.max>=CFG.items.maxHearts?0:1);
    else v+=(R[k]??4)*(R[k]!=null&&k!=="revive"&&k!=="fillGoo"&&k!=="splash"?x:1);
  }
  return v;
}
export function recommendCards(s,offer) {
  if(!(CFG.tierPool113&&s.el)){const r=recommendCard(s,offer);return r>=0?[r]:[];}
  if(!offer?.length||offer.some(c=>c.kind==="element"||c.kind==="evolve"))return [];
  const sc=offer.map(c=>score113(s,c)),top=Math.max(...sc);
  const out=[];
  for(const [v,i] of sc.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0])){
    if(v<top-TIER113.near||out.length>=2)break;
    const c=offer[i];if(c.branch&&out.some(j=>offer[j].branch&&offer[j].skill===c.skill))continue;   // 같은 기술의 두 분기는 하나만(방향 선택은 취향)
    out.push(i);
  }
  return out;
}
export function recommendCard(s,offer) {
  if(CFG.tierPool113&&s.el){const r=recommendCards(s,offer);if(r.length)return r[0];}
  let best=-1,score=-1;
  for(let i=0;i<offer.length;i++) {
    const c=offer[i];
    const v=(CARD_RECOMMEND_RARITY[c.rarity]||0)
      +(c.fx?.heal && s.p.hp<=s.p.max/2 ? 8 : 0)
      +(c.kind==="skill" && s.slots.includes(c.skill) ? (c.branch?5:3) : 0)
      +(c.kind==="build"?4:0)+(c.syn?3:0)+(c.kind==="goo" && c.col && s.goo[c.col]>0?2:0);
    if(v>score) {best=i;score=v;}
  }
  return best;
}
