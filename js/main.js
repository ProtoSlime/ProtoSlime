// 조립: 고정 틱 루프 · 화면 적응 · 픽셀 아트 DOM UI(고정 px) · 말캉 버튼(+효과음) · 팝업 · 스킬 선택창 · 프리셋 저장
import { CFG, SKILLS, SLOT_N, SKINS, DIFFS, GOO, JUICE } from "./data.js";
import { buildAtlas } from "./atlas.js";
import { createGame, step, equip, unequip, upgrade, upgradeCost, createLobby, stepLobby } from "./core.js";
import { createRenderer } from "./render.js";
import { createInput } from "./input.js";
import { installPixelUI, blobURL } from "./pixelui.js";
import * as sfx from "./sfx.js";
import { createJuice } from "./juice.js";

const $ = id => document.getElementById(id), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const cv = $("cv"), stage = $("stage"), fx = $("fx"), ov = $("ov"), ctx = cv.getContext("2d");
installPixelUI(); document.documentElement.classList.add("pxui");
const atlas = buildAtlas();
const render = createRenderer(ctx, atlas, { step: () => sfx.play("step") });
// 연출 매니저: 표현 어댑터만 넘김(Unity에선 ParticleSystem·AudioSource·UI로 교체)
const juice = createJuice({
  burst: (...a) => render.burst(...a), ring: (...a) => render.ring(...a), sound: (id, a) => sfx.play(id, a),
  number: (id, x, y, n, crit, tick) => dmgNumber(id, x, y, n, crit, tick),
  pitch: on => sfx.configure({ jitter: on ? JUICE.sound.pitch : 0, merge: on ? JUICE.sound.merge : 0 }),
});
sfx.configure({ jitter: JUICE.sound.pitch, merge: JUICE.sound.merge });
let userShake = true; try { userShake = localStorage.getItem("goo.shake") !== "0"; } catch {} juice.setUserShake(userShake);
const coarse = matchMedia("(pointer:coarse)").matches;

// ---- 화면 적응 ----
let scale = 2, VW = 320, VH = 180;
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight;
  scale = Math.max(2, Math.floor(Math.min(W, H) / CFG.view.minDots));
  VW = Math.ceil(W / scale); VH = Math.ceil(H / scale);
  cv.width = VW; cv.height = VH; cv.style.width = VW * scale + "px"; cv.style.height = VH * scale + "px";
  ctx.imageSmoothingEnabled = false;
  if (s) s.spawnR = Math.hypot(VW, VH) / 2 + 30;
}
new ResizeObserver(() => { fit(); redraw = true; }).observe(stage);
render.toWorld = (x, y) => { const o = render.toScreen(0, 0); return { x: x - o.x, y: y - o.y }; };
const toWorld = (cx, cy) => { const r = cv.getBoundingClientRect(); return render.toWorld((cx - r.left) / scale, (cy - r.top) / scale); };
const input = createInput(stage, () => sfx.unlock());
// 빈 스킬 칸 키(Space·E·엔터·좌클릭·Shift)를 누르면 그 칸을 선택한 채 슬라임 강화 창 열기(잠긴 칸은 무시)
input.ui.onSkillKey = i => {
  if (scene !== "game" || !s || s.mode !== "play" || !ov.hidden || open.length || busy) return;
  if (i < s.slotOpen && !s.slots[i]) { selSlot = i; kick(SKB[i], 0.3); openDim("slimeDim"); }
};

