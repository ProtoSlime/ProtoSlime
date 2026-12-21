// 판 밖 성장 로직(순수 함수, 저장은 main.js). 데이터는 data.js의 META. Unity: MetaProgress(C#) + SaveData(JSON)
import { STAMPS112, DIFFS, CLEAR_PRIZES, CFG, META, SKILLS, STAGES, SKINS, HATS, SHOP, MANA } from "./data.js";

export function prizeProgress(m,h){
  const runs=m.best?.byDifficulty||{};
  if(!h.diff)return Math.max(m.total?.clears||0,Object.values(runs).reduce((n,x)=>n+(x.clears||0),0));
  return Math.max(runs[h.diff]?.clears||0,Number(m.honors.includes(META.honors.find(x=>x.diff===h.diff)?.id)));
}
export function stampKeys(h){
  return STAMPS112.filter(p=>p.element&&(!h.element||h.element===p.element)).flatMap(p=>Object.keys(DIFFS).map(d=>p.element+"."+d));
}
function collectPrizes(m){

  const ids=[];
  if(CFG.clearPrizes)for(const h of CLEAR_PRIZES){
    if(m.hats.includes(h.id)||prizeProgress(m,h)<h.need)continue;
    m.hats.push(h.id);ids.push(h.id);m.fresh.pond=m.fresh.hall=true;
  }
  if(CFG.stamps112)for(const h of STAMPS112){
    if(m.hats.includes(h.id)||!stampKeys(h).every(k=>m.stamps112.includes(k)))continue;
    m.hats.push(h.id);ids.push(h.id);m.fresh.pond=m.fresh.hall=true;
  }
  return ids;
}
export function newMeta() {
  return { stamps112:[], jelly: 0, mana: 0, unlocks: [], shop: null, skills: [...META.startSkills], perks: {}, ach: [], skins: [], honors: [], hats: [], fresh: {}, total: { runs: 0, kills: 0, absorbed: 0, clears: 0, bossKills: 0 } };
}
export function loadMeta(raw) {                                    // 저장본 + 새 필드 보충(버전이 올라도 깨지지 않게)
  const m = newMeta(); if (!raw) return m;
  try { const o = JSON.parse(raw); Object.assign(m, o); m.total = { ...newMeta().total, ...(o.total || {}) }; } catch {}
  for (const k of ["honors", "hats", "unlocks"]) if (!Array.isArray(m[k])) m[k] = []; if (!m.fresh) m.fresh = {}; if (typeof m.mana !== "number") m.mana = 0;
  const known=stampKeys({});
  m.stamps112=Array.isArray(m.stamps112)?[...new Set(m.stamps112.filter(k=>known.includes(k)))]:[];
  collectPrizes(m);
  for (const id of META.startSkills) if (!m.skills.includes(id)) m.skills.push(id);
  return m;
}
export const skillOpen = (m, id) => m.skills.includes(id);
export const skinOpen = (m, k) => !META.lockedSkins.includes(k) || m.skins.includes(k);
export const perkLv = (m, id) => m.perks[id] || 0;
// ── 저주 ── m.curses = { id: 단계(0 = 끔) } · 판 시작 때 fx 합계와 점수를 넘김
export const curseLv = (m, id) => (m.curses && m.curses[id]) || 0;
export function curseFx(m) {
  const fx = { enHp: 0, hearts: 0, spawn: 0, bossHp: 0, bossSpd: 0, pool: 0, cardCost: 0, boom: 0 }; let pt = 0;
  for (const C of META.curses) { const l = curseLv(m, C.id); if (!l) continue; const L = C.lv[l - 1]; pt += L.pt; for (const k in L.fx) fx[k] += L.fx[k]; }
  return { fx, pt };
}
export function cycleCurse(m, id) {                                  // 누를 때마다 다음 단계(마지막 다음 = 끔)
  const C = META.curses.find(c => c.id === id); if (!C) return 0;
  if (!m.curses) m.curses = {}; const l = (curseLv(m, id) + 1) % (C.lv.length + 1);
  if (l) m.curses[id] = l; else delete m.curses[id]; return l;
}
export const perkCost = (m, P) => P.cost[perkLv(m, P.id)];        // 최대면 undefined

