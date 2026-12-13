// 판 밖 성장 로직(순수 함수, 저장은 main.js). 데이터는 data.js의 META. Unity: MetaProgress(C#) + SaveData(JSON)
import { META, SKILLS, STAGES, SKINS, HATS, SHOP, MANA } from "./data.js";

export function newMeta() {
  return { jelly: 0, mana: 0, unlocks: [], shop: null, skills: [...META.startSkills], perks: {}, ach: [], skins: [], honors: [], hats: [], fresh: {}, total: { runs: 0, kills: 0, absorbed: 0, clears: 0, bossKills: 0 } };
}
export function loadMeta(raw) {                                    // 저장본 + 새 필드 보충(버전이 올라도 깨지지 않게)
  const m = newMeta(); if (!raw) return m;
  try { const o = JSON.parse(raw); Object.assign(m, o); m.total = { ...newMeta().total, ...(o.total || {}) }; } catch {}
  for (const k of ["honors", "hats", "unlocks"]) if (!Array.isArray(m[k])) m[k] = []; if (!m.fresh) m.fresh = {}; if (typeof m.mana !== "number") m.mana = 0;
  for (const id of META.startSkills) if (!m.skills.includes(id)) m.skills.push(id);
  return m;
}
export const skillOpen = (m, id) => m.skills.includes(id);
export const skinOpen = (m, k) => !META.lockedSkins.includes(k) || m.skins.includes(k);
export const perkLv = (m, id) => m.perks[id] || 0;
export const perkCost = (m, P) => P.cost[perkLv(m, P.id)];        // 최대면 undefined

// 판 시작에 넘길 보정값
export function mods(m) {
  const o = { hp: 0, atk: 0, spd: 0, stones: 0, goo: 0, magnet: 0, luck: 0, boss: 0, jelly: 0, revive: 0, dash: 0 };
  for (const P of META.perks) for (const k in P.mod) o[k] += P.mod[k] * perkLv(m, P.id);
  return o;
}
export function buyPerk(m, id) {
  const P = META.perks.find(P => P.id === id), c = P && perkCost(m, P);
  if (c == null || m.jelly < c) return false;
  m.jelly -= c; m.perks[id] = perkLv(m, id) + 1; return true;
}
// 스킬 해금 경로: 단계 보스(STAGES[].unlock). 해금해 주는 보스 이름(없으면 null)
export const skillBoss = id => { const i = STAGES.findIndex(S => S.unlock === id); return i < 0 ? null : { stage: i + 1, boss: STAGES[i].boss }; };
const ok = (t, o) => t && (t.eq !== undefined ? o[t.k] === t.eq : (o[t.k] || 0) >= t.gte);
// 판 정산: run = { kills, absorbed, bossKills, clear, maxChain, maxCombo, minutes, diff, fled } → 결과 요약
export function settle(m, run) {
  const E = META.earn, mul = (META.diffMul[run.diff] || 1) * (run.fled ? E.fleeMul : 1) * (1 + mods(m).jelly);
  const earned = Math.round((run.kills * E.kill + run.absorbed * E.absorbed + run.bossKills * E.boss + (run.elites || 0) * E.elite + (run.clear ? E.clear : 0) + run.minutes * E.minute) * mul);
  m.jelly += earned; m.mana += run.mana || 0;                       // 마나석: 주운 만큼 그대로 보관(도망가도 유지)
  for (const id of run.newSkills || []) if (!m.skills.includes(id)) m.skills.push(id);   // 판에서 보스를 잡아 연 스킬 = 영구
  const T = m.total; T.runs++; T.kills += run.kills; T.absorbed += run.absorbed; T.bossKills += run.bossKills; if (run.clear) T.clears++;
  run.hardBoss = run.diff === "hard" ? run.bossKills : 0;
  const got = [];
  for (const A of META.achievements) {
    if (m.ach.includes(A.id) || !(ok(A.test.run, run) || ok(A.test.total, T))) continue;
    m.ach.push(A.id); got.push(A);
    const R = A.reward; if (R.jelly) m.jelly += R.jelly; if (R.skill && !m.skills.includes(R.skill)) m.skills.push(R.skill); if (R.skin && !m.skins.includes(R.skin)) m.skins.push(R.skin);
  }
  // 명예의 전당: 난이도별 첫 클리어 → 트로피 + 보상(새 항목은 fresh에 표시 → 로비 빨간 느낌표)
  const honor = run.clear && !run.fled && META.honors.find(H => H.diff === run.diff && !m.honors.includes(H.id));
  if (honor) {
    m.honors.push(honor.id); m.fresh.hall = true;
    if (honor.id === "hero" && !m.skins.includes("hero")) { m.skins.push("hero"); m.fresh.pond = true; m.fresh.skin = "hero"; }
    if (honor.id === "adventurer" && !m.hats.includes("straw")) { m.hats.push("straw"); m.fresh.pond = true; }
  }
  return { earned, got, honor };
}
export const hasHonor = (m, id) => (m.honors || []).includes(id);
export function rewardText(R) {
  return [R.jelly && `젤리 ${R.jelly}`, R.skill && `${SKILLS[R.skill].name} 해금`, R.skin && "스킨"].filter(Boolean).join(" · ");
}

// ── 마나석 ── 스킨 구매 · 기능 해금 · 떠돌이 상인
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
export function shopToday(m) { const d = dayKey(); if (!m.shop || m.shop.day !== d) m.shop = rollShop(m, d, 0); return m.shop; }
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
