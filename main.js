import {EXPLORE as X111,EVOLUTION99,BUILD_CARDS} from "./data.js";
// 조립: 고정 틱 루프 · 화면 적응 · 픽셀 아트 DOM UI(고정 px) · 말캉 버튼(+효과음) · 팝업 · 기술 선택창 · 프리셋 저장
import * as El from "./elements.js";
import { STAMPS112, CLEAR_PRIZES, BOSS_DEFS, REACTION_LABELS, ELEMENTS, SKILL_DEFS, SKILL_BRANCHES, ULTIMATE_CONFIG as UC, CFG, SKILLS, SKINS, DIFFS, GOO, JUICE, STAGES, ENEMIES, META, CARDS, HATS, UPDATE, SHOP, MANA, FORAGE, SPECIES, FORK, MODES, PALETTE as PAL } from "./data.js";
import { stampKeys, prizeProgress, loadMeta, mods, settle, settlePart, buyPerk, nodeState, resetForks, curseFx, curseLv, cycleCurse, skillBoss, skillOpen, skinOpen, perkLv, perkCost, rewardText, hasHonor, skinPrice, buySkin, buyUnlock, shopToday, refreshShop, buyHat, dayKey, unlockAll } from "./meta.js";
import { buildAtlas } from "./atlas.js";
import { forageInit } from "./forage.js";
import { manualElementUpgrade, elementUpgradeCost, recommendCard, recommendCards, restoreElements, createGame, step, equip, unequip, upgrade, upgradeCost, skillMax, createLobby, stepLobby, canUse, pickCard, cardCost, gooNeed, gooAwake, lobbyRoom, forkChoose, forkBuy, forkCost, stageDur } from "./core.js";
import { createRenderer } from "./render.js";
import { createInput, keyCode, editableKeyTarget } from "./input.js";
import { installPixelUI, blobURL } from "./pixelui.js";
import * as sfx from "./sfx.js";
import { brain as botBrain, choose as botPick, mkRng as botRngOf, SKILL as BOT_SKILL } from "./autobot.js";
import { createJuice } from "./juice.js";
import { installI18n, setLang, getLang, LANGS, tr } from "./i18n.js";

const $ = id => document.getElementById(id), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const cv = $("cv"), stage = $("stage"), fx = $("fx"), ov = $("ov"), ctx = cv.getContext("2d", { alpha: false });   // 불투명 캔버스 = 합성 가벼움(60프레임 안정화)
installPixelUI(); document.documentElement.classList.add("pxui");
const atlas = buildAtlas();
// 60프레임 안정화: 프레임 간격 평균이 3초 넘게 19ms를 넘으면 저사양 모드(간접 조명·파티클·숫자 줄임)로 자동 전환
let userLow = false; try { userLow = localStorage.getItem("goo10.low") === "1"; } catch {}   // (0.91) 저사양 모드 직접 켜기
// (0.8) 120Hz 화면: 프레임 간격(지수 평균)을 재서 로직 고정 스텝을 1/120로 → 매 프레임 로직 1번(60Hz 스텝이면 두 프레임에 한 번만 움직여 떨려 보임)
let frameMs = 16.7, tickNow = CFG.tick, hzNow = 60, hzCand = 60, hzRun = 0;
function fpsWatch(dt) {
  if (!document.hidden && dt > 0 && dt < 0.05) {
    frameMs += (dt * 1000 - frameMs) * 0.05;
    // (1.13) 화면 주사율 인식: 60·75·90·120·144·165Hz 중 가까운 값으로 로직 스텝을 맞춤 → 120Hz면 매 프레임 1스텝·120프레임 출력. 1초(약 60프레임) 같은 값이 유지될 때만 바꿈
    const hz = 1000 / frameMs, pick = [60, 75, 90, 120, 144, 165].find(v => Math.abs(hz - v) / v < 0.07);
    if (pick && pick !== hzNow) { if (pick === hzCand) { if (++hzRun > 60) { hzNow = pick; tickNow = pick <= 60 ? CFG.tick : 1 / pick; hzRun = 0; } } else { hzCand = pick; hzRun = 0; } } else if (pick === hzNow) hzRun = 0;
  }
  
}
let camCssX=NaN,camCssY=NaN;
const render=createRenderer(ctx,atlas,{step:()=>sfx.play("step"),lowFx:()=>userLow,cameraShift:(x,y)=>{
  const px=Math.round(x*scale),py=Math.round(y*scale);
  if(px!==camCssX||py!==camCssY){camCssX=px;camCssY=py;cv.style.transform=`translate(${-px}px,${-py}px)`;}
  return {x:px/scale,y:py/scale};
}});
// 연출 매니저: 표현 어댑터만 넘김(Unity에선 ParticleSystem·AudioSource·UI로 교체)
const juice = createJuice({
  burst: (...a) => render.burst(...a), ring: (...a) => render.ring(...a), sound: (id, a) => sfx.play(id, a),
  number: (id, x, y, n, crit, tick) => dmgNumber(id, x, y, n, crit, tick),
  pitch: on => sfx.configure({ jitter: on ? JUICE.sound.pitch : 0, merge: on ? JUICE.sound.merge : 0 }),
});
sfx.configure({ jitter: JUICE.sound.pitch, merge: JUICE.sound.merge });
let restoring = false;                                             // 백업을 불러와 새로 고치기 직전: 지금 판·진행도가 불러온 저장을 덮어쓰지 않게 저장을 멈춤
let userShake = true; try { userShake = localStorage.getItem("goo10.shake") !== "0"; } catch {} juice.setUserShake(userShake);
const coarse = matchMedia("(pointer:coarse)").matches;

// ---- 화면 적응 ----
let scale = 2, VW = 320, VH = 180;
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight;
  scale = Math.max(2, Math.floor(Math.min(W, H) / CFG.view.minDots));
  if (scene === "lobby") {
    const L = lobbyRoom(H > W, lobbyHide());
    scale = L.forest || !CFG.legacyLobby ? Math.max(1,W/(L.w-3),H/(L.h-3))
      : Math.max(W/(L.w+430),H/(L.h+744),Math.min(W/(L.w+20),H/(L.h+54)));
  }
  VW = Math.ceil(W / scale); VH = Math.ceil(H / scale);
  const pad=CFG.camera.smooth?1:0;
  cv.width=VW+pad*2;cv.height=VH+pad*2;cv.style.width=cv.width*scale+"px";cv.style.height=cv.height*scale+"px";
  cv.style.left=cv.style.top=(-pad*scale)+"px";camCssX=camCssY=NaN;cv.style.transform="";
  ctx.imageSmoothingEnabled = false;
  if (s && !s.lobby) s.spawnR = Math.hypot(VW, VH) / 2 + 30;
  if (s && s.lobby) {                                               // 로비: 세로/가로가 바뀌면 방 배치도 교체(위치는 비율로 옮김)
    const L = lobbyRoom(VH > VW, lobbyHide());
    if ((L.base || L) !== (s.lobby.base || s.lobby)) { const o = s.lobby; s.p.x = s.p.x / o.w * L.w; s.p.y = s.p.y / o.h * L.h; s.lobby = L; s.near = null; }
  }
}
if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { fit(); redraw = true; }).observe(stage);
else addEventListener("resize", () => { fit(); redraw = true; });
render.toWorld = (x, y) => { const o = render.toScreen(0, 0); return { x: x - o.x, y: y - o.y }; };
const input = createInput(stage, () => sfx.unlock());
let wheelAt=-Infinity, wheelTotal=0;
if(CFG.switchElements)stage.addEventListener("wheel",e=>{
  if(scene!=="game" || !s?.el || input.ui.paused || open.length || busy || !ov.hidden || e.ctrlKey || e.metaKey || !e.deltaY) return;
  e.preventDefault();
  const t=performance.now();
  if(t-wheelAt>180) wheelTotal=0;
  wheelTotal+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?120:1);
  if(Math.abs(wheelTotal)<20 || t-wheelAt<100) return;
  const ids=Object.keys(ELEMENTS),i=ids.indexOf(input.ui.element||s.el.id);
  input.ui.element=ids[(i+(wheelTotal>0?1:ids.length-1))%ids.length];
  wheelTotal=0; wheelAt=t;
},{passive:false});
const toLocal = (x, y) => input.ui.toLocal(x, y);                   // 화면 좌표 → 무대 좌표(회전 고정 대응)
// ---- 화면 방향: 자동 · 가로 고정 · 세로 고정(폰 방향과 다르면 무대를 90° 돌려 그림) 저장: goo.orient ----
const autoMobile=coarse||navigator.userAgentData?.mobile===true||/Android|iPhone|iPod|iPad/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let orient="auto";
if(!autoMobile)try { orient=localStorage.getItem("goo10.orient")||"auto"; } catch {}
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
addEventListener("resize", applyOrient); if (typeof ResizeObserver !== "undefined") new ResizeObserver(applyOrient).observe(VPM); window.visualViewport?.addEventListener("resize", applyOrient); applyOrient();
// 진짜 전체화면: 첫 터치 때 전체화면 요청(안드로이드 등 지원 기기) + 가로 고정이면 기기 방향 잠금(되면 CSS 회전 없이 가로) — iOS 사파리는 미지원이라 위 측정 상자로 꽉 채움
function goFull() {
  const d = document.documentElement, rq = d.requestFullscreen || d.webkitRequestFullscreen;
  const lockLand = () => { if (autoMobile && screen.orientation?.lock) screen.orientation.lock("landscape").catch(() => {}); setTimeout(applyOrient, 300); };   // (1.13) 모바일 = 가로 고정
  if (!coarse || !rq || document.fullscreenElement || document.webkitFullscreenElement) { if (coarse && (document.fullscreenElement || matchMedia("(display-mode: fullscreen)").matches)) lockLand(); return; }
  try { const pr = rq.call(d, { navigationUI: "hide" }); (pr && pr.then ? pr : Promise.resolve()).then(() => { if (autoMobile) lockLand(); else { if (orient !== "auto" && screen.orientation?.lock) screen.orientation.lock(orient === "land" ? "landscape" : "portrait").catch(() => {}); setTimeout(applyOrient, 300); } }).catch(() => {}); } catch {}
}
addEventListener("pointerup", goFull, { passive: true }); addEventListener("pointerdown", goFull, { passive: true, once: true });   // (1.13) 첫 터치부터 바로 전체화면
// iOS: 주소창이 접히거나 문서가 살짝 밀리면 고정 요소의 터치 위치와 그림이 어긋남 → 문서를 항상 맨 위로
const pin0 = () => { if (scrollX || scrollY) scrollTo(0, 0); };
addEventListener("scroll", pin0, { passive: true }); visualViewport?.addEventListener("resize", pin0); visualViewport?.addEventListener("scroll", pin0);
// 빈 기술 칸 키(Space·E·엔터·좌클릭·Shift)를 누르면 그 칸을 선택한 채 슬라임 강화 창 열기(잠긴 칸은 무시)
input.ui.onSkillKey = i => {
  if (scene !== "game" || !s || s.mode !== "play" || !ov.hidden || open.length || busy) return;
  if (i < s.slotOpen && !s.slots[i]) { selSlot = i; kick(SKB[i], 0.3); openDim("slimeDim"); }
};

// ---- 아틀라스 → UI 픽셀 이미지 ----
const UI_ALIASES={heart:"heart_full",heartE:"heart_empty",heartT:"heart_temp",stone:"upgrade_stone",mana:"mana_stone",jelly:"jelly",uiGear:"settings",uiClose:"close",uiSound:"sound",uiMute:"mute",uiKey:"keyboard",uiPhone:"mobile",uiGlobe:"language",icoSpd:"speed",icoAtk:"atk",uiArrow:"target_arrow",slimeUp:"charge",uiPause:"pause",icoCd:"cooldown",forkShop:"shop",forkEvent:"luck",forkHunt:"atk"};
function icon(id, k = 4) {
  if(CFG.rebootUi&&UI_ALIASES[id]&&atlas.rects["ab_ui_"+UI_ALIASES[id]])id="ab_ui_"+UI_ALIASES[id];                                           // (0.902) CFG.pngUi: PNG 아이콘(ui_*)이 있으면 그것을, 원래 크기와 같게 보이도록 배율 조정
  const u = !CFG.rebootUi && CFG.pngUi && !id.startsWith("heart") && !["icoShot", "icoDevour", "icoAcid", "icoSlam", "stone"].includes(id) && atlas.rects["ui_" + id],   /* (1.13) 강화석 = 바닥에 떨어지는 푸른 강화석 그림으로 통일 */   /* (0.904) 하트 · (0.911) 물방울탄·포식·산성·내려찍기 아이콘은 옛 도트 유지(돌진·분열·점액 폭탄만 새 그림) */ o = atlas.rects[id], r = u || o, c = document.createElement("canvas");
  if (u) k = o ? Math.max(1, Math.round(k * o.w / u.w)) : 2;
  if (!r) return ""; c.width = r.w * k; c.height = r.h * k;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(atlas.canvas, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return blobURL(c);
}
const ICO = Object.fromEntries(["heart", "heartE", "stone", "slime", "uiGear", "uiClose", "uiSound", "uiMute", "uiKey", "uiPhone",
  "heartT", "mana", "forkShop", "forkEvent", "forkHunt", "jelly", "uiGlobe", "icoSpd", "icoAtk", "uiArrow", "phoneV", "phoneH", "slimeUp", "uiPause", "icoCd", "beetle", ...Object.keys(HATS).map(k => "hat_" + k), "drop@red", "drop@blue", "drop@yellow", "drop@wild",
  ...Object.values(SKILLS).map(k => k.icon), ...META.perks.map(P => P.ico), ...Object.keys(SKINS).filter(k => k !== "base").map(k => "slime@" + k)].map(id => [id, icon(id)]));
const AB = CFG.rebootUi?Object.fromEntries(Object.keys(atlas.rects).filter(k=>k.startsWith("ab_ui_")&&!k.endsWith("W")).map(k=>[k.slice(6),icon(k,2)])):{};
// (1.13) 기술 버튼 아이콘: 원소별 기술 아이콘에 잉크 외곽선을 미리 구워 둠(CSS drop-shadow 4겹은 쿨타임 원이 바뀔 때마다 다시 그려 모바일 GPU 부담)
const OUTLINED = new Map();
function outlined(id, k = 2) {
  if (OUTLINED.has(id)) return OUTLINED.get(id);
  const r = atlas.rects[id]; if (!r) return "";
  const c = document.createElement("canvas"); c.width = r.w * k + 2 * k; c.height = r.h * k + 2 * k;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  const sil = document.createElement("canvas"); sil.width = r.w * k; sil.height = r.h * k; const sg = sil.getContext("2d"); sg.imageSmoothingEnabled = false;
  sg.drawImage(atlas.canvas, r.x, r.y, r.w, r.h, 0, 0, sil.width, sil.height); sg.globalCompositeOperation = "source-in"; sg.fillStyle = "#3b2d4f"; sg.fillRect(0, 0, sil.width, sil.height);
  for (const [dx, dy] of [[0, k], [2 * k, k], [k, 0], [k, 2 * k]]) g.drawImage(sil, dx, dy);
  g.drawImage(atlas.canvas, r.x, r.y, r.w, r.h, k, k, r.w * k, r.h * k);
  // 색감을 원소 아이콘처럼 진하게: 채도 1.45배 · 아주 밝은 면은 살짝 낮춤(흰 반짝임은 유지)
  const d = g.getImageData(0, 0, c.width, c.height), q = d.data;
  for (let i = 0; i < q.length; i += 4) {
    if (!q[i + 3]) continue;
    const R = q[i], G = q[i + 1], B = q[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    if (mx - mn < 18) continue;
    const m = (R + G + B) / 3, f = mx > 225 ? .9 : 1;
    q[i] = Math.max(0, Math.min(255, (m + (R - m) * 1.45) * f)); q[i + 1] = Math.max(0, Math.min(255, (m + (G - m) * 1.45) * f)); q[i + 2] = Math.max(0, Math.min(255, (m + (B - m) * 1.45) * f));
  }
  g.putImageData(d, 0, 0);
  const u = blobURL(c); OUTLINED.set(id, u); return u;
}
const hudIcon = (skill, element, branch) => {
  if (!ELEMENTS[element]) return ICO[SKILL_DEFS[skill].icon];          // 원소 고르기 전
  const k = "ab_skill_" + element + "_" + (skill === "ult" ? "burst" : skill) + "_" + String(branch || "base").toLowerCase();
  return atlas.rects[k] ? outlined(k) : actionIcon(skill, element, branch);
};
const actionIcon=(skill,element,branch)=>{
  { const k="ab_skill_"+element+"_"+(skill==="ult"?"burst":skill)+"_"+String(branch||"base").toLowerCase(); if(element&&ICO[k])return ICO[k]; }   // (1.13) 원소별 기술 아이콘(원소색 버튼과 같은 색 계열)
  if(skill!=="ult")return ICO[SKILL_DEFS[skill].icon];
  return ICO["action_ult@"+element]||ICO.icoGlob;

};
const trophyIco = (a, b, got) => {
  if(CFG.rebootUi&&got&&AB.trophy)return AB.trophy;                                     // 슬라임 모양 트로피(픽셀, 팔레트 색)
  const G = ["..1111..", ".1aabb1.", "1abbbbb1", "1b1bb1b1", "1bbbbbb1", ".111111.", "..1771..", "...77...", "..1771..", ".111111."];
  const c = document.createElement("canvas"); c.width = 8; c.height = 10; const g = c.getContext("2d");
  G.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === ".") return; g.fillStyle = PAL[ch === "a" ? (got ? a : 13) : ch === "b" ? (got ? b : 15) : ch === "7" ? (got ? 7 : 15) : 1]; g.fillRect(x, y, 1, 1); }));
  const k = document.createElement("canvas"); k.width = 32; k.height = 40; const q = k.getContext("2d"); q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, 32, 40); return blobURL(k);
};
const skinIco = k => ICO[k === "base" ? "slime" : "slime@" + k];
const css = document.documentElement.style;
if(CFG.rebootUi){
  const setButtonIcon=(id,key)=>{const b=$(id);if(b&&AB[key]){b.classList.add("asset-btn");b.style.setProperty("--btn-art",`url(${AB[key]})`);b.dataset.assetIcon=key;}};
  for(const [id,key] of Object.entries({go:"start",startBtn:"start",contBtn:"resume",lobbyBtn:"back",resumeBtn:"resume",restartBtn:"restart",fleeBtn:"exit",guideBtn:"help",orientBtn:"orientation",backupBtn:"save",codeBtn:"load",codeBtn2:"load",backupNew:"save",codeGo:"load",shopRef:"refresh",newBtn:"start",rotLand:"orientation",rotPort:"mobile"}))setButtonIcon(id,key);
  for(const [key,id] of [["lock","--px-lock"],["charge","--charge-art"]])if(AB[key])css.setProperty(id,`url(${AB[key]})`);
  if(AB.confirm)css.setProperty("--confirm-art",`url(${AB.confirm})`);
  document.documentElement.classList.add("ab-icons");
}
{ const d = (c, n = 2) => { const k = document.createElement("canvas"); k.width = k.height = n; const g = k.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); return `url(${blobURL(k)})`; };
  css.setProperty("--dith", d("#7a64a8")); css.setProperty("--dithInk", d("#3b2d4f")); }   // 반투명 대신 체크무늬(도트) 어둡게
if (ICO.jelly) document.head.insertAdjacentHTML("beforeend", `<style>.jic{background:url(${ICO.jelly}) center/100% 100% no-repeat!important;image-rendering:pixelated}</style>`);   // (0.902) 젤리 아이콘 PNG
css.setProperty("--heart", `url(${ICO.heart})`); css.setProperty("--heartE", `url(${ICO.heartE})`); css.setProperty("--heartT", `url(${ICO.heartT})`); css.setProperty("--mana", `url(${ICO.mana})`);
$("slimeIco").src = ICO.slimeUp; $("gearIco").src = ICO.uiGear; $("stoneIco").src = ICO.stone; $("pStoneIco").src = ICO.stone;
$$(".i-globe").forEach(i => (i.src = ICO.uiGlobe)); $$(".i-close").forEach(i => (i.src = ICO.uiClose)); $$(".i-key").forEach(i => (i.src = ICO.uiKey)); $$(".i-phone").forEach(i => (i.src = ICO.uiPhone));
$$(".i-dash").forEach(i => (i.src = ICO.icoDash));   // (0.8) 로비 돌진 버튼 아이콘

