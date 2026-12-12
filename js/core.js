// 순수 게임 로직: DOM·렌더 의존 없음. 같은 seed + 같은 입력 → 같은 결과 (Unity C# 1:1 포팅 대상).
// 오픈월드(무한 맵) · 적 고정 HP · 스킬 슬롯 3칸(버튼 3개, 처음엔 돌진) · 강화석으로 강화 · 처치 자리에 적 색 웅덩이
import { CFG, ENEMIES, SKILLS, SKILL_COST, SLOT_N, DIFFS, LOBBY, GOO, JUICE } from "./data.js";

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
    en: [], shots: [], bombs: [], pools: [], minis: [], king: null, kingCd: 0, drops: [], items: [], gen: new Set(),
    splats: [], view: null, dashCh: 1, globs: [], splitT: 0, atkMul: 1, freeStones: !!opt.freeStones,
    stones: 0, slots: Array(SLOT_N).fill(null), slotOpen: 1, preset: opt.preset || ["dash", null, null], lv: {}, branch: {}, cd: {}, stacks: 0, acidAcc: 0,
    spawnT: 1.5, eliteT: SPN.eliteEvery, spawnR: opt.spawnR || SPN.r, ev: [],
    diff: DIFFS[opt.diff] ? opt.diff : "normal", combo: 0, comboT: 0, comboMark: 0, recent: [], skin: opt.skin || "base",
    stats: { kills: 0, eats: 0, hurt: 0, stones: 0, maxChain: 0, absorbed: 0 },
    goo: { red: 0, blue: 0, yellow: 0 }, belly: [],                       // 웅덩이 색 게이지 · 삼킨 적(뱉기용 색 목록)
  };
  for (const k in SKILLS) { s.lv[k] = 0; s.cd[k] = 0.6; }
  s.slots[0] = s.preset[0] || "dash";                                     // 첫 공격 기술 = 돌진
  const D = DIFFS[s.diff]; s.p.max = s.p.hp = P.hp + D.hearts; s.eliteT = D.elite;                    // 지난 판 프리셋 이어쓰기(열린 칸만)
  s.ev.length = 0;
  return s;
}

// ---------- 스킬 관리 (UI 팝업에서 호출) ----------
export const has = (s, id) => s.slots.includes(id);
export function equip(s, slot, id) {
  if (slot >= s.slotOpen) return false;                  // 잠긴 칸
  const at = s.slots.indexOf(id);
  if (at >= 0) s.slots[at] = s.slots[slot];          // 이미 다른 칸에 있으면 자리 교환
  s.slots[slot] = id; s.cd[id] = Math.max(s.cd[id], 0.4);
  s.preset = [...s.slots];
  s.ev.push({ type: "equip", id, slot });
  return true;
}
export const unequip = (s, slot) => { s.slots[slot] = null; s.preset = [...s.slots]; };
// 슬롯 단계 개방: 처치 수 기준(초반 1칸 → 초중반 2칸 → 중반 3칸). 열리면 프리셋 자동 장착
function checkSlots(s) {
  while (s.slotOpen < SLOT_N && s.stats.kills >= CFG.slotUnlock[s.slotOpen]) {
    const i = s.slotOpen++, id = s.preset[i];
    if (id && !s.slots.includes(id)) s.slots[i] = id;
    s.ev.push({ type: "slotOpen", slot: i });
    say(s, s.p.x, s.p.y - 20, `스킬 칸 ${i + 1} 열림!`, "#ffd97a");
  }
}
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
  if (l >= 1) o.range = 22;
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
  const o = { ...b, trail: { r: b.trail.r * k, life: b.trail.life * kl }, pool: { r: b.pool.r * k, life: b.pool.life * kl }, bomb: { ...b.bomb } };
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
  p.hp -= n; p.inv = P.iframes; s.stats.hurt++;
  s.ev.push({ type: "hurt", x: p.x, y: p.y, hp: p.hp });
  if (p.hp <= 0) { s.mode = "dead"; s.ev.push({ type: "dead" }); }
}

