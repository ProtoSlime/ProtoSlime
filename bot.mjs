import {bossPaths} from "../js/bosses.js";
import {BOSS_DEFS,ELEMENT_MATCHUPS} from "../js/data.js";
// 밸런스 봇: node tools/bot.mjs [판수=30] [제한분=5]  (오픈월드: 층 없음, 처치 속도·생존·칸 개방으로 평가)
// core.js를 그대로 import → 1/60 틱. 숙련도 3단계(초보/보통/숙련)로 기대치 검증.
import {eliteAttack,elitePaths} from "../js/elite.js";
import { CFG, ENEMIES, META } from "../js/data.js";
import { curseFx } from "../js/meta.js";
// CURSE=5|10|max : 저주 켠 채 측정(점수 낮은 것부터 켜서 목표 점수 이상)
const CURSE = (() => { const v = process.env.CURSE; if (!v) return null; const m = { curses: {} }, goal = v === "max" ? 99 : +v;
  for (let l = 1; l <= 3; l++) for (const C of META.curses) { if (curseFx(m).pt >= goal) break; if (C.lv.length >= l) m.curses[C.id] = l; }
  return curseFx(m); })();
if (CURSE) console.log("저주 점수", CURSE.pt);
import { createGame, step, pickCard, skillMax, manualElementUpgrade } from "../js/core.js";

const MODE = process.env.MODE || "normal";   // (0.9) MODE=rush|endless|daily
const P = CFG.player, DT = CFG.tick, REACH = P.dashSpeed * P.dashTime;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dir = (p, t) => { const d = dist(p, t) || 1; return { x: (t.x - p.x) / d, y: (t.y - p.y) / d }; };

// 숙련도: 반응 지연(틱), 조준 오차(도), 카운터 노림, 거리 유지, 장착 스킬, 강화 습관
const SKILL = {
  "초보": { delay: 20, err: 18, counter: false, kite: false, evade: 0.25, load: ["dash", "shot", null], pick: "random" },
  "보통": { delay: 10, err: 9, counter: false, kite: true, evade: 0.7, load: ["dash", "shot", "acid"], pick: "skill" },
  "숙련": { delay: 4, err: 4, counter: true, kite: true, evade: 0.95, load: ["dash", "shot", "devour"], pick: "best" },
};
// 카드 고르기: random = 아무거나 · skill = 스킬 강화 우선 · best = 스킬 > 공격·쿨 > 시너지 > 나머지
const PRI = c => c.kind === "skill" ? 5 : c.id === "atk" || c.id === "cdr" ? 4 : c.syn ? 3 : c.id === "hp" ? 2 : 1;
function choose(cfg, offer, rng) {
  if (cfg.target) { const T = cfg.target, i = offer.findIndex(c => c.kind === "skill" && c.skill === T.sk && (!c.branch || c.branch === T.br)); if (i >= 0) return i; }   // 스킬 프로필: 측정할 스킬 우선
  if (cfg.pick === "random") return Math.floor(rng() * offer.length);
  let bi = 0; offer.forEach((c, i) => { const a = cfg.pick === "skill" ? +(c.kind === "skill") : PRI(c), b = cfg.pick === "skill" ? +(offer[bi].kind === "skill") : PRI(offer[bi]); if (a > b) bi = i; });
  return bi;
}