// ---- 아틀라스 → UI 픽셀 이미지 ----
function icon(id, k = 4) {
  const r = atlas.rects[id], c = document.createElement("canvas"); c.width = r.w * k; c.height = r.h * k;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(atlas.canvas, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return blobURL(c);
}
const ICO = Object.fromEntries(["heart", "heartE", "stone", "slime", "uiGear", "uiClose", "uiSound", "uiMute", "uiKey", "uiPhone",
  ...Object.values(SKILLS).map(k => k.icon), ...Object.keys(SKINS).filter(k => k !== "base").map(k => "slime@" + k)].map(id => [id, icon(id)]));
const skinIco = k => ICO[k === "base" ? "slime" : "slime@" + k];
const css = document.documentElement.style;
css.setProperty("--heart", `url(${ICO.heart})`); css.setProperty("--heartE", `url(${ICO.heartE})`);
$("slimeIco").src = ICO.slime; $("gearIco").src = ICO.uiGear; $("stoneIco").src = ICO.stone; $("pStoneIco").src = ICO.stone;
$$(".i-close").forEach(i => (i.src = ICO.uiClose)); $$(".i-key").forEach(i => (i.src = ICO.uiKey)); $$(".i-phone").forEach(i => (i.src = ICO.uiPhone));

// ---- 말캉 버튼: 누르면 눌린 채 · 떼면 출렁 · 길게 누르면 뽀잉 커짐 ----
const jellies = new Map();
function jelly(el, onTap, snd = "click", onLong = null) {
  const o = { el, x: 0, v: 0, target: 0, g: 0, gv: 0, gt: 0, timer: 0, long: false, sx: 0, sy: 0, moved: false, rect: null };
  el.addEventListener("pointerdown", e => {
    // 누르는 순간의 영역을 기억 + 포인터 캡처: 버튼이 찌그러지며 손가락/커서 밖으로 빠져도 떼는 순간을 놓치지 않음(탭 씹힘 방지)
    const r = el.getBoundingClientRect(); o.rect = { l: r.left - 14, t: r.top - 14, r: r.right + 14, b: r.bottom + 14 };
    try { el.setPointerCapture(e.pointerId); } catch {}
    e.stopPropagation(); sfx.unlock(); o.target = 0.2; o.v += 9; o.long = false; o.moved = false; o.sx = e.clientX; o.sy = e.clientY;
    if (snd) sfx.play(snd);
    if (onLong) o.timer = setTimeout(() => { if (o.moved) return; o.long = true; o.target = 0; o.gt = 0.32; o.gv += 6; sfx.play("boing"); navigator.vibrate?.(15);
      setTimeout(() => { o.gt = 0; onLong(); }, 220); }, 420);
  });
  el.addEventListener("pointermove", e => { if (o.target && Math.hypot(e.clientX - o.sx, e.clientY - o.sy) > (onLong ? 10 : 24)) { o.moved = true; clearTimeout(o.timer); } });   // 손떨림 허용(길게 누르기 있는 버튼만 엄격)
  const release = e => {
    clearTimeout(o.timer);
    if (o.target === 0 && !o.long) return;
    o.target = 0; o.v -= 7;
    const R = o.rect, inside = !R || (e.clientX >= R.l && e.clientX <= R.r && e.clientY >= R.t && e.clientY <= R.b);
    if (e.type === "pointerup" && !el.disabled && !o.long && !o.moved && inside) onTap?.(e);
  };
  el.addEventListener("pointerup", release); el.addEventListener("pointercancel", release);
  el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { o.v += 2.5; sfx.play("hover"); } });
  el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); o.x = 0.25; o.v = -8; sfx.play(snd || "click"); onTap?.(e); } });
  jellies.set(el, o); return o;
}
const kick = (el, a = 0.25) => { const o = jellies.get(el); if (o) { o.x = a; o.v = -6; } };
function tickJelly(dt) {
  for (const [el, o] of jellies) {
    if (!el.isConnected) { jellies.delete(el); continue; }
    o.v += (-(o.x - o.target) * 520 - o.v * 13) * dt; o.x += o.v * dt;
    o.gv += (-(o.g - o.gt) * 380 - o.gv * 12) * dt; o.g += o.gv * dt;
    if (Math.abs(o.x) + Math.abs(o.v) + Math.abs(o.g) + Math.abs(o.gv) < 2e-3 && !o.target && !o.gt) { if (el.style.transform) el.style.transform = ""; continue; }
    el.style.transform = `scale(${((1 + o.x) * (1 + o.g)).toFixed(3)},${((1 - o.x * 0.9) * (1 + o.g)).toFixed(3)})`;
  }
}