function dmgEnemy(s, e, n, kx = 0, ky = 0, src = "") {
  if (e.dead) return;
  if (e.acidT > 0 && has(s, "acid") && s.lv.acid >= 2) n *= SKILLS.acid.base.vuln;
  n *= s.atkMul;                                                    // 포식으로 쌓인 영구 공격력
  n = Math.round(n * 10) / 10;
  e.hp -= n; e.hurtT = 2.5;
  if (kx || ky) knock(e, kx, ky, src);
  if (src in COLOR_SRC) gooHit(s, e);                              // 흡수한 색 효과(화상·둔화)를 스킬 피해에 얹음
  if (src === "dash" || src === "glob" || src === "crit" || src === "chain" || src === "devour" || src === "king")
    e.atkCd = Math.max(e.atkCd, FE.stagger);                       // 큰 타격만 경직(지속 피해·약한 탄은 제외)
  s.ev.push({ type: "dmg", id: e.id, x: e.x, y: e.y, n, src, col: e.col, elite: ENEMIES[e.kind].tier === "elite" });
  if (e.hp <= 0) kill(s, e, false);
}

// 넉백: 거리(px)·시간 고정 ease-out. 세기 = (kx,ky) 길이(1 = 기본). 넉백 중엔 적 AI 이동 정지. Unity: 코루틴/트윈
const blocked = (s, x, y) => false;                                 // 오픈월드엔 벽 없음 → 벽이 생기면 여기서 충돌 판정
function knock(e, kx, ky, src) {
  const K = JUICE.knockback; if (!K.on) return;
  const m = Math.hypot(kx, ky), d = (K.px[src] ?? K.px.default) * m; if (d <= 0) return;
  const left = e.kb ? e.kb.dist * (1 - ease(e.kb.t / e.kb.dur)) : 0;
  if (d < left) return;                                             // 더 센 넉백 진행 중이면 유지
  e.kb = { dx: kx / m, dy: ky / m, dist: d, t: 0, dur: K.dur };
}
const ease = u => 1 - (1 - u) * (1 - u);                            // ease-out 감속 곡선
// 웅덩이 색 효과
const COLOR_SRC = { shot: 1, dash: 1, glob: 1, crit: 1, chain: 1, devour: 1, split: 1, king: 1, aura: 1, acid: 1, pool: 1, spit: 1 };
const gooOn = (s, c) => s.goo && s.goo[c] >= GOO.need;
function gooHit(s, e) {
  if (gooOn(s, "red")) { const B = GOO.colors.red.burn; e.burnT = B.t; }
  if (gooOn(s, "blue")) { const S = GOO.colors.blue.slow; e.slowT = Math.max(e.slowT, S.t); e.slowK = Math.min(e.slowT > 0 ? e.slowK : 1, S.k); }
}
function gooAdd(s, col, n, x, y) {
  const cols = col === "wild" ? Object.keys(s.goo) : [col];
  for (const c of cols) {
    const was = gooOn(s, c); s.goo[c] = Math.min(GOO.max, s.goo[c] + n);
    if (!was && gooOn(s, c)) { s.ev.push({ type: "gooOn", col: c }); say(s, s.p.x, s.p.y - 18, `${GOO.colors[c].name}: ${GOO.colors[c].fx}!`, "#fff7ec"); }
  }
  s.stats.absorbed++; s.ev.push({ type: "absorb", col, x, y });
}
function pickColor(s) {
  const W = GOO.spawn, tot = Object.values(W).reduce((a, b) => a + b, 0); let r = rand(s) * tot;
  for (const k in W) if ((r -= W[k]) < 0) return k;
  return "red";
}