// 붉은 공격 범위(render.dangerZones와 같은 판정). 플레이어가 안에 있으면 빠져나갈 방향을 돌려줌
function zones(s) {
  const Z = [];
  for (const e of s.en) {
    if (e.st !== "tele" || e.dead) continue;
    const K = ENEMIES[e.kind];
    if(e.alt){for(const z of e.alt.zones)Z.push({id:e.id,...z});continue;}
    const A=eliteAttack(e);
    if(A && e.eliteActive) {for(const path of elitePaths(e,A)) Z.push({id:e.id,path});continue;}
    if(s.el&&BOSS_DEFS[e.kind]){for(const z of bossPaths(e))Z.push({id:e.id,...z});continue;}
    if (K.tier === "boss") { const B = K[e.pat]; if (!B) continue;
      if (e.pat === "charge") Z.push({ id: e.id, path: [e.x, e.y, e.dx, e.dy, B.speed * B.time + K.r, K.r * 2 + 2] });
      else if (e.pat === "slam") Z.push({ id: e.id, circ: [e.tx, e.ty, B.r] });
      else if (e.pat === "ring") Z.push({ id: e.id, circ: [e.x, e.y, 26] });
      continue; }
    if (K.hop) Z.push({ id: e.id, circ: [e.tx, e.ty, K.hop.r] });
    else if (K.bomb) Z.push({ id: e.id, circ: [e.x, e.y, K.bomb.r] });
    else if (K.ranged) Z.push({ id: e.id, path: [e.x, e.y, e.dx, e.dy, Math.min(120, K.ranged.speed * K.ranged.life), 3] });
    else if (K.lunge && K.ai === "chase" && e.dx + e.dy !== 0) Z.push({ id: e.id, path: [e.x, e.y, e.dx, e.dy, K.lunge.speed * K.lunge.time + K.r, K.r * 2 + 2] });
  }
  for (const q of s.epools) if (q.tele > 0||q.bossCast) Z.push({ inner:q.inner,id: "pool" + q.x + q.y, circ: [q.x, q.y, q.r] });
  return Z;
}
function escape(z, p) {
  if (z.circ) { const [x, y, r] = z.circ, d = Math.hypot(p.x - x, p.y - y); if(z.inner&&d<z.inner)return null; if(z.inner&&d<(r+z.inner)*.5)return {x:(x-p.x)/d,y:(y-p.y)/d};if (d > r + 5) return null; return d < 0.5 ? { x: 1, y: 0 } : { x: (p.x - x) / d, y: (p.y - y) / d }; }
  const [x, y, dx, dy, len, w] = z.path, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, rx = p.x - x, ry = p.y - y, u = rx * ux + ry * uy, v = -rx * uy + ry * ux;
  if (u < -4 || u > len + 4 || Math.abs(v) > w / 2 + 5) return null;
  const sg = v >= 0 ? 1 : -1; return { x: -uy * sg, y: ux * sg };
}
function brain(cfg, rng) {
  const q = [], seen = new Map(); let pd = false;
  return s => {
    const p = s.p;
    if (s.offer) pickCard(s, choose(cfg, s.offer, rng));   // 카드 제시 → 바로 고름
    let o = { mx: 0, my: 0, dash: false };
    let run = null;                                        // 회피: 범위마다 한 번 굴려(evade 확률) 피할지 정함
    for (const z of zones(s)) { if (!seen.has(z.id + ":" + s.t.toFixed(0))) seen.set(z.id + ":" + s.t.toFixed(0), rng() < cfg.evade); if (!seen.get(z.id + ":" + s.t.toFixed(0))) continue; const v = escape(z, p); if (v) { run = run ? { x: run.x + v.x, y: run.y + v.y } : v; } }
    if (seen.size > 400) seen.clear();
    const live = [...s.en].sort((a, b) => dist(a, p) - dist(b, p)), t = live[0];
    if (t) {
      const d = dist(t, p), v = dir(p, t);
      const tele = cfg.counter && live.find(e => e.st === "tele" && dist(e, p) < REACH + 6);
      const lng = live.find(e => e.st === "lunge" && dist(e, p) < 28);
      if (tele) { const u = dir(p, tele); o = { mx: u.x, my: u.y, dash: true, ax: u.x, ay: u.y }; }
      else if (lng && p.dashT <= 0) o = { mx: -lng.dy, my: lng.dx, dash: false };
      else if (d < REACH && s.cd.dash <= 0) o = { mx: v.x, my: v.y, dash: true, ax: v.x, ay: v.y };
      else if (cfg.kite && d < 30) o = { mx: -v.x, my: -v.y, dash: false };
      else o = { mx: v.x, my: v.y, dash: false };
      const g = s.drops[0]; if (g && dist(g, p) < 50 && !tele) { const u = dir(p, g); o.mx = u.x; o.my = u.y; }
    }
    if (run && !(cfg.counter && o.dash)) { const l = Math.hypot(run.x, run.y) || 1; o.mx = run.x / l; o.my = run.y / l; o.dash = false; }
    const a = (rng() * 2 - 1) * cfg.err * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const rot = (x, y) => [x * c - y * sn, x * sn + y * c];
    const [mx, my] = rot(o.mx, o.my), [ax, ay] = rot(o.ax || 0, o.ay || 0);
    const tap = o.dash && !pd; pd = tap;                     // 돌진 = 누르는 순간만 입력(사람처럼 눌렀다 뗌)
    const element=CFG.switchElements&&s.el&&t&&cfg.pick!=="random"?["fire","water","grass"].sort((a,b)=>(ELEMENT_MATCHUPS[b][t.affinity]||1)-(ELEMENT_MATCHUPS[a][t.affinity]||1))[0]:undefined;
    q.push({ mx, my, ax, ay, element, skill: s.slots.map(id => (id === "dash" ? tap : !!id)) });   // 돌진은 판단해서, 나머지는 준비되면 바로
    return q.length > cfg.delay ? q.shift() : { mx: 0, my: 0, skill: [] };
  };
}