// ---- 게임 상태 · 프리셋(다음 판에도 유지) ----
let s = null, seed = (Date.now() % 100000) | 0, acc = 0, last = 0, frame = 0, open = [], selSlot = 0, redraw = true;
const loadPreset = () => { try { const p = JSON.parse(localStorage.getItem("proto.preset2")); if (Array.isArray(p) && p.length === SLOT_N) return p.map(id => (SKILLS[id] ? id : null)); } catch {} return ["dash", null, null]; };
const savePreset = () => { try { localStorage.setItem("proto.preset2", JSON.stringify(s.preset)); } catch {} };
// ---- 장면: 타이틀 → 로비 → (워프 게이트) → 전투 → (사망) → 로비/다시 ----
let scene = "title", diff = "normal", busy = false;
let skin = "base"; try { skin = SKINS[localStorage.getItem("goo.skin")] ? localStorage.getItem("goo.skin") : "base"; } catch {}
function setScene(n) { scene = n; document.body.classList.remove("scene-title", "scene-lobby", "scene-game"); document.body.classList.add("scene-" + n); }
// 원형 화면 전환: 원이 줄어들어 닫힘 → 장면 교체 → 원이 커지며 열림 (반지름은 6px 단위 계단 = 픽셀 느낌)
function iris(mid) {
  if (busy) return; busy = true; sfx.play("warp");
  const el = $("iris"), W = innerWidth, H = innerHeight, max = Math.hypot(W, H);
  const at = () => { const d = s ? render.toScreen(s.p.x, s.p.y - 4) : { x: VW / 2, y: VH / 2 }; el.style.setProperty("--ix", d.x * scale + "px"); el.style.setProperty("--iy", d.y * scale + "px"); };
  el.style.display = "block"; at();
  const run = (from, to, dur, done) => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k), r = from + (to - from) * e;
    el.style.setProperty("--ir", Math.round(r / 6) * 6 + "px"); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); };
  run(max, 0, 380, () => { closeAllDims(); mid(); redraw = true; at(); setTimeout(() => run(0, max, 420, () => { el.style.display = "none"; busy = false; }), 120); });
}
function goLobby() {
  iris(() => { ov.hidden = true; s = createLobby({ skin }); setScene("lobby"); sfx.setBgm("lobby"); acc = 0; });
}
function start() {
  redraw = true; ov.hidden = true; setScene("game"); COMBO.hidden = true; sfx.setBgm("battle");
  s = createGame(++seed, { spawnR: Math.hypot(VW, VH) / 2 + 30, preset: loadPreset(), freeStones: dev, diff, skin }); acc = 0; selSlot = 0;
  juice.reset(); buildHearts(); hud(true); pickKey = ""; drawPicker();          // 스킬 창은 미리 만들어 둠
  warmPopups();
}
// 팝업 예열: 처음 열 때의 이미지 디코딩·레이아웃 비용을 시작 직후 보이지 않게 미리 치름
let warmed = false;
function warmPopups() {
  if (!warmed) {                                                    // 스킬 칸이 열릴 때 처음 쓰는 버튼 이미지(민트·라일락·빈칸·스킬 아이콘)를 미리 디코딩 → 칸 열림 끊김 방지
    warmed = true; const w = document.createElement("div"); w.className = "warmup"; w.setAttribute("aria-hidden", "true");
    w.innerHTML = ["mint", "lilac empty", "dim locked"].map(c => `<span class="round sk ${c}"><img alt=""></span>`).join("") + Object.values(SKILLS).map(k => `<img src="${ICO[k.icon]}" alt="" style="width:44px">`).join("");
    stage.append(w); setTimeout(() => w.remove(), 1500);
  }
  const ds = ["setDim", "guideDim", "slimeDim"].map($).filter(d => d.hidden);
  ds.forEach(d => { drawSettings(); d.style.visibility = "hidden"; d.hidden = false; });
  requestAnimationFrame(() => requestAnimationFrame(() => ds.forEach(d => { if (!open.includes(d.id)) d.hidden = true; d.style.visibility = ""; })));
}
function screen(title, sub, btn) {
  ov.hidden = false; ov.classList.remove("in"); void ov.offsetWidth; ov.classList.add("in");
  ov.querySelector("h1").style.setProperty("--len", [...title].length);       // 글자 수에 맞춰 크기 → 아이폰에서도 한 줄
  ov.querySelector("h1").innerHTML = [...title].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`).join("");
  ov.querySelector("p").textContent = sub; $("go").textContent = btn;
  $("lobbyBtn").hidden = scene !== "game";
  $("kor").hidden = scene !== "title";
}
const goAction = () => { if (busy) return; if (scene === "title") goLobby(); else iris(start); };
jelly($("go"), () => setTimeout(goAction, 120));
jelly($("lobbyBtn"), () => setTimeout(goLobby, 120));
screen("ProtoSlime", ov.querySelector("p").textContent, "시작");

// ---- HUD ----
function buildHearts() { $("hearts").innerHTML = Array.from({ length: s.p.max }, (_, i) => `<i class="h${i < s.p.hp ? "" : " empty"}"><b></b><b></b></i>`).join(""); }
function heartBreak(i) {
  const h = $("hearts").children[i]; if (!h) return;
  h.classList.remove("heal"); h.classList.add("break");
  $("hearts").classList.remove("shake"); void $("hearts").offsetWidth; $("hearts").classList.add("shake");
  setTimeout(() => { h.classList.remove("break"); h.classList.add("empty"); }, 600);
}
function heartHeal(i) { const h = $("hearts").children[i]; if (!h) return; h.classList.remove("empty", "break"); void h.offsetWidth; h.classList.add("heal"); }
const bump = el => { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); };
const BASECD = { dash: [0.8, 1, 1], shot: [0.7, 0.3, 2], devour: [1, 0.6, 1], split: [1, 1, 1], glob: [1, 1, 1.2], acid: [1, 1, 0.4] };   // 표시용 쿨타임 근사
const skillCd = id => {
  if (id === "split") { const B = SKILLS.split.base, l = s.lv.split; return B.cd + B.dur * (s.branch.split === "A" ? 2 : 1) + (l >= 4 ? 3 : 0); }
  const m = BASECD[id], l = s.lv[id], br = s.branch[id]; return SKILLS[id].base.cd * (l >= 1 ? m[0] : 1) * (br === "A" ? m[1] : br === "B" ? m[2] : 1);
};
// 개발자 옵션: 강화석 무제한(∞ 표기) — localStorage 유지
let dev = false; try { dev = localStorage.getItem("goo.dev") === "1"; } catch {}
const stoneTxt = () => (s.freeStones ? "∞" : String(s.stones));
function drawDev() { $("devBtn").setAttribute("aria-pressed", dev); $("devState").textContent = dev ? "켬" : "끔"; }
jelly($("devBtn"), () => { dev = !dev; try { localStorage.setItem("goo.dev", dev ? "1" : "0"); } catch {} if (s) s.freeStones = dev; drawDev(); if (dev) sfx.play("dev"); if (s) hud(true); }, "click");
drawDev();
// 화면 흔들림 끄기(설정, 저장)
function drawShake() { $("shakeBtn").setAttribute("aria-pressed", userShake); $("shakeState").textContent = userShake ? "켬" : "끔"; }
jelly($("shakeBtn"), () => { userShake = !userShake; try { localStorage.setItem("goo.shake", userShake ? "1" : "0"); } catch {} juice.setUserShake(userShake); drawShake(); }, "click");
drawShake();
// 디버그 토스트(연출 토글 표시)
let toastT = 0;
function toast(msg) { const t = $("jtoast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 1200); }
// 웅덩이 색 게이지 HUD
$("goo").innerHTML = Object.keys(GOO.spawn).map(c => `<i data-c="${c}" style="--c:${({ red: "#ff6b8b", blue: "#5ea8ff", yellow: "#ffb02e" })[c]}"><b></b></i>`).join("");
const GOOB = [...$("goo").children];
const SKB = $$(".sk"), RES = $("res"), STONES = $("stones"), ATK = $("atk"), JOY = $("joy"), JOYK = JOY.firstElementChild;
function hud(force) {
  const st = stoneTxt(); if (force || STONES._v !== st) { STONES._v = st; STONES.textContent = st; }
  for (const g of GOOB) {                                            // 10칸 단위로 끊어 바뀔 때만 갱신
    const c = g.dataset.c, q = Math.ceil(s.goo[c]), on = s.goo[c] >= GOO.need;
    if (force || g._q !== q) { g._q = q; g.firstChild.style.width = q / GOO.max * 100 + "%"; }
    if (force || g._on !== on) { g._on = on; g.classList.toggle("on", on); }
  }
  const atk = Math.round((s.atkMul - 1) * 100), at = ATK;
  if (at.hidden !== !atk || force) at.hidden = !atk;
  if (atk && at.dataset.v != atk) { at.dataset.v = atk; at.textContent = `공격 +${atk}%`; bump(at); }
  SKB.forEach((b, i) => {
    const id = s.slots[i], locked = i >= s.slotOpen, key = `${locked}|${id}`;
    if (b.dataset.k !== key) {
      b.dataset.k = key; b.classList.toggle("locked", locked); b.classList.toggle("empty", !locked && !id);
      b.classList.toggle("mint", !locked && !!id); b.classList.toggle("dim", locked); b.classList.toggle("lilac", !locked && !id);
      const im = b.querySelector("img"); if (id) im.src = ICO[SKILLS[id].icon]; else im.removeAttribute("src");   // src=""는 iOS에서 문서 재요청·디코딩 끊김
      b.setAttribute("aria-label", locked ? `잠긴 슬롯 ${i + 1}` : id ? `${SKILLS[id].name} (슬롯 ${i + 1})` : `빈 슬롯 ${i + 1}`);
    }
    const cd = id && !locked ? Math.max(0, s.cd[id]) / skillCd(id) : 0, q = Math.ceil(Math.min(1, cd) * 24) / 24;   // 24단계로 끊어 바뀔 때만 갱신
    if (b._cd !== q) { b._cd = q; b.style.setProperty("--cd", q); }
    const ready = !!(id && !locked && cd <= 0); if (ready && b._r === false) kick(b, -0.15); b._r = ready;
    const bl = id === "devour" ? s.belly.length : 0; if (force || b._bl !== bl) { b._bl = bl; b.dataset.belly = bl || ""; }   // 뱉기 남은 수
  });
}
$$(".sk").forEach(b => {
  const i = +b.dataset.i;
  jelly(b, null, null);
  b.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (!s || !ov.hidden) return;
    if (i >= s.slotOpen) { sfx.play("locked"); kick(b, 0.35); return; }
    if (!s.slots[i]) { selSlot = i; openDim("slimeDim"); return; }
    input.ui.skillBtn[i] = true; input.ui.skillTap[i] = true;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => b.addEventListener(t, () => { input.ui.skillBtn[i] = false; }));
});

