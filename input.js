// 입력 어댑터 → { mx, my, skill:[b,b,b], interact } (Unity: New Input System으로 교체)
// PC: WASD 이동 · Space = 스킬1 · E / 엔터 / 좌클릭 = 스킬2 · Shift = 스킬3 · F = 로비 상호작용
//   (Esc = 설정, R = 슬라임 강화는 main.js에서 처리)
// 모바일: 화면 왼쪽 절반 = 원형 조이스틱(96px 고정) · 오른쪽 아래 버튼
import { CFG, ELEMENTS } from "./data.js";
const elementKeys=!CFG.switchElements?{}:Object.fromEntries(Object.entries(ELEMENTS).map(([id,k])=>["Key"+k.key,id]));
// Physical key first (Korean/Japanese layouts); fallback for browsers without KeyboardEvent.code.
export function keyCode(e) {
  if (e.code && e.code !== "Unidentified") return e.code;
  const k = e.key || "";
  if (/^[a-z]$/i.test(k)) return "Key" + k.toUpperCase();
  if (/^[0-9]$/.test(k)) return "Digit" + k;
  return ({"Esc":"Escape"," ":"Space","Spacebar":"Space","Shift":"ShiftLeft","Return":"Enter"})[k] || k;
}
export const editableKeyTarget = e => !!e.target?.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])");
export function createInput(stage, onPress) {
  const st = { holdBtn: false, joy: null, jid: null, keys: new Set(), paused: false, skillBtn: [false, false, false], skillTap: [false, false, false], eTap: false };
  const R = 48, SK = [["Space"], ["KeyE", "Enter", "NumpadEnter"], ["ShiftLeft", "ShiftRight"]];
  st.mouse = false; st.onSkillKey = null;
  const clear = () => {
    st.keys.clear(); st.mouse = false; st.skillBtn.fill(false); st.skillTap.fill(false);
    st.siteTap=null;st.eTap = false; st.holdBtn = false; st.element = null;
    st.jid = null; st.joy = null;
  };
  const pause = value => { if (st.paused !== value) { clear(); st.paused = value; } };
  const keyDown = e => {
    const code = keyCode(e);
    if (st.paused || editableKeyTarget(e) || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (!["KeyW","KeyA","KeyS","KeyD","KeyF"].includes(code) && !SK.some(c=>c.includes(code)) && !elementKeys[code]) return false;
    // A held key must not restart an action after closing a panel or returning focus.
    if (e.repeat && !st.keys.has(code)) return true;
    st.keys.add(code);
    if (!e.repeat) {
      SK.forEach((c, i) => { if (c.includes(code)) { st.skillTap[i] = true; st.onSkillKey?.(i); } });
      if (elementKeys[code]) st.element = elementKeys[code];
      if (code === "KeyF") st.eTap = true;
    }
    return true;
  };
  // 화면 고정 회전(설정): 화면 좌표 → 무대(#stage) 안 좌표. main이 rot(0·90·-90)을 정함
  st.rot = 0;
  const toLocal = (x, y) => st.rot === 90 ? { x: y, y: innerWidth - x } : st.rot === -90 ? { x: innerHeight - y, y: x } : { x, y };
  st.toLocal = toLocal;                             // 좌클릭 = 스킬2 · 빈 칸 키 → main이 강화 창 열기
  stage.addEventListener("contextmenu", e => e.preventDefault());
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest("button,.panel,.dim")) return;
    e.preventDefault(); onPress?.();
    if (e.pointerType === "mouse") { if (e.button === 0 && !st.paused) { st.mouse = true; st.skillTap[1] = true; st.onSkillKey?.(1); } return; }   // 좌클릭 = 스킬2
    const q = toLocal(e.clientX, e.clientY);
    if (!st.paused && q.x < stage.clientWidth / 2 && st.jid === null) { st.jid = e.pointerId; st.joy = { bx: q.x, by: q.y, kx: q.x, ky: q.y }; stage.setPointerCapture?.(e.pointerId); }
  });
  stage.addEventListener("pointermove", e => {
    if (e.pointerId !== st.jid || !st.joy) return;
    const j = st.joy, q = toLocal(e.clientX, e.clientY); let dx = q.x - j.bx, dy = q.y - j.by; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    j.kx = j.bx + dx; j.ky = j.by + dy;
  });
  const up = e => { if (e.pointerType === "mouse") st.mouse = false; if (e.pointerId === st.jid) { st.jid = null; st.joy = null; } };
  addEventListener("pointerup", up); addEventListener("pointercancel", up); stage.addEventListener("lostpointercapture", up);
  // iOS: 이동 + 스킬 버튼 두 손가락 중 취소가 무대 밖으로 가면 조이스틱이 눌린 채 남던 문제 → 손가락이 없으면 해제
  const clearJoy = () => { st.jid = null; st.joy = null; };
  addEventListener("touchend", e => { if (!e.touches.length) clearJoy(); }); addEventListener("touchcancel", e => { if (!e.touches.length) clearJoy(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) clear(); });
  // Key-up is captured even while a text field or button has focus.
  addEventListener("keyup", e => st.keys.delete(keyCode(e)), true);
  addEventListener("blur", clear);

  return {
    ui: st, R, clear, pause, keyDown,
    read() {
      const k = st.keys; let mx = 0, my = 0;
      if (st.joy) { mx = (st.joy.kx - st.joy.bx) / R; my = (st.joy.ky - st.joy.by) / R; if (!Number.isFinite(mx) || !Number.isFinite(my)) { mx = my = 0; clearJoy(); } }
      mx += k.has("KeyD") - k.has("KeyA");
      my += k.has("KeyS") - k.has("KeyW");
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      const skill = SK.map((c, i) => !st.paused && (st.skillTap[i] || st.skillBtn[i] || c.some(x => k.has(x)) || (i === 1 && st.mouse)));
      const interact = st.eTap && !st.paused;
      const hold = !st.paused && (k.has("KeyF") || st.holdBtn);       // 꾹 누르기(유물 상자 열기): F 또는 열기 버튼
      st.skillTap = [false, false, false]; st.eTap = false;
      const element=st.paused?null:st.element; st.element=null;
      const siteTap=st.paused?null:st.siteTap;st.siteTap=null;
      return { mx, my, skill, interact, hold, element, siteTap };
    },
  };
}