function mkRng(seed) { let x = seed | 0 || 1; return () => ((x = (x * 1103515245 + 12345) | 0) >>> 0) / 4294967296; }

function runOne(cfg, seed, capMin) {
  const s = createGame(seed, { diff:process.env.DIFF||"normal", skin:process.env.SKIN||"base", spawnR: 230, preset: cfg.load, unlocked: cfg.unl || (MODE === "rush" ? cfg.load.filter(Boolean) : [cfg.load[0]]), curse: CURSE, species: process.env.SPC || "base", mode: MODE });   // (0.7) SPC=swamp|twin|glutton 시작 슬라임 측정   // 실제 게임과 같게: 시작 기술 1개 → 보스마다 1개 추가        // 프리셋 → 처치 수에 따라 칸이 열리며 자동 장착
  if(s.el?.pending){
    const choice=process.env.ELEMENT||["fire","water","grass"][seed%3];
    if(!pickCard(s,s.offer.findIndex(c=>c.element===choice)))throw Error("Element choice failed");
  }
  if (cfg.force) { const F = cfg.force; s.lv[F.sk] = F.br === "none" ? skillMax(F.sk) - 1 : skillMax(F.sk); if (F.br !== "none") s.branch[F.sk] = F.br; }   // 스킬 프로필: 시작부터 최종 단계
  const b = brain(cfg, mkRng(seed * 7 + 3)), max = capMin * 60 * 60;
  let ticks = 0;
  const build=seed%2?{shot:"A",dash:"B",ult:"B"}:{shot:"B",dash:"A",ult:"A"};
  const order=["shot","dash","ult"];
  let spent=0, bossStart=0, fights=[];
  const initial=s.el?.id;
  let open3 = null;
  let card1 = null, cause = null, brT = null; const dmgSrc = {}, bossT = []; const near = {}, hs = {}, heal = {};
  while (s.mode === "play" && ticks < max) {
    step(s, b(s), DT);
    if(s.boss&&!bossStart)bossStart=s.t;
    if(!s.boss&&bossStart){fights.push(s.t-bossStart);bossStart=0;}
    if(process.env.POND && s.el && s.mode==="play" && ticks%60===0){
      if(initial!==process.env.ELEMENT||initial!==s.el.id)throw Error("Element changed");
      const id=order[spent%3];
      if(manualElementUpgrade(s,id,s.branch[id]?null:build[id]))spent++;
    }
    if (cfg.target) { const T = cfg.target; if (s.branch[T.sk] && s.branch[T.sk] !== T.br) s.branch[T.sk] = T.br; if (s.branch[T.sk] && brT == null) brT = s.t; for (const e of s.ev) if (e.type === "kill") { dmgSrc[e.src || "?"] = (dmgSrc[e.src || "?"] || 0) + 1; if (e.boss) bossT.push(s.t); } }
    for (const e of s.ev) { if (e.type === "hurt") hs[s.stage + 1] = (hs[s.stage + 1] || 0) + 1; if (e.type === "heal") { const k = (s.stage + 1) + (e.item ? "i" : "o"); heal[k] = (heal[k] || 0) + 1; } }
    for (const e of s.ev) if (e.type === "hurt") { const n = [...s.en].sort((a, b) => Math.hypot(a.x - s.p.x, a.y - s.p.y) - Math.hypot(b.x - s.p.x, b.y - s.p.y))[0]; cause = n && Math.hypot(n.x - s.p.x, n.y - s.p.y) < 26 ? ENEMIES[n.kind].name || n.kind : s.epools.some(q => Math.hypot(q.x - s.p.x, q.y - s.p.y) < q.r + 4) ? "독 장판" : "탄환·기타"; }
    if (process.env.PROBE) for (const e of s.ev) if (e.type === "hurt") { const n = s.en.filter(q => Math.hypot(q.x - s.p.x, q.y - s.p.y) < 20).map(q => q.kind + ":" + q.st).join(","); near[n] = (near[n] || 0) + 1; }
    s.ev.length = 0; ticks++; if (open3 == null && s.slotOpen >= 3) open3 = s.t; if (card1 == null && s.picks) card1 = s.t;
  }
  if (process.env.PROBE) console.log(JSON.stringify(near).slice(0, 300), "피격/단계", JSON.stringify(hs), "회복", JSON.stringify(heal), "하트", s.p.hp + "/" + s.p.max);
  return { fights,catches:s.stats.caught110||0,releases:s.stats.released110||0,counters:s.stats.counterHits110||0,reflect:s.stats.reflect||0,powerShots:s.stats.powerShots||0,refunds:s.stats.refunds||0, spent, hurt:s.stats.hurt, loop: s.loop, brT, dmgSrc, bossT, cause, stage: s.stage + 1, alive: s.mode !== "dead", timeout:s.mode==="play",clear: s.mode === "clear", boss: s.bossKills, min: s.t / 60, open3, kills: s.stats.kills, stones: s.stats.stones, chain: s.stats.maxChain, picks: s.picks, card1 };
}

