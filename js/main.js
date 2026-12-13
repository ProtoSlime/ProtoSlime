// 조립: 고정 틱 루프 · 화면 적응 · 픽셀 아트 DOM UI(고정 px) · 말캉 버튼(+효과음) · 팝업 · 스킬 선택창 · 프리셋 저장
import { CFG, SKILLS, SLOT_N, SKINS, DIFFS, GOO, JUICE, STAGES, ENEMIES, META, CARDS, HATS, UPDATE, SHOP, MANA, PALETTE as PAL } from "./data.js";
import { loadMeta, mods, settle, buyPerk, skillBoss, skillOpen, skinOpen, perkLv, perkCost, rewardText, hasHonor, skinPrice, buySkin, buyUnlock, shopToday, refreshShop, buyHat, dayKey, unlockAll } from "./meta.js";
import { buildAtlas } from "./atlas.js";
import { createGame, step, equip, unequip, upgrade, upgradeCost, skillMax, createLobby, stepLobby, canUse, pickCard, cardCost, gooNeed, lobbyRoom } from "./core.js";
import { createRenderer } from "./render.js";
import { createInput } from "./input.js";
import { installPixelUI, blobURL } from "./pixelui.js";
import * as sfx from "./sfx.js";
import { createJuice } from "./juice.js";
import { installI18n, setLang, getLang, LANGS, tr } from "./i18n.js";

const $ = id => document.getElementById(id), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const cv = $("cv"), stage = $("stage"), fx = $("fx"), ov = $("ov"), ctx = cv.getContext("2d", { alpha: false });   // 불투명 캔버스 = 합성 가벼움(60프레임 안정화)
installPixelUI(); document.documentElement.classList.add("pxui");
const atlas = buildAtlas();
// 60프레임 안정화: 프레임 간격 평균이 3초 넘게 19ms를 넘으면 저사양 모드(간접 조명·파티클·숫자 줄임)로 자동 전환
let lowFx = false, fpsEma = 16.7, slowT = 0;
function fpsWatch(dt) {
  if (lowFx || document.hidden || dt > 0.25) return;
  fpsEma += (dt * 1000 - fpsEma) * 0.05;
  slowT = fpsEma > 19 ? slowT + dt : Math.max(0, slowT - dt * 0.5);
  if (slowT > 3) { lowFx = true; (window.__logErr || (() => {}))(`정보: 저사양 모드 자동 전환(평균 ${fpsEma.toFixed(1)}ms)`); }
}
const render = createRenderer(ctx, atlas, { step: () => sfx.play("step"), lowFx: () => lowFx });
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
  if (s && !s.lobby) s.spawnR = Math.hypot(VW, VH) / 2 + 30;
  if (s && s.lobby) {                                               // 로비: 세로/가로가 바뀌면 방 배치도 교체(위치는 비율로 옮김)
    const L = lobbyRoom(VH > VW, lobbyHide());
    if ((L.base || L) !== (s.lobby.base || s.lobby)) { const o = s.lobby; s.p.x = s.p.x / o.w * L.w; s.p.y = s.p.y / o.h * L.h; s.lobby = L; s.near = null; }
  }
}
new ResizeObserver(() => { fit(); redraw = true; }).observe(stage);
render.toWorld = (x, y) => { const o = render.toScreen(0, 0); return { x: x - o.x, y: y - o.y }; };
const toWorld = (cx, cy) => { const r = cv.getBoundingClientRect(); return render.toWorld((cx - r.left) / scale, (cy - r.top) / scale); };
const input = createInput(stage, () => sfx.unlock());
const toLocal = (x, y) => input.ui.toLocal(x, y);                   // 화면 좌표 → 무대 좌표(회전 고정 대응)
// ---- 화면 방향: 자동 · 가로 고정 · 세로 고정(폰 방향과 다르면 무대를 90° 돌려 그림) 저장: goo.orient ----
let orient = "auto"; try { orient = localStorage.getItem("goo.orient") || "auto"; } catch {}
const ORIENT = { auto: "자동", land: "가로 고정", port: "세로 고정" };
// 회전 고정 크기: innerWidth/Height 대신 '자동'과 같은 고정(fixed inset:0) 측정 상자 크기를 사용 → 주소창·안전 영역 변화에도 항상 꽉 찬 화면
const VPM = document.body.appendChild(Object.assign(document.createElement("div"), { id: "vpm" }));
VPM.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1";
function applyOrient() {
  const R = VPM.getBoundingClientRect(), W = Math.ceil(R.width) || innerWidth, H = Math.ceil(R.height) || innerHeight, portrait = H > W;   // 올림: 회전 고정 시 오른쪽 얇은 빈 줄 방지
  document.documentElement.style.setProperty("--ui", String(Math.max(0.75, Math.min(1.25, Math.round(Math.min(W, H) / 480 * 8) / 8))));   // 인터페이스 배율(화면이 작으면 작게, 크면 크게)
  const rot = orient === "land" && portrait ? 90 : orient === "port" && !portrait ? -90 : 0;
  input.ui.rot = rot;
  document.body.classList.toggle("rot", !!rot); document.body.classList.toggle("rot90", rot === 90); document.body.classList.toggle("rotm90", rot === -90);
  Object.assign(stage.style, rot ? { width: H + "px", height: W + "px", transform: rot === 90 ? `translateX(${W}px) rotate(90deg)` : `translateY(${H}px) rotate(-90deg)` } : { width: "", height: "", transform: "" });
}
addEventListener("resize", applyOrient); new ResizeObserver(applyOrient).observe(VPM); visualViewport?.addEventListener("resize", applyOrient); applyOrient();
// 진짜 전체화면: 첫 터치 때 전체화면 요청(안드로이드 등 지원 기기) + 가로 고정이면 기기 방향 잠금(되면 CSS 회전 없이 가로) — iOS 사파리는 미지원이라 위 측정 상자로 꽉 채움
function goFull() {
  const d = document.documentElement, rq = d.requestFullscreen || d.webkitRequestFullscreen;
  if (!coarse || !rq || document.fullscreenElement || document.webkitFullscreenElement) return;
  try { const pr = rq.call(d, { navigationUI: "hide" }); (pr && pr.then ? pr : Promise.resolve()).then(() => { if (orient !== "auto" && screen.orientation?.lock) screen.orientation.lock(orient === "land" ? "landscape" : "portrait").catch(() => {}); setTimeout(applyOrient, 300); }).catch(() => {}); } catch {}
}
addEventListener("pointerup", goFull, { passive: true });
// iOS: 주소창이 접히거나 문서가 살짝 밀리면 고정 요소의 터치 위치와 그림이 어긋남 → 문서를 항상 맨 위로
const pin0 = () => { if (scrollX || scrollY) scrollTo(0, 0); };
addEventListener("scroll", pin0, { passive: true }); visualViewport?.addEventListener("resize", pin0); visualViewport?.addEventListener("scroll", pin0);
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
  "heartT", "mana", "uiGlobe", "icoSpd", "icoAtk", "uiArrow", "phoneV", "phoneH", "slimeUp", "uiPause", "icoCd", ...Object.keys(HATS).map(k => "hat_" + k), "drop@red", "drop@blue", "drop@yellow", "drop@wild",
  ...Object.values(SKILLS).map(k => k.icon), ...Object.keys(SKINS).filter(k => k !== "base").map(k => "slime@" + k)].map(id => [id, icon(id)]));
const trophyIco = (a, b, got) => {                                     // 슬라임 모양 트로피(픽셀, 팔레트 색)
  const G = ["..1111..", ".1aabb1.", "1abbbbb1", "1b1bb1b1", "1bbbbbb1", ".111111.", "..1771..", "...77...", "..1771..", ".111111."];
  const c = document.createElement("canvas"); c.width = 8; c.height = 10; const g = c.getContext("2d");
  G.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === ".") return; g.fillStyle = PAL[ch === "a" ? (got ? a : 13) : ch === "b" ? (got ? b : 15) : ch === "7" ? (got ? 7 : 15) : 1]; g.fillRect(x, y, 1, 1); }));
  const k = document.createElement("canvas"); k.width = 32; k.height = 40; const q = k.getContext("2d"); q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, 32, 40); return blobURL(k);
};
const skinIco = k => ICO[k === "base" ? "slime" : "slime@" + k];
const css = document.documentElement.style;
{ const d = (c, n = 2) => { const k = document.createElement("canvas"); k.width = k.height = n; const g = k.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); return `url(${blobURL(k)})`; };
  css.setProperty("--dith", d("#7a64a8")); css.setProperty("--dithInk", d("#3b2d4f")); }   // 반투명 대신 체크무늬(도트) 어둡게
