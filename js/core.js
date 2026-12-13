// 순수 게임 로직: DOM·렌더 의존 없음. 같은 seed + 같은 입력 → 같은 결과 (Unity C# 1:1 포팅 대상).
// 오픈월드(무한 맵) · 적 고정 HP · 스킬 슬롯 3칸(버튼 3개, 처음엔 돌진) · 강화석으로 강화 · 처치 자리에 적 색 웅덩이
import { CFG, ENEMIES, SKILLS, SKILL_COST, SLOT_N, DIFFS, LOBBY, GOO, JUICE, STAGES, CARDS, MANA } from "./data.js";

const P = CFG.player, T = CFG.tile, SPN = CFG.spawn, FE = CFG.feel;
const rand = s => { // mulberry32, 상태는 s.rs
  let t = (s.rs = (s.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const say = (s, x, y, msg, c = "#fff7ec") => s.ev.push({ type: "text", x, y, msg, c });
export const tileKey = (tx, ty) => tx * 100003 + ty;          // 맵 구역 키 (Unity: Vector2Int)

export function createGame(seed = 1, opt = {}) {
  const s = {
    rs: seed | 0, t: 0, mode: "play", nid: 1,
    p: { x: 8, y: 8, vx: 0, vy: 0, fx: 1, fy: 0, dx: 1, dy: 0, hp: P.hp, max: P.hp, inv: 0, dashT: 0, buf: 0, bax: 0, bay: 0,
         hitIds: [], flash: 0, size: 1, castT: 0, satedT: 0, shieldT: 0, auraT: 0, auraAcc: 0, trailAcc: 0 },
    en: [], shots: [], bombs: [], pools: [], minis: [], king: null, kingCd: 0, drops: [], items: [], gen: new Set(), ores: [], mana: [], manaGot: 0, atkN: 0,
    splats: [], view: null, dashCh: 1, globs: [], splitT: 0, atkMul: 1, freeStones: !!opt.freeStones,
    stones: 0, slots: Array(SLOT_N).fill(null), slotOpen: 1, preset: opt.preset || ["dash", null, null], lv: {}, branch: {}, cd: {}, stacks: 0, acidAcc: 0,
    spawnT: 1.5, eliteT: SPN.eliteEvery, spawnR: opt.spawnR || SPN.r, ev: [],
    diff: DIFFS[opt.diff] ? opt.diff : "normal", combo: 0, comboT: 0, comboMark: 0, recent: [], skin: opt.skin || "base",
    stats: { kills: 0, eats: 0, hurt: 0, stones: 0, maxChain: 0, absorbed: 0 },
    goo: { red: 0, blue: 0, yellow: 0 }, belly: [], eshots: [], epools: [],   // 적 탄 · 적 독 장판
    stage: 0, stageT: 0, boss: null, bossKills: 0,                         // 웨이브 단계 · 현재 보스 id
    unlocked: opt.unlocked || null,                                        // 판 밖에서 해금한 스킬(null = 전부: 봇·개발용)
    mods: { hp: 0, atk: 0, spd: 0, stones: 0, goo: 0, magnet: 0, luck: 0, boss: 0, revive: 0, dash: 0, ...(opt.mods || {}) },   // 영구 강화 보정
    cards: {}, picks: 0, offer: null, newSkills: [], booms: [],            // 판 안 카드: 뽑은 횟수 · 현재 제시된 3장 · 이번 판 새로 해금한 스킬
    cm: { spd: 0, atk: 0, rate: 0, magnet: 0, burn: 0, chill: 0, haste: 0, need: 0, decay: 0, goo: 0, burnBoom: 0, shatter: 0, zap: 0, rainbow: 0, tasty: 0, splash: 0 },   // 카드 누적 효과
  };
  if (s.unlocked) s.unlocked = [...s.unlocked];
  for (const k in SKILLS) { s.lv[k] = 0; s.cd[k] = 0.6; }
  // 판 시작: 로비에서 고른 기술 1개만(unlocked = [시작 기술]). 보스를 잡을 때마다 기술 1개씩 추가 → 칸 = 가진 기술 수(최대 3)
  // unlocked 미지정(null) = 개발용: 전 스킬 · 칸 3개
  s.owned = opt.owned || null;
  s.feat = { goo: true, ...(opt.features || {}) };                       // 처음 몇 판은 기능을 하나씩(goo = 웅덩이 색)                                            // 영구 해금 목록(처음 잡은 보스의 스킬을 영구 해금할 때 비교)
  s.preset = s.preset.map(id => (id && canUse(s, id) ? id : null));
  s.slots[0] = s.unlocked ? s.unlocked[0] : s.preset[0] || "dash";
  s.slotOpen = s.unlocked ? Math.min(SLOT_N, s.unlocked.length) : SLOT_N;
  if (!s.unlocked) s.preset.forEach((id, i) => { if (i && id && !s.slots.includes(id)) s.slots[i] = id; });
  const D = DIFFS[s.diff], M = s.mods; s.p.max = s.p.hp = P.hp + D.hearts + M.hp; s.eliteT = D.elite;
  if (M.dash) s.dashCh = 2;                                          // 돌진 2회 충전: 시작부터 2회
  s.atkMul = 1 + M.atk; s.stones = M.stones; s.cm.magnet += M.magnet; s.revives = M.revive;
  s.mineK = opt.unlocks && opt.unlocks.includes("pick2") ? 2 : 1; s.manaMagnet = !!(opt.unlocks && opt.unlocks.includes("magnet"));   // 마나석 해금
  s.knight = !!opt.knight; s.knightCd = 3; s.hat = opt.hat || null;   // 명예 보상: 기사 패시브 · 치장                    // 지난 판 프리셋 이어쓰기(열린 칸만)
  s.ev.length = 0;
  return s;
}

// ---------- 스킬 관리 (UI 팝업에서 호출) ----------
export const has = (s, id) => s.slots.includes(id);
export const canUse = (s, id) => !s.unlocked || s.unlocked.includes(id);
export function equip(s, slot, id) {
  if (slot >= s.slotOpen || !canUse(s, id)) return false;   // 잠긴 칸 · 해금 안 된 스킬
  const at = s.slots.indexOf(id);
  if (at >= 0) s.slots[at] = s.slots[slot];          // 이미 다른 칸에 있으면 자리 교환
  s.slots[slot] = id; s.cd[id] = Math.max(s.cd[id], 0.4);
  s.preset = [...s.slots];
  s.ev.push({ type: "equip", id, slot });
  return true;
}
export const unequip = (s, slot) => { s.slots[slot] = null; s.preset = [...s.slots]; };
export const upgradeCost = (s, id) => (s.lv[id] >= 5 ? null : SKILL_COST[s.lv[id]]);
export function upgrade(s, id, branch) {
  const c = upgradeCost(s, id);
  if (c == null || (!s.freeStones && s.stones < c)) return false;   // 개발자 옵션: 강화석 무제한
  if (s.lv[id] === 4) { if (!SKILLS[id].branch[branch]) return false; s.branch[id] = branch; }
  if (!s.freeStones) s.stones -= c;
  s.lv[id]++;
  s.ev.push({ type: "upgrade", id, lv: s.lv[id] });
  return true;
}

// ---------- 스킬 수치 (레벨·분기 반영) ----------
function dashP(s) {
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
  o.boom = l >= 4 ? o.boom : null;
  if (l >= 1) { o.cd *= 0.7; o.speed *= 1.35; }
  if (l >= 2) o.pierce = 1;
  if (l >= 3) o.n = 3;
  if (br === "A") { o.cd *= 0.3; o.pierce = 99; o.dmg *= 0.5; o.r = 1; }
  if (br === "B") { o.cd *= 2; o.r = 6; o.dmg *= 3; o.pierce = 99; o.push = true; o.speed *= 0.8; o.n = 1; }
  return o;
}
function devP(s) {
  const l = s.lv.devour, br = s.branch.devour, o = { ...SKILLS.devour.base };
  if (l >= 1) { o.range = 34; o.area = { ...o.area, r: 44 }; }
  if (br === "A") { o.need = 2; o.cd *= 0.6; }
  return o;
}
function splitP(s) {
  const l = s.lv.split, br = s.branch.split, b = SKILLS.split.base, o = { ...b, shot: { ...b.shot } };
  o.count = Math.min(b.max, b.n[Math.min(4, l)]);
  if (l >= 3) o.shot.cd *= 0.65;
  if (l >= 4) o.dur += 3;
  o.boomOn = l >= 2;
  if (br === "A") { o.dur *= 2; o.shot.pierce = 2; }
  o.kingMode = br === "B";
  return o;
}
function globP(s) {
  const l = s.lv.glob, br = s.branch.glob, b = SKILLS.glob.base, o = { ...b };
  if (l >= 1) o.r *= 1.25;
  o.slowOn = l >= 1; o.dropsOn = l >= 2; o.rootOn = l >= 3; o.critOn = l >= 4;
  o.n = 1;
  if (br === "A") { o.n = 3; o.dmg *= 0.8; }
  if (br === "B") { o.r *= 2; o.dmg *= 2; o.cd *= 1.2; o.mega = true; }
  return o;
}
function acidP(s) {
  const l = s.lv.acid, br = s.branch.acid, b = SKILLS.acid.base;
  const k = l >= 1 ? 1.3 : 1, kl = l >= 1 ? 1.5 : 1;
  const o = { ...b, trail: { r: b.trail.r * k, life: b.trail.life * kl, spread: b.trail.spread || 1 }, pool: { r: b.pool.r * k, life: b.pool.life * kl }, bomb: { ...b.bomb } };
  o.n = l >= 3 ? 2 : 1;
  if (br === "A") { o.dps *= 2.5; o.slow = 0.3; }
  if (br === "B") { o.cd *= 0.4; o.range = 200; o.direct = 25; }
  return o;
}

// ---------- 공통 ----------
// 자동 타겟: 화면(시야) 안의 적만, 가까운 순. 화면 정보가 없으면(봇) 거리 기준
function inView(s, e) {
  const v = s.view;
  return v ? Math.abs(e.x - v.x) < v.hw && Math.abs(e.y - v.y) < v.hh : dist(e, s.p) < CFG.targetRange;
}
const viewTarget = (s, x, y, skip) => nearest(s, x, y, 1e9, e => e !== skip && inView(s, e));

function hurtPlayer(s, n) {
  const p = s.p;
  if (p.inv > 0 || s.mode !== "play") return;
  if (p.dashT > 0) return;                                          // 돌진 중엔 항상 무적(돌진할 때마다 맞는 문제 방지)
  if (p.shieldT > 0) { p.inv = 0.5; s.ev.push({ type: "block", x: p.x, y: p.y }); return; }
  if (p.castT > 0 && s.lv.devour >= 1 && rand(s) < 0.5) { p.inv = 0.5; s.ev.push({ type: "block", x: p.x, y: p.y }); return; }
  if (s.splitT > 0) return;                                        // 분열 중: 본체 없음(미니가 대신 맞음)
  const H = STAGES[s.stage]?.hit || 1; n = Math.max(n, Math.floor(H) + (rand(s) < H % 1 ? 1 : 0));   // 3단계 1.5 = 절반 확률로 하트 2개
  if (p.tmp > 0) { const a = Math.min(p.tmp, n); p.tmp -= a; n -= a; if (n <= 0) { p.inv = P.iframes; s.stats.hurt++; s.ev.push({ type: "hurt", x: p.x, y: p.y, hp: p.hp, tmp: true }); return; } }   // 임시 하트가 먼저 막음                        // 후반 단계: 한 번에 하트 2개
  p.hp -= n; p.inv = P.iframes; s.stats.hurt++;
  s.ev.push({ type: "hurt", x: p.x, y: p.y, hp: p.hp });
  if (p.hp <= 0 && s.revives > 0) { s.revives--; p.hp = Math.ceil(p.max / 2); p.inv = 2.5; s.ev.push({ type: "revive", x: p.x, y: p.y, hp: p.hp }); return; }   // 영구 강화: 다시 말랑(부활)
  if (p.hp <= 0) { s.mode = "dead"; s.ev.push({ type: "dead" }); }
}

function dmgEnemy(s, e, n, kx = 0, ky = 0, src = "") {
  if (e.dead) return;
  if (e.acidT > 0 && has(s, "acid") && s.lv.acid >= 2) n *= SKILLS.acid.base.vuln;
  n *= s.atkMul * (1 + s.cm.atk);                                   // 포식으로 쌓인 영구 공격력 · 카드
  if (s.cm.shatter && e.slowT > 0) n *= 1 + s.cm.shatter;          // 시너지: 얼음 깨기
  if (s.cm.zap && gooOn(s, "yellow")) n *= 1 + s.cm.zap;           // 시너지: 과충전
  if (s.cm.rainbow && gooOn(s, "red") && gooOn(s, "blue") && gooOn(s, "yellow")) n *= 1 + s.cm.rainbow;   // 시너지: 무지개
  n = Math.round(n * 10) / 10;
  if (e.st === "enter") return;                                      // 보스 등장 연출 중 무적
  const BK = ENEMIES[e.kind];
  if (BK.tier === "boss") n *= 1 + s.mods.boss;                      // 영구 강화: 보스 사냥꾼
  if (BK.prismMul && src in COLOR_SRC && gooOn(s, e.col)) n *= BK.prismMul;   // 최종 보스: 같은 색 효과가 켜져 있으면 큰 피해
  e.hp -= n; e.hurtT = 2.5;
  if (kx || ky) knock(e, kx, ky, src);
  if (src in COLOR_SRC) gooHit(s, e);                              // 흡수한 색 효과(화상·둔화)를 스킬 피해에 얹음
  if (src === "dash" || src === "glob" || src === "crit" || src === "chain" || src === "devour" || src === "king")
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
const COLOR_SRC = { shot: 1, dash: 1, glob: 1, crit: 1, chain: 1, devour: 1, split: 1, king: 1, aura: 1, acid: 1, pool: 1, spit: 1 };
export const gooNeed = s => GOO.need - ((s.cm && s.cm.need) || 0);
const gooOn = (s, c) => s.goo && s.goo[c] >= gooNeed(s);
function gooHit(s, e) {
  if (gooOn(s, "red")) { const B = GOO.colors.red.burn; e.burnT = B.t; }
  if (gooOn(s, "blue")) { const S = GOO.colors.blue.slow, c = s.cm.chill, k = Math.max(0.25, S.k - 0.1 * c); e.slowT = Math.max(e.slowT, S.t + 0.5 * c); e.slowK = Math.min(e.slowT > 0 ? e.slowK : 1, k); }
}
function gooAdd(s, col, n, x, y, quiet) {
  const cols = col === "wild" ? Object.keys(s.goo) : [col];
  for (const c of cols) {
    const was = gooOn(s, c); s.goo[c] = Math.min(GOO.max, s.goo[c] + n * (1 + s.mods.goo + s.cm.goo));
    if (!was && gooOn(s, c)) { s.ev.push({ type: "gooOn", col: c }); say(s, s.p.x, s.p.y - 18, `${GOO.colors[c].name}: ${GOO.colors[c].fx}!`, "#fff7ec"); }
  }
  if (quiet) return;
  s.stats.absorbed++; s.ev.push({ type: "absorb", col, x, y, first: s.stats.absorbed === 1 });
}
function pickColor(s) {
  const W = GOO.spawn, tot = Object.values(W).reduce((a, b) => a + b, 0); let r = rand(s) * tot;
  for (const k in W) if ((r -= W[k]) < 0) return k;
  return "red";
}

function kill(s, e, eaten, src = "") {
  if (ENEMIES[e.kind].tier === "boss") bossDown(s, e);
  if (e.dead) return;
  const K = ENEMIES[e.kind];
  e.dead = true; s.stats.kills++;
  if (K.tier === "elite" || e.minion) s.stats.elites = (s.stats.elites || 0) + 1;   // 정예·엘리트 = 젤리 3배
  // 콤보·멀티킬: 별것 아닌 플레이도 화려하게
  s.combo++; s.comboT = FE.comboWindow; s.stats.maxCombo = Math.max(s.stats.maxCombo || 0, s.combo);
  const mk = FE.comboMarks.find(m => m > s.comboMark && s.combo >= m);
  if (mk) { s.comboMark = mk; s.ev.push({ type: "comboMark", n: mk }); }
  const CG = FE.comboGuard; if (mk === CG.at) { const p = s.p; p.inv = Math.max(p.inv, CG.inv); if (p.hp < p.max && s.t >= (s.cgAt || 0)) { s.cgAt = s.t + (CG.healCd || 0); p.hp = Math.min(p.max, p.hp + CG.heal); s.ev.push({ type: "heal", x: p.x, y: p.y, hp: p.hp }); } }   // 콤보 50: 1초 무적 + 하트 1
  s.recent = s.recent.filter(t => s.t - t < FE.multiWindow); s.recent.push(s.t);
  if (s.recent.length >= FE.multiMin && !s.multiShown) { s.multiShown = true; s.ev.push({ type: "multi", n: s.recent.length, x: e.x, y: e.y }); }
  if (s.recent.length === 1) s.multiShown = false;
  s.ev.push({ type: "combo", n: s.combo });
  if (eaten) s.stats.eats++;
  if (eaten) { const SP = SKILLS.devour.base.spit; s.belly.push(e.col); if (s.belly.length > SP.max) s.belly.shift(); }   // 삼킨 적 = 뱉기 탄
  else s.splats.push({ x: e.x, y: e.y, kind: e.kind, col: e.col, t: s.t, seed: e.id, n: e.loot ? 1 + e.loot : 0 });   // 쓰러진 자리: 적 색 웅덩이(흡수 대상, 도둑은 훔친 만큼 큼)
  if (s.splats.length > 160) s.splats.shift();
  if (rand(s) < K.stone * (s.t < CFG.earlyStone.t ? CFG.earlyStone.mul : 1)) for (let i = 0, n = K.stoneN || 1; i < n; i++) {
    const a = rand(s) * Math.PI * 2;
    s.drops.push({ x: e.x, y: e.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, v: 1 });
  }
  if (s.cm.burnBoom && e.burnT > 0) s.booms.push({ x: e.x, y: e.y });   // 시너지: 화염 터짐(연쇄 재귀 방지: 틱 끝에 처리)
  if (e.acidT > 0 && has(s, "acid") && s.lv.acid >= 4) { const A = acidP(s); addPool(s, e.x, e.y, A.pool.r, A.pool.life); }
  if (rand(s) < CFG.items.heartDrop * (STAGES[s.stage]?.heartMul ?? 1)) s.items.push({ x: e.x, y: e.y, kind: "heart", pop: 0.3 });
  s.ev.push({ type: "kill", id: e.id, x: e.x, y: e.y, kind: e.kind, col: e.col, eaten, src, elite: K.tier !== "normal", boss: K.tier === "boss" });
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
function addPool(s, x, y, r, life) {
  s.pools.push({ x, y, r, life, max: life });
  if (s.pools.length > 80) s.pools.shift();
}
function killMini(s, m) {
  m.dead = true;
  if (s.lv.split >= 2) { const B = SKILLS.split.base.boom; aoe(s, m.x, m.y, B.r, B.dmg, 0, 0, "split"); s.ev.push({ type: "boom", x: m.x, y: m.y }); }
  s.ev.push({ type: "miniDie", x: m.x, y: m.y });
}

// 동시 공격 제한: 예고·돌진 중인 일반 적이 maxAtk 이상이면 다음 공격을 잠깐 미룸(여러 마리가 한꺼번에 덮쳐 어지럽던 문제)
function atkFree(s, e) {
  if (ENEMIES[e.kind].tier === "boss" || s.atkN < (STAGES[s.stage].maxAtk ?? SPN.maxAtk)) { s.atkN++; return true; }
  e.cd = 0.25 + rand(s) * 0.35; return false;
}
// ---------- 마나석 돌더미 (필드 채굴) ----------
// 공격(돌진·탄·광역)이 닿으면 한 번에 mineK개씩 튀어나와 바닥에 떨어짐 → F(줍기)로 주움. 다 캐면 부서짐
function oreStrike(s, o, x, y) {
  if (o.dead || o.cd > 0) return false;
  o.cd = MANA.hitCd;
  const k = Math.min(o.n, s.mineK || 1);
  for (let i = 0; i < k; i++) { const a = rand(s) * Math.PI * 2, v = 30 + rand(s) * 30; s.mana.push({ id: s.nid++, x: o.x, y: o.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, z: 6, vz: 70 + rand(s) * 40, t: 0 }); }
  o.n -= k; const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
  s.ev.push({ type: "oreHit", id: o.id, x: o.x, y: o.y, left: o.n, nx: dx / d, ny: dy / d });
  if (o.n <= 0) { o.dead = true; s.ev.push({ type: "oreBreak", id: o.id, x: o.x, y: o.y }); }
  return true;
}
function oreHit(s, x, y, r) { for (const o of s.ores) if (!o.dead && Math.hypot(o.x - x, o.y - y) < r + MANA.r) oreStrike(s, o, x, y); }

// ---------- 적 AI (ai 종류별). 모두 예고(tele) 상태를 거쳐 행동 → 플레이어가 피하거나 카운터할 시간 ----------
const AI = {
  // 추적 + 돌진(벌레·딱정벌레·돌격개미). packSync: 무리 한 마리가 예고하면 무리 전체가 같은 방향으로
  chase(s, e, K, tgt, d, sp, dt) {
    const L = K.lunge;
    if (e.st === "walk") {
      e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt;
      if (e.lunge && d < L.range && e.cd <= 0 && atkFree(s, e)) {
        const dx = (tgt.x - e.x) / d, dy = (tgt.y - e.y) / d;
        for (const o of K.packSync && e.pack ? s.en.filter(o => o.pack === e.pack && o.st === "walk" && !o.dead) : [e]) { o.st = "tele"; o.tm = L.tele; o.dx = dx; o.dy = dy; }
        if (K.packSync) s.ev.push({ type: "rushTele", x: e.x, y: e.y });
      }
    } else if (e.st === "tele") { if (e.tm <= 0) { e.st = "lunge"; e.tm = L.time; } }
    else if (e.st === "lunge") { e.x += e.dx * L.speed * dt; e.y += e.dy * L.speed * dt; if (e.tm <= 0) { e.st = "rest"; e.tm = L.rest; } }
    else if (e.st === "rest" && e.tm <= 0) { e.st = "walk"; e.cd = 0.8; }
  },
  // 원거리: 거리 유지 + 옆으로 맴돌기 → 조준(방향 고정) → 발사
  ranged(s, e, K, tgt, d, sp, dt) {
    const R = K.ranged;
    if (e.st === "tele") {
      if (e.tm <= 0) {
        s.eshots.push({ x: e.x, y: e.y - 2, vx: e.dx * R.speed, vy: e.dy * R.speed, r: R.r, life: R.life, dmg: R.dmg, col: e.col });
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
      s.epools.push({ x: tgt.x, y: tgt.y + 2, r: L.r, tele: L.tele, max: L.tele, life: L.life, col: e.col, at: s.t });
      s.ev.push({ type: "layTele", x: tgt.x, y: tgt.y });
    }
  },
  // 웅덩이 도둑: 근처 웅덩이로 → 핥기(예고) → 먹고 회복·성장·색 변화. 웅덩이가 없으면 플레이어 추적
  thief(s, e, K, tgt, d, sp, dt) {
    const T = K.thief;
    if (e.st === "tele") {
      const q = e.prey;
      if (!q || q.got) { e.st = "walk"; e.prey = null; return; }                // 플레이어가 먼저 먹음 → 취소
      if (e.tm <= 0) {
        q.got = true; e.prey = null; e.st = "walk"; e.cd = 0.3;
        e.size = Math.min(T.maxSize, (e.size || 1) + T.grow); e.hp = Math.min(e.max * 1.5, e.hp + e.max * T.heal);
        if (q.col !== "wild") e.col = q.col; e.loot = (e.loot || 0) + (q.n || GOO.splatGain[q.kind] || 1);
        s.ev.push({ type: "steal", x: q.x, y: q.y, col: q.col, id: e.id, first: e.loot <= 2 });
      }
      return;
    }
    let best = null, bd = T.seek;
    for (const q of s.splats) if (!q.got && q.col && s.t - q.t < 40) { const qd = Math.hypot(q.x - e.x, q.y - e.y); if (qd < bd) { bd = qd; best = q; } }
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
  const id = STAGES[s.stage].boss, K = ENEMIES[id], p = s.p;
  spawnEnemy(s, id, p.x + p.fx * 50, p.y + p.fy * 30);
  for (const o of s.en) if (ENEMIES[o.kind].tier !== "boss") { o.dead = true; s.ev.push({ type: "poof", x: o.x, y: o.y }); }   // 보스 등장 = 일반 몬스터 흩어짐(보상 없음) → 1:1
  s.en = s.en.filter(o => !o.dead);
  const e = s.en[s.en.length - 1]; e.st = "enter"; e.tm = K.enter; e.pi = 0; e.cd = K.gap;
  s.boss = e.id; s.ev.push({ type: "bossWarn", name: K.name, stage: s.stage, x: e.x, y: e.y });
}
function bossDown(s, e) {
  const K = ENEMIES[e.kind], ST = STAGES[s.stage], p = s.p;
  s.boss = null; s.bossKills++;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; s.splats.push({ x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 10, kind: "beetle", col: "wild", t: s.t, seed: s.nid++ }); }
  for (const q of s.eshots) q.life = 0; for (const q of s.epools) { q.tele = 0; q.life = 0; }   // 보스 공격 정리
  const U = ST.unlock;                                               // 처음 잡은 보스 = 그 단계 스킬 영구 해금(로비에서 시작 기술로 고를 수 있음)
  if (U && s.owned && !s.owned.includes(U) && !s.newSkills.includes(U)) s.newSkills.push(U);
  if (s.unlocked) {                                                  // 이번 판: 보스마다 기술 1개 추가(이미 가졌으면 순서상 다음 기술)
    const G = !s.unlocked.includes(U) ? U : GRANT.find(k => !s.unlocked.includes(k));
    if (G) {
      s.unlocked.push(G);
      const open = Math.min(SLOT_N, s.unlocked.length), i = open > s.slotOpen ? s.slotOpen : -1;
      s.slotOpen = open; if (i >= 0) { s.slots[i] = G; s.cd[G] = 0; }
      s.preset = [...s.slots];
      s.ev.push({ type: "skillUnlock", id: G, slot: i, perm: s.newSkills.includes(G) });
    }
  }
  if (s.stage >= STAGES.length - 1) { s.mode = "clear"; s.ev.push({ type: "gameClear", name: K.name }); return; }
  p.hp = Math.min(p.max, p.hp + ST.clearHeal); s.ev.push({ type: "heal", hp: p.hp });
  s.stage++; s.stageT = 0;
  s.ev.push({ type: "stageClear", name: K.name, next: STAGES[s.stage].name, stage: s.stage });
  s.bossOffer = true;                                                // 보스 보상: 전설 1장 확정 카드(강화석 없이)
}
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
              s.eshots.push({ x: e.x, y: e.y - 4, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed, r: P.r, life: P.life, dmg: P.dmg, col: e.col }); } };
              shots(P.n); if (P.twice) e.ring2 = 0.45; s.ev.push({ type: "eshoot", x: e.x, y: e.y, big: true }); } },
  pools:  { act(s, e, P, tgt) { for (let i = 0; i < P.n; i++) { const a = i / P.n * Math.PI * 2 + rand(s), r = i ? P.spread : 0;
              s.epools.push({ x: tgt.x + Math.cos(a) * r, y: tgt.y + 2 + Math.sin(a) * r * 0.7, r: P.r, tele: 0.9, max: 0.9, life: P.life, col: e.col, at: s.t }); }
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

function spawnEnemy(s, kind, x, y) {
  const K = ENEMIES[kind];
  const hp = Math.round(K.hp * DIFFS[s.diff].hp * (K.tier === "boss" ? 1 : 1 + (s.t / SPN.hpRamp) ** 2));   // 시간이 갈수록 단단해짐(초반은 완만) · 보스는 고정
  s.en.push({ id: s.nid++, kind, x, y, hp, max: hp, st: "walk", tm: 0, cd: rand(s), dx: 0, dy: 0, kb: null, burnT: 0, burnAcc: 0,
              col: K.tier === "elite" || (K.tier === "boss" && !K.colored) ? "wild" : pickColor(s), slowT: 0, slowK: 1, acidT: 0, atkCd: 0, tcd: 0, chain: 0, hurtT: 0, anim: rand(s) * 10,
              lunge: s.t > SPN.lungeAfter || kind !== "bug", size: 1, dead: false });
}
function ringPos(s) {
  const a = rand(s) * Math.PI * 2;
  return { x: s.p.x + Math.cos(a) * s.spawnR, y: s.p.y + Math.sin(a) * s.spawnR };
}

// ---------- 메인 틱 ----------
// 기사(명예 '기사' 영구 패시브): 포위(반경 r 안 n마리↑)되면 잠깐 나와 크게 휘둘러 피해 + 밀치기
function knightStep(s, dt) {
  const C = CFG.knight, p = s.p;
  if (!s.knight || (s.knightCd -= dt) > 0) return;
  let n = 0, sx = 0, sy = 0;
  for (const e of s.en) if (!e.dead && dist(e, p) < C.r) { n++; sx += e.x - p.x; sy += e.y - p.y; }
  if (n < C.n) return;
  s.knightCd = C.cd;
  for (const e of s.en) { const d = dist(e, p); if (e.dead || d > C.swing || e.st === "enter") continue; dmgEnemy(s, e, C.dmg, (e.x - p.x) / (d || 1), (e.y - p.y) / (d || 1), "knight"); }
  s.ev.push({ type: "knight", x: p.x, y: p.y, a: Math.atan2(sy, sx), n });
}
export function step(s, inp, dt) {
  if (s.mode !== "play") return;
  knightStep(s, dt);
  // 히트 스톱·슬로모션은 연출(JuiceManager)이 timeScale로 처리 → 로직은 받은 dt만 사용(봇·Unity 동일)
  if ((s.comboT -= dt) <= 0 && s.combo) { s.combo = 0; s.comboMark = 0; s.ev.push({ type: "comboEnd" }); }
  s.t += dt;
  const p = s.p, sated = p.satedT > 0;

  // 분열 페널티(크기·속도), 포만감 버프
  const SPL = has(s, "split") ? splitP(s) : null;
  p.size = 1;
  const yOn = gooOn(s, "yellow"), CM = s.cm;
  const spdMul = (sated ? 1.3 : 1) * (1 + s.mods.spd + CM.spd + (yOn ? CM.zap : 0)), rate = (sated ? 1.5 : 1) * (1 + CM.rate) * (yOn ? GOO.colors.yellow.cdRate + CM.haste : 1);   // 노랑 = 공격 속도

  // 입력 → 이동
  const ml = Math.hypot(inp.mx, inp.my);
  if (ml > 0.15) { p.fx = inp.mx / ml; p.fy = inp.my / ml; }
  for (const id of s.slots) if (id) s.cd[id] -= dt * rate;   // 스킬마다 독립 쿨타임(서로 막지 않음)
  const pressed = id => { const i = s.slots.indexOf(id); return i >= 0 && !!(inp.skill && inp.skill[i]); };
  const want = id => pressed(id) && s.cd[id] <= 0;

  // ── 돌진(스킬): 버퍼 + 조준(마우스) ──
  const DP = has(s, "dash") ? dashP(s) : null;
  const dPress = DP && pressed("dash"), dEdge = dPress && !s.dashPrev; s.dashPrev = dPress;   // 누르는 순간에만 입력 버퍼(꾹 누르고 있으면 쿨타임 끝나자마자 한 번 더 나가던 문제)
  if (dEdge) { const al = Math.hypot(inp.ax || 0, inp.ay || 0); p.buf = P.buffer; p.bax = al ? inp.ax / al : 0; p.bay = al ? inp.ay / al : 0; }
  if (DP && p.buf > 0 && s.cd.dash <= 0 && p.dashT <= 0) {
    if (p.bax || p.bay) { p.fx = p.bax; p.fy = p.bay; }
    else {                                                           // 조준 보정: 바라보는 방향 부채꼴 안의 가장 가까운 적 쪽으로 살짝 꺾음
      const M = DP.magnet; let best = null, bd = M.r;
      for (const e of s.en) { if (e.dead) continue; const d = dist(e, p); if (d > bd) continue;
        const dot = ((e.x - p.x) * p.fx + (e.y - p.y) * p.fy) / (d || 1); if (dot > Math.cos(M.cone)) { bd = d; best = e; } }
      if (best) { const d = dist(best, p) || 1; p.fx = (best.x - p.x) / d; p.fy = (best.y - p.y) / d; }
    }
    p.dashT = P.dashTime; p.buf = 0; p.dx = p.fx; p.dy = p.fy; p.hitIds = []; p.armor = DP.armor;
    if (DP.charges > 1 && s.dashCh > 1) { s.dashCh--; s.cd.dash = 0.12; } else { s.dashCh = DP.charges; s.cd.dash = DP.cd; }
    s.ev.push({ type: "dash", dx: p.dx, dy: p.dy });
  }
  if (p.tmp > 0 && (p.tmpT -= dt) <= 0) { p.tmp = 0; s.ev.push({ type: "tmpGone" }); }   // 임시 하트 10초
  p.buf -= dt; p.inv -= dt; p.flash -= dt; p.castT -= dt; p.satedT -= dt; p.shieldT -= dt; p.auraT -= dt;
  const ox = p.x, oy = p.y;
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.x += p.dx * P.dashSpeed * dt; p.y += p.dy * P.dashSpeed * dt;
    if (p.dashT <= 0) {
      p.vx = p.dx * P.speed * P.dashCarry; p.vy = p.dy * P.speed * P.dashCarry; s.ev.push({ type: "dashEnd" });
      p.inv = Math.max(p.inv, p.armor ? FE.armorIframes : FE.dashIframes);      // 돌진 직후 짧은 무적 → 박고 바로 맞지 않음
      if (DP && DP.wave) { aoe(s, p.x, p.y, DP.wave.r, DP.wave.dmg, DP.wave.slow || 0, 0.5, "dash"); s.ev.push({ type: "wave", x: p.x, y: p.y, r: DP.wave.r }); }
    }
  } else {
    const k = Math.min(1, ml), sp = P.speed * spdMul, tx = (ml ? inp.mx / ml : 0) * k * sp, ty = (ml ? inp.my / ml : 0) * k * sp;
    let a = tx || ty ? P.accel : P.decel;
    if (tx * p.vx + ty * p.vy < 0) a *= P.turnMul;
    const ex = tx - p.vx, ey = ty - p.vy, el = Math.hypot(ex, ey), m = a * dt;
    if (el <= m) { p.vx = tx; p.vy = ty; } else { p.vx += ex / el * m; p.vy += ey / el * m; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  if (p.lungeT > 0) { const L = p.lunge, k = Math.min(dt, p.lungeT); p.x += L.dx * k; p.y += L.dy * k; p.lungeT -= dt; }   // 포식 짧은 돌진
  const moved = Math.hypot(p.x - ox, p.y - oy);
  // 시전자: 평소엔 본체 1, 분열 중엔 미니마다 따로(피해 castMul배, 최대 castCap마리)
  const splitOn = SPL && !SPL.kingMode && s.splitT > 0 && s.minis.length;
  const casters = splitOn ? s.minis.slice(0, SPL.castCap) : [p], cmul = splitOn ? SPL.castMul : 1;



  // ── 점액탄 ──
  if (want("shot")) {
    const o = shotP(s); s.cd.shot = o.cd; let base = 0;
    for (const c of casters) {                                         // 적이 없으면 바라보는 방향으로 발사
      const t = viewTarget(s, c.x, c.y);
      base = t ? Math.atan2(t.y - c.y, t.x - c.x) : Math.atan2(p.fy, p.fx);
      for (let i = 0; i < o.n; i++) {
        const a = base + (i - (o.n - 1) / 2) * o.spread;
        s.shots.push({ x: c.x, y: c.y, vx: Math.cos(a) * o.speed, vy: Math.sin(a) * o.speed, life: o.life, r: o.r, dmg: o.dmg * cmul,
                       pierce: o.pierce, pierceMul: o.pierceMul, hits: 0, hitIds: [], boom: o.boom, push: o.push });
      }
    }
    s.ev.push({ type: "shoot", dx: Math.cos(base), dy: Math.sin(base), big: !!o.push });
  }
  for (const b of s.shots) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const e of s.en) {
      if (e.dead || b.hits > b.pierce || b.hitIds.includes(e.id) || Math.hypot(e.x - b.x, e.y - b.y) > b.r + ENEMIES[e.kind].r) continue;
      const v = Math.hypot(b.vx, b.vy) || 1, kn = b.mini ? 0.5 : b.push ? 2.5 : 1;
      if (b.slow) { e.slowT = Math.max(e.slowT, b.slow); e.slowK = Math.min(e.slowT > b.slow ? e.slowK : 1, b.slowK); }
      dmgEnemy(s, e, b.dmg * (b.hits >= 1 ? b.pierceMul : 1), b.vx / v * kn, b.vy / v * kn, b.spit ? "spit" : b.mini ? "split" : "shot");
      b.hitIds.push(e.id); b.hits++;
      if (b.hits > b.pierce) { if (b.boom) shotBoom(s, b); if (b.spit) spitLand(s, b); b.life = 0; break; }
    }
    if (b.life > 0) for (const o of s.ores) {                                  // 탄이 돌더미에 맞으면 캐고 소모
      if (o.dead || (b.oreIds && b.oreIds.includes(o.id)) || Math.hypot(o.x - b.x, o.y - 4 - b.y) > b.r + MANA.r) continue;
      (b.oreIds || (b.oreIds = [])).push(o.id); oreStrike(s, o, b.x - b.vx * 0.02, b.y - b.vy * 0.02); b.hits++;
      if (b.hits > b.pierce) { if (b.boom) shotBoom(s, b); b.life = 0; } break;
    }
    if (b.life <= 0 && b.hits <= b.pierce && b.boom) shotBoom(s, b);
    if (b.life <= 0 && b.hits <= b.pierce && b.spit) spitLand(s, b);
  }
  s.shots = s.shots.filter(b => b.life > 0);

  // ── 포식: 가장 가까운 1마리에게 짧게 돌진해 삼킴 + 주변 적 모두 피해 · 대상이 없으면 삼킨 적 뱉기 · 분열 중엔 미니마다 ──
  if (want("devour")) {
    const o = devP(s), l = s.lv.devour; let any = false;
    s.cd.devour = 0.5;
    for (const c of casters) {
      const sz = c === p ? p.size : 0.6;
      const e = nearest(s, c.x, c.y, o.range + 8, e => Math.hypot(e.x - c.x, e.y - c.y) < o.range * sz + ENEMIES[e.kind].r);
      if (!e) {
        if (!s.belly.length) continue;
        const SP = o.spit, col = s.belly.shift(), t = viewTarget(s, c.x, c.y), a = t ? Math.atan2(t.y - c.y, t.x - c.x) : Math.atan2(p.fy, p.fx);
        s.shots.push({ x: c.x, y: c.y, vx: Math.cos(a) * SP.speed, vy: Math.sin(a) * SP.speed, life: SP.life, r: SP.r, dmg: SP.dmg * cmul, pierce: 0, pierceMul: 1, hits: 0, hitIds: [], spit: col });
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
      if (K.tier === "normal") { kill(s, e, true); gain = 1; }
      else if (K.tier === "elite" && l >= 3 && e.hp <= e.max * 0.2) { kill(s, e, true); gain = 2; }
      else dmgEnemy(s, e, o.eliteDmg * cmul, 0, 0, "devour");
      for (const q of s.en) if (q !== e && !q.dead && Math.hypot(q.x - ex, q.y - ey) < o.area.r + ENEMIES[q.kind].r) {   // 주변 모두 피해
        const qd = Math.hypot(q.x - ex, q.y - ey) || 1; dmgEnemy(s, q, o.area.dmg * cmul, (q.x - ex) / qd, (q.y - ey) / qd, "devour");
      }
      oreHit(s, ex, ey, o.area.r);
      if (l >= 2) aoe(s, ex, ey, o.spray.r, o.spray.dmg * cmul, o.spray.slow, 0.5, "devour");
      if (gain) {                                                       // 포식 = 영구 공격력 소폭 증가 + 회복 스택
        const add = gain > 1 ? CFG.devourAtk.elite : CFG.devourAtk.normal;
        s.atkMul = Math.round((s.atkMul + add) * 1000) / 1000; s.ev.push({ type: "atkUp", mul: s.atkMul });
        if (s.cm.tasty) gooAdd(s, e.col, s.cm.tasty, ex, ey, true);     // 시너지: 맛있는 웅덩이
        s.stacks += gain; say(s, p.x, p.y - 14, `포식 ${Math.min(s.stacks, o.need)}/${o.need}`, "#3fd06c");
        if (s.stacks >= o.need) {
          s.stacks = 0; if (s.t >= (s.devHealAt || 0) && p.hp < p.max) { p.hp++; s.devHealAt = s.t + (o.healCd || 0); s.ev.push({ type: "heal", hp: p.hp }); }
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

  // ── 분열: 본체가 사라지고 미니 n마리(2~10)로. 고기방패 + 약한 점액탄(미약한 둔화) ──
  if (SPL && !SPL.kingMode) {
    if (want("split")) {
      if (s.splitT <= 0) {                                              // 첫 분열
        s.splitT = SPL.dur; s.splitN = 1; s.minis = [];
        for (let i = 0; i < SPL.count; i++) s.minis.push({ id: s.nid++, x: p.x, y: p.y, i, fire: 0.2 + i * 0.07, hop: rand(s) * 6 });
        s.cd.split = SPL.cd; s.ev.push({ type: "split", x: p.x, y: p.y, n: s.minis.length });
      } else if (s.splitN < SPL.stack && s.minis.length < SPL.max) {    // 누적 분열: 각 미니가 둘로(최대 stack번 · max마리)
        s.splitN++; s.splitT = Math.max(s.splitT, SPL.dur);
        for (const m of s.minis.slice(0, SPL.max - s.minis.length)) s.minis.push({ id: s.nid++, x: m.x, y: m.y, i: s.minis.length, fire: 0.3 + rand(s) * 0.3, hop: rand(s) * 6 });
        s.cd.split = SPL.cd; s.ev.push({ type: "split", x: p.x, y: p.y, n: s.minis.length, stack: s.splitN });
      }
    }
    if (s.splitT > 0) {
      s.splitT -= dt;
      const n = s.minis.length, rr = SPL.ring + n * 1.2, rot = s.t * 1.4;
      s.minis.forEach((m, k) => {
        const a = rot + k / Math.max(1, n) * Math.PI * 2, tx = p.x + Math.cos(a) * rr, ty = p.y + Math.sin(a) * rr * 0.75;
        const d = Math.hypot(tx - m.x, ty - m.y) || 1, sp = Math.min(SPL.speed, d * 10);
        m.x += (tx - m.x) / d * sp * dt; m.y += (ty - m.y) / d * sp * dt;
        if ((m.fire -= dt * rate) <= 0) {
          const t = viewTarget(s, m.x, m.y);
          m.fire = t ? SPL.shot.cd : 0.2;
          if (t) { const v = Math.hypot(t.x - m.x, t.y - m.y) || 1, S = SPL.shot;
            s.shots.push({ x: m.x, y: m.y, vx: (t.x - m.x) / v * S.speed, vy: (t.y - m.y) / v * S.speed, life: S.life, r: S.r, dmg: S.dmg, pierce: S.pierce || 0, pierceMul: 1,
                           hits: 0, hitIds: [], boom: null, slow: S.slow, slowK: S.slowK, mini: true }); }
        }
      });
      if (s.splitT <= 0 || !s.minis.length) {                          // 합체
        s.splitT = 0; s.splitN = 0; s.ev.push({ type: "reform", x: p.x, y: p.y, n: s.minis.length }); s.minis = [];
        p.inv = Math.max(p.inv, 0.4);
      }
    }
  } else if (s.splitT > 0 || s.minis.length) { s.splitT = 0; s.minis = []; }
  if (SPL && SPL.kingMode) {                                         // 2분기: 킹 슬라임 동료
    s.kingCd -= dt;
    if (!s.king && s.kingCd <= 0) { const K = SPL.king; s.king = { x: p.x + 14, y: p.y, hp: K.hp, max: K.hp, slamCd: 1 }; s.ev.push({ type: "miniSpawn", x: p.x, y: p.y, king: true }); }
  }
  if (s.king) {
    const k = s.king, K = SPL ? SPL.king : SKILLS.split.base.king;
    if (!SPL || !SPL.kingMode) s.king = null;
    else {
      k.slamCd -= dt;
      const t = nearest(s, k.x, k.y, 70), tx = t ? t.x : p.x - 16, ty = t ? t.y : p.y + 4, d = Math.hypot(tx - k.x, ty - k.y) || 1;
      if (d > 8) { k.x += (tx - k.x) / d * 40 * dt; k.y += (ty - k.y) / d * 40 * dt; }
      const order = want("split") && k.slamCd <= 0;                    // 킹 모드: 버튼 = 즉시 내려찍기
      if (order) s.cd.split = 1;
      if (t && (d < K.slam.r || order) && k.slamCd <= 0) { k.slamCd = K.slam.cd; aoe(s, k.x, k.y, K.slam.r, K.slam.dmg, 0, 0, "king"); s.ev.push({ type: "slam", x: k.x, y: k.y }); }
      if (k.hp <= 0) { s.king = null; s.kingCd = K.respawn; s.ev.push({ type: "miniDie", x: k.x, y: k.y, king: true }); }
    }
  }

  // ── 점액질 폭탄: 전방 목표 지점에 포물선 투척 → 광역 폭발 ──
  if (has(s, "glob") && want("glob")) {
    const G = globP(s);
    for (const c of casters) {                                          // 분열 중: 미니마다 1발(피해 cmul배)
      const t = viewTarget(s, c.x, c.y), n = c === p ? G.n : 1;
      const tx = t && dist(t, c) < G.range ? t.x : c.x + p.fx * G.fwd, ty = t && dist(t, c) < G.range ? t.y : c.y + p.fy * G.fwd;
      const base = Math.atan2(ty - c.y, tx - c.x), dd = Math.hypot(tx - c.x, ty - c.y);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * G.fan;
        s.globs.push({ sx: c.x, sy: c.y, tx: c.x + Math.cos(a) * dd, ty: c.y + Math.sin(a) * dd, t: 0, dur: G.flight * (G.mega ? 1.2 : 1), mega: !!G.mega, mul: cmul });
      }
    }
    s.cd.glob = G.cd; s.ev.push({ type: "globThrow", n: G.n, mega: !!G.mega });
  }
  if (s.globs.length) {
    const G = globP(s);
    for (const g of s.globs) {
      g.t += dt; if (g.t < g.dur) continue;
      g.done = true;
      for (const e of s.en) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - g.tx, e.y - g.ty); if (d > G.r + ENEMIES[e.kind].r) continue;
        const crit = G.critOn && (e.slowT > 0 || e.rootT > 0);                 // 4단계: 이미 점액 상태면 치명타
        if (G.mega && d > 2) knock(e, (g.tx - e.x) / d * Math.min(1.5, d / 6), (g.ty - e.y) / d * Math.min(1.5, d / 6), "glob");   // 2분기: 끌어당김
        if (G.slowOn) { e.slowT = Math.max(e.slowT, G.slow.t); e.slowK = Math.min(e.slowK < 1 && e.slowT > 0 ? e.slowK : 1, G.slow.k); }
        if (G.rootOn && d < G.r * G.core) e.rootT = G.root;                  // 3단계: 중심부 속박
        dmgEnemy(s, e, G.dmg * (g.mul || 1) * (crit ? G.crit : 1), 0, 0, crit ? "crit" : "glob");
      }
      if (G.dropsOn) for (let i = 0; i < G.drops.n; i++) {
        const a = i / G.drops.n * Math.PI * 2 + Math.PI / 4, x = g.tx + Math.cos(a) * G.drops.d, y = g.ty + Math.sin(a) * G.drops.d * 0.75;
        aoe(s, x, y, G.drops.r, G.drops.dmg * (g.mul || 1), 0, 0, "glob"); s.ev.push({ type: "globDrop", x, y, sx: g.tx, sy: g.ty, first: i === 0 });
      }
      oreHit(s, g.tx, g.ty, G.r);
      s.ev.push({ type: "globLand", x: g.tx, y: g.ty, r: G.r, mega: g.mega });
    }
    s.globs = s.globs.filter(g => !g.done);
  }

  // ── 산성액 ──
  if (has(s, "acid")) {
    const A = acidP(s);
    if ((s.acidAcc += moved) >= A.every) { s.acidAcc = 0; for (let i = 0; i < A.trail.spread; i++) { const a = rand(s) * Math.PI * 2, d = i ? A.trail.r * (0.6 + rand(s) * 0.6) : 0; addPool(s, p.x + Math.cos(a) * d, p.y + 2 + Math.sin(a) * d * 0.6, A.trail.r * (i ? 0.75 : 1), A.trail.life * (0.85 + rand(s) * 0.3)); } }   // 지나간 자리 사방으로 뿌림
    if (want("acid")) {
      s.cd.acid = A.cd;
      for (const c of casters) {
        const t = viewTarget(s, c.x, c.y) || { x: c.x + p.fx * 48, y: c.y + p.fy * 48, id: 0 }, n = c === p ? A.n : 1;   // 적이 없으면 전방 48도트에 투척
        for (let i = 0; i < n; i++) {
          const tg = i === 0 ? t : (viewTarget(s, t.x, t.y, t) || t);
          s.bombs.push({ sx: c.x, sy: c.y, tx: tg.x + (i ? (rand(s) - 0.5) * 10 : 0), ty: tg.y, t: -i * 0.15, dur: A.bomb.flight, target: tg.id, mul: cmul });
        }
      }
      s.ev.push({ type: "bomb" });
    }
    for (const b of s.bombs) {
      b.t += dt; if (b.t < b.dur) continue;
      b.done = true;
      aoe(s, b.tx, b.ty, A.bomb.r, A.bomb.dmg * (b.mul || 1), 0, 0, "acid");
      if (A.direct) { const e = s.en.find(q => q.id === b.target && !q.dead); if (e && Math.hypot(e.x - b.tx, e.y - b.ty) < 10) aoe(s, b.tx, b.ty, A.bomb.r * 1.3, A.direct * (b.mul || 1), 0, 0, "acid"); }
      addPool(s, b.tx, b.ty, A.pool.r, A.pool.life);
      if (s.lv.acid >= 3) for (let i = 0; i < A.drops.n; i++) {
        const a = i / A.drops.n * 6.283 + rand(s), r = A.drops.r * (0.5 + rand(s) * 0.5);
        aoe(s, b.tx + Math.cos(a) * r, b.ty + Math.sin(a) * r, 5, A.drops.dmg * (b.mul || 1), 0, 0, "acid");
      }
      s.ev.push({ type: "bombLand", x: b.tx, y: b.ty, big: !!A.direct });
    }
    s.bombs = s.bombs.filter(b => !b.done);
  } else { s.bombs = []; }
  for (const q of s.pools) q.life -= dt;
  s.pools = s.pools.filter(q => q.life > 0);
  if (s.pools.length && (s.poolAcc = (s.poolAcc || 0) + dt) >= 0.25) {
    s.poolAcc = 0; const A = acidP(s);
    for (const e of s.en) {
      if (e.dead) continue;
      if (s.pools.some(q => Math.hypot(e.x - q.x, e.y - q.y) < q.r + ENEMIES[e.kind].r * 0.5)) {
        e.acidT = 0.5; dmgEnemy(s, e, A.dps * 0.25, 0, 0, "pool");
        if (A.slow) { e.slowT = 0.3; e.slowK = A.slow; }
      }
    }
  }

  // ── 적 AI ──
  const C = CFG.chain;
  // 겹침 밀어내기용 격자(16도트 칸): 적끼리 전부 비교(n²) 대신 주변 9칸만 → 적이 많아도 일정
  const GRID = new Map(), gk = (x, y) => ((x >> 4) & 0xffff) * 65536 + ((y >> 4) & 0xffff);
  for (const e of s.en) if (!e.dead) { const k = gk(e.x, e.y); let a = GRID.get(k); if (!a) GRID.set(k, (a = [])); a.push(e); }
  s.atkN = 0; for (const e of s.en) if (!e.dead && (e.st === "tele" || e.st === "lunge") && ENEMIES[e.kind].tier !== "boss") s.atkN++;
  let miniDead = false;
  for (const e of s.en) {
    if (e.dead) continue;
    const K = ENEMIES[e.kind];
    e.anim += dt; e.tm -= dt; e.cd -= dt; e.slowT -= dt; e.acidT -= dt; e.atkCd -= dt; e.tcd -= dt; e.hurtT -= dt; e.rootT = (e.rootT || 0) - dt;
    if (e.slowT <= 0) e.slowK = 1;
    let kv = 0;
    if (e.kb) {                                                            // 넉백 진행(ease-out)
      const k = e.kb, t0 = k.t; k.t = Math.min(k.dur, k.t + dt);
      const mv = (ease(k.t / k.dur) - ease(t0 / k.dur)) * k.dist, nx = e.x + k.dx * mv, ny = e.y + k.dy * mv;
      if (blocked(s, nx, ny)) e.kb = null; else { e.x = nx; e.y = ny; kv = mv / dt; }
      if (e.kb && k.t >= k.dur) e.kb = null;
    }
    if (kv > C.minSpeed && e.kb) for (const o of s.en) {                  // 연쇄: 밀려난 적이 부딪힘
      if (o === e || o.dead || o.tcd > 0 || dist(e, o) > C.r + K.r * 0.5) continue;
      o.tcd = 0.3; o.chain = e.chain + 1; s.stats.maxChain = Math.max(s.stats.maxChain, o.chain + 1);
      dmgEnemy(s, o, C.dmg, e.kb.dx * C.keep, e.kb.dy * C.keep, "chain");
      if (o.chain >= 1) say(s, o.x, o.y - 10, `연쇄 ×${o.chain + 1}`, "#ffd55a");
      e.kb.dist *= 0.5;
    } else if (!e.kb) e.chain = 0;
    if (e.burnT > 0) { e.burnT -= dt; if ((e.burnAcc += dt) >= 0.5) { e.burnAcc = 0; dmgEnemy(s, e, GOO.colors.red.burn.dps * 0.5 * (1 + s.cm.burn), 0, 0, "burn"); if (e.dead) continue; } }
    // 목표: 킹 슬라임이 가까우면 어그로
    const tgt = s.king && dist(e, s.king) < dist(e, p) + 30 ? s.king : p, d = dist(e, tgt) || 1;
    const far = K.tier === "boss" && tgt === p ? Math.max(0, d - CFG.bossFight.chaseFrom) : 0;   // 보스전 1:1 — 도망가도 따라옴(멀수록 빨라짐)
    const sp = K.speed * (e.slowT > 0 ? e.slowK : 1) * (1 + Math.min(CFG.bossFight.chaseMax, far / 60)), rooted = e.rootT > 0 || !!e.kb;   // 넉백 중엔 AI 이동 정지
    if (e.rootT > 0) { e.tm += dt; e.cd += dt; }                         // 속박: 이동·공격 정지(상태 타이머도 멈춤)
    if (!rooted) AI[K.ai || "chase"](s, e, K, tgt, d, sp, dt);
    if (e.st === "tele" && e._ps !== "tele") e.teleAt = s.t;            // 예고 시작 시각 → 바닥 하이라이트 겹침 순서(늦게 시전한 게 위)
    e._ps = e.st;
    const big = K.r > 8;                                                  // 보스는 칸보다 커서 전체 비교
    for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) for (const o of (big ? (gx || gy ? [] : s.en) : GRID.get(gk(e.x + gx * 16, e.y + gy * 16)) || [])) if (o !== e && !o.dead) {
      const q = dist(e, o), m = (K.r + ENEMIES[o.kind].r) * 0.9;
      if (q > 0 && q < m) { e.x += (e.x - o.x) / q * (m - q) * 0.5; e.y += (e.y - o.y) / q * (m - q) * 0.5; }
    }
    if (!rooted && e.atkCd <= 0) for (const m of s.minis) if (!m.dead && dist(e, m) < K.r + 4) {   // 미니 = 고기방패: 1대 맞으면 소멸
      m.dead = true; e.atkCd = K.atkCd; killMini(s, m); miniDead = true; break;
    }
    if (s.king && dist(e, s.king) < K.r + 10 && e.atkCd <= 0) { e.atkCd = K.atkCd; s.king.hp--; s.ev.push({ type: "kingHit", x: s.king.x, y: s.king.y }); }
    if (dist(e, p) > SPN.despawn) Object.assign(e, ringPos(s), { kb: null });   // 멀어진 적은 주변으로 재배치
  }
  if (miniDead) s.minis = s.minis.filter(m => !m.dead);              // 적마다 배열 새로 만들던 것 → 틱당 한 번

  // 퍼펙트 회피: 돌진 중 달려드는 적을 아슬아슬하게 스침 → 슬로모션 + 돌진 쿨 초기화
  if (p.dashT > 0) for (const e of s.en) {
    if (e.dead || e.st !== "lunge" || e.dodged) continue;
    if (dist(e, p) < P.r + ENEMIES[e.kind].r + FE.perfectR) {
      e.dodged = true; s.cd.dash = 0;
      s.ev.push({ type: "perfect", x: p.x, y: p.y }); say(s, p.x, p.y - 16, "퍼펙트!", "#fff7ec");
    }
  }
  // 돌진 타격 / 접촉 피해
  const pr = P.r * p.size;
  for (const e of s.en) {
    if (e.dead) continue;
    const K = ENEMIES[e.kind], d = dist(e, p);
    if (d >= pr + K.r || e.st === "enter" || e.air) continue;           // 보스 등장 중·공중엔 판정 없음
    const nx = (e.x - p.x) / (d || 1), ny = (e.y - p.y) / (d || 1);
    if (p.dashT > 0) {
      if (p.hitIds.includes(e.id)) continue;
      p.hitIds.push(e.id);
      const ctr = e.st === "tele" || e.st === "lunge" && (p.armor || e.tm > ENEMIES[e.kind].lunge.time - 0.12);   // 예고 + 돌진 막 시작한 적도 카운터(관대)
      if (ctr) say(s, e.x, e.y - 12, "카운터!", "#5ff0e8");
      s.ev.push({ type: "hit", id: e.id, x: e.x, y: e.y, nx, ny, counter: ctr });
      const D = DP || SKILLS.dash.base;
      const kx = nx * 0.5 + p.dx, ky = ny * 0.5 + p.dy, kl = Math.hypot(kx, ky) || 1, km = D.knock / SKILLS.dash.base.knock;
      dmgEnemy(s, e, D.dmg * (ctr ? P.counterMul : 1), kx / kl * km, ky / kl * km, "dash");
      if (ctr && !e.dead && K.tier !== "boss") { e.st = "rest"; e.tm = 1.2; }
    } else if (e.st !== "rest" && !(e.rootT > 0) && e.atkCd <= 0) {
      if (STAGES[s.stage].softContact && e.st === "walk" && K.tier !== "boss") { e.atkCd = 0.5; p.vx -= nx * 90; p.vy -= ny * 90; s.ev.push({ type: "bump", x: e.x, y: e.y }); }   // 첫 단계: 걷는 적과 부딪히면 밀리기만
      else { hurtPlayer(s, K.contact); e.atkCd = K.atkCd; }
    }
  }

  // 웅덩이 색 흡수: 밟으면 게이지 충전(웅덩이 소멸) · 게이지는 서서히 감소
  for (const c in s.goo) if (s.goo[c] > 0) { const was = gooOn(s, c); s.goo[c] = Math.max(0, s.goo[c] - GOO.decay * (1 - s.cm.decay) * dt); if (was && !gooOn(s, c)) s.ev.push({ type: "gooOff", col: c }); }
  const gr0 = GOO.r * (1 + s.cm.magnet) * (p.dashT > 0 && s.cm.splash ? s.cm.splash : 1);
  if (s.splitT <= 0 && s.feat.goo) for (const q of s.splats) if (!q.got && q.col && s.t - q.t < 40 && Math.hypot(q.x - p.x, q.y + 2 - p.y) < gr0) {
    q.got = true; gooAdd(s, q.col, q.n || GOO.splatGain[q.kind] || 1, q.x, q.y);
  }
  if (s.splats.some(q => q.got)) s.splats = s.splats.filter(q => !q.got);

  // 강화석
  for (const g of s.drops) {
    const d = dist(g, p);
    if (d < CFG.stoneMagnet * (1 + s.cm.magnet)) { g.vx += (p.x - g.x) / (d || 1) * 600 * dt; g.vy += (p.y - g.y) / (d || 1) * 600 * dt; }
    g.vx *= 1 - 4 * dt; g.vy *= 1 - 4 * dt; g.x += g.vx * dt; g.y += g.vy * dt;
    if (d < 7) { g.got = true; s.stones += g.v; s.stats.stones += g.v; s.ev.push({ type: "stone", n: s.stones }); }
  }
  s.drops = s.drops.filter(g => !g.got);
  // 회복 하트: 맵 구역마다 배치(처음 가까워질 때 생성) + 적 드랍. 체력이 가득이면 그대로 남음
  const IC = CFG.items.cell * T, gx = Math.floor(p.x / IC), gy = Math.floor(p.y / IC), gr = Math.ceil(s.spawnR / IC);
  for (let y = gy - gr; y <= gy + gr; y++) for (let x = gx - gr; x <= gx + gr; x++) {
    const k = tileKey(x, y); if (s.gen.has(k)) continue; s.gen.add(k);
    if ((x || y) && rand(s) < CFG.items.cellChance * (STAGES[s.stage]?.heartMul ?? 1)) s.items.push({ x: (x + 0.15 + rand(s) * 0.7) * IC, y: (y + 0.15 + rand(s) * 0.7) * IC, kind: "heart", pop: 0 });
  }
  // 마나석 돌더미: 구역(MANA.cell 칸)마다 확률로 배치(처음 가까워질 때) · 돌진으로도 캠 · 멀어지면 정리
  const MC = MANA.cell * T, mx0 = Math.floor(p.x / MC), my0 = Math.floor(p.y / MC), mr = Math.ceil(s.spawnR / MC);
  for (let y = my0 - mr; y <= my0 + mr; y++) for (let x = mx0 - mr; x <= mx0 + mr; x++) {
    const k = "m" + x + "," + y; if (s.gen.has(k)) continue; s.gen.add(k);
    if ((x || y) && rand(s) < MANA.chance) s.ores.push({ id: s.nid++, x: (x + 0.2 + rand(s) * 0.6) * MC, y: (y + 0.2 + rand(s) * 0.6) * MC, n: MANA.min + Math.floor(rand(s) * (MANA.max - MANA.min + 1)), cd: 0, dead: false });
  }
  for (const o of s.ores) { o.cd -= dt; if (p.dashT > 0 && !o.dead && Math.hypot(o.x - p.x, o.y - 3 - p.y) < P.r * p.size + MANA.r && !p.hitIds.includes("o" + o.id)) { p.hitIds.push("o" + o.id); oreStrike(s, o, p.x, p.y); } }
  s.ores = s.ores.filter(o => !o.dead && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 1400);
  s.manaNear = false;
  for (const m of s.mana) {
    m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - 3 * dt; m.vy *= 1 - 3 * dt;
    if (m.z > 0 || m.vz > 0) { m.vz -= 300 * dt; m.z += m.vz * dt; if (m.z <= 0) { m.z = 0; m.vz = Math.abs(m.vz) > 40 ? -m.vz * 0.4 : 0; if (m.vz) s.ev.push({ type: "manaBounce", x: m.x, y: m.y }); } }
    const d = dist(m, p);
    if (s.manaMagnet && m.t > 0.5 && d < MANA.pick * 1.6) { m.x += (p.x - m.x) / (d || 1) * 120 * dt; m.y += (p.y - m.y) / (d || 1) * 120 * dt; if (d < 6) m.got = true; }   // 해금: 마나 자석
    if (m.t > 0.3 && d < MANA.pick) s.manaNear = true;
  }
  if (inp && inp.interact && s.manaNear) for (const m of s.mana) if (m.t > 0.3 && dist(m, p) < MANA.pick * 1.5) m.got = true;   // F = 줍기(근처 전부)
  if (s.mana.some(m => m.got)) { const n = s.mana.filter(m => m.got).length; s.manaGot += n; s.ev.push({ type: "manaPick", n, total: s.manaGot, x: p.x, y: p.y }); s.mana = s.mana.filter(m => !m.got); }
  if (s.mana.length > 80) s.mana.splice(0, s.mana.length - 80);
  for (const it of s.items) {
    it.pop -= dt;
    if (it.pop <= 0 && dist(it, p) < 9) {
      if (p.hp < p.max) { it.got = true; p.hp++; s.ev.push({ type: "heal", hp: p.hp, x: it.x, y: it.y, item: true }); }
      else if (!(p.tmp > 0)) { it.got = true; p.tmp = 1; p.tmpT = CFG.items.tmpHeart; s.ev.push({ type: "tmpHeart", x: it.x, y: it.y }); }   // 체력 가득: 임시 하트 1칸(10초)
    }
  }
  s.items = s.items.filter(it => !it.got && Math.abs(it.x - p.x) + Math.abs(it.y - p.y) < 1400);
  // 적 점액탄: 미니가 대신 막음 · 돌진 중엔 튕겨냄 · 맞으면 피해
  for (const b of s.eshots) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const m = s.minis.find(m => !m.dead && Math.hypot(m.x - b.x, m.y - b.y) < b.r + 4);
    if (m) { m.dead = true; killMini(s, m); b.life = 0; continue; }
    if (s.splitT <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < P.r * p.size * 0.8 + b.r) {
      b.life = 0;
      if (p.dashT > 0) s.ev.push({ type: "block", x: b.x, y: b.y }); else hurtPlayer(s, b.dmg);
    }
  }
  if (s.eshots.length) { s.eshots = s.eshots.filter(b => b.life > 0); s.minis = s.minis.filter(m => !m.dead); }
  // 적 독 장판: 예고(tele) 동안은 무해, 이후 life 동안 밟으면 피해(무적 시간이 간격 역할)
  for (const q of s.epools) {
    if (q.tele > 0) { if ((q.tele -= dt) <= 0) s.ev.push({ type: "layOn", x: q.x, y: q.y, r: q.r }); continue; }
    q.life -= dt;
    if (s.splitT <= 0 && Math.hypot((p.x - q.x) / q.r, (p.y - q.y) / (q.r * 0.6)) < 1) hurtPlayer(s, 1);
  }
  if (s.epools.length) s.epools = s.epools.filter(q => q.tele > 0 || q.life > 0);
  s.en = s.en.filter(e => !e.dead);

  // 웨이브 단계: dur가 지나면 보스 등장(일반 스폰은 줄어듦)
  if (s.mode !== "play") return;                                    // 클리어·사망 직후엔 다음 보스를 부르지 않음
  s.stageT += dt;
  if (!s.boss && s.stageT >= STAGES[s.stage].dur) spawnBoss(s);
  // 스폰: 무리 구성 + 시간에 따라 빨라짐
  if (!s.boss && (s.spawnT -= dt) <= 0) {                          // 보스전엔 일반 스폰 없음(보스가 부르는 정예만)
    const STG = STAGES[s.stage];                                     // 단계별 스폰 배수(초반 단계는 느리고 적게)
    s.spawnT = Math.max(SPN.minEvery, SPN.every - s.t * SPN.ramp) * DIFFS[s.diff].spawn * (s.boss ? SPN.bossSpawnMul : 1) * (STG.spawnMul || 1);
    if (s.en.length < (SPN.cap + SPN.capPerMin * Math.floor(s.t / 60)) * (STG.capMul || 1)) {
      const c = ringPos(s), T = pickSpawn(s);
      if (T.pack) {                                                     // 무리: 플레이어를 향한 방향에 수직인 대열
        const n = T.pack[0] + Math.floor(rand(s) * (T.pack[1] - T.pack[0] + 1)), d = dist(c, p) || 1, ux = -(p.y - c.y) / d, uy = (p.x - c.x) / d, pack = s.nid;
        for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 9; spawnEnemy(s, T.kind, c.x + ux * o, c.y + uy * o); s.en[s.en.length - 1].pack = pack; }
      } else {
        const n = T.kind === "bug" && rand(s) < SPN.groupChance ? SPN.group[0] + Math.floor(rand(s) * (SPN.group[1] - SPN.group[0] + 1)) : 1;
        for (let i = 0; i < n; i++) spawnEnemy(s, T.kind, c.x + (rand(s) - 0.5) * 20, c.y + (rand(s) - 0.5) * 20);
      }
    }
  }
  if (!s.boss && (s.eliteT -= dt) <= 0) { s.eliteT = DIFFS[s.diff].elite; const c = ringPos(s); spawnEnemy(s, "beetle", c.x, c.y); s.ev.push({ type: "elite" }); }
  if (s.booms.length) { const B = s.booms.splice(0, 8); for (const b of B) { aoe(s, b.x, b.y, b.r || 16, b.dmg || 6, 0, 0, b.src || "burnboom"); if (!b.src) s.ev.push({ type: "boom", x: b.x, y: b.y, fire: true }); } s.booms.length = 0; }
  if (!s.offer && s.bossOffer) { s.bossOffer = false; s.offer = rollOffer(s, true); s.offer.boss = true; s.ev.push({ type: "offer", n: s.offer.length, boss: true }); }
  if (!s.offer && s.stones >= cardCost(s)) {      // 강화석이 모이면 카드 3장 제시(고를 때까지 다음 제시 없음)
    s.stones -= cardCost(s); s.picks++; s.offer = rollOffer(s); s.ev.push({ type: "offer", n: s.offer.length });
  }
}

// ---------- 판 안 카드: 강화석 → 3장 중 1장 (스킬 강화 · 패시브 · 웅덩이 색 · 시너지) ----------
export const cardCost = s => { const C = CARDS.cost; return s.picks < C.length ? C[s.picks] : C[C.length - 1] + 2 * (s.picks - C.length + 1); };
const cardN = (s, id) => s.cards[id] || 0;
function reqOk(s, R) {
  if (!R) return true;
  if (R.card && !cardN(s, R.card)) return false;
  if (R.skill && !has(s, R.skill)) return false;
  if (R.goos && ["red", "blue", "yellow", "need", "keep", "gulp"].reduce((a, k) => a + (cardN(s, k) ? 1 : 0), 0) < R.goos) return false;
  return true;
}
export function cardList(s) {                                        // 지금 뽑힐 수 있는 카드 + 가중치
  const RW = CARDS.rarity, out = [];
  for (const id of s.slots) if (id) {
    const K = SKILLS[id], l = s.lv[id];
    if (l < 4) out.push({ id: "up:" + id, kind: "skill", skill: id, rarity: CARDS.skillRarity[l], icon: K.icon, name: `${K.name} Lv${l + 1}`, desc: K.lv[l + 1], w: RW[CARDS.skillRarity[l]].w * 1.4 });
    else if (l === 4) for (const b in K.branch) out.push({ id: `br:${id}:${b}`, kind: "skill", skill: id, branch: b, rarity: "epic", icon: K.icon, name: `${K.name} 진화: ${K.branch[b].name}`, desc: K.branch[b].desc, w: RW.epic.w * 1.6 });
  }
  for (const C of CARDS.pool) {
    if (!s.feat.goo && (C.kind === "goo" || (C.req && (C.req.card || C.req.goos)))) continue;   // 웅덩이 색을 배우기 전엔 색 카드 없음
    if (cardN(s, C.id) >= C.max || !reqOk(s, C.req) || (C.need === "hurt" && s.p.hp >= s.p.max)) continue;
    let w = RW[C.rarity].w * (C.rarity !== "common" ? 1 + s.mods.luck : 1);   // 영구 강화: 행운
    if (C.kind === "syn" || (C.col && s.goo[C.col] > 0)) w *= CARDS.synergyMul;   // 시너지 · 지금 모으는 색
    out.push({ ...C, syn: C.kind === "syn", w });
  }
  return out;
}
// 카드 3장: 등급을 먼저 뽑고(CARDS.tier) 그 등급 카드 중 가중치로 고름. 그 등급이 비면 남은 등급끼리 다시 비율 맞춤.
// boss = 보스 처치 보상: 전설 1장 확정 + 나머지는 CARDS.tierBoss(전설 포함)
function rollOffer(s, boss = false) {
  const L = cardList(s).filter(c => boss || c.rarity !== "legend"), pick = [], T = boss ? CARDS.tierBoss : CARDS.tier;
  const take = c => { L.splice(L.indexOf(c), 1); pick.push(c); if (c.branch) for (let k = L.length - 1; k >= 0; k--) if (L[k].skill === c.skill && L[k].branch) L.splice(k, 1); };   // 분기 카드는 한 장만
  const fromTier = t => { const C = L.filter(c => c.rarity === t); let r = rand(s) * C.reduce((a, c) => a + c.w, 0); for (const c of C) if ((r -= c.w) < 0) return c; return C[C.length - 1]; };
  if (boss && L.some(c => c.rarity === "legend")) take(fromTier("legend"));
  if (!boss && s.picks === 1) { const c = L.find(c => c.kind === "skill"); if (c) take(c); }   // 첫 카드: 지금 기술 강화 1장 보장(바로 체감)
  while (pick.length < 3 && L.length) {
    const tiers = Object.keys(T).filter(t => L.some(c => c.rarity === t));
    if (!tiers.length) break;
    let r = rand(s) * tiers.reduce((a, t) => a + T[t], 0), t = tiers[tiers.length - 1];
    for (const k of tiers) if ((r -= T[k]) < 0) { t = k; break; }
    take(fromTier(t));
  }
  if (!pick.length) pick.push({ id: "tiny", kind: "passive", rarity: "common", icon: "icoAtk", name: "점액 덩어리", desc: "모든 피해 +4%", fx: { atk: 0.04 } });
  return pick;
}
export function pickCard(s, i) {
  const c = s.offer && s.offer[i]; if (!c) return false;
  s.offer = null; s.cards[c.id] = cardN(s, c.id) + 1;
  if (c.kind === "skill") { if (c.branch) s.branch[c.skill] = c.branch; s.lv[c.skill]++; s.ev.push({ type: "upgrade", id: c.skill, lv: s.lv[c.skill] }); }
  else for (const k in c.fx) {
    const v = c.fx[k], p = s.p;
    if (k === "maxHp") { p.max += v; p.hp = Math.min(p.max, p.hp + v); s.ev.push({ type: "maxHp" }); }
    else if (k === "heal") { p.hp = Math.min(p.max, p.hp + v); s.ev.push({ type: "heal", hp: p.hp }); }
    else if (k === "revive") s.revives = (s.revives || 0) + v;
    else if (k === "fillGoo") for (const c in s.goo) { s.goo[c] = GOO.max; s.ev.push({ type: "gooOn", col: c }); }
    else s.cm[k] += v;
  }
  s.ev.push({ type: "card", id: c.id, kind: c.kind, rarity: c.rarity });
  return true;
}

function spitLand(s, b) {                                          // 뱉은 적 착탄: 폭발 + 그 색 웅덩이를 남김(다시 흡수 가능)
  const SP = SKILLS.devour.base.spit;
  aoe(s, b.x, b.y, SP.boom, b.dmg * 0.5, 0, 0, "spit");
  s.splats.push({ x: b.x, y: b.y, kind: "bug", col: b.spit, t: s.t, seed: s.nid++ });
  s.ev.push({ type: "spitLand", x: b.x, y: b.y, col: b.spit });
}
function shotBoom(s, b) {
  aoe(s, b.x, b.y, b.boom.r, b.dmg * b.boom.mul, b.boom.slow, 0.5, "shot");
  s.ev.push({ type: "boom", x: b.x, y: b.y });
}


// ---------- 로비: 무한 확장 없는 작은 네모 숲. 이동 + 오브젝트 충돌 + 근처 오브젝트 감지 ----------
export const lobbyLayout = portrait => (portrait ? LOBBY.port : LOBBY);   // 세로 화면이면 좁고 긴 방
export const lobbyRoom = (portrait, hide = []) => { const B = lobbyLayout(portrait); return hide.length ? { ...B, base: B, objs: B.objs.filter(o => !hide.includes(o.id)) } : B; };   // 아직 안 열린 오브젝트는 숨김
export function createLobby(opt = {}) {
  const L = lobbyRoom(opt.portrait, opt.hide);
  return { lobby: L, mode: "lobby", t: 0, ev: [], eshots: [], epools: [], skin: opt.skin || "base", hat: opt.hat || null, flags: opt.flags || {}, near: null, splitT: 0, view: null,
    p: { x: L.spawn.x, y: L.spawn.y, vx: 0, vy: 0, fx: 0, fy: -1, dx: 0, dy: -1, hp: 1, max: 1, inv: 0, dashT: 0, flash: 0, size: 1, shieldT: 0, auraT: 0, satedT: 0 },
    en: [], shots: [], globs: [], bombs: [], pools: [], minis: [], drops: [], items: [], splats: [], king: null };
}
export function stepLobby(s, inp, dt) {
  const p = s.p, L = s.lobby; s.t += dt;
  const ml = Math.hypot(inp.mx, inp.my);
  if (ml > 0.15) { p.fx = inp.mx / ml; p.fy = inp.my / ml; }
  const k = Math.min(1, ml), tx = (ml ? inp.mx / ml : 0) * k * P.speed, ty = (ml ? inp.my / ml : 0) * k * P.speed;
  const a = tx || ty ? P.accel : P.decel, ex = tx - p.vx, ey = ty - p.vy, el = Math.hypot(ex, ey), m = a * dt;
  if (el <= m) { p.vx = tx; p.vy = ty; } else { p.vx += ex / el * m; p.vy += ey / el * m; }
  for (const ax of ["x", "y"]) {                                   // 축별 이동 + 오브젝트 상자 충돌
    const o = p[ax]; p[ax] += (ax === "x" ? p.vx : p.vy) * dt;
    for (const b of [...L.objs, ...(L.deco || [])]) {
      const [x0, y0, x1, y1] = b.box;
      if (p.x > b.x + x0 - 5 && p.x < b.x + x1 + 5 && p.y > b.y + y0 - 3 && p.y < b.y + y1 + 3) { p[ax] = o; if (ax === "x") p.vx = 0; else p.vy = 0; }
    }
  }
  p.x = Math.max(8, Math.min(L.w - 8, p.x)); p.y = Math.max(10, Math.min(L.h - 6, p.y));
  const n = L.objs.find(b => Math.hypot(p.x - b.x, p.y - (b.y + 6)) < b.reach);
  if ((n && n.id) !== s.near) { s.near = n ? n.id : null; s.ev.push({ type: "near", id: s.near }); }
}