// 스킬 프로필(PROF=all 또는 PROF=glob:A): '보통' 봇이 그 스킬 + 돌진만 쓰고 분기를 고정해 13분 측정 → 한 줄 요약
if (process.env.PROF) {
  const SK = ["shot", "devour", "split", "glob", "acid", "slam"], list = process.env.PROF === "all" ? SK.flatMap(k => [k + ":-", k + ":A", k + ":B"]) : process.env.PROF.split(",");
  const N = +process.env.N || 8, CAP = +process.env.CAP || 13, rows = [];
  for (const id of list) {
    const [sk, br] = id.split(":"), side = sk === "shot" ? "acid" : "shot", T = br === "-" ? { sk, br: "none" } : { sk, br }, cfg = { ...SKILL["보통"], load: [sk, "dash", side], unl: [sk, "dash", side], target: T, force: T };
    const R = Array.from({ length: N }, (_, i) => runOne(cfg, i * 977 + 13, CAP));
    const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
    const srcK = {}; for (const r of R) for (const k in r.dmgSrc) srcK[k] = (srcK[k] || 0) + r.dmgSrc[k];
    const tot = Object.values(srcK).reduce((a, b) => a + b, 0) || 1, top = Object.entries(srcK).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k}${Math.round(v / tot * 100)}%`).join(" ");
    const b1 = R.map(r => r.bossT[0]).filter(x => x != null);
    rows.push({ 프로필: id, 생존: Math.round(R.filter(r => r.alive).length / N * 100) + "%", 클리어: Math.round(R.filter(r => r.clear).length / N * 100) + "%", 보스중앙: med(R.map(r => r.boss)),
      처치분당: Math.round(R.reduce((a, r) => a + r.kills / Math.max(0.1, r.min), 0) / N), 첫보스초: b1.length ? Math.round(med(b1)) : "-", 분기획득초: Math.round(med(R.map(r => r.brT).filter(x => x != null)) || 0) || "-", 처치원천: top });
  }
  console.table(rows); process.exit(0);
}
if(process.env.POND){
  const trials=Number(process.env.N||6);
  for(const [skill,cfg] of Object.entries(SKILL)){
    const results=Array.from({length:trials},(_,i)=>runOne(cfg,101*(i+1),Number(process.env.CAP||10)));
    const average=k=>+(results.reduce((a,r)=>a+r[k],0)/trials).toFixed(2);
    console.log(JSON.stringify({diff:process.env.DIFF,element:process.env.ELEMENT,skill,trials,bossSeconds:[0,1,2].map(i=>{const times=results.flatMap(r=>r.fights.slice(i,i+1));return times.length?+(times.reduce((a,b)=>a+b,0)/times.length).toFixed(1):null}),timeouts:results.filter(r=>r.timeout).length,clearSeconds:results.some(r=>r.clear)?Math.round(results.filter(r=>r.clear).reduce((a,r)=>a+r.min*60,0)/results.filter(r=>r.clear).length):null,catches:average("catches"),releases:average("releases"),counters:average("counters"),reflect:average("reflect"),powerShots:average("powerShots"),refunds:average("refunds"),cards:average("picks"),clear:results.filter(r=>r.clear).length,hurt:average("hurt"),upgrades:average("spent"),kills:average("kills"),seconds:Math.round(60*average("min"))}));
  }
  process.exit(0);
}
if (process.env.PROBE) { const cfg = SKILL[process.env.PROBE]; for (let i = 1; i <= (+process.env.N || 10); i++) { const r = runOne(cfg, i * 101, +process.env.CAP || 5); console.log(r.alive ? "alive" : "dead", Math.round(r.min * 60), "boss", r.boss, "picks", r.picks, "stones", r.stones); } process.exit(0); }
const N = +process.argv[2] || 30, CAP = +process.argv[3] || 5;
const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] ?? 0; };
const out = {};
for (const [name, cfg] of Object.entries(SKILL)) {
  const R = []; for (let i = 1; i <= N; i++) R.push(runOne(cfg, i * 101, CAP));
  const tm = R.reduce((a, r) => a + r.min, 0);
  out[name] = {
    [`${CAP}분생존%`]: Math.round(100 * R.filter(r => r.alive).length / N),
    생존중앙초: Math.round(med(R.map(r => r.min * 60))),
    보스1처치: Math.round(100 * R.filter(r => r.boss >= 1).length / N) + "%",
    클리어: Math.round(100 * R.filter(r => r.clear).length / N) + "%",
    칸3개방초: Math.round(med(R.map(r => r.open3 ?? 999))),
    처치분당: +(R.reduce((a, r) => a + r.kills, 0) / tm).toFixed(1),
    최대연쇄: Math.max(...R.map(r => r.chain)),
    보스중앙: med(R.map(r => r.boss)),
    카드수: +(R.reduce((a, r) => a + r.picks, 0) / N).toFixed(1),
    첫카드초: Math.round(med(R.map(r => r.card1 ?? 999))),
  };
}
console.table(out);
if (MODE !== "normal") {   // (0.9) 모드 측정: 러시 = 클리어율·클리어 시간 · 무한 = 평균 바퀴
  const M = {}; for (const [name, cfg] of Object.entries(SKILL)) { const R = []; for (let i = 1; i <= N; i++) R.push(runOne(cfg, i * 101, CAP));
    const cl = R.filter(r => r.clear); M[name] = { 클리어: Math.round(100 * cl.length / N) + "%", 클리어초: cl.length ? Math.round(med(cl.map(r => r.min * 60))) : "-", 평균바퀴: +(R.reduce((a, r) => a + r.loop, 0) / N).toFixed(2), 생존중앙초: Math.round(med(R.map(r => r.min * 60))) }; }
  console.table(M);
  const chk = (l, ok) => console.log(`${ok ? "PASS" : "FAIL"}  ${l}`);
  if (MODE === "rush") chk(`러시 보통 클리어 30~70% (${M["보통"].클리어})`, parseInt(M["보통"].클리어) >= 30 && parseInt(M["보통"].클리어) <= 70);
  if (MODE === "endless") chk(`무한 보통 평균 바퀴 1.5~3 (${M["보통"].평균바퀴})`, M["보통"].평균바퀴 >= 1.5 && M["보통"].평균바퀴 <= 3);
  process.exit(0);
}
if (process.env.CAUSE) for (const [name, cfg] of Object.entries(SKILL)) {   // 사망 원인·사망 단계 표
  const R = []; for (let i = 1; i <= N; i++) R.push(runOne(cfg, i * 101, CAP));
  const c = {}, st = {}; for (const r of R) if (!r.alive) { c[r.cause] = (c[r.cause] || 0) + 1; st[r.stage] = (st[r.stage] || 0) + 1; }
  console.log(name, "사망 원인", JSON.stringify(c), "· 사망 단계", JSON.stringify(st));
}
// 기대치: 숙련도별 처치 속도 구간(마리/분) + 생존 + 칸 개방 시점. Unity 이식 후에도 같은 표로 회귀 테스트
const BAND = { "초보": [40, 140], "보통": [80, 160], "숙련": [90, 200] };   // (0.42~0.5) 3단계 완화·각성으로 초보가 더 오래 살아 처치 속도 상한 120→140
const check = (label, ok) => console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
const o = out, sv = n => o[n][`${CAP}분생존%`];
for (const [n, [lo, hi]] of Object.entries(BAND)) check(`${n} 처치 속도 ${lo}~${hi}/분 (${o[n].처치분당})`, o[n].처치분당 >= lo && o[n].처치분당 <= hi);
// 보통·숙련은 스폰 속도에 막혀 처치 속도가 포화 → 숙련은 생존으로 구분
check(`처치 속도 초보 < 보통, 숙련 ≥ 보통×0.9`, o["초보"].처치분당 < o["보통"].처치분당 && o["숙련"].처치분당 >= o["보통"].처치분당 * 0.9);
check(`초보 생존 중앙값 ≥ 90초 (${o["초보"].생존중앙초})`, o["초보"].생존중앙초 >= 90);
check(`보통 ${CAP}분 생존 40~90% (${sv("보통")})`, sv("보통") >= 40 && sv("보통") <= 90);
check(`숙련 ${CAP}분 생존 ≥ 80% (${sv("숙련")})`, sv("숙련") >= 80);
check(`보통 3번째 버튼(보스 2마리) 중앙 150~280초 (${o["보통"].칸3개방초})`, o["보통"].칸3개방초 >= 150 && o["보통"].칸3개방초 <= 280);
check(`초보 첫 보스 처치 ≥ 50% (${o["초보"].보스1처치})`, parseInt(o["초보"].보스1처치) >= 50);
check(`카드 선택 판당 ${CAP}분 6~27장 (보통 ${o["보통"].카드수})`, o["보통"].카드수 >= 6 && o["보통"].카드수 <= 27);