css.setProperty("--heart", `url(${ICO.heart})`); css.setProperty("--heartE", `url(${ICO.heartE})`); css.setProperty("--heartT", `url(${ICO.heartT})`); css.setProperty("--mana", `url(${ICO.mana})`);
$("slimeIco").src = ICO.slimeUp; $("gearIco").src = ICO.uiGear; $("stoneIco").src = ICO.stone; $("pStoneIco").src = ICO.stone;
$$(".i-globe").forEach(i => (i.src = ICO.uiGlobe)); $$(".i-close").forEach(i => (i.src = ICO.uiClose)); $$(".i-key").forEach(i => (i.src = ICO.uiKey)); $$(".i-phone").forEach(i => (i.src = ICO.uiPhone));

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
    if (Math.abs(o.x) + Math.abs(o.v) + Math.abs(o.g) + Math.abs(o.gv) < 2e-3 && !o.target && !o.gt) { if (el.style.transform) { el.style.transform = ""; el.style.willChange = ""; } continue; }
    if (!el.style.willChange) el.style.willChange = "transform";   // 움직이는 동안만 레이어(원래 크기로 그린 뒤 늘림 → 테두리 유지)
    const sx = Math.max(0.94, (1 + o.x) * (1 + o.g)), sy = Math.max(0.94, (1 - o.x * 0.9) * (1 + o.g));   // 0.94보다 작게 줄이지 않음(테두리 1도트가 사라지는 것 방지)
    el.style.transform = `scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  }
}

// ---- 게임 상태 · 프리셋(다음 판에도 유지) ----
let s = null, seed = (Date.now() % 100000) | 0, acc = 0, last = 0, frame = 0, open = [], selSlot = 0, redraw = true;
// 시작 기술: 로비(워프 게이트)에서 판마다 하나만 고름. 저장: proto.start
let startSkill = "dash"; try { startSkill = SKILLS[localStorage.getItem("proto.start")] ? localStorage.getItem("proto.start") : "dash"; } catch {}
// ---- 장면: 타이틀 → 로비 → (워프 게이트) → 전투 → (사망) → 로비/다시 ----
let scene = "title", diff = "normal", busy = false;
const bannerQ = []; let tipQ = null;                                // 알림 대기열(겹침 방지)
let skin = "base"; try { skin = SKINS[localStorage.getItem("goo.skin")] ? localStorage.getItem("goo.skin") : "base"; } catch {}
let hat = null; try { hat = HATS[localStorage.getItem("goo.hat")] ? localStorage.getItem("goo.hat") : null; } catch {}
const hatOk = (k, sk) => !!HATS[k] && (!HATS[k].only || HATS[k].only.includes(sk));
const hatOn = () => (hat && hatOk(hat, skin) ? hat : null);   // 스킨에 맞지 않는 모자는 안 씀
const SCENE_BG = { title: "#3b2d4f", lobby: "#163d2c", game: "#5bbd3c" };   // 화면 밖(주소창·홈 바 아래 등)이 보여도 흰 면 대신 장면 색
function setScene(n) { scene = n; document.documentElement.style.background = document.body.style.background = SCENE_BG[n] || "#3b2d4f"; bannerQ.length = 0; tipQ = null; document.body.classList.remove("boss"); document.body.classList.remove("scene-title", "scene-lobby", "scene-game"); document.body.classList.add("scene-" + n); $("gearIco").src = n === "game" ? ICO.uiPause : ICO.uiGear; }
// 원형 화면 전환: 원이 줄어들어 닫힘 → 장면 교체 → 원이 커지며 열림 (반지름은 6px 단위 계단 = 픽셀 느낌)
function iris(mid) {                                                 // 원형 전환: 화면 도트 해상도 캔버스에 계단진 원을 그림(픽셀 원칙, 부드러운 마스크 대신)
  if (busy) return; busy = true; sfx.play("warp");
  const el = $("iris"), g = el.getContext("2d");
  let cx = VW / 2, cy = VH / 2;
  const at = () => { const d = s ? render.toScreen(s.p.x, s.p.y - 4) : { x: VW / 2, y: VH / 2 }; cx = Math.round(d.x); cy = Math.round(d.y); };
  const draw = r => {
    if (el.width !== VW || el.height !== VH) { el.width = VW; el.height = VH; el.style.width = VW * scale + "px"; el.style.height = VH * scale + "px"; }
    g.fillStyle = "#3b2d4f"; g.fillRect(0, 0, VW, VH);
    for (let y = Math.max(0, cy - r); y <= Math.min(VH - 1, cy + r); y++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - (y - cy) ** 2))); g.clearRect(cx - w, y, w * 2 + 1, 1); }
  };
  const max = Math.ceil(Math.hypot(VW, VH));
  el.style.display = "block"; at();
  const run = (from, to, dur, done) => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k);
    draw(Math.round((from + (to - from) * e) / 3) * 3); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); };
  run(max, 0, 380, () => { closeAllDims(); mid(); redraw = true; at(); setTimeout(() => run(0, max, 420, () => { el.style.display = "none"; busy = false; }), 120); });
}
// 처음 3판은 하나씩: 1판 = 기본(돌진·카드) · 2판부터 웅덩이 색·점액 제단 · 3판부터 도전 과제 · 시작 기술 고르기(해금 2개 이상)
const feats = () => { const r = meta.total.runs; return { goo: r >= 1, altar: r >= 1, ach: r >= 2 }; };
const lobbyHide = () => [];                                         // 로비 필수 4종(연못·게이트·제단·전당)은 항상 보임
const FEAT_MSG = { altar: ["점액 제단이 열렸어요!", "젤리로 영구 강화 · 로비 오른쪽"], goo: ["웅덩이 색이 열렸어요!", "같은 색을 모으면 모든 공격에 효과"], ach: ["도전 과제가 열렸어요!", "점액 제단에서 확인"] };
function featNews() {                                                // 새로 열린 기능을 로비에서 한 번 알림
  const f = feats(), seen = meta.seen || (meta.seen = []), n = Object.keys(FEAT_MSG).find(k => f[k] && !seen.includes(k));
  if (!n) return; seen.push(n); saveMeta(); setTimeout(() => { banner(FEAT_MSG[n][0], FEAT_MSG[n][1]); sfx.play("slotOpen"); }, 700);
}
const lobbyFlags = () => ({ pond: !!meta.fresh.pond, hall: !!meta.fresh.hall, honors: [...meta.honors], shop: meta.total.runs > 0 && meta.shopSeen !== dayKey() });   // 로비 그림용: 새 항목 느낌표 · 트로피
function goLobby() {
  iris(() => { ov.hidden = true; s = createLobby({ skin, hat: hatOn(), flags: lobbyFlags(), portrait: VH > VW, hide: lobbyHide() }); setScene("lobby"); sfx.setBgm("lobby"); acc = 0; if (!updNews()) featNews(); });   // 업데이트 공지 뜨면 기능 알림은 다음 로비로(겹침 금지)
}
function start() {
  redraw = true; ov.hidden = true; setScene("game"); COMBO.hidden = true; sfx.setBgm("battle");
  if (!meta.skills.includes(startSkill)) startSkill = "dash";
  s = createGame(++seed, { spawnR: Math.hypot(VW, VH) / 2 + 30, preset: [startSkill, null, null], freeStones: dev, diff, skin, hat: hatOn(), knight: hasHonor(meta, "knight"), unlocked: [startSkill], owned: [...meta.skills], mods: mods(meta), features: feats(), unlocks: [...meta.unlocks] });
  document.body.classList.toggle("nogoo", !s.feat.goo);
  setTimeout(() => banner(STAGES[0].name, "보스 처치 시 기술 해금"), 500); acc = 0; selSlot = 0; settled = null;
  juice.reset(); buildHearts(); hud(true); pickKey = ""; drawPicker(); unlockMsg = ""; holdCard = 0;          // 스킬 창은 미리 만들어 둠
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
  title = tr(title);                                                  // 제목은 글자마다 나눠 그리므로 먼저 번역
  ov.hidden = false; ov.classList.remove("in"); void ov.offsetWidth; ov.classList.add("in");
  ov.querySelector("h1").style.setProperty("--len", [...title].length);       // 글자 수에 맞춰 크기 → 아이폰에서도 한 줄
  ov.querySelector("h1").innerHTML = [...title].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`).join("");
  ov.querySelector("p").textContent = sub; $("go").textContent = btn; $("loot").hidden = true;
  $("lobbyBtn").hidden = scene !== "game";
  $("contBtn").hidden = !(scene === "title" && loadRun());
  $("kor").hidden = scene !== "title";
}
const goAction = () => { if (busy) return; if (scene === "title") goLobby(); else iris(start); };
jelly($("go"), () => setTimeout(goAction, 120));
jelly($("lobbyBtn"), () => setTimeout(goLobby, 120));
jelly($("contBtn"), () => setTimeout(resumeRun, 120));
screen("ProtoSlime", ov.querySelector("p").textContent, "시작");