// ---- 팝업 스택 (열려 있으면 일시정지) ----
function openDim(id) {
  if (!s && id !== "setDim" && id !== "guideDim") return;
  if (id === "slimeDim" && scene !== "game") return;
  if (!open.includes(id)) open.push(id);
  $(id).hidden = false; input.ui.paused = true; sfx.play("open");
  if (id === "slimeDim") requestAnimationFrame(() => drawPicker());
  if (id === "setDim") drawSettings();
  if (id === "guideDim") selectTab(coarse ? "mo" : "pc", true);
  if (id === "skinDim") drawSkins();
  if (id === "diffDim") drawDiffs();
}
function closeAllDims() {                                          // 장면 전환 시 열린 창 모두 닫기(소리 없음)
  while (open.length) $(open.pop()).hidden = true;
  input.ui.paused = false;
}
function closeDim() {
  const id = open.pop(); if (!id) return; redraw = true;
  $(id).hidden = true; input.ui.paused = open.length > 0; sfx.play("close");
  if (id === "detailDim" && open.includes("slimeDim")) drawPicker();
}
jelly($("setBtn"), () => openDim("setDim"), "click");
jelly($("slimeBtn"), () => openDim("slimeDim"), "click");
jelly($("guideBtn"), () => openDim("guideDim"), "click");
jelly($("fleeBtn"), () => { if (scene !== "game" || busy) return; while (open.length) closeDim(); goLobby(); }, "click");   // 도망가기 → 로비
$$("[data-close]").forEach(b => jelly(b, closeDim, "click"));
$$(".dim").forEach(d => d.addEventListener("pointerdown", e => { if (e.target === d) closeDim(); }));
addEventListener("keydown", e => {
  sfx.unlock();
  if (e.repeat || busy) return;
  if (e.code === "Escape") {                                        // Esc: 창이 열려 있으면 닫기, 아니면 설정 열기
    if (open.length) closeDim(); else if (scene !== "title" && ov.hidden) { kick($("setBtn"), 0.3); openDim("setDim"); }
  }
  if (e.code === "KeyR" && scene === "game" && ov.hidden) {        // R: 슬라임 강화 창 열기/닫기
    if (open[open.length - 1] === "slimeDim") closeDim(); else if (!open.length) { kick($("slimeBtn"), 0.3); openDim("slimeDim"); }
  }
  if (scene === "game" && /^Digit[0-7]$/.test(e.code) && !open.length) { const m = juice.toggleKey(e.code.slice(5)); if (m) toast(m); return; }   // 디버그: 연출 토글
  if (e.code === "Enter" && scene === "lobby" && ov.hidden && !open.length) { kick($("startBtn"), 0.3); openDim("diffDim"); return; }   // 로비: Enter = 시작
  if ((e.code === "Enter" || e.code === "Space") && !ov.hidden && !open.length) { e.preventDefault(); kick($("go")); sfx.play("click"); setTimeout(goAction, 120); }
});

