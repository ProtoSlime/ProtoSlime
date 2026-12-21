// 필드 파밍(독립 시스템): 고대 유물 상자 · 점액 식물
// 전투·드롭·카드 로직과 분리. core.step에서 forageStep 한 번만 부름. 수치는 data.js FORAGE.
// 보상은 기존 자원으로만 지급: 젤리(판 끝 정산) · 강화석 · 하트 · 임시 버프/유물(s.boon으로 합산 → core가 곱함)
// Unity: ForageSystem(MonoBehaviour) + ScriptableObject(FORAGE) 로 옮기기 쉬운 구조
import {grantStones,separatePlant} from "./resources.js";
import { FORAGE, CFG } from "./data.js";

const T = () => CFG.tile;
// 전용 난수(전투 난수 s.rs와 분리 → 기존 판 흐름·봇 결과를 흔들지 않음)
const rnd = f => { let t = (f.rs = (f.rs + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pickW = (f, W) => { let tot = 0; for (const k in W) tot += W[k]; let r = rnd(f) * tot; for (const k in W) if ((r -= W[k]) < 0) return k; return Object.keys(W)[0]; };
const rint = (f, [a, b]) => a + Math.floor(rnd(f) * (b - a + 1));

export function forageInit(s, seed) {
  s.forage = { rs: (seed * 2654435761) | 0, chests: [], plants: [], gen: new Set(), plantT: 3, nid: 1, jelly: 0, relics: [], buffs: [], open: null, opened: 0, picked: 0 };
  s.boon = { atk: 0, spd: 0, haste: 0 };
  s.chestNear = null;
}

// 버프·유물 합산 → s.boon (core가 공격력·이동·쿨타임·자석에 곱함)
function sumBoon(s) {
  const F = s.forage, b = s.boon; b.atk = b.spd = b.haste = 0;
  for (const x of F.buffs) b[x.k] += x.v;
  for (const id of F.relics) { const R = FORAGE.relics.find(r => r.id === id); if (R) for (const k in R.fx) if (k in b) b[k] += R.fx[k]; }
}

export function give(s, kind, amt, x, y, src) {                 // 보상 지급(기존 자원) + 화면 표시 이벤트
  const F = s.forage, p = s.p;
  if (kind === "jelly") { F.jelly += amt; s.ev.push({ type: "forageGet", res: "jelly", n: amt, x, y, src }); }
  else if (kind === "stones") { grantStones(s,amt); s.ev.push({ type: "forageGet", res: "stones", n: amt, x, y, src }); }
  else if (kind === "heal") {
    const before = p.hp; p.hp = Math.min(p.max, p.hp + amt); const got = p.hp - before;
    if (got > 0) s.ev.push({ type: "heal", hp: p.hp, x, y, item: false });
    const left = amt - got, tm = Math.min(left, CFG.items.tmpMax - (p.tmp | 0));   // 체력이 가득하면 남은 만큼 임시 하트(기존 규칙: 최대 3칸·10초)
    if (tm > 0) { p.tmp = (p.tmp | 0) + tm; p.tmpT = CFG.items.tmpHeart; s.ev.push({ type: "tmpHeart", x, y, quiet: true }); }
    s.ev.push({ type: "forageGet", res: "heal", n: got, tmp: Math.max(0, tm), x, y, src, full: got + Math.max(0, tm) === 0 });
  } else if (kind === "buff") {                         // amt = 지속(초) · 종류는 무작위 · 같은 종류면 시간 갱신
    const k = Object.keys(FORAGE.buffs)[Math.floor(rnd(F) * Object.keys(FORAGE.buffs).length)], mul = src && src.mul || 1;
    const v = FORAGE.buffs[k].v * mul, old = F.buffs.find(b => b.k === k);
    if (old) { old.t = Math.max(old.t, amt); old.v = Math.max(old.v, v); old.max = Math.max(old.max, amt); } else F.buffs.push({ k, v, t: amt, max: amt });
    sumBoon(s); s.ev.push({ type: "forageGet", res: "buff", buff: k, n: Math.round(v * 100), t: amt, x, y, src });
  } else if (kind === "relic") {
    const left = FORAGE.relics.filter(r => !F.relics.includes(r.id));
    if (!left.length) return give(s, "jelly", 15, x, y, src);   // 유물을 다 모았으면 젤리로
    const R = left[Math.floor(rnd(F) * left.length)]; F.relics.push(R.id);
    if (R.fx.magnet) s.cm.magnet += R.fx.magnet;                    // 끌어오는 범위(카드와 같은 값에 더함)
    if (R.fx.maxHp) { p.max = Math.min(CFG.items.maxHearts, p.max + R.fx.maxHp); p.hp = Math.min(p.max, p.hp + R.fx.maxHp); s.ev.push({ type: "heal", hp: p.hp, x, y }); }
    sumBoon(s); s.ev.push({ type: "forageGet", res: "relic", id: R.id, x, y, src });
  }
}

function openChest(s, c) {
  const C = FORAGE.chest, F = s.forage, r = c.rar, k = pickW(F, C.rewards[r]);
  const amt = k === "jelly" ? rint(F, C.jelly[r]) : k === "stones" ? rint(F, C.stones[r]) : k === "heal" ? C.heal[r] : k === "buff" ? C.buffTime[r] : 1;
  c.state = "open"; c.t = 0; F.opened = (F.opened || 0) + 1;
  s.ev.push({ type: "chestOpen", x: c.x, y: c.y, rar: r });
  give(s, k, amt, c.x, c.y - 14, { kind: "chest", rar: r, mul: C.buffMul[r] });
}

export function forageStep(s, inp, dt) {
  if (!s.forage || s.lobby) return;
  const F = s.forage, p = s.p, C = FORAGE.chest, PL = FORAGE.plants, t = T();
  // 버프 시간
  if (F.buffs.length) { for (const b of F.buffs) b.t -= dt; const n = F.buffs.length; F.buffs = F.buffs.filter(b => b.t > 0); if (F.buffs.length !== n) sumBoon(s); }

  // ── 상자: 구역마다 확률로 생성(처음 가까워질 때) ──
  const CC = C.cell * t, cx0 = Math.floor(p.x / CC), cy0 = Math.floor(p.y / CC), cr = Math.ceil((s.spawnR || 230) / CC);
  for (let y = cy0 - cr; y <= cy0 + cr; y++) for (let x = cx0 - cr; x <= cx0 + cr; x++) {
    const key = "c" + x + "," + y; if (F.gen.has(key)) continue; F.gen.add(key);
    if (rnd(F) >= C.chance) continue;
    const px = (x + 0.25 + rnd(F) * 0.5) * CC, py = (y + 0.25 + rnd(F) * 0.5) * CC;
    if (Math.hypot(px, py) < C.minDist || (s.ores || []).some(o => Math.hypot(o.x - px, o.y - py) < 30)) continue;   // 시작점·돌더미와 겹치지 않게
    F.chests.push({ id: F.nid++, x: px, y: py, rar: pickW(F, C.rarity), state: "spawn", t: 0, prog: 0 });
  }
  // 개봉: 가까이서 상호작용(F / 열기 버튼) 한 번 누르면 개봉 시작 → 가만히 있으면 진행도가 차서 열림
  // 이동(조이스틱을 확실히 민 경우)·돌진·피격이면 취소. 꾹 누르고 있어도 됨(누르는 동안은 계속 진행)
  const hurt = s.ev.some(e => e.type === "hurt");
  const moving = Math.hypot(inp?.mx || 0, inp?.my || 0) > 0.45 || p.dashT > 0;
  let near = null, nd = C.reach;
  for (const c of F.chests) {
    c.t += dt;
    if (c.state === "spawn" && (c.t > 0.3 || CFG.autoChest && Math.hypot(c.x-p.x,c.y-4-p.y)<=C.reach)) { c.state = "idle"; c.t = 0; }
    if (c.state === "open" && c.t > 0.5) { c.state = "vanish"; c.t = 0; }
    if (c.state === "vanish" && c.t > 0.34) c.dead = true;
    if (c.state !== "idle" && c.state !== "shake") continue;
    const d = Math.hypot(c.x - p.x, c.y - 4 - p.y);
    if(CFG.autoChest){
      if(s.mode==="play"&&d<=C.reach)openChest(s,c);
      continue;
    }
    if (d < nd) { nd = d; near = c; }
  }
  s.chestNear = near ? near.rar : null;
  const press = !!(inp && (inp.hold || inp.interact)) && s.mode === "play";
  if(!CFG.autoChest)for (const c of F.chests) {
    if (c.state !== "idle" && c.state !== "shake") continue;
    if (c.state === "idle" && c === near && press && !moving && !hurt) { c.state = "shake"; c.t = 0; c.prog = 0; s.ev.push({ type: "chestStart", x: c.x, y: c.y, rar: c.rar }); }
    if (c.state !== "shake") continue;
    if (c !== near || moving || hurt) {                      // 취소: 진행도 0으로(이벤트는 한 번만)
      if (c.prog > 0.05) s.ev.push({ type: "chestCancel", x: c.x, y: c.y, why: hurt ? "hurt" : moving ? "move" : "let" });
      c.state = "idle"; c.t = 0; c.prog = 0; continue;
    }
    const before = c.prog; c.prog += dt / C.openTime[c.rar];
    if (Math.floor(before * 4) !== Math.floor(c.prog * 4) && c.prog < 1) s.ev.push({ type: "chestTick", x: c.x, y: c.y, k: c.prog });
    if (c.prog >= 1) openChest(s, c);
  }
  F.chests = F.chests.filter(c => !c.dead && Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < C.keepDist);

  // ── 점액 식물: 일정 시간마다 화면 밖 고리에 새로 · 채집한 자리는 재생성 시간 뒤 다시 ──
  const alive = F.plants.filter(q => q.state !== "gone").length;
  if ((F.plantT -= dt) <= 0) {
    F.plantT = PL.every;
    if (alive < PL.max) {
      const a = rnd(F) * Math.PI * 2, r = PL.ring[0] + rnd(F) * (PL.ring[1] - PL.ring[0]);
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (!F.plants.some(q => Math.hypot(q.x - x, q.y - y) < 20)) {
        const W = {}; for (const k in PL.kinds) W[k] = PL.kinds[k].w;
        F.plants.push({ id: F.nid++, x, y, kind: pickW(F, W), rare: rnd(F) < PL.rareChance, state: "spawn", t: 0, regrow: 0 });
        separatePlant(s,F.plants[F.plants.length-1]);
      }
    }
  }
  for (const q of F.plants) {
    q.t += dt;
    if (q.state === "spawn" && q.t > 0.5) { q.state = "idle"; q.t = rnd(F) * 2; }
    else if (q.state === "pick" && q.t > 0.14) { q.state = "vanish"; q.t = 0; }
    else if (q.state === "vanish" && q.t > 0.2) { q.state = "gone"; q.t = 0; q.regrow = PL.kinds[q.kind].regrow; }
    else if (q.state === "gone" && (q.regrow -= dt) <= 0) {       // 재생성: 최대 개수 안에서만
      if (F.plants.filter(o => o.state !== "gone").length < PL.max) { q.state = "spawn"; q.t = 0; q.rare = rnd(F) < PL.rareChance; } else q.regrow = 5;
    }
    if (q.state === "idle" && s.mode === "play" && Math.hypot(q.x - p.x, q.y - 3 - p.y) < PL.reach + 4 * (p.size || 1)) {   // 자동 채집
      const K = PL.kinds[q.kind], mul = q.rare ? PL.rareMul : 1; q.state = "pick"; q.t = 0; F.picked = (F.picked || 0) + 1;
      s.ev.push({ type: "plantPick", x: q.x, y: q.y, kind: q.kind, rare: q.rare });
      for (const k in K.give) give(s, k, K.give[k] * mul, q.x, q.y - 12, { kind: "plant", plant: q.kind, rare: q.rare, mul: q.rare ? 1.25 : 0.75 });
    }
  }
  F.plants = F.plants.filter(q => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < PL.keepDist);
}