// 판 시작에 넘길 보정값
export function mods(m) {
  const o = { hp: 0, atk: 0, spd: 0, stones: 0, goo: 0, magnet: 0, luck: 0, boss: 0, jelly: 0, revive: 0, dash: 0, dashLen: 0, dashLand: 0, chainUp: 0, dashPool: 0, inv: 0, heartFind: 0, tmpLong: 0, magnetX: 0 };
  for (const P of META.perks) for (const k in P.mod) o[k] += P.mod[k] * perkLv(m, P.id);
  return o;
}
// ── 점액 나무 ── 노드 상태: "own"(최대) · "part"(일부) · "buy"(살 수 있음) · "lock"(앞 노드 필요) · "ex"(갈림길에서 다른 쪽을 고름)
const parents = P => (P.parent == null ? [] : Array.isArray(P.parent) ? P.parent : [P.parent]);
export const nodeOpen = (m, P) => !parents(P).length || parents(P).some(id => perkLv(m, id) > 0);
export const nodeEx = (m, P) => !!P.ex && perkLv(m, P.id) === 0 && META.perks.some(Q => Q.ex === P.ex && Q.id !== P.id && perkLv(m, Q.id) > 0);
export function nodeState(m, P) {
  const lv = perkLv(m, P.id);
  if (lv >= P.cost.length) return "own";
  if (nodeEx(m, P)) return "ex";
  if (lv > 0) return "part";
  return nodeOpen(m, P) ? "buy" : "lock";
}
export function buyPerk(m, id) {
  const P = META.perks.find(P => P.id === id), c = P && perkCost(m, P);
  if (c == null || m.jelly < c || !nodeOpen(m, P) || nodeEx(m, P)) return false;
  m.jelly -= c; m.perks[id] = perkLv(m, id) + 1; return true;
}
// 다시 고르기: 갈림길 노드와 그 아래 노드를 모두 초기화하고 쓴 젤리를 돌려줌(수수료 tree.reset)
const below = id => { const out = new Set([id]); let grew = true; while (grew) { grew = false; for (const P of META.perks) if (!out.has(P.id) && parents(P).some(q => out.has(q))) { out.add(P.id); grew = true; } } return out; };
export function resetForks(m) {
  const ids = new Set(); for (const P of META.perks) if (P.ex) for (const id of below(P.id)) ids.add(id);
  let back = 0; for (const id of ids) { const P = META.perks.find(q => q.id === id), lv = perkLv(m, id); for (let i = 0; i < lv; i++) back += P.cost[i]; }
  const fee = META.tree.reset; if (!back || m.jelly + back < fee) return 0;
  for (const id of ids) delete m.perks[id]; m.jelly += back - fee; return back;
}
// 스킬 해금 경로: 단계 보스(STAGES[].unlock). 해금해 주는 보스 이름(없으면 null)
export const skillBoss = id => { const i = STAGES.findIndex(S => S.unlock === id); return i < 0 ? null : { stage: i + 1, boss: STAGES[i].boss }; };
const ok = (t, o) => t && (t.eq !== undefined ? o[t.k] === t.eq : (o[t.k] || 0) >= t.gte);
// 판 정산: run = { kills, absorbed, bossKills, clear, maxChain, maxCombo, minutes, diff, fled } → 결과 요약
const rate=run=>META.diffMul[run.diff]||1;
const manaOf=run=>Math.round((run.mana||0)*rate(run));
function earnOf(m, run) {                                          // 판 전체 젤리(부작용 없음)
  const E = META.earn, mul = rate(run) * (run.fled ? E.fleeMul : 1) * (1 + mods(m).jelly) * (1 + (run.cursePt || 0) * META.curseJelly);   // 저주 점수 1당 +10%
  return Math.round((run.bonus || 0) * rate(run) * (run.fled ? E.fleeMul : 1)) + Math.round((run.kills * E.kill + run.absorbed * E.absorbed + run.bossKills * E.boss + (run.elites || 0) * E.elite + (run.clear ? E.clear : 0) + run.minutes * E.minute) * mul);
}
// (0.9) 로비로 나갈 때 중간 정산: 지금까지의 전리품만 지급하고 paid에 기록 → 끝날 때 settle은 차액만(이중 지급 없음)
export function settlePart(m, run, paid) {
  const jelly = Math.max(0, earnOf(m, run) - (paid.jelly || 0)), mana = Math.max(0, manaOf(run) - (paid.mana || 0));
  m.jelly += jelly; m.mana += mana; paid.jelly = (paid.jelly || 0) + jelly; paid.mana = (paid.mana || 0) + mana;
  for (const id of run.newSkills || []) if (!m.skills.includes(id)) m.skills.push(id);
  return { jelly, mana };
}
export function settle(m, run) {
  const P = run.paid || {}, earned = Math.max(0, earnOf(m, run) - (P.jelly || 0));
  const mana=Math.max(0,manaOf(run)-(P.mana||0));
  m.jelly+=earned;
  m.mana+=mana;
  for (const id of run.newSkills || []) if (!m.skills.includes(id)) m.skills.push(id);   // 판에서 보스를 잡아 연 스킬 = 영구
  const T = m.total; T.runs++; T.kills += run.kills; T.absorbed += run.absorbed; T.bossKills += run.bossKills; const NM = !run.mode || run.mode === "normal"; if (run.clear && NM) T.clears++;   // (0.9) 모드 판은 누적 클리어·명예에 안 셈
  run.hardBoss = run.diff === "hard" ? run.bossKills : 0;
  const got = [];
  if (run.clear && run.cursePt) for (const R of META.curseRewards) {      // 저주 점수 보상: 처음 넘겨 클리어할 때 1회
    if (run.cursePt < R.pt || (m.curseGot || []).includes(R.pt)) continue;
    (m.curseGot ||= []).push(R.pt); if (R.mana) m.mana += R.mana; if (R.skin && !m.skins.includes(R.skin)) m.skins.push(R.skin);
    (run.curseRew ||= []).push(R);
  }
  for (const A of META.achievements) {
    if (m.ach.includes(A.id) || !(ok(A.test.run, run) || ok(A.test.total, T))) continue;
    m.ach.push(A.id); got.push(A);
    const R = A.reward; if (R.jelly) m.jelly += R.jelly; if (R.skill && !m.skills.includes(R.skill)) m.skills.push(R.skill); if (R.skin && !m.skins.includes(R.skin)) m.skins.push(R.skin);
  }
  // 탐험 기록관: 난이도별 첫 클리어 → 트로피 + 보상(새 항목은 fresh에 표시 → 로비 빨간 느낌표)
  const previousWin=m.honors.includes(META.honors.find(h=>h.diff===run.diff)?.id);
  const honor = run.clear && !run.fled && NM && META.honors.find(H => H.diff === run.diff && !m.honors.includes(H.id));
  if (honor) {
    m.honors.push(honor.id); m.fresh.hall = true;
    if (honor.id === "hero" && !m.skins.includes("hero")) { m.skins.push("hero"); m.fresh.pond = true; m.fresh.skin = "hero"; }
    if (honor.id === "adventurer" && !m.hats.includes("straw")) { m.hats.push("straw"); m.fresh.pond = true; }
  }
  // (0.9) 모드 기록: 보스 러시 = 가장 빠른 클리어 · 무한 = 가장 많은 바퀴 · 오늘의 도전 = 그날 첫 판
  let rec = null; const B = m.best || (m.best = {});
  if (run.mode === "rush" && run.clear && !(B.rush <= run.t)) { B.rush = Math.round(run.t); rec = `${Math.floor(run.t / 60)}:${String(Math.floor(run.t % 60)).padStart(2, "0")}`; }
  if (run.mode === "endless" && run.loop && !(B.endless && B.endless.loop >= run.loop)) { B.endless = { loop: run.loop, t: Math.round(run.t) }; rec = `${run.loop}바퀴`; }
  if (run.mode === "daily" && run.dailyRec) { m.daily = { day: run.day, boss: run.bossKills, clear: !!run.clear, t: Math.round(run.t) }; rec = `오늘 보스 ${run.bossKills}`; }
  if(NM&&run.clear&&!run.fled&&Number.isFinite(run.t)){
    const records=B.byDifficulty??={};
    const old=records[run.diff];
    const seconds=Math.round(run.t);
    if(!old||seconds<old.best)rec=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
    records[run.diff]={clears:(old?.clears||Number(previousWin))+1,best:Math.min(old?.best??Infinity,seconds)};
  }
  const key=run.element+"."+run.diff;
  m.stamps112??=[];
  const stamp=CFG.stamps112&&NM&&run.clear&&!run.fled&&stampKeys({}).includes(key)&&!m.stamps112.includes(key);
  if(stamp){m.stamps112.push(key);m.fresh.hall=true;}
  return { stamp,prizes:collectPrizes(m),earned, mana, got, honor, curseRew: run.curseRew || [], rec };
}
export const hasHonor = (m, id) => (m.honors || []).includes(id);
export function rewardText(R) {
  return [R.jelly && `젤리 ${R.jelly}`, R.skill && `${SKILLS[R.skill].name} 해금`, R.skin && "스킨"].filter(Boolean).join(" · ");
}