// ---- 말캉 버튼: 누르면 눌린 채 · 떼면 출렁 · 길게 누르면 뽀잉 커짐 ----
const jellies = new Map();
let lastScroll = 0, tapEatT = -1e9; document.addEventListener("scroll", e => { if (e.target !== document) lastScroll = performance.now(); }, true);   // 창 스크롤 시각(관성 스크롤 중 탭 방지)
let lastTouchRelease=null;
function jelly(el, onTap, snd = "click", onLong = null) {
  const o = { el, x: 0, v: 0, target: 0, g: 0, gv: 0, gt: 0, timer: 0, long: false, sx: 0, sy: 0, moved: false, rect: null, sc: null, st0: 0 };
  let lastActivation = -Infinity, pointerRejected = false;
  const activate = e => { lastActivation = performance.now(); onTap?.(e); };
  el.addEventListener("click", e => {
    if(e.detail&&lastTouchRelease&&lastTouchRelease.el!==el&&performance.now()-lastTouchRelease.t<400&&
       Math.hypot(e.clientX-lastTouchRelease.x,e.clientY-lastTouchRelease.y)<12)return;
    if (el.disabled || performance.now() - lastActivation < 450 || (pointerRejected && e.detail !== 0)) return;
    sfx.unlock(); activate(e);
  });
  el.addEventListener("pointerdown", e => {
    pointerRejected = false;
    // 누르는 순간의 영역을 기억 + 포인터 캡처: 버튼이 찌그러지며 손가락/커서 밖으로 빠져도 떼는 순간을 놓치지 않음(탭 씹힘 방지)
    const r = el.getBoundingClientRect(); o.rect = { l: r.left - 14, t: r.top - 14, r: r.right + 14, b: r.bottom + 14 };
    try { el.setPointerCapture(e.pointerId); } catch {}
    o.sc = el.closest(".dim") ? el.closest(".mlist,.panel,.skins") : null; o.st0 = o.sc ? o.sc.scrollTop : 0; o.easy = el.hasAttribute("data-easy");   // (1.13) 연못 칸: 손떨림·짧은 스크롤에 관대   // 창 안 버튼: 스크롤 중이면 누름 취소
    if (o.sc && onLong) {                                              // 창 안에서 커질 때 잘리지 않게: 가장자리 칸은 안쪽으로 커짐
      const c = o.sc.getBoundingClientRect(), m = 40;
      const hx = r.left - c.left < m ? "0%" : c.right - r.right < m ? "100%" : "50%", vy = r.top - c.top < m ? "0%" : "100%";
      el.style.transformOrigin = hx + " " + vy;
    }
    e.stopPropagation(); sfx.unlock(); o.target = 0.055; o.x = 0.045; o.v = 0.55; o.long = false; o.moved = false; o.sx = e.clientX; o.sy = e.clientY;
    if (snd) sfx.play(snd);
    if (onLong) o.timer = setTimeout(() => { if (o.moved) return; o.long = true; o.target = 0; o.gt = 0.06; o.gv += 0.45; sfx.play("boing"); navigator.vibrate?.(15);
      setTimeout(() => { o.gt = 0; onLong(); }, 220); }, 420);
  });
  el.addEventListener("pointermove", e => { if (o.target && Math.hypot(e.clientX - o.sx, e.clientY - o.sy) > (o.easy ? 18 : onLong || o.sc ? 10 : 24)) { o.moved = true; clearTimeout(o.timer); } });   // 창 안(스크롤 가능)은 10px만 움직여도 탭 아님   // 손떨림 허용(길게 누르기 있는 버튼만 엄격)
  const release = e => {
    clearTimeout(o.timer);
    if (o.target === 0 && !o.long) return;
    o.target = 0; o.v = -0.9;   // (1.22) 놓을 때 통 튕기며 복귀(말랑함 복구 · 예전보다 약하게)
    const R = o.rect, inside = !R || (e.clientX >= R.l && e.clientX <= R.r && e.clientY >= R.t && e.clientY <= R.b);
    const scrolled = o.easy ? !!o.sc && Math.abs(o.sc.scrollTop - o.st0) > 12 : performance.now() - tapEatT < 150 || o.sc && (Math.abs(o.sc.scrollTop - o.st0) > 2 || performance.now() - lastScroll < 180);   // 스크롤했거나 관성 스크롤 중 → 누름 아님
    pointerRejected = o.long || o.moved || scrolled || !inside;
    if (e.type === "pointerup" && !el.disabled && !pointerRejected) {
      if(e.pointerType==="touch")lastTouchRelease={el,t:performance.now(),x:e.clientX,y:e.clientY};
      activate(e);
    }
  };
  el.addEventListener("pointerup", release); el.addEventListener("pointercancel", release);
  el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { o.v += 0.45; sfx.play("hover"); } });
  el.addEventListener("keydown", e => { if (!e.repeat && !e.isComposing && !el.disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); o.x = 0.055; o.v = 0; sfx.play(snd || "click"); activate(e); } });
  jellies.set(el, o); return o;
}
const kick = (el, a = 0.25) => { const o = jellies.get(el); if (o) { o.x = Math.min(a,0.075); o.v = 0; } };
// (0.8) 말캉 버튼: 매 프레임 전체를 돌지 않고 움직이는 것만(누르기·꾹 누르기·코드가 흔들 때 jAct에 넣음)
const jAct = new Set();
function tickJelly(dt) {
  dt=Math.min(dt,1/30);
  for(const [el,o] of jellies){if(!el.isConnected){jellies.delete(el);jAct.delete(el);clearTimeout(o.timer);continue;}if(o.target||o.gt||o.v||o.gv||o.x||o.g)jAct.add(el);}   // 바깥 코드가 값을 바꾼 버튼도 잡음(가벼운 숫자 검사만)
  for (const el of jAct) {
    const o = jellies.get(el);
    if (!o || !el.isConnected) { jAct.delete(el); if (o && !el.isConnected) jellies.delete(el); continue; }
    o.v += (-(o.x - o.target) * 480 - o.v * 17) * dt; o.x += o.v * dt;   // (1.22) 감쇠 낮춤 → 살짝 출렁임
    o.gv += (-(o.g - o.gt) * 380 - o.gv * 22) * dt; o.g += o.gv * dt;
    if (Math.abs(o.x) + Math.abs(o.v) + Math.abs(o.g) + Math.abs(o.gv) < 2e-3 && !o.target && !o.gt) { o.x = o.v = o.g = o.gv = 0; if (el.style.transform) { el.style.transform = ""; el.style.willChange = ""; } jAct.delete(el); continue; }
    if (!el.style.willChange) el.style.willChange = "transform";   // 움직이는 동안만 레이어(원래 크기로 그린 뒤 늘림 → 테두리 유지)
    const k=Math.max(-.07,Math.min(.085,o.x+o.g))*(el.classList.contains("card")?.35:1);   // (1.22) 가로로 퍼지고 세로로 눌리는 말랑 변형
    el.style.transform = 'scale('+(1+k).toFixed(3)+','+(1-k*.7).toFixed(3)+')';
  }
}

// ---- 게임 상태 · 프리셋(다음 판에도 유지) ----
let s = null, seed = (Date.now() % 100000) | 0, acc = 0, last = 0, frame = 0, animT = 0, open = [], selSlot = 0, redraw = true;
// 시작 기술: 로비(워프 게이트)에서 판마다 하나만 고름. 저장: proto.start
const triMode=true;
let startSkill = "dash"; try { startSkill = SKILLS[localStorage.getItem("proto10.start")] ? localStorage.getItem("proto10.start") : "dash"; } catch {}
// ---- 장면: 타이틀 → 로비 → (워프 게이트) → 전투 → (사망) → 로비/다시 ----
let scene = "title", diff = "normal", busy = false;
let autoBot = null, botRng = null, botWait = 0, botNext = 0, auraN = 0;   // 개발자 자동 플레이(아래 botTick)
// (1.13) 타이틀: 글꼴과 첫 그림이 준비된 뒤에 보여줌(예전 모습 깜빡임 방지 · 최대 1.5초 대기)
{ const boot = () => document.body.classList.add("booted"); Promise.race([Promise.all([document.fonts?.ready, new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))]), new Promise(r => setTimeout(r, 1500))]).then(boot, boot); }
const bannerQ = []; let tipQ = null;                                // 알림 대기열(겹침 방지)
// (0.7) 시작 슬라임(부화장): 기기에 저장(goo.species) · 끝낸 판 수로 해금 · CFG.species = false면 항상 기본
let species = "base"; try { const v = localStorage.getItem("goo10.species"); if (SPECIES[v]) species = v; } catch {}
const speciesOpen = k => meta.total.runs >= SPECIES[k].unlock;
const stageSong = i => ["battle", "battle", "battle2", "swamp", "cave"][i] || "battle";   // (0.91) 단계마다 다른 곡(4·5단계 새 곡)
const curSpecies = () => (CFG.species && SPECIES[species] && speciesOpen(species) ? species : "base");
// (0.9) 모드: 일반·보스 러시·무한·오늘의 도전. 해금 = MODES[k].need(누적 클리어·판 수) · 개발자 옵션이면 전부 열림
let mode = "normal"; try { mode = MODES[localStorage.getItem("proto10.mode")] ? localStorage.getItem("proto10.mode") : "normal"; } catch {}
const modeOpen = k => { const N = MODES[k] && MODES[k].need; return !N || devUnlocked || ((meta.total.clears || 0) >= (N.clears || 0) && (meta.total.runs || 0) >= (N.runs || 0)); };
const curMode = () => (CFG.modes && MODES[mode] && modeOpen(mode) ? mode : "normal");
const DAILY_SK = ["dash", "shot", "devour", "glob", "acid", "split"];
function daily() {                                                   // 오늘의 도전: 날짜 → 시드 · 시작 슬라임 · 시작 기술(모두 같은 판)
  const day = dayKey(); let h = 2166136261; for (const c of "proto" + day) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const seedD = (h >>> 0) % 2147483647 || 1, spc = Object.keys(SPECIES), r = n => (seedD >>> (n * 3)) % 97;
  return { day, seed: seedD, species: CFG.species ? spc[r(1) % spc.length] : "base", skill: DAILY_SK[r(2) % DAILY_SK.length], done: !!(meta.daily && meta.daily.day === day) };
}
const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
function modeRec(k) {                                                // 모드 버튼 아래 한 줄: 최고 기록
  const B = meta.best || {};
  if (k === "rush") return B.rush ? `최고 ${fmtT(B.rush)}` : "기록 없음";
  if (k === "endless") return B.endless ? `최고 ${B.endless.loop}바퀴` : "기록 없음";
  if (k === "daily") { const D = meta.daily; return D && D.day === dayKey() ? `오늘: 보스 ${D.boss}${D.clear ? " · 클리어" : ""}` : "오늘 첫 판 기록"; }
  return MODES[k].desc;
}
const EGG = ["...1111...", "..122221..", ".12322221.", ".12322221.", "1222222221", "1222222221", "1222222231", "1222222331", ".12223331.", "..133331..", "...1111..."];   // 알 도트(1 외곽선 · 2 몸 · 3 그늘/빛)
const eggIco = (k, big) => { const E = SPECIES[k].egg, c = document.createElement("canvas"); c.width = 10; c.height = 11; const g = c.getContext("2d");
  EGG.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === ".") return; g.fillStyle = PAL[ch === "1" ? 1 : ch === "2" ? E[0] : (y < 5 ? 12 : E[1])]; g.fillRect(x, y, 1, 1); })); return c.toDataURL(); };