// 옷장 나무: 스킨 교체(다음 판에도 유지)
function drawSkins() {
  $("skins").innerHTML = Object.entries(SKINS).map(([k, K]) => `<button class="jelly px" data-skin="${k}" aria-pressed="${k === skin}"><img src="${skinIco(k)}" alt=""><span>${K.name}</span></button>`).join("");
  $$("[data-skin]").forEach(b => jelly(b, () => { skin = b.dataset.skin; try { localStorage.setItem("goo.skin", skin); } catch {} if (s) s.skin = skin; redraw = true; drawSkins(); kick(b, 0.4); }, "skin"));
}
// 워프 게이트: 난이도 선택 → 원형 전환 → 전투
const DCOL = { easy: "mint", normal: "butter", hard: "pink" };
function drawDiffs() {
  $("diffs").innerHTML = Object.entries(DIFFS).map(([k, D]) => `<button class="jelly px ${DCOL[k] || ""}" data-diff="${k}"><b>${D.name}</b><small>${D.desc}</small></button>`).join("");
  $$("[data-diff]").forEach(b => jelly(b, () => { diff = b.dataset.diff; closeDim(); setTimeout(() => iris(start), 80); }, "click"));
}
// 조작 가이드: PC / 모바일 탭 (기기에 맞는 쪽이 먼저 열림)
function selectTab(t, quiet) {
  $$(".tabs button").forEach(x => x.setAttribute("aria-selected", x.dataset.tab === t));
  $$("[data-pane]").forEach(p => (p.hidden = p.dataset.pane !== t));
  if (!quiet) sfx.play("tab");
}
$$(".tabs button").forEach(b => jelly(b, () => selectTab(b.dataset.tab), null));

// 설정: 음량 게이지 · 음소거 · 배경음악 3곡
function drawSettings() {
  for (const g of $$(".gauge")) {
    const k = g.dataset.k, v = sfx.getVol(k), m = sfx.isMuted(k);
    g.querySelector("i").style.width = v * 100 + "%"; g.querySelector("b").style.left = v * 100 + "%";
    g.classList.toggle("off", m); g.setAttribute("aria-valuenow", Math.round(v * 100));
    const mb = $$(`.mute[data-k=${k}]`)[0]; mb.querySelector("img").src = m || v === 0 ? ICO.uiMute : ICO.uiSound;
    mb.classList.toggle("butter", !(m || v === 0)); mb.classList.toggle("dim", m || v === 0);
  }
}
for (const g of $$(".gauge")) {
  jellies.set(g, { el: g, x: 0, v: 0, target: 0, g: 0, gv: 0, gt: 0 });
  const set = e => { const r = g.getBoundingClientRect(); sfx.setVol(g.dataset.k, (e.clientX - r.left - 12) / (r.width - 24)); drawSettings(); };
  let tickT = 0;
  g.addEventListener("pointerdown", e => { e.stopPropagation(); sfx.unlock(); g.setPointerCapture(e.pointerId); set(e); kick(g, 0.12); sfx.play("click"); });
  g.addEventListener("pointermove", e => { if (!g.hasPointerCapture(e.pointerId)) return; set(e); if (performance.now() - tickT > 70) { tickT = performance.now(); sfx.play("hover"); } });
  g.addEventListener("pointerup", () => kick(g, -0.1));
  g.addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 0.1 : e.key === "ArrowLeft" ? -0.1 : 0; if (d) { e.preventDefault(); sfx.setVol(g.dataset.k, sfx.getVol(g.dataset.k) + d); drawSettings(); kick(g, 0.1); sfx.play("hover"); } });
}
$$(".mute").forEach(b => jelly(b, () => { const k = b.dataset.k; sfx.setMuted(k, !sfx.isMuted(k)); if (sfx.getVol(k) === 0) sfx.setVol(k, 0.5); drawSettings(); }));