// ── 마나석 ── 스킨 구매 · 기능 해금 · 교환소
export const skinPrice = k => SKINS[k] && SKINS[k].mana;                 // 마나석으로 사는 스킨(과제·명예 스킨은 없음)
export function buySkin(m, k) { const c = skinPrice(k); if (!c || m.skins.includes(k) || m.mana < c) return false; m.mana -= c; m.skins.push(k); return true; }
export function buyUnlock(m, id) { const U = MANA.unlocks.find(u => u.id === id); if (!U || m.unlocks.includes(id) || m.mana < U.cost) return false; m.mana -= U.cost; m.unlocks.push(id); if (U.skill && !m.skills.includes(U.skill)) m.skills.push(U.skill); return true; }   // 기술 해금형(내려찍기)
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;   // 기기 날짜 기준 하루
function hashStr(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
// 상점 목록: 아직 없는 상점 치장 중 최대 slots개(같은 날·같은 새로고침 횟수면 같은 목록)
export function rollShop(m, day, n = 0) {
  const pool = Object.keys(HATS).filter(k => HATS[k].mana && HATS[k].shop !== false && !m.hats.includes(k));
  let h = hashStr(day + "#" + n); const out = [];
  while (pool.length && out.length < SHOP.slots) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
  return { day, n, items: out, sold: [] };
}
export function shopToday(m) { const d = dayKey(); if (!m.shop || m.shop.day !== d) m.shop = rollShop(m, d, 0); m.shop.items = m.shop.items.filter(k => HATS[k]); return m.shop; }   // (0.903) 없어진 치장(털모자)은 목록에서 뺌
export function refreshShop(m) { if (m.mana < SHOP.refresh) return false; m.mana -= SHOP.refresh; const S = shopToday(m); m.shop = rollShop(m, S.day, S.n + 1); return true; }
export function buyHat(m, k) { const S = shopToday(m), H = HATS[k]; if (!H || !S.items.includes(k) || m.hats.includes(k) || m.mana < H.mana) return false; m.mana -= H.mana; m.hats.push(k); S.sold.push(k); return true; }
// 개발자: 모두 해금(기능·스킨·치장·업적·스킬·명예·마나석 기능)
export function unlockAll(m) {
  for (const id of Object.keys(SKILLS)) if (!m.skills.includes(id)) m.skills.push(id);
  for (const k of Object.keys(SKINS)) if (!m.skins.includes(k)) m.skins.push(k);
  for (const k of Object.keys(HATS)) if (!m.hats.includes(k)) m.hats.push(k);
  for (const A of META.achievements) if (!m.ach.includes(A.id)) m.ach.push(A.id);
  for (const H of META.honors || []) if (!m.honors.includes(H.id)) m.honors.push(H.id);
  for (const U of MANA.unlocks) if (!m.unlocks.includes(U.id)) m.unlocks.push(U.id);
  m.total.runs = Math.max(m.total.runs, 3); m.seen = ["altar", "goo", "ach"];
  m.inf = true; m.jelly = m.mana = 999999;                            // 젤리·마나석 무제한(저장할 때마다 다시 채움)
}