function kill(s, e, eaten) {
  if (e.dead) return;
  const K = ENEMIES[e.kind];
  e.dead = true; s.stats.kills++; checkSlots(s);
  // 콤보·멀티킬: 별것 아닌 플레이도 화려하게
  s.combo++; s.comboT = FE.comboWindow; s.stats.maxCombo = Math.max(s.stats.maxCombo || 0, s.combo);
  const mk = FE.comboMarks.find(m => m > s.comboMark && s.combo >= m);
  if (mk) { s.comboMark = mk; s.ev.push({ type: "comboMark", n: mk }); }
  s.recent = s.recent.filter(t => s.t - t < FE.multiWindow); s.recent.push(s.t);
  if (s.recent.length >= FE.multiMin && !s.multiShown) { s.multiShown = true; s.ev.push({ type: "multi", n: s.recent.length, x: e.x, y: e.y }); }
  if (s.recent.length === 1) s.multiShown = false;
  s.ev.push({ type: "combo", n: s.combo });
  if (eaten) s.stats.eats++;
  if (eaten) { const SP = SKILLS.devour.base.spit; s.belly.push(e.col); if (s.belly.length > SP.max) s.belly.shift(); }   // 삼킨 적 = 뱉기 탄
  else s.splats.push({ x: e.x, y: e.y, kind: e.kind, col: e.col, t: s.t, seed: e.id });   // 쓰러진 자리: 적 색 웅덩이(흡수 대상)
  if (s.splats.length > 160) s.splats.shift();
  if (rand(s) < K.stone) for (let i = 0, n = K.stoneN || 1; i < n; i++) {
    const a = rand(s) * Math.PI * 2;
    s.drops.push({ x: e.x, y: e.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, v: 1 });
  }
  if (e.acidT > 0 && has(s, "acid") && s.lv.acid >= 4) { const A = acidP(s); addPool(s, e.x, e.y, A.pool.r, A.pool.life); }
  if (rand(s) < CFG.items.heartDrop) s.items.push({ x: e.x, y: e.y, kind: "heart", pop: 0.3 });
  s.ev.push({ type: "kill", id: e.id, x: e.x, y: e.y, kind: e.kind, col: e.col, eaten, elite: K.tier === "elite" });
}

