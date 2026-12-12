// 입력 어댑터 → { mx, my, skill:[b,b,b], interact } (Unity: New Input System으로 교체)
// PC(키보드 전용, 마우스 조작 없음): WASD 이동 · Space = 스킬1 · R = 스킬2 · Shift = 스킬3 · E = 상호작용
//   (Esc = 설정, F = 슬라임 강화는 main.js에서 처리)
// 모바일: 화면 왼쪽 절반 = 원형 조이스틱(96px 고정) · 오른쪽 아래 버튼
export function createInput(stage, onPress) {
  const st = { joy: null, jid: null, keys: new Set(), paused: false, skillBtn: [false, false, false], skillTap: [false, false, false], eTap: false };
  const R = 48, SK = [["Space"], ["KeyR"], ["ShiftLeft", "ShiftRight"]];
  stage.addEventListener("contextmenu", e => e.preventDefault());
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest("button,.panel,.dim")) return;
    e.preventDefault(); onPress?.();
    if (e.pointerType === "mouse") return;                          // 인게임 마우스 조작 없음
    if (e.clientX < innerWidth / 2 && st.jid === null) { st.jid = e.pointerId; st.joy = { bx: e.clientX, by: e.clientY, kx: e.clientX, ky: e.clientY }; stage.setPointerCapture?.(e.pointerId); }
  });
  stage.addEventListener("pointermove", e => {
    if (e.pointerId !== st.jid) return;
    const j = st.joy; let dx = e.clientX - j.bx, dy = e.clientY - j.by; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    j.kx = j.bx + dx; j.ky = j.by + dy;
  });
  const up = e => { if (e.pointerId === st.jid) { st.jid = null; st.joy = null; } };
  addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  addEventListener("keydown", e => {
    if (e.code === "Space") e.preventDefault();
    if (st.paused) return;
    st.keys.add(e.code);
    if (e.repeat) return;
    SK.forEach((c, i) => { if (c.includes(e.code)) st.skillTap[i] = true; });
    if (e.code === "KeyE") st.eTap = true;
  });
  addEventListener("keyup", e => st.keys.delete(e.code));
  addEventListener("blur", () => st.keys.clear());

  return {
    ui: st, R,
    read() {
      const k = st.keys; let mx = 0, my = 0;
      if (st.joy) { mx = (st.joy.kx - st.joy.bx) / R; my = (st.joy.ky - st.joy.by) / R; }
      mx += k.has("KeyD") - k.has("KeyA");
      my += k.has("KeyS") - k.has("KeyW");
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      const skill = SK.map((c, i) => !st.paused && (st.skillTap[i] || st.skillBtn[i] || c.some(x => k.has(x))));
      const interact = st.eTap && !st.paused;
      st.skillTap = [false, false, false]; st.eTap = false;
      return { mx, my, skill, interact };
    },
  };
}