// ---- 스킬 선택창: 아이콘+이름만 · 탭 장착 · 슬롯으로 끌어놓기 · 길게 누르면 설명 ----
function doEquip(slot, id) {
  if (slot >= s.slotOpen) { sfx.play("locked"); return false; }
  if (equip(s, slot, id)) { savePreset(); flush(); sfx.play("equip"); return true; }
  return false;
}
function tapEquip(id) {
  const empty = s.slots.findIndex((x, i) => !x && i < s.slotOpen);
  const slot = s.slots[selSlot] == null && selSlot < s.slotOpen ? selSlot : empty >= 0 ? empty : Math.min(selSlot, s.slotOpen - 1);
  if (s.slots[slot] === id) { kick($$(".slot")[slot], 0.3); sfx.play("hover"); return; }
  doEquip(slot, id); selSlot = slot; drawPicker(); kick($$(".slot")[slot], 0.35);
}
let drag = null;
function startDrag(id, fromSlot, e) {
  drag = { id, fromSlot, el: document.createElement("div") };
  drag.el.className = "ghost"; drag.el.innerHTML = `<img src="${ICO[SKILLS[id].icon]}" alt="">`;
  document.body.append(drag.el); moveDrag(e); sfx.play("pick");
}
function moveDrag(e) {
  if (!drag) return;
  drag.el.style.left = e.clientX + "px"; drag.el.style.top = e.clientY + "px";
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".slot");
  $$(".slot").forEach(x => x.classList.toggle("drop", x === over));
}
function endDrag(e) {
  if (!drag) return;
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".slot"), d = drag; drag = null; d.el.remove();
  $$(".slot").forEach(x => x.classList.remove("drop"));
  if (over) { const i = +over.dataset.slot; if (doEquip(i, d.id)) { selSlot = i; sfx.play("drop"); } }
  else if (d.fromSlot != null) { unequip(s, d.fromSlot); savePreset(); sfx.play("drop"); }
  drawPicker();
}
function dragable(el, getId, fromSlot) {
  let st = null;
  el.addEventListener("pointerdown", e => { const id = getId(); if (!id) return; st = { x: e.clientX, y: e.clientY, id }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener("pointermove", e => {
    if (drag) { moveDrag(e); return; }
    if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10) { startDrag(st.id, fromSlot, e); st = null; }
  });
  const end = e => { st = null; if (drag) endDrag(e); };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
}
let pickKey = "";
function drawPicker(force) {
  $("pStones").textContent = stoneTxt();
  const key = s.slots.join() + "|" + s.slotOpen + "|" + selSlot;     // 바뀐 게 없으면 다시 만들지 않음(열 때 끊김 방지)
  if (!force && key === pickKey) return;
  pickKey = key;
  $("slots").innerHTML = s.slots.map((id, i) => {
    const locked = i >= s.slotOpen;
    return `<button class="jelly px ${locked ? "dim" : id ? "mint" : "lilac"} slot${i === selSlot && !locked ? " sel" : ""}" data-slot="${i}" aria-label="${locked ? "잠긴 슬롯" : "슬롯"} ${i + 1}">
      <span class="no">${i + 1}</span>${locked ? `<span class="lock"></span><span>처치 ${CFG.slotUnlock[i]}</span>` : id ? `<img src="${ICO[SKILLS[id].icon]}" alt=""><span>${SKILLS[id].name}</span>` : `<span class="emp"></span>`}</button>`;
  }).join("");
  $("tiles").innerHTML = Object.entries(SKILLS).map(([id, K]) => {
    const at = s.slots.indexOf(id);
    return `<button class="jelly px ${at >= 0 ? "butter" : ""} tile" data-id="${id}" aria-label="${K.name}"><img src="${ICO[K.icon]}" alt=""><span>${K.name}</span>${at >= 0 ? `<span class="badge">${at + 1}</span>` : ""}</button>`;
  }).join("");
  $$(".slot").forEach(b => {
    const i = +b.dataset.slot;
    jelly(b, () => { if (i >= s.slotOpen) { sfx.play("locked"); kick(b, 0.35); return; } selSlot = i; drawPicker(); }, null);
    if (i < s.slotOpen) dragable(b, () => s.slots[i], i);
  });
  $$(".tile").forEach(b => {
    const id = b.dataset.id, o = jelly(b, () => tapEquip(id), "pick", () => openDetail(id));
    dragable(b, () => (o.long ? null : id), null);
  });
}
function openDetail(id) {
  const K = SKILLS[id], l = s.lv[id], br = s.branch[id], cost = upgradeCost(s, id), can = cost != null && (s.freeStones || s.stones >= cost), at = s.slots.indexOf(id);
  const cur = l === 5 ? `${K.branch[br].name}: ${K.branch[br].desc}` : K.lv[l];
  const next = l < 4 ? `다음: ${K.lv[l + 1]}` : l === 4 ? "다음: 진화 분기 선택" : "최종 진화";
  const up = l === 4 ? Object.entries(K.branch).map(([b, B]) => `<button class="jelly px sky" data-up="${b}" ${can ? "" : "disabled"}>${B.name} ◆${cost}<small>${B.desc}</small></button>`).join("")
    : l < 5 ? `<button class="jelly px butter" data-up="" ${can ? "" : "disabled"}>강화 ◆${cost}</button>` : "";
  $("detail").innerHTML = `<h2><span class="grow">${K.name}</span><button class="jelly px pink x" data-close aria-label="닫기"><img src="${ICO.uiClose}" alt=""></button></h2>
    <div class="top"><div class="big px mint"><img src="${ICO[K.icon]}" alt=""></div><div style="display:grid;gap:6px"><span>${K.tag}</span><div class="pips">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= l ? "on" : ""}"></i>`).join("")}</div><span>Lv${l}${br ? " · " + K.branch[br].name : ""}</span></div></div>
    <p>${cur}</p><p class="next">${next}</p>
    <div class="acts">${up}${at >= 0 ? `<button class="jelly px lilac" data-un>해제 (슬롯 ${at + 1})</button>` : `<button class="jelly px mint" data-eq>장착</button>`}</div>`;
  if (!open.includes("detailDim")) { open.push("detailDim"); $("detailDim").hidden = false; }
  const big = $("detail").querySelector(".big"); jellies.set(big, { el: big, x: 0, v: 0, target: 0, g: 0.35, gv: 4, gt: 0 });
  jelly($("detail").querySelector("[data-close]"), closeDim, "click");
  $$("[data-up]", $("detail")).forEach(b => jelly(b, () => { if (upgrade(s, id, b.dataset.up || undefined)) { flush(); openDetail(id); } }, "click"));
  const eq = $("detail").querySelector("[data-eq]"); if (eq) jelly(eq, () => { tapEquip(id); openDetail(id); }, "click");
  const un = $("detail").querySelector("[data-un]"); if (un) jelly(un, () => { unequip(s, at); savePreset(); sfx.play("drop"); openDetail(id); }, "click");
}

// ---- 텍스트/데미지 팝업 (고정 px) ----
// 데미지 숫자: 같은 적에게 merge초 안에 들어간 피해는 합쳐서 하나로(화면 난잡 방지). 위로 튀었다 떨어짐, 치명타는 크게 + 노랑
const nums = new Map();
function dmgNumber(id, x, y, n, crit, tick) {
  const now = performance.now(), o = nums.get(id), merge = o && now - o.t < JUICE.debris.merge * 1000 && o.el.isConnected;
  const v = Math.round(((merge ? o.n : 0) + n) * 10) / 10; if (merge) o.el.remove();
  if (!merge && fx.childElementCount > 90) return;
  const d = render.toScreen(x, y - 8), el = document.createElement("div");
  el.className = "num" + (crit || (merge && o.crit) ? " crit" : "") + (tick ? " tick" : ""); el.textContent = v % 1 ? v.toFixed(1) : v;
  el.style.left = Math.round(d.x * scale + (Math.random() - 0.5) * 8) + "px"; el.style.top = Math.round(d.y * scale) + "px";
  fx.append(el); setTimeout(() => el.remove(), 700);
  nums.set(id, { el, n: v, t: now, crit: crit || (merge && o.crit) });
  if (nums.size > 200) nums.delete(nums.keys().next().value);
}
function pop(x, y, msg, c, cls = "") {
  if (fx.childElementCount > 80 && cls.includes("small")) return;
  const d = render.toScreen(x, y), el = document.createElement("div");
  el.className = "pop " + cls; el.textContent = msg; el.style.color = c;
  el.style.left = d.x * scale + "px"; el.style.top = d.y * scale + "px";
  fx.append(el); setTimeout(() => el.remove(), 900);
}
function flush() { if (s) { if (scene === "game" && s.ev.length) juice.handle(s.ev, s); for (const e of s.ev) handle(e); s.ev.length = 0; } }
function handle(e) {
  render.onEvent(e, s);
  switch (e.type) {
    case "text": pop(e.x, e.y, e.msg, e.c); break;
    // dmg·hit·kill의 숫자·효과음·흔들림은 JuiceManager(juice.js)에서 처리
    case "absorb": sfx.play("absorb"); bump($("goo")); break;
    case "gooOn": sfx.play("gooOn"); break;
    case "spit": sfx.play("spit"); { const i = s.slots.indexOf("devour"); if (i >= 0) kick(SKB[i], 0.3); } break;
    case "spitLand": sfx.play("bombLand"); break;
    case "dash": sfx.play("dash"); { const i = s.slots.indexOf("dash"); if (i >= 0) kick(SKB[i], 0.3); } break;
    case "shoot": case "bomb": case "devour": case "globThrow": case "split": {
      sfx.play(e.type); const i = s.slots.indexOf({ bomb: "acid", globThrow: "glob", shoot: "shot" }[e.type] || e.type); if (i >= 0) kick(SKB[i], 0.25); break; }
    case "globLand": sfx.play("globLand", e.mega); break;
    case "atkUp": sfx.play("atkUp"); pop(s.p.x, s.p.y - 22, `공격력 +${Math.round((e.mul - 1) * 100)}%`, "#ff6b8b"); break;
    case "hurt": sfx.play("hurt"); heartBreak(e.hp); break;
    case "heal": sfx.play("heal"); heartHeal(e.hp - 1); if (e.item) pop(e.x, e.y - 8, "+1", "#ff6b8b"); break;
    case "stone": sfx.play("stone"); bump(RES); kick($("slimeBtn"), 0.12); break;
    case "upgrade": sfx.play("upgrade"); kick($("slimeBtn"), 0.3); break;
    case "equip": savePreset(); break;
    case "slotOpen": sfx.play("slotOpen"); { const b = SKB[e.slot]; b.dataset.k = ""; kick(b, 0.5); } break;
    case "dead": sfx.play("dead"); setTimeout(() => screen("녹아내렸다", `${DIFFS[s.diff].name} · 처치 ${s.stats.kills} · 최대 콤보 ${s.stats.maxCombo || 0} · ${Math.floor(s.t / 60)}분 ${Math.floor(s.t % 60)}초`, "다시 하기"), 800); break;
    case "combo": if (e.n >= 3) { COMBO.hidden = false; COMBO.innerHTML = `${e.n}<small>콤보</small>`; COMBO.classList.remove("hit"); void COMBO.offsetWidth; COMBO.classList.add("hit"); } break;
    case "comboEnd": COMBO.hidden = true; break;
    case "comboMark": sfx.play("comboMark"); pop(s.p.x, s.p.y - 26, ["", "멋져요!", "굉장해요!", "미쳤다!", "전설!"][CFG.feel.comboMarks.indexOf(e.n)] || "최고!", "#ffd97a", "big"); break;
    case "multi": sfx.play("multi", e.n); pop(e.x, e.y - 14, e.n >= 5 ? `${e.n}연속 처치!` : ["", "", "", "트리플!", "쿼드라!"][e.n], "#ff6b8b", "big"); break;
    case "perfect": sfx.play("perfect"); break;
    case "reform": case "globDrop": case "dashEnd": case "wave": case "block": case "bombLand": case "boom": case "miniSpawn": case "miniDie": case "slam": case "elite": case "miss":
      sfx.play(e.type); break;
  }
}

// ---- 루프 ----
const COMBO = $("combo"), PROMPT = $("prompt"), ACT = $("actBtn");
jelly(ACT, () => interact(), "click");
jelly($("startBtn"), () => { if (scene === "lobby" && !open.length && !busy) openDim("diffDim"); }, "click");
function interact() {
  if (scene !== "lobby" || !s || !s.near || open.length || busy) return;
  if (s.near === "gate") openDim("diffDim"); else if (s.near === "wardrobe") openDim("skinDim");
}
function lobbyUI() {
  const o = s.near && s.lobby.objs.find(q => q.id === s.near);
  if (!o) { if (!PROMPT.hidden) { PROMPT.hidden = true; ACT.classList.remove("on"); } return; }
  if (PROMPT.hidden || PROMPT._id !== o.id) { PROMPT._id = o.id; $("promptTx").textContent = o.name; PROMPT.hidden = false; ACT.classList.add("on"); ACT.textContent = o.name; kick(ACT, 0.4); sfx.play("near"); }
  const d = render.toScreen(o.x, o.y + o.box[3] + 6);                                              // 오브젝트 바로 아래에 고정(정수 px)
  const L = Math.round(d.x * scale) + "px", T = Math.round(d.y * scale) + "px";
  if (PROMPT._l !== L || PROMPT._t !== T) { PROMPT._l = L; PROMPT._t = T; PROMPT.style.left = L; PROMPT.style.top = T; }
}
let cursorOff = null, steps = 0, simDt = 0;
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
  const hideCursor = !coarse && scene !== "title" && ov.hidden && !open.length;      // 인게임: 마우스 숨김
  if (hideCursor !== cursorOff) { cursorOff = hideCursor; document.body.classList.toggle("nocursor", hideCursor); }
  if (scene === "lobby" && s && s.lobby) {
    const live = !open.length && !busy;
    const inp = live ? input.read() : (input.read(), { mx: 0, my: 0, skill: [], interact: false });
    stepLobby(s, inp, dt);
    if (inp.interact) interact();
    s.ev.length = 0;
    render.draw(s, input.ui, frame++, dt, VW, VH); lobbyUI();
    const j = input.ui.joy;
    if (j) { if (!JOY._on) { JOY._on = true; JOY.style.display = "block"; JOY.style.left = j.bx + "px"; JOY.style.top = j.by + "px"; } JOYK.style.transform = `translate(${j.kx - j.bx}px,${j.ky - j.by}px)`; }
    else if (JOY._on) { JOY._on = false; JOY.style.display = "none"; }
    tickJelly(dt); requestAnimationFrame(loop); return;
  }
  const run = s && s.mode === "play" && !open.length && ov.hidden && !busy;
  if (run) {
    const c = render.toWorld(VW / 2, VH / 2); s.view = { x: c.x, y: c.y, hw: VW / 2, hh: VH / 2 };   // 자동 타겟 = 화면 안
    // 고정 스텝 60Hz: 가장 가까운 정수 스텝으로 반올림(프레임 간격 흔들림으로 0·2스텝이 번갈아 나오는 끊김 방지)
    // 히트 스톱(frozen)·슬로 모션(scale)은 JuiceManager가 결정 → 로직엔 줄어든 dt만 전달. 스톱 중 입력은 쌓아 둠
    acc = Math.min(acc + dt, CFG.tick * 4); steps = 0; simDt = 0;
    while (acc > CFG.tick * 0.5) {
      const ts = juice.timeStep(CFG.tick);
      if (!ts.frozen) { step(s, input.read(), CFG.tick * ts.scale); simDt += CFG.tick * ts.scale; }
      acc -= CFG.tick; steps++;
    }
    juice.update(dt);
  } else { input.read(); steps = 0; }
  if (s) {
    flush();
    // 60Hz 스텝이 지난 프레임만 그림(120Hz 화면에서 카메라·슬라임 어긋남 방지). 히트 스톱 중엔 simDt = 0 → 화면 정지 + 흔들림만
    if ((run && steps) || redraw) { render.draw(s, input.ui, frame++, run ? simDt : 0, VW, VH, juice.view); redraw = false; }
    if (run) hud();
  }
  else { ctx.fillStyle = "#e8d8f5"; ctx.fillRect(0, 0, VW, VH); }
  const j = input.ui.joy;
  if (j) { if (!JOY._on) { JOY._on = true; JOY.style.display = "block"; JOY.style.left = j.bx + "px"; JOY.style.top = j.by + "px"; } JOYK.style.transform = `translate(${j.kx - j.bx}px,${j.ky - j.by}px)`; }
  else if (JOY._on) { JOY._on = false; JOY.style.display = "none"; }
  tickJelly(dt);
  requestAnimationFrame(loop);
}
fit();
requestAnimationFrame(loop);
window.__goo = { get state() { return s; }, get scene() { return scene; }, start, goLobby, openDim, closeDim, interact };   // 디버그 훅