function aoe(s, x, y, r, dmg, slow = 0, slowK = 0.5, src = "") {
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

function spawnEnemy(s, kind, x, y) {
  const K = ENEMIES[kind];
  const hp = Math.round(K.hp * DIFFS[s.diff].hp * (1 + (s.t / SPN.hpRamp) ** 2));   // 시간이 갈수록 단단해짐(초반은 완만)
  s.en.push({ id: s.nid++, kind, x, y, hp, max: hp, st: "walk", tm: 0, cd: rand(s), dx: 0, dy: 0, kb: null, burnT: 0, burnAcc: 0,
              col: K.tier === "elite" ? "wild" : pickColor(s), slowT: 0, slowK: 1, acidT: 0, atkCd: 0, tcd: 0, chain: 0, hurtT: 0, anim: rand(s) * 10,
              lunge: s.t > SPN.lungeAfter || kind !== "bug", dead: false });
}
function ringPos(s) {
  const a = rand(s) * Math.PI * 2;
  return { x: s.p.x + Math.cos(a) * s.spawnR, y: s.p.y + Math.sin(a) * s.spawnR };
}

// ---------- 메인 틱 ----------
export function step(s, inp, dt) {
  if (s.mode !== "play") return;
  // 히트 스톱·슬로모션은 연출(JuiceManager)이 timeScale로 처리 → 로직은 받은 dt만 사용(봇·Unity 동일)
  if ((s.comboT -= dt) <= 0 && s.combo) { s.combo = 0; s.comboMark = 0; s.ev.push({ type: "comboEnd" }); }
  s.t += dt;
  const p = s.p, sated = p.satedT > 0;

  // 분열 페널티(크기·속도), 포만감 버프
  const SPL = has(s, "split") ? splitP(s) : null;
  p.size = 1;
  const spdMul = sated ? 1.3 : 1, rate = (sated ? 1.5 : 1) * (gooOn(s, "yellow") ? GOO.colors.yellow.cdRate : 1);   // 노랑 = 공격 속도

  // 입력 → 이동
  const ml = Math.hypot(inp.mx, inp.my);
  if (ml > 0.15) { p.fx = inp.mx / ml; p.fy = inp.my / ml; }
  for (const id of s.slots) if (id) s.cd[id] -= dt * rate;   // 스킬마다 독립 쿨타임(서로 막지 않음)
  const pressed = id => { const i = s.slots.indexOf(id); return i >= 0 && !!(inp.skill && inp.skill[i]); };
  const want = id => pressed(id) && s.cd[id] <= 0;

  // ── 돌진(스킬): 버퍼 + 조준(마우스) ──
  const DP = has(s, "dash") ? dashP(s) : null;
  if (DP && pressed("dash")) { const al = Math.hypot(inp.ax || 0, inp.ay || 0); p.buf = P.buffer; p.bax = al ? inp.ax / al : 0; p.bay = al ? inp.ay / al : 0; }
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
  const moved = Math.hypot(p.x - ox, p.y - oy);



  // ── 점액탄 ──
  if (want("shot")) {
    const o = shotP(s), t = viewTarget(s, p.x, p.y);
    {                                                                  // 적이 없으면 바라보는 방향으로 발사
      s.cd.shot = o.cd;
      const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.fy, p.fx);
      for (let i = 0; i < o.n; i++) {
        const a = base + (i - (o.n - 1) / 2) * o.spread;
        s.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * o.speed, vy: Math.sin(a) * o.speed, life: o.life, r: o.r, dmg: o.dmg,
                       pierce: o.pierce, pierceMul: o.pierceMul, hits: 0, hitIds: [], boom: o.boom, push: o.push });
      }
      s.ev.push({ type: "shoot", dx: Math.cos(base), dy: Math.sin(base), big: !!o.push });
    }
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
    if (b.life <= 0 && b.hits <= b.pierce && b.boom) shotBoom(s, b);
    if (b.life <= 0 && b.hits <= b.pierce && b.spit) spitLand(s, b);
  }
  s.shots = s.shots.filter(b => b.life > 0);

  // ── 포식 ──
  if (want("devour")) {
    const o = devP(s), l = s.lv.devour;
    const e = nearest(s, p.x, p.y, o.range + 8, e => Math.hypot(e.x - p.x, e.y - p.y) < o.range * p.size + ENEMIES[e.kind].r);
    if (!e && s.belly.length) {                                          // 뱉기: 삼킨 적을 화면 안 가장 가까운 적(없으면 바라보는 방향)으로
      const SP = o.spit, col = s.belly.shift(), t = viewTarget(s, p.x, p.y), a = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.fy, p.fx);
      s.cd.devour = SP.cd;
      s.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * SP.speed, vy: Math.sin(a) * SP.speed, life: SP.life, r: SP.r, dmg: SP.dmg, pierce: 0, pierceMul: 1, hits: 0, hitIds: [], spit: col });
      s.ev.push({ type: "spit", col, dx: Math.cos(a), dy: Math.sin(a), left: s.belly.length });
    }
    else if (!e) { s.cd.devour = 0.5; p.castT = o.cast * 0.5; s.ev.push({ type: "devour", x: p.x + p.fx * 10, y: p.y + p.fy * 10, empty: true }); }   // 헛입질(연출만)
    else {
      s.cd.devour = o.cd; p.castT = o.cast;
      const K = ENEMIES[e.kind];
      s.ev.push({ type: "devour", x: e.x, y: e.y });
      let gain = 0;
      if (K.tier === "normal") { kill(s, e, true); gain = 1; }
      else if (l >= 3 && e.hp <= e.max * 0.2) { kill(s, e, true); gain = 2; }
      if (gain) {                                                       // 포식 = 영구 공격력 소폭 증가
        const add = gain > 1 ? CFG.devourAtk.elite : CFG.devourAtk.normal;
        s.atkMul = Math.round((s.atkMul + add) * 1000) / 1000; s.ev.push({ type: "atkUp", mul: s.atkMul });
      }
      else dmgEnemy(s, e, o.eliteDmg, 0, 0, "devour");
      if (l >= 2) aoe(s, e.x, e.y, o.spray.r, o.spray.dmg, o.spray.slow, 0.5, "devour");
      if (gain) {
        s.stacks += gain; say(s, p.x, p.y - 14, `포식 ${Math.min(s.stacks, o.need)}/${o.need}`, "#55d27a");
        if (s.stacks >= o.need) {
          s.stacks = 0; p.hp = Math.min(p.max, p.hp + 1); s.ev.push({ type: "heal", hp: p.hp });
          if (l >= 4) p.satedT = o.sated;
          if (s.branch.devour === "B") { p.shieldT = o.shield; p.auraT = o.shield; }
        }
      }
    }
  }
  if (p.auraT > 0 && (p.auraAcc += dt) >= 0.25) {
    p.auraAcc = 0; const A = SKILLS.devour.base.aura;
    for (const e of s.en) if (!e.dead && dist(e, p) < A.r) dmgEnemy(s, e, A.dps * 0.25, 0, 0, "aura");
  }

  // ── 분열: 본체가 사라지고 미니 n마리(2~10)로. 고기방패 + 약한 점액탄(미약한 둔화) ──
  if (SPL && !SPL.kingMode) {
    if (s.splitT <= 0 && want("split")) {
      s.splitT = SPL.dur; s.cd.split = SPL.cd + SPL.dur; s.minis = [];
      for (let i = 0; i < SPL.count; i++) s.minis.push({ id: s.nid++, x: p.x, y: p.y, i, fire: 0.2 + i * 0.07, hop: rand(s) * 6 });
      s.ev.push({ type: "split", x: p.x, y: p.y, n: SPL.count });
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
        s.splitT = 0; s.ev.push({ type: "reform", x: p.x, y: p.y, n: s.minis.length }); s.minis = [];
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
    const G = globP(s), t = viewTarget(s, p.x, p.y);
    const tx = t && dist(t, p) < G.range ? t.x : p.x + p.fx * G.fwd, ty = t && dist(t, p) < G.range ? t.y : p.y + p.fy * G.fwd;
    const base = Math.atan2(ty - p.y, tx - p.x), dd = Math.hypot(tx - p.x, ty - p.y);
    for (let i = 0; i < G.n; i++) {
      const a = base + (i - (G.n - 1) / 2) * G.fan;
      s.globs.push({ sx: p.x, sy: p.y, tx: p.x + Math.cos(a) * dd, ty: p.y + Math.sin(a) * dd, t: 0, dur: G.flight * (G.mega ? 1.2 : 1), mega: !!G.mega });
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
        if (G.mega && d > 2) knock(e, (g.tx - e.x) / d * Math.min(1.5, d / 6), (g.ty - e.y) / d * Math.min(1.5, d / 6), "glob");   // 2분기: 끌어당김   // 2분기: 끌어당김
        if (G.slowOn) { e.slowT = Math.max(e.slowT, G.slow.t); e.slowK = Math.min(e.slowK < 1 && e.slowT > 0 ? e.slowK : 1, G.slow.k); }
        if (G.rootOn && d < G.r * G.core) e.rootT = G.root;                  // 3단계: 중심부 속박
        dmgEnemy(s, e, G.dmg * (crit ? G.crit : 1), 0, 0, crit ? "crit" : "glob");
      }
      if (G.dropsOn) for (let i = 0; i < G.drops.n; i++) {
        const a = i / G.drops.n * Math.PI * 2 + Math.PI / 4, x = g.tx + Math.cos(a) * G.drops.d, y = g.ty + Math.sin(a) * G.drops.d * 0.75;
        aoe(s, x, y, G.drops.r, G.drops.dmg, 0, 0, "glob"); s.ev.push({ type: "globDrop", x, y, sx: g.tx, sy: g.ty });
      }
      s.ev.push({ type: "globLand", x: g.tx, y: g.ty, r: G.r, mega: g.mega });
    }
    s.globs = s.globs.filter(g => !g.done);
  }

  // ── 산성액 ──
  if (has(s, "acid")) {
    const A = acidP(s);
    if ((s.acidAcc += moved) >= A.every) { s.acidAcc = 0; addPool(s, p.x, p.y + 2, A.trail.r, A.trail.life); }
    if (want("acid")) {
      const t = viewTarget(s, p.x, p.y) || { x: p.x + p.fx * 48, y: p.y + p.fy * 48, id: 0 };   // 적이 없으면 전방 48도트에 투척
      {
        s.cd.acid = A.cd;
        for (let i = 0; i < A.n; i++) {
          const tg = i === 0 ? t : (viewTarget(s, t.x, t.y, t) || t);
          s.bombs.push({ sx: p.x, sy: p.y, tx: tg.x + (i ? (rand(s) - 0.5) * 10 : 0), ty: tg.y, t: -i * 0.15, dur: A.bomb.flight, target: tg.id });
        }
        s.ev.push({ type: "bomb" });
      }
    }
    for (const b of s.bombs) {
      b.t += dt; if (b.t < b.dur) continue;
      b.done = true;
      aoe(s, b.tx, b.ty, A.bomb.r, A.bomb.dmg, 0, 0, "acid");
      if (A.direct) { const e = s.en.find(q => q.id === b.target && !q.dead); if (e && Math.hypot(e.x - b.tx, e.y - b.ty) < 10) aoe(s, b.tx, b.ty, A.bomb.r * 1.3, A.direct, 0, 0, "acid"); }
      addPool(s, b.tx, b.ty, A.pool.r, A.pool.life);
      if (s.lv.acid >= 3) for (let i = 0; i < A.drops.n; i++) {
        const a = i / A.drops.n * 6.283 + rand(s), r = A.drops.r * (0.5 + rand(s) * 0.5);
        aoe(s, b.tx + Math.cos(a) * r, b.ty + Math.sin(a) * r, 5, A.drops.dmg, 0, 0, "acid");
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
  for (const e of s.en) {
    if (e.dead) continue;
    const K = ENEMIES[e.kind], L = K.lunge;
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
      if (o.chain >= 1) say(s, o.x, o.y - 10, `연쇄 ×${o.chain + 1}`, "#ffd97a");
      e.kb.dist *= 0.5;
    } else if (!e.kb) e.chain = 0;
    if (e.burnT > 0) { e.burnT -= dt; if ((e.burnAcc += dt) >= 0.5) { e.burnAcc = 0; dmgEnemy(s, e, GOO.colors.red.burn.dps * 0.5, 0, 0, "burn"); if (e.dead) continue; } }
    // 목표: 킹 슬라임이 가까우면 어그로
    const tgt = s.king && dist(e, s.king) < dist(e, p) + 30 ? s.king : p, d = dist(e, tgt) || 1;
    const sp = K.speed * (e.slowT > 0 ? e.slowK : 1), rooted = e.rootT > 0 || !!e.kb;   // 넉백 중엔 AI 이동 정지
    if (e.rootT > 0) { e.tm += dt; e.cd += dt; }                         // 속박: 이동·공격 정지(상태 타이머도 멈춤)
    if (rooted) { /* 제자리 */ }
    else if (e.st === "walk") {
      e.x += (tgt.x - e.x) / d * sp * dt; e.y += (tgt.y - e.y) / d * sp * dt;
      if (e.lunge && d < L.range && e.cd <= 0) { e.st = "tele"; e.tm = L.tele; e.dx = (tgt.x - e.x) / d; e.dy = (tgt.y - e.y) / d; }
    } else if (e.st === "tele") { if (e.tm <= 0) { e.st = "lunge"; e.tm = L.time; } }
    else if (e.st === "lunge") { e.x += e.dx * L.speed * dt; e.y += e.dy * L.speed * dt; if (e.tm <= 0) { e.st = "rest"; e.tm = L.rest; } }
    else if (e.st === "rest" && e.tm <= 0) { e.st = "walk"; e.cd = 0.8; }
    for (const o of s.en) if (o !== e && !o.dead) {
      const q = dist(e, o), m = (K.r + ENEMIES[o.kind].r) * 0.9;
      if (q > 0 && q < m) { e.x += (e.x - o.x) / q * (m - q) * 0.5; e.y += (e.y - o.y) / q * (m - q) * 0.5; }
    }
    if (!rooted && e.atkCd <= 0) for (const m of s.minis) if (!m.dead && dist(e, m) < K.r + 4) {   // 미니 = 고기방패: 1대 맞으면 소멸
      m.dead = true; e.atkCd = K.atkCd; killMini(s, m); break;
    }
    s.minis = s.minis.filter(m => !m.dead);
    if (s.king && dist(e, s.king) < K.r + 10 && e.atkCd <= 0) { e.atkCd = K.atkCd; s.king.hp--; s.ev.push({ type: "kingHit", x: s.king.x, y: s.king.y }); }
    if (dist(e, p) > SPN.despawn) Object.assign(e, ringPos(s), { kb: null });   // 멀어진 적은 주변으로 재배치
  }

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
    if (d >= pr + K.r) continue;
    const nx = (e.x - p.x) / (d || 1), ny = (e.y - p.y) / (d || 1);
    if (p.dashT > 0) {
      if (p.hitIds.includes(e.id)) continue;
      p.hitIds.push(e.id);
      const ctr = e.st === "tele" || e.st === "lunge" && (p.armor || e.tm > ENEMIES[e.kind].lunge.time - 0.12);   // 예고 + 돌진 막 시작한 적도 카운터(관대)
      if (ctr) say(s, e.x, e.y - 12, "카운터!", "#7fe7f2");
      s.ev.push({ type: "hit", id: e.id, x: e.x, y: e.y, nx, ny, counter: ctr });
      const D = DP || SKILLS.dash.base;
      const kx = nx * 0.5 + p.dx, ky = ny * 0.5 + p.dy, kl = Math.hypot(kx, ky) || 1, km = D.knock / SKILLS.dash.base.knock;
      dmgEnemy(s, e, D.dmg * (ctr ? P.counterMul : 1), kx / kl * km, ky / kl * km, "dash");
      if (ctr && !e.dead) { e.st = "rest"; e.tm = 1.2; }
    } else if (e.st !== "rest" && !(e.rootT > 0) && e.atkCd <= 0) { hurtPlayer(s, K.contact); e.atkCd = K.atkCd; }
  }

  // 웅덩이 색 흡수: 밟으면 게이지 충전(웅덩이 소멸) · 게이지는 서서히 감소
  for (const c in s.goo) if (s.goo[c] > 0) { const was = gooOn(s, c); s.goo[c] = Math.max(0, s.goo[c] - GOO.decay * dt); if (was && !gooOn(s, c)) s.ev.push({ type: "gooOff", col: c }); }
  if (s.splitT <= 0) for (const q of s.splats) if (!q.got && q.col && s.t - q.t < 40 && Math.hypot(q.x - p.x, q.y + 2 - p.y) < GOO.r) {
    q.got = true; gooAdd(s, q.col, GOO.splatGain[q.kind] || 1, q.x, q.y);
  }
  if (s.splats.some(q => q.got)) s.splats = s.splats.filter(q => !q.got);

  // 강화석
  for (const g of s.drops) {
    const d = dist(g, p);
    if (d < CFG.stoneMagnet) { g.vx += (p.x - g.x) / (d || 1) * 600 * dt; g.vy += (p.y - g.y) / (d || 1) * 600 * dt; }
    g.vx *= 1 - 4 * dt; g.vy *= 1 - 4 * dt; g.x += g.vx * dt; g.y += g.vy * dt;
    if (d < 7) { g.got = true; s.stones += g.v; s.stats.stones += g.v; s.ev.push({ type: "stone", n: s.stones }); }
  }
  s.drops = s.drops.filter(g => !g.got);
  // 회복 하트: 맵 구역마다 배치(처음 가까워질 때 생성) + 적 드랍. 체력이 가득이면 그대로 남음
  const IC = CFG.items.cell * T, gx = Math.floor(p.x / IC), gy = Math.floor(p.y / IC), gr = Math.ceil(s.spawnR / IC);
  for (let y = gy - gr; y <= gy + gr; y++) for (let x = gx - gr; x <= gx + gr; x++) {
    const k = tileKey(x, y); if (s.gen.has(k)) continue; s.gen.add(k);
    if ((x || y) && rand(s) < CFG.items.cellChance) s.items.push({ x: (x + 0.15 + rand(s) * 0.7) * IC, y: (y + 0.15 + rand(s) * 0.7) * IC, kind: "heart", pop: 0 });
  }
  for (const it of s.items) {
    it.pop -= dt;
    if (it.pop <= 0 && p.hp < p.max && dist(it, p) < 9) { it.got = true; p.hp++; s.ev.push({ type: "heal", hp: p.hp, x: it.x, y: it.y, item: true }); }
  }
  s.items = s.items.filter(it => !it.got && Math.abs(it.x - p.x) + Math.abs(it.y - p.y) < 1400);
  s.en = s.en.filter(e => !e.dead);

  // 스폰: 무리 구성 + 시간에 따라 빨라짐
  if ((s.spawnT -= dt) <= 0) {
    s.spawnT = Math.max(SPN.minEvery, SPN.every - s.t * SPN.ramp) * DIFFS[s.diff].spawn;
    if (s.en.length < SPN.cap + SPN.capPerMin * Math.floor(s.t / 60)) {
      const c = ringPos(s), n = rand(s) < SPN.groupChance ? SPN.group[0] + Math.floor(rand(s) * (SPN.group[1] - SPN.group[0] + 1)) : 1;
      for (let i = 0; i < n; i++) spawnEnemy(s, "bug", c.x + (rand(s) - 0.5) * 20, c.y + (rand(s) - 0.5) * 20);
    }
  }
  if ((s.eliteT -= dt) <= 0) { s.eliteT = DIFFS[s.diff].elite; const c = ringPos(s); spawnEnemy(s, "beetle", c.x, c.y); s.ev.push({ type: "elite" }); }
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
export function createLobby(opt = {}) {
  return { lobby: LOBBY, mode: "lobby", t: 0, ev: [], skin: opt.skin || "base", near: null, splitT: 0, view: null,
    p: { x: LOBBY.spawn.x, y: LOBBY.spawn.y, vx: 0, vy: 0, fx: 0, fy: -1, dx: 0, dy: -1, hp: 1, max: 1, inv: 0, dashT: 0, flash: 0, size: 1, shieldT: 0, auraT: 0, satedT: 0 },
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
    for (const b of L.objs) {
      const [x0, y0, x1, y1] = b.box;
      if (p.x > b.x + x0 - 5 && p.x < b.x + x1 + 5 && p.y > b.y + y0 - 3 && p.y < b.y + y1 + 3) { p[ax] = o; if (ax === "x") p.vx = 0; else p.vy = 0; }
    }
  }
  p.x = Math.max(8, Math.min(L.w - 8, p.x)); p.y = Math.max(10, Math.min(L.h - 6, p.y));
  const n = L.objs.find(b => Math.hypot(p.x - b.x, p.y - (b.y + 6)) < b.reach);
  if ((n && n.id) !== s.near) { s.near = n ? n.id : null; s.ev.push({ type: "near", id: s.near }); }
}
