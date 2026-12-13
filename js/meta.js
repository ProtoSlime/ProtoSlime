// 판 밖 성장 로직(순수 함수, 저장은 main.js). 데이터는 data.js의 META. Unity: MetaProgress(C#) + SaveData(JSON)
import { META, SKILLS, STAGES } from "./data.js";

export function newMeta() {
  return { jelly: 0, skills: [...META.startSkills], perks: {}, ach: [], skins: [], honors: [], hats: [], fresh: {}, total: { runs: 0, kills: 0, absorbed: 0, clears: 0, bossKills: 0 } };
}
export function loadMeta(raw) {                                    // 저장본 + 새 필드 보충(버전이 올라도 깨지지 않게)
  const m = newMeta(); if (!raw) return m;
  try { const o = JSON.parse(raw); Object.assign(m, o); m.total = { ...newMeta().total, ...(o.total || {}) }; } catch {}
  for (const k of ["honors", "hats"]) if (!Array.isArray(m[k])) m[k] = []; if (!m.fresh) m.fresh = {};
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
  m.jelly += earned;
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
