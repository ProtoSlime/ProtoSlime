// 밸런스 봇: node tools/bot.mjs [판수=30] [제한분=5]  (오픈월드: 층 없음, 처치 속도·생존·칸 개방으로 평가)
// core.js를 그대로 import → 1/60 틱. 숙련도 3단계(초보/보통/숙련)로 기대치 검증.
import { CFG, ENEMIES } from "../js/data.js";
import { createGame, step, upgrade, upgradeCost } from "../js/core.js";

const P = CFG.player, DT = CFG.tick, REACH = P.dashSpeed * P.dashTime;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dir = (p, t) => { const d = dist(p, t) || 1; return { x: (t.x - p.x) / d, y: (t.y - p.y) / d }; };

// 숙련도: 반응 지연(틱), 조준 오차(도), 카운터 노림, 거리 유지, 장착 스킬, 강화 습관
const SKILL = {
  "초보": { delay: 20, err: 18, counter: false, kite: false, load: ["dash", "shot", null], upEvery: 60, branch: "A" },
  "보통": { delay: 10, err: 9, counter: false, kite: true, load: ["dash", "shot", "acid"], upEvery: 20, branch: "A" },
  "숙련": { delay: 4, err: 4, counter: true, kite: true, load: ["dash", "shot", "devour"], upEvery: 5, branch: "B" },
};

function brain(cfg, rng) {
  const q = [];
  let upT = 0;
  return s => {
    const p = s.p;
    if ((upT -= DT) <= 0) {                        // 강화: 장착 스킬 중 가장 싼 것부터
      upT = cfg.upEvery;
      const ids = cfg.load.filter(id => id && upgradeCost(s, id) != null).sort((a, b) => upgradeCost(s, a) - upgradeCost(s, b));
      for (const id of ids) upgrade(s, id, cfg.branch);
    }
    let o = { mx: 0, my: 0, dash: false };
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
    const a = (rng() * 2 - 1) * cfg.err * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const rot = (x, y) => [x * c - y * sn, x * sn + y * c];
    const [mx, my] = rot(o.mx, o.my), [ax, ay] = rot(o.ax || 0, o.ay || 0);
    q.push({ mx, my, ax, ay, skill: s.slots.map(id => (id === "dash" ? o.dash : !!id)) });   // 돌진은 판단해서, 나머지는 준비되면 바로
    return q.length > cfg.delay ? q.shift() : { mx: 0, my: 0, skill: [] };
  };
}

function mkRng(seed) { let x = seed | 0 || 1; return () => ((x = (x * 1103515245 + 12345) | 0) >>> 0) / 4294967296; }

function runOne(cfg, seed, capMin) {
  const s = createGame(seed, { spawnR: 230, preset: cfg.load });        // 프리셋 → 처치 수에 따라 칸이 열리며 자동 장착
  const b = brain(cfg, mkRng(seed * 7 + 3)), max = capMin * 60 * 60;
  let ticks = 0;
  let open3 = null;
  while (s.mode === "play" && ticks < max) { step(s, b(s), DT); s.ev.length = 0; ticks++; if (open3 == null && s.slotOpen >= 3) open3 = s.t; }
  return { alive: s.mode === "play", min: s.t / 60, open3, kills: s.stats.kills, stones: s.stats.stones, chain: s.stats.maxChain };
}

const N = +process.argv[2] || 30, CAP = +process.argv[3] || 5;
const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] ?? 0; };
const out = {};
for (const [name, cfg] of Object.entries(SKILL)) {
  const R = []; for (let i = 1; i <= N; i++) R.push(runOne(cfg, i * 101, CAP));
  const tm = R.reduce((a, r) => a + r.min, 0);
  out[name] = {
    [`${CAP}분생존%`]: Math.round(100 * R.filter(r => r.alive).length / N),
    생존중앙초: Math.round(med(R.map(r => r.min * 60))),
    칸3개방초: Math.round(med(R.map(r => r.open3 ?? 999))),
    처치분당: +(R.reduce((a, r) => a + r.kills, 0) / tm).toFixed(1),
    최대연쇄: Math.max(...R.map(r => r.chain)),
  };
}
console.table(out);
// 기대치: 숙련도별 처치 속도 구간(마리/분) + 생존 + 칸 개방 시점. Unity 이식 후에도 같은 표로 회귀 테스트
const BAND = { "초보": [40, 120], "보통": [80, 160], "숙련": [90, 200] };
const check = (label, ok) => console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
const o = out, sv = n => o[n][`${CAP}분생존%`];
for (const [n, [lo, hi]] of Object.entries(BAND)) check(`${n} 처치 속도 ${lo}~${hi}/분 (${o[n].처치분당})`, o[n].처치분당 >= lo && o[n].처치분당 <= hi);
// 보통·숙련은 스폰 속도에 막혀 처치 속도가 포화 → 숙련은 생존으로 구분
check(`처치 속도 초보 < 보통, 숙련 ≥ 보통×0.9`, o["초보"].처치분당 < o["보통"].처치분당 && o["숙련"].처치분당 >= o["보통"].처치분당 * 0.9);
check(`초보 생존 중앙값 ≥ 90초 (${o["초보"].생존중앙초})`, o["초보"].생존중앙초 >= 90);
check(`보통 ${CAP}분 생존 40~90% (${sv("보통")})`, sv("보통") >= 40 && sv("보통") <= 90);
check(`숙련 ${CAP}분 생존 ≥ 80% (${sv("숙련")})`, sv("숙련") >= 80);
check(`보통 3번째 칸 개방 중앙 60~180초 (${o["보통"].칸3개방초})`, o["보통"].칸3개방초 >= 60 && o["보통"].칸3개방초 <= 180);