function drawHatch() {
  $("spcList").innerHTML = Object.entries(SPECIES).filter(([k,K])=>!K.extra&&!K.start).map(([k, K]) => { const o = speciesOpen(k);
    return `<button class="jelly px ${o ? "" : "locked"} ${k === curSpecies() ? "butter" : ""}" data-spc="${k}" aria-pressed="${k === curSpecies()}"><img src="${eggIco(k)}" alt=""><span><b>${K.name}</b><small>${o ? K.desc : `판 ${K.unlock}번 끝내면 열려요`}</small></span></button>`; }).join("");
  $$("[data-spc]").forEach(b => jelly(b, () => {
    const k = b.dataset.spc; if (!speciesOpen(k)) { sfx.play("locked"); kick(b, 0.35); toast(`판 ${SPECIES[k].unlock}번 끝내면 열려요`); return; }
    species = k; try { localStorage.setItem("goo10.species", k); } catch {} sfx.play("skin"); kick(b, 0.4); $$("[data-spc]").forEach(q => { const on = q === b; q.classList.toggle("butter", on); q.setAttribute("aria-pressed", on); }); if (s && s.lobby) s.species = k;
    setTimeout(() => { if (open.at(-1) === "hatchDim") closeDim(); }, 180);   // 고르면 잠깐 눌림 연출 후 자동으로 닫힘(언어 창과 같음)
  }, "click"));
}
let skin = "base"; try { const k = localStorage.getItem("goo10.skin"); skin = SKINS[k] && !SKINS[k].effectColor ? k : "base"; } catch {}   // (1.13) 원소 스킨은 연못에서 고르지 않음(전투 원소가 정함)
let hat = null; try { hat = HATS[localStorage.getItem("goo10.hat")] ? localStorage.getItem("goo10.hat") : null; } catch {}
const hatOk = (k, sk) => !!HATS[k] && (!HATS[k].only || HATS[k].only.includes(sk));
const hatOn = () => (hat && hatOk(hat, skin) ? hat : null);   // 스킨에 맞지 않는 모자는 안 씀
// (1.13) 전투 원소 = 슬라임 외형(연못 스킨 무시) · 그 외형에 안 맞는 모자는 벗음
const elementSkin = () => { if (!s || !s.el || !CFG.playerElements || !SKINS[s.el.id]) return; s.skin = s.el.id; redraw = true; };   // 치장은 연못 스킨 기준 그대로 유지
const SCENE_BG = { title: "#3b2d4f", lobby: "#163d2c", game: "#5bbd3c" };   // 화면 밖(주소창·홈 바 아래 등)이 보여도 흰 면 대신 장면 색
function setScene(n) { input.clear(); scene = n; fit(); document.body.classList.remove("tri","classic-element-picker"); document.documentElement.style.background = document.body.style.background = SCENE_BG[n] || "#3b2d4f"; bannerQ.length = 0; tipQ = null; { const tp = $("tip"); if (tp) { tp.hidden = true; tp._tip = false; } }   /* (1.13) 로비 말풍선이 전투로 넘어오지 않게 */ document.body.classList.remove("boss"); if (n !== "game") delete document.body.dataset.el; { const bb = $("bossbar"); if (bb) { bb.hidden = true; bb._phase = undefined; } }   /* (1.13) 보스전 중 로비로 나가도 체력바가 남던 버그 */ document.body.classList.remove("scene-title", "scene-lobby", "scene-game"); document.body.classList.add("scene-" + n); $("gearIco").src = n === "game" ? ICO.uiPause : ICO.uiGear; }
// 원형 화면 전환: 원이 줄어들어 닫힘 → 장면 교체 → 원이 커지며 열림 (반지름은 6px 단위 계단 = 픽셀 느낌)
function iris(mid) {                                                 // 원형 전환: 화면 도트 해상도 캔버스에 계단진 원을 그림(픽셀 원칙, 부드러운 마스크 대신)
  if (busy) return; busy = true; input.clear(); sfx.play("warp");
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
  // 장면 교체 중 오류가 나도 전환은 끝까지(예전: 오류 시 busy가 영영 true → 모든 입력·진행 정지)
  const safe = (f, tag) => { try { f(); } catch (err) { (window.__logErr || (() => {}))(tag + ": " + String(err && err.stack || err).split("\n").slice(0, 3).join("\n")); } };
  const fin = () => { el.style.display = "none"; busy = false; };
  run(max, 0, 380, () => { safe(closeAllDims, "전환 창닫기"); safe(mid, "전환"); redraw = true; safe(at, "전환 위치"); setTimeout(() => run(0, max, 420, fin), 120); });
  setTimeout(() => { if (busy && el.style.display !== "none") fin(); }, 3000);   // 안전장치: 3초 넘게 전환 중이면 강제 해제
}
// 처음 3판은 하나씩: 1판 = 기본(돌진·카드) · 2판부터 웅덩이 색·점액 제단 · 3판부터 도전 과제 · 시작 기술 고르기(해금 2개 이상)
const feats = () => { const r = meta.total.runs; return { goo: true, altar: r >= 1, ach: r >= 2 }; };
const lobbyHide = () => ["cart"];                                   // (1.13) 떠돌이 상인은 팔 물건이 없어 숨김 · 필수 4종은 항상 보임
const FEAT_MSG = { altar: ["점액 제단이 열렸어요!", "젤리로 영구 강화 · 로비 오른쪽"], ach: ["도전 과제가 열렸어요!", "점액 제단에서 확인"] };
function featNews() {                                                // 새로 열린 기능을 로비에서 한 번 알림
  const f = feats(), seen = meta.seen || (meta.seen = []), n = Object.keys(FEAT_MSG).find(k => f[k] && !seen.includes(k));
  if (!n) return; seen.push(n); saveMeta(); setTimeout(() => { banner(FEAT_MSG[n][0], FEAT_MSG[n][1]); sfx.play("slotOpen"); }, 700);
}
const lobbyFlags = () => ({ pond: !!meta.fresh.pond, hall: !!meta.fresh.hall, honors: [...meta.honors], shop: meta.total.runs > 0 && meta.shopSeen !== dayKey() });   // 로비 그림용: 새 항목 느낌표 · 트로피
function goLobby() {
  iris(() => { ov.hidden = true; s = createLobby({ skin, hat: hatOn(), flags: lobbyFlags(), portrait: VH > VW, hide: lobbyHide(), species: curSpecies() }); setScene("lobby"); sfx.setBgm("lobby"); acc = 0; syncRunBtn(); if (!updNews()) featNews(); if (s.lobby.v === 2 && meta.total.runs === 0) tip("lobbyV2", "시설 이름을 보고 가까이 가면 F / 버튼으로 열어요 · 워프 게이트에서 출발!", 1); });   // 업데이트 공지 뜨면 기능 알림은 다음 로비로(겹침 금지)
}
function start() {
  redraw = true; ov.hidden = true; setScene("game"); COMBO.hidden = true; sfx.setBgm(stageSong(0));
  if (!meta.skills.includes(startSkill)) startSkill = "dash";
  const gm = curMode(), D = gm === "daily" ? daily() : null, sk0 = D ? D.skill : startSkill;
  const pickedSpecies=D?D.species:curSpecies();
  const unl = gm === "rush" ? [sk0, ...DAILY_SK.filter(k => k !== sk0 && meta.skills.includes(k))].slice(0, 3) : [sk0];   // 보스 러시: 가진 기술로 칸 3개 채워 시작
  s = createGame(D ? D.seed : ++seed, { elements:triMode, spawnR: Math.hypot(VW, VH) / 2 + 30, preset: [sk0, null, null], freeStones: dev, diff: D ? "normal" : diff, skin, hat: hatOn(), knight: hasHonor(meta, "knight"), unlocked: unl, species: triMode&&SPECIES[pickedSpecies].extra?"base":pickedSpecies, mode: gm, owned: [...meta.skills], mods: mods(meta), features: feats(), unlocks: [...meta.unlocks], curse: D ? null : curseFx(meta) });   // 오늘의 도전은 저주 없이(모두 같은 조건)
  syncRules();
  if (D) s.dailyRec = !D.done;
  document.body.classList.toggle("nogoo", !s.feat.goo);
  if(!s.el?.pending)setTimeout(() => (s?.el ? banner("삼원소","웅덩이를 밟아 원소폭발을 충전하세요") : gm === "rush" ? banner(MODES.rush.name, `${MODES.rush.dur}초 뒤 첫 보스`) : gm === "daily" ? banner(MODES.daily.name, D.done ? "연습 판(기록은 오늘 첫 판만)" : `${SPECIES[D.species].name} · ${triMode?"삼원소":SKILLS[D.skill].name}`) : banner(STAGES[0].name, gm === "endless" ? "5단계 뒤에도 계속" : "보스 처치 시 기술 해금")), 500); acc = 0; selSlot = 0; settled = null;
  juice.reset(); buildHearts(); hud(true); pickKey = ""; drawPicker(); unlockMsg = ""; holdCard = 0;          // 기술 창은 미리 만들어 둠
  warmPopups();
}
// 팝업 예열: 처음 열 때의 이미지 디코딩·레이아웃 비용을 시작 직후 보이지 않게 미리 치름
let warmed = false;
function warmPopups() {
  if (!warmed) {                                                    // 기술 칸이 열릴 때 처음 쓰는 버튼 이미지(민트·라일락·빈칸·기술 아이콘)를 미리 디코딩 → 칸 열림 끊김 방지
    warmed = true; const w = document.createElement("div"); w.className = "warmup"; w.setAttribute("aria-hidden", "true");
    w.innerHTML = ["mint", "lilac empty", "dim locked"].map(c => `<span class="round sk ${c}"><img alt=""></span>`).join("") + Object.values(SKILLS).map(k => `<img src="${ICO[k.icon]}" alt="" style="width:44px">`).join("");
    stage.append(w); setTimeout(() => w.remove(), 1500);
  }
  if (!$("cards").children.length) $("cards").innerHTML = Object.values(CARDS.rarity).map(R => `<button class="px ${R.fr} card"><span class="ci round mint"><img src="${ICO.icoAtk}" alt=""></span><b> </b></button>`).join("");   // 카드 테두리·아이콘 미리 디코딩(첫 카드 창 끊김 방지)
  // Panels are rendered only when opened; hidden preview panels must not intercept later input.
}
// 게임 이름 = 기기 언어(게임 안 언어 설정과 별개): 한국어 기기 → 프로토슬라임, 그 외 → ProtoSlime
const GAME_NAME = /^ko\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || "") ? "프로토슬라임" : "ProtoSlime";
document.title = GAME_NAME;
const LOGO = "ProtoSlime";                                           // 타이틀 제목: 모든 언어·기기에서 같은 영문 도트 로고
function screen(title, sub, btn) {
  if (title !== LOGO) title = tr(title);                                                  // 제목은 글자마다 나눠 그리므로 먼저 번역
  ov.hidden = false; ov.classList.remove("in", "lose"); void ov.offsetWidth; ov.classList.add("in");
  ov.querySelector("h1").style.setProperty("--len", [...title].length);       // 글자 수에 맞춰 크기 → 아이폰에서도 한 줄
  ov.querySelector("h1").innerHTML = [...title].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`).join("");
  ov.querySelector("p").textContent = sub; $("go").textContent = btn;
  if(CFG.rebootUi&&AB.restart){const key=btn==="다시 하기"?"restart":"start";$("go").style.setProperty("--btn-art",`url(${AB[key]})`);$("go").dataset.assetIcon=key;} $("loot").hidden = true;
  $("lobbyBtn").hidden = scene !== "game";
  $("contBtn").hidden = !(scene === "title" && loadRun());
}
const goAction = () => { if (busy) return; if (scene === "title") goLobby(); else iris(start); };
jelly($("go"), () => setTimeout(goAction, 120));
jelly($("lobbyBtn"), () => setTimeout(goLobby, 120));
jelly($("contBtn"), () => setTimeout(resumeRun, 120));
screen(LOGO, ov.querySelector("p").textContent, "시작");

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
const BASECD = { dash: [0.8, 1, 1], devour: [1, 0.6, 1] };   // 표시용 쿨타임 근사(나머지 기술은 쿨타임 고정)
const skillCd = id => {
  if(s.el) return El.cooldown(s,id);
  const m = BASECD[id] || [1, 1, 1], l = s.lv[id], br = s.branch[id]; return SKILLS[id].base.cd * (l >= 1 ? m[0] : 1) * (br === "A" ? m[1] : br === "B" ? m[2] : 1);
};
// 개발자 메뉴와 무료 강화는 현재 페이지에서만 활성화
let dev=false, devUnlocked=false;
const devVis = () => { for (const id of ["devBtn", "devAllBtn", "devLogBtn", "devBotBtn"]) $(id).classList.toggle("hide", !devUnlocked); $("devLogN").textContent = (window.__errLog || []).length; };
const stoneTxt = () => s.el?String(s.stones):`${s.stones}/${cardCost(s)}`;               // 다음 카드까지(모이면 카드 3장 중 1장)
function toggleDeveloper(){
  devUnlocked=!devUnlocked;
  dev=false;
  if(s)s.freeStones=false;
  if(!devUnlocked)juice.restoreToggles();
  CI.value="";
  codeReset();
  closeDim();
  if(open[open.length-1]==="backupDim")closeDim();
  if(!open.includes("setDim"))openDim("setDim");
  drawDev();
  if(s)hud(true);
  if(devUnlocked)sfx.play("dev");
  toast(tr(devUnlocked?"개발자 옵션 켜짐":"개발자 옵션 꺼짐"));
}
function drawDev() { devVis(); $("devBtn").setAttribute("aria-pressed", dev); $("devState").textContent = dev ? "켬" : "끔"; $("devBotBtn").setAttribute("aria-pressed", !!autoBot); $("devBotState").textContent = autoBot ? "켬" : "끔"; }
// (1.13) 개발자 자동 플레이: 밸런스 봇(숙련)이 이동·기술·카드·갈림길을 대신하고, 판이 끝나면 다음 판을 자동으로 시작(로비에서도 바로 출발)
const BOT_CFG = BOT_SKILL["숙련"];
try { if (localStorage.getItem("proto10.autobot") === "1") { botRng = botRngOf(Date.now()); autoBot = botBrain(BOT_CFG, botRng, { ui: true }); } } catch {}
function botTick() {
  if (!autoBot || busy) return;
  const top = open[open.length - 1], now = performance.now();
  if (now < botNext) return;
  if (scene === "title") { botNext = now + 800; goAction(); return; }
  if (scene === "lobby" && !top) { botNext = now + 900; iris(start); return; }
  if (scene !== "game" || !s) return;
  if (top === "cardDim" && s.offer?.length) { botNext = now + 350; choose(botPick(BOT_CFG, s.offer, botRng)); return; }
  if (top === "forkDim") { botNext = now + 350; closeDim(); return; }
  if (top && top !== "setDim") { botNext = now + 350; closeDim(); return; }
  if (s.mode !== "play" && !ov.hidden) { botNext = now + 2500; if (botWait++ > 0) { botWait = 0; iris(start); } }
}
function drawErr() { const L = window.__errLog || []; $("errList").textContent = L.length ? [...L].reverse().join("\n\n") : "기록된 에러가 없어요"; $("devLogN").textContent = L.length; }
jelly($("devLogBtn"), () => openDim("errDim"), "click");
// 진행도 초기화(설정 맨 아래): 두 번 눌러야 실행 → 젤리·마나석·해금·스킨·치장·업적 등 처음 상태로 + 클라우드도 새 저장본으로 덮어씀
let resetArm = 0;
jelly($("resetBtn"), () => {
  const b = $("resetBtn");
  if (performance.now() > resetArm) { resetArm = performance.now() + 3000; b.textContent = "정말 초기화할까요? 한 번 더 누르기"; kick(b, 0.4); sfx.play("locked");
    setTimeout(() => { if (performance.now() > resetArm) b.textContent = "진행도 초기화"; }, 3100); return; }
  meta = loadMeta(null); meta.savedAt = Date.now(); clearRun();
  try { for (const k of ["proto10.start", "proto10.tips", "goo10.skin", "goo10.hat", "goo10.devUnlock"]) localStorage.removeItem(k); localStorage.setItem("proto10.meta", JSON.stringify(meta)); } catch {}
  cloudPush(true); toast("진행도를 초기화했어요"); setTimeout(() => location.reload(), 600);
}, null);
jelly($("errClear"), () => { (window.__errLog || []).length = 0; try { localStorage.removeItem("goo10.errlog"); } catch {} drawErr(); sfx.play("tab"); }, null);
jelly($("devAllBtn"), () => { unlockAll(meta); saveMeta(); jellyHud(); if (s && s.lobby) { s.flags = lobbyFlags(); } sfx.play("dev"); toast("모두 해금 + 젤리·마나석 무제한"); }, "click");   // 개발자: 모두 해금
jelly($("devBotBtn"), () => { if (!devUnlocked) return; autoBot = autoBot ? null : botBrain(BOT_CFG, botRng = botRngOf(Date.now()), { ui: true }); try { autoBot ? localStorage.setItem("proto10.autobot", "1") : localStorage.removeItem("proto10.autobot"); } catch {} drawDev(); sfx.play("dev"); toast(autoBot ? "자동 플레이 켬 · 설정 창을 닫으면 봇이 플레이해요" : "자동 플레이 끔"); }, "click");
jelly($("devBtn"), () => { if(!devUnlocked)return; dev = !dev; if (s) s.freeStones = dev; drawDev(); if (dev) sfx.play("dev"); if (s) hud(true); }, "click");
drawDev();
// 화면 흔들림 끄기(설정, 저장)
// (0.92) 저장 백업: 진행도 + 이어하기 판을 서버(artifact db)에 두고 8자리 코드로 찾음. 헷갈리는 0·O·1·I는 안 씀
// 서버가 없는 곳(GitHub Pages·로컬 파일)은 압축한 긴 코드(PSL10A2.)로 대신함. 옛 긴 코드(PSL10A1.)도 계속 불러올 수 있음
// Unity 포팅 시: netPut·netGet만 다른 서버로 바꾸면 됨
const CODE_AZ = "ABCDEFGHJKLMNPQRSTUVWXYZ", CODE_09 = "23456789", CODE_N = 8;
const b64e = u8 => { let t = ""; for (let i = 0; i < u8.length; i += 8192) t += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(t); }, b64d = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
const pipe = async (u8, T) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(T)).arrayBuffer());
async function packSave(noRun) {
  let run = null; if (!noRun) { saveRun(); try { run = localStorage.getItem("proto10.run"); } catch {} }
  const u8 = new TextEncoder().encode(JSON.stringify({ v: UPDATE.ver, at: Date.now(), meta, run }));
  if (window.CompressionStream) try { return "PSL10A2." + b64e(await pipe(u8, new CompressionStream("deflate-raw"))); } catch {}
  return "PSL10A1." + b64e(u8);
}
async function unpackSave(raw) {                                    // 잘못된 코드면 예외
  const z = raw.startsWith("PSL10A2."); if (!z && !raw.startsWith("PSL10A1.")) throw new Error("bad");
  let u8 = b64d(raw.slice(8).replace(/\s/g, "")); if (z) u8 = await pipe(u8, new DecompressionStream("deflate-raw"));
  const o = JSON.parse(new TextDecoder().decode(u8)); if (!o.meta || typeof o.meta !== "object" || Array.isArray(o.meta) || /[<>]/.test(JSON.stringify(o.meta))) throw new Error("bad");
  if (typeof o.run !== "string" || /[<>]/.test(o.run)) o.run = null;
  return o;
}
const within = (pr, ms) => Promise.race([pr, new Promise((_, no) => setTimeout(() => no(new Error("net")), ms))]);
let netP = null;
const net = () => (netP ||= (async () => { if (!window.claude || !window.claude.use) return null; const db = await window.claude.use("db"), u = await window.claude.use("user"); return db ? { db, id: u ? await u.id() : null } : null; })().catch(() => null));
const netPaths = (N, code) => [`backups10/${code}`, ...(N.id ? [`data/users/${N.id}/backup10-${code}`] : [])];   // 공용 자리 → 쓰기 권한이 없으면 내 개인 자리
const newCode = () => { const A = CODE_AZ + CODE_09; for (;;) { const c = [...crypto.getRandomValues(new Uint8Array(CODE_N))].map(v => A[v % 32]).join(""); if (/[A-Z]/.test(c) && /\d/.test(c)) return c; } };
async function netPut(N, data) {
  for (let t = 0; t < 4; t++) { const code = newCode(), [pub, own] = netPaths(N, code); if ((await N.db.doc(pub).get()).exists) continue;
    try { await N.db.doc(pub).set({ data, at: Date.now() }); } catch (e) { if (!own) throw e; await N.db.doc(own).set({ data, at: Date.now() }); }
    return code; }
  throw new Error("net");
}
async function netGet(N, code) {                                    // 없으면 null · 서버가 확인 못 했으면 예외
  let cached = false;
  for (const q of netPaths(N, code)) { const r = await N.db.doc(q).get(); if (r.exists) return r.data().data; if (r.metadata && r.metadata.fromCache) cached = true; }
  if (cached) throw new Error("net"); return null;
}
let bkCode = null, bkBusy = false;
try { bkCode = JSON.parse(localStorage.getItem("goo10.backup")); } catch {}   // 마지막에 만든 코드 { code, at }
const dayTx = t => { const d = new Date(t), p2 = n => String(n).padStart(2, "0"); return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
function drawBackup() {
  const c = bkCode && bkCode.code, t = $("backupTxt"); t.textContent = c || "--------"; t.classList.toggle("long", !!c && c.length > CODE_N);
  $("backupCopy").disabled = !c; $("backupCopy").classList.toggle("dim", !c); $("backupCopy").classList.toggle("butter", !!c);
  $("backupAt").textContent = !c ? "아직 만든 코드가 없어요" : `${dayTx(bkCode.at)} 저장`;
  $("backupNote").textContent = c && c.length > CODE_N ? "여기는 서버가 없어서 긴 코드로 만들어요" : "코드는 만든 순간의 진행도를 담아요. 더 플레이했으면 새로 만들어요";
}
jelly($("backupBtn"), () => { drawBackup(); openDim("backupDim"); }, "click");
jelly($("backupNew"), async () => { if (bkBusy) return; bkBusy = true; $("backupNew").textContent = "만드는 중...";
  try { const N = await within(net(), 10000); let code;
    if (N) { let d = await packSave(); if (d.length > 240000) d = await packSave(true); code = await within(netPut(N, d), 15000); } else code = await packSave();
    bkCode = { code, at: Date.now() }; try { localStorage.setItem("goo10.backup", JSON.stringify(bkCode)); } catch {} drawBackup(); sfx.play("buy");
  } catch { sfx.play("locked"); toast("서버에 연결하지 못했어요. 잠시 뒤 다시 눌러요"); }
  bkBusy = false; $("backupNew").textContent = "새 코드 만들기"; }, "click");
jelly($("backupCopy"), () => { if (!bkCode) return; const no = () => toast("코드를 길게 눌러 직접 복사해요"); try { navigator.clipboard.writeText(bkCode.code).then(() => toast("코드를 복사했어요"), no); } catch { no(); } }, "click");
// 백업 코드 입력 창: 찾기 → 저장 내용 확인 → 한 번 더 눌러 바꾸기
let found = null, codeSeq = 0;
const CI = $("codeIn"), codeMsg = (tx, bad) => { $("codeMsg").textContent = tx; $("codeMsg").classList.toggle("bad", !!bad); };
const isLong = v => /^\s*PSL10A\d\./.test(v);
function codeReset() { found = null; codeSeq++; const command=CI.value==="DEV"; const ok = command || isLong(CI.value) || CI.value.length === CODE_N; $("codeGo").textContent = tr(command?(devUnlocked?"개발자 옵션 끄기":"개발자 옵션 켜기"):"저장 찾기"); $("codeGo").classList.toggle("dim", !ok); $("codeGo").classList.toggle("mint", ok); $("codeGo").classList.remove("pink"); codeMsg("백업 코드 8자리를 입력해요"); }
function openCode() { CI.value = ""; codeReset(); openDim("codeDim"); if (!coarse) setTimeout(() => CI.focus(), 60); }
jelly($("codeBtn"), openCode, "click"); jelly($("codeBtn2"), openCode, "click");
CI.addEventListener("input", e => { if (!e.isComposing && !isLong(CI.value)) { const v = CI.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_N); if (v !== CI.value) CI.value = v; } codeReset(); });
CI.addEventListener("compositionend", () => { if (!isLong(CI.value)) CI.value = CI.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_N); codeReset(); });
for (const k of ["keydown", "keyup"]) CI.addEventListener(k, e => { if (e.key === "Escape") return; e.stopPropagation(); if (k === "keydown" && e.key === "Enter" && !e.repeat && !e.isComposing) { e.preventDefault(); if (!found) codeFind(); } });   // 글자 입력이 게임 조작(WASD·R·F)으로 새지 않게
async function codeFind() {
  if(CI.value==="DEV"){toggleDeveloper();return;}
  const v = CI.value.trim(); if (!isLong(v) && v.length !== CODE_N) { sfx.play("locked"); kick($("codeGo"), 0.3); codeMsg("백업 코드는 8자리예요", true); return; }
  codeReset(); const me = codeSeq; codeMsg("찾는 중...");
  try { let raw = v;
    if (!isLong(v)) { const N = await within(net(), 10000); if (!N) { if (me === codeSeq) { sfx.play("locked"); codeMsg("여기는 서버가 없어서 긴 코드만 쓸 수 있어요", true); } return; } raw = await within(netGet(N, v), 15000); }
    if (me !== codeSeq) return; if (!raw) throw new Error("none");
    const o = await unpackSave(raw); if (me !== codeSeq) return; found = o; const m = loadMeta(JSON.stringify(o.meta));
    codeMsg(`${o.at ? dayTx(o.at) + " 저장 · " : ""}젤리 ${m.inf ? "∞" : +m.jelly || 0} · 마나석 ${m.inf ? "∞" : +m.mana || 0} · 끝낸 판 ${+m.total.runs || 0}`);
    $("codeGo").textContent = "이 저장으로 바꾸기"; $("codeGo").classList.replace("mint", "pink"); sfx.play("open");
  } catch (e) { if (me !== codeSeq) return; sfx.play("locked"); codeMsg(e.message === "net" || (e.code && e.code !== "invalid_argument") ? "서버에 연결하지 못했어요. 잠시 뒤 다시 눌러요" : "맞는 저장이 없어요. 코드를 다시 확인해요", true); }
}
jelly($("codeGo"), () => { if (!found) { codeFind(); return; } if (restoring) return;
  try { const m = loadMeta(JSON.stringify(found.meta)); m.savedAt = Date.now(); localStorage.setItem("proto10.meta", JSON.stringify(m)); if (found.run) localStorage.setItem("proto10.run", found.run); else localStorage.removeItem("proto10.run");
    restoring = true; toast("진행도를 불러왔어요. 다시 시작할게요"); setTimeout(() => location.reload(), 900);
  } catch { sfx.play("locked"); codeMsg("이 브라우저에 저장할 수 없어요", true); } }, "click");
function drawLow() { $("lowBtn").setAttribute("aria-pressed", userLow); $("lowState").textContent = userLow ? "켬" : "끔"; }
jelly($("lowBtn"), () => { userLow = !userLow; try { localStorage.setItem("goo10.low", userLow ? "1" : "0"); } catch {} drawLow(); toast(userLow ? "파티클·빛 효과를 줄였어요" : "효과를 원래대로 켰어요"); }, "click");
drawLow();
function drawShake() { $("shakeBtn").setAttribute("aria-pressed", userShake); $("shakeState").textContent = userShake ? "켬" : "끔"; }
jelly($("shakeBtn"), () => { userShake = !userShake; try { localStorage.setItem("goo10.shake", userShake ? "1" : "0"); } catch {} juice.setUserShake(userShake); drawShake(); }, "click");
drawShake();
function drawOrient() { $("orientState").textContent = ORIENT[orient]; }
const setOrient = o => { if(autoMobile)return; orient = o; try { localStorage.setItem("goo10.orient", o); localStorage.setItem("goo10.orientAsked", "1"); } catch {} applyOrient(); drawOrient(); };
jelly($("orientBtn"), () => setOrient({ auto: "land", land: "port", port: "auto" }[orient]), "click");
drawOrient();
if(autoMobile){
  $("orientBtn").hidden=true;
  $("orientBtn").style.display="none";
}
$("rotDim").hidden=true;
for(const event of ["fullscreenchange","webkitfullscreenchange"]){
  document.addEventListener(event,()=>requestAnimationFrame(()=>{applyOrient();fit();redraw=true;}));
}
// ── 판 밖 성장(점액 제단) ── 저장: proto.meta
let meta = loadMeta((() => { try { return localStorage.getItem("proto10.meta"); } catch { return null; } })()), settled = null;
if (!skinOpen(meta, skin) || SKINS[skin]?.effectColor) skin = "base";                          // 잠긴 스킨이 저장돼 있으면 기본으로
const saveMeta = () => { if (meta.inf) meta.jelly = meta.mana = 999999; if (restoring) return; meta.savedAt = Date.now(); try { localStorage.setItem("proto10.meta", JSON.stringify(meta)); } catch {} cloudPush(); };   // 개발자 무제한: 쓰고 나도 다시 채움
// ── 자동 저장 + 클라우드 저장(무료): 바뀔 때마다 이 기기(localStorage)에 즉시 저장 + Claude 계정의 개인 저장소(artifact db, data/users/<내 id>)에 4초 묶어 올림.
// 다른 기기에서 열면 더 최근 저장본을 불러옴. 로그인 안 했거나 로컬 파일이면 이 기기에만 저장. Unity 포팅 시: PlayerPrefs + (선택) 무료 클라우드(예: 플랫폼 세이브)로 교체
let cloud = null, cloudT = 0, cloudBusy = false, cloudAgain = false;
function cloudPush(now) {
  if (!cloud || restoring) return; clearTimeout(cloudT);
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
    const ref = db.doc(`data/users/${id}/save10`), snap = await ref.get();
    cloud = ref; $("saveTxt").textContent = "진행도 자동 저장: 클라우드 연결됨";
    const c = snap.exists ? snap.data() : null;
    if (c && c.meta && (c.at || 0) > (meta.savedAt || 0) && !(snap.metadata && snap.metadata.fromCache)) {   // 다른 기기에서 더 최근에 저장됨 → 불러오기
      meta = loadMeta(c.meta); try { localStorage.setItem("proto10.meta", JSON.stringify(meta)); } catch {}
      if (!skinOpen(meta, skin) || SKINS[skin]?.effectColor) skin = "base"; jellyHud(); if (s && s.lobby) { s.flags = lobbyFlags(); s.skin = skin; } toast("클라우드 저장을 불러왔어요");
    } else if (!snap.metadata || !snap.metadata.fromCache) cloudPush(true);
  } catch {}
})();
addEventListener("pagehide", () => { if (restoring) return; try { const o = JSON.parse(localStorage.getItem("proto10.meta") || "null"); if (!o || (o.savedAt || 0) <= (meta.savedAt || 0)) localStorage.setItem("proto10.meta", JSON.stringify(meta)); } catch {} cloudPush(true); });   // 더 새로운 저장본(다른 탭 등)은 덮어쓰지 않음
document.addEventListener("visibilitychange", () => { if (document.hidden) cloudPush(true); });
const runInfo = fled => ({ element:s.el?.id, newSkills: s.newSkills, kills: s.stats.kills, elites: s.stats.elites || 0, absorbed: s.stats.absorbed, bossKills: s.bossKills, clear: s.mode === "clear", maxChain: s.stats.maxChain,
  maxCombo: s.stats.maxCombo || 0, minutes: Math.floor(s.t / 60), diff: s.diff, fled, mana: s.manaGot || 0, bonus: s.forage ? s.forage.jelly : 0, cursePt: s.cursePt || 0, paid: s.paid, mode: s.event || s.gm || "normal", loop: s.loop || 0, t: s.t, day: dayKey(), dailyRec: !!s.dailyRec });
function doSettle(fled) {                                          // 판 정산(한 판에 한 번)
  if (!s || settled || scene !== "game") return;
  settled = settle(meta, runInfo(fled)); settled.paid = s.paid || null;
  saveMeta(); jellyHud(); clearRun();
}
// ---- 이어하기: 판 상태를 5초마다·일시정지·앱 전환 때 저장(proto.run) → 타이틀에서 이어하기 ----
let runSaveT = 0;
function saveRun() {
  if (restoring || scene !== "game" || !s || s.mode !== "play" || settled) return;
  try { localStorage.setItem("proto10.run", JSON.stringify({ v: 1, diff, startSkill, s: { ...s, savedBossOffer:!!s.offer?.boss, gen: [...s.gen], forage: s.forage ? { ...s.forage, gen: [...s.forage.gen] } : null, view: null, ev: [] } })); } catch {}
}
function clearRun() { if (restoring) return; try { localStorage.removeItem("proto10.run"); } catch {} }
function loadRun() { try { const o = JSON.parse(localStorage.getItem("proto10.run")); return o && o.v === 1 && o.s && o.s.mode === "play" ? o : null; } catch { return null; } }
function resumeRun(pause = true) {                                  // pause = 이어서 시작할 때 일시정지 창부터(타이틀) · 로비 '이어하기'는 바로 시작
  const o = loadRun(); if (!o || busy) return;
  iris(() => {
    ov.hidden = true; setScene("game"); COMBO.hidden = true; diff = o.diff; startSkill = o.startSkill;
    s = o.s; s.freeStones=dev; s.skin=skin; s.hat=hatOn(); if(s.offer && s.savedBossOffer) s.offer.boss=true; restoreElements(s); elementSkin(); syncRules(); sfx.setBgm(s.boss ? "boss" : stageSong(s.stage));
    s.gen = new Set(s.gen); if (s.forage) s.forage.gen = new Set(s.forage.gen); else forageInit(s, seed); s.ev = []; acc = 0; selSlot = 0; settled = null; unlockMsg = ""; holdCard = 0;   // (0.42 수정) 앞줄 주석에 묻혀 실행 안 되던 복원 코드 → 이어하기 후 s.gen.has 오류
    document.body.classList.toggle("nogoo", !(s.feat && s.feat.goo));
    juice.reset(); buildHearts(); hud(true); pickKey = ""; drawPicker(); if (pause) openDim("setDim");
  });
}
addEventListener("visibilitychange", () => {                        // 앱을 내리면 자동 일시정지 + 저장
  if (!document.hidden || scene !== "game" || !s || s.mode !== "play") return;
  saveRun(); if (!open.length && ov.hidden && !busy) openDim("setDim");
});
addEventListener("pagehide", saveRun);
function jellyHud() { const J = meta.inf ? "∞" : meta.jelly, M = meta.inf ? "∞" : meta.mana; $("jellyN").textContent = J; $("mJelly").textContent = J; $("manaN").textContent = M; $("mMana").textContent = M; $("shopMana").textContent = M; }
let metaTab = "perk", selNode = null;
// ── 점액 나무(갈림길 트리): 가지 3개 · 깊이별 줄 · 같은 배타 그룹(ex)은 한 줄에 나란히 ──
const nodeDepth = P => { let d = 0, q = P; while (q && q.parent != null) { const pid = Array.isArray(q.parent) ? q.parent[0] : q.parent; q = META.perks.find(x => x.id === pid); d++; } return d; };
const NODE_FR = { lock: "dim", buy: "butter", part: "sky", own: "mint", ex: "lilac" };
function drawTree() {
  const cols = META.tree.branches.map(B => {
    const N = META.perks.filter(P => P.br === B.id), rowsN = [];
    for (const P of N) (rowsN[nodeDepth(P)] ||= []).push(P);
    return `<div class="tcol" style="--bc:${PAL[B.col]}"><h4>${B.name}</h4>${rowsN.map((R, d) => `<div class="trow${d ? " link" : ""}${R.length > 1 ? " fork" : ""}">${R.map(P => {
      const st = nodeState(meta, P), lv = perkLv(meta, P.id);
      return `<button class="jelly px ${NODE_FR[st]} node${P.cap ? " cap" : ""}" data-node="${P.id}" aria-pressed="${selNode === P.id}" aria-label="${P.name}"><img src="${ICO[P.ico] || ICO.icoAtk}" alt=""><i class="pips">${P.cost.map((_, i) => `<u class="${i < lv ? "on" : ""}"></u>`).join("")}</i></button>`;
    }).join(R.length > 1 ? `<em class="or">/</em>` : "")}</div>`).join("")}</div>`;
  }).join("");
  return `<div class="tree">${cols}</div><p class="thint">${coarse ? "노드를 꾹 누르면 설명·구매" : "노드를 누르면 설명·구매"}</p><button class="jelly px lilac wide" id="treeReset">다시 고르기 · 갈림길만 초기화(젤리 ${META.tree.reset})</button>`;
}
const NODE_TX = { lock: "잠김 · 위 노드를 먼저 사요", buy: "구매할 수 있어요", part: "다음 단계를 살 수 있어요", own: "최대 단계", ex: "다른 갈림길을 골랐어요 · 다시 고르기로 변경" };
// 노드 설명 창(꾹 누르기 / PC 클릭): 이름·설명·단계·상태 + 구매 버튼
function openNode(id) { selNode = id; drawNode(); openDim("nodeDim"); }
function drawNode() {
  const P = META.perks.find(q => q.id === selNode); if (!P) return;
  const st = nodeState(meta, P), c = perkCost(meta, P), lv = perkLv(meta, P.id), can = (st === "buy" || st === "part") && c != null;
  $("ndIco").src = ICO[P.ico] || ICO.icoAtk; $("ndName").textContent = P.name + (P.cap ? " ★" : "");
  $("ndDesc").textContent = P.desc; $("ndPips").innerHTML = P.cost.map((_, i) => `<u class="${i < lv ? "on" : ""}"></u>`).join("");
  const ns = $("ndState"); ns.className = "nst " + st; ns.textContent = `${NODE_TX[st]} · ${lv}/${P.cost.length}단계`;
  const b = $("ndBuy"); b.disabled = !can || meta.jelly < c; b.className = `jelly px ${can ? "butter" : "dim"} wide`;
  b.innerHTML = can ? `<i class="jic"></i>${META.name} ${c} 구매` : st === "own" ? "최대" : "살 수 없음";
}
jelly($("ndBuy"), () => {
  const id = selNode;
  if (buyPerk(meta, id)) { saveMeta(); sfx.play("upgrade"); drawNode(); drawMeta(); kick($("ndBuy"), 0.4); const nb = document.querySelector(`[data-node="${id}"]`); if (nb) kick(nb, 0.45); }
  else { sfx.play("locked"); kick($("ndBuy"), 0.2); }
}, null);
function drawMeta() {
  $$("#metaDim .tabs button").forEach(b => (b.hidden = b.dataset.mt === "ach" && !feats().ach));
  jellyHud();
  $$("#metaDim .tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.mt === metaTab));
  const L = $("metaList"); let h = "";
  if (metaTab === "perk") h = drawTree();
  else if (metaTab === "curse") {                                    // 저주: 누를 때마다 단계 변경(판 시작 전 제단에서만)
    const { pt } = curseFx(meta);
    h = `<p class="mnote cpt"><b>저주 점수 ${pt} · 판이 끝날 때 젤리 +${Math.round(pt * META.curseJelly * 100)}%</b></p>` + META.curses.map(C => {
      const l = curseLv(meta, C.id), L = l ? C.lv[l - 1] : null;
      return `<div class="mrow px ${l ? "cursed" : ""}"><div class="mtxt"><b>${C.name}</b><small>${L ? L.d : C.lv.map(x => `<span>${x.d}</span>`).join(" / ")}</small><i class="pips">${C.lv.map((_, i) => `<u class="${i < l ? "on" : ""}"></u>`).join("")}</i></div>
        <button class="jelly px ${l ? "pink" : ""}" data-curse="${C.id}">${l ? `${L.pt}점` : "끔"}</button></div>`;
    }).join("") + `<p class="mnote"><span>처음 클리어 보상</span>: ${META.curseRewards.map(R => `<span>${R.pt}점 ${R.mana ? `마나석 ${R.mana}` : `${SKINS[R.skin].name} 스킨`}${(meta.curseGot || []).includes(R.pt) ? " ✓" : ""}</span>`).join(" · ")}</p>`;
  }
  else if (metaTab === "mana") h = MANA.unlocks.filter(U=>!U.skill).map(U => {                                     // 마나석으로 여는 기능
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
  $$("[data-node]").forEach(b => jelly(b, () => { if (!coarse) openNode(b.dataset.node); else toast("꾹 눌러서 설명·구매"); }, coarse ? "tab" : null, coarse ? () => openNode(b.dataset.node) : null));   // 슬라임 연못과 같은 조작: 모바일 = 꾹 · PC = 클릭
  $$("[data-curse]").forEach(b => jelly(b, () => { const l = cycleCurse(meta, b.dataset.curse); saveMeta(); sfx.play(l ? "warn" : "tab"); drawMeta(); const nb = document.querySelector(`[data-curse="${b.dataset.curse}"]`); if (nb) kick(nb, 0.35); }, null));
  const rb = $("treeReset"); if (rb) jelly(rb, () => { const back = resetForks(meta); if (back) { saveMeta(); sfx.play("slotOpen"); toast(`갈림길 초기화 · 젤리 ${back - META.tree.reset} 돌려받음`); selNode = null; drawMeta(); } else sfx.play("locked"); }, "click");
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
  { const T = $("shopDim").querySelector("h2 .grow"); if (T && !T.dataset.egg) { T.dataset.egg = 1; let n = 0, last = 0;   // (0.903) 개발자 이스터에그: 상인 창 제목을 빠르게 7번 → 전설 요리사 모자
  T.addEventListener("pointerdown", () => { const now = performance.now(); n = now - last < 600 ? n + 1 : 1; last = now; kick(T, 0.2);
    if (n >= 7 && !meta.hats.includes("chef")) { meta.hats.push("chef"); saveMeta(); sfx.play("upgrade"); toast(`전설 ${HATS.chef.name}를 얻었어요! 슬라임 연못에서 써 보세요`); n = 0; } }); } }
$$("[data-buy]").forEach(b => jelly(b, () => { const k = b.dataset.buy; if (buyHat(meta, k)) { saveMeta(); sfx.play("upgrade"); toast(`${HATS[k].name}: 슬라임 연못에서 써 보세요`); drawShop(); } else sfx.play("locked"); }, null));
}
jelly($("shopRef"), () => { if (refreshShop(meta)) { saveMeta(); sfx.play("slotOpen"); drawShop(); } else { sfx.play("locked"); toast(`마나석 ${SHOP.refresh}개가 필요해요`); } }, null);
$("verTxt").textContent = `${UPDATE.label} ${UPDATE.ver}`;
// (1.17) 최신 버전 자동 확인: 서버의 index.html을 캐시 없이 받아 버전이 다르면 새 버전으로 다시 불러옴(폰·홈 화면 앱이 예전 파일을 붙잡는 문제)
async function checkLatest() {
  if (!/^https?:/.test(location.protocol)) return;
  try {
    const url = location.origin + location.pathname, txt = await (await fetch(url + "?t=" + Date.now(), { cache: "no-store" })).text();
    const v = (txt.match(/ver:"([0-9.]+)"/) || [])[1];
    if (v && v !== UPDATE.ver && sessionStorage.getItem("proto.reloadFor") !== v) { sessionStorage.setItem("proto.reloadFor", v); saveRun?.(); location.replace(url + "?v=" + v); }
  } catch {}
}
checkLatest(); document.addEventListener("visibilitychange", () => { if (!document.hidden && scene !== "game") checkLatest(); });
jellyHud();
// 디버그 토스트(연출 토글 표시)
let toastT = 0;
function toast(msg) { const t = $("jtoast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 1200); }
// 웅덩이 색 게이지 HUD
const GCOL = { red: "#ff4d7d", blue: "#4aa8ff", yellow: "#ffb02e" };
$("goo").innerHTML = Object.keys(GOO.spawn).map(c => `<i data-c="${c}" style="--c:${GCOL[c]}"><b></b><em>${GOO.colors[c].fx === "공속" ? "가속" : GOO.colors[c].fx}</em></i>`).join("");
jelly($("goo"), () => openDim("gooDim"), "click");
$("gooRows").innerHTML = ["red", "blue", "yellow"].map(c => `<div class="gr"><img src="${ICO["drop@" + c]}" alt=""><span><b style="color:${GCOL[c]}">${GOO.colors[c].name}</b> · ${({ red: "화상: 맞은 적이 2초간 불타요", blue: "둔화: 맞은 적이 느려져요", yellow: "가속: 모든 기술 쿨타임이 1.3배 빨리 차요" })[c]}</span></div>`).join("");
// 처음 몇 번만 뜨는 안내 말풍선(저장: proto.tips)
let tips = {}; try { tips = JSON.parse(localStorage.getItem("proto10.tips")) || {}; } catch {}
let tipT = 0;
function tip(key, msg, times = 2) {
  if ((tips[key] || 0) >= times) return;
  tips[key] = (tips[key] || 0) + 1; try { localStorage.setItem("proto10.tips", JSON.stringify(tips)); } catch {}
  if (!$("banner").hidden) { tipQ = msg; return; }                  // 큰 알림이 끝나면 표시
  showTip(msg);
}
// (0.8) 안내 말풍선 위치: 왼쪽 위 HUD(하트·강화석·보스 타이머·저주·버프) 바로 아래로 → 겹치지 않음(HUD 높이가 바뀌어도 따라감)
function placeTip() {
  const T = $("tip"); if (T.hidden) return;
  const h = $("hud").getBoundingClientRect(), bb = BOSSBAR.hidden ? null : BOSSBAR.getBoundingClientRect(), z = parseFloat(getComputedStyle(T).zoom) || 1;
  let y = h.bottom + 8; if (bb && bb.left < 320 && bb.bottom > y - 8) y = Math.max(y, bb.bottom + 8);
  const v = Math.round(y / z) + "px"; if (T._y !== v) { T._y = v; T.style.top = v; }
}
function showTip(msg) {
  const t = $("tip"); t.innerHTML = msg; t.hidden = false; t._tip = true; try { placeTip(); } catch {} t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
  clearTimeout(tipT); tipT = setTimeout(() => { t._tip = false; if (guideMsg) { t.innerHTML = guideMsg; t.hidden = false; } else t.hidden = true; }, 5000);   // 끝나면 첫 판 안내로 돌아감
}
// 첫 판 안내(0.42): 아직 안 해 본 것 하나만 한 줄로 · 해내면 바로 다음 줄 · 첫 판에만(두 번째 판부터 숨김)(저장 proto.guide). 말풍선(tip) 자리를 같이 씀 → 겹침 없음
const GUIDE = [
  { k: "move", t: "<b>이동</b> · WASD / 왼쪽 조이스틱" },
  { k: "kill", t: "<b>공격</b> · Space / 기술 버튼으로 적을 처치해요" },
  { k: "absorb", t: "<b>웅덩이</b> · 색 웅덩이를 밟아 흡수해요" },
  { k: "card", t: "<b>강화 카드</b> · 적이 떨군 강화석을 모으면 카드를 골라요" },
  { k: "mana", t: "<b>마나석</b> · 돌더미를 부수고 가까이 가면 주워져요" },
  { k: "boss", t: "<b>보스</b> · 시간이 다 되면 등장 · 잡으면 새 기술" },
];
let guideDone = {}; try { guideDone = JSON.parse(localStorage.getItem("proto10.guide")) || {}; } catch {}
let guideMsg = "", guideMove = 0;
const GUIDE_EV = { kill: "kill", absorb: "absorb", manaPick: "mana", stageClear: "boss" };
// ── (1.13) 첫 판 튜토리얼(원소 모드): 조작 가이드와 같은 키 그림 · PC는 키, 모바일은 실제 버튼을 깜빡여 가리킴 · 해내면 다음 단계
// 처음 3판 동안(끝내면 끝) · 저장 proto10.tut · 설정 > 조작 가이드 > 튜토리얼 다시 하기
const KC = (...k) => k.map(x => `<span class="kc">${x}</span>`).join("");
const TUT = [   // (1.13) 한 줄 · 짧게(화면을 가리지 않게)
  { k: "move", t: "이동", pc: `<span class="kc">W</span><span class="kc">A</span><span class="kc">S</span><span class="kc">D</span>`, mo: "<span>왼쪽 화면 끌기</span>" },
  { k: "kill", t: "적 처치", pc: KC("E", "클릭"), mo: "<span>빛나는 버튼</span>", hl: () => SKB[1] },
  { k: "dash", t: "대시 · 적 탄에 닿으면 흡수", pc: KC("Space"), mo: "<span>빛나는 버튼</span>", hl: () => SKB[0] },
  { k: "absorb", t: "웅덩이 밟아 폭발 게이지 충전", pc: "", mo: "" },
  { k: "card", t: "카드 고르기", pc: KC("1", "2", "3"), mo: "" },
  { k: "ult", t: "원소폭발!", pc: KC("Shift"), mo: "<span>빛나는 버튼</span>", hl: () => SKB[2] },
  { k: "boss", t: "흰 화살표가 뜨면 대시로 카운터", pc: KC("Space"), mo: "", hl: () => SKB[0] },
];
const TUT_EV = { kill: "kill", dash: "dash", absorb: "absorb", ultimate: "ult", stageClear: "boss" };
let tutDone = {}, tutForce = false; try { tutDone = JSON.parse(localStorage.getItem("proto10.tut")) || {}; tutForce = localStorage.getItem("proto10.tutForce") === "1"; } catch {}
let tutKey = "", tutHl = null;
const tutSave = () => { try { localStorage.setItem("proto10.tut", JSON.stringify(tutDone)); tutForce ? localStorage.setItem("proto10.tutForce", "1") : localStorage.removeItem("proto10.tutForce"); } catch {} };
function tutMark(k) {
  if (tutDone[k] || !TUT.some(q => q.k === k)) return;
  const cur = TUT.find(q => !tutDone[q.k]); tutDone[k] = 1;
  if (TUT.every(q => tutDone[q.k])) { tutForce = false; tutSave(); toast("튜토리얼 완료! 즐거운 모험 되세요"); sfx.play("upgrade"); }
  else { tutSave(); if (cur && cur.k === k) sfx.play("comboMark"); }
  tutShow();
}
function tutShow() {
  const el = $("tut");
  const on = scene === "game" && s && s.el && !s.el.pending && s.mode === "play" && !s.event && (tutForce || meta.total.runs < 3);   // 처음 3판(다시 하기로 언제든)
  const q = on ? TUT.find(q => !tutDone[q.k]) : null;
  if (s && s.el) s.tut113 = q && !s.boss ? q.k : null;              // 코어: 튜토리얼 전용 몬스터·보스 시계 정지
  document.body.classList.toggle("tut", !!q);
  const feed = q && q.k === "ult" && s.el.charge < 100;              // (1.23) 먼저 웅덩이를 밟아 충전 → 그다음 원소폭발 버튼
  const hl = q && coarse && q.hl && !feed ? q.hl() : null;
  if (hl !== tutHl) { tutHl?.classList.remove("tut-hl"); tutHl = hl; hl?.classList.add("tut-hl"); }
  const key = q ? q.k + (feed ? "f" : "") + (coarse ? "m" : "p") : "";
  if (key === tutKey) return; tutKey = key;
  if (!q) { el.hidden = true; return; }
  const keys = feed ? "" : coarse ? q.mo : q.pc;
  el.innerHTML = `<i class="tn">${TUT.indexOf(q) + 1}/${TUT.length}</i><b>${feed ? "웅덩이 밟기 = 폭발 충전" : q.t}</b>${keys ? `<span class="tk">${keys}</span>` : ""}<button class="jelly tskip" id="tutSkip">건너뛰기</button>`;
  el.hidden = false; el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  jelly($("tutSkip"), () => { for (const q of TUT) tutDone[q.k] = 1; tutForce = false; tutSave(); tutShow(); }, "click");
}
for (const b of $$(".tutAgain")) jelly(b, () => { tutDone = {}; tutForce = true; tutSave(); tutKey = ""; toast(scene === "game" ? "튜토리얼을 다시 시작해요" : "다음 판에서 튜토리얼을 다시 시작해요"); closeDim(); }, "click");
function guideMark(k) { if (guideDone[k]) return; guideDone[k] = 1; try { localStorage.setItem("proto10.guide", JSON.stringify(guideDone)); } catch {} guideShow(); }
function guideShow() {
  const G = GUIDE;
  const g = scene === "game" && s && !s.el && s.mode === "play" && meta.total.runs < 1 ? G.find(q => !guideDone[q.k]) : null;   // 원소 모드는 튜토리얼(tut)이 대신
  const m = g ? `<i class="gd">${G.indexOf(g) + 1}/${G.length}</i> ${g.t}` : "";
  if (m === guideMsg) return; guideMsg = m; const t = $("tip");
  if (t._tip) return;                                                 // 다른 안내가 떠 있으면 끝난 뒤 표시
  if (m) { t.innerHTML = m; t.hidden = false; try { placeTip(); } catch {} t.style.animation = "none"; void t.offsetWidth; t.style.animation = ""; } else t.hidden = true;
}
function guideTick(dt) {
  tutShow();
  if (scene === "game" && s?.el && !tutDone.move && s.mode === "play" && Math.hypot(s.p.vx, s.p.vy) > 20 && (guideMove += dt) > 0.6) tutMark("move");
  if (scene !== "game" || !s) { if (guideMsg) guideShow(); return; }
  if (!guideDone.move && s.mode === "play" && Math.hypot(s.p.vx, s.p.vy) > 20 && (guideMove += dt) > 0.8) guideMark("move");
  guideShow();
}
const GOOB = [...$("goo").children];
// 유물 상자 열기: 누르고 있는 동안만(떼거나 손가락이 벗어나면 취소)
const SITE=$("siteBtn");
jelly(SITE,()=>{
  if(scene==="game"&&!open.length&&s?.explore?.near===SITE.dataset.site)input.ui.siteTap=SITE.dataset.site;
},"click");
function siteHud(){
  const key=CFG.explore111&&s.explore?.near&&!s.boss&&!s.chestNear?s.explore.near:"";
  SITE.hidden=!key;
  if(!key||key===SITE.dataset.site&&SITE.dataset.language===document.documentElement.lang)return;
  SITE.dataset.site=key;
  SITE.dataset.language=document.documentElement.lang;
  SITE.querySelector("span").textContent=tr(key==="altar"?"제단":"정예 토벌");
  SITE.querySelector("small").textContent=key==="altar"?"♥ −"+X111.cost+" → "+tr("강화석")+" +"+X111.stones:tr("젤리")+" +"+X111.jelly+" · "+tr("강화석")+" +"+X111.huntStones;
}
const OPEN = $("openBtn");
jelly(OPEN, () => { input.ui.eTap = true; }, null);   // 한 번 누르면 개봉 시작(꾹 눌러도 됨)
OPEN.addEventListener("pointerdown", () => { input.ui.holdBtn = true; });
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) OPEN.addEventListener(ev, () => { input.ui.holdBtn = false; });
const BOON_TX = { atk: "공격력", spd: "이동 속도", haste: "쿨타임" };
let boonKey = "";
function boonHud() {                                                 // 파밍 버프·유물 표시(바뀔 때만 다시 그림)
  const F = s.forage; if (!F) return;
  const k = F.buffs.map(b => b.k + Math.ceil(b.t)).join() + "|" + F.relics.join();
  const cp = s.cursePt || 0, k2 = k + "|" + cp;
  if (k2 === boonKey) return; boonKey = k2;
  $("boons").innerHTML = (cp ? `<b class="cur" style="--bc:${PAL[11]}">저주 ${cp}</b>` : "") + F.buffs.map(b => `<b style="--bc:${PAL[FORAGE.buffs[b.k].col]}">${BOON_TX[b.k]} +${Math.round(b.v * 100)}% · ${Math.ceil(b.t)}</b>`).join("")
    + F.relics.map(id => `<b style="--bc:${PAL[11]}">${(FORAGE.relics.find(r => r.id === id) || {}).name || id}</b>`).join("");
}
const SKB = $$(".sk"), RES = $("res"), STONES = $("stones"), ATK = $("atk"), JOY = $("joy"), JOYK = JOY.firstElementChild;
function syncRules() {
  const on=!!s.el;
  SKB[1].classList.remove("charged");
  SKB[2].classList.remove("charged");
  document.body.classList.toggle("tri",on);
  document.body.classList.toggle("classic-element-picker",on&&CFG.classicElementPicker);
  $("elements").hidden=!on||!CFG.switchElements;
  $("elMeter").hidden=$("elBook").hidden=!on;
  input.ui.element=null;
  input.ui.skillTap.fill(false); input.ui.skillBtn.fill(false);
}
if(CFG.elements) {
  ov.querySelector("p").textContent="웅덩이를 밟아 원소폭발을 충전하세요";
  for(const [id,K] of Object.entries(ELEMENTS)) {
    ICO["element_"+id]=icon("element_"+id);
    for(const skill in SKILL_DEFS) {
      const key="action_"+skill+"@"+id;
      ICO[key]=icon(key);
      if(CFG.skillIcons||CFG.rebootUi)for(const branch of ["base","a","b"]){
        const asset="ab_skill_"+id+"_"+(skill==="ult"?"burst":skill)+"_"+branch;
        ICO[asset]=icon(asset,2);
      }
    }
    if(!CFG.switchElements)continue;
    const b=document.createElement("button");
    b.className="jelly"; b.dataset.element=id;
    b.style.setProperty("--tone",PAL[K.pal[1]]);
    b.style.setProperty("--accent",PAL[K.pal[2]]);
    b.innerHTML=`<kbd>${K.key}</kbd><img alt="" src="${ICO["element_"+id]}"><span>${K.name}</span>`;
    $("elements").append(b);
    jelly(b,null,null);
    b.addEventListener("pointerdown",()=>{if(!input.ui.paused && s?.el) input.ui.element=id;});
  }
  jelly($("elMeter"),()=>{ if (CFG.manualUpgrades || s?.freeStones) openDim("slimeDim"); });   // (1.13) 강화 창 제거(개발자 무료 강화만)
  
  
}
function elementHud(force) {
  const a=s.el,m=$("elMeter"),f=El.field(s),r=El.reaction(s),key=s.skin+"/"+a.id+"/"+a.field;
  if(force||m._element!==key) {
    m._element=key; if (a.id) document.body.dataset.el = a.id; else delete document.body.dataset.el; m.style.setProperty("--elColor",PAL[CFG.playerElements&&a.id?ELEMENTS[a.id].pal[2]:SKINS[s.skin].idx[1]]);
    $("fieldLine").innerHTML=`<span>${f?.name||STAGES[0].name}</span> · <span>${CFG.playerElements&&a.id?ELEMENTS[a.id].name+(r.name?" · "+r.name:""):SKINS[s.skin].name}</span>`;
    for(const b of $("elements").children) b.setAttribute("aria-pressed",String(b.dataset.element===a.id));
  }
  const focused=!!(CFG.combat109&&s.p.focusEnd>s.t);
  if(force||m._focus!==focused){
    SKB[1].classList.toggle("charged",focused);
    m._focus=focused;
  }
  const v=Math.floor(100*a.charge/UC.max);
  if(force||m._value!==v) {
    m._value=v; $("chargeBar").style.width=v+"%";
    $("chargeText").textContent=tr("원소폭발")+" "+v+"%";
    SKB[2].classList.toggle("charged",a.charge>=UC.cost);
  }
}
function hud(force) {
  if (!s || !STAGES[s.stage]) return;
  document.body.classList.toggle("dev-free", !!(s.freeStones || CFG.manualUpgrades));
  syncHearts();
  siteHud();
  const on = !!s.chestNear; if (force || OPEN._on !== on) { OPEN._on = on; OPEN.classList.toggle("on", on); if (on) kick(OPEN, 0.3); else input.ui.holdBtn = false; }
  { const c = on && s.forage.chests.find(c => c.state === "shake"), v = c ? c.prog.toFixed(2) : "0"; if (OPEN._p !== v) { OPEN._p = v; OPEN.style.setProperty("--p", v); } }   // 바뀔 때만(매 프레임 스타일 재계산 방지)
  boonHud();
  // (0.42) 마나석은 근처에서 자동으로 주움 → 줍기 버튼 없음
  stageHud(force);
  const st = stoneTxt(); if (force || STONES._v !== st) { STONES._v = st; STONES.textContent = st; }
  if(s.el) elementHud(force);
  const need = gooNeed(s); if (force || GOOB._need !== need) { GOOB._need = need; $("goo").style.setProperty("--need", need / GOO.max * 100 + "%"); }   // 흰 눈금 = 발동 기준(카드로 낮아짐)
  const aw = gooAwake(s);                                             // (0.5) 각성 색: 게이지에 ★ · 바뀌면 설명 말풍선
  if (aw !== GOOB._aw) { GOOB._aw = aw; if (aw && scene === "game") { const A = GOO.awake[aw]; tip("awake_" + aw, `★<b style="color:${GCOL[aw]}">${A.name}</b> · <span>${A.desc}</span>`, 2); } }
  for (const g of GOOB) {                                            // 10칸 단위로 끊어 바뀔 때만 갱신
    const c = g.dataset.c, q = Math.ceil(s.goo[c]), on = s.goo[c] >= need, w = c === aw;
    if (force || g._w !== w) { g._w = w; g.classList.toggle("awake", w); }
    if (force || g._q !== q) { g._q = q; g.firstChild.style.width = q / GOO.max * 100 + "%"; }
    if (force || g._on !== on) { g._on = on; g.classList.toggle("on", on); }
  }
  const atk = Math.round((s.atkMul - 1) * 100), at = ATK;
  if (at.hidden !== !atk || force) at.hidden = !atk;
  if (atk && at.dataset.v != atk) { at.dataset.v = atk; at.textContent = `공격 +${atk}%`; bump(at); }
  SKB.forEach((b, i) => {
    const id = s.slots[i], locked = i >= s.slotOpen, key = `${locked}|${id}|${s.el?.id||""}|${s.branch?.[id]||""}`, def=(s.el?SKILL_DEFS:SKILLS)[id];
    if (b.dataset.k !== key) {
      b.dataset.k = key; b.classList.toggle("locked", locked); b.classList.toggle("empty", !locked && !id);
      b.classList.toggle("mint", !locked && !!id && (!s.el || !CFG.rebootUi));
      b.classList.toggle("cream",!!s.el && CFG.rebootUi); b.classList.toggle("dim", locked); b.classList.toggle("lilac", !locked && !id);
      const im = b.querySelector("img"); if (id) im.src = s.el?hudIcon(id,s.el.id,s.branch[id]):ICO[def.icon]; else im.removeAttribute("src");   // src=""는 iOS에서 문서 재요청·디코딩 끊김
      b.dataset.lock = locked ? tr(`보스 ${i - s.slotOpen + 1}`) : "";   // 잠긴 칸: 보스를 몇 번 더 잡으면 열리는지
      b.setAttribute("aria-label", locked ? `잠긴 칸 ${i + 1}` : id ? (s.el?def.name:`${def.name} (칸 ${i + 1})`) : `빈 칸 ${i + 1}`);
    }
    const cd = CFG.styles96&&CFG.playerElements&&id==="dash"&&s.p.surfUntil>s.t ? 0 : s.el && id==="ult" ? Math.max(0,1-s.el.charge/UC.cost) : id && !locked ? Math.max(0, s.cd[id]) / skillCd(id) : 0, q = Math.ceil(Math.min(1, cd) * 24) / 24;   // 24단계로 끊어 바뀔 때만 갱신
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
    if (i >= s.slotOpen) { sfx.play("locked"); kick(b, 0.35); toast(`보스를 ${i - s.slotOpen + 1}번 더 잡으면 열려요`); return; }
    if (!s.slots[i]) { selSlot = i; openDim("slimeDim"); return; }
    input.ui.skillBtn[i] = true; input.ui.skillTap[i] = true;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => b.addEventListener(t, () => { input.ui.skillBtn[i] = false; }));
});

// ---- 팝업 스택 (열려 있으면 일시정지) ----
function openDim(id) {
  if(id==="slimeDim"&&s?.el?.pending)return;
  if (!s && !["setDim","guideDim","langDim","errDim","backupDim","codeDim"].includes(id)) return;
  if (id === "slimeDim" && scene !== "game") return;
  const el = $(id); if (!el) return;                                 // 없는 창 id → 스택이 꼬이지 않게 무시
  open=open.filter(k=>k!==id&&$(k)&&!$(k).hidden);
  open.push(id);
  el.style.visibility="";
  open.forEach((k,i)=>{$(k).style.zIndex=String(7+i);});
  if(id==="guideDim")for(const n of $$(".siteHelp"))n.hidden=!(CFG.explore111&&(scene==="game"?s.el:triMode));
  if(id==="guideDim")for(const [i,n] of $$(".combatHelp").entries()){
    n.hidden=!(CFG.combat109&&(scene==="game"?s.el:triMode));
    if(CFG.absorb110&&i%2===0)n.textContent=tr("대시 시작 0.1초 안에 날아오는 탄을 흡수해요. 다음 공격에 담아 쏜 적에게 돌려줘요.");
  }
  if(id==="guideDim") for(const n of $$("[data-tri]")) {
    n._old??=n.__ko||n.firstChild?.__ko||n.textContent;
    n.textContent=(scene==="game"?s.el:triMode)?n.dataset.tri:n._old;
  }
  el.hidden = false; input.pause(true); input.clear(); document.activeElement?.blur?.(); sfx.play("open");
  if (id === "slimeDim") drawPicker(true);
  if (id === "setDim") { drawSettings(); $("setTitle").textContent = scene === "game" ? "일시정지" : "설정"; if (scene === "game") saveRun(); }
  if (id === "guideDim") selectTab(coarse ? "mo" : "pc", true);
  if (id === "hatchDim") drawHatch();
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
  while (open.length) { const el = $(open.pop()); if (el) el.hidden = true; }
  input.pause(false); input.clear();
}
function closeDim(force) {
  if (open[open.length - 1] === "cardDim" && force !== true) return;   // 카드는 골라야 닫힘
  const id = open.pop(); if (!id) return; redraw = true;
  if (id === "forkDim" && s && s.fork) s.fork = false;              // (0.8) 갈림길을 고르지 않고 닫으면 그냥 지나감
  if ($(id)) $(id).hidden = true; input.pause(open.length > 0); input.clear(); document.activeElement?.blur?.(); sfx.play("close");
  if (id === "detailDim" && open.includes("slimeDim")) drawPicker();
}
jelly($("setBtn"), () => openDim("setDim"), "click");
jelly($("resumeBtn"), () => closeDim(), "click");
jelly($("restartBtn"), () => { if (scene !== "game" || busy) return; while (open.length) closeDim(true); doSettle(true); iris(start); }, "click");   // 빠른 다시 시작(같은 난이도·시작 기술)
jelly($("slimeBtn"), () => openDim("slimeDim"), "click");
jelly($("guideBtn"), () => openDim("guideDim"), "click");
// (0.71) 도망가기 = 판을 저장하고 로비로 잠시 나감 → 로비 '이어하기'(시작 버튼)로 이어서 · '새 게임'을 누를 때 그 판을 정산(전리품은 그때 받음)
jelly($("fleeBtn"), () => { if (scene !== "game" || busy) return; while (open.length) closeDim(true);
  const r = settlePart(meta, runInfo(true), s.paid || (s.paid = {})); saveMeta(); jellyHud(); saveRun(); goLobby();   // (0.9) 나갈 때 지금까지 전리품 정산(끝날 때는 차액만)
  setTimeout(() => banner("전리품 정산", r.jelly || r.mana ? `${META.name} +${r.jelly} · 마나석 +${r.mana} · 이어하기로 계속` : "이어하기를 누르면 그 자리부터 계속해요"), 900); }, "click");
function abandonRun() {                                              // 저장된 판을 끝내고 전리품 정산(예전 도망가기와 같음)
  const o = loadRun(); if (!o) return null;
  const S0 = s, SC0 = scene; let r = null;
  try { s = o.s; scene = "game"; settled = null; doSettle(true); r = settled; } finally { s = S0; scene = SC0; settled = null; }
  clearRun(); return r && { earned: r.earned, mana: r.mana };
}
function syncRunBtn() {                                              // 로비: 저장된 판이 있으면 시작 = 이어하기 + 아래 작은 '새 게임'
  const has = !!loadRun(); document.body.classList.toggle("hasrun", has);
  $("startBtn").firstChild.textContent = has ? "이어하기" : "시작";
  if(CFG.rebootUi&&AB.resume){const key=has?"resume":"start";$("startBtn").style.setProperty("--btn-art",`url(${AB[key]})`);$("startBtn").dataset.assetIcon=key;} $("startBtn").setAttribute("aria-label", has ? "이어하기" : "시작 (난이도 선택)");
}
function lobbyStart() {
  if (scene !== "lobby" || open.length || busy) return;
  if (loadRun()) resumeRun(false); else openDim("diffDim");
}
function newGame() {                                                  // 로비 '새 게임'(버튼 · G키): 저장된 판을 정산하고 새 판 준비
  if (scene !== "lobby" || open.length || busy) return;
  const r = abandonRun(); syncRunBtn(); jellyHud();
  if (r) banner("지난 판 정산", `${META.name} +${r.earned} · 마나석 +${r.mana}`);
  openDim("diffDim");
}
jelly($("newBtn"), newGame, "click");
$$("[data-close]").forEach(b => jelly(b, () => closeDim(), "click"));
$$(".dim").forEach(d => d.addEventListener("pointerdown", e => { if (e.target === d) closeDim(); }));
// ---- 강화 카드: 3장 중 1장 (희귀도 = 테두리 색 · 시너지 표시) ----
// 추천: 지금 상황에 가장 이득인 카드 1장(점수 3 이상일 때만). 회복 필요 > 장착 기술 진화·강화 > 시너지 > 켜진 색
function recommend(offer) {return recommendCard(s,offer);}
// 강화 카드 자동 선택: 10초 안에 안 고르면 추천 카드(없으면 점수가 가장 높은 카드)
const CARD_AUTO = 10; let cardT = CARD_AUTO;
const cardAutoOn = () => !s?.el?.pending;                                       // (0.8) 카드 자동 선택(10초)은 항상 켜짐(설정에서 끌 수 없는 기본 기능)
function autoCard(offer) { const r = recommend(offer); if (r >= 0) return r; let bi = 0, bs = -1; offer.forEach((c, i) => { const v = (c.rarity === "legend" ? 3 : c.rarity === "epic" ? 2 : 1) + (c.kind === "skill" && s.slots.includes(c.skill) ? 2 : 0); if (v > bs) { bs = v; bi = i; } }); return bi; }
function cardTick(dt) {
  if (open[open.length - 1] !== "cardDim" || !s || !s.offer || document.hidden || $("cardTimer").hidden) return;
  cardT -= dt; const el = $("cardTimer"), k = Math.max(0, cardT / CARD_AUTO), q = (Math.ceil(k * 40) / 40).toFixed(3);   // 40칸 계단(0.25초마다)만 다시 그림
  if (el._q !== q) { el._q = q; el.style.setProperty("--p", q); } const hu = cardT < 3; if (el._h !== hu) { el._h = hu; el.classList.toggle("hurry", hu); }
  if (cardT <= 0) { const sel = $("cards")._sel, i = sel >= 0 ? sel : autoCard(s.offer), b = $$("[data-card]")[i]; if (b) kick(b, 0.35); choose(i); }   // 고른 카드가 있으면 그 카드, 없으면 추천
}
function drawCards() {
  cardT = CARD_AUTO; const ct = $("cardTimer"); ct.hidden = !cardAutoOn(); ct.style.setProperty("--p", "1"); ct._q = "1.000"; ct._h = false; ct.classList.remove("hurry");
  if (!s || !s.offer) return;
  const evo=s.offer[0]?.kind==="evolve";
  $("cards").classList.toggle("evo99",evo);
  if(evo){
    ct.hidden=true;
    $("cardTitle").textContent=tr(s.offer[0].parent)+" · "+tr("카드 진화");
    $("cardDim").querySelector(".sub").textContent=tr("이번 판 동안 유지돼요");
    $("cards").innerHTML=s.offer.map((c,i)=>slotHtml(`<button class="jelly px ${i?"sky":"butter"} card epic" data-card="${i}"><span class="rar">★ ${c.path}</span><span class="ci round mint"><img src="${ICO["element_"+s.el.id]}" alt=""></span><b>${tr(c.name)}</b><small>${tr(c.desc)}</small><kbd>${i+1}</kbd></button>`)).join("");
    wireSlots($("cards"),i=>choose(i));
    return;
  }
  if(s.el?.pending){
    $("cardTitle").textContent="원소 선택";
    $("cardDim").querySelector(".sub").textContent="선택한 원소는 이번 판 동안 유지돼요";
    $("cards").innerHTML=s.offer.map((c,i)=>slotHtml(`<button class="jelly px ${c.fr} card" data-card="${i}"><span class="ci round ${c.fr}"><img src="${ICO["element_"+c.element]}" alt=""></span><b>${c.name}</b><small>${c.desc}</small><kbd>${i+1}</kbd></button>`)).join("");
    wireSlots($("cards"),i=>choose(i));return;
  }
  const rec = recommendCards(s, s.offer);
  $("cardTitle").textContent = s.offer.boss ? "보스 보상! 전설 카드" : "강화 카드!";
  $("cardDim").querySelector(".sub").textContent = s.offer.boss ? "전설 1장 확정 · 한 장을 골라요" : (s.el&&CFG.manualUpgrades?"한 장을 골라요":"한 장을 골라요 · 강화석이 모일 때마다 나와요");
  $("cards").innerHTML = s.offer.map((c, i) => {
    const R = CARDS.rarity[c.rarity] || CARDS.rarity.common, tag = c.kind==="build"?tr("공격 전환"):c.kind === "skill" ? "기술" : c.kind === "goo" ? "웅덩이" : c.syn ? "시너지" : "패시브";
    return slotHtml(`<button class="jelly px ${R.fr} card ${c.rarity}" data-card="${i}"><span class="rar">${AB[c.rarity]?`<img class="rarity-art" src="${AB[c.rarity]}" alt="">`:""}${R.name} · ${tag}</span><span class="ci round mint"><img src="${s.el?cardIco113(c):(CFG.rebootUi&&AB[(({magnet:"magnet",gulp:"charge",deepGulp:"charge",gooShield:"defense",tough:"defense",golden:"recovery",undying:"recovery"})[c.id])])||ICO[c.icon] || ICO.icoAtk}" alt=""></span><b>${CFG.live97.evolution&&s.bossKills>0&&c.kind==="build"?"★ ":""}${tr(c.name)}</b><small>${tr(c.desc)}${c.kind==="build"&&c.syn?" · "+tr(c.combo)+(c.bonus96?" + "+tr(c.bonus96):""):""}</small>${c.syn ? `<span class="syn">시너지</span>` : ""}${rec.includes(i) ? `<span class="rec">추천</span>` : ""}<kbd>${i + 1}</kbd></button>`);
  }).join("");
  wireSlots($("cards"), i => choose(i));                             // (0.8) 카드 누름 = 고르기만 · 아래 '선택' 버튼 = 확정
  $$("[data-card]").forEach((b, i) => { b.style.animationDelay = i * 0.06 + "s"; });   // 등장은 CSS 애니메이션만(카드 3장 JS 스프링 동시 구동 = 모바일 끊김 원인)
}
// (1.13) 카드 그림: 기술 카드는 그 기술·분기 아이콘, 패시브는 효과 아이콘(전부 같은 원소 그림이라 구분이 안 되던 것)
function cardIco113(c) {
  const el = s.el.id;
  if (c.kind === "skill") { const k = "ab_skill_" + el + "_" + (c.skill === "ult" ? "burst" : c.skill) + "_" + (c.branch || s.branch[c.skill] || "base").toLowerCase(); if (ICO[k]) return ICO[k]; }
  return (c.kind !== "skill" && c.kind !== "element" && ICO[c.icon]) || ICO["element_" + el];
}
function choose(i) {
  if (!s || !s.offer || !open.includes("cardDim")) return;
  const c = s.offer[i]; if (!c) return; guideMark("card"); if (c.kind !== "element") tutMark("card");                              // (수정) 카드가 2장 이하일 때 3번 키 → TypeError
  if(!pickCard(s,i)){const boss=!!s.offer.boss;s.offer=s.offer.filter(c=>c.kind!=="skill"||!s.el||El.cards(s).some(k=>k.skill===c.skill&&k.branch===c.branch));if(!s.offer.length){s.offer=null;closeDim(true);}else{s.offer.boss=boss;drawCards();}return;} sfx.play(c.rarity === "epic" ? "comboMark" : "upgrade");
  if(s.offer?.[0]?.kind==="evolve"){flush();saveRun();drawCards();return;}
  closeDim(true); flush(); hud(true); if(c.kind==="element"){elementSkin();drawPicker(true);} saveRun();
}
// One keyboard router: modal commands before gameplay, regardless of focused HUD button.
function routeKey(e) {
  const code = keyCode(e), enter = code === "Enter" || code === "NumpadEnter";
  const consume = () => { e.preventDefault(); e.stopPropagation(); };
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (editableKeyTarget(e) && code !== "Escape") return;
  sfx.unlock();
  if (busy) return;
  // Ignore stale hidden entries before routing, even before the next animation frame.
  open = open.filter(id => $(id) && !$(id).hidden);
  input.pause(open.length > 0);
  const top = open.at(-1);
  if (code === "Escape") {
    consume();
    if (e.repeat) return;
    if (!$("rotDim").hidden) return;
    if (top === "cardDim" || !top) { kick($("setBtn"), 0.3); openDim("setDim"); }
    else closeDim();
    return;
  }
  if (!$("rotDim").hidden) return;
  if (code === "KeyR" && scene === "game" && ov.hidden && (!top || top === "slimeDim")) {
    consume();
    if (!e.repeat) { if (top) closeDim(); else if (!(typeof s !== "undefined" && s?.el && !CFG.manualUpgrades && !s.freeStones)) { kick($("slimeBtn"), 0.3); openDim("slimeDim"); } }
    return;
  }
  const root = top === "cardDim" ? $("cards") : top === "forkDim" ? $("forkCards") : null;
  if (top === "cardDim" && enter && $("cards")._sel >= 0 && $("cardGo")._pick) { consume(); if (!e.repeat) { kick($("cardGo"), 0.35); $("cardGo")._pick?.(); } return; }   // (1.22) Enter = 선택 버튼
  if (root && /^(Digit|Numpad)[1-3]$/.test(code)) {
    consume();
    if (e.repeat) return;
    const i = +code.slice(-1) - 1, sl = root.querySelectorAll(".cslot")[i];
    if (sl?.querySelector(".cpick")) {
      if (root._sel === i && root.id !== "cards") sl.querySelector(".cpick").dispatchEvent(new Event("keypick"));
      else { kick(sl.querySelector(".card"), 0.35); selectSlot(root, i); }
    }
    return;
  }
  if (root && enter && root._sel >= 0) {
    consume();
    if (!e.repeat) root.querySelectorAll(".cslot")[root._sel]?.querySelector(".cpick")?.dispatchEvent(new Event("keypick"));
    return;
  }
  if (top) {
    if ((enter || code === "Space") && e.target?.closest?.("button") && !$(top).contains(e.target)) { consume(); return; }
    if (code === "KeyF" && scene === "lobby" && ["skinDim","diffDim","metaDim","hallDim","hatchDim","shopDim"].includes(top)) {
      consume(); if (!e.repeat) closeDim();
    }
    return;
  }
  if (!ov.hidden) {
    if (e.target?.closest?.("button")) return;
    if (enter || code === "Space") { consume(); if (!e.repeat) { kick($("go")); sfx.play("click"); setTimeout(goAction, 120); } }
    return;
  }
  if (devUnlocked && scene === "game" && /^Digit[0-7]$/.test(code)) {
    consume(); if (!e.repeat) { const m = juice.toggleKey(code.slice(5)); if (m) toast(m); } return;
  }
  if (code === "KeyG" && scene === "lobby" && document.body.classList.contains("hasrun")) {
    consume(); if (!e.repeat) { kick($("newBtn"), 0.3); newGame(); } return;
  }
  if (enter && scene === "lobby") {
    consume(); if (!e.repeat) { kick($("startBtn"), 0.3); lobbyStart(); } return;
  }
  if (input.keyDown(e)) consume();
}
addEventListener("keydown", routeKey, true);

// 옷장 나무: 스킨 교체(다음 판에도 유지)
let buyAsk = { k: null, t: 0 };
function drawSkins() {
  const fresh = meta.fresh.skin;
  $("skins").innerHTML = Object.entries(SKINS).filter(([, K]) => !K.effectColor).map(([k, K]) => { const o = skinOpen(meta, k), A = !o && (META.achievements.find(A => A.reward.skin === k) || META.honors.find(H => k === "hero" && H.id === "hero"));
    const pr = !o && skinPrice(k);
    return `<button class="jelly px ${o ? "" : "locked"}" data-skin="${k}" data-easy aria-pressed="${k === skin}"><img src="${skinIco(k)}" alt="">${o ? "" : `<span class="lock"></span>`}<span>${o ? K.name : pr ? `<i class="mic"></i>${pr}` : A ? A.name : K.curse ? `저주 ${K.curse}점 클리어` : "잠김"}</span>${fresh === k ? `<span class="newb">N</span>` : ""}</button>`; }).join("");
  const pickSkin = b => {                                              // (1.13) 탭 한 번으로 장착 · 구매는 한 번 더 눌러 확정
    const k = b.dataset.skin;
    if (!skinOpen(meta, k) && skinPrice(k) && (buyAsk.k !== k || performance.now() - buyAsk.t > 2500)) { buyAsk = { k, t: performance.now() }; kick(b, 0.3); toast(`한 번 더 누르면 마나석 ${skinPrice(k)}개로 구매해요`); return; }
    if (!skinOpen(meta, k) && skinPrice(k)) { buyAsk = { k: null, t: 0 }; if (buySkin(meta, k)) { saveMeta(); jellyHud(); sfx.play("upgrade"); toast(`${SKINS[k].name} 스킨을 샀어요`); } else { sfx.play("locked"); kick(b, 0.35); toast(`마나석 ${skinPrice(k)}개가 필요해요 (보유 ${meta.mana})`); return; } }
    if (!skinOpen(meta, k)) { sfx.play("locked"); kick(b, 0.35); return; }
    skin = k; try { localStorage.setItem("goo10.skin", skin); } catch {}
    if (hat && !hatOk(hat, skin)) toast(`${HATS[hat].name}는 ${HATS[hat].only.map(x => SKINS[x].name).join("·")} 슬라임만 쓸 수 있어 벗었어요`);
    if (meta.fresh.skin === k) { meta.fresh.skin = null; saveMeta(); }
    if (s) { s.skin = skin; s.hat = hatOn(); } redraw = true; drawSkins(); kick(b, 0.4); sfx.play("skin");
  };
  $$("[data-skin]").forEach(b => jelly(b, () => pickSkin(b), "tab"));
  // 치장(모자): 얻은 것만. 스킨이 맞지 않으면 장착 불가 메시지
  const hs = Object.entries(HATS).filter(([k]) => meta.hats.includes(k));
  $("hats").hidden = !hs.length;
  $("hats").innerHTML = hs.length ? `<p class="hint">치장</p>` + hs.map(([k, H]) => `<button class="jelly px ${hatOn() === k ? "butter" : ""}" data-hat="${k}" data-easy aria-pressed="${hat === k}"><img src="${ICO["hat_" + k]}" alt=""><span>${H.name}</span><small>${H.rar === "legend" ? "전설 · " : ""}${H.only ? H.only.map(x => SKINS[x].name).join("·") + " 전용" : "모든 스킨"}</small></button>`).join("") : "";
  $$("[data-hat]").forEach(b => jelly(b, () => {
    const k = b.dataset.hat, H = HATS[k];
    if (hat === k) hat = null;
    else if (!hatOk(k, skin)) { sfx.play("locked"); kick(b, 0.35); toast(`${H.name}는 ${H.only.map(x => SKINS[x].name).join("·")} 슬라임만 쓸 수 있어요`); return; }
    else hat = k;
    try { hat ? localStorage.setItem("goo10.hat", hat) : localStorage.removeItem("goo10.hat"); } catch {}
    if (s) s.hat = hatOn(); redraw = true; drawSkins(); kick(b, 0.4);
  }, "skin"));
}
// 명예의 전당: 난이도별 첫 클리어 트로피 + 도전 과제 기록
function drawHall() {
  const book=CFG.stamps112?'<p class="hint">'+tr("원소 승리 도장")+' · '+meta.stamps112.length+'/9</p>'+STAMPS112.map(h=>{
    const keys=stampKeys(h),got=k=>meta.stamps112.includes(k);
    const label=h.element?tr(ELEMENTS[h.element].name):tr("전체 난이도");
    const detail=h.element?keys.map(k=>(got(k)?"★":"☆")+tr(DIFFS[k.split(".")[1]].name)).join("  "):tr("일반 모드 승리")+" "+keys.filter(got).length+"/9";
    return `<div class="mrow px"><img class="troph" src="${ICO["hat_"+h.id]}" alt=""><div class="mtxt"><b>${label} · ${tr(h.name)} ${meta.hats.includes(h.id)?"★":""}</b><small>${detail}</small></div></div>`;
  }).join(""):"";
  $("hallList").innerHTML = book+META.honors.map(H => { const got = meta.honors.includes(H.id);
    return `<div class="mrow px ${got ? "" : "off"}"><img class="troph" src="${trophyIco(H.col[0], H.col[1], got)}" alt=""><div class="mtxt"><b>${H.name}${got ? " ★" : ""}</b><small>${H.desc}</small><small>보상: ${H.reward}</small></div></div>`; }).join("")
    + (CFG.clearPrizes?`<p class="hint">${tr("승리 수집품")}</p>`+CLEAR_PRIZES.map(h=>{
      const ok=meta.hats.includes(h.id),n=Math.min(h.need,prizeProgress(meta,h)),tier=h.diff?tr(DIFFS[h.diff].name):tr("전체 난이도");
      return `<div class="mrow px"><img class="troph" src="${ICO["hat_"+h.id]}" alt=""><div class="mtxt"><b>${tr(h.name)} ${ok?"★":""}</b><small>${tier} · ${tr("일반 모드 승리")} ${n}/${h.need} · ${ok?tr("슬라임 연못"):tr("미획득")}</small></div></div>`;
    }).join(""):"")
    + `<p class="hint">도전 과제 ${meta.ach.length}/${META.achievements.length}</p>` + META.achievements.map(A => `<div class="mrow px ${meta.ach.includes(A.id) ? "" : "off"}"><div class="mtxt"><b>${A.name}${meta.ach.includes(A.id) ? " ★" : ""}</b><small>${A.desc}</small></div></div>`).join("");
}
// 워프 게이트: 난이도 선택 → 원형 전환 → 전투
const DCOL = { easy: "mint", normal: "butter", hard: "pink" };
function drawDiffs() {
  $("ruleset").hidden=true; $("elIntro").hidden=true;   // (1.22) 조작키 안내 숨김
  for(const b of $("ruleset").children) {
    const active=(b.id==="newRules")===triMode;
    b.classList.toggle("mint",active); b.classList.toggle("cream",!active);
    b.setAttribute("aria-pressed",String(active));
  }
  const MW = $("modes"), gm = curMode(); MW.hidden = !CFG.modes; $("modesSub").hidden = !CFG.modes;
  MW.innerHTML = Object.entries(MODES).map(([k, M]) => { const o = modeOpen(k), N = M.need || {};
    return `<button class="jelly px ${k === gm ? "butter" : o ? "" : "dim"}" data-mode="${k}" aria-pressed="${k === gm}"><b>${o ? M.name : "잠김"}</b><small>${o ? modeRec(k) : N.clears ? "한 번 클리어하면 열림" : "한 판 하면 열림"}</small></button>`; }).join("");
  $$("[data-mode]").forEach(b => jelly(b, () => { const k = b.dataset.mode; if (!modeOpen(k)) { sfx.play("locked"); kick(b, 0.35); toast(`${MODES[k].name}: ${MODES[k].need.clears ? "일반 모드를 한 번 클리어하면 열려요" : "한 판을 하면 열려요"}`); return; }
    mode = k; try { localStorage.setItem("proto10.mode", k); } catch {} drawDiffs(); kick($(`[data-mode=${k}]`), 0.4); sfx.play("equip"); }, null));
  if (gm === "daily") {                                              // 오늘의 도전: 슬라임·기술·난이도 고정
    const D = daily(); $("starts").hidden = true; $("startsSub").hidden = true; $("spcSub").hidden = false;
    $("spcSub").innerHTML = `<b>${SPECIES[triMode&&SPECIES[D.species].extra?"base":D.species].name}</b> · <span>${triMode?"삼원소":SKILLS[D.skill].name}</span> · <span>${D.done ? "연습 판" : "오늘 첫 판 기록"}</span>`;
    $("diffs").innerHTML = `<button class="jelly px butter" data-diff="normal"><b>${tr(DIFFS.normal.name)}</b><small>${tr("보상")} ×${META.diffMul.normal} · 오늘의 도전은 보통 고정</small></button>`;
    $$("[data-diff]").forEach(b => jelly(b, () => { diff = "normal"; closeDim(); setTimeout(() => iris(start), 80); }, "click")); return;
  }
  const SPK = curSpecies(), SPC = SPECIES[SPK]; $("spcSub").hidden = SPK === "base"; $("spcSub").innerHTML = SPK === "base" ? "" : `<b>${SPC.name}</b> · <span>${triMode&&SPC.extra?"삼원소에서는 기본 슬라임 능력 적용":SPC.desc}</span>`;
  const one = triMode || meta.skills.length < 2 || !!(CFG.species && SPC.start); $("starts").hidden = one; $("startsSub").hidden = one;   // 먹보 = 시작 기술 고정   // 해금 기술이 하나뿐이면 고를 게 없으니 숨김
  $("starts").innerHTML = Object.entries(SKILLS).sort(([a], [b]) => (skillBoss(a)?.stage ?? (META.startSkills.includes(a) ? 0 : 9)) - (skillBoss(b)?.stage ?? (META.startSkills.includes(b) ? 0 : 9))).map(([id, K]) => { const o = meta.skills.includes(id), B = skillBoss(id);
    return `<button class="jelly px ${id === startSkill ? "butter" : o ? "" : "dim"} st${o ? "" : " locked"}" data-start="${id}" aria-pressed="${id === startSkill}" aria-label="${K.name}${o ? "" : " (잠김)"}">${o ? `<img src="${ICO[K.icon]}" alt="">` : `<span class="lock"></span>`}<span class="nm">${o ? K.name : B ? `${B.stage}단계` : "마나석"}</span></button>`; }).join("");   // 잠김: 아이콘 자리에 자물쇠(가운데) + 짧은 이름(버튼 밖 넘침 방지)
  $$("[data-start]").forEach(b => jelly(b, () => { const id = b.dataset.start; if (!meta.skills.includes(id)) { sfx.play("locked"); kick(b, 0.35); toast(skillBoss(id) ? `${SKILLS[id].name}: ${skillBoss(id).stage}단계 보스를 처음 잡으면 해금` : `${SKILLS[id].name}: 점액 제단 마나석 탭에서 해금`); return; }
    startSkill = id; try { localStorage.setItem("proto10.start", id); } catch {} drawDiffs(); kick($(`[data-start=${id}]`), 0.4); sfx.play("equip"); }, null));
  $("diffs").innerHTML=Object.entries(DIFFS).map(([k,D])=>{
    const h=META.honors.find(x=>x.diff===k),record=meta.best?.byDifficulty?.[k];
    const prize=tr({easy:"트로피",normal:"원소 피해 +10%",hard:"용사 스킨"}[k]);
    const best=record?Math.floor(record.best/60)+":"+String(record.best%60).padStart(2,"0"):"";
    let goal=gm!=="normal"?"":record?tr("최고 기록")+" "+best+" · "+record.clears+"★":meta.honors.includes(h.id)?"✓ "+prize:tr("첫 승")+" · "+prize;
    const h2=CLEAR_PRIZES.find(h=>h.diff===k);
    if(CFG.clearPrizes&&gm==="normal"&&meta.honors.includes(h.id)&&!meta.hats.includes(h2.id))goal=tr(h2.name)+" "+prizeProgress(meta,h2)+"/"+h2.need+" ★";
    return `<button class="jelly px ${DCOL[k]||""}" data-diff="${k}"><b>${tr(D.name)}</b><small>${tr("보상")} ×${META.diffMul[k]}</small>${goal?`<span class="prize">${goal}</span>`:""}</button>`;
  }).join("");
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
    const mb = $$(`.mute[data-k=${k}]`)[0]; mb.querySelector("img").src = m || v === 0 ? ICO.uiMute : (k==="bgm"&&AB.music?AB.music:ICO.uiSound);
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

// ---- 기술 선택창: 아이콘+이름만 · 탭 장착 · 칸으로 끌어놓기 · 길게 누르면 설명 ----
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
  if(s.el?.pending)return;
  $("pStones").textContent = stoneTxt();
  if(s.el && CFG.classicElementPicker) { drawClassicElementPicker(); return; }
  if(s.el) {
    const f=El.field(s),E=CFG.playerElements?ELEMENTS[s.el.id]:SKINS[s.skin];
    const free=(CFG.manualUpgrades||s.freeStones)?El.cards(s):[];
    const rows=!CFG.playerElements?"":(CFG.switchElements?Object.keys(ELEMENTS):[s.el.id]).map(id=>{
      const R=El.reaction(s,id),k=ELEMENTS[id];
      return `<small><b>${CFG.switchElements?k.key:""} <span>${k.name}</span></b> · <span>${R.name||["화상","둔화","지속 피해 지대"][Object.keys(ELEMENTS).indexOf(id)]}</span> <span>${R.desc||""}</span></small>`;
    }).join("");
    $("elBook").innerHTML=`<header><b>${f?.name||STAGES[0].name}</b> · <span>${E.name}</span>${rows}</header>`+s.slots.map((id,i)=>{
      const K=SKILL_DEFS[id],B=SKILL_BRANCHES[id],b=B[s.branch[id]];
      const cost=elementUpgradeCost(s,id);
      const buttons=free.filter(c=>c.skill===id).map(c=>`<button class="jelly px butter dev-up" data-dev-skill="${id}" data-dev-branch="${c.branch||""}" ${s.offer||(!s.freeStones&&s.stones<cost)?"disabled":""}><span>${c.branch?c.name:s.freeStones?"무료 강화":"강화"}</span> ${s.freeStones?"":"◆"+cost}</button>`).join("");
      return `<article><img alt="" src="${actionIcon(id,s.el.id,s.branch[id])}"><div><b>${["Space","E","Shift"][i]} · <span>${K.name}</span> Lv${s.lv[id]}</b><small>${b?`<span>${b.name}</span> · <span>${b.desc}</span>`:`<span>${B.A.desc}</span> / <span>${B.B.desc}</span>`}</small><div class="dev-up-row">${buttons}</div></div></article>`;
    }).join("")+"<small>강화석으로 기술을 직접 강화하세요</small><small>카드로 고른 분기는 이번 판 내내 유지돼요</small><small>대시 3단계부터 무적 연장 · 카운터로 보호와 추가 충전</small><small>웅덩이를 밟아 원소폭발을 충전하세요</small>";
    $$("[data-dev-skill]",$("elBook")).forEach(b=>jelly(b,()=>{
      if(manualElementUpgrade(s,b.dataset.devSkill,b.dataset.devBranch||null)){flush();hud(true);drawPicker(true);saveRun();}
    },"click"));
    return;
  }
  const key = s.slots.join() + "|" + s.slotOpen + "|" + selSlot;     // 바뀐 게 없으면 다시 만들지 않음(열 때 끊김 방지)
  if (!force && key === pickKey) return;
  pickKey = key;
  $("slots").innerHTML = s.slots.map((id, i) => {
    const locked = i >= s.slotOpen;
    return `<button class="jelly px ${locked ? "dim" : id ? "mint" : "lilac"} slot${i === selSlot && !locked ? " sel" : ""}" data-slot="${i}" aria-label="${locked ? "잠긴 칸" : "칸"} ${i + 1}">
      <span class="no">${i + 1}</span>${locked ? `<span class="lock"></span><span>보스 처치</span>` : id ? `<img src="${ICO[SKILLS[id].icon]}" alt=""><span>${SKILLS[id].name}</span>` : `<span class="emp"></span>`}</button>`;
  }).join("");
  $("tiles").innerHTML = Object.entries(SKILLS).map(([id, K]) => {
    const at = s.slots.indexOf(id), lk = !canUse(s, id);
    return `<button class="jelly px ${at >= 0 ? "butter" : lk ? "dim" : ""} tile${lk ? " locked" : ""}" data-id="${id}" aria-label="${K.name}${lk ? " (잠김)" : ""}"><img src="${ICO[K.icon]}" alt="">${lk ? `<span class="lock"></span>` : ""}<span>${lk ? "잠김" : K.name}</span>${at >= 0 ? `<span class="badge">${at + 1}</span>` : ""}</button>`;
  }).join("");
  $$(".slot").forEach(b => {
    const i = +b.dataset.slot;
    jelly(b, () => { if (i >= s.slotOpen) { sfx.play("locked"); kick(b, 0.35); return; } selSlot = i; drawPicker(); if (s.slots[i]) openDetail(s.slots[i]); }, null);   // 장착된 칸 = 한 번 눌러도 설명
    if (i < s.slotOpen) dragable(b, () => s.slots[i], i);
  });
  $$(".tile").forEach(b => {
    const id = b.dataset.id;
    if (!canUse(s, id)) { jelly(b, () => { sfx.play("locked"); kick(b, 0.35); toast(skillBoss(id) ? `${SKILLS[id].name}: ${skillBoss(id).stage}단계 보스 처치 시 해금` : `${SKILLS[id].name}: 점액 제단 마나석 탭에서 해금`); }, null); return; }   // 해금 안 된 기술
    const o = jelly(b, () => tapEquip(id), "pick", () => openDetail(id));
    dragable(b, () => (o.long ? null : id), null);
  });
}
function drawClassicElementPicker() {
  const paths=BUILD_CARDS.filter(c=>s.cards[c.id]&&s.evo99?.[c.id]).map(c=>tr(EVOLUTION99.options[c.id][s.evo99[c.id]==="B"?1:0][0]));
  $("choiceHint").textContent=CFG.choice99&&paths.length?"★ "+paths.join(" · "):"공격 예고를 보고 대시로 피하세요";
  const E=CFG.playerElements?ELEMENTS[s.el.id]:SKINS[s.skin],F=El.field(s);
  $("pStones").textContent=stoneTxt();
  $("elBook").innerHTML='<div class="el-context"><img alt="" src="'+(CFG.playerElements?ICO["element_"+s.el.id]:skinIco(s.skin))+'"><span>'+E.name+'</span><span>·</span><span>'+(F?.name||STAGES[0].name)+'</span></div>';
  $("slots").innerHTML=s.slots.map((id,i)=>'<button class="jelly px mint slot'+(i===selSlot?' sel':'')+'" data-element-slot="'+id+'"><span class="no">'+["Space","E","Shift"][i]+'</span><img alt="" src="'+actionIcon(id,s.el.id,s.branch[id])+'"><span>'+SKILL_DEFS[id].name+'</span><span>Lv'+s.lv[id]+'</span></button>').join("");
  $("tiles").innerHTML=["A","B"].flatMap(b=>s.slots.map(id=>{
    const B=SKILL_BRANCHES[id],br=s.branch[id];
      const locked=!!br&&br!==b, active=br===b;
      return '<button class="jelly px '+(active?'butter':locked?'dim':'')+' tile'+(locked?' locked':'')+'" data-branch-skill="'+id+'" data-choice="'+b+'"><img alt="" src="'+actionIcon(id,s.el.id,b)+'"><span>'+B[b].name+'</span>'+(locked?'<span class="lock"></span>':active?'<span class="badge">Lv'+s.lv[id]+'</span>':'')+'</button>';
  })).join("");
  $$("[data-element-slot]",$("slots")).forEach(b=>jelly(b,()=>{selSlot=s.slots.indexOf(b.dataset.elementSlot);openElementDetail(b.dataset.elementSlot);},"click"));
  $$("[data-branch-skill]",$("tiles")).forEach(b=>jelly(b,()=>{selSlot=s.slots.indexOf(b.dataset.branchSkill);openElementDetail(b.dataset.branchSkill,b.dataset.choice);},"click"));
}
function openElementDetail(id,focusBranch) {
  const K=SKILL_DEFS[id],B=SKILL_BRANCHES[id],l=s.lv[id],br=s.branch[id],cost=elementUpgradeCost(s,id);
  const available=El.cards(s).filter(c=>c.skill===id);
  const can=cost!=null&&(s.freeStones||s.stones>=cost)&&!s.offer&&(CFG.manualUpgrades||s.freeStones);
  const buttons=available.map(c=>'<button class="jelly px '+(c.branch===focusBranch?'butter':'sky')+'" data-dev-skill="'+id+'" data-dev-branch="'+(c.branch||"")+'" '+(can?'':'disabled')+'><span>'+(c.branch?c.name:s.freeStones?'무료 강화':'강화')+'</span> '+(s.freeStones?'':'◆'+cost)+'<small>'+(c.branch?B[c.branch].desc:B.upgrade)+'</small></button>').join("");
  $("detail").innerHTML='<h2><span class="grow">'+K.name+'</span><button class="jelly px pink x" data-close aria-label="닫기"><img src="'+ICO.uiClose+'" alt=""></button></h2>'+
    '<div class="top"><div class="big px mint"><img src="'+actionIcon(id,s.el.id,br||focusBranch)+'" alt=""></div><div style="display:grid;gap:6px"><span>'+(CFG.playerElements?ELEMENTS[s.el.id]:SKINS[s.skin]).name+'</span><div class="pips">'+Array.from({length:B.max},(_,i)=>'<i class="'+(i<l?'on':'')+'"></i>').join("")+'</div><span>Lv'+l+'</span></div></div>'+
    '<p>'+(br?B[br].name:"분기 선택")+'</p><p>'+(br?B[br].desc:"선택한 분기는 이번 판 동안 유지돼요")+'</p>'+
    '<p class="next">'+(cost==null?"최종 진화":B.upgrade)+'</p><div class="acts">'+buttons+'</div>';
  if(open.at(-1)!=="detailDim")openDim("detailDim");
  jelly($("detail").querySelector("[data-close]"),()=>closeDim(),"click");
  $$("[data-dev-skill]",$("detail")).forEach(b=>jelly(b,()=>{
    if(manualElementUpgrade(s,id,b.dataset.devBranch||null)){flush();hud(true);saveRun();drawClassicElementPicker();openElementDetail(id);}
  },"click"));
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
    <div class="acts">${up}${at >= 0 ? `<button class="jelly px lilac" data-un>해제 (칸 ${at + 1})</button>` : `<button class="jelly px mint" data-eq>장착</button>`}</div>`;
  if(open.at(-1)!=="detailDim")openDim("detailDim");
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
const nextReward = () => { if (s.el || !s.unlocked) return null; const U = STAGES[s.stage].unlock; return !s.unlocked.includes(U) ? U : GRANT.find(k => !s.unlocked.includes(k)) || null; };
function stageHud(force) {
  // 꼭 필요한 것만: 보스까지 남은 시간(10초 전 깜빡) + 잡으면 받을 기술 아이콘
  const left = Math.max(0, Math.ceil(stageDur(s) - s.stageT)), rw = nextReward();
  const txt = (s.boss ? "보스전" : `보스 <i>${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</i>`) + (rw ? ` <img src="${ICO[SKILLS[rw].icon]}" alt="보상 ${SKILLS[rw].name}">` : "");
  if (force || STAGE._v !== txt) { STAGE._v = txt; STAGE.innerHTML = txt; STAGE.classList.toggle("soon", !s.boss && left <= 10); }
  if (s.el) { const RI = $("resInfo"), it = `<span>${El.field(s)?.name || STAGES[0].name}</span>` + (s.boss ? "<span>보스전</span>" : `<span>보스</span><i>${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}</i>`);
    if (force || RI._v !== it) { RI._v = it; RI.innerHTML = it; RI.classList.toggle("soon", !s.boss && left <= 10); } }
  const b = s.boss && s.en.find(e => e.id === s.boss);
  if (b) {
    if (BOSSBAR.hidden||BOSSBAR._phase!==!!b.awake96) { BOSSBAR._phase=!!b.awake96; BOSSBAR.hidden = false; document.body.classList.add("boss"); const def=BOSS_DEFS[b.kind],pic=$("bossFace");
      pic.hidden=!def;
      if(def)pic.src=icon("bp_"+def.affinity+"_portrait",1);
      BOSSBAR.querySelector("span").textContent = tr(def?.name||ENEMIES[b.kind].name)+(b.awake96?" Ⅱ":""); }
    const w = Math.max(0, Math.ceil(b.hp / b.max * 50)) * 2; if (BOSSBAR._w !== w) { BOSSBAR._w = w; BOSSBAR.querySelector("b").style.width = w + "%"; }
  } else if (!BOSSBAR.hidden) { BOSSBAR.hidden = true; document.body.classList.remove("boss"); }
}
let bannerT = 0, unlockMsg = "", holdCard = 0;
// ── (0.8) 카드 고르기 이중 확인: 카드를 누르면 '골라짐' 표시 + 그 카드 아래 '선택' 버튼 → 그 버튼을 눌러야 확정(마구 누르다 잘못 고르는 것 방지) ──
const slotHtml = (card, label = "선택") => `<div class="cslot">${card}<img class="carrow" src="${ICO.uiArrow}" alt=""><button class="jelly px mint cpick" tabindex="-1">${label}</button></div>`;
function wireSlots(root, onPick) {
  const slots = [...root.querySelectorAll(".cslot")]; root._sel = -1; root._selT = 0;
  const go1 = root.id === "cards" ? $("cardGo") : null;   // (1.22) 아래 선택 버튼 하나로 확정
  if (go1) { go1.disabled = true; go1._pick = () => { if (root._sel >= 0) onPick(root._sel); }; if (!go1._wired) { go1._wired = true; jelly(go1, () => go1._pick?.(), "click"); } }
  slots.forEach((sl, i) => {
    const card = sl.querySelector(".card"), ok = sl.querySelector(".cpick");
    // A second intentional click confirms the currently selected card.
    jelly(card, () => { if(root._sel===i&&!go1) {kick(ok,0.35);onPick(i);} else selectSlot(root,i); }, "pick");   // (1.22) 강화 카드: 카드 누름 = 고르기만(두 번 눌러도 확정 안 됨)
    const go = () => { if(root._sel!==i) return; onPick(i); };
    jelly(ok, go, "click"); ok.addEventListener("keypick", () => { kick(ok, 0.35); go(); });
  });
}
function selectSlot(root, i) {
  const slots = [...root.querySelectorAll(".cslot")]; if (!slots[i]) return;
  if (root._sel !== i) { root._sel = i; root._selT = performance.now(); sfx.play("tab"); }
  if (root.id === "cards") $("cardGo").disabled = false;
  slots.forEach((sl, j) => sl.classList.toggle("sel", j === i));
}
// ── (0.8) 갈림길 창: 강화 카드 창과 같은 모양(카드 3장 + 아이콘) · 고르기 → (상점: 물건 카드 / 웅덩이: 결과 카드 / 사냥: 바로 닫힘) ──
const FORK_UI = { shop: { fr: "butter", tag: "상점", ico: ICO.forkShop ? "forkShop" : "stone" }, event: { fr: "sky", tag: "운", ico: ICO.forkEvent ? "forkEvent" : "drop@wild" }, elite: { fr: "pink", tag: "전투", ico: ICO.forkHunt ? "forkHunt" : "beetle" } };   // (0.902) PNG 갈림길 아이콘
const BUY_ICO = { heal: "heart", legend: "slimeUp", goo: "drop@red" };
const forkCard = (fr, tag, ico, name, desc, extra = "") => `<button class="jelly px ${fr} card fork" ${extra}><span class="rar">${tag}</span><span class="ci round mint"><img src="${ICO[ico] || ICO.stone}" alt=""></span><b>${name}</b><small>${desc}</small></button>`;
function drawFork(view, res) {
  const C = $("forkCards"), F = $("forkFoot"), pt = s.cursePt || 0, bonus = pt ? ` · 저주 ${pt}점: 보상 +${Math.round(pt * FORK.curseStep * 100)}%` : "";
  if (!view) {
    $("forkTitle").textContent = "갈림길"; $("forkSub").textContent = "다음 단계로 가기 전에 하나를 골라요" + bonus;
    const keys = ["shop", "event", "elite"];
    C.innerHTML = keys.map(k => slotHtml(forkCard(FORK_UI[k].fr, FORK_UI[k].tag, FORK_UI[k].ico, FORK[k].name, FORK[k].desc))).join("");
    F.innerHTML = `<button class="jelly px cream" id="forkSkip">그냥 지나가기</button>`;
    wireSlots(C, i => { const r = forkChoose(s, keys[i]); if (!r) return; sfx.play("upgrade");
      if (r.kind === "elite") { closeDim(); setTimeout(() => banner("강적 사냥!", `정예 ${FORK.elite.n}마리를 모두 잡으세요`), 200); }
      else drawFork(r.kind, r); });
    jelly($("forkSkip"), () => closeDim(), "click");
  } else if (view === "shop") {
    $("forkTitle").textContent = FORK.shop.name; $("forkSub").textContent = `보유 강화석 ${s.stones}개 · 품목마다 한 번` + bonus;
    const items = FORK.shop.items, keep = C._sel;
    C.innerHTML = items.map(it => { const c = forkCost(s, it), got = !!s.forkBought?.[it.id], ok = !got && s.stones >= c; return slotHtml(forkCard(ok ? "butter" : "dim", got ? "구매 완료" : `강화석 ${c}개`, BUY_ICO[it.id], s.el&&it.id==="goo"?"원소폭발 충전":it.name, got ? "이번 방문에서 이미 샀어요" : ok ? "고른 뒤 선택을 누르면 사요" : "강화석이 모자라요")); }).join("");
    F.innerHTML = `<button class="jelly px mint" id="forkDone">떠나기</button>`;
    wireSlots(C, i => { if (forkBuy(s, items[i].id)) { sfx.play("stone"); hud(true); buildHearts(); drawFork("shop"); } else { sfx.play("locked"); kick(C.querySelectorAll(".card")[i], 0.35); } });
    if (keep >= 0) selectSlot(C, keep);
    jelly($("forkDone"), () => closeDim(), "click");
  } else {
    $("forkTitle").textContent = FORK.event.name; $("forkSub").textContent = res.good ? "좋은 일이 생겼어요!" : "이런…";
    const ico = { full: "heart", stones: "stone", goo: "drop@wild", card: "slimeUp", hurt: "heartE", lose: "stone" }[res.id] || "drop@wild";
    C.innerHTML = `<div class="cslot one">${forkCard(res.good ? "butter" : "pink", res.good ? "행운" : "불운", ico, res.text, "")}</div>`;
    F.innerHTML = `<button class="jelly px mint" id="forkDone">확인</button>`;
    sfx.play(res.good ? "skin" : "hurt"); hud(true); buildHearts();
    jelly($("forkDone"), () => closeDim(), "click");
  }
}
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
function result(win) {
  const m = Math.floor(s.t / 60), sec = String(Math.floor(s.t % 60)).padStart(2, "0");
  const gm = s.gm || "normal", MD = gm !== "normal" ? MODES[gm].name + " · " : "", where = gm === "endless" && s.loop ? `${s.loop}바퀴 · ${El.field(s)?.name||STAGES[s.stage].name}` : `${s.stage + 1}단계 ${El.field(s)?.name||STAGES[s.stage].name}`;
  screen(win ? "클리어!" : "녹아내렸다", `${MD}${tr(DIFFS[s.diff].name)} ×${META.diffMul[s.diff]} · ${win ? "모든 단계 클리어" : where} · ${m}:${sec}`, "다시 하기");
  const T = (ic, v, label, cls = "") => `<div class="lt ${cls}">${ic}<b>${v}</b><small>${label}</small></div>`, img = u => `<img src="${u}" alt="">`;
  // 얻은 전리품만(통계·0개 항목은 빼고): 젤리 · 마나석 · 새 기술 · 유물 · 과제·명예·저주 보상
  const earned = settled ? settled.earned : 0, F = s.forage || {};
  const must = [earned > 0 && T(`<i class="jic"></i>`, `+${earned}`, META.name), settled?.mana>0 && T(`<i class="mic"></i>`, `+${settled.mana}`, "마나석")].filter(Boolean);
  const extra = [...(s.newSkills || []).filter(id => SKILLS[id]).map(id => T(img(ICO[SKILLS[id].icon]), "새 기술", SKILLS[id].name, "gold")),
    ...(F.relics || []).map(id => { const R = FORAGE.relics.find(r => r.id === id) || {}; return T(img(ICO.icoAtk), "유물", R.name || id, "gold"); })];
  if (settled && settled.rec) extra.unshift(T(img(trophyIco(26, 17, true)), settled.rec, "새 기록", "gold"));   // (0.9) 모드 최고 기록
  if (settled) { for (const A of settled.got) extra.unshift(T(img(trophyIco(7, 17, true)), "달성", A.name, "gold")); if (settled.honor) extra.unshift(T(img(trophyIco(26, 17, true)), "명예", settled.honor.name, "gold"));
    for (const R of settled.curseRew || []) extra.unshift(T(R.mana ? `<i class="mic"></i>` : img(skinIco(R.skin)), R.mana ? `+${R.mana}` : "스킨", `저주 ${R.pt}점 보상`, "gold")); }
  if(settled?.stamp)extra.unshift(T(img(ICO["element_"+s.el.id]),tr("원소 승리 도장"),tr(ELEMENTS[s.el.id].name)+" · "+tr(DIFFS[s.diff].name),"gold"));
  for(const id of settled?.prizes||[])extra.unshift(T(img(ICO["hat_"+id]),tr("치장"),tr(HATS[id].name),"gold"));
  if (!must.length && !extra.length) must.push(`<p class="noloot">얻은 전리품 없음</p>`);
  const max = coarse ? 6 : 8, rest = must.length + extra.length - max;
  const tiles = rest > 0 ? [...must, ...extra.slice(0, max - must.length - 1), T(`<span class="ic"></span>`, `+${rest + 1}개`, "더 있음")] : [...must, ...extra];
  const L = $("loot"); L.innerHTML = tiles.join(""); L.hidden = false;
  ov.classList.toggle("win", win); ov.classList.toggle("lose", !win);
}
// 데미지 숫자: 같은 적에게 merge초 안에 들어간 피해는 합쳐서 하나로(화면 난잡 방지). 위로 튀었다 떨어짐, 치명타는 크게 + 노랑
const nums = new Map();
function dmgNumber(id, x, y, n, crit, tick) {
  const now = performance.now(), o = nums.get(id), merge = o && now - o.t < JUICE.debris.merge * 1000 && o.el.isConnected;
  const v = Math.round(((merge ? o.n : 0) + n) * 10) / 10;
  if (merge) {                                                      // 합치기: 요소를 새로 만들지 않고 숫자만 바꾸고 애니메이션을 처음부터(레이아웃 비용 없음)
    o.el.textContent = v % 1 ? v.toFixed(1) : v; o.n = v; o.t = now; o.wx = x; o.wy = y;   // (1.13) 합칠 때 지금 맞은 적 위치로
    if (crit && !o.crit) { o.crit = true; o.el.classList.add("crit"); }
    if (now - (o.re || 0) > 90) { o.re = now; if (o.an === undefined) o.an = o.el.getAnimations?.()[0] || null; if (o.an) o.an.currentTime = 0; }   // (0.8) 애니 핸들은 한 번만 찾고 다시 튀기는 건 0.09초에 한 번(스타일 재계산 비용↓)
    clearTimeout(o.tm); o.tm = setTimeout(() => o.el.remove(), 700); return;
  }
  if (fx.childElementCount > (userLow ? 12 : coarse ? 28 : 48)) return;   // 화면 숫자 상한(모바일·저사양은 적게)
  const d = render.toScreen(x, y - 8), el = document.createElement("div");
  el.className = "num" + (crit ? " crit" : "") + (tick ? " tick" : ""); el.textContent = v % 1 ? v.toFixed(1) : v;
  el.style.left = Math.round(d.x * scale + (Math.random() - 0.5) * 8) + "px"; el.style.top = Math.round(d.y * scale) + "px";
  fx.append(el);
  nums.set(id, { el, n: v, t: now, crit, wx: x, wy: y, jx: Math.round((Math.random() - 0.5) * 8), tm: setTimeout(() => el.remove(), 700) });
  if (nums.size > 200) nums.delete(nums.keys().next().value);
}
// (1.13) 데미지 숫자를 맞은 적 근처에 붙여 둠: 화면이 움직여도 월드 좌표 기준으로 매 프레임 자리 갱신
function numsTick() {
  for (const o of nums.values()) { if (!o.el.isConnected) continue; const d = render.toScreen(o.wx, o.wy - 8); o.el.style.left = Math.round(d.x * scale + (o.jx || 0)) + "px"; o.el.style.top = Math.round(d.y * scale) + "px"; }
}
const RES_TX = { jelly: ["젤리", "#36cf8c"], stones: ["강화석", "#4aa8ff"], heal: ["하트", "#ff4d7d"] };
let fTxT = 0, fTxN = 0;
function forageText(e) {                                             // 획득 자원·수량을 머리 위에 표시(식물은 자원 이름 → 실제 보상)
  const now = performance.now(); fTxN = now - fTxT < 600 ? fTxN + 1 : 0; fTxT = now; e = { ...e, y: e.y - fTxN * 9 };   // 연달아 얻으면 위로 쌓아 겹치지 않게
  // (1.13) 짧게: 얻은 것 +수량만(마나석 +1 · 체력 +1)
  if (e.res === "relic") { const R = FORAGE.relics.find(r => r.id === e.id) || {}; pop(e.x, e.y, R.desc, "#9a6ff0", "big"); toast(`희귀 유물 · ${R.name} — ${R.desc}`); sfx.play("relic"); return; }
  if (e.res === "buff") { const B = FORAGE.buffs[e.buff]; pop(e.x, e.y, `${B.desc} +${e.n}%`, PAL[B.col]); sfx.play("buff"); return; }
  if (e.res === "heal") { pop(e.x, e.y, e.full ? "체력 가득" : e.n > 0 ? `체력 +${e.n}` : `임시 체력 +${e.tmp}`, "#ff4d7d"); return; }
  const R = RES_TX[e.res]; if (R) pop(e.x, e.y, `${R[0]} +${e.n}`, R[1]);
  if (e.res === "stones") hud(true);
}
function pop(x, y, msg, c, cls = "", edge = null) {
  if (fx.childElementCount > 80 && cls.includes("small")) return;
  const d = render.toScreen(x, y), el = document.createElement("div");
  el.className = "pop " + cls; el.textContent = msg; el.style.color = c;
  if(edge)el.style.setProperty("--reaction-edge",edge);
  el.style.left = d.x * scale + "px"; el.style.top = d.y * scale + "px";
  fx.append(el); setTimeout(() => el.remove(), 900);
}
function flush() {                                                   // 이벤트를 먼저 비우고 처리 + 이벤트별 보호
  if (!s || !s.ev.length) return;
  const ev = s.ev.slice(); s.ev.length = 0;
  if (scene === "game") { try { juice.handle(ev, s); } catch (err) { (window.__logErr || (() => {}))("연출: " + (err && err.stack || err)); } }
  for (const e of ev) { if (GUIDE_EV[e.type]) guideMark(GUIDE_EV[e.type]); if (TUT_EV[e.type]) tutMark(TUT_EV[e.type]); try { handle(e); } catch (err) { (window.__logErr || (() => {}))(`이벤트 ${e.type}: ` + String(err && err.stack || err).split("\n").slice(0, 3).join("\n")); } }
}
function handle(e) {
  render.onEvent(e, s);
  switch (e.type) {
    case "text": pop(e.x,e.y,e.msg==="카드 진화"?tr(e.msg):e.msg,e.c);break;
    case "reactionText":{
      const d=render.toScreen(e.x,e.y),color=REACTION_LABELS[e.element];
      if(color&&d.x>=-10&&d.x<=VW+10&&d.y>=-10&&d.y<=VH+10&&fx.querySelectorAll(".reaction").length<10){
        pop(e.x,render.reactionY(e.id,e.y),tr(e.name),color.fill,"reaction",color.edge);
      }
      break;
    }
    // 필드 파밍: 상자·식물
    case "chestStart": sfx.play("chestTick"); break;
    case "chestTick": sfx.play("chestTick", 1 + e.k * 0.6); break;
    case "chestCancel": sfx.play("chestCancel"); pop(e.x, e.y - 22, e.why === "hurt" ? "개봉 취소(피격)" : e.why === "move" ? "개봉 취소(이동)" : "개봉 취소", "#e8d8f5"); break;
    case "chestOpen": sfx.play(e.rar === "legend" ? "chestLegend" : "chestOpen"); break;
    case "plantPick": sfx.play(e.rare ? "plantRare" : "plantPick"); break;
    case "explore": toast(tr(e.key));break;
    case "forageGet": forageText(e); break;
    // dmg·hit·kill의 숫자·효과음·흔들림은 JuiceManager(juice.js)에서 처리
    case "element": sfx.play("equip"); break;
    case "ultReady": sfx.play("gooOn"); kick(SKB[2],0.32); break;
    case "ultimate": sfx.play("split"); kick(SKB[2],0.36); break;
    case "absorb": sfx.play("absorb"); if(s.el) {if(e.first) tip("charge","웅덩이를 밟아 원소폭발을 충전하세요",2);break;} bump($("goo")); if (e.first) tip("absorb", `웅덩이를 밟으면 그 색 게이지가 차요.<br><b>흰 눈금</b>을 넘기면 모든 공격에 효과! (게이지를 누르면 설명)`); break;
    case "gooOn": sfx.play("gooOn"); tip("gooOn_" + e.col, `<b style="color:${GCOL[e.col]}">${(GOO.colors[e.col] || GOO.colors.red).name} 켜짐</b> · 모든 공격에 ${({ red: "화상", blue: "둔화", yellow: "쿨타임 가속" })[e.col]}`, 2); break;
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
    case "opening": pop(e.x,e.y-34,tr("빈틈!"),"#ffdf85","small");break;
    case "capture110":
      sfx.play("capture110");kick(SKB[1],.28);
      pop(e.x,e.y-18,tr("흡수!"),"#b8ffff","small");break;
    case "impact110":
      sfx.play("impact110");
      pop(e.x,e.y+10,tr("반격!"),"#ffe389","small");break;
    case "focus":
      if(e.kind==="reflect"&&CFG.absorb110)break;
      if(e.kind==="reflect")sfx.play("perfect");
      kick(SKB[1],.25);
      pop(e.x,e.y+13,tr("강화탄 준비"),"#ffe289","small");
      break;
    case "shoot": case "bomb": case "devour": case "globThrow": {
      sfx.play(e.type==="shoot"&&e.big?"powerShot":e.type); const i = s.slots.indexOf({ bomb: "acid", globThrow: "glob", shoot: "shot" }[e.type] || e.type); if (i >= 0) kick(SKB[i], 0.25); break; }
    case "globLand": sfx.play("globLand", e.mega); break;
    case "atkUp": sfx.play("atkUp"); pop(s.p.x, s.p.y - 22, `공격력 +${Math.round((e.mul - 1) * 100)}%`, "#ff4d7d"); break;
    case "hurt": sfx.play("hurt"); if (e.tmp) { const H = $("hearts"); H.classList.remove("shake"); void H.offsetWidth; H.classList.add("shake"); } break;   // 하트 칸은 syncHearts가 맞춤
    case "knight": sfx.play("slam"); pop(s.p.x, s.p.y - 24, "기사의 일격!", "#e8d8f5", "big"); break;
    case "revive": sfx.play("heal"); buildHearts(); pop(e.x, e.y - 20, "다시 말랑!", "#b4f25c", "big"); break;
    case "manaPick": sfx.play("manaPick"); pop(e.x, e.y - 14, `마나석 +${e.n}`, "#a8ecff"); break;
    case "shock113": sfx.play("shock113"); break;                  // (1.13) 새 효과음(낮고 부드러운 계열)
    case "veil113": sfx.play("veil113"); break;
    case "aura113": if ((auraN = (auraN + 1) % 3) === 0) sfx.play("aura113"); break;   // 1초마다라 3번에 1번만
    case "bloom113": sfx.play("bloom113"); break;
    case "rush113": sfx.play("rush113"); break;
    case "bossForm": buildHearts(); hud(true); banner(tr(e.name)+" "+tr("변신!"), tr("원소폭발 = 보스 전용 기술")); sfx.play("bossLand"); break;   // (1.22) 고대진화
    case "bossUlt": sfx.play("shock113"); break;
    case "orb122": sfx.play("warn"); pop(e.x,e.y-40,tr("돌진으로 튕겨내!"),"#ffdf85","small"); break;   // (1.22)
    case "orbParry122": sfx.play("shock113"); pop(e.x,e.y-14,tr("튕겨냄!"),"#ffffff","small"); break;
    case "orbHit122": sfx.play("bossLand"); pop(e.x,e.y-40,tr("기절!"),"#ffdf85"); break;
    case "phase122": sfx.play("warn"); pop(e.x,e.y-44,tr("2페이즈!"),"#ff8a8a"); break;
    case "tmpHeart": sfx.play("heal"); if (!e.quiet) pop(e.x, e.y - 8, "임시 체력 +1", "#ffb02e"); break;
    case "heal": sfx.play("heal"); if (e.item) pop(e.x, e.y - 8, "+1", "#ff4d7d"); break;
    case "stone": sfx.play("stone"); bump(RES); kick($("slimeBtn"), 0.12); break;
    case "upgrade": sfx.play("upgrade"); kick($("slimeBtn"), 0.3); break;
    case "slotOpen": sfx.play("slotOpen"); { const b = SKB[e.slot]; b.dataset.k = ""; kick(b, 0.5); } break;
    case "dead": sfx.play("dead"); doSettle(false); setTimeout(() => result(false), 800); break;
    case "gameClear": sfx.play("clear"); doSettle(false); BOSSBAR.hidden = true; banner("클리어!", `${e.name} 처치`); setTimeout(() => result(true), 2200); break;
    case "stageEvent": sfx.play("upgrade"); banner(e.title, e.sub); break;   // (0.912) 1·2단계 작은 사건
    case "escape": toast(`${e.name}가 달아났어요`); break;
    case "bonusJelly": toast(`${META.name} +${e.n} 보너스!`); break;
    case "bossWarn": sfx.play("bossWarn"); sfx.setBgm("boss"); banner("보스 등장!", e.name); holdCard = performance.now() + 1600; break;
    case "bossPhase": sfx.play("bossWarn"); banner("분노!", `${e.name}가 빨라졌어요`); break;
    case "hopLand": sfx.play("slam"); break;
    case "shroomBoom": sfx.play("bombLand"); break;
    case "bump": sfx.play("hitSoft"); break;
    case "bossLand": sfx.play("bossLand"); break;
    case "bossTele": sfx.play("warn"); break;
    case "bossSlam": sfx.play("globLand", true); break;
    case "bossSummon": sfx.play("gooOn"); break;
    case "prism": sfx.play("gooOn"); if(s.el) break; tip("prism", `보스가 <b style="color:${GCOL[e.col]}">${(GOO.colors[e.col] || GOO.colors.red).name}</b>으로 변했어요! 같은 색 웅덩이를 밟아 켜면 훨씬 아프게 맞아요`, 3); break;
    case "huntDone": sfx.play("clear"); banner("강적 사냥 성공!", `젤리 +${e.jelly} · 전설 카드`); holdCard = performance.now() + 1800; break;
    case "stageClear": sfx.play("clear"); sfx.setBgm(stageSong(e.stage)); BOSSBAR.hidden = true; holdCard = performance.now() + 2000;
      if(s.el) {banner(e.next,El.reaction(s).name||"삼원소");break;}
      if (unlockMsg) { banner("새 기술!", unlockMsg); unlockMsg = ""; } else if (e.loop) banner(`${e.loop}바퀴 돌파!`, `다음: ${e.next} · 적이 더 단단해져요`); else banner(`${e.stage}단계 클리어!`, `다음: ${e.next}`); break;
    case "combo": if (e.n >= 3) { COMBO.hidden = false; COMBO.innerHTML = `${e.n}<small>콤보</small>`; COMBO.classList.remove("hit"); void COMBO.offsetWidth; COMBO.classList.add("hit"); } break;
    case "comboEnd": COMBO.hidden = true; break;
    case "comboMark": sfx.play("comboMark"); pop(s.p.x, s.p.y - 26, ["", "멋져요!", "굉장해요!", "미쳤다!", "전설!"][CFG.feel.comboMarks.indexOf(e.n)] || "최고!", "#ffd55a", "big"); break;
    case "multi": sfx.play("multi", e.n); pop(e.x, e.y - 14, e.n >= 5 ? `${e.n}연속 처치!` : ["", "", "", "트리플!", "쿼드라!"][e.n], "#ff4d7d", "big"); break;
    case "perfect": sfx.play("perfect"); break;
    case "evoSip": if (e.first) tip("evo", "원소생물이 웅덩이를 먹고 있어요! 4번 먹으면 정예로 진화해요 · 먼저 흡수하거나 처치하세요", 3); break;
    case "evolve": sfx.play("elite"); pop(e.x, e.y - 18, "정예 진화!", "#ff4d7d", "big"); break;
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
  if (i != null) { const once = ev => { if ((i === 0 && ev.code === "Space") || (i === 1 && /KeyE|Enter/.test(ev.code)) || (i === 2 && /Shift/.test(ev.code))) { stop(); removeEventListener("keydown", once, true); } }; addEventListener("keydown", once, true); }
}
// ---- 루프 ----
const COMBO = $("combo"), PROMPT = $("prompt"), ACT = $("actBtn");
jelly(ACT, () => interact(), "click");
jelly($("startBtn"), lobbyStart, "click");
jelly($("lobDash"), () => { if (scene === "lobby" && !open.length) input.ui.skillTap[0] = true; }, null);   // 모바일 로비 돌진 버튼
function interact() {
  if (scene !== "lobby" || !s || !s.near || open.length || busy) return;
  if (s.near === "gate") openDim("diffDim"); else if (s.near === "pond") openDim("skinDim"); else if (s.near === "hatch") openDim("hatchDim"); else if (s.near === "hall") openDim("hallDim"); else if (s.near === "altar") openDim("metaDim"); else if (s.near === "cart") openDim("shopDim");
}
// (0.7) 로비 이름표: 새 로비(v2)에서 시설 위에 이름을 항상 표시(가까이 간 시설은 아래 안내가 대신) · 새 소식이 있으면 '!'
const LTAGS = $("ltags");
function lobbyTags() {
  const L = s.lobby;
  const tagScale=Math.min(1,Math.max(.62,scale*.56));
  if(LTAGS._scale!==tagScale||LTAGS._zoom!==scale){
    LTAGS._zoom=scale;
    LTAGS._scale=tagScale;
    LTAGS.classList.toggle("compact",scale<2.8);
    for(const label of LTAGS.children)label._w=0;
    LTAGS.style.setProperty("--label-scale",tagScale);
  }
  if (L.v !== 2) { if (LTAGS.childElementCount) LTAGS.innerHTML = ""; return; }
  if (LTAGS._L !== L || LTAGS._lang !== document.documentElement.lang) { LTAGS._L = L; LTAGS._lang = document.documentElement.lang; LTAGS.innerHTML = L.objs.map(o => `<span data-t="${o.id}">${o.name}</span>`).join(""); LTAGS._el = [...LTAGS.children]; }   // 언어가 바뀌면 폭 다시 잼
  LTAGS._el.forEach((el, i) => { const o = L.objs[i], near = s.near === o.id, nw = !!(s.flags && s.flags[o.id]);   // (1.13) 가까이 가면 이름표만 강조(큰 이름 한 번 더 띄우지 않음)
    if (el._h !== near) { el._h = near; el.classList.toggle("near", near); } if (el._n !== nw) { el._n = nw; el.classList.toggle("new", nw); } const d = render.toScreen(o.x, o.y - o.tag - (scale<2.8?0:2)), W = stage.clientWidth, hw = (el._w || (el._w = el.offsetWidth))*tagScale / 2 + 6;   // 화면 가장자리에서 잘리지 않게 안쪽으로
    const l = Math.round(Math.max(hw, Math.min(W - hw, d.x * scale))) + "px", t = Math.round(d.y * scale) + "px";
    if (el._l !== l || el._t !== t) { el._l = l; el._t = t; el.style.left = l; el.style.top = t; } });
}
function lobbyUI() {
  lobbyTags();
  const o = s.near && s.lobby.objs.find(q => q.id === s.near);
  if (!o) { if (PROMPT._id) { PROMPT._id = null; PROMPT.hidden = true; ACT.classList.remove("on"); } return; }
  if (PROMPT._id !== o.id) { PROMPT._id = o.id; ACT.classList.add("on"); ACT.textContent = o.name; kick(ACT, 0.4); sfx.play("near"); }   // 이름은 이름표 강조로만 · 아래 큰 이름 상자는 쓰지 않음
}
let cursorOff = null, steps = 0, simDt = 0, hudAt = -Infinity;
function joyUI() {                                                   // 조이스틱 표시(로비·전투 공통, 무대 좌표)
  const j = input.ui.joy;
  if (j) { if (!JOY._on) { JOY._on = true; JOY.style.display = "block"; JOY.style.left = j.bx + "px"; JOY.style.top = j.by + "px"; } JOYK.style.transform = `translate(${j.kx - j.bx}px,${j.ky - j.by}px)`; }
  else if (JOY._on) { JOY._on = false; JOY.style.display = "none"; }
}
// 프레임 루프: 다음 프레임 예약을 먼저 → 한 프레임에서 오류가 나도 루프가 죽지 않음(예전: 오류 1번에 화면·로비까지 영구 정지)
let loopErrN = 0, loopErrMsg = "", goodPos = null;
function loop(t) {
  requestAnimationFrame(loop);
  try { botTick(); frameStep(t); }
  catch (err) {
    const m = String(err && err.message || err);
    if (m !== loopErrMsg) { loopErrMsg = m; loopErrN = 0; }
    if (loopErrN++ % 300 === 0) (window.__logErr || (() => {}))("루프: " + ((err && err.stack) || m).split("\n").slice(0, 4).join("\n"));
    if (s) { s.ev.length = 0; if (!Number.isFinite(s.p.x) || !Number.isFinite(s.p.y)) fixPos(); }
    redraw = true;
  }
}
function fixPos() { const g = goodPos || (s.lobby ? s.lobby.spawn : { x: 0, y: 0 }); s.p.x = g.x; s.p.y = g.y; s.p.vx = s.p.vy = 0; }   // 마지막 정상 위치(NaN 방지)
function frameStep(t) {
  if(open.length){if(open.includes("cardDim")&&!s?.offer){$("cardDim").hidden=true;}open=open.filter(id=>$(id)&&!$(id).hidden);} input.pause(open.length>0);
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; fpsWatch(dt); cardTick(dt); guideTick(dt); if ((frame & 7) === 0) placeTip();
  const hideCursor = !coarse && scene !== "title" && ov.hidden && !open.length;      // 인게임: 마우스 숨김
  if (hideCursor !== cursorOff) { cursorOff = hideCursor; document.body.classList.toggle("nocursor", hideCursor); }
  const dimOn = open.length > 0; if (dimOn !== document.body._dim) { document.body._dim = dimOn; document.body.classList.toggle("dimopen", dimOn); }   // 팝업 중엔 로비 시작 버튼 숨김(아래 버튼과 겹침)
  if (scene === "lobby" && s && s.lobby) {
    const live = !open.length && !busy;
    const inp = live ? input.read() : (input.read(), { mx: 0, my: 0, skill: [], interact: false });
    stepLobby(s, inp, dt);
    if (inp.interact) interact();
    for (const e of s.ev) if (e.type === "dash") { sfx.play("dash"); kick($("lobDash"), 0.3); }   // (0.8) 로비 돌진
    s.ev.length = 0;
    frame = ((animT += dt) * 60) | 0;                                 // (0.8) 애니 프레임 = 시간 기준(60/초) → 120Hz 화면에서도 같은 속도
    render.draw(s, input.ui, frame, dt, VW, VH); lobbyUI();
    joyUI(); tickJelly(dt); return;
  }
  if (scene === "game" && s && s.offer && s.mode === "play" && !open.length && ov.hidden && !busy && t > holdCard) { flush(); openDim("cardDim"); }
  else if (scene === "game" && s && s.fork && !s.offer && !s.bossOffer && s.mode === "play" && !open.length && ov.hidden && !busy && t > holdCard) { drawFork(); openDim("forkDim"); }   // (0.8) 갈림길   // 카드 제시 → 일시정지 후 선택
  const run = s && s.mode === "play" && !open.length && ov.hidden && !busy;
  if (run) {
    const c = render.toWorld(VW / 2, VH / 2); s.view = { x: c.x, y: c.y, hw: VW / 2, hh: VH / 2 };   // 자동 타겟 = 화면 안
    // 고정 스텝 60Hz: 가장 가까운 정수 스텝으로 반올림(프레임 간격 흔들림으로 0·2스텝이 번갈아 나오는 끊김 방지)
    // 히트 스톱(frozen)·슬로 모션(scale)은 JuiceManager가 결정 → 로직엔 줄어든 dt만 전달. 스톱 중 입력은 쌓아 둠
    const T = tickNow; acc = Math.min(acc + dt, T * 4); steps = 0; simDt = 0;
    while (acc > T * 0.5) {
      const ts = juice.timeStep(T);
      if (!ts.frozen) { const inp = input.read(); step(s, autoBot && s.mode === "play" && !s.lobby ? autoBot(s) : inp, T * ts.scale); simDt += T * ts.scale; }
      acc -= T; steps++;
    }
    if (Number.isFinite(s.p.x) && Number.isFinite(s.p.y)) goodPos = { x: s.p.x, y: s.p.y }; else { fixPos(); (window.__logErr || (() => {}))("정보: 위치 NaN 복구"); }
    juice.update(dt);
    if ((runSaveT += dt) > 5) { runSaveT = 0; saveRun(); }
  } else { input.read(); steps = 0; }
  if (s) {
    flush();
    // 60Hz 스텝이 지난 프레임만 그림(120Hz 화면에서 카메라·슬라임 어긋남 방지). 히트 스톱 중엔 simDt = 0 → 화면 정지 + 흔들림만
    if ((run && steps) || redraw) { frame = ((animT += run ? simDt : 0) * 60) | 0; render.draw(s, input.ui, frame, run ? simDt : 0, VW, VH, juice.view); numsTick(); redraw = false; }
    if (run && t-hudAt>=15) {hudAt=t;hud();}
  }
  else { ctx.fillStyle = "#e8d8f5"; ctx.fillRect(0, 0, VW, VH); }
  joyUI(); tickJelly(dt);
}
// 업데이트 안내: 버전이 바뀐 뒤 처음 로비에 들어올 때 한 번(처음 하는 사람은 건너뜀) — 타이틀에서 띄우면 시작 화면과 겹쳐 넘어가 버리던 문제
let updPending = false;
{ let v = null; try { v = localStorage.getItem("proto10.ver"); } catch {}
  let old = v != null; try { old = old || !!localStorage.getItem("proto10.meta"); } catch {}
  if (v !== UPDATE.ver) { if (old) { updPending = true; $("updList").innerHTML = UPDATE.notes.map(n => `<li>${n}</li>`).join(""); } else { try { localStorage.setItem("proto10.ver", UPDATE.ver); } catch {} } } }
function updNews() {                                                 // 로비 진입 시 호출 · 띄웠으면 true
  if (!updPending || open.length) return false;
  updPending = false; try { localStorage.setItem("proto10.ver", UPDATE.ver); } catch {}
  setTimeout(() => { if (!open.length)openDim("updDim"); }, 500);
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
window.__goo = { get state() { return s; }, get hz() { return [hzNow, tickNow]; }, get scene() { return scene; }, start, goLobby, openDim, closeDim, interact, sprites: () => Object.fromEntries([...render.bakes].map(([k, c]) => [k, c.toDataURL()])) };   // 디버그 훅 · sprites = 구운 스프라이트 PNG(tools/export_sprites.py)   // 디버그 훅

// ── 언어(기본 영어) · 타이틀 언어 버튼 · 설정 언어 버튼 ──
function drawLang() { $("langState").textContent = LANGS[getLang()]; $$("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === getLang())); }
jelly($("langBtn"), () => openDim("langDim"), "click");
jelly($("setLangBtn"), () => openDim("langDim"), "click");
$$("[data-lang]").forEach(b => jelly(b, () => { setLang(b.dataset.lang); drawLang(); kick(b, 0.4); setTimeout(() => { if (open.at(-1) === "langDim") closeDim(); }, 180); }, "tab"));   // 고르면 잠깐 눌림 연출 후 자동으로 닫힘
drawLang(); installI18n();
