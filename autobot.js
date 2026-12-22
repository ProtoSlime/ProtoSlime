// (1.13) 자동 플레이 봇: tools/bot.mjs(노드 밸런스 측정)와 게임 안 개발자 모드 자동 플레이가 함께 씀
// brain(cfg, rng)(s) → 입력 { mx, my, ax, ay, skill } · 카드 고르기는 choose(cfg, offer, rng)
import { bossPaths } from "./bosses.js";
import { BOSS_DEFS, ELEMENT_MATCHUPS, CFG, ENEMIES } from "./data.js";
import { eliteAttack, elitePaths } from "./elite.js";
import { pickCard } from "./core.js";
const P = CFG.player, REACH = P.dashSpeed * P.dashTime;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dir = (p, t) => { const d = dist(p, t) || 1; return { x: (t.x - p.x) / d, y: (t.y - p.y) / d }; };
// 숙련도: 반응 지연(틱), 조준 오차(도), 카운터 노림, 거리 유지, 장착 스킬, 강화 습관
export const SKILL = {
  "초보": { delay: 20, err: 18, counter: false, kite: false, evade: 0.25, load: ["dash", "shot", null], pick: "random" },
  "보통": { delay: 10, err: 9, counter: false, kite: true, evade: 0.7, load: ["dash", "shot", "acid"], pick: "skill" },
  "숙련": { delay: 4, err: 4, counter: true, kite: true, evade: 0.95, load: ["dash", "shot", "devour"], pick: "best" },
};
// 카드 고르기: random = 아무거나 · skill = 스킬 강화 우선 · best = 스킬 > 공격·쿨 > 시너지 > 나머지
const PRI = c => c.kind === "skill" ? 5 : c.id === "atk" || c.id === "cdr" ? 4 : c.syn ? 3 : c.id === "hp" ? 2 : 1;
export function choose(cfg, offer, rng) {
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
  for (const q of s.epools) if (q.tele > 0||q.bossCast) Z.push({ inner:q.inner,arc:q.arc,id: "pool" + q.x + q.y + (q.arc?q.arc[0].toFixed(1):""), circ: [q.x, q.y, q.r] });
  return Z;
}
function escape(z, p) {
  if (z.circ) { const [x, y, r] = z.circ, d = Math.hypot(p.x - x, p.y - y);
    if (z.arc) {                                                       // (1.22) 부채꼴: 밖이면 안전 · 안이면 가까운 변 쪽으로
      if (d > r + 5) return null; const v = Math.atan2(p.y - y, p.x - x) - z.arc[0], k = Math.atan2(Math.sin(v), Math.cos(v)); if (Math.abs(k) > z.arc[1] + .1) return null;
      const g = k >= 0 ? 1 : -1, w = z.arc[0] + k; return { x: -Math.sin(w) * g, y: Math.cos(w) * g };
    } if(z.inner&&d<z.inner)return null; if(z.inner&&d<(r+z.inner)*.5)return {x:(x-p.x)/d,y:(y-p.y)/d};if (d > r + 5) return null; return d < 0.5 ? { x: 1, y: 0 } : { x: (p.x - x) / d, y: (p.y - y) / d }; }
  const [x, y, dx, dy, len, w] = z.path, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, rx = p.x - x, ry = p.y - y, u = rx * ux + ry * uy, v = -rx * uy + ry * ux;
  if (u < -4 || u > len + 4 || Math.abs(v) > w / 2 + 5) return null;
  const sg = v >= 0 ? 1 : -1; return { x: -uy * sg, y: ux * sg };
}
export function brain(cfg, rng, opt = {}) {
  const q = [], seen = new Map(); let pd = false;
  return s => {
    const p = s.p;
    if (s.offer && !opt.ui) pickCard(s, choose(cfg, s.offer, rng));   // 카드 제시 → 바로 고름(게임 화면에선 UI가 고름)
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
    const orb = s.eshots.find(b => b.orb && !b.back && Math.hypot(b.x - p.x, b.y - p.y) < 60);   // (1.22) 큰 유도탄: 대시로 튕겨내고, 못 하면 도망
    if (orb && cfg.counter) { const d = Math.hypot(orb.x - p.x, orb.y - p.y) || 1, x = (orb.x - p.x) / d, y = (orb.y - p.y) / d, go = d < 34 && s.cd.dash <= 0; o = go ? { mx: x, my: y, dash: true, ax: x, ay: y } : { mx: -x, my: -y, dash: false }; if (go) run = null; }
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

export function mkRng(seed) { let x = seed | 0 || 1; return () => ((x = (x * 1103515245 + 12345) | 0) >>> 0) / 4294967296; }
