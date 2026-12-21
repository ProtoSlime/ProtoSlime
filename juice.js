// JuiceManager: 전투 연출(히트 스톱·timeScale·번쩍임·화면 흔들림·파편·숫자·효과음)을 한 곳에서 처리.
// 로직(core.js)은 이벤트만 내보내고, 여기서 우선순위(처치 > 돌진 > 일반 타격)로 골라 연출.
// 수치·토글은 data.js의 JUICE 하나. Unity: JuiceManager(MonoBehaviour) — Time.timeScale·ParticleSystem·AudioSource 호출을 여기로 모음.
import { JUICE as J, GOO, CFG } from "./data.js";

const TOGGLES = ["hitstop", "flash", "knockback", "sound", "shake", "debris", "killFx"];
const rnd = (a, b) => a + Math.random() * (b - a);
const colOf = c => (GOO.colors[c] || GOO.colors.red).pal;          // 적 색 = 웅덩이 색 = 파편 색

// fx: 표현 어댑터 { burst(x,y,n,cols,spd,life,grav,up,size), ring(x,y,r0,max,c,life), sound(id,arg), number(id,x,y,n,crit,col), pitch(on) }
export function createJuice(fx) {
  const st = { stop: 0, slowT: 0, slowK: 1, lastHitStop: -1, lastKillStop: -1, clock: 0, shake: { a: 0, t: 0, dur: 0 }, flash: new Map(), blink: 0, userShake: true };

  const shake = ([a, dur]) => { if (!J.shake.on || !st.userShake) return; if (a >= st.shake.a * (st.shake.t / (st.shake.dur || 1))) st.shake = { a, t: dur, dur }; };
  const stop = sec => { if (!J.hitstop.on) return; st.stop = Math.min(J.hitstop.max, Math.max(st.stop, sec)); };   // 중첩 금지: 더 긴 쪽만, 최대 max
  const slow = ({ t, k }) => { if (!J.killFx.on || !t) return; st.slowT = Math.max(st.slowT, t); st.slowK = Math.min(k, st.slowT > 0 ? st.slowK : 1); };
  const debris = (x, y, col, n) => { if (!J.debris.on) return; const D = J.debris; fx.burst(x, y, n ?? Math.round(rnd(D.n[0], D.n[1])), colOf(col), D.speed, D.life, 120, 20, D.size); };

  // 한 프레임 이벤트 묶음 처리
  function handle(evs, s) {
    let tier = 0, top = null;
    for (const e of evs) {
      const t = e.type === "kill" ? J.priority.kill : e.type === "hit" ? J.priority.dash : e.type === "dmg" && e.src !== "dash" && !TICK[e.src] ? J.priority.hit : 0;
      if (t > tier) { tier = t; top = e; }
      if (e.type === "dmg") {
        if (J.flash.on && !TICK[e.src]) st.flash.set(e.id, J.flash.dur);
        if (J.debris.on) fx.number(e.id, e.x, e.y, e.n, e.src === "crit", TICK[e.src]);
      }
      else if (e.type === "hurt") { shake(J.shake.hurt); st.blink = J.flash.blinks * 2 * J.flash.blinkStep; }
      else if (e.type === "perfect") slow(J.killFx.perfect);
      else if (e.type === "multi"&&!CFG.combat109) slow(J.killFx.multi);
      else if (e.type === "oreHit") { stop(0.045); shake([2, 0.1]); fx.sound("mine"); }      // 채굴: 짧은 멈춤 + 흔들림 + '깡'
      else if (e.type === "oreBreak") { stop(0.07); shake([3, 0.18]); fx.sound("mineBreak"); }
      else if (e.type === "dead") shake(J.shake.dead);
      else if (e.type === "bossLand") shake(J.shake.boss);
      else if (e.type === "bossSlam") shake(J.shake.bossSlam);
      else if (e.type === "fx" && e.big) { shake(J.shake.big); if (e.k === "doom" || e.k === "giantGoo" || e.k === "giantAcid") stop(0.06); }   // 스킬 대폭발
      else if (e.type === "slam") { shake(e.big ? J.shake.big : [2, 0.12]); stop(e.big ? 0.05 : 0.03); }   // 내려찍기 착지: 묵직한 멈춤
      else if (BIG[e.type] && (e.type !== "globLand" || e.mega)) shake(J.shake.big);
    }
    if (!top) return;
    // 우선순위 최상위 1건만: 스톱·소리·흔들림·파편 (낮은 단계는 생략)
    if (tier === J.priority.kill) {
      if (!top.boss && (!CFG.combat109||top.elite) && (top.elite || !J.hitstop.noStop[top.src]) && st.clock - st.lastKillStop >= J.hitstop.killGap) { stop(J.hitstop.kill); st.lastKillStop = st.clock; }   // 광역 처치·연속 처치엔 스톱 생략
      fx.sound(top.elite ? "killBig" : "kill"); debris(top.x, top.y, top.col);
      if (J.killFx.on && (CFG.killRings || top.boss)) fx.ring(top.x, top.y, 3, top.elite ? J.killFx.ringBig : J.killFx.ring, 12, top.elite ? 0.45 : 0.25);
      if (top.boss) { slow(J.killFx.bossDie); shake(J.shake.boss); }   // (0.42) 보스 처치: 히트 스톱 없이 짧은 슬로만(0.8초 25% → 0.35초 55%, 멈춘 듯한 렉 느낌 제거)
      else if (top.elite) { slow(J.killFx.slow); shake(J.shake.elite); } else shake(J.shake.kill);
    } else if (tier === J.priority.dash) {
      stop(J.hitstop.dash); fx.sound("hit"); if (top.counter) fx.sound("counter"); shake(J.shake.dash);
      const tgt = s.en.find(q => q.id === top.id); debris(top.x, top.y, tgt ? tgt.col : "red", 5);
    } else {
      if (st.clock - st.lastHitStop >= J.hitstop.hitGap) { stop(J.hitstop.hit); st.lastHitStop = st.clock; }   // 연사 시 계속 멈추지 않게
      fx.sound("hitSoft"); debris(top.x, top.y, top.col, J.debris.n[0]);
    }
  }
  // 실시간 dt로 연출 타이머 진행(히트 스톱 중에도 흔들림·번쩍임은 흐름)
  function update(dt) {
    st.clock += dt;
    if (st.shake.t > 0) st.shake.t -= dt;
    if (st.blink > 0) st.blink -= dt;
    for (const [id, t] of st.flash) t - dt <= 0 ? st.flash.delete(id) : st.flash.set(id, t - dt);
  }
  // 고정 스텝 1칸 소비: { frozen, scale } — 히트 스톱 중이면 frozen, 슬로 모션이면 scale < 1. UI 입력은 영향 없음
  function timeStep(tick) {
    if (st.stop > 0) { st.stop -= tick; return { frozen: true, scale: 0 }; }
    if (st.slowT > 0) { st.slowT -= tick; return { frozen: false, scale: st.slowK }; }
    st.slowK = 1; return { frozen: false, scale: 1 };
  }
  // 렌더가 읽는 값
  const view = {
    shake() { if (st.shake.t <= 0) return { x: 0, y: 0 }; const a = Math.max(1, Math.round(st.shake.a * st.shake.t / st.shake.dur)); return { x: Math.round(rnd(-a, a)), y: Math.round(rnd(-a, a)) }; },   // 정수 픽셀만
    flash: id => st.flash.has(id),
    hidden() { if (st.blink <= 0) return false; const total = J.flash.blinks * 2 * J.flash.blinkStep; return Math.floor((total - st.blink) / J.flash.blinkStep) % 2 === 0; },   // 피격 2회 깜빡임
    blinking: () => st.blink > 0,
  };
  // 디버그: 키 1~7로 항목 토글, 0 = 전부 켜기
  const defaults=TOGGLES.map(n=>J[n].on);
  function restoreToggles(){
    TOGGLES.forEach((n,i)=>J[n].on=defaults[i]);
    fx.pitch(J.sound.on);
    reset();
  }
  function toggleKey(k) {
    if (k === "0") { TOGGLES.forEach(n => (J[n].on = n !== "hitstop")); fx.pitch(true); return "연출 전부 켬"; }
    const n = TOGGLES.find(n => J[n].key === k); if (!n) return null;
    J[n].on = !J[n].on; if (n === "sound") fx.pitch(J.sound.on);
    if (!J[n].on) { if (n === "hitstop") st.stop = 0; if (n === "killFx") st.slowT = 0; if (n === "shake") st.shake.t = 0; if (n === "flash") { st.flash.clear(); st.blink = 0; } }
    return `${J[n].key}. ${J[n].name} ${J[n].on ? "켬" : "끔"}`;
  }
  const reset = () => { st.stop = 0; st.slowT = 0; st.slowK = 1; st.shake.t = 0; st.flash.clear(); st.blink = 0; };
  const setUserShake = on => { st.userShake = on; if (!on) st.shake.t = 0; };
  return { handle, update, timeStep, view, restoreToggles, toggleKey, reset, setUserShake, get frozen() { return st.stop > 0; } };
}
const TICK = { grove: 1, pool: 1, aura: 1, burn: 1 };                         // 지속 피해: 번쩍임·스톱 없음, 작은 숫자
const BIG = { globLand: 1, bombLand: 0 };