// ---- HUD ----
function buildHearts() { const H = $("hearts"); H._key = -1; H.innerHTML = Array.from({ length: s.p.max }, (_, i) => `<i class="h${i < s.p.hp ? "" : " empty"}"><b></b><b></b></i>`).join("") + Array.from({ length: CFG.items.tmpMax }, () => `<i class="h tmp" hidden><b></b><b></b></i>`).join(""); H._max = s.p.max; }   // 임시 하트 칸 최대 3
// 하트 HUD = 매 프레임 상태와 맞춤(한 번에 2칸 깎임·최대 체력 증가·회복을 이벤트 하나에 의존하지 않음 → '있고 없고 없고' 문제 해결)
function syncHearts() {
  const H = $("hearts"), p = s.p, key = p.hp * 1000 + p.max * 10 + (p.tmp > 0 ? (p.tmpT <= 5 ? 2 : 1) + (p.tmp | 0) * 100000 : 0); if (H._key === key && H._max === p.max) return; H._key = key;   // 바뀔 때만
  if (H._max !== p.max) buildHearts();
  const L = H.children;
  for (let i = 0; i < p.max; i++) { const h = L[i], full = i < p.hp, shown = !h.classList.contains("empty") && !h.classList.contains("break");
    if (full && !shown) heartHeal(i); else if (!full && shown) heartBreak(i); }
  for (let k = 0; k < CFG.items.tmpMax; k++) { const T = L[p.max + k]; if (!T) break; const on = (p.tmp | 0) > k;
    if (T.hidden === on) { T.hidden = !on; if (on) { T.classList.remove("heal"); void T.offsetWidth; T.classList.add("heal"); } }
    T.classList.toggle("blink", on && p.tmpT <= 5); }
}
function heartBreak(i) {
  const h = $("hearts").children[i]; if (!h || h.classList.contains("break")) return;
  h.classList.remove("heal"); h.classList.add("break");
  $("hearts").classList.remove("shake"); void $("hearts").offsetWidth; $("hearts").classList.add("shake");
  setTimeout(() => { if (!h.classList.contains("break")) return; h.classList.remove("break"); h.classList.add("empty"); }, 600);
}
function heartHeal(i) { const h = $("hearts").children[i]; if (!h) return; h.classList.remove("empty", "break"); void h.offsetWidth; h.classList.add("heal"); }
const bump = el => { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); };
const BASECD = { dash: [0.8, 1, 1], devour: [1, 0.6, 1] };   // 표시용 쿨타임 근사(나머지 스킬은 쿨타임 고정)
const skillCd = id => {
  const m = BASECD[id] || [1, 1, 1], l = s.lv[id], br = s.branch[id]; return SKILLS[id].base.cd * (l >= 1 ? m[0] : 1) * (br === "A" ? m[1] : br === "B" ? m[2] : 1);
};
// 개발자 옵션: 강화석 무제한(∞ 표기) — localStorage 유지
let dev = false; try { dev = localStorage.getItem("goo.dev") === "1"; } catch {}
let devUnlocked = false; try { devUnlocked = localStorage.getItem("goo.devUnlock") === "1"; } catch {}
if (!devUnlocked) dev = false;                                       // 숨김 상태에선 개발자 기능 꺼 둠
const devVis = () => { for (const id of ["devBtn", "devAllBtn", "devLogBtn"]) $(id).classList.toggle("hide", !devUnlocked); $("devLogN").textContent = (window.__errLog || []).length; };
// 숨은 개발자 옵션: 로비 워프 게이트 앞에서 3초 안에 좌·우·좌·우(방향 4번 바꾸기) → 켤지 묻는 창
const devG = { last: 0, flips: [], };
function devGesture(inp) {
  if (devUnlocked || !s || !s.lobby || open.length) return;
  const g = s.lobby.objs.find(o => o.id === "gate"); if (!g || Math.hypot(s.p.x - g.x, s.p.y - (g.y + 14)) > 46) { devG.flips.length = 0; return; }
  const d = inp.mx > 0.5 ? 1 : inp.mx < -0.5 ? -1 : 0, now = performance.now();
  if (d && d !== devG.last) { devG.last = d; devG.flips.push(now); }
  while (devG.flips.length && now - devG.flips[0] > 3000) devG.flips.shift();
  if (devG.flips.length >= 4) { devG.flips.length = 0; open.push("devAsk"); $("devAsk").hidden = false; input.ui.paused = true; sfx.play("dev"); }
}
const stoneTxt = () => `${s.stones}/${cardCost(s)}`;               // 다음 카드까지(모이면 카드 3장 중 1장)
function drawDev() { devVis(); $("devBtn").setAttribute("aria-pressed", dev); $("devState").textContent = dev ? "켬" : "끔"; }
jelly($("devYes"), () => { devUnlocked = true; try { localStorage.setItem("goo.devUnlock", "1"); } catch {} devVis(); closeDim(); toast("개발자 옵션이 설정에 나타났어요"); }, "click");
function drawErr() { const L = window.__errLog || []; $("errList").textContent = L.length ? [...L].reverse().join("\n\n") : "기록된 에러가 없어요"; $("devLogN").textContent = L.length; }
jelly($("devLogBtn"), () => openDim("errDim"), "click");
// 진행도 초기화(설정 맨 아래): 두 번 눌러야 실행 → 젤리·마나석·해금·스킨·치장·업적 등 처음 상태로 + 클라우드도 새 저장본으로 덮어씀
let resetArm = 0;
jelly($("resetBtn"), () => {
  const b = $("resetBtn");
  if (performance.now() > resetArm) { resetArm = performance.now() + 3000; b.textContent = "정말 초기화할까요? 한 번 더 누르기"; kick(b, 0.4); sfx.play("locked");
    setTimeout(() => { if (performance.now() > resetArm) b.textContent = "진행도 초기화"; }, 3100); return; }
  meta = loadMeta(null); meta.savedAt = Date.now(); clearRun();
  try { for (const k of ["proto.start", "proto.tips", "goo.skin", "goo.hat", "goo.devUnlock"]) localStorage.removeItem(k); localStorage.setItem("proto.meta", JSON.stringify(meta)); } catch {}
  cloudPush(true); toast("진행도를 초기화했어요"); setTimeout(() => location.reload(), 600);
}, null);
jelly($("errClear"), () => { (window.__errLog || []).length = 0; try { localStorage.removeItem("goo.errlog"); } catch {} drawErr(); sfx.play("tab"); }, null);
jelly($("devAllBtn"), () => { unlockAll(meta); saveMeta(); jellyHud(); if (s && s.lobby) { s.flags = lobbyFlags(); } sfx.play("dev"); toast("모두 해금 + 젤리·마나석 무제한"); }, "click");   // 개발자: 모두 해금
jelly($("devBtn"), () => { dev = !dev; try { localStorage.setItem("goo.dev", dev ? "1" : "0"); } catch {} if (s) s.freeStones = dev; drawDev(); if (dev) sfx.play("dev"); if (s) hud(true); }, "click");
drawDev();
// 화면 흔들림 끄기(설정, 저장)
function drawShake() { $("shakeBtn").setAttribute("aria-pressed", userShake); $("shakeState").textContent = userShake ? "켬" : "끔"; }
jelly($("shakeBtn"), () => { userShake = !userShake; try { localStorage.setItem("goo.shake", userShake ? "1" : "0"); } catch {} juice.setUserShake(userShake); drawShake(); }, "click");
drawShake();
function drawOrient() { $("orientState").textContent = ORIENT[orient]; }
const setOrient = o => { orient = o; try { localStorage.setItem("goo.orient", o); localStorage.setItem("goo.orientAsked", "1"); } catch {} applyOrient(); drawOrient(); };
jelly($("orientBtn"), () => setOrient({ auto: "land", land: "port", port: "auto" }[orient]), "click");
drawOrient();
// 시작 시 회전 안내: 모바일 세로 + 아직 안 고름
css.setProperty("--ph-v", `url(${ICO.phoneV})`); css.setProperty("--ph-h", `url(${ICO.phoneH})`);
jelly($("rotLand"), () => { setOrient("land"); $("rotDim").hidden = true; }, "click");
jelly($("rotPort"), () => { setOrient("port"); $("rotDim").hidden = true; }, "click");
try { if (coarse && innerHeight > innerWidth && orient === "auto" && !localStorage.getItem("goo.orientAsked")) $("rotDim").hidden = false; } catch {}
// ── 판 밖 성장(점액 제단) ── 저장: proto.meta
let meta = loadMeta((() => { try { return localStorage.getItem("proto.meta"); } catch { return null; } })()), settled = null;
if (!skinOpen(meta, skin)) skin = "base";                          // 잠긴 스킨이 저장돼 있으면 기본으로
const saveMeta = () => { if (meta.inf) meta.jelly = meta.mana = 999999; meta.savedAt = Date.now(); try { localStorage.setItem("proto.meta", JSON.stringify(meta)); } catch {} cloudPush(); };   // 개발자 무제한: 쓰고 나도 다시 채움
// ── 자동 저장 + 클라우드 저장(무료): 바뀔 때마다 이 기기(localStorage)에 즉시 저장 + Claude 계정의 개인 저장소(artifact db, data/users/<내 id>)에 4초 묶어 올림.
// 다른 기기에서 열면 더 최근 저장본을 불러옴. 로그인 안 했거나 로컬 파일이면 이 기기에만 저장. Unity 포팅 시: PlayerPrefs + (선택) 무료 클라우드(예: 플랫폼 세이브)로 교체
let cloud = null, cloudT = 0, cloudBusy = false, cloudAgain = false;
function cloudPush(now) {
  if (!cloud) return; clearTimeout(cloudT);
  const go = async () => { if (cloudBusy) { cloudAgain = true; return; } cloudBusy = true;
    try { await cloud.set({ meta: JSON.stringify(meta), at: meta.savedAt || Date.now(), v: UPDATE.ver }); $("saveTxt").textContent = "진행도 자동 저장: 클라우드 연결됨"; } catch { $("saveTxt").textContent = "진행도 자동 저장: 이 기기(클라우드 연결 실패)"; }
    cloudBusy = false; if (cloudAgain) { cloudAgain = false; go(); } };
  if (now) go(); else cloudT = setTimeout(go, 4000);
}
(async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    const db = await window.claude.use("db"), u = await window.claude.use("user"); if (!db || !u) return;
    const id = await u.id(); if (!id) return;
    const ref = db.doc(`data/users/${id}/save`), snap = await ref.get();
    cloud = ref; $("saveTxt").textContent = "진행도 자동 저장: 클라우드 연결됨";
    const c = snap.exists ? snap.data() : null;
    if (c && c.meta && (c.at || 0) > (meta.savedAt || 0) && !(snap.metadata && snap.metadata.fromCache)) {   // 다른 기기에서 더 최근에 저장됨 → 불러오기
      meta = loadMeta(c.meta); try { localStorage.setItem("proto.meta", JSON.stringify(meta)); } catch {}
      if (!skinOpen(meta, skin)) skin = "base"; jellyHud(); if (s && s.lobby) { s.flags = lobbyFlags(); s.skin = skin; } toast("클라우드 저장을 불러왔어요");
    } else if (!snap.metadata || !snap.metadata.fromCache) cloudPush(true);
  } catch {}
})();
addEventListener("pagehide", () => { try { const o = JSON.parse(localStorage.getItem("proto.meta") || "null"); if (!o || (o.savedAt || 0) <= (meta.savedAt || 0)) localStorage.setItem("proto.meta", JSON.stringify(meta)); } catch {} cloudPush(true); });   // 더 새로운 저장본(다른 탭 등)은 덮어쓰지 않음
document.addEventListener("visibilitychange", () => { if (document.hidden) cloudPush(true); });
function doSettle(fled) {                                          // 판 정산(한 판에 한 번)
  if (!s || settled || scene !== "game") return;
  settled = settle(meta, { newSkills: s.newSkills, kills: s.stats.kills, elites: s.stats.elites || 0, absorbed: s.stats.absorbed, bossKills: s.bossKills, clear: s.mode === "clear", maxChain: s.stats.maxChain,
                           maxCombo: s.stats.maxCombo || 0, minutes: Math.floor(s.t / 60), diff: s.diff, fled, mana: s.manaGot || 0 });
  saveMeta(); jellyHud(); clearRun();
}
// ---- 이어하기: 판 상태를 5초마다·일시정지·앱 전환 때 저장(proto.run) → 타이틀에서 이어하기 ----
let runSaveT = 0;
function saveRun() {
  if (scene !== "game" || !s || s.mode !== "play" || settled) return;
  try { localStorage.setItem("proto.run", JSON.stringify({ v: 1, diff, startSkill, s: { ...s, gen: [...s.gen], view: null, ev: [] } })); } catch {}
}
function clearRun() { try { localStorage.removeItem("proto.run"); } catch {} }
function loadRun() { try { const o = JSON.parse(localStorage.getItem("proto.run")); return o && o.v === 1 && o.s && o.s.mode === "play" ? o : null; } catch { return null; } }
function resumeRun() {
  const o = loadRun(); if (!o || busy) return;
  iris(() => {
    ov.hidden = true; setScene("game"); COMBO.hidden = true; diff = o.diff; startSkill = o.startSkill;
    s = o.s; sfx.setBgm(s.boss ? "boss" : s.stage >= 2 ? "battle2" : "battle");   // (수정) s를 읽기 전에 호출해 타이틀 '이어하기'에서 TypeError 나던 문제 s.gen = new Set(s.gen); s.ev = []; s.skin = skin; acc = 0; selSlot = 0; settled = null; unlockMsg = ""; holdCard = 0;
    document.body.classList.toggle("nogoo", !(s.feat && s.feat.goo));
    juice.reset(); buildHearts(); hud(true); pickKey = ""; drawPicker(); openDim("setDim");
  });
}
addEventListener("visibilitychange", () => {                        // 앱을 내리면 자동 일시정지 + 저장
  if (!document.hidden || scene !== "game" || !s || s.mode !== "play") return;
  saveRun(); if (!open.length && ov.hidden && !busy) openDim("setDim");
});
addEventListener("pagehide", saveRun);
function jellyHud() { const J = meta.inf ? "∞" : meta.jelly, M = meta.inf ? "∞" : meta.mana; $("jellyN").textContent = J; $("mJelly").textContent = J; $("manaN").textContent = M; $("mMana").textContent = M; $("shopMana").textContent = M; }
let metaTab = "perk";
function drawMeta() {
  $$("#metaDim .tabs button").forEach(b => (b.hidden = b.dataset.mt === "ach" && !feats().ach));
  jellyHud();
  $$("#metaDim .tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.mt === metaTab));
  const L = $("metaList"); let h = "";
  if (metaTab === "perk") h = META.perks.map(P => {
    const lv = perkLv(meta, P.id), c = perkCost(meta, P), max = c == null;
    return `<div class="mrow px"><div class="mtxt"><b>${P.name}</b><small>${P.desc}</small><i class="pips">${P.cost.map((_, i) => `<u class="${i < lv ? "on" : ""}"></u>`).join("")}</i></div>
      <button class="jelly px ${max ? "dim" : "butter"}" data-perk="${P.id}" ${max || meta.jelly < c ? "disabled" : ""}>${max ? "최대" : `<i class="jic"></i>${META.name} ${c}`}</button></div>`;
  }).join("");
  else if (metaTab === "mana") h = MANA.unlocks.map(U => {                                     // 마나석으로 여는 기능
    const got = meta.unlocks.includes(U.id);
    return `<div class="mrow px ${got ? "got" : ""}"><div class="mtxt"><b>${U.name}</b><small>${U.desc}</small></div>
      ${got ? `<span class="done" aria-label="완료"></span>` : `<button class="jelly px" data-unl="${U.id}" ${meta.mana < U.cost ? "disabled" : ""}><i class="mic"></i>마나석 ${U.cost}</button>`}</div>`;
  }).join("") + `<p class="mnote">마나석은 필드의 파란 돌더미를 공격해서 캐요 · 스킨은 슬라임 연못, 치장은 떠돌이 상인</p>`;
  else if (metaTab === "skill") h = [...META.startSkills, ...STAGES.map(S => S.unlock), ...MANA.unlocks.filter(U => U.skill).map(U => U.skill)].filter((id, i, a) => SKILLS[id] && a.indexOf(id) === i).map(id => [id, SKILLS[id]]).map(([id, K]) => {   // 단계별 보스 해금 순서
    const open = skillOpen(meta, id), B = skillBoss(id);
    return `<div class="mrow px ${open ? "got" : ""}"><img src="${ICO[K.icon]}" alt=""><div class="mtxt"><b>${K.name}</b><small>${open ? (B ? `해금됨 · ${B.stage}단계 보스 보상` : MANA.unlocks.some(U => U.skill === id) ? "해금됨 · 마나석" : "처음부터 사용") : B ? `${B.stage}단계 보스 「${ENEMIES[B.boss].name}」 처치 시 해금` : `점액 제단 마나석 탭에서 해금`}</small></div>
      ${open ? `<span class="done" aria-label="완료"></span>` : `<span class="lock"></span>`}</div>`;
  }).join("");
  else h = META.achievements.map(A => {
    const d = meta.ach.includes(A.id);
    return `<div class="mrow px ${d ? "got" : ""}"><div class="mtxt"><b>${A.name}</b><small>${A.desc} · 보상: ${rewardText(A.reward)}</small></div>${d ? `<span class="done" aria-label="완료"></span>` : `<span class="lock"></span>`}</div>`;
  }).join("") + `<p class="mnote">누적: ${meta.total.runs}판 · 처치 ${meta.total.kills} · 웅덩이 ${meta.total.absorbed} · 클리어 ${meta.total.clears}</p>`;
  L.innerHTML = h;
  $$("[data-perk]").forEach(b => jelly(b, () => { if (buyPerk(meta, b.dataset.perk)) { saveMeta(); sfx.play("upgrade"); drawMeta(); } else sfx.play("locked"); }, null));
  $$("[data-unl]").forEach(b => jelly(b, () => { if (buyUnlock(meta, b.dataset.unl)) { saveMeta(); sfx.play("upgrade"); drawMeta(); } else sfx.play("locked"); }, null));
}
$$("#metaDim .tabs button").forEach(b => jelly(b, () => { metaTab = b.dataset.mt; sfx.play("tab"); drawMeta(); }, null));
// 떠돌이 상인: 오늘의 치장 최대 3개(하루마다 바뀜) · 마나석 SHOP.refresh개로 즉시 새로고침
function drawShop() {
  const S = shopToday(meta); saveMeta(); jellyHud();
  $("shopList").innerHTML = S.items.length ? S.items.map(k => { const H = HATS[k], sold = meta.hats.includes(k);
    return `<div class="mrow px ${sold ? "got" : ""}"><img src="${ICO["hat_" + k]}" alt=""><div class="mtxt"><b>${H.name}</b><small>일반 · 머리 치장 · 모든 스킨</small></div>
      ${sold ? `<span class="done" aria-label="구매함"></span>` : `<button class="jelly px" data-buy="${k}" ${meta.mana < H.mana ? "disabled" : ""}><i class="mic"></i>마나석 ${H.mana}</button>`}</div>`; }).join("")
    : `<p class="mnote">오늘 물건은 다 팔렸어요. 내일 다시 와요!</p>`;
  $("shopRef").disabled = meta.mana < SHOP.refresh;
  $$("[data-buy]").forEach(b => jelly(b, () => { const k = b.dataset.buy; if (buyHat(meta, k)) { saveMeta(); sfx.play("upgrade"); toast(`${HATS[k].name}: 슬라임 연못에서 써 보세요`); drawShop(); } else sfx.play("locked"); }, null));
}
jelly($("shopRef"), () => { if (refreshShop(meta)) { saveMeta(); sfx.play("slotOpen"); drawShop(); } else { sfx.play("locked"); toast(`마나석 ${SHOP.refresh}개가 필요해요`); } }, null);
$("verTxt").textContent = `${UPDATE.label} ${UPDATE.ver}`;
jellyHud();
// 디버그 토스트(연출 토글 표시)
let toastT = 0;
function toast(msg) { const t = $("jtoast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 1200); }
// 웅덩이 색 게이지 HUD
const GCOL = { red: "#ff4d7d", blue: "#4aa8ff", yellow: "#ffb02e" };
$("goo").innerHTML = Object.keys(GOO.spawn).map(c => `<i data-c="${c}" style="--c:${GCOL[c]}"><b></b><em>${GOO.colors[c].fx === "공속" ? "가속" : GOO.colors[c].fx}</em></i>`).join("");
jelly($("goo"), () => openDim("gooDim"), "click");
$("gooRows").innerHTML = ["red", "blue", "yellow"].map(c => `<div class="gr"><img src="${ICO["drop@" + c]}" alt=""><span><b style="color:${GCOL[c]}">${GOO.colors[c].name}</b> · ${({ red: "화상: 맞은 적이 2초간 불타요", blue: "둔화: 맞은 적이 느려져요", yellow: "가속: 모든 스킬 쿨타임이 1.3배 빨리 차요" })[c]}</span></div>`).join("");
// 처음 몇 번만 뜨는 안내 말풍선(저장: proto.tips)
let tips = {}; try { tips = JSON.parse(localStorage.getItem("proto.tips")) || {}; } catch {}
let tipT = 0;
function tip(key, msg, times = 2) {
  if ((tips[key] || 0) >= times) return;
  tips[key] = (tips[key] || 0) + 1; try { localStorage.setItem("proto.tips", JSON.stringify(tips)); } catch {}
  if (!$("banner").hidden) { tipQ = msg; return; }                  // 큰 알림이 끝나면 표시
  showTip(msg);
}
function showTip(msg) {
  const t = $("tip"); t.innerHTML = msg; t.hidden = false; t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
  clearTimeout(tipT); tipT = setTimeout(() => (t.hidden = true), 5000);
}
const GOOB = [...$("goo").children], PICK = $("pickBtn");
jelly(PICK, () => { input.ui.eTap = true; }, null);
const SKB = $$(".sk"), RES = $("res"), STONES = $("stones"), ATK = $("atk"), JOY = $("joy"), JOYK = JOY.firstElementChild;
function hud(force) {
  if (!s || !STAGES[s.stage]) return;
  syncHearts();
  const pk = !!s.manaNear; if (force || PICK._on !== pk) { PICK._on = pk; PICK.classList.toggle("on", pk); if (pk) kick(PICK, 0.3); }   // 마나석 근처 = 줍기 버튼                              // (수정) 로비 상태에서 개발자 버튼 등으로 hud 호출 시 STAGES[undefined].dur TypeError
  stageHud(force);
  const st = stoneTxt(); if (force || STONES._v !== st) { STONES._v = st; STONES.textContent = st; }
  const need = gooNeed(s); if (force || GOOB._need !== need) { GOOB._need = need; $("goo").style.setProperty("--need", need / GOO.max * 100 + "%"); }   // 흰 눈금 = 발동 기준(카드로 낮아짐)
  for (const g of GOOB) {                                            // 10칸 단위로 끊어 바뀔 때만 갱신
    const c = g.dataset.c, q = Math.ceil(s.goo[c]), on = s.goo[c] >= need;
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
  if (!s && id !== "setDim" && id !== "guideDim" && id !== "langDim") return;
  if (id === "slimeDim" && scene !== "game") return;
  if (!open.includes(id)) open.push(id);
  $(id).hidden = false; input.ui.paused = true; sfx.play("open");
  if (id === "slimeDim") requestAnimationFrame(() => drawPicker());
  if (id === "setDim") { drawSettings(); $("setTitle").textContent = scene === "game" ? "일시정지" : "설정"; if (scene === "game") saveRun(); }
  if (id === "guideDim") selectTab(coarse ? "mo" : "pc", true);
  if (id === "skinDim") { drawSkins(); if (meta.fresh.pond) { meta.fresh.pond = false; saveMeta(); if (s && s.flags) s.flags.pond = false; } }
  if (id === "hallDim") { drawHall(); if (meta.fresh.hall) { meta.fresh.hall = false; saveMeta(); if (s && s.flags) s.flags.hall = false; } }
  if (id === "metaDim") drawMeta();
  if (id === "errDim") drawErr();
  if (id === "setDim") devVis();
  if (id === "shopDim") { drawShop(); if (meta.shopSeen !== dayKey()) { meta.shopSeen = dayKey(); saveMeta(); if (s && s.flags) s.flags.shop = false; } }
  if (id === "diffDim") drawDiffs();
  if (id === "cardDim") drawCards();
}
function closeAllDims() {                                          // 장면 전환 시 열린 창 모두 닫기(소리 없음)
  while (open.length) $(open.pop()).hidden = true;
  input.ui.paused = false;
}
function closeDim(force) {
  if (open[open.length - 1] === "cardDim" && force !== true) return;   // 카드는 골라야 닫힘
  const id = open.pop(); if (!id) return; redraw = true;
  $(id).hidden = true; input.ui.paused = open.length > 0; sfx.play("close");
  if (id === "detailDim" && open.includes("slimeDim")) drawPicker();
}
jelly($("setBtn"), () => openDim("setDim"), "click");
jelly($("resumeBtn"), () => closeDim(), "click");
jelly($("restartBtn"), () => { if (scene !== "game" || busy) return; while (open.length) closeDim(true); doSettle(true); iris(start); }, "click");   // 빠른 다시 시작(같은 난이도·시작 기술)
jelly($("slimeBtn"), () => openDim("slimeDim"), "click");
jelly($("guideBtn"), () => openDim("guideDim"), "click");
jelly($("fleeBtn"), () => { if (scene !== "game" || busy) return; while (open.length) closeDim(true); doSettle(true); const got = `${META.name} +${settled ? settled.earned : 0} · 마나석 +${s.manaGot || 0}`; goLobby(); setTimeout(() => banner("로비로 돌아왔어요", `도망: ${got}`), 900); }, "click");   // 도망가기 → 진행도만 잃고 전리품은 정산 → 로비
$$("[data-close]").forEach(b => jelly(b, () => closeDim(), "click"));
$$(".dim").forEach(d => d.addEventListener("pointerdown", e => { if (e.target === d) closeDim(); }));
// ---- 강화 카드: 3장 중 1장 (희귀도 = 테두리 색 · 시너지 표시) ----
// 추천: 지금 상황에 가장 이득인 카드 1장(점수 3 이상일 때만). 회복 필요 > 장착 스킬 진화·강화 > 시너지 > 켜진 색
function recommend(offer) {
  const sc = c => (c.fx && c.fx.heal && s.p.hp <= s.p.max / 2 ? 6 : 0) + (c.kind === "skill" && s.slots.includes(c.skill) ? (c.branch ? 5 : 3) : 0) + (c.syn ? 3 : 0)
    + (c.kind === "goo" && c.col && s.goo[c.col] > 0 ? 2 : 0) + (c.rarity === "epic" ? 1 : 0);
  let bi = -1, bs = 2; offer.forEach((c, i) => { const v = sc(c); if (v > bs) { bs = v; bi = i; } }); return bi;
}
function drawCards() {
  if (!s || !s.offer) return;
  const rec = recommend(s.offer);
  $("cardDim").querySelector("h2").textContent = s.offer.boss ? "보스 보상! 전설 카드" : "강화 카드!";
  $("cardDim").querySelector(".sub").textContent = s.offer.boss ? "전설 1장 확정 · 한 장을 골라요" : "한 장을 골라요 · 강화석이 모일 때마다 나와요";
  $("cards").innerHTML = s.offer.map((c, i) => {
    const R = CARDS.rarity[c.rarity] || CARDS.rarity.common, tag = c.kind === "skill" ? "스킬" : c.kind === "goo" ? "웅덩이" : c.syn ? "시너지" : "패시브";
    return `<button class="jelly px ${R.fr} card ${c.rarity}" data-card="${i}"><span class="rar">${R.name} · ${tag}</span><span class="ci round mint"><img src="${ICO[c.icon] || ICO.icoAtk}" alt=""></span><b>${c.name}</b><small>${c.desc}</small>${c.syn ? `<span class="syn">시너지</span>` : ""}${i === rec ? `<span class="rec">추천</span>` : ""}<kbd>${i + 1}</kbd></button>`;
  }).join("");
  $$("[data-card]").forEach((b, i) => { jelly(b, () => choose(i), "pick"); b.style.animationDelay = i * 0.06 + "s"; kick(b, 0.4 + i * 0.1); });
}
function choose(i) {
  if (!s || !s.offer || !open.includes("cardDim")) return;
  const c = s.offer[i]; if (!c) return;                              // (수정) 카드가 2장 이하일 때 3번 키 → TypeError
  pickCard(s, i); sfx.play(c.rarity === "epic" ? "comboMark" : "upgrade");
  closeDim(true); flush(); hud(true);
}
addEventListener("keydown", e => {
  sfx.unlock();
  if (e.repeat || busy) return;
  if (e.code === "Escape") {                                        // Esc: 창이 열려 있으면 닫기, 아니면 설정 열기
    if (open.length) closeDim(); else if (scene !== "title" && ov.hidden) { kick($("setBtn"), 0.3); openDim("setDim"); }
  }
  if (e.code === "KeyR" && scene === "game" && ov.hidden) {        // R: 슬라임 강화 창 열기/닫기
    if (open[open.length - 1] === "slimeDim") closeDim(); else if (!open.length) { kick($("slimeBtn"), 0.3); openDim("slimeDim"); }
  }
  if (open[open.length - 1] === "cardDim" && /^(Digit|Numpad)[1-3]$/.test(e.code)) { const i = +e.code.slice(-1) - 1; if ($$("[data-card]")[i]) { kick($$("[data-card]")[i], 0.35); choose(i); } return; }   // 카드: 1·2·3
  if (scene === "game" && /^Digit[0-7]$/.test(e.code) && !open.length) { const m = juice.toggleKey(e.code.slice(5)); if (m) toast(m); return; }   // 디버그: 연출 토글
  if (e.code === "Space" && scene === "lobby" && ov.hidden && !open.length && !busy) { e.preventDefault(); kick($("startBtn"), 0.3); openDim("diffDim"); return; }   // 로비: Space = 시작
  if (e.code === "KeyF" && scene === "lobby" && open.length && ["skinDim", "diffDim", "metaDim", "hallDim"].includes(open[open.length - 1])) { closeDim(); input.ui.eTap = false; queueMicrotask(() => (input.ui.eTap = false)); return; }   // 로비 창은 F로 다시 닫기(닫자마자 다시 열리지 않게)
  if ((e.code === "Enter" || e.code === "Space") && !ov.hidden && !open.length) { e.preventDefault(); kick($("go")); sfx.play("click"); setTimeout(goAction, 120); }
});

// 옷장 나무: 스킨 교체(다음 판에도 유지)
function drawSkins() {
  const fresh = meta.fresh.skin;
  $("skins").innerHTML = Object.entries(SKINS).map(([k, K]) => { const o = skinOpen(meta, k), A = !o && (META.achievements.find(A => A.reward.skin === k) || META.honors.find(H => k === "hero" && H.id === "hero"));
    const pr = !o && skinPrice(k);
    return `<button class="jelly px ${o ? "" : "locked"}" data-skin="${k}" aria-pressed="${k === skin}"><img src="${skinIco(k)}" alt="">${o ? "" : `<span class="lock"></span>`}<span>${o ? K.name : pr ? `<i class="mic"></i>${pr}` : A ? A.name : "잠김"}</span>${fresh === k ? `<span class="newb">N</span>` : ""}</button>`; }).join("");
  const pickSkin = b => {                                              // 모바일: 꾹 눌러 장착·구매(살짝 탭/끌기 = 스크롤) · PC: 클릭
    const k = b.dataset.skin;
    if (!skinOpen(meta, k) && skinPrice(k)) { if (buySkin(meta, k)) { saveMeta(); jellyHud(); sfx.play("upgrade"); toast(`${SKINS[k].name} 스킨을 샀어요`); } else { sfx.play("locked"); kick(b, 0.35); toast(`마나석 ${skinPrice(k)}개가 필요해요 (보유 ${meta.mana})`); return; } }
    if (!skinOpen(meta, k)) { sfx.play("locked"); kick(b, 0.35); return; }
    skin = k; try { localStorage.setItem("goo.skin", skin); } catch {}
    if (hat && !hatOk(hat, skin)) toast(`${HATS[hat].name}는 ${HATS[hat].only.map(x => SKINS[x].name).join("·")} 슬라임만 쓸 수 있어 벗었어요`);
    if (meta.fresh.skin === k) { meta.fresh.skin = null; saveMeta(); }
    if (s) { s.skin = skin; s.hat = hatOn(); } redraw = true; drawSkins(); kick(b, 0.4); sfx.play("skin");
  };
  $$("[data-skin]").forEach(b => jelly(b, () => { if (!coarse) pickSkin(b); else if (b.dataset.skin !== skin) toast("꾹 눌러서 장착해요"); }, coarse ? "tab" : null, coarse ? () => pickSkin(b) : null));
  // 치장(모자): 얻은 것만. 스킨이 맞지 않으면 장착 불가 메시지
  const hs = Object.entries(HATS).filter(([k]) => meta.hats.includes(k));
  $("hats").hidden = !hs.length;
  $("hats").innerHTML = hs.length ? `<p class="hint">치장</p>` + hs.map(([k, H]) => `<button class="jelly px ${hatOn() === k ? "butter" : ""}" data-hat="${k}" aria-pressed="${hat === k}"><img src="${ICO["hat_" + k]}" alt=""><span>${H.name}</span><small>${H.only ? H.only.map(x => SKINS[x].name).join("·") + " 전용" : "모든 스킨"}</small></button>`).join("") : "";
  $$("[data-hat]").forEach(b => jelly(b, () => {
    const k = b.dataset.hat, H = HATS[k];
    if (hat === k) hat = null;
    else if (!hatOk(k, skin)) { sfx.play("locked"); kick(b, 0.35); toast(`${H.name}는 ${H.only.map(x => SKINS[x].name).join("·")} 슬라임만 쓸 수 있어요`); return; }
    else hat = k;
    try { hat ? localStorage.setItem("goo.hat", hat) : localStorage.removeItem("goo.hat"); } catch {}
    if (s) s.hat = hatOn(); redraw = true; drawSkins(); kick(b, 0.4);
  }, "skin"));
}
// 명예의 전당: 난이도별 첫 클리어 트로피 + 도전 과제 기록
function drawHall() {
  $("hallList").innerHTML = META.honors.map(H => { const got = meta.honors.includes(H.id);
    return `<div class="mrow px ${got ? "" : "off"}"><img class="troph" src="${trophyIco(H.col[0], H.col[1], got)}" alt=""><div class="mtxt"><b>${H.name}${got ? " ★" : ""}</b><small>${H.desc}</small><small>보상: ${H.reward}</small></div></div>`; }).join("")
    + `<p class="hint">도전 과제 ${meta.ach.length}/${META.achievements.length}</p>` + META.achievements.map(A => `<div class="mrow px ${meta.ach.includes(A.id) ? "" : "off"}"><div class="mtxt"><b>${A.name}${meta.ach.includes(A.id) ? " ★" : ""}</b><small>${A.desc}</small></div></div>`).join("");
}
// 워프 게이트: 난이도 선택 → 원형 전환 → 전투
const DCOL = { easy: "mint", normal: "butter", hard: "pink" };
function drawDiffs() {
  const one = meta.skills.length < 2; $("starts").hidden = one; $("startsSub").hidden = one;   // 해금 기술이 하나뿐이면 고를 게 없으니 숨김
  $("starts").innerHTML = Object.entries(SKILLS).sort(([a], [b]) => (skillBoss(a)?.stage ?? (META.startSkills.includes(a) ? 0 : 9)) - (skillBoss(b)?.stage ?? (META.startSkills.includes(b) ? 0 : 9))).map(([id, K]) => { const o = meta.skills.includes(id), B = skillBoss(id);
    return `<button class="jelly px ${id === startSkill ? "butter" : o ? "" : "dim"} st${o ? "" : " locked"}" data-start="${id}" aria-pressed="${id === startSkill}" aria-label="${K.name}${o ? "" : " (잠김)"}">${o ? `<img src="${ICO[K.icon]}" alt="">` : `<span class="lock"></span>`}<span class="nm">${o ? K.name : B ? `${B.stage}단계` : "마나석"}</span></button>`; }).join("");   // 잠김: 아이콘 자리에 자물쇠(가운데) + 짧은 이름(버튼 밖 넘침 방지)
  $$("[data-start]").forEach(b => jelly(b, () => { const id = b.dataset.start; if (!meta.skills.includes(id)) { sfx.play("locked"); kick(b, 0.35); toast(skillBoss(id) ? `${SKILLS[id].name}: ${skillBoss(id).stage}단계 보스를 처음 잡으면 해금` : `${SKILLS[id].name}: 점액 제단 마나석 탭에서 해금`); return; }
    startSkill = id; try { localStorage.setItem("proto.start", id); } catch {} drawDiffs(); kick($(`[data-start=${id}]`), 0.4); sfx.play("equip"); }, null));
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
  const set = e => { const r = g.getBoundingClientRect(), rot = input.ui.rot;                  // 회전 고정이면 게이지 축 = 화면 세로
    const f = rot === 90 ? (e.clientY - r.top - 12) / (r.height - 24) : rot === -90 ? (r.bottom - e.clientY - 12) / (r.height - 24) : (e.clientX - r.left - 12) / (r.width - 24);
    sfx.setVol(g.dataset.k, f); drawSettings(); };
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
  if (equip(s, slot, id)) { flush(); sfx.play("equip"); return true; }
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
  stage.append(drag.el); moveDrag(e); sfx.play("pick");
}
function moveDrag(e) {
  if (!drag) return;
  const q = toLocal(e.clientX, e.clientY); drag.el.style.left = q.x + "px"; drag.el.style.top = q.y + "px";
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".slot");
  $$(".slot").forEach(x => x.classList.toggle("drop", x === over));
}
function endDrag(e) {
  if (!drag) return;
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".slot"), d = drag; drag = null; d.el.remove();
  $$(".slot").forEach(x => x.classList.remove("drop"));
  if (over) { const i = +over.dataset.slot; if (doEquip(i, d.id)) { selSlot = i; sfx.play("drop"); } }
  else if (d.fromSlot != null) { unequip(s, d.fromSlot); sfx.play("drop"); }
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
      <span class="no">${i + 1}</span>${locked ? `<span class="lock"></span><span>보스 처치</span>` : id ? `<img src="${ICO[SKILLS[id].icon]}" alt=""><span>${SKILLS[id].name}</span>` : `<span class="emp"></span>`}</button>`;
  }).join("");
  $("tiles").innerHTML = Object.entries(SKILLS).map(([id, K]) => {
    const at = s.slots.indexOf(id), lk = !canUse(s, id);
    return `<button class="jelly px ${at >= 0 ? "butter" : lk ? "dim" : ""} tile${lk ? " locked" : ""}" data-id="${id}" aria-label="${K.name}${lk ? " (잠김)" : ""}"><img src="${ICO[K.icon]}" alt="">${lk ? `<span class="lock"></span>` : ""}<span>${lk ? "잠김" : K.name}</span>${at >= 0 ? `<span class="badge">${at + 1}</span>` : ""}</button>`;
  }).join("");
  $$(".slot").forEach(b => {
    const i = +b.dataset.slot;
    jelly(b, () => { if (i >= s.slotOpen) { sfx.play("locked"); kick(b, 0.35); return; } selSlot = i; drawPicker(); if (s.slots[i]) openDetail(s.slots[i]); }, null);   // 장착된 슬롯 = 한 번 눌러도 설명
    if (i < s.slotOpen) dragable(b, () => s.slots[i], i);
  });
  $$(".tile").forEach(b => {
    const id = b.dataset.id;
    if (!canUse(s, id)) { jelly(b, () => { sfx.play("locked"); kick(b, 0.35); toast(skillBoss(id) ? `${SKILLS[id].name}: ${skillBoss(id).stage}단계 보스 처치 시 해금` : `${SKILLS[id].name}: 점액 제단 마나석 탭에서 해금`); }, null); return; }   // 해금 안 된 스킬
    const o = jelly(b, () => tapEquip(id), "pick", () => openDetail(id));
    dragable(b, () => (o.long ? null : id), null);
  });
}
function openDetail(id) {
  const K = SKILLS[id], l = s.lv[id], br = s.branch[id], cost = upgradeCost(s, id), can = cost != null && (s.freeStones || s.stones >= cost), at = s.slots.indexOf(id);
  const MX = skillMax(id), cur = l === MX ? `${K.branch[br].name}: ${K.branch[br].desc}` : K.lv[l];
  const next = l < MX - 1 ? `다음: ${K.lv[l + 1]}` : l === MX - 1 ? "다음: 진화 분기 선택" : "최종 진화";
  const up = !s.freeStones ? (l < MX ? `<p class="next">강화석이 모이면 나오는 카드에서 강화돼요</p>` : "") : l === MX - 1 ? Object.entries(K.branch).map(([b, B]) => `<button class="jelly px sky" data-up="${b}" ${can ? "" : "disabled"}>${B.name} ◆${cost}<small>${B.desc}</small></button>`).join("")
    : l < MX ? `<button class="jelly px butter" data-up="" ${can ? "" : "disabled"}>강화 ◆${cost}</button>` : "";
  $("detail").innerHTML = `<h2><span class="grow">${K.name}</span><button class="jelly px pink x" data-close aria-label="닫기"><img src="${ICO.uiClose}" alt=""></button></h2>
    <div class="top"><div class="big px mint"><img src="${ICO[K.icon]}" alt=""></div><div style="display:grid;gap:6px"><span>${K.tag}</span><div class="pips">${Array.from({ length: MX }, (_, i) => i + 1).map(i => `<i class="${i <= l ? "on" : ""}"></i>`).join("")}</div><span>Lv${l}${br ? " · " + K.branch[br].name : ""}</span></div></div>
    <p>${cur}</p><p class="next">${next}</p>
    <div class="acts">${up}${at >= 0 ? `<button class="jelly px lilac" data-un>해제 (슬롯 ${at + 1})</button>` : `<button class="jelly px mint" data-eq>장착</button>`}</div>`;
  if (!open.includes("detailDim")) { open.push("detailDim"); $("detailDim").hidden = false; }
  const big = $("detail").querySelector(".big"); jellies.set(big, { el: big, x: 0, v: 0, target: 0, g: 0.35, gv: 4, gt: 0 });
  jelly($("detail").querySelector("[data-close]"), closeDim, "click");
  $$("[data-up]", $("detail")).forEach(b => jelly(b, () => { if (upgrade(s, id, b.dataset.up || undefined)) { flush(); openDetail(id); } }, "click"));
  const eq = $("detail").querySelector("[data-eq]"); if (eq) jelly(eq, () => { tapEquip(id); openDetail(id); }, "click");
  const un = $("detail").querySelector("[data-un]"); if (un) jelly(un, () => { unequip(s, at); sfx.play("drop"); openDetail(id); }, "click");
}

// ---- 텍스트/데미지 팝업 (고정 px) ----
// 웨이브 단계 HUD: 단계 이름 · 보스까지 남은 시간 / 보스 체력바 / 큰 알림(배너) / 결과 화면
const STAGE = $("stageLbl"), BOSSBAR = $("bossbar");
const GRANT = ["dash", "shot", "devour", "glob", "acid", "split"];
const nextReward = () => { if (!s.unlocked) return null; const U = STAGES[s.stage].unlock; return !s.unlocked.includes(U) ? U : GRANT.find(k => !s.unlocked.includes(k)) || null; };
function stageHud(force) {
  // 꼭 필요한 것만: 보스까지 남은 시간(10초 전 깜빡) + 잡으면 받을 기술 아이콘
  const ST = STAGES[s.stage], left = Math.max(0, Math.ceil(ST.dur - s.stageT)), rw = nextReward();
  const txt = (s.boss ? "보스전" : `보스 <i>${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</i>`) + (rw ? ` <img src="${ICO[SKILLS[rw].icon]}" alt="보상 ${SKILLS[rw].name}">` : "");
  if (force || STAGE._v !== txt) { STAGE._v = txt; STAGE.innerHTML = txt; STAGE.classList.toggle("soon", !s.boss && left <= 10); }
  const b = s.boss && s.en.find(e => e.id === s.boss);
  if (b) {
    if (BOSSBAR.hidden) { BOSSBAR.hidden = false; document.body.classList.add("boss"); BOSSBAR.querySelector("span").textContent = ENEMIES[b.kind].name; }
    const w = Math.max(0, Math.ceil(b.hp / b.max * 50)) * 2; if (BOSSBAR._w !== w) { BOSSBAR._w = w; BOSSBAR.querySelector("b").style.width = w + "%"; }
  } else if (!BOSSBAR.hidden) { BOSSBAR.hidden = true; document.body.classList.remove("boss"); }
}
let bannerT = 0, unlockMsg = "", holdCard = 0;                    // 큰 알림 중엔 카드 창을 잠깐 미룸
// 알림 겹침 방지: 큰 알림은 줄 세워 하나씩, 안내 말풍선은 큰 알림이 없을 때만(대기 후 표시)
function banner(big, small, ico) {
  const B = $("banner");
  if (!B.hidden) { if (bannerQ.length < 3) bannerQ.push([big, small, ico]); return; }
  B.innerHTML = `${ico ? `<span class="bico round butter"><img src="${ico}" alt=""></span>` : ""}<b>${big}</b><small>${small || ""}</small>`; B.hidden = false;
  $("tip").hidden = true;
  B.classList.remove("on"); void B.offsetWidth; B.classList.add("on"); clearTimeout(bannerT);
  bannerT = setTimeout(() => { B.hidden = true; if (bannerQ.length) setTimeout(() => banner(...bannerQ.shift()), 150); else if (tipQ) { const q = tipQ; tipQ = null; showTip(q); } }, 2000);
}
// 결과 화면: 한 줄 요약 + 결산 타일(아이콘 + 숫자). 필수(젤리·마나석·처치·보스) 먼저, 칸이 모자라면 나머지는 '+n개'
const ICO_BUG = icon("bug0", 3), ICO_DROP = ICO["drop@wild"];
function result(win) {
  const m = Math.floor(s.t / 60), sec = String(Math.floor(s.t % 60)).padStart(2, "0");
  screen(win ? "클리어!" : "녹아내렸다", `${DIFFS[s.diff].name} · ${win ? "모든 단계 클리어" : `${s.stage + 1}단계 ${STAGES[s.stage].name}`} · ${m}:${sec}`, "다시 하기");
  const T = (ic, v, label, cls = "") => `<div class="lt ${cls}">${ic}<b>${v}</b><small>${label}</small></div>`, img = u => `<img src="${u}" alt="">`;
  const must = [T(`<i class="jic"></i>`, `+${settled ? settled.earned : 0}`, META.name), T(`<i class="mic"></i>`, `+${s.manaGot || 0}`, "마나석"),
    T(img(ICO_BUG), s.stats.kills, "처치"), T(img(trophyIco(7, 17, s.bossKills > 0)), `${s.bossKills}/${STAGES.length}`, "보스")];
  const extra = [T(img(ICO.stone), s.stats.maxCombo || 0, "최대 콤보"), T(img(ICO_DROP), s.stats.absorbed, "웅덩이"), T(img(ICO.icoAtk), s.stats.maxChain, "최대 연쇄")];
  if (settled) { for (const A of settled.got) extra.unshift(T(img(trophyIco(7, 17, true)), "달성", A.name, "gold")); if (settled.honor) extra.unshift(T(img(trophyIco(26, 17, true)), "명예", settled.honor.name, "gold")); }
  const max = coarse ? 6 : 8, rest = must.length + extra.length - max;
  const tiles = rest > 0 ? [...must, ...extra.slice(0, max - must.length - 1), T(`<span class="ic"></span>`, `+${rest + 1}개`, "더 있음")] : [...must, ...extra];
  const L = $("loot"); L.innerHTML = tiles.join(""); L.hidden = false;
  ov.classList.toggle("win", win);
}
// 데미지 숫자: 같은 적에게 merge초 안에 들어간 피해는 합쳐서 하나로(화면 난잡 방지). 위로 튀었다 떨어짐, 치명타는 크게 + 노랑
const nums = new Map();
function dmgNumber(id, x, y, n, crit, tick) {
  const now = performance.now(), o = nums.get(id), merge = o && now - o.t < JUICE.debris.merge * 1000 && o.el.isConnected;
  const v = Math.round(((merge ? o.n : 0) + n) * 10) / 10;
  if (merge) {                                                      // 합치기: 요소를 새로 만들지 않고 숫자만 바꾸고 애니메이션을 처음부터(레이아웃 비용 없음)
    o.el.textContent = v % 1 ? v.toFixed(1) : v; o.n = v; o.t = now;
    if (crit && !o.crit) { o.crit = true; o.el.classList.add("crit"); }
    const an = o.el.getAnimations?.()[0]; if (an) an.currentTime = 0;
    clearTimeout(o.tm); o.tm = setTimeout(() => o.el.remove(), 700); return;
  }
  if (fx.childElementCount > (lowFx ? 12 : coarse ? 28 : 48)) return;   // 화면 숫자 상한(모바일·저사양은 적게)
  const d = render.toScreen(x, y - 8), el = document.createElement("div");
  el.className = "num" + (crit ? " crit" : "") + (tick ? " tick" : ""); el.textContent = v % 1 ? v.toFixed(1) : v;
  el.style.left = Math.round(d.x * scale + (Math.random() - 0.5) * 8) + "px"; el.style.top = Math.round(d.y * scale) + "px";
  fx.append(el);
  nums.set(id, { el, n: v, t: now, crit, tm: setTimeout(() => el.remove(), 700) });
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
    case "absorb": sfx.play("absorb"); bump($("goo")); if (e.first) tip("absorb", `웅덩이를 밟으면 그 색 게이지가 차요.<br><b>흰 눈금</b>을 넘기면 모든 공격에 효과! (게이지를 누르면 설명)`); break;
    case "gooOn": sfx.play("gooOn"); tip("gooOn_" + e.col, `<b style="color:${GCOL[e.col]}">${GOO.colors[e.col].name} 켜짐</b> · 모든 공격에 ${({ red: "화상", blue: "둔화", yellow: "쿨타임 가속" })[e.col]}`, 2); break;
    case "skillUnlock": sfx.play("slotOpen"); unlockMsg = `${SKILLS[e.id].name}${e.slot >= 0 ? ` · 버튼 ${e.slot + 1}에 장착` : " · 강화 창(R)에서 바꿔 끼기"}${e.perm ? " · 영구 해금!" : ""}`;
      banner("새 기술!", unlockMsg, ICO[SKILLS[e.id].icon]); holdCard = performance.now() + 2200;
      for (const id of s.newSkills) if (!meta.skills.includes(id)) { meta.skills.push(id); saveMeta(); }   // 영구 해금 바로 저장(판 도중 꺼져도 유지)
      freshButton(e.slot >= 0 ? e.slot : null); break;
    case "maxHp": buildHearts(); break;
    case "offer": sfx.play("open"); break;
    case "split": if (e.stack) pop(s.p.x, s.p.y - 20, `분열 ×${e.stack}!`, "#b4f25c", "big"); sfx.play("split"); { const i = s.slots.indexOf("split"); if (i >= 0) kick(SKB[i], 0.25); } break;
    case "spit": sfx.play("spit"); { const i = s.slots.indexOf("devour"); if (i >= 0) kick(SKB[i], 0.3); } break;
    case "spitLand": sfx.play("bombLand"); break;
    case "eshoot": sfx.play("eshoot"); break;
    case "layTele": sfx.play("warn"); break;
    case "rushTele": sfx.play("warn"); break;
    case "steal": sfx.play("steal"); if (e.first) pop(e.x, e.y - 10, "웅덩이를 훔쳤다!", "#ff4d7d"); break;
    case "dash": sfx.play("dash"); { const i = s.slots.indexOf("dash"); if (i >= 0) kick(SKB[i], 0.3); } break;
    case "shoot": case "bomb": case "devour": case "globThrow": {
      sfx.play(e.type); const i = s.slots.indexOf({ bomb: "acid", globThrow: "glob", shoot: "shot" }[e.type] || e.type); if (i >= 0) kick(SKB[i], 0.25); break; }
    case "globLand": sfx.play("globLand", e.mega); break;
    case "atkUp": sfx.play("atkUp"); pop(s.p.x, s.p.y - 22, `공격력 +${Math.round((e.mul - 1) * 100)}%`, "#ff4d7d"); break;
    case "hurt": sfx.play("hurt"); if (e.tmp) { const H = $("hearts"); H.classList.remove("shake"); void H.offsetWidth; H.classList.add("shake"); } break;   // 하트 칸은 syncHearts가 맞춤
    case "knight": sfx.play("slam"); pop(s.p.x, s.p.y - 24, "기사의 일격!", "#e8d8f5", "big"); break;
    case "revive": sfx.play("heal"); buildHearts(); pop(e.x, e.y - 20, "다시 말랑!", "#b4f25c", "big"); break;
    case "manaPick": sfx.play("manaPick"); pop(e.x, e.y - 14, `+${e.n} 마나석`, "#a8ecff"); break;
    case "tmpHeart": sfx.play("heal"); pop(e.x, e.y - 8, "+1 임시", "#ffb02e"); break;
    case "heal": sfx.play("heal"); if (e.item) pop(e.x, e.y - 8, "+1", "#ff4d7d"); break;
    case "stone": sfx.play("stone"); bump(RES); kick($("slimeBtn"), 0.12); break;
    case "upgrade": sfx.play("upgrade"); kick($("slimeBtn"), 0.3); break;
    case "slotOpen": sfx.play("slotOpen"); { const b = SKB[e.slot]; b.dataset.k = ""; kick(b, 0.5); } break;
    case "dead": sfx.play("dead"); doSettle(false); setTimeout(() => result(false), 800); break;
    case "gameClear": sfx.play("clear"); doSettle(false); BOSSBAR.hidden = true; banner("클리어!", `${e.name} 처치`); setTimeout(() => result(true), 2200); break;
    case "bossWarn": sfx.play("bossWarn"); sfx.setBgm("boss"); banner("보스 등장!", e.name); holdCard = performance.now() + 1600; break;
    case "bossPhase": sfx.play("bossWarn"); banner("분노!", `${e.name}가 빨라졌어요`); break;
    case "hopLand": sfx.play("slam"); break;
    case "shroomBoom": sfx.play("bombLand"); break;
    case "bump": sfx.play("hitSoft"); break;
    case "bossLand": sfx.play("bossLand"); break;
    case "bossTele": if (e.pat === "slam" || e.pat === "charge") sfx.play("warn"); break;
    case "bossSlam": sfx.play("globLand", true); break;
    case "bossSummon": sfx.play("gooOn"); break;
    case "prism": sfx.play("gooOn"); tip("prism", `보스가 <b style="color:${GCOL[e.col]}">${GOO.colors[e.col].name}</b>으로 변했어요! 같은 색 웅덩이를 밟아 켜면 훨씬 아프게 맞아요`, 3); break;
    case "stageClear": sfx.play("clear"); sfx.setBgm(e.stage >= 2 ? "battle2" : "battle"); BOSSBAR.hidden = true; holdCard = performance.now() + 2000;
      if (unlockMsg) { banner("새 기술!", unlockMsg); unlockMsg = ""; } else banner(`${e.stage}단계 클리어!`, `다음: ${e.next}`); break;
    case "combo": if (e.n >= 3) { COMBO.hidden = false; COMBO.innerHTML = `${e.n}<small>콤보</small>`; COMBO.classList.remove("hit"); void COMBO.offsetWidth; COMBO.classList.add("hit"); } break;
    case "comboEnd": COMBO.hidden = true; break;
    case "comboMark": sfx.play("comboMark"); pop(s.p.x, s.p.y - 26, ["", "멋져요!", "굉장해요!", "미쳤다!", "전설!"][CFG.feel.comboMarks.indexOf(e.n)] || "최고!", "#ffd55a", "big"); break;
    case "multi": sfx.play("multi", e.n); pop(e.x, e.y - 14, e.n >= 5 ? `${e.n}연속 처치!` : ["", "", "", "트리플!", "쿼드라!"][e.n], "#ff4d7d", "big"); break;
    case "perfect": sfx.play("perfect"); break;
    case "evoSip": if (e.first) tip("evo", "몬스터가 웅덩이를 먹고 있어요! 4번 먹으면 엘리트로 진화해요 · 먼저 흡수하거나 처치하세요", 3); break;
    case "evolve": sfx.play("elite"); pop(e.x, e.y - 18, "엘리트 진화!", "#ff4d7d", "big"); break;
    case "evoStop": sfx.play("stone"); pop(e.x, e.y - 14, "진화 저지! +강화석", "#ffd55a"); break;
    case "fx": if (e.snd) sfx.play(e.snd, e.big); if (e.k === "crouch") { const i = s.slots.indexOf("slam"); if (i >= 0) kick(SKB[i], 0.3); } break;
    case "reform": case "globDrop": case "dashEnd": case "wave": case "block": case "bombLand": case "boom": case "miniSpawn": case "miniDie": case "slam": case "elite": case "miss":
      sfx.play(e.type); break;
  }
}

// 새 기술 버튼: 커졌다 줄어듦(옆 버튼은 비켜 줌) → 누를 때까지 통통 + 화살표 · 반짝 (누르면 멈춤)
function freshButton(i) {
  const b = i == null ? $("slimeBtn") : SKB[i]; if (!b) return;
  b.dataset.k = ""; hud(true);
  const r0 = b.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  if (i != null) SKB.forEach(o => { if (o === b) return; const r = o.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, l = Math.hypot(dx, dy) || 1;
    o.style.setProperty("--tx", Math.round(dx / l * 22) + "px"); o.style.setProperty("--ty", Math.round(dy / l * 22) + "px"); o.classList.remove("yield"); void o.offsetWidth; o.classList.add("yield"); setTimeout(() => o.classList.remove("yield"), 1300); });
  b.classList.remove("fresh", "tapme"); void b.offsetWidth; b.classList.add("fresh", "tapme");
  let a = b.querySelector(".tapArrow"); if (!a) { a = document.createElement("i"); a.className = "tapArrow"; a.style.backgroundImage = `url(${ICO.uiArrow})`; b.append(a); }
  for (let k = 0; k < 8; k++) { const p = document.createElement("i"); p.className = "spark"; p.style.setProperty("--a", k * 45 + "deg"); b.append(p); setTimeout(() => p.remove(), 700); }
  const stop = () => { b.classList.remove("tapme"); a.remove(); b.removeEventListener("pointerdown", stop); };
  b.addEventListener("pointerdown", stop); setTimeout(() => b.classList.remove("fresh"), 1100); setTimeout(stop, 9000);
  if (i != null) { const once = ev => { if ((i === 0 && ev.code === "Space") || (i === 1 && /KeyE|Enter/.test(ev.code)) || (i === 2 && /Shift/.test(ev.code))) { stop(); removeEventListener("keydown", once); } }; addEventListener("keydown", once); }
}
// ---- 루프 ----
const COMBO = $("combo"), PROMPT = $("prompt"), ACT = $("actBtn");
jelly(ACT, () => interact(), "click");
jelly($("startBtn"), () => { if (scene === "lobby" && !open.length && !busy) openDim("diffDim"); }, "click");
function interact() {
  if (scene !== "lobby" || !s || !s.near || open.length || busy) return;
  if (s.near === "gate") openDim("diffDim"); else if (s.near === "pond") openDim("skinDim"); else if (s.near === "hall") openDim("hallDim"); else if (s.near === "altar") openDim("metaDim"); else if (s.near === "cart") openDim("shopDim");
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
function joyUI() {                                                   // 조이스틱 표시(로비·전투 공통, 무대 좌표)
  const j = input.ui.joy;
  if (j) { if (!JOY._on) { JOY._on = true; JOY.style.display = "block"; JOY.style.left = j.bx + "px"; JOY.style.top = j.by + "px"; } JOYK.style.transform = `translate(${j.kx - j.bx}px,${j.ky - j.by}px)`; }
  else if (JOY._on) { JOY._on = false; JOY.style.display = "none"; }
}
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; fpsWatch(dt);
  const hideCursor = !coarse && scene !== "title" && ov.hidden && !open.length;      // 인게임: 마우스 숨김
  if (hideCursor !== cursorOff) { cursorOff = hideCursor; document.body.classList.toggle("nocursor", hideCursor); }
  const dimOn = open.length > 0; if (dimOn !== document.body._dim) { document.body._dim = dimOn; document.body.classList.toggle("dimopen", dimOn); }   // 팝업 중엔 로비 시작 버튼 숨김(아래 버튼과 겹침)
  if (scene === "lobby" && s && s.lobby) {
    const live = !open.length && !busy;
    const inp = live ? input.read() : (input.read(), { mx: 0, my: 0, skill: [], interact: false });
    devGesture(inp); stepLobby(s, inp, dt);
    if (inp.interact) interact();
    s.ev.length = 0;
    render.draw(s, input.ui, frame++, dt, VW, VH); lobbyUI();
    joyUI(); tickJelly(dt); requestAnimationFrame(loop); return;
  }
  if (scene === "game" && s && s.offer && s.mode === "play" && !open.length && ov.hidden && !busy && t > holdCard) { flush(); openDim("cardDim"); }   // 카드 제시 → 일시정지 후 선택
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
    if ((runSaveT += dt) > 5) { runSaveT = 0; saveRun(); }
  } else { input.read(); steps = 0; }
  if (s) {
    flush();
    // 60Hz 스텝이 지난 프레임만 그림(120Hz 화면에서 카메라·슬라임 어긋남 방지). 히트 스톱 중엔 simDt = 0 → 화면 정지 + 흔들림만
    if ((run && steps) || redraw) { render.draw(s, input.ui, frame++, run ? simDt : 0, VW, VH, juice.view); redraw = false; }
    if (run) hud();
  }
  else { ctx.fillStyle = "#e8d8f5"; ctx.fillRect(0, 0, VW, VH); }
  joyUI(); tickJelly(dt);
  requestAnimationFrame(loop);
}
// 업데이트 안내: 버전이 바뀐 뒤 처음 로비에 들어올 때 한 번(처음 하는 사람은 건너뜀) — 타이틀에서 띄우면 시작 화면과 겹쳐 넘어가 버리던 문제
let updPending = false;
{ let v = null; try { v = localStorage.getItem("proto.ver"); } catch {}
  const old = v != null || !!localStorage.getItem("proto.meta");
  if (v !== UPDATE.ver) { if (old) { updPending = true; $("updList").innerHTML = UPDATE.notes.map(n => `<li>${n}</li>`).join(""); } else { try { localStorage.setItem("proto.ver", UPDATE.ver); } catch {} } } }
function updNews() {                                                 // 로비 진입 시 호출 · 띄웠으면 true
  if (!updPending || open.length) return false;
  updPending = false; try { localStorage.setItem("proto.ver", UPDATE.ver); } catch {}
  setTimeout(() => { if (!open.length) { open.push("updDim"); $("updDim").hidden = false; input.ui.paused = true; } }, 500);
  return true;
}
// 모바일 웹앱: 창 밖 끌기·스크롤 끝 튕김이 문서 전체를 끌어올렸다 되돌리던 문제 → 스크롤 가능한 목록 안이 아니면 터치 이동 막기
document.addEventListener("touchmove", e => {
  let el = e.target;
  while (el && el !== document.body) { if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return; el = el.parentElement; }
  e.preventDefault();
}, { passive: false });
fit();
requestAnimationFrame(loop);
window.__goo = { get state() { return s; }, get scene() { return scene; }, start, goLobby, openDim, closeDim, interact };   // 디버그 훅

// ── 언어(기본 영어) · 타이틀 언어 버튼 · 설정 언어 버튼 ──
function drawLang() { $("langState").textContent = LANGS[getLang()]; $$("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === getLang())); }
jelly($("langBtn"), () => openDim("langDim"), "click");
jelly($("setLangBtn"), () => openDim("langDim"), "click");
$$("[data-lang]").forEach(b => jelly(b, () => { setLang(b.dataset.lang); drawLang(); kick(b, 0.4); setTimeout(() => { if (!$("langDim").hidden) closeDim(); }, 180); }, "tab"));   // 고르면 잠깐 눌림 연출 후 자동으로 닫힘
drawLang(); installI18n();
