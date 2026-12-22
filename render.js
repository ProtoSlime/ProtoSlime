import { FOREST_LOBBY_ART, FOREST_LOBBY_MAPS, MEADOW_BG } from "./lobbyArt.js";
import {bossOrigin,bossFrame,bossPattern,bossPaths} from "./bosses.js";
import {clearOfOre} from "./resources.js";
import {BOSS_FORM,SITE_ART,BOSS_DEFS,BURST_CREST,COMBAT_FEEL as FEEL} from "./data.js";
import {eliteAttack,eliteSprite,eliteElement,elitePaths} from "./elite.js";
import { MOB_ANIM } from "./elementArt.js";
import { CREATURE_MOVES, FIELD_FLORA, ELEMENT_MOBS } from "./data.js";
// 렌더 어댑터: core 상태는 읽기만. 카메라·연출(스프링·파티클·흔들림·체력바)은 시각 전용 상태. Unity: Camera + SpriteRenderer + FeelController
import { BOSS_COMBAT, ELEMENTS, FIELD_DEFS, CFG, ENEMIES, PALETTE, JUICE, SKINS, GOO, FOREST, DANGER, META, SKILLS as SK0, SKILLS, FORAGE, HATS } from "./data.js";
import { FORAGE_ANIM } from "./forageArt.js";
import { PNG_LOBBY, PNG_ART } from "./pngArt.js";
import { biomeOf, obstAt } from "./core.js";
import { OBST_ART, SPECIES, BIOMES } from "./data.js";
const mobElements=Object.fromEntries(Object.entries(ELEMENTS).map(([id,e])=>[e.col,id]));
function mobFrame(s,e) {
  if(s.el && BOSS_DEFS[e.kind])return bossFrame(e);
  const elite=eliteSprite(e); if(elite) return elite;
  if(!s.el || !CFG.elementMobs || e.minion) return null;
  const key=ELEMENT_MOBS.kinds[e.kind],element=ELEMENTS[e.affinity]?e.affinity:mobElements[e.col];
  if(!key || !element) return null;
  const anim=MOB_ANIM[element+"_"+key];
  if(!anim) return null;
  const i=e.st==="tele"?3:e.st==="jump"||e.st==="lunge"?1:Math.floor((e.anim||0)*ELEMENT_MOBS.fps)%anim.length;
  return anim[i];
}
const SK = { devour: SK0.devour.base };

const J = JUICE, SP = J.spring;
const rnd = (a, b) => a + Math.random() * (b - a);
const sp = () => ({ x: 0, v: 0 });
const spStep = (o, target, dt, k = SP.k, d = SP.d) => { o.v += (-(o.x - target) * k - o.v * d) * dt; o.x += o.v * dt; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = t => t * t * (3 - 2 * t);
function noise(x, y) {            // 값 노이즈(지형 패치)
  const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
// 지형: 월드 도트 좌표 기준 연속 노이즈 → 청크(128도트) 단위로 한 번만 그려 캐시. 청크끼리 이음새 없음
const isGrass = (wx, wy) => noise(wx / 112, wy / 112) * 0.7 + noise(wx / 40 + 50, wy / 40) * 0.3 > 0.56;
const CH = 128, CELL = 2, NC = CH / CELL, NW = NC + 2;
const NR = new Float64Array(NW);
const RGB = PALETTE.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1, RGB32 = Uint32Array.from(RGB, c => LE ? (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0 : (c[0] << 24 | c[1] << 16 | c[2] << 8 | 255) >>> 0);
// isGrass를 청크 한 칸 분량 한꺼번에 계산(결과는 isGrass와 같음): 격자 모서리 값은 줄마다 한 번만 구함
function noiseRow(out, wy, x0, step, n, div, addX, gain, add) {
  const v = wy / div, iy = Math.floor(v), fy = smooth(v - iy); let li = NaN, a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const u = (x0 + i * step) / div + addX, ix = Math.floor(u);
    if (ix !== li) { const t0 = hash(ix, iy), t1 = hash(ix, iy + 1), s0 = hash(ix + 1, iy), s1 = hash(ix + 1, iy + 1); a = t0 + (t1 - t0) * fy; b = s0 + (s1 - s0) * fy; li = ix; }
    const w = a + (b - a) * smooth(u - ix); out[i] = add ? out[i] + w * gain : w * gain;
  }
}
const TILES = {}, TILE_CALM = 0.45;
const PNGC = {};                                                    // (0.903) PNG 스프라이트 → 캔버스 캐시(바닥 청크에 찍을 때)
function pngCanvas(id) { if (PNGC[id]) return PNGC[id]; const d = PNG_ART[id], c = document.createElement("canvas"); c.width = d.w; c.height = d.h; const g = c.getContext("2d"), im = g.createImageData(d.w, d.h);
  const P = d.pal.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  for (let k = 0; k < d.px.length; k++) { const v = parseInt(d.px[k], 16); if (v) { const q = P[v - 1], o = k * 4; im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255; } }
  g.putImageData(im, 0, 0); return (PNGC[id] = c); }                                                   // (0.902) PNG 바닥 타일 캔버스 캐시
function tileCanvas(id) { if (id in TILES) return TILES[id]; const d = PNG_ART[id]; if (!d) return (TILES[id] = null);
  const t = document.createElement("canvas"); t.width = d.w; t.height = d.h; const q = t.getContext("2d");
  for (let k = 0; k < d.px.length; k++) { const v = parseInt(d.px[k], 16); if (v) { q.fillStyle = d.pal[v - 1]; q.fillRect(k % d.w, (k / d.w) | 0, 1, 1); } }
  const c = document.createElement("canvas"); c.width = d.w * 2; c.height = d.h * 2; const g = c.getContext("2d");   // 거울 2×2로 이어 붙여 이음매 없앰(64×64 반복)
  for (const [mx, my] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.setTransform(mx, 0, 0, my, mx < 0 ? d.w * 2 : 0, my < 0 ? d.h * 2 : 0); g.drawImage(t, 0, 0); }
  g.setTransform(1, 0, 0, 1, 0, 0); const D = q.getImageData(0, 0, d.w, d.h).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < D.length; i += 4) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; }
  const n = D.length / 4; g.globalAlpha = TILE_CALM; g.fillStyle = `rgb(${r / n | 0},${gg / n | 0},${b / n | 0})`; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1;   // 대비를 낮춰 적·장애물이 잘 보이게
  return (TILES[id] = c); }
function buildGround(cx, cy, B) {                                     // B = 바이옴(0.6): 바닥·얼룩·장애물 색
  const FB = B || { floor: 38, floorShade: 39, speck: 12, patch: FOREST.field.grass, patchDark: FOREST.field.dark, patchEdge: FOREST.field.edge, flowers: true };
  const c = document.createElement("canvas"); c.width = c.height = CH;
  const g = c.getContext("2d"), im = g.createImageData(CH, CH), x0 = cx * CH, y0 = cy * CH, G = new Uint8Array(NW * NW);
  const D32 = new Uint32Array(im.data.buffer), nr = NR;
  for (let j = 0; j < NW; j++) {
    const wy = y0 + (j - 1) * CELL + 1; noiseRow(nr, wy, x0 - CELL + 1, CELL, NW, 112, 0, 0.7, false); noiseRow(nr, wy, x0 - CELL + 1, CELL, NW, 40, 50, 0.3, true);
    for (let i = 0; i < NW; i++) G[j * NW + i] = nr[i] > 0.56 ? 1 : 0;
  }
  const C = k => RGB32[k], cDark = C(FB.patchDark), cEdge = C(FB.patchEdge), cPatch = C(FB.patch), cShade = C(FB.floorShade), cSpeck = C(FB.speck), cFloor = C(FB.floor);
  for (let py = 0, o = 0; py < CH; py++) {
    const hy = Math.imul(y0 + py, 668265263), odd = py & 1, row = ((py >> 1) + 1) * NW + 1;
    for (let px = 0; px < CH; px++, o++) {
      const k = row + (px >> 1); let h = Math.imul(x0 + px, 374761393) + hy; h = Math.imul(h ^ (h >>> 13), 1274126177); h = (h ^ (h >>> 16)) >>> 0;   // = hash() × 2^32
      D32[o] = G[k] ? (odd ? !G[k + NW] ? cDark : h < 150323855 ? cEdge : cPatch : !G[k - NW] || h < 150323855 ? cEdge : cPatch)   // 풀: 아래가 모래면 짙은 턱(입체감) · 테두리 = 얼룩색의 어두운 단계
        : !odd && G[k - NW] || h < 85899346 ? cShade : h > 4260607557 ? cSpeck : cFloor;                                            // 모래: 위가 풀이면 그림자
    }
  }
  g.putImageData(im, 0, 0);
  const TK = !B?.elementField && CFG.pngTiles && (Object.keys(BIOMES).find(k => BIOMES[k] === B) || "meadow"), TL = TK && tileCanvas("tile_" + TK);   // (0.902) PNG 바닥 타일(32×32 이어 붙임) · 끄면 위 도트 바닥
  if (TL) { g.fillStyle = g.createPattern(TL, "repeat"); g.setTransform(1, 0, 0, 1, -(((x0 % 64) + 64) % 64), -(((y0 % 64) + 64) % 64)); g.fillRect(0, 0, CH + 64, CH + 64); g.setTransform(1, 0, 0, 1, 0, 0); }
  if (!TL) for (let ty = 0; ty < CH / 16; ty++) for (let tx = 0; tx < CH / 16; tx++) {      // 장식: 꽃 · 조약돌
    const wx = x0 + tx * 16 + 6, wy = y0 + ty * 16 + 7, h = hash(wx >> 4, wy >> 4 ^ 77);
    if (h < 0.06 && FB.flowers && isGrass(wx, wy)) (c.flowers??=[]).push([wx,wy]);
    else if (h > 0.96 && FB.flowers && !isGrass(wx, wy)) { g.fillStyle = PALETTE[14]; g.fillRect(tx * 16 + 6, ty * 16 + 8, 4, 2); g.fillStyle = PALETTE[12]; g.fillRect(tx * 16 + 6, ty * 16 + 8, 2, 1); }
  }
  const O = FB.obst;                                                // (0.6) 장애물: 발밑이 이 청크 근처인 것만 그림(청크 경계는 캔버스가 잘라 줌)
  const PO = O && CFG.pngObst && PNG_ART["ob_" + O.kind];          // (0.902) PNG 장애물(그루터기 테두리 = 어두운 나무색)
  if (O) { const A = OBST_ART[O.kind], H = PO ? PO.h : A.rows.length, W = PO ? PO.w : A.rows[0].length;
    for (let j = Math.floor((y0 - 8) / O.cell); j <= Math.floor((y0 + CH + H) / O.cell); j++) for (let i = Math.floor((x0 - W) / O.cell); i <= Math.floor((x0 + CH + W) / O.cell); i++) {
      const q = obstAt(FB, i, j); if (!q) continue;
      const bx = q.x - (W >> 1) - x0, by = q.y - H + 2 - y0;
      g.fillStyle = PALETTE[FB.floorShade]; g.fillRect(bx + 2, by + H - 1, W - 2, 2);        // 바닥 그림자(바닥의 어두운 단계)
      if (PO) g.drawImage(pngCanvas("ob_" + O.kind), bx, by);       // (0.903) 최적화: 장애물은 한 번 구운 캔버스를 찍기만(청크 생성 시 점 수백 개 → drawImage 1번)
      else A.rows.forEach((r, yy) => { for (let xx = 0; xx < r.length; xx++) { const ch = r[xx]; if (ch === ".") continue; g.fillStyle = PALETTE[A.pal[ch]]; g.fillRect(bx + xx, by + yy, 1, 1); } });
    } }
  return c;
}
// ── 로비: 정적인 숲 바닥·테두리 나무는 한 번만 그려 캐시(뒤 레이어 / 앞 레이어) ──
const LM = 230;                                                    // 방 바깥 숲 여백(도트): 세로 폰(화면 437도트)에서도 위아래가 숲으로 꽉 차게
const hex = c => typeof c === "string" ? c : PALETTE[c];
const rgbOf = c => { const h = hex(c); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
function gCircle(g, x, y, r, c, ry = 1) { g.fillStyle = hex(c); const h = Math.round(r * ry);
  for (let dy = -h; dy <= h; dy++) { const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / (h + 0.5)) ** 2))); g.fillRect(Math.round(x - w), Math.round(y + dy), w * 2 + 1, 1); } }
// 숲 = 나무 도장 반복이 아니라 하나의 수관 덩어리: 겹친 둥근 잎 뭉치(앞 = 중심 y가 큰 것).
// 픽셀 원칙: 팔레트 번호만 · 디더(체크무늬) 없음 · 외톨이 점 없음 · 1px 외곽선. 깊이(방에서 먼 정도)는 뭉치 단위로 정해 경계가 깔끔.
function buildSanctuary(L) {
 const back=document.createElement("canvas"),front=document.createElement("canvas");
 back.width=front.width=L.w+LM*2;back.height=front.height=L.h+LM*2;
 const g=back.getContext("2d");g.fillStyle="#6f9fa7";g.fillRect(0,0,back.width,back.height);
 g.translate(LM,LM);
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
 rect(-6,-6,L.w+12,L.h+12,"#344c6b");rect(-3,-3,L.w+6,L.h+6,"#a6bfc5");rect(0,0,L.w,L.h,"#dae5df");
 for(let y=0;y<L.h;y+=16)for(let x=0;x<L.w;x+=16){
   rect(x+1,y+1,15,15,((x+y)/16)%2?"#e2eee6":"#d4e6df");
   if(hash(x,y)>.83)rect(x+5,y+7,2,2,"#a5c7bd");
 }
 const c=L.plaza;
 for(const o of L.objs){
   const left=Math.min(o.x,c.x),top=Math.min(o.y,c.y);
   rect(left,c.y-7,Math.abs(o.x-c.x)+1,14,"#c3d7d7");
   rect(o.x-7,top,14,Math.abs(o.y-c.y)+1,"#c3d7d7");
   rect(o.x-24,o.y-5,48,10,"#adc5ce");
 }
 rect(c.x-27,c.y-17,54,34,"#69889f");rect(c.x-25,c.y-15,50,30,"#edf1e5");
 for(let i=0;i<3;i++){const x=c.x-14+i*14,y=c.y;rect(x-5,y-5,10,10,"#516783");rect(x-3,y-3,6,6,["#e89c89","#69c4d7","#a5d88e"][i]);}
 for(let x=12;x<L.w;x+=30){rect(x-3,-3,7,10,"#536e88");rect(x-2,-1,5,5,"#b4e3d2");}
 for(let y=18;y<L.h;y+=28){rect(-4,y,8,9,"#536e88");rect(L.w-4,y,8,9,"#536e88");}
 return {back,front};
}
function buildLobby(L) {
  const W = L.w + LM * 2, H = L.h + LM * 2, ox = LM, oy = LM, mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const back = mk(), front = mk(), g = back.getContext("2d"), f = front.getContext("2d");
  const D = FOREST.depth.map(r => r.map(rgbOf)), FL = rgbOf(FOREST.floor);
  const G = 15, makePoint = (cx, cy) => [cx * G + 2 + hash(cx, cy + 50) * (G - 4), cy * G + 2 + hash(cx + 90, cy) * (G - 4), 0.7 + hash(cx * 7 + 3, cy * 13 + 1) * 0.55];
  const stride=Math.ceil(W/G)+6,points=[];
  const pts=(x,y)=>points[(y+2)*stride+x+2]??=makePoint(x,y);
  const roomD = (x, y) => { const dx = Math.max(-x, x - L.w, 0), dy = Math.max(-y, y - L.h, 0);
    return dx || dy ? Math.hypot(dx, dy) : -Math.min(x, L.w - x, y, L.h - y); };
  const mask = new Uint8Array(W * H), bi = g.createImageData(W, H), fi = f.createImageData(W, H);
  const put = (im, X, Y, c) => { const o = (Y * W + X) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; };
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const x = X - ox, y = Y - oy, d = roomD(x, y);
    if (d < -14) continue;
    const cx = Math.floor(X / G), cy = Math.floor(Y / G);
    let bx = 0, by = 0, bs = 0, n = 2;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const pt=pts(cx+i,cy+j),px0=pt[0],py0=pt[1],sc=pt[2];
      if(bs&&py0<=by)continue;
      const dx=(X-px0)*.95,dy=(Y-py0)*1.08,rr=G*.78*sc;
      if(dx*dx+dy*dy>=rr*rr)continue;
      const dd=Math.sqrt(dx*dx+dy*dy)/rr;
      if (dd < 1 && (bs === 0 || py0 > by)) { bx = px0; by = py0; bs = sc; n = dd; }
    }
    const im = y > L.h - 12 ? fi : bi;
    if (!bs) { if (d > 2) { mask[Y * W + X] = 1; put(im, X, Y, FL); } continue; }
    const cd = roomD(bx - ox, by - oy), edge = d + (1 - n) * 10 * bs - 3;
    if (cd < -2 || edge < 0) continue;
    mask[Y * W + X] = 1;
    const k = Math.min(3, Math.max(0, Math.floor((cd + hash(bx | 0, by | 0) * 10 - 4) / 26)));   // 깊이: 뭉치마다 하나
    const P = D[k], lx = (X - bx) / (G * 0.78 * bs), ly = (Y - by) / (G * 0.78 * bs), lit = -(lx * 0.7 + ly);
    let c;
    if (n > 0.9 || edge < 1.2) c = P[0];                                         // 뭉치 테두리 · 방 쪽 외곽선
    else if (lit > 0.85 && n < 0.45) c = P[4];                                   // 반짝(작은 덩어리)
    else if (lit > 0.42 && n < 0.75) c = P[3];                                   // 빛
    else if (lit < -0.3 || n > 0.78) c = P[2];                                   // 그늘
    else c = P[1];
    put(im, X, Y, c);
  }
  // 방 바닥(잔디) + 숲 그늘(수관 아래 2~3도트 단색 띠)
  const G0 = rgbOf(FOREST.lobbyGrass), GS = rgbOf(FOREST.edgeShade);
  for (let y = -2; y < L.h + 2; y++) for (let x = -2; x < L.w + 2; x++) {
    const X = x + ox, Y = y + oy; if (mask[Y * W + X]) continue;
    let sh = false; for (let t = 1; t <= 3; t++) if (mask[(Y - t) * W + X]) { sh = true; break; }
    put(bi, X, Y, sh ? GS : G0);
  }
  for (let i = 0; i < bi.data.length; i += 4) if (!bi.data[i + 3]) { bi.data[i] = FL[0]; bi.data[i + 1] = FL[1]; bi.data[i + 2] = FL[2]; bi.data[i + 3] = 255; }
  g.putImageData(bi, 0, 0); f.putImageData(fi, 0, 0);
  const stones = [];                                                  // 돌길 징검돌 위치(장식이 안 겹치게)
  if (L.v === 2) {                                                    // (0.7) 새 로비 바닥: 밝은 잔디 결 · 가운데 돌 광장 · 시설마다 징검돌 길
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const X = x + ox, Y = y + oy; if (mask[Y * W + X]) continue;
      const n = noise(x / 46 + 7, y / 30 + 3);
      if (n > 0.7) { g.fillStyle = PALETTE[FOREST.lobbyGrassLight]; g.fillRect(X, Y, 1, 1); }
      else if (n < 0.3 && ((x + (y >> 1)) % 9 === 0) && y % 5 === 0) { g.fillStyle = PALETTE[22]; g.fillRect(X, Y, 2, 1); }   // 결 무늬(2도트)
    }
    const P = L.plaza;
    if (!(CFG.pngLobby && PNG_LOBBY.spawn)) for (let y = -P.ry - 1; y <= P.ry + 1; y++) for (let x = -P.rx - 1; x <= P.rx + 1; x++) {
      const e = (x / P.rx) ** 2 + (y / P.ry) ** 2; if (e > 1.08) continue;
      const X = ox + P.x + x, Y = oy + P.y + y, row = Math.floor((y + P.ry) / 6), tx = ((x + P.rx + (row % 2) * 5) % 10 + 10) % 10, ty = ((y + P.ry) % 6 + 6) % 6;
      g.fillStyle = PALETTE[e > 0.86 ? 34 : tx === 0 || ty === 0 ? 15 : ty === 1 ? 13 : ty === 5 ? 14 : 14]; g.fillRect(X, Y, 1, 1);
      if (e <= 0.86 && ty === 1 && tx > 0 && tx < 4) { g.fillStyle = PALETTE[12]; g.fillRect(X, Y, 1, 1); }      // 왼쪽 위 빛
    }
    // (0.7) 시설로 가는 징검돌 길은 넣지 않음(사용자 요청으로 제거)
  }
  // 잔디 포기(2도트 폭 ㅅ 모양)
  g.fillStyle = hex(FOREST.grassTuft);
  for (let i = 0; i < 46; i++) { const x = ox + 6 + hash(i, 41) * (L.w - 12) | 0, y = oy + 8 + hash(i, 42) * (L.h - 14) | 0; if (mask[y * W + x] || mask[(y - 4) * W + x]) continue;
    if (L.v === 2 && (((x - ox - L.plaza.x) / (L.plaza.rx + 4)) ** 2 + ((y - oy - L.plaza.y) / (L.plaza.ry + 4)) ** 2 < 1 || stones.some(([sx, sy]) => Math.abs(sx - (x - ox)) < 7 && Math.abs(sy - (y - oy)) < 6))) continue;
    g.fillRect(x - 2, y - 2, 1, 2); g.fillRect(x, y - 3, 1, 3); g.fillRect(x + 2, y - 2, 1, 2); }
  // 원소 관문로 가는 흙길(징검돌)
  if (L.v !== 2) for (let y = L.spawn.y - 8, i = 0; y > 66; y -= 12, i++) { const x = L.w / 2 + Math.round(Math.sin(i * 1.3) * 6); gCircle(g, ox + x, oy + y + 1, 5, 15, 0.55); gCircle(g, ox + x, oy + y, 5, 15, 0.55); gCircle(g, ox + x, oy + y - 1, 4, 7, 0.5); g.fillStyle = PALETTE[12]; g.fillRect(ox + x - 2, oy + y - 2, 2, 1); }
  // 꽃·버섯·덤불·돌 장식(외톨이 1점 없이 2도트 이상 덩어리)
  for (let i = 0; i < 40; i++) { const x = Math.round(ox + 8 + hash(i, 9) * (L.w - 16)), y = Math.round(oy + 10 + hash(i, 10) * (L.h - 18));
    if ((L.v !== 2 && Math.abs(x - ox - L.w / 2) < 20) || mask[y * W + x] || mask[(y + 3) * W + x]) continue;
    if (L.v === 2 && (((x - ox - L.plaza.x) / (L.plaza.rx + 8)) ** 2 + ((y - oy - L.plaza.y) / (L.plaza.ry + 8)) ** 2 < 1 || stones.some(([sx, sy]) => Math.abs(sx - (x - ox)) < 9 && Math.abs(sy - (y - oy)) < 7))) continue;   // 광장·돌길 위엔 장식 없음
    if ([...L.objs, ...(L.deco || [])].some(o => Math.abs(x - ox - o.x) < 34 && y - oy > o.y - 52 && y - oy < o.y + 12)) continue;   // 오브젝트와 겹치는 덤불·돌·꽃은 안 그림
    const near = -roomD(x - ox, y - oy) < 30, P0 = FOREST.depth[0];
    if (i % 5 === 0 && near) { gCircle(g, x, y, 6, P0[0], 0.6); gCircle(g, x, y - 1, 5, P0[1], 0.55); gCircle(g, x - 2, y - 2, 2, P0[3], 0.7); gCircle(g, x + 2, y + 1, 3, P0[2], 0.4); g.fillStyle = PALETTE[3]; g.fillRect(x + 2, y - 3, 2, 2); g.fillRect(x - 4, y, 2, 2); }   // 덤불(열매 2×2)
    else if (i % 5 === 1) { g.fillStyle = PALETTE[1]; g.fillRect(x - 3, y - 1, 6, 3); g.fillStyle = PALETTE[15]; g.fillRect(x - 2, y - 1, 4, 2); g.fillStyle = PALETTE[13]; g.fillRect(x - 2, y - 1, 2, 1); }   // 돌
    else if (i % 5 === 2) { g.fillStyle = PALETTE[1]; g.fillRect(x - 2, y - 3, 5, 3); g.fillStyle = PALETTE[3]; g.fillRect(x - 1, y - 3, 3, 2); g.fillStyle = PALETTE[12]; g.fillRect(x - 1, y, 3, 2); }   // 버섯
    else { g.fillStyle = PALETTE[[3, 12, 5, 7][i % 4]]; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }   // 꽃(십자 5도트)
  const grass=[];
  for(let i=0;i<14;i++){
    const x=10+hash(i,6)*(L.w-20),y=16+hash(i,8)*(L.h-28);
    if(Math.abs(x-L.spawn.x)<45&&Math.abs(y-L.spawn.y)<34)continue;
    if(!L.objs.some(o=>Math.abs(o.x-x)<37&&y>o.y-62&&y<o.y+15))grass.push({x,y,i});
  }
  return {back,front,grass};
}
// 단독 나무 생성기(레퍼런스 화풍 → 우리 팔레트·픽셀 원칙): 잎 뭉치 수십 개 · 뭉치 안 왼쪽 위 빛 + 수관 전체 위→아래 어두워짐 ·
// 단계 명암(디더 없음) · 뭉치 아랫단 그늘 · 틈 사이 가지 · 굽은 줄기 + 뿌리 · 1px 외곽선. 반환 캔버스 _x·_y = 밑동
const treeC = new Map();
function makeTree(o) {
  const key = JSON.stringify(o); if (treeC.has(key)) return treeC.get(key);
  const { rx, ry, th, tw, v, seed = 1 } = o, P = FOREST.trees[v], CR = P.crown.map(rgbOf), BK = P.bark.map(rgbOf);
  const W = rx * 2 + 14, H = ry * 2 + th + 12, X = W >> 1, Y = H - 5, CX = X, CY = Y - th - ry + 8;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), im = g.createImageData(W, H), Dd = im.data;
  const tone = new Int8Array(W * H).fill(-1), kind = new Uint8Array(W * H);
  const put = (x, y, col, k) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x, q = i * 4; Dd[q] = col[0]; Dd[q + 1] = col[1]; Dd[q + 2] = col[2]; Dd[q + 3] = 255; kind[i] = k; };
  const hs = (i, j) => hash(i * 31 + seed * 977, j * 17 + seed * 131);
  for (let y = CY; y <= Y; y++) {                                               // 줄기: 왼쪽 빛 · 오른쪽 어둠(세로 띠, 노이즈 없음)
    const t = Math.max(0, (y - (Y - th)) / th), bend = Math.round(Math.sin((y - CY) * 0.14 + seed) * 1.6), w = Math.max(2, Math.round(tw * (0.7 + t * t * 0.9)));
    for (let x = -w; x <= w; x++) { const u = (x + w) / (2 * w); put(X + x + bend, y, u < 0.25 ? BK[3] : u > 0.7 ? BK[1] : BK[2], 2); }
  }
  [[-1, 0.9], [1, 0.8]].forEach(([dir, len]) => {                                // 뿌리 2갈래(2도트 두께)
    const L = Math.round(tw * 1.6 * len + 3);
    for (let s2 = 0; s2 < L; s2++) { const x = Math.round(X + dir * (tw * 0.6 + s2)), y = Y - 1 + Math.round(s2 * 0.3); put(x, y, BK[2], 2); put(x, y - 1, BK[3], 2); }
  });
  const cl = [], N = Math.round(rx * ry / 24), sc = Math.max(0.8, Math.min(1.3, rx / 28));
  for (let i = 0; i < N; i++) { const a = hs(i, 1) * 6.283, r = Math.sqrt(hs(i, 2)) * 0.8; cl.push([CX + Math.cos(a) * r * rx, CY + Math.sin(a) * r * ry, (5 + hs(i, 3) * 3) * sc]); }
  const M = Math.round((rx + ry) * 0.38);
  for (let i = 0; i < M; i++) { const a = i / M * 6.283 + hs(i, 4) * 0.3, rr = 0.86 + hs(i, 5) * 0.1; cl.push([CX + Math.cos(a) * rr * rx, CY + Math.sin(a) * rr * ry * (a > 0.3 && a < 2.8 ? 0.82 : 1), (5.5 + hs(i, 6) * 2.5) * sc]); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = -1, bn = 0, bdx = 0, bdy = 0, br = 1;
    for (let i = 0; i < cl.length; i++) { const [px0, py0, r] = cl[i], dx = x - px0, dy = y - py0; if (Math.abs(dx) > r + 1 || Math.abs(dy) > r + 1) continue;
      const n = Math.hypot(dx, dy * 1.1) / r;
      if (n < 1 && (best < 0 || py0 > cl[best][1])) { best = i; bn = n; bdx = dx; bdy = dy; br = r; } }
    const inside = ((x - CX) / (rx * 0.92)) ** 2 + ((y - CY) / (ry * 0.9)) ** 2 < 1;
    if (best < 0 && !inside) continue;
    let t;
    if (best < 0) t = 1;
    else {
      const local = -((bdx / br) * 0.55 + (bdy / br) * 0.85), glob = -(((x - CX) / rx) * 0.45 + ((y - CY) / ry) * 0.95);
      t = (bn > 0.8 && bdy > -0.2 * br) ? 1.6 + glob * 0.8 : 2.4 + local * 1.2 + glob * 1.1;   // 뭉치 아랫단 = 한 단계 어둡게(테두리 역할)
      t = t > 4.6 && bn < 0.42 ? 5 : Math.max(1, Math.min(4, Math.floor(t)));
    }
    tone[y * W + x] = t; put(x, y, CR[t], 1);
  }
  // 외톨이 점 정리: 같은 색 이웃이 하나도 없으면 주변 다수 색으로
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, t = tone[i]; if (t < 0) continue;
    const nb = [tone[i - 1], tone[i + 1], tone[i - W], tone[i + W]]; if (nb.includes(t)) continue;
    const m = nb.filter(v => v >= 0).sort((a, b) => nb.filter(v => v === b).length - nb.filter(v => v === a).length)[0]; if (m != null) { tone[i] = m; put(x, y, CR[m], 1); } }
  [[-1, 0.7], [1, 0.6]].forEach(([dir, len]) => {                                // 수관 틈(속 그늘) 사이로 보이는 가지(2도트)
    for (let s2 = 0; s2 < ry * len; s2++) { const x = Math.round(X + dir * s2 * 0.8), y = Math.round(CY + ry * 0.55 - s2), i = y * W + x;
      if (tone[i] === 1 && tone[i + 1] === 1) { put(x, y, BK[2], 1); put(x + 1, y, BK[1], 1); } }
  });
  const out = [];                                                                // 1px 외곽선
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (kind[i]) continue;
    if ((x > 0 && kind[i - 1]) || (x < W - 1 && kind[i + 1]) || (y > 0 && kind[i - W]) || (y < H - 1 && kind[i + W])) out.push(i); }
  for (const i of out) { const q = i * 4; Dd[q] = CR[0][0]; Dd[q + 1] = CR[0][1]; Dd[q + 2] = CR[0][2]; Dd[q + 3] = 255; }
  g.putImageData(im, 0, 0);
  c._x = X; c._y = Y; treeC.set(key, c); return c;
}
const TREE_SHAPE = { autumn: { rx: 18, ry: 15, th: 16, tw: 4, v: "autumn", seed: 5 }, teal: { rx: 17, ry: 16, th: 17, tw: 4, v: "teal", seed: 8 }, green: { rx: 17, ry: 16, th: 17, tw: 4, v: "green", seed: 8 } };
const SHADOW_OF = { red: 37, blue: 32, yellow: 27, wild: 34 };
const SHADOW_KIND = { beetle: 34, boss1: 24, boss2: 34, boss3: 24 };                       // (0.9) 색이 없는 적: 그림 색에 맞춘 그림자     // 적 색 → 그림자(같은 색의 어두운 단계)
const DZ = Object.fromEntries(Object.entries(DANGER).map(([k, v]) => [k, hex(v)]));   // 공격 범위 색(팔레트)
const NOJ = { shake: () => ({ x: 0, y: 0 }), flash: () => false, hidden: () => false, blinking: () => false };
export function createRenderer(ctx, atlas, hooks = {}) {
  const R = atlas.rects, img = atlas.canvas;
  let ox = 0, oy = 0, screenShiftX=0, screenShiftY=0;                                                    // 월드→화면 오프셋(정수 도트)
  const visible=(x,y,rx=0,ry=rx)=>x+rx>=ox && y+ry>=oy && x-rx<=ox+st.vw && y-ry<=oy+st.vh;
  // ── 도장(stamp) 캐시 ── 매 프레임 점 수십~수백 개로 그리던 테두리·장판·불티를 처음 한 번만 그려 두고 그림 한 장으로 찍음
  // 작은 것은 작은 시트 여러 장에 모음(시트에 새로 그리면 그 시트가 통째로 복사되므로 작게 나눔) · 큰 것은 따로. 시트가 다 차면 가장 오래된 장부터 비워 씀
  const STW = 144, ST = { pages: [], at: -1, map: new Map(), big: new Map() };
  function stamp(key, w, h, draw) {
    let q = ST.map.get(key) || ST.big.get(key); if (q) return q;
    if (w > 72 || h > 72) {
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (g) draw(g);   // 캔버스 메모리 한도면 null
      if (ST.big.size >= 90) ST.big.delete(ST.big.keys().next().value);
      ST.big.set(key, q = { c, x: 0, y: 0, w, h }); return q;
    }
    let P = ST.pages[ST.at];
    if (P && P.x + w > STW) { P.x = 0; P.y += P.row + 1; P.row = 0; }
    if (!P || P.y + h > STW) {
      ST.at = (ST.at + 1) % 24; P = ST.pages[ST.at];
      if (!P) { const c = document.createElement("canvas"); c.width = c.height = STW; P = ST.pages[ST.at] = { c, g: c.getContext("2d"), keys: [] }; }
      else { P.g.clearRect(0, 0, STW, STW); for (const k of P.keys) ST.map.delete(k); P.keys.length = 0; }
      P.x = P.y = P.row = 0;
    }
    const g = P.g; if (g) { g.save(); g.beginPath(); g.rect(P.x, P.y, w, h); g.clip(); g.translate(P.x, P.y); draw(g); g.restore(); }
    ST.map.set(key, q = { c: P.c, x: P.x, y: P.y, w, h }); P.keys.push(key); P.x += w + 1; P.row = Math.max(P.row, h); return q;
  }
  const put = (q, x, y) => ctx.drawImage(q.c, q.x, q.y, q.w, q.h, x, y, q.w, q.h);
  const spr = (id, x, y) => { const r = R[id]; if(x+r.w<ox || y+r.h<oy || x>ox+st.vw || y>oy+st.vh) return; ctx.drawImage(img, r.x, r.y, r.w, r.h, Math.round(x - ox), Math.round(y - oy), r.w, r.h); };
  const cen = (id, x, y) => { const r = R[id]; spr(id, x - (r.w >> 1), y - (r.h >> 1)); };
  // (0.901) 적 바라보는 방향: 실제 x 이동으로 판정(작은 떨림은 무시) · 멈춰 있으면 플레이어 쪽. 그림이 오른쪽을 보면 왼쪽 갈 때 뒤집음
  const FACE = new Map(), FACE_L = new Set(["snail0", "snail1"]);
  const faceFlip = (e, base, p) => {
    const F = FACE.get(e.id) || { x: e.x, r: p ? p.x >= e.x : true }, dx = e.x - F.x;
    if (Math.abs(dx) > 0.15) F.r = dx > 0; else if (e.st === "tele" && p) F.r = p.x >= e.x;
    if((e.eliteActive||BOSS_DEFS[e.kind]) && ["tele","lunge","rest"].includes(e.st) && Math.abs(e.dx)>0.01) F.r=e.dx>0;
    F.x = e.x; FACE.set(e.id, F); if (FACE.size > 600) FACE.clear();
    const artR = base.startsWith("mob_") || base.startsWith("elite_") || base.startsWith("boss_") || CFG.pngArt && PNG_ART[base] ? true : FACE_L.has(base) ? false : null;   // null = 정면 그림(뒤집지 않음)
    return artR === null ? false : artR !== F.r;
  };
  // (0.914) 보스 그림자: 스프라이트 실제 색(투명·외곽선 제외 평균)을 어둡게 → 보스마다·색 변형마다 자기 색 그림자. 너비 = 발밑 줄의 실제 폭
  const shadowInfo = id => { const r = R[id]; return { c: r?.shade || "#2a2140", w: r?.footW ?? (r ? r.w * 0.8 : 16) }; };   // 값은 시트를 만들 때 계산(atlas.js)
  // 도트 타원 그림자: 크기·색별로 한 번만 그려 재사용
  const shadowEll = (cx, cy, rx, ry, c, al) => { const q = stamp("sh" + rx + "," + ry + c, rx * 2 + 1, ry * 2 + 1, g => { g.fillStyle = c;
      for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2)); g.fillRect(rx - hw, ry + y, hw * 2, 1); } });
    ctx.globalAlpha = al; put(q, cx - rx, cy - ry); ctx.globalAlpha = 1; };
  // 고대진화 그림자: 발끝(p.y+5) 바로 아래 가운데 · 몸 너비에 맞춤 · 떠다니는 보스는 떨어진 만큼 작게. 걸음마다 크기가 바뀌지 않게 기본 자세 폭만 씀
  const formShadow = (s, p) => { const el = s.el.id, S = shadowInfo("boss_" + BOSS_FORM.art[el] + "_move_0"), fly = BFORM[el][1] > 0, k = p.size / BOSS_FORM.size;
    const rx = Math.max(6, Math.round((fly ? 10 : S.w * 0.5 + 2) * k)), ry = Math.max(2, Math.round(rx * 0.3)), cx = Math.round(p.x - ox), cy = Math.round(p.y + (fly ? 6 : 4) - oy);
    shadowEll(cx, cy, rx, ry, S.c, 0.45); };
  const bossShadow = (e, K, lift, base) => { const id = R[`${base}@${e.col}`] ? `${base}@${e.col}` : base, S = shadowInfo(id), z = (K.scale || 1) * (e.size || 1) * (lift ? Math.max(0.4, 1 - lift / 160) : 1);
    const rx = Math.max(4, Math.round(S.w * z / 2)), ry = Math.max(2, Math.round(rx * 0.32)), cx = Math.round(e.x - ox), cy = Math.round(e.y + 2 - oy);
    shadowEll(cx, cy, rx, ry, S.c, 0.5); };
  const topRow = id => R[id]?.top ?? 3;                              // (0.902) 투명하지 않은 첫 줄 → 모자·이름표 위치
  const squish = (id, fx, fy, sx, sy, dx, dy) => {
    const r = R[id]; if(!visible(fx,fy,(Math.abs(dx)+r.w)*Math.abs(sx),(Math.abs(dy)+r.h)*Math.abs(sy))) return; ctx.setTransform(sx, 0, 0, sy, Math.round(fx - ox), Math.round(fy - oy));   // (0.8) save/restore 대신 변환 직접 설정(기본 변환 = 단위 행렬) → 적이 많을 때 프레임 비용↓
    ctx.drawImage(img, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h); ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  const px = (x, y, c, w = 1, h = 1) => { if(x+w<ox || y+h<oy || x>ox+st.vw || y>oy+st.vh) return; ctx.fillStyle = PALETTE[c]; ctx.fillRect(Math.round(x - ox), Math.round(y - oy), w, h); };
  // 고리 이펙트: (0.6) 반지름(정수)·색·납작함별로 한 번만 그려 스프라이트 캐시 → 매 프레임 점 수십 개 대신 drawImage 1번
  const ring = (x, y, r, c, ry = 0.8, skip = 0) => {
    if (!Number.isFinite(r) || r <= 0 || !visible(x,y,r+3,r*ry+3)) return;
    const R0 = Math.round(r), H = Math.ceil(R0 * ry);
    put(stamp("rg" + R0 + "," + c + "," + ry + (skip ? "s" : ""), R0 * 2 + 3, H * 2 + 3, q => {
      q.fillStyle = PALETTE[c]; const n = Math.max(8, R0 * 3 | 0);
      for (let i = 0; i < n; i++) { if (skip && i % 2) continue; const a = i / n * Math.PI * 2; q.fillRect(Math.round(R0 + 1 + Math.cos(a) * R0), Math.round(H + 1 + Math.sin(a) * R0 * ry), 1, 1); }
    }), Math.round(x - ox) - R0 - 1, Math.round(y - oy) - H - 1);
  };
  // 타원(웅덩이·장판·폭탄): 모양별로 한 번만 그려 캐시 → 매 프레임 fillRect 수천 번 대신 drawImage 1번
  const disc = (x, y, r, fill, rim, ry = 0.6, dither = false) => {
    if (!Number.isFinite(r) || !Number.isFinite(x) || !Number.isFinite(y) || !visible(x,y,r+2,r*ry+2)) return;
    const R0 = Math.max(1, Math.round(r)), h = Math.max(1, Math.round(R0 * ry));
    put(stamp("dc" + R0 + "," + h + "," + fill + "," + rim + (dither ? "d" : ""), R0 * 2 + 1, h * 2 + 1, g => {
      for (let dy = -h; dy <= h; dy++) {
        if (dither && dy & 1) continue;
        const w = Math.round(R0 * Math.sqrt(1 - (dy / (h + 0.5)) ** 2));
        g.fillStyle = PALETTE[fill]; g.fillRect(R0 - w, h + dy, w * 2 + 1, 1);
        g.fillStyle = PALETTE[rim]; g.fillRect(R0 - w, h + dy, 1, 1); g.fillRect(R0 + w, h + dy, 1, 1);
      }
    }), Math.round(x - ox) - R0, Math.round(y - oy) - h);
  };

  // 은은한 간접 조명: 같은 팔레트 색을 아주 옅게 '스크린' 합성으로 2단 원(계단식, 그라데이션 없음). 사용자 결정 예외(반투명)
  const footCache=new Map();
  function groundShadow(o){
    const key="forest_"+o.id,art=FOREST_LOBBY_ART[key];
    if(!art||!R[key])return;
    let mask=footCache.get(key);
    if(!mask){
      const {w,h,px}=art;
      mask=document.createElement("canvas");
      mask.width=w+4;mask.height=16;
      const g=mask.getContext("2d");
      if(!g)return;
      const bottom=[];
      for(let x=0;x<w;x++){
        let y=h-1;
        while(y>=h-12&&px[y*w+x]==="0")y--;
        bottom.push(y-h+12);
      }
      for(const [offset,alpha] of [[2,.23],[1,.58]]){
        g.fillStyle=PALETTE[1];
        g.globalAlpha=alpha;
        for(let x=0;x<w;x++){
          const y=bottom[x];
          if(y>=0)g.fillRect(x+offset-1,y,1,offset+1);
        }
      }
      footCache.set(key,mask);
    }
    ctx.drawImage(mask,Math.round(o.x-(art.w>>1)-ox),Math.round(o.y+3-12-oy));
  }
  const lobbyOrder = L => L._order || (L._order = [...L.objs, ...(L.deco || [])].sort((a, b) => a.y - b.y));   // 매 프레임 정렬·배열 생성 안 함
  const glow = (x, y, r, c, a) => { if (a <= 0 || !visible(x,y,r+3,r*0.6+3) || hooks.lowFx?.()) return; ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = a; disc(x, y, r, c, c, 0.6); disc(x, y, Math.max(2, Math.round(r * 0.55)), c, c, 0.6); ctx.restore(); };
  const ground = new Map(), floraCache=new Map(), rooms=new WeakMap();
  const frameArt=new Map(), heads=new Map(), hpBars=new Set(), sortedEnemies=[];
  let lobbyC = null;
  // 옷장 나무: 큰 나무 줄기에 옷장 문 · 가지에 걸린 모자
  const SH = FOREST.shadow;                                                                  // 오브젝트 바닥 그림자(테마 색)
  // (0.6) 스프라이트화: 정적인 부분을 한 번만 그려 캔버스 스프라이트로 캐시(매 프레임 fillRect 수백 번 → drawImage 1번) · tools/export_sprites.py가 PNG로 뽑음(Unity 이식용)
  const bakes = new Map();
  function baked(key, w, h, ax, ay, draw) {                          // ax, ay = 스프라이트 안에서 오브젝트 기준점(발밑) 위치
    let c = bakes.get(key);
    if (!c) {
      c = document.createElement("canvas"); c.width = w; c.height = h; c._ax = ax; c._ay = ay;
      const C0 = ctx, X0 = ox, Y0 = oy; ctx = c.getContext("2d"); ox = -ax; oy = -ay;
      try { draw(); } finally { ctx = C0; ox = X0; oy = Y0; }
      bakes.set(key, c);
    }
    return c;
  }
  const blit = (c, x, y) => ctx.drawImage(c, Math.round(x - c._ax - ox), Math.round(y - c._ay - oy));
  // 형상 공방(스킨 고르기): 이끼 낀 돌 테두리 + 지금 스킨 색 점액 물 · 물결 · 떠오르는 방울 · 가끔 눈만 빼꼼 · 새 스킨이면 빨간 느낌표
  function drawPond(o, t, frame, s) {
    const x = o.x, y = o.y, K = SKINS[s.skin] || SKINS.base, [cl, cm, cd] = K.idx, RX = 22, RY = 10;
    blit(baked("pondBase:" + (s.skin || "base"), 72, 40, 36, 20, () => {                  // 정적 바닥(스킨 색별 1장)
      disc(1, 3, RX + 7, SH.pond, SH.pond, 0.48);                                          // 그림자(짙은 청록)
      disc(0, 1, RX + 6, 34, 34, 0.5);                                                     // 돌 테두리 바닥(외곽선 = 돌의 어두운 색)
      disc(0, 0, RX + 5, 15, 15, 0.5);
      disc(0, 1, RX + 1, 1, 1, RY / (RX + 1));                                             // 물 외곽선
      disc(0, 1, RX, cd, cd, RY / RX);                                                     // 깊은 곳
      disc(0, 0, RX - 1, cm, cm, (RY - 1.5) / (RX - 1));                                   // 몸통
      disc(-5, -4, 9, cl, cl, 0.22);                                                       // 위쪽 빛 띠
      px(-12, -4, 12, 3, 1); px(8, -5, 12, 2, 1);                                          // 반사
    }), x, y);
    const k = (t % 1.6) / 1.6, rx0 = (hash(Math.floor(t / 1.6), 3) - 0.5) * 18;
    if (k < 0.85) ring(x + rx0, y + 2, 2 + k * 9, cl, 0.4, 1);
    for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3) % 1, bx = x - 12 + i * 11 + Math.round(Math.sin(t * 2 + i) * 1);
      if (q < 0.8) { px(bx, y + 4 - Math.round(q * 8), cl, 2, 2); px(bx, y + 4 - Math.round(q * 8), 12, 1, 1); } else ring(bx + 1, y - 3, 3, cl, 0.6, 1); }
    const pk = (t % 6) / 6; if (pk > 0.72) { const up = Math.round(Math.sin((pk - 0.72) / 0.28 * Math.PI) * 4);
      if (up > 0) { disc(x + 6, y + 2 - up, 6, cm, cd, 0.6); px(x + 3, y - up, 1, 2, 2); px(x + 8, y - up, 1, 2, 2); px(x + 3, y - up, 12, 1, 1); px(x + 8, y - up, 12, 1, 1); } }
    // 돌 테두리: 타원 둘레 돌 16개(외곽선 1 · 윗면 빛 · 아랫면 그늘) · 이끼 = 연두 → 정적 스프라이트 1장
    blit(baked("pondRim", 72, 40, 36, 20, () => {
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + 0.2, sx = Math.round(Math.cos(a) * (RX + 3)), sy = Math.round(Math.sin(a) * (RY + 3)), w = 5 + (i % 3 === 0 ? 1 : 0), L = sx - (w >> 1);
        px(L - 1, sy - 3, 34, w + 2, 6); px(L, sy - 2, 14, w, 3); px(L, sy - 2, 13, w - 2, 1); px(L, sy + 1, 15, w, 1); px(L + w - 1, sy - 1, 15, 1, 2);
        if (i % 4 === 1) { px(L, sy - 3, 22, 3, 1); px(L + 1, sy - 4, 22, 2, 1); px(L + 1, sy - 4, 21, 1, 1); } }
    }), x, y);
    glow(x, y, RX + 2, cl, 0.08 + 0.03 * Math.sin(t * 1.5));                               // 물빛(은은하게)
    if (s.flags && s.flags.pond) bang(x, y - 24 + ((frame >> 4) % 2), frame);
  }
  // 빨간 느낌표 말풍선(픽셀): 새 항목 알림
  function bang(x, y, frame) {
    px(x - 4, y - 9, 1, 9, 13); px(x - 3, y - 8, 3, 7, 11); px(x - 3, y - 8, 12, 2, 1);   // 몸통
    px(x - 1, y + 4, 1, 3, 2); px(x, y + 4, 3, 1, 1);                                       // 꼬리
    px(x, y - 6, 12, 2, 5); px(x, y + 0, 12, 2, 2);                                         // 느낌표
  }
  // 탐험 기록관: 살짝 위에서 본 2단 돌 받침(윗면이 보임) + 황금 트로피(잔 입구 = 타원) · 받침 앞면 보석 3개 = 얻은 명예
  const HONOR_IDS = ["hero", "knight", "adventurer"];
  function drawHall(o, t, frame, s) {
    const x = o.x, y = o.y, H = (s.flags && s.flags.honors) || [];
    glow(x, y - 26, 24, 26, 0.09 + 0.03 * Math.sin(t * 1.6));                                  // 금빛 간접 조명(동적)
    blit(baked("hall:" + HONOR_IDS.map(id => H.includes(id) ? 1 : 0).join(""), 48, 60, 24, 46, () => hallArt(0, 0, H)), x, y);   // 정적 스프라이트(얻은 명예 조합별)
    if (H.length && (frame >> 3) % 10 === 0) { px(x - 8, y - 42, 12, 1, 3); px(x - 9, y - 41, 12, 3, 1); }
    if (s.flags && s.flags.hall) bang(x + 18, y - 40 + ((frame >> 4) % 2), frame);
  }
  function hallArt(x, y, H) {
    disc(x + 2, y + 1, 18, SH.hall, SH.hall, 0.3);                                              // 그림자(금 갈색)
    // 아랫단: 윗면(빛) 4줄 + 앞면 6줄 · 테두리 = 돌의 어두운 색
    px(x - 16, y - 11, 34, 32, 12); px(x - 15, y - 10, 13, 30, 4); px(x - 15, y - 10, 12, 30, 1); px(x - 15, y - 6, 14, 30, 5); px(x - 15, y - 2, 15, 30, 1); px(x + 12, y - 6, 15, 3, 5);
    HONOR_IDS.forEach((id, i) => { const gx = x - 8 + i * 8, got = H.includes(id), C = got ? HONOR_COL[id] : [15, 15];   // 앞면 보석
      px(gx - 2, y - 5, 34, 4, 4); px(gx - 1, y - 4, C[1], 2, 2); if (got) px(gx - 1, y - 4, C[0], 2, 1); });
    // 윗단
    px(x - 11, y - 17, 34, 22, 7); px(x - 10, y - 16, 13, 20, 3); px(x - 10, y - 16, 12, 20, 1); px(x - 10, y - 13, 14, 20, 2); px(x + 7, y - 13, 15, 3, 2);
    // 트로피 발(타원) · 기둥
    disc(x, y - 16, 6, 27, 27, 0.45); disc(x, y - 17, 5, 18, 17, 0.42); px(x - 3, y - 18, 7, 3, 1);
    px(x - 2, y - 23, 27, 5, 6); px(x - 1, y - 23, 7, 1, 5); px(x, y - 23, 17, 1, 5); px(x + 1, y - 23, 18, 1, 5);
    // 잔 몸통(아래로 둥글게) — 테두리 = 금의 어두운 색(27)
    for (let r = 0; r < 12; r++) { const w = r < 7 ? 9 : 9 - (r - 6) * 2 + (r === 11 ? 1 : 0), yy = y - 35 + r;
      px(x - w - 1, yy, 27, 1, 1); px(x + w + 1, yy, 27, 1, 1); if (r === 11) { px(x - w, yy, 27, w * 2 + 1, 1); continue; }
      for (let dx = -w; dx <= w; dx++) { const u = (dx + w) / (2 * w); px(x + dx, yy, u < 0.22 ? (r < 5 ? 26 : 7) : u < 0.5 ? 7 : u < 0.8 ? 17 : 18); } }
    // 잔 입구(위에서 본 타원): 금 테두리 + 안쪽 그늘
    disc(x, y - 36, 10, 27, 27, 0.32); disc(x, y - 36, 9, 26, 7, 0.3); disc(x, y - 36, 7, 18, 18, 0.28); disc(x + 1, y - 35, 5, 27, 27, 0.25);
    // 손잡이(옆으로 둥근 고리)
    px(x - 14, y - 33, 27, 4, 7); px(x - 13, y - 32, 7, 2, 5); px(x - 13, y - 32, 26, 1, 2); px(x - 12, y - 31, 27, 1, 3);
    px(x + 11, y - 33, 27, 4, 7); px(x + 12, y - 32, 18, 2, 5); px(x + 12, y - 31, 27, 1, 3);
    px(x - 2, y - 28, 26, 5, 1); px(x, y - 30, 26, 1, 5); px(x - 1, y - 29, 26, 3, 3);       // 별 무늬
  }
  function drawTree(o,t=0) {
    const c=makeTree(TREE_SHAPE[o.v]||TREE_SHAPE.green);
    disc(o.x+2,o.y+1,14,SH.tree,SH.tree,.28);
    const x=Math.round(o.x-ox)-c._x,y=Math.round(o.y-oy)-c._y;
    const wind=CFG.livingWorld?Math.round(.66*Math.sin(t*1.85+o.x)):0;
    const h=Math.floor(c.height*.64);
    ctx.drawImage(c,0,0,c.width,h,x+wind,y,c.width,h);
    ctx.drawImage(c,0,h,c.width,c.height-h,x,y+h,c.width,c.height-h);
  }
  // 원소 관문: 무너진 폐허 속 이끼 낀 아치 + 포털(어지럽지 않게: 색 고정 동심원 + 천천히 한 줄 물결만)
  function drawGate(o, t, frame) {
    const x = o.x, y = o.y, ax = x, ay = y - 40, R0 = 24;
    disc(x + 1, y + 3, 30, SH.gate, SH.gate, 0.22);                                         // 그림자(남색)
    const cols = [1, 32, 4, 5, 6, 31];                                                      // 바깥(어둠) → 안(빛)
    for (let k = 0; k < cols.length; k++) { const rr = 1 - k / 6.5; disc(x, y - 20, 15 * rr, cols[k], cols[k], 1.45); }
    const wv = (t * 0.5) % 1; ring(x, y - 20, 13 * (1 - wv) + 1, 12, 1.45, 1);              // 안쪽으로 천천히 빨려드는 점선 한 줄
    for (let i = 0; i < 3; i++) { const a = t * 0.8 + i * 2.09, r = 9; px(x + Math.cos(a) * r, y - 20 + Math.sin(a) * r * 1.4, 31, 2, 2); }
    const pillar = (x0, top, broken) => {
      px(x0 - 1, top - 1, 34, 12, y - top + 2);
      for (let yy = top; yy < y; yy += 6) { px(x0, yy, 14, 10, 5); px(x0, yy, 13, 10, 1); px(x0, yy, 13, 1, 5); px(x0, yy + 5, 15, 10, 1); px(x0 + 8, yy + 1, 15, 2, 4); px(x0 + (yy % 12 ? 5 : 2), yy, 15, 1, 5); }
      if (broken) { px(x0, top - 2, 14, 4, 2); px(x0 + 6, top - 1, 14, 3, 1); px(x0 - 1, top - 3, 1, 5, 1); }
      px(x0, top, 22, 10, 1); px(x0 + 2, top - 1, 21, 4, 1);                                                          // 이끼(연두)
    };
    pillar(x - 30, ay + 2, false); pillar(x + 20, ay + 14, true);
    for (let i = 0; i <= 9; i++) {
      const a = Math.PI + i / 9 * Math.PI; if (i >= 7) continue;
      const bx = ax + Math.cos(a) * R0, by = ay + 4 + Math.sin(a) * R0 * 0.9;
      px(bx - 3, by - 3, 34, 7, 7); px(bx - 2, by - 2, 14, 5, 5); px(bx - 2, by - 2, 13, 5, 1); px(bx + 2, by - 1, 15, 1, 4);
      if (i % 2 === 0) { px(bx - 2, by - 3, 22, 4, 1); px(bx - 1, by - 4, 21, 2, 1); }
      if (i === 2 || i === 4) for (let v = 0; v < 6 + i; v++) px(bx + (v % 3 === 2 ? 1 : 0), by + 3 + v, v % 4 ? 23 : 22);   // 늘어진 덩굴
    }
    [[x + 30, y - 2], [x + 36, y + 1], [x + 25, y + 3], [x - 38, y + 2], [x + 8, y + 6]].forEach(([bx, by], i) => { px(bx - 3, by - 2, 34, 6 - (i % 2), 4); px(bx - 2, by - 1, 14, 4 - (i % 2), 2); px(bx - 2, by - 1, 13, 2, 1); });
    glow(x, y - 18, 30, 5, 0.1 + 0.03 * Math.sin(t * 1.2)); glow(x, y + 2, 22, 6, 0.07);                         // 포털 빛이 바닥과 기둥을 은은하게
    if (st.emitFrame && frame % 16 === 0) burst(x + rnd(-8, 8), y - 6, 1, [31, 12], 6, 1.1, -12);                                     // 떠오르는 빛(드물게)
  }
  // 공명 제단(판 밖 성장): 돌 받침 위 초록 점액 덩어리가 출렁 + 젤리 방울이 떠오름
  function drawAltar(o, t, frame) {
    const x = o.x, y = o.y, b = Math.round(Math.sin(t * 3) * 1), [sl, sm, sd] = SKINS.base.idx;
    disc(x + 1, y + 2, 18, SH.altar, SH.altar, 0.3);                                         // 그림자(초록)
    px(x - 13, y - 8, 34, 26, 10); px(x - 12, y - 7, 14, 24, 8); px(x - 12, y - 7, 13, 24, 1); px(x - 12, y, 15, 24, 1); px(x + 9, y - 6, 15, 3, 6);   // 돌 받침
    px(x - 8, y - 4, sd, 2, 2); px(x - 1, y - 5, sd, 2, 3); px(x + 5, y - 4, sd, 2, 2);                                // 점액 새김(초록)
    px(x - 10, y - 12, 34, 20, 4); px(x - 9, y - 11, 13, 18, 1); px(x - 9, y - 10, 14, 18, 2); px(x + 6, y - 10, 15, 3, 2);   // 윗단
    glow(x, y - 16, 22, sl, 0.1 + 0.04 * Math.sin(t * 2));                                  // 점액이 내는 초록빛
    disc(x, y - 20 + b, 11, 24, 24, 0.8); disc(x, y - 20 + b, 10, sm, sd, 0.78); disc(x - 3, y - 23 + b, 4, sl, sl, 0.8);
    px(x - 4, y - 21 + b, 24, 2, 2); px(x + 2, y - 21 + b, 24, 2, 2); px(x - 1, y - 17 + b, 24, 3, 1);                  // 얼굴
    const k = (t * 0.7) % 1, k2 = (t * 0.7 + 0.5) % 1;
    px(x - 9, y - 30 - Math.round(k * 16), sm, 2, 2); px(x + 8, y - 28 - Math.round(k2 * 16), sl, 2, 2);
  }
  // 교환소: 살짝 위에서 본 나무 포장마차(짐칸 윗면·차양 지붕이 보임) + 손잡이를 잡은 두건 상인 · 등불 간접 조명. 로비에선 움직이지 않음
  function drawCart(o, t, frame, s) {
    const x = o.x, y = o.y, lb = 0.5 + 0.5 * Math.sin(t * 1.3);
    disc(x - 2, y + 2, 28, SH.cart, SH.cart, 0.24);                                           // 그림자(나무 그늘)
    glow(x + 4, y - 18, 30, 7, 0.08 + 0.04 * lb);                                             // 등불이 비추는 따뜻한 빛(은은하게 숨쉬듯)
    px(x - 33, y - 12, 30, 17, 3); px(x - 32, y - 11, 28, 15, 1);                              // 손잡이(앞쪽 왼편)
    // 짐칸: 윗면(빛, 판자 줄) + 앞면(그늘) · 테두리 = 나무의 어두운 색
    px(x - 18, y - 22, 30, 36, 17); px(x - 17, y - 21, 28, 34, 8); px(x - 17, y - 19, 29, 34, 1); px(x - 17, y - 16, 29, 34, 1);
    px(x - 17, y - 13, 29, 34, 6); px(x - 17, y - 13, 28, 34, 1); px(x - 17, y - 8, 30, 34, 1); px(x + 14, y - 12, 30, 3, 5);
    // 짐: 상자(윗면 보임) · 모자 상자 · 마나석
    px(x - 14, y - 26, 30, 9, 7); px(x - 13, y - 25, 28, 7, 2); px(x - 13, y - 23, 29, 7, 3); px(x - 10, y - 23, 30, 1, 3);
    px(x - 3, y - 25, 2, 7, 6); px(x - 2, y - 24, 3, 5, 2); px(x - 2, y - 22, 2, 5, 2); px(x - 2, y - 24, 12, 2, 1);
    spr("manaS", x + 6, y - 28); spr("manaS", x + 10, y - 26);
    // 바퀴: 앞쪽 양 모서리(비스듬히 보여 세로로 긴 타원)
    for (const wx of [x - 13, x + 11]) { disc(wx, y - 3, 4, 30, 30, 1.4); disc(wx, y - 3, 3, 29, 29, 1.4); px(wx - 1, y - 6, 30, 2, 6); px(wx - 1, y - 4, 28, 1, 2); }
    // 기둥(짐칸 뒤 모서리 → 차양)
    px(x - 16, y - 38, 30, 3, 17); px(x - 15, y - 37, 29, 1, 15); px(x + 13, y - 38, 30, 3, 17); px(x + 14, y - 37, 29, 1, 15);
    // 차양 지붕(위에서 보임): 뒤가 좁고 앞이 넓은 줄무늬 사다리꼴 + 앞단 물결
    for (let r = 0; r < 9; r++) { const yy = y - 46 + r, half = 16 + Math.round(r * 0.6), L = x - half;
      px(L - 1, yy, 2, 1, 1); px(x + half, yy, 2, 1, 1);
      for (let dx = 0; dx < half * 2; dx++) { const band = Math.floor((dx / (half * 2)) * 6); px(L + dx, yy, r === 0 ? (band % 2 ? 13 : 2) : band % 2 ? 12 : 3); } }
    px(x - 17, y - 47, 2, 34, 1);                                                               // 지붕 뒤 테두리
    for (let i = 0; i < 6; i++) { const L = x - 21 + i * 7; px(L, y - 37, i % 2 ? 13 : 2, 7, 1); px(L + 1, y - 36, i % 2 ? 13 : 2, 5, 1); }   // 앞단 물결(그늘색)
    // 등불(앞단 오른쪽에 매달림)
    px(x + 18, y - 36, 30, 1, 2); px(x + 17, y - 34, 27, 3, 4); px(x + 18, y - 33, lb > 0.5 ? 26 : 7, 1, 2);
    // 상인(두건 망토): 위에서 보여 두건 윗면이 둥글게
    disc(x - 27, y - 14, 4, 30, 30, 0.9); disc(x - 27, y - 14, 3, 29, 28, 0.9);
    px(x - 31, y - 12, 30, 9, 13); px(x - 30, y - 11, 29, 7, 11); px(x - 30, y - 11, 28, 1, 7);
    px(x - 29, y - 10, 12, 5, 3); px(x - 28, y - 9, 30, 1, 2); px(x - 26, y - 9, 30, 1, 2);    // 얼굴·눈(2도트)
    px(x - 30, y, 30, 2, 1); px(x - 26, y, 30, 2, 1);
    if (s.flags && s.flags.shop) bang(x + 26, y - 40 + ((frame >> 4) % 2), frame);
  }
  // (0.7) 슬라임 연구소: 지푸라기 둥지 + 시작 슬라임 알 4개(고른 알은 살짝 흔들리며 빛남) · 정적인 둥지는 스프라이트로 구움
  function drawHatchery(o, t, frame, s) {
    const x = o.x, y = o.y, keys = Object.keys(SPECIES), sel = (s && s.species) || "base";
    blit(baked("nest", 52, 30, 26, 18, () => {
      disc(1, 3, 22, 30, 30, 0.4);                                                               // 그림자(나무 그늘)
      disc(0, 1, 20, 30, 30, 0.42); disc(0, 0, 19, 29, 29, 0.4); disc(-3, -2, 12, 28, 28, 0.32);  // 둥지 테(외곽선 30 · 몸 29 · 빛 28)
      disc(0, -1, 14, 30, 30, 0.34); disc(0, -1, 13, 27, 27, 0.3);                              // 안쪽 오목
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, sx = Math.round(Math.cos(a) * 18), sy = Math.round(Math.sin(a) * 7.5); px(sx - 2, sy, i % 2 ? 28 : 7, 4, 1); px(sx - 1, sy + 1, 30, 3, 1); }   // 지푸라기 결(2도트+)
    }), x, y);
    keys.forEach((k, i) => {
      const E = SPECIES[k].egg, ex = x - 12 + i * 8, on = k === sel, wob = on ? Math.round(Math.sin(t * 6) * 1) : 0, ey = y - 6 - (i % 2) + (on ? -1 : 0);
      px(ex - 2 + wob, ey - 6, 1, 5, 1); px(ex - 3 + wob, ey - 5, 1, 7, 5); px(ex - 2 + wob, ey, 1, 5, 1);     // 외곽선
      px(ex - 2 + wob, ey - 5, E[0], 5, 5); px(ex + 1 + wob, ey - 3, E[1], 1, 3); px(ex - 1 + wob, ey - 2, E[1], 3, 1); px(ex - 2 + wob, ey - 5, 12, 2, 2);   // 몸 · 그늘 · 빛(왼쪽 위)
    });
    const i = keys.indexOf(sel); if (i >= 0) glow(x - 12 + i * 8, y - 9, 8, SPECIES[sel].egg[0], 0.12 + 0.05 * Math.sin(t * 3));
  }
  // (0.9) 로비 시설 PNG(CFG.pngLobby): 4프레임 색 물결(포털 소용돌이·연못 일렁임·불빛·트로피 반짝임) + 코드 연출(반짝이·거품·불꽃·물결 고리). 발밑 = o.y
  const lobPng = (o, t, frame, fx) => { const M = PNG_LOBBY[o.id], f = Math.floor(t * 6) % 4; spr(`lob_${o.id}${f}`, o.x - (M.w >> 1), o.y - M.h + 4); fx && fx(o.x, o.y, M, t, frame); };
  const tw = (x, y, c, on) => { if (!on) return; px(x, y - 1, c, 1, 3); px(x - 1, y, c, 3, 1); };   // 십자 반짝이(3도트)
  const PNGL = {
    gate: (o, t, frame) => lobPng(o, t, frame, (x, y, M) => { glow(x, y - 26, 20, 5, 0.1 + 0.04 * Math.sin(t * 2.4)); for (let i = 0; i < 3; i++) tw(x - 22 + i * 21, y - M.h + 2 + ((i * 7 + (frame >> 3)) % 6), 12, ((frame >> 3) + i * 3) % 7 < 3); }),
    pond: (o, t, frame, s) => lobPng(o, t, frame, (x, y) => { const k = (t * 0.6) % 1; ring(x - 2, y - 16, 4 + k * 16, 12, 0.35, 1 - (k > 0.7)); if (s.flags && s.flags.pond) bang(x, y - 40 + ((frame >> 4) % 2), frame); }),
    hatch: (o, t, frame, s) => lobPng(o, t, frame, (x, y, M) => { for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; px(x - 6 + i * 6, y - 22 - k * 14, k > 0.8 ? 12 : 8, 1, 1); }
      const keys = Object.keys(SPECIES), sel = (s && s.species) || "base"; keys.forEach((k, i) => { const E = SPECIES[k].egg, ex = x - 22 + i * 6, on = k === sel, ey = y + 2 - (on ? 1 + Math.round(Math.abs(Math.sin(t * 6))) : 0);   // 고른 시작 슬라임 알이 통통
        px(ex - 1, ey - 5, 1, 4, 1); px(ex - 2, ey - 4, 1, 6, 4); px(ex - 1, ey, 1, 4, 1); px(ex - 1, ey - 4, E[0], 4, 4); px(ex + 1, ey - 2, E[1], 1, 2); px(ex - 1, ey - 4, 12, 1, 1); }); void M; }),
    hall: (o, t, frame, s) => lobPng(o, t, frame, (x, y, M) => { const H = (s.flags && s.flags.honors) || []; glow(x, y - M.h + 8, 12, 7, 0.08 + 0.03 * Math.sin(t * 1.6));
      HONOR_IDS.forEach((id, i) => { const c = H.includes(id) ? (HONOR_COL[id] || [7])[0] : 11; px(x - 7 + i * 6, y - 2, 1, 4, 3); px(x - 6 + i * 6, y - 1, c, 2, 1); });   // 받침 앞 보석 3개 = 얻은 명예
      if (s.flags && s.flags.hall) bang(x + 20, y - M.h + 6 + ((frame >> 4) % 2), frame); }),
    altar: (o, t, frame) => lobPng(o, t, frame, (x, y, M) => { glow(x, y - 26, 14, 8, 0.12 + 0.05 * Math.sin(t * 3));
      for (const sx of [-17, 17]) { const fl = (frame >> 2) % 3; px(x + sx - 1, y - 14 - fl, 7, 2, 2 + fl); px(x + sx - 1, y - 12, 3, 3, 2); px(x + sx, y - 15 - fl, 12, 1, 1); }   // 양옆 불꽃(왼쪽 위 빛)
      tw(x, y - M.h + 2 + ((frame >> 4) % 2), 8, (frame >> 3) % 4 < 2); }),
    cart: (o, t, frame, s) => lobPng(o, t, frame, (x, y, M) => { glow(x - 22, y - 26, 8, 7, 0.12 + 0.06 * Math.sin(t * 7)); if (s.flags && s.flags.shop) bang(x + 26, y - M.h + 6 + ((frame >> 4) % 2), frame); }),
  };
  const LOBJ_NEW=Object.fromEntries(["gate","hall","altar","cart","pond","hatch"].map(id=>[id,(o)=>spr("sanct_"+id,o.x-24,o.y-43)]));
  const LOBJ_OLD = CFG.pngLobby ? { ...PNGL, tree: drawTree } : { gate: drawGate, pond: drawPond, hall: drawHall, altar: drawAltar, tree: drawTree, cart: drawCart, hatch: drawHatchery };
  const LOBJ_FOREST=Object.fromEntries(["gate","hall","altar","cart","pond","hatch","forestDeco"].map(id=>[id,(o,t,frame,s)=>{
    const key="forest_"+(o.art||id),r=R[key];
    if(!r)return LOBJ_OLD[id]?.(o,t,frame,s);
    const f=id==="forestDeco"?0:Math.floor(t*(id==="pond"?8:6))%8;
    const anim=f?key+"_anim"+f:key;
    spr(R[anim]?anim:key,o.x-(r.w>>1),o.y-r.h+3);
    if(CFG.livingWorld){
      if(id==="hall"||id==="gate"){
        for(const side of [-1,1]){
          const u=(t*1.15+(side>0?.4:0))%1;
          const x=o.x+side*(id==="hall"?24:23)+Math.round(Math.sin(u*6));
          const y=o.y-(id==="hall"?43:44)-Math.floor(u*8);
          if(u<.78&&(id==="hall"||side<0))px(x,y,u<.4?26:17,1,2);
        }
      }else if(id==="pond"){
        for(let i=0;i<3;i++)px(o.x+3+i*2,o.y-37+Math.floor((t*1.65+i*.38)%1*14),i===1?12:31,1,3);
      }else if(id==="hatch"){
        px(o.x+3+Math.round(Math.sin(t*2)),o.y-53,8,3,1);
      }
    }
    if(id!=="forestDeco"&&s.flags?.[id==="cart"?"shop":id])bang(o.x+r.w/2-6,o.y-r.h+3,frame);
  }]));
  const LOBJ=CFG.forestLobby?LOBJ_FOREST:CFG.legacyLobby?{...LOBJ_OLD,...Object.fromEntries(["gate","hall","altar","cart","pond","hatch"].map(id=>[id,LOBJ_FOREST[id]]))}:LOBJ_NEW;
  function buildForestLobby(L){
    const back=document.createElement("canvas"),front=document.createElement("canvas");
    back.width=front.width=L.w+LM*2;back.height=front.height=L.h+LM*2;
    const g=back.getContext("2d");g.imageSmoothingEnabled=false;
    const draw=(id,x,y)=>{const r=R[id];g.drawImage(img,r.x,r.y,r.w,r.h,x,y,r.w,r.h);};
    for(let y=LM-32*Math.ceil(LM/32);y<back.height;y+=32)for(let x=LM-32*Math.ceil(LM/32);x<back.width;x+=32)draw("isle_ocean_00",x,y);
    if(L.forest==="meadow"){
      g.fillStyle="#245b3e";g.fillRect(0,0,back.width,back.height);g.fillStyle="#96c94e";g.fillRect(LM,LM,L.w,L.h);
      const meadow=new Image();meadow.onload=()=>g.drawImage(meadow,LM,LM,L.w,L.h);meadow.src=MEADOW_BG;
      return {back,front};
    }
    const M=FOREST_LOBBY_MAPS[L.forest];
    M.tiles.forEach((layers,i)=>layers.forEach(id=>draw(id,LM+(i%M.w)*32,LM+Math.floor(i/M.w)*32)));
    return {back,front};
  }
  const poolColors=Object.fromEntries(Object.entries(ELEMENTS).map(([id,E])=>[id,E.pal.slice(2,4)]));
  const poolPal=(s,q)=>{
    const boss=BOSS_DEFS[q.bossKind||q.kind]?.affinity||(q.bossPool&&q.affinity);
    if(ELEMENTS[boss])return poolColors[boss];
    const id=q.affinity||({red:"fire",blue:"water",yellow:"grass"})[q.col];
    return s.el&&ELEMENTS[id]?poolColors[id]:(GOO.colors[q.col]||GOO.colors.red).pal;
  };
  const HONOR_COL = Object.fromEntries((META.honors || []).map(H => [H.id, H.col]));
  const st = { anims: [], knights: [], cam: null, face: "", globMarks: [], parts: [], gooT: 0, goo: [], ghosts: [], rings: [], sucks: [], deaths: [], red: 0,
    oreFx: new Map(), q: sp(), u: sp(), hop: 0, moveT: 0, lastHopSign: 1, ghostN: 0, en: new Map(), vw: 320, vh: 180, lift: 0 };
  const oreJ = id => { let o = st.oreFx.get(id); if (!o) st.oreFx.set(id, o = { shake: 0, flash: 0, nx: 0 }); return o; };
  const enJ = id => { let o = st.en.get(id); if (!o) st.en.set(id, o = { q: sp(), chip: 1, chipT: 0, shake: 0, flash: 0 }); return o; };
  const burst = (x, y, n, cols, spd, life, grav = 0, up = 0, size = 0) => {
    if (hooks.lowFx?.()) n = Math.ceil(n * 0.45);                       // (0.91) 저사양: 파티클 수 절반 이하
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * rnd(0.35, 1);
      st.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life: life * rnd(0.6, 1), c: cols[i % cols.length], g: grav, z: size || (Math.random() < 0.25 ? 2 : 1) });
    }
    const PM = hooks.lowFx?.() ? 140 : 260; if (st.parts.length > PM) st.parts.splice(0, st.parts.length - PM);   // 파티클 상한(저사양 자동 축소)
  };
  // ── 기술 연출(5단계 트리): 바닥 효과 · 적 상태 · 순간 이펙트 ──
  const lineFx = (x0, y0, x1, y1, c, w = 2, step = 3) => { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, d / step | 0); for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n - (w >> 1), y0 + (y1 - y0) * i / n - (w >> 1), c, w, w); };
  function groundFx(s, frame) {
    for (const k of s.cracks || []) {                                   // 균열: 지그재그 금(2도트) · 사라질 때 깜빡
      if (k.t < 0.2 && (frame >> 1) % 2) continue;
      const n = 6, j = (k.x * 3 + k.y) | 0; let lx = k.x, ly = k.y;
      for (let i = 1; i <= n; i++) { const u = k.len * i / n, w = ((j + i * 7) % 5 - 2) * 1.2, x = k.x + k.ux * u - k.uy * w, y = k.y + k.uy * u + k.ux * w * 0.75; lineFx(lx, ly, x, y, i < 3 ? 1 : 34, 2, 2); lx = x; ly = y; }
    }
    if (s.quake) { const q = s.quake; ring(q.x, q.y, q.r, 15, 0.75, 1); if (st.emitFrame && frame % 3 === 0) { const a = Math.random() * 6.283, d = Math.random() * q.r; burst(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d * 0.75, 2, [15, 14], 30, 0.3, 80, 20, 2); } }
    if (s.doom) { const w = s.doom; ring(w.x, w.y, w.r, 12, 0.75); ring(w.x, w.y, w.r - 2, 7, 0.75); ring(w.x, w.y, w.r - 4, 15, 0.75, 1); }   // 종말의 심판: 퍼지는 충격파 띠
    for (const b of s.qbooms || []) if ((frame >> 1) % 2) ring(b.x, b.y, 4, 7, 0.75, 1);
    for (const b of s.gbombs || []) {                                   // 시한 점액 폭탄: 부풀어 오르며 맥동, 터지기 직전 하얗게 깜빡
      const k = 1 - b.t / b.fuse, r = 4 + Math.round(k * 3 + Math.sin(k * 30) * 0.8), hot = b.t < 0.35 && (frame >> 1) % 2;
      disc(b.x + 1, b.y + 2, r, 23, 23, 0.4); disc(b.x, b.y - 1, r, hot ? 12 : 9, 1, 0.8); if (!hot) px(b.x - 2, b.y - r * 0.6 - 1, 8, 2, 2);
      if (k > 0.3) ring(b.x, b.y, SKILLS.glob.base.r * (0.9 + 0.1 * Math.sin(k * 20)), hot ? 12 : 8, 0.6, 1);
    }
    for (const q of s.seeks || []) { disc(q.x, q.y, 3, 9, 1, 0.9); px(q.x - q.vx * 0.06 - 1, q.y - q.vy * 0.06 - 1, 8, 2, 2); }
    for (const h of s.holes || []) {                                    // 블랙홀: 짙은 중심 + 빨려드는 나선 점
      const H = SKILLS.glob.base.hole, k = h.t / H.t; disc(h.x, h.y, 6 + (1 - k) * 4, 10, 1, 0.6); disc(h.x, h.y, 3, 1, 1, 0.6);
      for (let i = 0; i < 14; i++) { const u = ((s.t * 1.3 + i / 14) % 1), a = i * 2.4 - s.t * 7, r = H.r * (1 - u); px(h.x + Math.cos(a) * r - 1, h.y + Math.sin(a) * r * 0.6 - 1, u > 0.7 ? 8 : 9, 2, 2); }
      glow(h.x, h.y, 14, 9, 0.18);
    }
    for (const r of s.rocks || []) { const t = Math.min(1, r.t / r.dur), x = r.sx + (r.tx - r.sx) * t, y = r.sy + (r.ty - r.sy) * t, h = 22 * 4 * t * (1 - t); px(x - 1, y, 34, 3, 1); px(x - 2, y - h - 2, 1, 4, 4); px(x - 1, y - h - 1, 15, 2, 2); }
  }
  function pillar(k, s) {                                               // 천공의 쐐기: 땅에서 솟은 암석 기둥(솟아오름 0.12초)
    const K = SKILLS.slam.base.spike, up = Math.min(1, (K.pin - k.t) / 0.12), h = Math.round(24 * up), x = Math.round(k.e.x || k.x), y = Math.round(k.e.y || k.y) + 3;
    disc(x + 1, y + 1, 6, 34, 34, 0.4);
    px(x - 4, y - h, 1, 9, h); px(x - 3, y - h + 1, 15, 7, h - 1); px(x - 3, y - h + 1, 14, 2, h - 2); px(x + 2, y - h + 3, 34, 1, h - 3);
    px(x - 2, y - h - 2, 1, 5, 2); px(x - 1, y - h - 3, 1, 3, 1); px(x - 1, y - h - 2, 14, 3, 2);
    if (k.t < 0.4 && (frameN >> 1) % 2) px(x - 3, y - h + 1, 12, 7, 2);
  }
  let frameN = 0;
  function enStatus(e, K, lift, frame) {
    frameN = frame;
    const R0 = K.r * (K.scale || 1);                                  // 먼저 선언(진화 경고·진화 표시가 아래 선언보다 먼저 써서 'R0 초기화 전 접근' 오류 → 화면 멈춤)
    if (e.evo > 0 && !e.evolved) { const P = (GOO.colors[e.evoCol] || GOO.colors.red).pal, warn = e.evo >= CFG.evo.warn;   // 진화 게이지(점) · 직전엔 깜빡이는 고리
      for (let i = 0; i < CFG.evo.need; i++) px(e.x - CFG.evo.need + i * 2, e.y + 4, i < e.evo ? P[0] : 1, 2, 1);
      if (warn && (frame >> 2) % 2) ring(e.x, e.y - 3 - lift, R0 + 4, P[0], 0.8, 1); }
    // (0.902) 진화한 적: 왕관 표시 없음(몸집 1.5배로 구분)
    const top = e.y - R0 * 2 - lift;
    if (e.goopT > 0 || e.inf) { const dy = (frame + e.id * 7) % 24; px(e.x - R0 + 1, e.y - R0 - lift, 9, 3, 2); if (dy < 16) px(e.x + R0 - 3, e.y - R0 + 2 + (dy >> 2) - lift, e.inf ? 8 : 9, 2, 2); }   // 점액이 묻어 흘러내림
    if (st.emitFrame && e.inf && (frame + e.id) % 10 === 0) burst(e.x + rnd(-R0, R0), e.y - lift, 1, [8, 9], 15, 0.4, 120);
    if (e.fuseT > 0 && e.fuseT < 1.2 && (frame >> 2) % 2) ring(e.x, e.y - 2 - lift, R0 + 3, e.fuseT < 0.5 ? 12 : 8, 0.8, 1);   // 곧 터짐
    if (e.cond > 0) for (let i = 0; i < e.cond; i++) px(e.x - 5 + i * 2, top - 3, 9, 1, 2);
    if (e.encT > 0) { const k = e.encT / SKILLS.shot.base.cond.hold, r = Math.round((R0 + 6) * (0.55 + 0.45 * k)); disc(e.x, e.y - 3 - lift, r, 9, 10, 0.95, true); px(e.x - r * 0.5, e.y - 3 - r * 0.6 - lift, 12, 2, 2); }   // 점액 구체에 갇힘 → 압축
    if (e.acidT > 0) { if ((frame + e.id * 3) % 14 < 3) px(e.x + rnd(-R0, R0) - 1, e.y - R0 - lift, 6, 2, 2); if (e.melt) for (let i = 0; i < e.melt; i++) px(e.x - 6 + i * 2, top - 6, 6, 1, 2); }
  }
  function fxEvent(e, s) {
    const p = s.p, r = e.r || 12, ring2 = (c1, c2) => st.rings.push({ x: e.x, y: e.y, r: 3, max: r, life: 0.28, c: c1 }, { x: e.x, y: e.y, r: 2, max: r * 0.6, life: 0.34, c: c2 });
    switch (e.k) {
      case "awRed": ring2(3, 2); burst(e.x, e.y, 10, [3, 2, 12], 90, 0.35, 140, 16, 2); break;   // (0.5) 각성 이펙트
      case "awFreeze": st.rings.push({ x: e.x, y: e.y - 3, r: 12, max: 3, life: 0.25, c: 5 }); burst(e.x, e.y - 3, 8, [5, 4, 12], 50, 0.35, 60, 10, 2); break;
      case "awZap": for (let i = 1; i <= 5; i++) burst(e.sx + (e.x - e.sx) * i / 5 + rnd(-2, 2), e.sy + (e.y - e.sy) * i / 5 - 4 + rnd(-2, 2), 1, [17, 18], 8, 0.18); burst(e.x, e.y - 3, 5, [17, 18, 12], 60, 0.25); break;
      case "goopHit": burst(e.x, e.y, 7, [8, 9, 10], 70, 0.35, 140, 20, 2); st.rings.push({ x: e.x, y: e.y, r: 2, max: 8, life: 0.18, c: 8 }); break;
      case "pop": case "blobPop": ring2(8, 12); burst(e.x, e.y, 12, [8, 9, 10, 12], 100, 0.4, 140, 20, 2); break;
      case "infBoom": ring2(9, 8); burst(e.x, e.y, 18, [8, 9, 10], 120, 0.5, 160, 30, 2); break;
      case "giantGoo": case "holeBoom": ring2(9, 12); st.rings.push({ x: e.x, y: e.y, r: 6, max: r * 1.2, life: 0.5, c: 8 }); burst(e.x, e.y, 40, [8, 9, 10, 12], 180, 0.7, 160, 40, 2); break;
      case "giantAcid": ring2(6, 12); st.rings.push({ x: e.x, y: e.y, r: 6, max: r * 1.2, life: 0.5, c: 5 }); burst(e.x, e.y, 40, [6, 5, 10, 12], 180, 0.7, 160, 40, 2); break;
      case "goopFly": case "acidSpread": { const c0 = e.k === "goopFly" ? 9 : 6; for (let i = 1; i <= 4; i++) burst(e.sx + (e.x - e.sx) * i / 4, e.sy + (e.y - e.sy) * i / 4 - Math.sin(i / 4 * Math.PI) * 8, 1, [c0], 10, 0.25); break; }
      case "infect": burst(e.x, e.y - 3, 4, [8, 9], 30, 0.4, -20); break;
      case "encase": st.rings.push({ x: e.x, y: e.y - 3, r: 14, max: 3, life: 0.25, c: 9 }); burst(e.x, e.y, 8, [8, 9, 12], 60, 0.3); break;
      case "condBoom": st.rings.push({ x: e.x, y: e.y - 3, r: r, max: 2, life: 0.2, c: 9 }); ring2(12, 9); burst(e.x, e.y, 24, [8, 9, 10, 12], 150, 0.5, 120, 20, 2); break;
      case "acidSplat": burst(e.x, e.y, 6, [6, 10, 12], 60, 0.3, 120, 10, 2); break;
      case "acidPop": ring2(6, 12); burst(e.x, e.y, 12, [6, 5, 10], 100, 0.4, 140, 20, 2); break;
      case "melt": ring2(6, 5); st.rings.push({ x: e.x, y: e.y, r: 2, max: 26, life: 0.45, c: 12 }); burst(e.x, e.y, 26, [6, 5, 10, 12], 140, 0.6, 160, 30, 2); break;
      case "crouch": st.q.x = 0.45; st.q.v = 0; burst(p.x, p.y + 3, 4, [13, 12], 25, 0.25); break;
      case "leap": st.u.x = -0.3; burst(p.x, p.y + 3, 8, [13, 12, 15], 60, 0.3, 80, 10); st.rings.push({ x: p.x, y: p.y + 3, r: 3, max: 12, life: 0.2, c: 13 }); break;
      case "rock": burst(e.x, e.y, 6, [15, 14, 1], 70, 0.35, 160, 20, 2); break;
      case "qboom": st.rings.push({ x: e.x, y: e.y, r: 2, max: 11, life: 0.22, c: 7 }); burst(e.x, e.y, 6, [7, 3, 12], 70, 0.3, 120, 20, 2); break;
      case "doom": burst(e.x, e.y, 36, [15, 14, 13, 12, 1], 220, 0.7, 200, 60, 2); st.red = 0; break;
      case "pillar": burst(e.x, e.y, 14, [15, 14, 13, 1], 110, 0.45, 160, 40, 2); break;
      case "pillarPop": case "pillarBreak": ring2(12, 15); burst(e.x, e.y - 6, 26, [15, 14, 1, 12], 170, 0.6, 200, 50, 2); break;
      case "rush": st.rings.push({ x: p.x, y: p.y, r: 4, max: 30, life: 0.3, c: 8 }); break;
      case "miniHit": burst(e.x, e.y, 3, [8, 12], 40, 0.2); break;
      case "miniHurt": burst(e.x, e.y, 3, [3, 12], 30, 0.2); break;
      case "blobBorn": burst(e.x, e.y, 5, [8, 9], 40, 0.3, 80, 10); break;
    }
  }
  const kickDir = (dx, dy, amt) => { st.q.x = amt * (Math.abs(dx) - Math.abs(dy)); st.q.v = 0; };

  // (0.902) PNG 이펙트(CFG.pngFx): 5프레임 스프라이트 애니. 각성 불꽃·빙결·번개, 터짐, 점액 튐, 반짝임
  const FXMAP = { awRed: "fire", awFreeze: "ice", awZap: "bolt", pop: "pop", blobPop: "pop", goopHit: "pop", globLand: "splash", bombLand: "splash", evolve: "spark", upgrade: "spark", perfect: "spark", slotOpen: "spark" };
  const bossFx=[];
  // ── 고대진화: 보스 몸 움직임 ── 그림마다 발 높이가 달라 자세가 바뀔 때 몸이 튀던 문제 → 발끝을 맞춰 그림
  // 걸음 = 움직인 거리만큼만 · 서 있을 때 = 느린 숨쉬기 · 공격 자세 = 대시와 보스 기술에만(연사 중 자세 깜빡임 없음)
  const BFORM = { fire: ["boss1", 0], water: ["bossThief", 1.6], grass: ["boss2", 0] };   // 마지막 값 = 떠다니는 높이(심해아귀)
  const footRow = id => R[id].foot ?? R[id].h - 1;
  function bossFormStep(s, p, dt, spd, dashing) {
    const F = st.bf || (st.bf = { walk: 0, step: 0, lean: 0, face: 1, faceT: 0, cast: 0 });
    F.faceT -= dt; F.cast = Math.max(0, F.cast - dt);
    if (Math.abs(p.fx) > 0.35 && Math.sign(p.fx) !== F.face && F.faceT <= 0) { F.face = Math.sign(p.fx); F.faceT = 0.16; }
    if (!dashing && spd > 10) {
      F.walk += spd * dt / 20;                                         // 20도트마다 한 걸음
      const n = Math.floor(F.walk); if (n !== F.step) { F.step = n; if (n % 2) { hooks.step?.(); burst(p.x - F.face * 4, p.y + 5, 2, [13, 15], 16, 0.22); } }
    } else if (F.walk % 2 > 0.01) F.walk = Math.ceil(F.walk / 2) * 2;     // 멈추면 두 발을 모은 자세로
    F.lean += ((dashing ? 0.07 : 0) - F.lean) * Math.min(1, dt * 11);  // 대시 때만 부드럽게 늘어남(출렁임 없음)
  }
  function drawBossForm(s, p) {
    const el = s.el.id, F = st.bf || { walk: 0, lean: 0, face: 1, cast: 0 }, art = "boss_" + BOSS_FORM.art[el] + "_", pat = BOSS_DEFS[BFORM[el][0]].patterns;
    const moving = F.walk % 2 >= 1, cast = F.cast > 0 ? (F.cast > 0.4 ? 0 : F.cast > 0.14 ? 1 : 2) : -1;
    const id = p.dashT > 0 ? art + pat[0].id + "_1" : cast >= 0 ? art + pat[1].id + "_" + cast : art + "move_" + (moving ? 1 + (Math.floor(F.walk / 2) % 2) : 0);
    const key = R[id] ? id : art + "move_0", r = R[key], k = p.size / BOSS_FORM.size, breath = !moving && cast < 0 && p.dashT <= 0 && Math.sin(s.t * 2.3) > 0.1 ? 1 / r.h : 0, float = BFORM[el][1] ? Math.round(BFORM[el][1] + Math.sin(s.t * 1.9) * BFORM[el][1]) : 0;
    const orb = o => bossShot({ x: o.x, y: o.y, vx: -Math.sin(o.a), vy: Math.cos(o.a), affinity: el, phase: o.i * 2, big: 0.8 }, s.t);
    for (const o of s.bm.orbs || []) if (Math.sin(o.a) < 0) orb(o);      // 뒤로 도는 구체는 몸 뒤에
    squish(key, p.x, p.y + 5 - float, F.face * k * (1 + F.lean), k * (1 - F.lean * 0.6 + breath), -(r.w >> 1), -footRow(key) - 1);
    if (s.hat && R["hat_" + s.hat]) { const h = R["hat_" + s.hat], [hx, hy] = BOSS_FORM.head[el]; squish("hat_" + s.hat, p.x + F.face * hx * k, p.y + 5 - float - hy * k * (1 + breath), F.face * 0.8, 0.8, -(h.w >> 1), -h.h + (HATS[s.hat]?.sink ?? 2)); }
    for (const o of s.bm.orbs || []) if (Math.sin(o.a) >= 0) orb(o);
  }
  function bossStamp(id,x,y,angle,size,anchor=.5){
    const r=R[id];if(!r||!visible(x,y,size))return;
    ctx.save();ctx.translate(Math.round(x-ox),Math.round(y-oy));ctx.rotate(angle);
    ctx.drawImage(img,r.x,r.y,r.w,r.h,-Math.round(anchor*size),-Math.round(size*r.h/r.w/2),size,Math.round(size*r.h/r.w));
    ctx.restore();
  }
  const FXDUR = 0.32;
  function onEvent(e, s) {
    if(e.affinity&&(e.type==="boltEnd"||e.type==="bossLand"||e.type==="bossTele"||e.type==="kill"&&e.boss)){
      const cast=e.type==="bossTele",large=e.type==="kill"||e.type==="bossLand";
      const id="bp_"+e.affinity+"_"+(cast&&!e.ranged?"slash":"impact");
      const angle=e.angle||0,d=cast&&!e.ranged?15:0;
      if(bossFx.length>=24)bossFx.shift();
      bossFx.push({s,id,x:e.x+Math.cos(angle)*d,y:e.y+Math.sin(angle)*d-(large?6:0),angle,size:large?41:cast?24:13,t:0,dur:large?.38:.18});
    }
    const p = s.p;
    if (CFG.pngFx) { const a = FXMAP[e.type === "fx" ? e.k : e.type]; if (a && R[`fx_${a}0`] && st.anims.length < 40) st.anims.push({ id: "fx_" + a, x: e.x ?? p.x, y: (e.y ?? p.y) - (a === "bolt" || a === "fire" || a === "ice" ? 0 : 3), t: 0, bottom: a === "bolt" || a === "fire" || a === "ice" || a === "splash" }); }
    switch (e.type) {
      case "dash": { const K = (SKINS[s.skin] || SKINS.base).idx; kickDir(e.dx, e.dy, J.dashStretch); st.u.x = -0.12; burst(p.x - e.dx * 9*p.size, p.y - 3 - e.dy * 9*p.size, 6, [K[0], K[1], 12], 24, 0.18); break; }   // 돌진 먼지 = 스킨 색
      case "bossUlt": if (st.bf) st.bf.cast = 0.62; break;            // 고대진화: 보스 기술 = 준비 → 분출 → 마무리 자세
      case "dashEnd": { const K = (SKINS[s.skin] || SKINS.base).idx; st.q.x = J.landSquash * 0.7; st.q.v = 0; burst(p.x, p.y + 3, 4, [K[1], K[0]], 25, 0.25); break; }
      // 타격·처치의 파편·흔들림·번쩍임은 JuiceManager(juice.js)가 처리. 여기선 몸 반응만
      case "capture110": {
        st.q.x=.19;st.q.v=-1.4;
        const pal=ELEMENTS[e.element].pal;
        if(JUICE.debris.on)burst(e.x,e.y-4,5,[pal[1],pal[2],12],40,.16);
        break;
      }
      case "impact110": {
        if(!JUICE.debris.on)break;
        const pal=ELEMENTS[e.element].pal;
        for(let i=0;i<8&&st.parts.length<260;i++){
          const side=(i%2?1:-1)*(22+9*i),v=42+(i%4)*13;
          st.parts.push({x:e.x,y:e.y-4,vx:e.dx*v-e.dy*side,vy:e.dy*v+e.dx*side-14,
            life:.14+i*.012,c:pal[i%2?4:1],g:130,z:i<4?2:1});
        }
        break;
      }
      case "strike": {
        if(!JUICE.debris.on)break;
        const pal=ELEMENTS[e.element].pal, n=e.big?7:3;
        for(let i=0;i<n&&st.parts.length<260;i++){
          const side=(i-(n-1)/2)*68/n, forward=(i%3)*16+38;
          st.parts.push({x:e.x-e.dx*3,y:e.y-5-e.dy*3,vx:e.dx*forward-e.dy*side,vy:e.dy*forward+e.dx*side-18,
            life:e.big?.21:.14,c:i%2?pal[2]:12,g:115,z:e.big&&i%2?2:1});
        }
        break;
      }
      case "turn":
        st.q.x=.13*(Math.abs(e.dx)-Math.abs(e.dy));
        st.q.v=-st.q.x*7;
        burst(p.x+e.dx*5,p.y+3+e.dy*4,3,[12,SKINS[s.skin]?.idx[1]||6],19,.14);
        break;
      case "hit": if (e.counter) burst(e.x, e.y, 8, [6, 12], 110, 0.25); st.q.x = -0.25; st.q.v = 0; break;
      case "aura113": st.rings.push({ x: e.x, y: e.y - 3, r: 6, max: e.r, life: 0.35, c: ELEMENTS.fire.pal[2] }); break;   // (1.13) 불꽃 오라
      case "veil113": st.rings.push({ x: e.x, y: e.y - 4, r: 4, max: 14, life: 0.4, c: ELEMENTS.water.pal[1] }); break;
      case "bloom113": burst(e.x, e.y - 4, 8, ELEMENTS.grass.pal.slice(1, 3), 90, 0.3); break;
      case "dmg": { const o = enJ(e.id); o.q.x = Math.max(o.q.x, e.src === "pool" || e.src === "aura" || e.src === "burn" ? 0.08 : 0.4); o.shake = 0.18; o.chipT = 0.35; break; }
      case "knight": st.knights.push({ x: e.x, y: e.y, a: e.a, t: 0 }); break;
      case "poof": burst(e.x, e.y - 2, 6, [12, 13, 15], 30, 0.45, 0, 10); break;
      case "kill": st.en.delete(e.id); if (e.eaten) { st.sucks.push({ x: e.x, y: e.y, t: 0, kind: e.kind, col: e.col }); st.u.v += J.gulp; }
        else if (!e.boss) st.deaths.push({ x: e.x, y: e.y, t: 0, kind:e.kind,col:e.col,id:e.id,evolved:e.evolved,eliteSpawn:e.eliteSpawn,minion:e.minion,fieldScale:e.fieldScale,affinity:e.affinity,sz:(e.size||1)*(ENEMIES[e.kind].scale||1) }); break;   // 사망: 흰 번쩍 → 옆으로 퍼지며 납작
      case "hopLand": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r, life: 0.3, c: 3 }); burst(e.x, e.y + 2, 8, [13, 12], 60, 0.3, 80, 10); break;
      case "shroomBoom": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r + 4, life: 0.35, c: 7 }); burst(e.x, e.y, 18, [3, 7, 12], 120, 0.45, 80, 20); break;
      case "bossPhase": st.rings.push({ x: e.x, y: e.y - 6, r: 6, max: 60, life: 0.6, c: 3 }); st.rings.push({ x: e.x, y: e.y - 6, r: 2, max: 40, life: 0.5, c: 12 }); burst(e.x, e.y - 6, 30, [3, 2, 12], 150, 0.6, 60, 20); st.red = 0.25; break;
      case "bump": st.q.x = 0.25; st.q.v = 0; break;
      case "absorb": { const P = poolPal(s,e); st.rings.push({ x: e.x, y: e.y + 2, r: 7, max: 2, life: 0.2, c: P[0] }); burst(p.x, p.y - 2, 5, P, 40, 0.35, -40); st.u.v += 4; break; }
      case "gooOn": { const P = (GOO.colors[e.col] || GOO.colors.red).pal; st.rings.push({ x: p.x, y: p.y - 2, r: 4, max: 22, life: 0.4, c: P[0] }); burst(p.x, p.y, 12, P, 80, 0.5, 60, 10); st.u.v += 10; break; }
      case "bossLand": if(e.affinity)break; st.rings.push({ x: e.x, y: e.y, r: 6, max: 48, life: 0.5, c: 12 }); burst(e.x, e.y, 30, [13, 12, 11], 140, 0.6, 120, 30); break;
      case "bossSlam": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r + 6, life: 0.35, c: 3 }); burst(e.x, e.y, 20, [3, 2, 12], 120, 0.5, 120, 30); break;
      case "bossSummon": burst(e.x, e.y, 16, [13, 14, 12], 90, 0.5); break;
      case "prism": { const P = (GOO.colors[e.col] || GOO.colors.red).pal; st.rings.push({ x: e.x, y: e.y - 6, r: 6, max: 44, life: 0.5, c: P[0] }); burst(e.x, e.y - 6, 24, P, 120, 0.6, 100, 20); break; }
      case "spit": st.q.x = -0.35 * (Math.abs(e.dx) - Math.abs(e.dy)); st.q.v = 0; st.u.x = 0.2; break;
      case "spitLand": { const P = (GOO.colors[e.col] || GOO.colors.red).pal; st.rings.push({ x: e.x, y: e.y, r: 3, max: 16, life: 0.25, c: P[0] }); burst(e.x, e.y, 10, P, 80, 0.35, 120, 20, 2); break; }
      case "devour": st.u.x = 0.25; st.u.v = 0; st.rings.push({ x: e.x, y: e.y, r: 10, max: 2, life: 0.18, c: 8 });
        if (e.lunge) { st.q.x = 0.4; st.q.v = 0; st.rings.push({ x: e.x, y: e.y, r: 4, max: (SK.devour.area.r * 0.8) | 0, life: 0.22, c: 3 }); } break;
      case "wave": st.rings.push({ x: e.x, y: e.y, r: 3, max: e.r, life: 0.25, c: 12 }); burst(e.x, e.y + 3, 8, [13, 12], 60, 0.3); break;
      case "shoot": st.q.x = (e.counter110?-.30:e.big?-.24:-.15) * (Math.abs(e.dx) - Math.abs(e.dy)); st.q.v = 0; burst(p.x + e.dx * 7, p.y + e.dy * 7,e.big?5:2,CFG.combat109&&s.el?ELEMENTS[s.el.id].pal:[8,9],e.big?52:30,.15);break;
      case "boom": st.rings.push({ x: e.x, y: e.y, r: 2, max: 12, life: 0.2, c: 8 }); burst(e.x, e.y, 6, [9, 8], 50, 0.25); break;
      case "bombLand": st.rings.push({ x: e.x, y: e.y, r: 3, max: e.big ? 22 : 16, life: 0.25, c: 6 }); burst(e.x, e.y, 10, [6, 5, 12], 70, 0.35, 120, 20); break;
      case "slam": if (e.r) { st.q.x = 0.5; st.q.v = 0; st.rings.push({ x: e.x, y: e.y + 2, r: 4, max: e.r, life: 0.3, c: 12 }, { x: e.x, y: e.y + 2, r: 3, max: e.r * 0.7, life: 0.35, c: 15 }); burst(e.x, e.y + 4, e.big ? 22 : 14, [15, 14, 13, 1], 110, 0.45, 160, 30, 2); break; }
        st.rings.push({ x: e.x, y: e.y, r: 4, max: 26, life: 0.3, c: 12 }); burst(e.x, e.y + 6, 12, [13, 14], 80, 0.35); break;
      case "fx": fxEvent(e, s); break;
      case "evoSip": { const P = (GOO.colors[e.col] || GOO.colors.red).pal; burst(e.x, e.y, 6, P, 40, 0.35, -40); st.rings.push({ x: e.x, y: e.y + 2, r: 6, max: 1, life: 0.2, c: P[0] }); break; }
      case "evolve": { const P = (GOO.colors[e.col] || GOO.colors.red).pal; st.rings.push({ x: e.x, y: e.y, r: 4, max: 34, life: 0.5, c: P[0] }, { x: e.x, y: e.y, r: 2, max: 22, life: 0.4, c: 12 }); burst(e.x, e.y, 26, [...P, 12], 130, 0.6, 60, 20, 2); break; }
      case "grow": st.u.v += 10; st.rings.push({ x: p.x, y: p.y, r: 6 * e.size, max: 12 * e.size, life: 0.25, c: 8 }); break;
      case "evoStop": st.rings.push({ x: e.x, y: e.y, r: 3, max: 18, life: 0.3, c: 7 }); break;
      case "miniSpawn": burst(e.x, e.y, 6, SKINS.base.idx.slice(0, 2), 40, 0.3); st.u.x = -0.2; break;
      case "miniDie": burst(e.x, e.y, 8, [...SKINS.base.idx.slice(0, 2), 12], 60, 0.35, 100, 20); break;
      case "hurt": { burst(p.x, p.y, 12, [3, 2, 8], 85, 0.45, 120, 20); st.red = 0.22; st.q.x = rnd(-0.4, 0.4); st.u.x = -0.25;
        let bd = 34, by = null; for (const q of s.en) { if (q.dead) continue; const d = Math.hypot(q.x - p.x, q.y - p.y) - ENEMIES[q.kind].r; if (d < bd) { bd = d; by = q; } }   // (0.91) 피격 가독성: 때린(가장 가까운) 적을 잠깐 붉게 표시
        st.blame = by ? { id: by.id, t: 0.6 } : null; break; }
      case "block": st.rings.push({ x: p.x, y: p.y, r: 8, max: 14, life: 0.25, c: 6 }); break;
      case "heal": st.rings.push({ x: p.x, y: p.y, r: 4, max: 24, life: 0.4, c: 8 }); burst(p.x, p.y, 10, [8, 12], 50, 0.5, -60); st.u.v += 10; break;
      case "split": burst(p.x, p.y, 16, [8, 9, 12], 90, 0.4, 60, 20); st.rings.push({ x: p.x, y: p.y, r: 4, max: 20, life: 0.3, c: 8 }); break;
      case "reform": burst(p.x, p.y, 10, [8, 9], 40, 0.35); st.u.x = 0.35; st.u.v = 0; st.q.x = -0.3; break;
      case "globThrow": st.q.x = 0.3; st.q.v = 0; st.u.x = -0.1; break;
      case "globLand": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r, life: 0.3, c: 12 }, { x: e.x, y: e.y, r: 2, max: e.r * 0.7, life: 0.4, c: 8 });
        burst(e.x, e.y, e.mega ? 30 : 16, [8, 9, 10, 12], e.mega ? 140 : 90, 0.5, 120, 30);
        st.globMarks.push({ x: e.x, y: e.y, r: e.r * 0.45, life: 6, max: 6 }); break;
      case "globDrop": burst(e.x, e.y, 5, [8, 9], 40, 0.3, 80, 10); st.rings.push({ x: e.x, y: e.y, r: 1, max: 6, life: 0.2, c: 8 }); break;
      case "atkUp": st.rings.push({ x: p.x, y: p.y, r: 3, max: 16, life: 0.35, c: 3 }); break;
      case "perfect": if(CFG.combat109&&s.el){burst(p.x,p.y-3,8,[12,6,7],84,.24);break;} st.rings.push({ x: p.x, y: p.y, r: 4, max: 34, life: 0.45, c: 12 }, { x: p.x, y: p.y, r: 2, max: 22, life: 0.35, c: 6 }); burst(p.x, p.y, 18, [12, 6, 7], 120, 0.5); break;
      case "multi": if (CFG.killRings) st.rings.push({ x: e.x, y: e.y, r: 4, max: 40 + e.n * 4, life: 0.5, c: 7 }); burst(e.x, e.y, CFG.killRings ? 20 : 8, [7, 12, 3], 110, 0.45, 60); break;
      case "comboMark": if (CFG.killRings) st.rings.push({ x: p.x, y: p.y, r: 4, max: 60, life: 0.6, c: 3 }); burst(p.x, p.y, CFG.killRings ? 24 : 12, [3, 7, 12, 6], 120, 0.5, 40, 20); break;
      case "slotOpen": st.rings.push({ x: p.x, y: p.y, r: 4, max: 50, life: 0.6, c: 7 }); st.u.v += 12; burst(p.x, p.y, 14, [7, 12, 3], 80, 0.6, 60); break;
      case "upgrade": st.rings.push({ x: p.x, y: p.y, r: 4, max: 40, life: 0.5, c: 7 }); st.u.v += 12; break;
      case "stone": st.u.v += 1.5; break;
      case "dead": { const K = (SKINS[s.skin] || SKINS.base).idx;   // (0.903) 녹아내림: 몸 색 점액이 사방으로 튀고 · 고리 2겹 · 녹은 웅덩이가 퍼짐
        burst(p.x, p.y - 4, 44, [K[0], K[1], K[2], 12], 150, 1.0, 160, 40, 2); burst(p.x, p.y - 2, 14, [K[1], K[2]], 50, 1.4, -30, 10);
        st.rings.push({ x: p.x, y: p.y, r: 4, max: 34, life: 0.45, c: K[1] }, { x: p.x, y: p.y, r: 2, max: 20, life: 0.6, c: 12 });
        st.melt = { x: p.x, y: p.y + 2, t: 0, K }; if (CFG.pngFx && R.fx_splash0) st.anims.push({ id: "fx_splash", x: p.x, y: p.y, t: 0, bottom: true }, { id: "fx_pop", x: p.x, y: p.y - 5, t: 0 }); break; }
      case "oreHit": { const f = oreJ(e.id); f.shake = 0.2; f.flash = 0.07; f.nx = e.nx; burst(e.x, e.y - 6, 7, [14, 15, 13], 90, 0.35, 160, 30); burst(e.x, e.y - 8, 6, [31, 5, 12], 110, 0.4, 60, 20, 2); st.rings.push({ x: e.x, y: e.y - 5, r: 3, max: 14, life: 0.2, c: 31 }); break; }
      case "chestStart": burst(e.x, e.y - 6, 6, [14, 15], 50, 0.35, 120, 20); break;
      case "chestTick": burst(e.x + rnd(-6, 6), e.y - 4, 4, [14, 13, 7], 60, 0.4, 150, 30); break;
      case "chestCancel": burst(e.x, e.y - 8, 5, [13, 15], 40, 0.3, 60, 10); break;
      case "chestOpen": { const C = { common: [7, 12, 6], rare: [3, 12, 11], legend: [7, 3, 12, 6] }[e.rar];
        burst(e.x, e.y - 12, e.rar === "legend" ? 34 : 22, C, 140, 0.7, 160, 70, 2); burst(e.x, e.y - 14, 12, [12, 7], 60, 0.9, -20, 40);
        st.rings.push({ x: e.x, y: e.y - 10, r: 4, max: e.rar === "legend" ? 40 : 28, life: 0.45, c: C[0] }); st.u.v += 4; break; }
      case "plantPick": { const K = FORAGE.plants.kinds[e.kind];
        burst(e.x, e.y - 6, e.rare ? 18 : 10, K.col, 80, 0.5, 120, 40); st.rings.push({ x: e.x, y: e.y - 4, r: 2, max: e.rare ? 18 : 12, life: 0.3, c: K.col[0] });
        if (e.kind === "flower") burst(p.x, p.y - 4, 8, [3, 12], 40, 0.6, -40); else if (e.kind === "mushroom") burst(e.x, e.y - 10, 8, [5, 12], 30, 0.9, -30, 10);
        else if (e.kind === "vine") burst(p.x, p.y - 6, 8, [11, 15], 60, 0.5, 0); else burst(e.x, e.y - 8, 8, [7, 12], 90, 0.5, 200, 60); break; }
      case "forageGet": if (e.res === "relic") { st.rings.push({ x: p.x, y: p.y - 6, r: 4, max: 36, life: 0.6, c: 11 }); burst(p.x, p.y - 6, 24, [11, 12, 7], 100, 0.8, 0); } break;
      case "oreBreak": st.oreFx.delete(e.id); burst(e.x, e.y - 5, 16, [14, 15, 13, 1], 120, 0.5, 180, 40, 2); burst(e.x, e.y - 6, 10, [31, 5, 4], 90, 0.6, 40, 20); st.rings.push({ x: e.x, y: e.y - 4, r: 4, max: 22, life: 0.35, c: 5 }); break;
      case "manaPick": st.rings.push({ x: p.x, y: p.y - 2, r: 3, max: 16, life: 0.3, c: 31 }); burst(p.x, p.y - 4, 8, [31, 5, 12], 60, 0.45, -40); st.u.v += 6; break;
      case "manaBounce": burst(e.x, e.y, 2, [31, 12], 30, 0.2, 60, 10); break;
    }
  }

  function update(s, dt) {
    const p = s.p, frozen = dt === 0 && s.mode === "play";             // 히트 스톱 중: 연출 정지(카메라만)
    // 카메라: 중앙 데드존 안에선 고정, 벗어나면 그 방향으로 따라감
    if (!st.cam || st.cam.s !== s || !Number.isFinite(st.cam.x) || !Number.isFinite(st.cam.y)) st.cam = { s, x: Number.isFinite(p.x) ? p.x : 0, y: Number.isFinite(p.y) ? p.y : 0 };   // 카메라 NaN 복구
    const dz=(s.lobby?CFG.camera.lobbyDead:CFG.camera.smooth?CFG.camera.softDead:CFG.camera.dead)*Math.min(st.vw,st.vh),c=st.cam,k=1-Math.exp(-CFG.camera.follow*dt);   // 로비: 넓은 데드존(화면이 덜 움직임)
    const ex = p.x - c.x, ey = p.y - c.y;
    const hold = s.lobby && s.near;                                       // 로비: 오브젝트 근처에선 카메라 고정 → 안내 말풍선이 화면에서 안 움직임
    if(CFG.camera.smooth){
      const target=(d)=>Math.sign(d)*Math.max(0,Math.abs(d)-dz)*CFG.camera.follow;
      const a=1-Math.exp(-CFG.camera.damping*dt);
      c.vx=(c.vx||0)+((hold?0:target(ex))-(c.vx||0))*a;
      c.vy=(c.vy||0)+((hold?0:target(ey))-(c.vy||0))*a;
      if(hold){c.vx=0;c.vy=0;}else{c.x+=c.vx*dt;c.y+=c.vy*dt;}
    }else{
      if(!hold&&Math.abs(ex)>dz)c.x+=(ex-Math.sign(ex)*dz)*k;
      if(!hold&&Math.abs(ey)>dz)c.y+=(ey-Math.sign(ey)*dz)*k;
    }
    if (s.lobby) {                                                  // 로비: 방이 화면보다 작으면 가운데 고정, 크면 방 밖이 너무 보이지 않게
      const L = s.lobby, mx = L.forest === "meadow" ? 0 : 24;
      const fitAx = (v, len, view) => len + mx * 2 <= view ? len / 2 : len <= view ? Math.max(len - view / 2, Math.min(view / 2, v))   // 방이 화면에 딱 들어가면 방 전체가 보이는 범위에서만
        : Math.max(view / 2 - mx, Math.min(len - view / 2 + mx, v));
      c.x = fitAx(c.x, L.w, st.vw); c.y = fitAx(c.y, L.h, st.vh);
    }
    st.red -= dt;
    if (frozen) return;
    const spd = Math.hypot(p.vx, p.vy), dashing = p.dashT > 0;
    if (s.bm) bossFormStep(s, p, dt, spd, dashing);
    const qT = dashing ? J.dashStretch * 0.7 * (Math.abs(p.dx) - Math.abs(p.dy)) : (Math.abs(p.vx) - Math.abs(p.vy)) / CFG.player.speed * 0.08;
    spStep(st.q, qT, dt); spStep(st.u, Math.sin(s.t * 3) * 0.03, dt, SP.k * 0.8, SP.d * 0.8);
    if (s.bm) st.hop = 0;                                             // 고대진화: 슬라임처럼 통통 튀지 않음(걸음은 bossFormStep)
    else if (!dashing && spd > 12) {
      st.moveT += dt * J.hopRate * Math.min(1.2, spd / CFG.player.speed);
      const sn = Math.sin(st.moveT), sg = Math.sign(sn) || 1; st.hop = Math.abs(sn) * J.hopH;
      if (sg !== st.lastHopSign) { st.lastHopSign = sg; st.q.x = Math.max(st.q.x, J.landSquash * 0.5);
        st.goo.push({ x: p.x + rnd(-2, 2), y: p.y + 3, life: 2.5, c: (SKINS[s.skin] || SKINS.base).idx[Math.random() < 0.5 ? 1 : 0] }); hooks.step?.(); }
    } else st.hop = Math.max(0, st.hop - dt * 20);
    { const SL = p.slam; st.lift = SL && SL.ph === 1 ? Math.sin((1 - Math.max(0, SL.t) / SL.air) * Math.PI) * 72 * SL.air : 0; }   // 내려찍기 도약 높이
    st.ghostClock=Math.max(0,(st.ghostClock||0)-dt);
    if(dashing && st.ghostClock<=0) {
      st.ghostClock=J.ghostEvery/60;
      st.ghosts.push({x:p.x,y:p.y,life:0.16,sx:1+st.q.x,sy:1-st.q.x});
    }
    for (const g of st.ghosts) g.life -= dt; st.ghosts = st.ghosts.filter(g => g.life > 0);
    if (s.goo && (st.gooT -= dt) <= 0) {                               // 흡수한 색이 몸에서 뚝뚝(슬라임은 먹은 걸 닮는다)
      st.gooT = 0.12; const on = Object.keys(s.goo).filter(c => s.goo[c] >= GOO.need);
      if (on.length) { const P = GOO.colors[on[(Math.random() * on.length) | 0]].pal; burst(p.x + rnd(-5, 5), p.y - rnd(2, 9), 1, P, 8, 0.45, 90); }
    }
    for (const q of st.parts) { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 3 * dt; q.life -= dt; }
    st.parts = st.parts.filter(q => q.life > 0);
    for (const g of st.goo) g.life -= dt; st.goo = st.goo.filter(g => g.life > 0).slice(-60);
    for (const a of st.anims) a.t += dt; if (st.blame && (st.blame.t -= dt) <= 0) st.blame = null; if (st.melt) st.melt.t += dt; st.anims = st.anims.filter(a => a.t < FXDUR);
    for (const r of st.rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 12); } st.rings = st.rings.filter(r => r.life > 0);
    if (st.en.size > 200) { const live = new Set(s.en.map(e => e.id)); for (const id of st.en.keys()) if (!live.has(id)) st.en.delete(id); }   // 멀어져 사라진 적의 흔들림 정보 정리
    for (const k of st.sucks) k.t += dt; st.sucks = st.sucks.filter(k => k.t < 0.14);
    for (const k of st.deaths) k.t += dt; if (st.deaths.length) st.deaths = st.deaths.filter(k => k.t < 0.24);
    for(const [id,f] of st.oreFx){f.shake-=dt;f.flash-=dt;if(f.shake<=0&&f.flash<=0)st.oreFx.delete(id);}
    for (const m of st.globMarks) m.life -= dt; st.globMarks = st.globMarks.filter(m => m.life > 0).slice(-30);
    for (const e of s.en) {
      const o = enJ(e.id);
      const tgt = e.st === "tele" ? -0.25 + Math.sin(s.t * 40) * 0.08 : e.st === "lunge" ? 0.35 * (Math.abs(e.dx) - Math.abs(e.dy)) : 0;
      spStep(o.q, tgt, dt, 500, 14);
      o.shake -= dt;
      if ((o.chipT -= dt) <= 0) o.chip += (Math.max(0, e.hp / e.max) - o.chip) * Math.min(1, dt * 8);    // 잔상 게이지가 늦게 따라옴
      if (o.chip < e.hp / e.max) o.chip = e.hp / e.max;
    }
  }

  // ── 필드 파밍: 프레임 애니메이션(FORAGE_ANIM = frames 순서·fps·loop) · 앵커 = 하단 중앙 ──
  const animId = (name, state, t) => { const A = FORAGE_ANIM[name][state], n = A.frames.length, i = Math.floor(Math.max(0, t) * A.fps); return A.frames[A.loop ? i % n : Math.min(n - 1, i)]; };
  const foot = (id, x, y) => { const r = R[id]; spr(id, Math.round(x) - (r.w >> 1), Math.round(y) - r.h + 2); };
  const RAR_GLOW = { common: 6, rare: 3, legend: 7 };
  function siteArt(s,o,frame){
    if(!s.explore||o.site==="cache")return;
    const id=s.explore.element,[edge,light,body,dark]=ELEMENTS[id].pal;
    if(!visible(o.x,o.y-10,24,30))return;
    const x=Math.round(o.x),y=Math.round(o.y),t=Math.floor(s.t*6);
    const k=[edge,light,body,dark,7,3];
    disc(x,y+1,9,34,34,.33);
    if(o.site==="pool"){
      disc(x,y,12,7,edge,.46);
      disc(x,y,10,body,dark,.43);
      px(x-6+t%3,y-2,light,5,1);
      px(x+3,y+1,light,3,1);
      for(let i=0;i<3;i++){
        const dy=(t+i*5)%12;
        px(x-8+i*7,y-dy-2,7,1,3);px(x-9+i*7,y-dy-1,12,3,1);
      }
      return;
    }
    const rows=SITE_ART[o.site];
    if(!rows)return;
    const top=y-rows.length-(o.site==="hunt"?6:0),n=rows.length,w=Math.max(...rows.map(r=>r.length));
    const f=o.site==="hunt"?t%9:o.site==="altar"?t%2:0;                  // 움직이는 모양은 몇 장뿐(깃발 9장 · 제단 2장)
    put(stamp("site"+o.site+id+f,w,n+6,g=>{
      for(let j=0;j<n;j++)for(let i=0;i<rows[j].length;i++){
        const c=rows[j][i];if(c===".")continue;
        const wave=o.site==="hunt"&&i>5?Math.round(Math.sin(f*Math.PI*2/9+i*.6)):0,lift=o.site==="altar"&&j<3?1+f:0;
        g.fillStyle=PALETTE[k[+c]];g.fillRect(i,3+j+wave-lift,1,1);
      }
    }),x-7-ox,top-3-oy);
    if(o.site==="hunt")px(x-5,y-7,dark,2,7);
    if(o.site==="crystal"){
      if(o.n===1){px(x-2,y-8,edge,3,1);px(x,y-7,edge,2,1);}
      mote(id,x,top-3-t%3,t,true);
    }
  }
  function drawForage(s, frame) {
    const F = s.forage; if (!F) return; const p = s.p, reach = FORAGE.chest.reach;
    for (const q of F.plants) {                                     // 점액 식물(채집 전·중·후)
      if (q.state === "gone" || !visible(q.x,q.y,40)) continue;
      const name = `plant_${q.kind}`, st0 = q.state;   // (1.13) 희귀(왕관) 모습 없이 일반 식물만
      if (st0 !== "vanish") disc(q.x, q.y + 1, 5, 37, 37, 0.34);
      foot(animId(name, st0, q.t), q.x, q.y);
    }
    for (const c of F.chests) {
      if(!visible(c.x,c.y,44)) continue;                                     // 고대 유물 상자
      const near = c.state === "idle" && Math.hypot(c.x - p.x, c.y - 4 - p.y) < reach * 1.6;
      const state = near ? "active" : c.state, name = "chest_" + c.rar;
      if (c.state !== "vanish") disc(c.x + 1, c.y + 1, 10, 34, 34, 0.3);
      if (c.state !== "vanish") glow(c.x, c.y - 9, near || c.state === "shake" ? 14 : 10, RAR_GLOW[c.rar], (c.state === "open" ? 0.4 : near ? 0.2 : 0.1) + 0.04 * Math.sin(s.t * 2 + c.id));
      foot(animId(name, state, c.t), c.x, c.y);
      if (c.state === "shake" || (near && c.prog > 0)) {            // 개봉 진행도: 머리 위 도트 원(2도트 칸 24개)
        const n = 20, k = Math.floor(c.prog * n);
        disc(c.x, c.y - 31, 9, 12, 1, 1);                              // 크림 바탕 + 잉크 테(모래·풀 위에서도 또렷)
        for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * Math.PI * 2; px(c.x - 1 + Math.cos(a) * 5, c.y - 32 + Math.sin(a) * 5, i < k ? 4 : 13, 2, 2); }
      } else if (near && (frame >> 4) % 2) px(c.x - 1, c.y - 27, 7, 2, 4);   // 가까이 오면 '!' 깜빡
    }
  }

  // Tiny pixel silhouettes shared by projectiles, ground cover and cast particles.
  function crest110(id,x,y,t){
    const pal=ELEMENTS[id].pal,frame=Math.floor(t*9);
    for(const side of [-1,1]){
      const rows=BURST_CREST[id][(frame+(side>0?1:0))%2];
      for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
        const k=rows[j][i];
        if(k!==".")px(x+side*(4+i),y-6+j,pal[+k]);
      }
      const n=(frame+(side>0?3:0))%6;
      px(x+side*(10+(n>>1)),y-n,pal[n%2?1:4],n<3?2:1,1);
    }
  }
  // 원소 불티: 모양은 원소마다 몇 장뿐 → 도장으로 찍음. 
  function mote(id,x,y,t,small=false) {
    if(!visible(x,y,4))return;
    const odd=t%2?1:0,q=stamp("mo"+id+(id==="water"?(small?"s":""):odd),9,9,g=>{
      const px=(a,b,c,w=1,h=1)=>{g.fillStyle=PALETTE[c];g.fillRect(4+a,4+b,w,h);},[edge,light,body,shade,core]=ELEMENTS[id].pal;
      if(id==="fire"){px(-1,0,shade,3,2);px(0,-2,body,2,3);px(odd,-3,core);px(0,0,light);}
      else if(id==="water"){px(-1,-1,shade,3,3);px(0,-2,body,1,3);px(-1,-1,light,2,1);if(!small)px(2,1,light);}
      else{const d=odd?1:-1;px(-d,1,edge);px(-1,-1,shade,3,2);px(d,-2,body,1,2);px(0,-1,light);}
    });
    put(q,Math.round(x-ox)-4,Math.round(y-oy)-4);
  }
  function elementSpark(id,x,y,time,phase=0){
    if(!visible(x,y,8,16))return;
    const tick=Math.floor(time*15+phase),k=((tick%6)+6)%6,q=stamp("sp"+id+k,13,22,g=>{
      const px=(a,b,c,w=1,h=1)=>{g.fillStyle=PALETTE[c];g.fillRect(6+a,16+b,w,h);},[edge,light,base,dark,glint]=ELEMENTS[id].pal;
      if(id==="fire"){
        const sway=[-1,0,1,1,0,-1][k],h=[4,6,5,7,5,6][k];
        px(-2,-2,dark,5,3);px(-1,-h+2,base,3,h-1);
        px(sway,-h,glint,2,h-1);px(0,-2,light,2,2);
        px(-sway*2,-6-k,glint,1,2);
      }else if(id==="water"){
        const b=-k*2;
        px(-1,b-2,dark,3,5);px(-2,b-1,base,5,3);
        px(-1,b-1,light,2,1);px(0,b+1,glint);px(3,b-4,light);
      }else{
        const side=k<3?1:-1;
        px(0,-2,edge,1,4);px(-2,-1,dark,5,2);
        px(side*2-1,-3,base,3,3);px(side*3,-4,light);
        px(-side*3,-1-k,glint,2,1);px(-side*3,-2-k,light,1,3);
      }
    });
    put(q,Math.round(x-ox)-6+(id==="water"?Math.round(Math.sin(tick)*1.6):0),Math.round(y-oy)-16);
  }
  function bossWedge(q,time,warning){   // (1.22) 120도 휩쓸기 장판
    const [edge,light,base,dark]=ELEMENTS[q.affinity].pal;
    const x=Math.round(q.x-ox),y=Math.round(q.y-oy),r=q.r,[a,h]=q.arc,t=Math.floor(time*10);
    ctx.save();ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r,a-h,a+h);ctx.closePath();ctx.clip();
    ctx.globalAlpha=warning?.12+.22*q.k:.5;ctx.fillStyle=PALETTE[dark];ctx.fillRect(x-r,y-r,2*r,2*r);
    ctx.globalAlpha=warning?.45:.7;ctx.fillStyle=warning?stripePat():PALETTE[base];
    if(warning){ctx.fillRect(x-r,y-r,2*r,2*r);ctx.globalAlpha=.35;ctx.fillStyle=PALETTE[light];ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r*q.k,a-h,a+h);ctx.closePath();ctx.fill();}
    else for(let j=-r;j<r;j+=3)ctx.fillRect(x-r,y+j+(t%3),r*2,1);
    ctx.restore();
    const hot=warning&&q.k>.76&&t%2;
    for(let i=0;i<=40;i++){const v=a-h+2*h*i/40;px(q.x+Math.cos(v)*r-1,q.y+Math.sin(v)*r-1,hot?12:edge,2,2);}
    for(const v of [a-h,a+h])for(let d=4;d<r;d+=3)px(q.x+Math.cos(v)*d-1,q.y+Math.sin(v)*d-1,edge,2,2);
    if(!warning)for(let i=0;i<5;i++){const v=a-h+2*h*(i+.5)/5;elementSpark(q.affinity,q.x+Math.cos(v)*r*.6,q.y+Math.sin(v)*r*.6,time,i*2);}
  }
  function bossShot(b,time){
    const id=b.affinity,t=time*13+(b.phase||0),k=Math.floor(t);
    const a=Math.atan2(b.vy,b.vx),x=Math.cos(a),y=Math.sin(a);
    const grass=id==="grass",water=id==="water",pulse=grass&&k%5===0;
    const shift=water?Math.sin(t*1.2)*1.6:0;
    const frame="bp_"+id+"_shot"+k%4;
    const bx=Math.round(b.x),by=Math.round(b.y);
    const g=b.big||1;   // (1.22) 큰 탄 = 같은 그림 확대
    disc(bx,by,Math.round(6*g),1,1,1);
    disc(bx,by,Math.round(5*g),12,12,1);
    if(b.orb)disc(bx,by,Math.round(7*g)+(k%2),1,1,.35);
    const size=Math.round((pulse?18:water?15+Math.round(1.5*Math.sin(t)):14+k%3)*g);
    elementSpark(id,b.x-6*x,b.y-6*y,time,b.phase);
    bossStamp(frame,b.x-y*shift,b.y+x*shift,a+(grass?.24*Math.sin(t):0),size,2/3);
    px(bx-1,by-1,12,3,3);
    if(grass||water)elementSpark(id,b.x+5*y-3*x,b.y-5*x-3*y,time,3+(b.phase||0));
    else mote(id,b.x-10*x,b.y-10*y-2,k);
  }
  function bossFloor(q,time,warning=false){
    if(q.arc)return bossWedge(q,time,warning);
    const [edge,light,base,dark]=ELEMENTS[q.affinity].pal;
    const x=Math.round(q.x-ox),y=Math.round(q.y-oy),r=Math.round(q.r),inner=Math.round(q.inner||0);
    const h=q.round?r:Math.round(r*.6),t=Math.floor(time*10),H=q.round?r:h,W=2*r+2;
    const shape=(tag,paint)=>stamp("bf"+tag+q.affinity+r+","+H+","+inner,W,2*H+2,g=>{   // 바닥 모양(타원·고리)으로 오려 낸 채색
      g.beginPath();
      if(q.round){g.arc(r+1,H+1,r,0,Math.PI*2);if(inner){g.moveTo(r+1+inner,H+1);g.arc(r+1,H+1,inner,0,Math.PI*2);}}
      else g.ellipse(r+1,H+1,r,H,0,0,Math.PI*2);
      g.clip("evenodd");paint(g);
    }),X=x-r-1,Y=y-H-1;
    ctx.globalAlpha=warning?.12+.2*q.k:.42;
    put(shape("d",g=>{g.fillStyle=PALETTE[dark];g.fillRect(0,0,W,2*H+2);}),X,Y);
    ctx.globalAlpha=warning?.45:.65;
    if(warning)put(shape("w",g=>{g.fillStyle=stripePat();g.fillRect(0,0,W,2*H+2);}),X,Y);
    else put(shape("a"+t%3,g=>{g.fillStyle=PALETTE[base];for(let j=-H;j<H;j+=3)g.fillRect(1,H+1+j+t%3,r*2,1);}),X,Y);
    ctx.globalAlpha=1;
    ctx.fillStyle=PALETTE[edge];dotRing(x,y,r,h,1);
    ctx.fillStyle=PALETTE[warning&&q.k>.76&&t%2?light:base];dotRing(x,y,r-1,h-1,1);
    if(inner){
      ctx.fillStyle=PALETTE[edge];dotRing(x,y,inner+1,inner+1,1);
      ctx.fillStyle=PALETTE[light];dotRing(x,y,inner,inner,1);
    }
    if(warning){
      const count=inner?32:r>25?16:8;
      for(let i=0;i<Math.ceil(count*q.k);i++){
        const a=i*Math.PI*2/count-Math.PI/2;
        px(q.x+Math.cos(a)*(r-3)-1,q.y+Math.sin(a)*(h-3)-1,12,2,2);
      }
    }else{
      ctx.fillStyle=PALETTE[edge];dotRing(x,y,r-2,h-2,1);
    }
    const n=inner?12:r>30?7:2;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,reach=inner?inner+14+((i*13+t)%36):r*.56;
      elementSpark(q.affinity,q.x+Math.cos(a)*reach,q.y+Math.sin(a)*reach*h/r,time,i*2);
    }
  }
  function drawElements(s,frame) {
    for(const z of s.el.seeds||[]){
      const h=z.at-s.t<.3?5:3,pal=ELEMENTS.grass.pal;
      px(z.x-1,z.y-h,pal[0],3,h+1);
      px(z.x,z.y-h,pal[1],1,h);
      px(z.x-3,z.y-h,pal[2],3,2);
      px(z.x+1,z.y-h-1,pal[1],3,2);
    }
    if(CFG.styles96&&CFG.playerElements&&s.p.surfUntil>s.t&&s.p.dashT<=0)mote("water",s.p.x-11,s.p.y-8,frame>>3,true);
    if(CFG.styles96&&CFG.playerElements&&s.p.heat96===2)mote("fire",s.p.x+11,s.p.y-8,frame>>3,true);
    for(const z of s.el.zones) {
      if(!visible(z.x,z.y,z.r+8)) continue;
      if(z.time<0.3 && frame%4<2) continue;
      const pal=ELEMENTS[z.element].pal;
      for(let i=0;i<21;i++) {
        const a=i*2.4, r=z.r*Math.sqrt((i+1)/21), x=z.x+Math.cos(a)*r,y=z.y+Math.sin(a)*r;
        px(x-1,y,pal[2],3,1);
        if(i%4===0) mote(z.element,x,y-((frame/6+i)%4),frame>>3,true);
      }
    }
    for(const f of s.el.fx) {
      if(f.kind==="dash")continue;
      const u=(s.t-f.t)/0.42, pal=ELEMENTS[f.element].pal;
      if(f.kind!=="arc" && !visible(f.x,f.y,(f.r||0)+28)) continue;
      if(f.kind==="arc") {
        if(!visible((f.x+f.tx)/2,(f.y+f.ty)/2, Math.abs(f.tx-f.x)/2+4, Math.abs(f.ty-f.y)/2+4))continue;
        for(let k=0;k<24;k++) {
          const q=k/24;
          px(f.x+(f.tx-f.x)*q,f.y+(f.ty-f.y)*q+Math.sin(q*15)*2,k%3?12:7,2,2);
        }
        continue;
      }
      const kind=f.kind==="ultimate_area"?"ultimate_area":f.kind==="burstStart"?"ultimate_single":f.kind==="shot"||f.kind==="hit"?"hit":f.kind==="dash"?"dash":null;
      if(kind==="ultimate_area"||f.kind==="burstStart")continue;
      if(kind){const duration=kind==="ultimate_area"?0.64:0.42,k=Math.min(3,Math.floor((s.t-f.t)/duration*4));const name="fx_"+f.element+"_"+kind+"_"+k;if(R[name]){cen(name,f.x,f.y);continue;}}
      const big=f.kind==="ult",n=big?23:f.kind==="pulse"?11:5;
      for(let i=0;i<n;i++) {
        const q=i*2.4,d=f.r*(0.4+0.6*(i%5)/4)*Math.min(1,u*2.6);
        let x=f.x+Math.cos(q)*d,y=f.y+Math.sin(q)*d;
        if(f.element==="fire") y-=u*14;
        if(f.element==="water") y-=u*(1-u)*44;
        if(f.element==="grass") x+=Math.sin(i+u*7)*4;
        if(u<0.68) mote(f.element,x,y,frame>>2,true);
        else px(x,y,pal[1],2,1);
      }
      if(big&&u<0.55) for(let i=-2;i<=2;i++) {
        const h=Math.round((1-u)*24/(1+Math.abs(i)));
        px(f.x+4*i,f.y-h,pal[3],3,h); px(f.x+4*i,f.y-h,pal[1],2,h-1);
      }
    }
  }
  function plant(id,x,y,wind){
    const r=R[id];
    if(!r||!visible(x,y,22))return;
    const left=Math.round(x-ox)-(r.w>>1),base=Math.round(y-oy),cut=r.h>>1;
    if(!wind){ctx.drawImage(img,r.x,r.y,r.w,r.h,left,base-r.h,r.w,r.h);return;}
    ctx.drawImage(img,r.x,r.y,r.w,cut,left+wind,base-r.h,r.w,cut);
    ctx.drawImage(img,r.x,r.y+cut,r.w,r.h-cut,left,base-r.h+cut,r.w,r.h-cut);
  }
  function vegetation(field,cx,cy){
    const style=FIELD_FLORA[field],list=[],B=biomeOf(field==="rainforest"?2:0);
    function clear(x,y){
      if(x*x+y*y<35*35)return false;
      if(!B.obst)return true;
      const gx=Math.floor(x/B.obst.cell),gy=Math.floor(y/B.obst.cell);
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        const q=obstAt(B,gx+i,gy+j);
        if(q&&Math.abs(x-q.x)<q.r+14&&Math.abs(y-q.y)<q.r+14)return false;
      }
      return true;
    }
    for(let i=0;i<4;i++){
      const k=cx*4+i,seed=hash(k,cy);
      if(seed>style.density)continue;
      const x=cx*CH+(i%2)*64+12+Math.floor(hash(k,cy+93)*40);
      const y=cy*CH+(i>>1)*64+16+Math.floor(hash(k,cy-17)*36);
      if(!clear(x,y))continue;
      const name=style.plants[Math.floor(hash(k,cy+57)*style.plants.length)];
      list.push({x,y,id:field+"_"+name,phase:seed*9});
      if(seed<.16&&clear(x+15,y+4))list.push({x:x+15,y:y+4,id:field+"_grass",phase:seed*9+.5});
    }
    return list;
  }
  function drawWorld(s) {
    const cx0 = Math.floor(ox / CH), cy0 = Math.floor(oy / CH), cx1 = Math.floor((ox + st.vw) / CH), cy1 = Math.floor((oy + st.vh) / CH);
    const bi = (s && s.stage) || 0, B = biomeOf(s.el ? (s.el.field==="rainforest"?2:0) : bi), kf = (CFG.legacyFieldArt?"":s.el?.field||"") + (B.obst ? B.obst.kind : B.floor) + ":";   // (0.6) 바이옴별 캐시
    let built = false;
    const chunk = (cx, cy) => { const k = kf + cx + "," + cy; let gc = ground.get(k);
      if (!gc) { built = true; gc = buildGround(cx, cy, CFG.legacyFieldArt?B:s.el?.field ? {...B,...FIELD_DEFS[s.el.field].theme,elementField:true} : B); ground.set(k, gc); if (ground.size > 160) ground.delete(ground.keys().next().value); }
      return gc; };
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const gc = chunk(cx, cy);
      ctx.drawImage(gc, cx * CH - ox, cy * CH - oy);
      if(gc.flowers)for(const [x,y] of gc.flowers){
        if(!visible(x,y,3)||!clearOfOre(s.ores,x,y,2,2,2))continue;
        put(stamp("flower",3,3,g=>{g.fillStyle=PALETTE[12];g.fillRect(0,1,3,1);g.fillRect(1,0,1,3);g.fillStyle=PALETTE[3];g.fillRect(1,1,1,1);}),Math.round(x-ox)-1,Math.round(y-oy)-1);
      }
    }
    // 화면 바로 바깥 땅을 한 프레임에 한 칸씩 미리 만들어 둠 → 이동 중 새 땅이 나올 때 한꺼번에 만들며 끊기던 것 방지(가는 방향 먼저)
    if (!built) { const vx = s.p.vx, vy = s.p.vy; let best = null, bs = -1e9;
      for (let cy = cy0 - 1; cy <= cy1 + 1; cy++) for (let cx = cx0 - 1; cx <= cx1 + 1; cx++) { if (cx >= cx0 && cx <= cx1 && cy >= cy0 && cy <= cy1 || ground.has(kf + cx + "," + cy)) continue;
        const sx = cx < cx0 ? -vx : cx > cx1 ? vx : 1e-3, sy = cy < cy0 ? -vy : cy > cy1 ? vy : 1e-3; if (sx <= 0 || sy <= 0) continue; const sc = sx + sy; if (sc > bs) { bs = sc; best = [cx, cy]; } }
      if (best) chunk(best[0], best[1]); }
    const field=s.el?.field;
    if(!CFG.livingWorld||!FIELD_FLORA[field]||CFG.legacyFieldArt)return;
    for(let cy=cy0-1;cy<=cy1+1;cy++)for(let cx=cx0-1;cx<=cx1+1;cx++){
      if(cx*CH>ox+st.vw+24||cy*CH>oy+st.vh+24||(cx+1)*CH<ox-24||(cy+1)*CH<oy-24)continue;
      const key=field+":"+cx+","+cy;
      let plants=floraCache.get(key);
      if(!plants){
        plants=vegetation(field,cx,cy);
        floraCache.set(key,plants);
        if(floraCache.size>160)floraCache.delete(floraCache.keys().next().value);
      }
      for(const v of plants){
        if(!visible(v.x,v.y,15,32))continue;
        const sprite=R[v.id];
        if(!sprite||!clearOfOre(s.ores,v.x,v.y,Math.ceil(sprite.w/2)+1,sprite.h))continue;
        const phase=s.t*1.7+v.phase;
        plant(v.id,v.x,v.y,Math.round(.69*Math.sin(phase)));
        const u=(s.t*.47+v.phase)%1;
        if(u>.72)continue;
        const x=v.x+Math.round(Math.sin(phase)*3),y=v.y-10-Math.floor(18*u);
        if(field==="abyss"){px(x,y,31,2,2);px(x,y,12);}
        else if(field==="lava")px(x,y,26,1,2);
        else px(x,v.y-25+Math.floor(u*20),23,2,1);
      }
    }
  }

  // jv: JuiceManager.view (흔들림 오프셋·번쩍임·깜빡임). 로비 등에선 없음
  function draw(s, ui, frame, dt, vw, vh, jv = NOJ) {
    const pad=CFG.camera.smooth&&hooks.cameraShift?1:0;
    vw+=2*pad;vh+=2*pad;st.vw=vw;st.vh=vh;
    st.emitFrame=frame!==st.lastEmitFrame && dt>0; st.lastEmitFrame=frame;
    update(s, dt);
    const p = s.p, c = st.cam, sh = jv.shake();
    const fx=c.x-vw/2+sh.x,fy=c.y-vh/2+sh.y;
    if(pad){ox=Math.floor(fx);oy=Math.floor(fy);const shift=hooks.cameraShift(fx-ox,fy-oy);screenShiftX=pad+shift.x;screenShiftY=pad+shift.y;}
    else{ox=Math.round(fx);oy=Math.round(fy);screenShiftX=screenShiftY=0;}
    if (s.lobby) {
      if (!lobbyC || lobbyC.L !== s.lobby) { lobbyC=rooms.get(s.lobby);
        if(!lobbyC){
          lobbyC=s.lobby.forest?buildForestLobby(s.lobby):CFG.legacyLobby?buildLobby(s.lobby):buildSanctuary(s.lobby);
          lobbyC.L=s.lobby;rooms.set(s.lobby,lobbyC);
        }
       }   // 가로/세로 방 전환 시 다시 그림
      ctx.fillStyle = PALETTE[10]; ctx.fillRect(0, 0, vw, vh);
      const bg=lobbyC.back, top=-LM-oy;
      ctx.drawImage(bg,-LM-ox,top);
      if(top>0||top+bg.height<vh){
        ctx.save();
        ctx.scale(1,-1);
        if(top>0)ctx.drawImage(bg,-LM-ox,-top);
        if(top+bg.height<vh)ctx.drawImage(lobbyC.front,-LM-ox,-top-2*bg.height);
        ctx.restore();
      }
      if(CFG.livingWorld&&!s.lobby.forest){
        for(const {x,y,i} of lobbyC.grass||[]){
          plant("rainforest_grass",x,y,Math.round(.68*Math.sin(s.t*1.8+i)));
        }
      }
      if (s.near) { const o = s.lobby.objs.find(q => q.id === s.near); if (o) ring(o.x, o.y + 4, 14 + Math.sin(s.t * 6), 12, 0.35, true); }   // 상호작용 원 = 바닥(오브젝트 뒤로 가려짐)
      const LO = lobbyOrder(s.lobby);
      for(const o of LO){
        if(R["forest_"+o.id] && (CFG.forestLobby||CFG.legacyLobby)){
          groundShadow(o);
          continue;
        }
        const w=PNG_LOBBY[o.id]?.w||18;
        ctx.save();ctx.globalAlpha=.24;disc(o.x+2,o.y+3,Math.round(w*.43),1,1,.28);ctx.restore();
      }
      if (!s.lobby.forest && CFG.legacyLobby && CFG.pngLobby && PNG_LOBBY.spawn) { const P = s.lobby.plaza, M = PNG_LOBBY.spawn; spr(`lob_spawn${Math.floor(s.t * 4) % 4}`, P.x - (M.w >> 1), P.y - (M.h >> 1) + 2);
        for (let i = 0; i < 4; i++) { const k = (s.t * 0.5 + i / 4) % 1, a = i * 1.7 + 0.6; px(P.x + Math.cos(a) * 18 * (1 - k * 0.4), P.y - 6 + Math.sin(a) * 7 - k * 26, k > 0.75 ? 12 : 6, 1, 1); } }   // 문양에서 하늘색 빛 알갱이가 천천히 떠오름   // (0.903) 가운데 스폰 발판(바닥층)
      for (const o of LO) if (o.y <= p.y) LOBJ[o.id](o, s.t, frame, s);                  // 슬라임보다 뒤
    } else drawWorld(s);
    if(s.el) drawElements(s,frame);
    // 쓰러진 적 자리 웅덩이(적 색): 25초 뒤부터 줄무늬로 흐려지고 40초에 사라짐
    for (const q of s.splats) {
      const age = s.t - q.t; if (age > 40 || !visible(q.x,q.y,20)) continue;
      const bug = q.kind !== "beetle", r = (bug ? 4 : 7) + (q.seed % 3) - 1 + Math.min(4, (q.n || 0)), [fill, rim] = poolPal(s,q);   // 도둑이 떨군 웅덩이는 큼
      disc(q.x, q.y + 2, r, fill, rim, 0.5, age > 25);
      if (age < 25) { px(q.x - r * 0.4, q.y + 1, 12); if (q.seed % 2) disc(q.x + r + 1, q.y + 3, 1, fill, rim, 1); }
    }
    for (const m of st.globMarks) if (m.life > 1.5 || (frame >> 2) % 2) disc(m.x, m.y + 1, m.r, 9, 10, 0.5, m.life < 3);   // 폭탄 자국
    for (const g of st.goo) if (g.life > 0.4 || (frame >> 1) % 2) px(g.x - 1, g.y, g.c, 2, 1);
    for (const q of s.pools) if (q.kind === "goo" && visible(q.x,q.y,q.r+4)) {                                                   // 점액 웅덩이: 초록 · 거품
      const k = Math.min(1, q.life / 0.45), r = Math.max(2, Math.round(q.r * (0.6 + 0.4 * k))), sd = ((q.x * 5 + q.y * 11) | 0) & 3;
      disc(q.x, q.y + 1, r, 10, 10, 0.5); disc(q.x, q.y, r - 1, 9, 10, 0.5); if (r > 5) disc(q.x - 2, q.y - 1, Math.round(r * 0.45), 8, 8, 0.5);
      if ((frame + sd * 9) % 36 < 6 && r > 4) px(q.x + (sd & 1 ? 2 : -3), q.y - 1, 12, 2, 1);
    }
    for (const q of s.pools) if (q.kind !== "goo" && visible(q.x,q.y,q.r+4)) {                                                   // 산성액: 걸쭉하게 묻은 덩어리(단색·짙은 테두리·빛) · 끝날 때 줄어듦
      const k = Math.min(1, q.life / 0.45), r = Math.max(2, Math.round(q.r * (0.55 + 0.45 * k))), sd = ((q.x * 7 + q.y * 13) | 0) & 3;
      disc(q.x, q.y, r, 23, 23, 0.5); disc(q.x + (sd & 1 ? 2 : -2), q.y + 1, Math.max(2, r - 2), 23, 23, 0.5);
      disc(q.x, q.y - 1, r - 1, 8, 22, 0.45); if (r > 3) disc(q.x + (sd & 2 ? 2 : -2), q.y, r - 3, 8, 8, 0.45);
      if (r > 3) px(q.x - (r >> 1), q.y - 2, 12, 2, 1);
    }

    frameArt.clear();heads.clear();hpBars.clear();sortedEnemies.length=0;
    for(const e of s.en){const m=48+ENEMIES[e.kind].r*3;if(e.x>ox-m&&e.x<ox+vw+m&&e.y>oy-m&&e.y<oy+vh+m+60){sortedEnemies.push(e);frameArt.set(e.id,mobFrame(s,e));}}
    sortedEnemies.sort((a,b)=>a.y-b.y);
    groundFx(s, frame);
    // 그림자 (+1,+1)
    // 그림자: 발바닥 바로 아래 중심(+1,+1). 슬라임은 뛰어올라도 그림자는 바닥에 남고 작아짐
    for (const e of s.en) { const K = ENEMIES[e.kind]; if (K.tier === "boss" || e.x < ox - 24 || e.x > ox + st.vw + 24 || e.y < oy - 24 || e.y > oy + st.vh + 24) continue;   // 보스는 따로 큰 그림자 · 화면 밖 생략
      const art=frameArt.get(e.id), c = art?ELEMENTS[eliteElement(e)].pal[3]:SHADOW_KIND[e.kind] || (K.colored && SHADOW_OF[e.col]) || 34, r0 = R[art||K.frames[0]], w = Math.max(3, Math.round((r0 ? r0.w : 8) * (art?0.26:0.38) * (e.size || 1)));   // (0.9) 그림자 = 적 색의 어두운 색 · 크기는 그림 너비에 맞춤
      disc(e.x + 1, e.y + (K.r >= 5 ? 4 : 3), w, c, c, 0.32); }
    // 적 독 장판: 예고 = 깜빡이는 점선 원 + 안쪽이 차오름 / 활성 = 줄무늬(반투명) 독 웅덩이 + 거품
    for (const q of s.epools) {
      if (q.tele > 0) continue;                                              // 예고는 아래 붉은 하이라이트에서
      else if(CFG.combat1094&&q.bossCast&&ELEMENTS[q.affinity]){if(visible(q.x,q.y,q.r+12))bossFloor(q,s.t);}
      else if (q.life > 0.6 || (frame >> 2) % 2) { disc(q.x, q.y, q.r, 2, 1, 0.6, true); if(q.glyph&&R[q.glyph])cen(q.glyph,q.x,q.y); if (hash(q.x | 0, (frame >> 3) + (q.y | 0)) > 0.8) px(q.x + rnd(-q.r, q.r) * 0.6, q.y + rnd(-3, 3), 3, 2, 2); }
    }
    dangerZones(s);
    // (0.9) 점액 발자국 제거(웅덩이 진공으로 리워크)   // 점액 발자국(점액 나무)
    for (const g of s.drops) disc(g.x + 1, g.y + 3, 3, 34, 34, 0.34);
    for (const it of s.items) disc(it.x + 1, it.y + 2, 3, 37, 37, 0.34);
    const sw = Math.max(0.55, 1 - st.hop * 0.15) * (1 + st.q.x * 0.6) * p.size * Math.max(0.45, 1 - st.lift / 44);   // 도약 중엔 그림자가 작아짐
    const PSH = (SKINS[s.skin] || SKINS.base).idx[2];                    // 슬라임 그림자 = 스킨의 가장 어두운 색
    if (s.bm) formShadow(s, p); else if (s.splitT <= 0) disc(p.x + 1, p.y + 3, Math.max(3, Math.round(6 * sw)), PSH, PSH, 0.25);
    for (const m of s.minis) disc(m.x + 1, m.y + 2, m.twin ? 5 : 3, PSH, PSH, 0.34);
    for (const m of s.blobs || []) disc(m.x + 1, m.y + 2, 3, 23, 23, 0.34);

    // 회복 하트 (둥실 + 반짝)
    for (const it of s.items) {
      if(!visible(it.x,it.y,10,18))continue;
      const pop = Math.max(0, it.pop), y = it.y - 3 + Math.round(Math.sin(s.t * 4 + it.x) * 1) - pop * 30 * (1 - pop / 0.3);
      cen("heart", it.x, y);
      if ((frame + (it.x | 0)) % 40 < 4) px(it.x + 2, y - 3, 12);
    }
    // 강화석 (둥실)
    for (const g of s.drops) if(visible(g.x,g.y,10))cen("stone", g.x, g.y - 2 + Math.round(Math.sin(s.t * 6 + g.x) * 1));
    // 마나석 돌더미: 돌 3덩이(테두리 = 돌의 어두운 색 · 왼쪽 위 빛) + 남은 개수만큼 결정(최대 5) · 맞으면 흔들림·흰 번쩍
    for (const o of s.ores || []) {
      if(!visible(o.x,o.y,26,32))continue;
      if(o.site){siteArt(s,o,frame);continue;}
      const f = st.oreFx.get(o.id), sh = f && f.shake > 0 ? Math.round(Math.sin(f.shake * 90) * 2 * (f.shake / 0.2)) : 0, wh = f && f.flash > 0;
      const x = o.x + sh, y = o.y, S0 = wh ? 12 : 15, S1 = wh ? 12 : 14, S2 = wh ? 12 : 13;
      glow(o.x, y - 8, 14, 5, 0.1 + 0.04 * Math.sin(s.t * 2 + o.id));                               // 결정이 내는 은은한 빛
      disc(o.x + 1, y + 2, 11, 34, 34, 0.3);
      disc(x - 7, y - 1, 5, 34, 34, 0.75); disc(x - 7, y - 1, 4, S0, S0, 0.75); disc(x - 8, y - 2, 2, S1, S1, 0.75);
      disc(x + 7, y, 5, 34, 34, 0.7); disc(x + 7, y, 4, S0, S0, 0.7); disc(x + 6, y - 1, 2, S1, S1, 0.7);
      disc(x, y - 4, 8, 34, 34, 0.75); disc(x, y - 4, 7, S0, S0, 0.75); disc(x - 1, y - 5, 5, S1, S1, 0.75); disc(x - 3, y - 7, 2, S2, S2, 0.7);
      const CP = [[-4, -15], [2, -14], [-1, -19], [-8, -10], [5, -11]];
      for (let i = 0; i < Math.min(5, o.n); i++) spr(i === 2 ? (wh ? "manaW" : "mana") : (wh ? "manaSW" : "manaS"), x + CP[i][0] - (i === 2 ? 1 : 0), y + CP[i][1]);
      if (o.n > 0 && (frame + o.id * 7) % 50 < 3) px(x - 5, y - 20, 12, 2, 1);                                   // 반짝
    }
    drawForage(s, frame);
    // 떨어진 마나석: 통통 튀다 바닥에 놓임 · 둥실 · 은은한 빛 · 줍기 안내는 HUD 버튼(F)
    for (const m of s.mana || []) {
      if(!visible(m.x,m.y,12,Math.max(16,m.z+12)))continue;
      const by = Math.round(m.y - m.z - (m.z ? 0 : Math.sin(s.t * 4 + m.id) * 1));
      glow(m.x, m.y - 3, 8, 5, 0.12);
      disc(m.x, m.y + 1, 3, 34, 34, 0.5);
      spr("mana", m.x - 3, by - 9);
      if ((frame + m.id * 5) % 40 < 4) px(m.x - 2, by - 11, 12, 2, 1);
    }

    // 적 (y 정렬)
    const ens=sortedEnemies;
    const labelHeads=s.el?heads:null;
    for (const e of ens) {
      const o = enJ(e.id), K = ENEMIES[e.kind], beetle = e.kind === "beetle", f = Math.floor(e.anim * 8) % 2, normalBase = K.hurtFrame && e.hurtT > 2.3 ? K.hurtFrame : K.teleFrame && (e.st === "tele" || (K.ai === "flee" && Math.hypot(e.x - s.p.x, e.y - s.p.y) < 60)) ? K.teleFrame : K.frames[f];   // (0.913) 맞는 순간 = 아픈 얼굴 · 예고(도망 상자는 가까이 오면 놀람)   // (0.9) PNG 보스: 예고 자세
      const base=frameArt.get(e.id)||normalBase;
      let id = base + (R[`${base}@${e.col}`] ? "@" + e.col : "");
      if ((K.tier!=="boss" && e.st === "tele" && (frame >> 2) % 2) || jv.flash(e.id)) id = base + "W";   // 예고 깜빡임 · 흰 번쩍임(팔레트 크림색 단색 덮기)
      const winding=CFG.combat109&&s.el&&e.st==="tele"&&e.tm>0&&!e.air;
      const q = CFG.combat109&&s.el?Math.min(o.q.x,K.tier==="boss"?.08:.22)+(winding&&K.tier!=="boss"?.065:0):o.q.x, bob = e.st === "walk" ? (f ? 0 : -0.5) : 0, jx = e.st === "tele" ? (frame % 2) - 0.5 : 0, z = (e.size || 1) * (K.scale || 1), r0 = R[base];
      if (e.st === "tele") teleMark(e, K, frame);
      if(winding&&e.tm<=FEEL.counterWindow){
        const gap=K.r*z+2+Math.ceil(e.tm*16);
        for(const sign of [-1,1]){
          const x=e.x+sign*gap,y=e.y-5;
          for(let j=-2;j<=2;j++){
            const tx=x+sign*Math.abs(j);
            px(tx-1,y+j-1,1,3,3);
          }
          for(let j=-2;j<=2;j++)px(x+sign*Math.abs(j),y+j,12);
        }
      }
      if (!eliteAttack(e) && K.tier !== "boss" && K.contact && e.st !== "tele" && !(s.p.inv > 0) && s.mode === "play") { const reach = (K.r * (e.size || 1)) + 6 + 9, d = Math.hypot(e.x - s.p.x, e.y - s.p.y);   // (0.911) 접촉 공격 예고: 몸으로 닿기 직전이면 머리 위 빨간 '!' 깜빡임
        if (d < reach && d > reach - 11 && (frame >> 2) % 2) { const r0 = R[base], hy = Math.round(e.y + 2 - (r0 ? r0.h : 8) * (e.size || 1) - 7); px(e.x - 1, hy - 1, 1, 3, 6); px(e.x, hy, 3, 1, 4); px(e.x - 1, hy + 4, 1, 3, 3); px(e.x, hy + 5, 3, 1, 1); } }
      if(s.el) {
        const top=e.y-2;
        if(e.flame) mote(e.flame.element||"fire",e.x+3,top-2,frame>>2);
        if(e.ice>0) {px(e.x-3,top,5,7,1);px(e.x,top-3,12,1,7);}
        else if(e.rootT>0) {const q=ELEMENTS[s.el.id]?.pal;px(e.x-4,e.y,q?q[3]:10,9,2);px(e.x-3,e.y-2,q?q[2]:8,2,3);}   // (1.13) 속박 = 원소색
        if(CFG.overheadElements && e.fieldScale>1 && s.el.field) {const c=FIELD_DEFS[s.el.field].theme.patchDark;px(e.x-2,top-5,1,5,3);px(e.x-1,top-6,1,3,5);px(e.x-1,top-5,c,3,3);px(e.x-1,top-5,12);}
      }
      if (st.blame && st.blame.id === e.id && (frame >> 2) % 2) ring(e.x, e.y - 2, (K.r + 5) * (e.size || 1), 3, 0.7, true);   // (0.91) 나를 때린 적: 붉은 고리 깜빡임
      // 보스: 등장 = 하늘에서 떨어짐 · 내려찍기 = 포물선(공중). 그림자는 땅에
      let lift = 0;
      if(e.alt?.mode==="slam"){
        const u=1-Math.max(0,e.tm)/e.alt.tele;
        lift=Math.round(13*Math.sin(Math.PI*Math.pow(u,1.65)));
      }else if(e.st==="tele"&&BOSS_DEFS[e.kind]&&e.lastCast==="volley"){
        lift=Math.round(3*Math.sin(Math.PI*(1-e.tm/bossPattern(e).tele)));
      }
      if (e.st === "enter") { const k = Math.max(0, e.tm) / K.enter; lift = Math.round(k * k * 140); }
      else if (e.air && e.st === "tele") { const P = K[e.pat], k = 1 - Math.max(0, e.tm) / P.tele; lift = Math.round(Math.sin(k * Math.PI) * 40); }
      else if (e.st === "jump") { const k = 1 - Math.max(0, e.tm) / K.hop.air; lift = Math.round(Math.sin(k * Math.PI) * 24); }
      if (e.airT > 0) lift = Math.max(lift, Math.round(Math.sin((1 - e.airT / (e.airMax || 0.7)) * Math.PI) * 18));   // 종말의 심판: 공중으로 떠오름
      const swell = (K.bomb && !eliteAttack(e) && e.st === "tele" ? 1 + (1 - Math.max(0, e.tm) / K.bomb.tele) * 0.5 : 1) * (e.inf ? 1.12 + 0.05 * Math.sin(s.t * 9 + e.id) : 1);   // 폭탄버섯·감염: 부풀어 오름
      if(CFG.combat109&&s.gm==="normal"&&BOSS_DEFS[e.kind]&&e.st==="rest"){
        const w=Math.ceil(22*Math.min(1,e.tm/((BOSS_COMBAT[s.diff]||BOSS_COMBAT.normal).rest||FEEL.bossRecovery)));
        px(e.x-12,e.y+4,1,24,4);
        px(e.x-11,e.y+5,7,w,2);
        px(e.x-11,e.y+5,12,w,1);
      }
      if (K.tier === "boss") bossShadow(e, K, lift, base);   // (0.914) 보스 그림자: 그림 색을 어둡게 한 색 · 그림 발밑 너비에 맞춘 도트 타원
      const fl = faceFlip(e, base, s.p) ? -1 : 1;                      // (0.901) 그림 방향 = 움직이는 방향(PNG는 오른쪽을 봄, 옛 달팽이는 왼쪽)
      const anchorY=e.y+(beetle?4:2)+bob-lift, sy=(1-q)*z*swell;
      const offsetY=-(base.startsWith("boss_")?(e.kind==="boss1"?43:e.kind==="bossThief"?41:e.kind==="boss2"?44:47):r0.h-(base.startsWith("elite_")?3:2));
      let squash=1,recoil=0;
      if(BOSS_DEFS[e.kind]){
        if(e.st==="tele")squash=1-.08*Math.sin(Math.PI*Math.max(0,1-e.tm/(e.alt?.tele||bossPattern(e).tele)));
        if(e.st==="lunge"&&e.volley)recoil=Math.round(3*Math.sin(Math.PI*e.tm/.34));
        if(e.st==="rest"&&e.lastCast==="slam")squash=1-.17*Math.max(0,1-(e.restStart-e.tm)/.23);
      }
      squish(id,e.x+jx-(e.dx||0)*recoil,anchorY,fl*(1+q)*z*swell/squash,sy*squash,-Math.round(r0.w/2),offsetY);
      if(labelHeads)labelHeads.set(e.id,Math.floor(anchorY+(offsetY+topRow(base))*sy));
      if (e.minion && CFG.minionCrown) { const cx = e.x, cy = e.y - r0.h + (beetle ? 2 : 0) - lift - 1; px(cx - 3, cy - 1, 1, 7, 3); px(cx - 2, cy - 2, 14, 5, 2); px(cx - 3, cy - 3, 14, 1, 1); px(cx, cy - 3, 14, 1, 1); px(cx + 3, cy - 3, 14, 1, 1); px(cx - 3, cy - 4, 1, 1, 1); px(cx, cy - 4, 1, 1, 1); px(cx + 3, cy - 4, 1, 1, 1); px(cx - 1, cy - 1, 12, 1, 1); }   // 보스 소환 정예 = 보라 왕관
      if (e.slowT > 0 && (frame >> 3) % 2) px(e.x - 1, e.y - ENEMIES[e.kind].r - 2, 5, 2, 1);
      enStatus(e, K, lift, frame);
      if (st.emitFrame && e.burnT > 0 && (frame + e.id) % 6 === 0) burst(e.x + rnd(-3, 3), e.y - 2, 1, [3, 7], 6, 0.3, -50);       // 화상 불씨
      if (e.rootT > 0) {                                                       // 속박: 점액 고치(줄무늬 = 반투명)
        const r = ENEMIES[e.kind].r + 2, q = s.el && ELEMENTS[s.el.id]?.pal; disc(e.x, e.y, r, q ? q[1] : 8, q ? q[2] : 9, 0.9, true); px(e.x - r + 2, e.y - r + 2, 12);
        if (e.rootT < 0.3 && frame % 2) disc(e.x, e.y, r + 1, 12, q ? q[2] : 8, 0.9, true);
      }
    }
    // 미니 / 킹 슬라임
    const ending = s.splitT > 0 && s.splitT < 1 && (frame >> 2) % 2;
    const skM = s.skin && R["slime@" + s.skin] ? "@" + s.skin : "";
    for (const m of s.minis) { const h = Math.abs(Math.sin(s.t * 10 + m.hop)), born = Math.max(0, m.born || 0) / 0.3, gone = m.t < 1 && (frame >> 2) % 2;
      if (m.twin) { squish(gone ? "slimeW" : "slime" + skM, m.x, m.y + 3 - h * 2, 0.75 * (1 + (1 - h) * 0.12), 0.75 * (1 - (1 - h) * 0.12), -8, -13); px(m.x - 2, m.y - 12, 13, 4, 1); continue; }   // 완전체 분신: 본체 축소판 + 라일락 띠
      const mv = Math.hypot(m.x - (m.px ?? m.x), m.y - (m.py ?? m.y)) > 0.15; m.px = m.x; m.py = m.y; m.wt = (m.wt || 0) + (mv ? dt || 0.016 : 0);
      const fr = mv ? ["mini", "mini1", "mini", "mini2"][Math.floor(m.wt * 12) % 4] : "mini";   // 분열체 이동 애니메이션(디딤·늘어남)
      const mid = ending || gone ? fr + "W" : R[`${fr}@${s.skin}`] ? `${fr}@${s.skin}` : fr + "@base";
      squish(mid, m.x, m.y + 2 - (mv ? 0 : h * 1.5) - born * 6, (1 + (mv ? 0 : (1 - h) * 0.15)) * (1 - born * 0.5), (1 - (mv ? 0 : (1 - h) * 0.15)) * (1 - born * 0.5), -4, -6); }
    for (const m of s.blobs || []) { const h = Math.abs(Math.sin(m.hop)), w = m.life < 1 && (frame >> 2) % 2; squish(w ? "miniW" : "blob", m.x, m.y + 2 - h * 2, 1 + (1 - h) * 0.2, 1 - (1 - h) * 0.2, -4, -6); }   // 점액 군락 슬라임
    for (const k of s.pillars || []) pillar(k, s);
    if (s.king) {
      const k = s.king; squish("shadow16", k.x + 1, k.y + 5, 2, 1.5, -6, -1);
      squish("slime", k.x, k.y + 6 - Math.abs(Math.sin(s.t * 5)) * 2, 2, 2 - Math.max(0, (s.king.slamCd - 1.3)) * 2, -8, -13);
      px(k.x - 3, k.y - 20, 7); px(k.x, k.y - 21, 7); px(k.x + 3, k.y - 20, 7); px(k.x - 3, k.y - 19, 7, 7, 1);   // 왕관
      bar(k.x, k.y - 24, 16, k.hp / k.max, 1, 0, 8);
    }
    for (const k of st.deaths) {                                             // 사망 연출: 0.06초 흰색 → 옆으로 퍼지며 납작해져 사라짐
      const b0 = mobFrame(s,k)||ENEMIES[k.kind].frames[0], id = k.t < 0.06 ? b0 + "W" : R[`${b0}@${k.col}`] ? `${b0}@${k.col}` : b0, r0 = R[b0], u = Math.max(0, k.t - 0.06) / 0.18;
      squish(id, k.x, k.y + 2, (1 + u * 0.9) * k.sz, Math.max(0.05, 1 - u) * k.sz, -Math.round(r0.w / 2), -(r0.h - 2));
    }
    for (const k of st.sucks) { const t = k.t / 0.14, b0 = ENEMIES[k.kind].frames[0] + "S"; squish(R[`${b0}@${k.col}`] ? `${b0}@${k.col}` : b0, k.x + (p.x - k.x) * t, k.y + (p.y - k.y) * t + 2, 1 - t, 1 - t * 0.6, -4, -6); }

    // 슬라임
    const gk = R["slimeG@" + s.skin] ? "@" + s.skin : "@base";                // 돌진 잔상 = 지금 스킨 색
    if (s.splitT <= 0 && !s.bm) for (const g of st.ghosts) if(Math.hypot(g.x-p.x,g.y-p.y)>19*p.size)squish((g.life > 0.08 ? "slimeG" : "slimeG2") + gk, g.x, g.y + 3, g.sx * p.size, g.sy * p.size, -8, -13);
    if(s.el&&p.dashT>0&&p.castDash){
      const r=R["fx_"+p.castDash.element+"_dash_"+Math.floor(s.t*12)%4];
      if(r){
        const distance=Math.ceil(r.w/2+2*p.size);                         // (1.13) 몸 뒤쪽에 붙여 그림(슬라임이 앞을 덮음) · 떨어진 투사체처럼 보이던 문제
        ctx.save();
        ctx.translate(Math.round(p.x-ox-p.dx*distance),Math.round(p.y-oy-4-st.hop-p.dy*distance));
        ctx.rotate(Math.atan2(p.dy,p.dx));
        ctx.drawImage(img,r.x,r.y,r.w,r.h,-r.w/2,-r.h/2,r.w,r.h);
        ctx.restore();
      }
    }
    if(s.el)for(const f of s.el.fx){if(f.kind==="ultimate_area"||f.kind==="burstStart"){const area=f.kind==="ultimate_area",key="fx_"+f.element+"_"+(area?"ultimate_area":"ultimate_single")+"_"+Math.min(3,Math.floor((s.t-f.t)/(area?0.64:0.42)*4));if(R[key]){const r=R[key],k=area?(f.r||72)*2/r.w:1;ctx.drawImage(img,r.x,r.y,r.w,r.h,Math.round(p.x-ox-r.w*k/2),Math.round(p.y-oy-r.h*k/2),Math.round(r.w*k),Math.round(r.h*k));}}}
    if(s.el)for(const f of s.el.live97||[]){
      const age=s.t-f.t;
      if(age<0||age>=f.span)continue;
      const lock=f.kind==="lock97";
      const n=Math.min(3,Math.floor((age%0.4)*10));
      const sprite=R["fx_"+f.element+(lock?"_ultimate_single_":"_ultimate_area_")+n];
      if(!sprite)continue;
      const center=lock?s.en.find(o=>o.id===f.targetId&&!o.dead):p;
      if(!center)continue;
      const size=lock?sprite.w:f.r*2;
      ctx.drawImage(img,sprite.x,sprite.y,sprite.w,sprite.h,Math.round(center.x-ox-size/2),Math.round(center.y-oy-size/2),size,size);
    }
    const blink = jv.hidden();                                             // 피격: 2회 깜빡임(흰색 대신)
    if (!blink && s.mode !== "dead" && s.splitT <= 0) {
      const sx = (1 + st.q.x) * (1 + st.u.x) * p.size, sy = (1 - st.q.x) * (1 + st.u.x * 0.6) * p.size;
      const f = Math.abs(p.fy) > Math.abs(p.fx) * 1.2 ? (p.fy < 0 ? "U" : "") : p.fx > 0 ? "R" : "L";   // 바라보는 방향
      if (f !== st.face) { st.face = f; st.q.x = -0.2; st.q.v = 0; }                                      // 몸 돌릴 때 살짝 출렁
      const sk = s.skin && R["slime" + f + "@" + s.skin] ? "@" + s.skin : "", sk2 = s.skin && R["slimeO@" + s.skin] ? "@" + s.skin : "";
      const SL = p.slam, mo = p.castT > 0 && s.slots.includes("devour");
      let bid = "slime" + f + sk, bx = sx, by = sy, yy = p.y + 3 - st.hop, oy2 = -13;
      if (SL && SL.ph === 0) { bid = "slimeC" + sk2; const k = 1 - Math.max(0, SL.t) / 0.16; bx = sx * (1 + 0.1 * k); by = sy * (1 - 0.08 * k); oy2 = -14; }   // 내려찍기: 웅크림
      else if (SL) { const k = 1 - Math.max(0, SL.t) / SL.air, e2 = k < 0.5 ? 0.2 * (1 - k * 2) : 0.24 * (k * 2 - 1); yy -= st.lift; bx = sx * (1 - e2); by = sy * (1 + e2); }   // 도약: 오를 때·떨어질 때 길쭉
      else if (mo) { bid = "slimeO" + sk2; const k = Math.min(1, p.castT / 0.3), g = 1 + 0.35 * Math.min(1, k * 1.6) / (p.size || 1); bx = sx * g; by = sy * g; }   // 포식: 커지며 입을 크게 벌림
      const form=CFG.burstForm110&&s.el&&(s.el.live97?.some(q=>s.t-q.t<q.span&&(q.kind!=="lock97"||s.en.some(o=>o.id===q.targetId&&!o.dead)))||s.el.orbs?.length);
      if(form&&!s.bm){
        const bounce=Math.sin(s.t*17)*.045;
        bx*=1.13+bounce;by*=1.13-bounce;
        crest110(s.el.id,p.x,yy+(oy2+topRow(bid))*by+4,s.t);
      }
      const BF=s.bm&&BOSS_FORM.art[s.el.id];                             // (1.22) 고대진화: 원소 보스 그림(걷기 · 쏠 때 공격 자세)
      if(BF){
        drawBossForm(s,p);
      }else squish(bid, p.x, yy, bx, by, -8, oy2);
      if(CFG.absorb110&&p.caught110?.until>s.t){
        const id=p.caught110.element,pal=ELEMENTS[id].pal,x=p.x-12,y=yy-7+Math.round(Math.sin(s.t*11)*2);
        disc(x,y,4,pal[3],pal[0],1);
        mote(id,x,y+1,frame>>2,true);
        px(x-2,y-2,12,2,1);
      }
      if(CFG.combat109&&s.el&&p.focusEnd>s.t){
        const len=Math.ceil(12*Math.min(1,(p.focusEnd-s.t)/FEEL.focusTime));
        px(p.x-7,p.y+5,1,14,3);
        px(p.x-6,p.y+6,p.caught110?ELEMENTS[p.caught110.element].pal[4]:12,len,1);
      }
      { const top = Math.round(yy + (oy2 + topRow(bid)) * by);   // (0.902) 그림마다 맨 윗줄을 찾아 모자를 얹음(새 PNG 슬라임은 프레임마다 키가 다름)                                                   // by에 이미 몸집(p.size)이 들어 있음 → 한 번만(예전: 제곱되어 커질수록 모자가 떠오름)                                   // 머리 위 치장(정수 좌표·확대 없음 = 픽셀 원칙)
        // (1.13) 치장: 몸과 같이 늘었다 줄었다(통통) · 바라보는 쪽으로 뒤집힘 · 머리 위 기준점에서 그림
        if (s.hat && !s.bm && R["hat_" + s.hat]) { const r = R["hat_" + s.hat], L = st.face === "L", kx = bx / (p.size || 1), ky = by / (p.size || 1), hb = top + (HATS[s.hat]?.sink ?? 2);
          squish("hat_" + s.hat, p.x, hb, (L ? -1 : 1) * kx, ky, -(r.w >> 1) - (L ? 1 : 0), -r.h); } }
      if (p.veil113 && s.mode === "play") ring(p.x, p.y - 4, 11, ELEMENTS.water.pal[1], 0.55, true);   // (1.13) 물의 장막
      if (p.inv > 0 && !jv.blinking() && s.mode === "play" && (frame >> 2) % 2) ring(p.x, p.y - 2, 10, JUICE.flash.invRing, 0.85, true);   // 남은 무적 시간 표시
    }
    if (s.lobby) {
      for (const o of lobbyOrder(s.lobby)) if (o.y > p.y) LOBJ[o.id](o, s.t, frame, s);                   // 슬라임보다 앞
      ctx.drawImage(lobbyC.front, -LM - ox, -LM - oy);

    }
    // 기사: 슬라임 옆에 나타나 원을 그리며 크게 휘두름(칼끝 궤적 2도트 두께) → 깜빡이며 사라짐
    for (const k of st.knights) {
      k.t += dt; const C = CFG.knight, side = Math.cos(k.a) > 0 ? -1 : 1, kx = p.x + side * 14, ky = p.y;
      if (k.t < C.show - 0.15 || (frame >> 1) % 2) spr("knight", kx - 5, ky - 13);
      const sw = Math.min(1, k.t / 0.22);
      if (k.t < 0.4) for (let i = 0; i < 28; i++) { const q = i / 27; if (q > sw) break; const an = k.a - Math.PI + q * Math.PI * 2, rr = C.swing * (0.55 + 0.45 * q);
        const ax = p.x + Math.cos(an) * rr, ay = p.y + Math.sin(an) * rr * 0.75; px(ax - 1, ay - 1, q > sw - 0.2 ? 12 : 13, 2, 2); }
    }
    st.knights = st.knights.filter(k => k.t < CFG.knight.show);
    if (p.shieldT > 0) ring(p.x, p.y - 2, 11 + Math.sin(s.t * 10), p.shieldT < 1 && (frame >> 2) % 2 ? 5 : 6, 0.9);
    if (p.auraT > 0) { const a = s.t * 3; for (let i = 0; i < 10; i++) { const b = a + i * 0.63; px(p.x + Math.cos(b) * 26, p.y + Math.sin(b) * 21, 8); } }
    if (st.emitFrame && p.satedT > 0 && frame % 6 === 0) burst(p.x + rnd(-6, 6), p.y + 2, 1, [7], 10, 0.4, -40);

    if(s.el)for(const o of s.el.orbs||[]){const name="fx_"+o.cast.element+"_ultimate_single_"+Math.floor(s.t*10)%4;if(R[name])cen(name,o.x,o.y);}
    // 투사체
    for (const b of s.shots) {
      if(!visible(b.x,b.y,Math.max(25,(b.r||0)+15)))continue;
      const l = Math.hypot(b.vx, b.vy) || 1, tx = b.vx / l, ty = b.vy / l;
      if(b.cast) {
        const id=b.cast.element, [edge,light,body,shade]=ELEMENTS[id].pal;
        if(b.captured){
          const pal=ELEMENTS[b.captured].pal;
          for(let j=4;j>0;j--)px(b.x-tx*j*3-1,b.y-ty*j*3-1,pal[j],2,2);
          disc(b.x,b.y,4,pal[2],pal[0],1);
          mote(b.captured,b.x,b.y+1,frame>>2,true);
          px(b.x-1,b.y-1,12,2,2);
          continue;
        }
        if(b.secondary||b.home){
          px(b.x-tx*4-1,b.y-ty*4-1,shade,2,2);
          disc(b.x,b.y,b.home?4:3,body,edge,1);
          px(b.x-1,b.y-1,light,2,2);
          if(b.home)px(b.x+tx*3,b.y+ty*3,12,2,2);
          continue;
        }
        if(b.fed)disc(b.x,b.y,7,body,edge,1);
        if(b.big||b.returned){
          for(const sign of [-1,1])for(let i=0;i<5;i++){
            const side=sign*(3+i*.5);
            px(b.x-tx*i*2-ty*side,b.y-ty*i*2+tx*side,i<2?12:body,2,2);
          }
        }
        for(let i=1;i<=3;i++) {
          const j=Math.sin(i+frame*0.24)*1.4;
          px(b.x-tx*i*3+ty*j,b.y-ty*i*3-tx*j,i===3?light:shade,2,2);
        }
        const name="fx_"+id+"_projectile_"+Math.floor(s.t*12)%4; if(R[name])cen(name,b.x,b.y);else disc(b.x,b.y,3,body,edge,1); continue;
      }
      if (b.spit) { const [f, r] = (GOO.colors[b.spit] || GOO.colors.red).pal; disc(b.x, b.y, b.r, f, 1, 1); px(b.x - 2, b.y - 2, 12, 2, 1); px(b.x - tx * 7, b.y - ty * 7, f, 2, 2); px(b.x - tx * 10, b.y - ty * 10, r); continue; }   // 뱉은 적
      if (b.goo) {                                                         // 점액탄: 출렁이는 초록 덩어리 + 떨어지는 방울 꼬리
        const w = 1 + Math.round(Math.sin(b.life * 40)) * 0.15; px(b.x - tx * 9 - 1, b.y - ty * 9, 10, 2, 2); px(b.x - tx * 6 - 1, b.y - ty * 6 - 1, 9, 2, 2);
        disc(b.x, b.y, 3 * w, 9, 1, 1 / w); px(b.x - 2, b.y - 2, 8, 2, 2); px(b.x - 2, b.y - 2, 12, 2, 1); continue; }
      if (b.acid) {                                                        // 산성액: 청록 방울 + 거품 꼬리
        px(b.x - tx * 8 - 1, b.y - ty * 8, 10, 2, 2); px(b.x - tx * 5 - 1, b.y - ty * 5 - 1, 5, 2, 2); disc(b.x, b.y, 3, 6, 1, 1); px(b.x - 2, b.y - 2, 12, 2, 1); continue; }
      if (b.r >= 5) { disc(b.x, b.y, b.r, 9, 1, 1); px(b.x - 2, b.y - 2, 8, 2, 2); continue; }
      px(b.x - tx * 4, b.y - ty * 4, 10); px(b.x - tx * 2 - 1, b.y - ty * 2 - 1, 9, 2, 2);
      const z = b.r <= 1 ? 2 : 3; px(b.x - 1, b.y - 1, 1, z + 1, z + 1); px(b.x - 1, b.y - 1, 9, z, z); px(b.x - 1, b.y - 1, 8);
    }
    for (const b of s.bombs) {
      if (b.t < 0) continue;
      const t = Math.min(1, b.t / b.dur), x = b.sx + (b.tx - b.sx) * t, y = b.sy + (b.ty - b.sy) * t, h = 28 * 4 * t * (1 - t);
      px(x - 2, y, 1, 4, 1); px(x - 2, y - h - 2, 1, 5, 5); px(x - 1, y - h - 1, 6, 3, 3); px(x - 1, y - h - 1, 12);
      ring(b.tx, b.ty, 4, 6, 0.6, true);
    }
    for (const g of s.globs) {                                                // 점액질 폭탄: 포물선 + 바닥 그림자 + 목표 표시
      const t = Math.min(1, g.t / g.dur), x = g.sx + (g.tx - g.sx) * t, y = g.sy + (g.ty - g.sy) * t, h = (g.mega ? 46 : 34) * 4 * t * (1 - t), R0 = g.mega ? 7 : 4;
      ring(g.tx, g.ty, 5 + (frame >> 2) % 2, 12, 0.6, true);
      disc(x, y + 1, Math.max(2, Math.round(R0 * (0.6 + t * 0.4))), 11, 11, 0.4);
      const sq = 1 + Math.round(Math.sin(t * Math.PI * 4) * 2) * 0.06;     // 3단계로 끊음 → 타원 캐시 재사용(폭탄 많을 때 렉 방지)
      disc(x, y - h, R0 * sq, 9, 1, 1 / sq); px(x - R0 * 0.4, y - h - R0 * 0.5, 8, 2, 2); px(x - R0 * 0.4, y - h - R0 * 0.5, 12);
    }
    for(const e of ens){
      const id=BOSS_DEFS[e.kind]?.affinity;
      if(e.st!=="tele"||!ELEMENTS[id])continue;
      const k=Math.max(0,1-e.tm/(e.alt?.tele||bossPattern(e).tele));
      const [x,y]=e.volley?bossOrigin(e):[e.x+e.dx*12,e.y-8+e.dy*12];
      bossStamp("bp_"+id+"_charge",x,y,s.t*2,7+Math.round(k*7));
      elementSpark(id,x,y,s.t);
    }
    for(let i=bossFx.length-1;i>=0;i--){
      const f=bossFx[i];f.t+=dt;
      if(f.s!==s||f.t>=f.dur){bossFx.splice(i,1);continue;}
      const u=f.t/f.dur;
      bossStamp(f.id,f.x,f.y,f.angle,Math.round(f.size*(.5+.5*Math.sin(u*Math.PI))));
    }
    for (const b of s.eshots) {
      if(CFG.combat1094&&(b.bossCast||b.shape==="bossBolt")&&ELEMENTS[b.affinity]){
        if(visible(b.x,b.y,24))bossShot(b,s.t);
        continue;
      }
      if(b.glyph&&R[b.glyph]){cen(b.glyph,b.x,b.y);continue;}
      if(b.shape==="bossBolt"){
        const id="bp_"+b.affinity+"_shot"+(Math.floor(s.t*10)%4);
        if(R[id]){bossStamp(id,b.x,b.y,Math.atan2(b.vy,b.vx),15,2/3);continue;}
      }
      const [f] = s.el&&(b.affinity==="grass"||b.col==="yellow") ? [ELEMENTS.grass.pal[2]] : (GOO.colors[b.col] || GOO.colors.red).pal; if(b.shape==="star"){   // (1.13) 풀 원소 탄 = 초록
        const a=(frame>>2)%2;
        px(b.x-2,b.y-2,1,5,5);
        for(const side of [-1,1]){px(b.x+side*3,b.y+side*a*2,1);px(b.x-side*a*2,b.y+side*3,1);}
        px(b.x-1,b.y,13,3,1);px(b.x,b.y-1,12,1,3);
      }else{
        disc(b.x,b.y,b.r+1,b.shape==="spore"?15:f,1,1);px(b.x-1,b.y-1,12);
      } }   // 적 점액탄
    for (const q of st.parts) if (q.life > 0.06 || frame % 2) px(q.x, q.y, q.c, q.z, q.z);
    if (st.melt && s.mode === "dead") { const M = st.melt, k = Math.min(1, M.t / 0.8), r = Math.round(4 + 10 * (1 - (1 - k) ** 3));   // 녹은 웅덩이(점점 넓게 · 위쪽 반짝)
      disc(M.x, M.y, r, M.K[2], M.K[2], 0.5); disc(M.x, M.y - 1, Math.max(2, r - 2), M.K[1], M.K[1], 0.5); px(M.x - (r >> 1), M.y - 2, M.K[0], 3, 1); if (k > 0.5) { px(M.x + 2, M.y - 3, 1, 1, 1); px(M.x + 5, M.y - 3, 1, 1, 1); } }
    else if (st.melt && s.mode !== "dead") st.melt = null;
    for (const r of st.rings) ring(r.x, r.y, r.r, r.c, 0.8, r.life < 0.12);
    for (const a of st.anims) { const id = `${a.id}${Math.min(4, Math.floor(a.t / FXDUR * 5))}`, r = R[id]; if (r) spr(id, Math.round(a.x - r.w / 2), Math.round(a.bottom ? a.y + 3 - r.h : a.y - r.h / 2)); }   // 발밑 기준(불꽃·얼음·번개·튐) 또는 가운데

    const hpLabels=s.el?hpBars:null;
    // 적 체력바 (피격 후 잠시 표시 · 흔들림 · 흰 번쩍 · 늦게 줄어드는 잔상)
    for (const e of ens) {
      if (!(e.hurtT > 0) || e.hp >= e.max || (e.hurtT < 0.3 && (frame >> 1) % 2)) continue;   // (0.9) 최대 체력이면 표시 안 함
      const o = enJ(e.id), beetle = e.kind === "beetle", w = beetle ? 20 : 12;
      const jx = o.shake > 0 ? Math.round(rnd(-1, 1)) : 0, jy = o.shake > 0.1 ? -1 : 0;
      const fr = R[frameArt.get(e.id)||ENEMIES[e.kind].frames[0]]; if (ENEMIES[e.kind].tier !== "boss") {
        if(hpLabels)hpLabels.add(e.id);
        const y=labelHeads?.has(e.id)?labelHeads.get(e.id)-4:e.y+2-Math.max(ENEMIES[e.kind].r+(beetle?7:4),fr?fr.h*(e.size||1):0)-3+jy;
        bar(e.x+jx,y,w,Math.max(0,e.hp/e.max),o.chip,jv.flash(e.id),3);
      }
    }

    if(CFG.overheadElements&&s.el)for(const e of ens){
      if(e.dead||e.st==="enter")continue;
      const head=labelHeads.get(e.id);
      if(head===undefined)continue;
      const gap=2+(Math.abs(e.id)%3);
      const y=head-gap-5-(hpLabels.has(e.id)?5:0);
      const mark=e.mark?.until>s.t?e.mark.id:null;
      const affinityKey=R["affinity_"+e.affinity]?"affinity_"+e.affinity:"ab_affinity_"+e.affinity;
      const innate=R[affinityKey];
      if(innate){const k=8/innate.w;squish(affinityKey,e.x+(mark?-5:0),y,k,k,-innate.w/2,-innate.h/2); }
      if(mark&&R["affinity_"+mark]){const r=R["affinity_"+mark],k=10/r.w;squish("affinity_"+mark,e.x+(innate?5:0),y,k,k,-r.w/2,-r.h/2);}
    }

    // 피격 테두리
    const B = s.boss && s.en.find(e => e.id === s.boss);                       // 화면 밖 보스: 가장자리에 붉은 화살표
    const cache=s.explore&&s.forage?.chests.find(c=>c.cache111&&(c.state==="idle"||c.state==="spawn"));
    if(cache&&!B){
      const dx=cache.x-p.x,dy=cache.y-p.y,d=Math.hypot(dx,dy);
      if(d>22){
        for(let i=0;i<4;i++){
          const r=14+i*5+Math.floor(s.t*10)%5;
          if(r>d-8)break;
          px(p.x+dx*r/d-1,p.y+dy*r/d-1,1,3,3);
          px(p.x+dx*r/d,p.y+dy*r/d,7,2,2);
        }
      }
    }
    for (const target of [B,...s.en.filter(e=>(e.kind==="chest"||e.bounty111)&&!e.dead)]) if (target && target.st !== "enter") {
      if(target.bounty111){
        const y=target.y-32-Math.floor(s.t*4)%2;
        px(target.x-2,y,1,5,6);px(target.x-1,y+1,7,3,3);px(target.x,y+5,7,1,1);
      }
      const sx = target.x - ox, sy = target.y - oy, m = target.kind==="chest"?19:10;
      if (sx < 0 || sy < 0 || sx > vw || sy > vh) {
        const cx = vw / 2, cy = vh / 2, a = Math.atan2(sy - cy, sx - cx), t = Math.min((vw / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (vh / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
        const ax = Math.round(cx + Math.cos(a) * t), ay = Math.round(cy + Math.sin(a) * t), bob = (frame >> 3) % 2;
        ctx.save(); ctx.setTransform(1, 0, 0, 1, ax, ay); ctx.rotate(a); ctx.translate(bob, 0);
        const icon=CFG.rebootUi&&R[target.kind==="chest"?"ab_ui_treasure_arrow":"ab_ui_boss_arrow"];
        if(icon)ctx.drawImage(img,icon.x,icon.y,icon.w,icon.h,-10,-10,20,20);
        else {
        ctx.fillStyle = PALETTE[1]; ctx.fillRect(-7, -5, 10, 10); ctx.beginPath(); ctx.moveTo(3, -7); ctx.lineTo(10, 0); ctx.lineTo(3, 7); ctx.fill();
        ctx.fillStyle = PALETTE[target.kind==="chest"?7:3]; ctx.fillRect(-6, -4, 9, 8); ctx.beginPath(); ctx.moveTo(3, -5); ctx.lineTo(8, 0); ctx.lineTo(3, 5); ctx.fill();
        }
        ctx.restore();
        if(target.kind==="chest") spr(ENEMIES.chest.frames[0],ax+ox-5,ay+oy-17);
      }
    }
    if (st.red > 0) { ctx.fillStyle = PALETTE[3]; const w = st.red > 0.12 ? 3 : 1; ctx.fillRect(0, 0, vw, w+pad+1); ctx.fillRect(0, vh-w-pad-1, vw,w+pad+1); ctx.fillRect(0,0,w+pad+1,vh);ctx.fillRect(vw-w-pad-1,0,w+pad+1,vh); }
  }
  // 바닥 공격 범위(붉은 하이라이트): 돌진 경로 · 내려찍기/착지/폭발 원 · 조준선 · 독 장판 예고.
  // 옅은 바탕 + 시간에 따라 차오르는 진한 칸 + 선명한 테두리. 겹치면 늦게 시전한 것이 위(시작 시각 순으로 그림)
  function dangerZones(s) {
    const Z = [];
    for (const e of s.en) {
      if (e.st !== "tele" || e.dead || !visible(e.x,e.y,240)) continue;
      const K = ENEMIES[e.kind], at = e.teleAt ?? 0;
      if(e.alt){
        for(const z of e.alt.zones){
          const k=1-Math.max(0,e.tm)/e.alt.tele;
          if(CFG.combat1094&&z.circ&&BOSS_DEFS[e.kind]){
            const [x,y,r]=z.circ;
            bossFloor({...z,x,y,r,k,affinity:e.alt.affinity},s.t,true);
          }else Z.push({at,k,...z});
        }
        continue;
      }
      let k = 0, tele = 0;
      const A=eliteAttack(e);
      if(A && e.eliteActive) {
        k=1-Math.max(0,e.tm)/A.tele;
        for(const path of elitePaths(e,A)) Z.push({at,k,path});
        continue;
      }
      if (K.tier === "boss") {
        if(s.el&&BOSS_DEFS[e.kind]){const P=bossPattern(e);for(const zone of bossPaths(e))Z.push({at,k:1-Math.max(0,e.tm)/P.tele,...zone});continue;}
        const P = K[e.pat]; if (!P) continue; tele = P.tele; k = 1 - Math.max(0, e.tm) / tele;
        if (e.pat === "charge") Z.push({ at, k, path: [e.x, e.y, e.dx, e.dy, P.speed * P.time + K.r, K.r * 2 + 2] });
        else if (e.pat === "slam") Z.push({ at, k, circ: [e.tx, e.ty, P.r] });
        else if (e.pat === "ring") Z.push({ at, k, circ: [e.x, e.y, 26], thin: true });
        continue;
      }
      if(e.throwing&&K.thief){
        const m=CREATURE_MOVES.thief;
        Z.push({at,k:1-Math.max(0,e.tm)/m.tele,path:[e.x,e.y-2,e.dx,e.dy,m.speed*m.life,4]});
      }
      else if (K.hop) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.hop.tele, circ: [e.tx, e.ty, K.hop.r] });
      else if (K.bomb) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.bomb.tele, circ: [e.x, e.y, K.bomb.r] });
      else if (K.ranged) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.ranged.tele, path: [e.x, e.y, e.dx, e.dy, Math.min(120, K.ranged.speed * K.ranged.life), 3] });
      else if (K.lunge && K.ai === "chase" && (e.dx || e.dy)) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.lunge.tele, path: [e.x, e.y, e.dx, e.dy, K.lunge.speed * K.lunge.time + K.r, K.r * 2 + 2] });
    }
    for(const q of s.epools)if(q.tele>0&&visible(q.x,q.y,q.r+4)){
      if(q.bossCast)bossFloor({...q,k:1-q.tele/q.max},s.t,true);
      else Z.push({at:q.at??0,k:1-q.tele/q.max,circ:[q.x,q.y,q.r]});
      if(q.drop&&q.tele<Math.min(q.max,.9))bossShot({x:q.x,y:q.y-q.drop*q.tele/Math.min(q.max,.9),vx:0,vy:1,affinity:q.affinity,phase:q.x%4,big:1.25},s.t);   // (1.22) 하늘에서 떨어지는 탄
    }
    if (!Z.length) return;
    Z.sort((a, b) => a.at - b.at);
    const T = s.t || 0;
    ctx.save();
    for (const z of Z) {
      z.k = Math.max(0, Math.min(1, z.k));
      const fade = Math.min(1, z.k * 8), hot = z.k > 0.72 && ((T * 14) | 0) % 2;           // 막바지 = 테두리 흰색 깜빡
      if (z.path) zPath(z, fade, hot, T); else zCirc(z, fade, hot, T);
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // 줄무늬 패턴(사선 경고 줄무늬): 한 번 만들어 재사용
  let stripe = null;
  let stripeCv = null;
  const stripeC = () => { if (!stripeCv) { const c = stripeCv = document.createElement("canvas"); c.width = c.height = 6; const g = c.getContext("2d");
    g.fillStyle = DZ.fill; for (let i = 0; i < 6; i++) { g.fillRect(i, (6 - i) % 6, 1, 1); g.fillRect(i, (7 - i) % 6, 1, 1); } } return stripeCv; };
  const stripePat = () => stripe || (stripe = ctx.createPattern(stripeC(), "repeat"));
  // 원(착지·폭발·내려찍기·독 장판): 도트 타원 줄 단위. 옅은 바탕 → 흐르는 사선 → 가운데서 차오르는 진한 원 → 차오름 앞선 밝은 테 → 바깥 도트 테두리 + 십자 조준
  function zCirc(z, fade, hot, T) {
    const [wx, wy, r0] = z.circ, R0 = Math.max(3, Math.round(r0)), H = Math.max(2, Math.round(R0 * 0.7)), cx = Math.round(wx - ox), cy = Math.round(wy - oy);
    const row = (dy, rr, hh) => Math.round(rr * Math.sqrt(Math.max(0, 1 - (dy / (hh + 0.5)) ** 2)));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!z.thin) {
      const ell = (rr, hh, tag, paint) => stamp("ze" + tag + rr + "," + hh, rr * 2 + 1, hh * 2 + 1, g => { paint(g); for (let dy = -hh; dy <= hh; dy++) { const w = row(dy, rr, hh); g.fillRect(rr - w, hh + dy, w * 2 + 1, 1); } });
      const solid = g => { g.fillStyle = DZ.fill; }, sh = (T * 10 | 0) % 6;
      ctx.globalAlpha = 0.24 * fade; put(ell(R0, H, "f", solid), cx - R0, cy - H);
      ctx.globalAlpha = 0.32 * fade; put(ell(R0, H, "s" + sh, g => { const m = new DOMMatrix(); m.e = sh; const p = g.createPattern(stripeC(), "repeat"); p.setTransform?.(m); g.fillStyle = p; }), cx - R0, cy - H);
      const r = Math.max(1, Math.round(R0 * z.k)), h = Math.max(1, Math.round(H * z.k));
      ctx.globalAlpha = (0.35 + z.k * 0.3) * fade; put(ell(r, h, "f", solid), cx - r, cy - h);
      ctx.globalAlpha = 0.85 * fade; ctx.fillStyle = DZ.edge; dotRing(cx, cy, r, h, 1);   // 차오르는 앞선
    }
    ctx.fillStyle = DZ.dark; ctx.globalAlpha = 0.75 * fade; dotRing(cx, cy, R0 + 1, H + 1, z.thin ? 2 : 1);   // 바깥 어두운 테(모래·풀 위에서도 또렷)
    ctx.globalAlpha = fade; ctx.fillStyle = hot ? DZ.hot : DZ.fill; dotRing(cx, cy, R0, H, z.thin ? 2 : 1);
    if (!z.thin) { ctx.globalAlpha = fade; ctx.fillStyle = hot ? DZ.hot : DZ.edge; ctx.fillRect(cx - 2, cy, 5, 1); ctx.fillRect(cx, cy - 1, 1, 3); }
  }
  // 도트 타원 테두리(빈틈 없는 1px 외곽선). step 2 = 점선
  function dotRing(cx, cy, r, h, step) {
    if (r < 0 || h < 0) return;
    const col = ctx.fillStyle, q = stamp("dr" + r + "," + h + "," + step + col, r * 2 + 1, h * 2 + 1, g => {
      g.fillStyle = col;
      const W = dy => Math.abs(dy) > h ? -1 : Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / (h + 0.5)) ** 2)));
      for (let dy = -h; dy <= h; dy++) {
        if (step > 1 && (dy + h) % 2) continue;
        const w = W(dy), wn = W(dy + (dy < 0 ? -1 : 1)), n = Math.max(1, w - wn);   // 바깥쪽 이웃 줄과 이어지게
        if (Math.abs(dy) === h) { g.fillRect(r - w, h + dy, w * 2 + 1, 1); continue; }
        g.fillRect(r - w, h + dy, n, 1); g.fillRect(r + w - n + 1, h + dy, n, 1);
      }
    });
    put(q, cx - r, cy - h);
  }
  // 직선(돌진·조준): 옅은 띠 + 시전자에서 끝까지 차오름 + 방향으로 흐르는 쐐기(›) + 끝 화살촉 + 도트 가장자리
  const zSpr = new Map(), zSeen = new Map();                         // 직선 예고 정적 부분 캐시 · 같은 경로가 3프레임 이상 이어질 때만 캐시
  function zPath(z, fade, hot, T) {
    const [wx, wy, dx, dy, len, w] = z.path, L = Math.max(6, Math.round(len)), Wd = Math.max(3, Math.round(w)), hw = Wd >> 1;
    const a = Math.atan2(dy, dx), c = Math.cos(a), sn = Math.sin(a), X0 = wx - ox, Y0 = wy - oy;
    const P = (u, v, col, al) => { ctx.globalAlpha = al * fade; ctx.fillStyle = col; ctx.fillRect(Math.round(X0 + c * u - sn * v), Math.round(Y0 + sn * u + c * v), 1, 1); };
    // 띠 바탕·차오름(회전 사각형, 반투명이라 가장자리 번짐은 아래 도트 테두리가 덮음)
    ctx.setTransform(1, 0, 0, 1, Math.round(X0), Math.round(Y0)); ctx.rotate(a);
    ctx.globalAlpha = 0.24 * fade; ctx.fillStyle = DZ.fill; ctx.fillRect(0, -hw, L, Wd);
    ctx.globalAlpha = (0.35 + z.k * 0.3) * fade; ctx.fillStyle = DZ.fill; ctx.fillRect(0, -hw, Math.round(L * z.k), Wd);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const thin = Wd <= 4, edgeC = hot ? DZ.hot : DZ.fill;
    // (0.8) 도트 테두리 + 화살촉(변하지 않는 부분)은 경로별로 한 번만 그려 스프라이트로 캐시 → 매 프레임 점 수백 개 fillRect 제거(모양 동일)
    const key = `${Math.round(wx)},${Math.round(wy)},${a.toFixed(3)},${L},${Wd},${hot ? 1 : 0}`;
    let spr = zSpr.get(key);
    const seen = (zSeen.get(key) || 0) + 1; if (!spr) { if (zSeen.size > 200) zSeen.clear(); zSeen.set(key, seen); }
    if (!spr && seen < 3) {                                           // 경로가 매 프레임 바뀌는 중(조준 추적)이면 캐시하지 않고 바로 그림
      if (!thin) for (let u = 0; u <= L; u++) { P(u, -hw - 1, DZ.dark, 0.75); P(u, hw + 1, DZ.dark, 0.75); P(u, -hw, edgeC, 1); P(u, hw, edgeC, 1); }
      else for (let u = 0; u <= L; u++) { P(u, -1, DZ.dark, 0.5); P(u, 1, DZ.dark, 0.5); P(u, 0, DZ.fill, 0.7); }
      const ah = thin ? 3 : hw + 2;
      for (let v = -ah; v <= ah; v++) for (let u = 0; u <= ah - Math.abs(v); u++) P(L - 2 + u, v, u === ah - Math.abs(v) ? edgeC : DZ.fill, u === ah - Math.abs(v) ? 1 : 0.55);
    } else if (!spr) {
      if (zSpr.size > 48) zSpr.clear();
      const pts = [], Q = (u, v, col, al) => pts.push([Math.round(wx + c * u - sn * v), Math.round(wy + sn * u + c * v), col, al]);
      if (!thin) for (let u = 0; u <= L; u++) { Q(u, -hw - 1, DZ.dark, 0.75); Q(u, hw + 1, DZ.dark, 0.75); Q(u, -hw, edgeC, 1); Q(u, hw, edgeC, 1); }
      else for (let u = 0; u <= L; u++) { Q(u, -1, DZ.dark, 0.5); Q(u, 1, DZ.dark, 0.5); Q(u, 0, DZ.fill, 0.7); }
      const ah = thin ? 3 : hw + 2;
      for (let v = -ah; v <= ah; v++) for (let u = 0; u <= ah - Math.abs(v); u++) Q(L - 2 + u, v, u === ah - Math.abs(v) ? edgeC : DZ.fill, u === ah - Math.abs(v) ? 1 : 0.55);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      const cv = document.createElement("canvas"); cv.width = x1 - x0 + 1; cv.height = y1 - y0 + 1; const g = cv.getContext("2d");
      for (const [X, Y, col, al] of pts) { g.globalAlpha = al; g.fillStyle = col; g.clearRect(X - x0, Y - y0, 1, 1); g.fillRect(X - x0, Y - y0, 1, 1); }   // 같은 점은 마지막 색으로(원래 그리기 순서와 같게 덮어씀)
      spr = { cv, x0, y0 }; zSpr.set(key, spr);
    }
    if (spr) { ctx.globalAlpha = fade; ctx.drawImage(spr.cv, Math.round(spr.x0 - ox), Math.round(spr.y0 - oy)); }
    // 흐르는 쐐기: 간격 9도트, 시간에 따라 앞으로. 차오른 구간은 밝게
    const gap = thin ? 6 : 9, off = (T * (thin ? 30 : 22)) % gap, ch = thin ? 1 : Math.min(hw - 1, 4);
    for (let u = off; u < L - 4; u += gap) {
      const al = u < L * z.k ? 1 : 0.65, col = DZ.hot;
      if (thin) { P(u, 0, col, al); P(u + 1, 0, col, al); continue; }
      for (let v = -ch; v <= ch; v++) { P(u - Math.abs(v), v, col, al); P(u - Math.abs(v) - 1, v, col, al * 0.6); }
    }
    // 끝 화살촉: 위 캐시 스프라이트에 포함
  }
  // 예고 표시: 원거리 = 조준 점선(짧게) · 돌격 = 돌격 경로 점선 · 도둑 = 웅덩이에서 빨려 드는 방울
  function teleMark(e, K, frame) {
    if(e.alt)return;
    const blink = (frame >> 2) % 2 ? 3 : 12;
    if (K.tier === "boss") {                                                   // 보스 패턴 예고
      if (e.pat === "ring") ring(e.x, e.y - 4, 10 + (frame % 8), blink, 0.8, true);
      else if (e.pat === "summon") ring(e.x, e.y, 24, 13, 0.7, true);
      else if (e.pat === "prism") { const c = [3, 5, 17][(frame >> 2) % 3]; ring(e.x, e.y - 6, 18, c, 0.9); }
      return;
    }
    if (K.thief && e.prey) { const t = (frame % 12) / 12; px(e.prey.x + (e.x - e.prey.x) * t, e.prey.y + (e.y - e.prey.y) * t, (GOO.colors[e.prey.col] || GOO.colors.red).pal[0], 2, 2); }
  }
  function bar(x, y, w, f, chip, flash, col) {
    const x0 = Math.round(x - w / 2);
    px(x0 - 1, y - 1, 1, w + 2, 4);
    px(x0, y, 15, w, 2);
    px(x0, y, 12, Math.round(w * chip), 2);                       // 잔상(흰색)
    px(x0, y, flash ? 12 : col, Math.round(w * f), 2);
    if (!flash && col !== 3) px(x0, y, 12, Math.round(w * f), 1);
  }
  const toScreen = (x, y) => ({ x:x-ox-screenShiftX,y:y-oy-screenShiftY });
  const addRing = (x, y, r0, max, c, life) => st.rings.push({ x, y, r: r0, max, life, c });
  return { draw, onEvent, toScreen, reactionY:(id,y)=>(heads.get(id)??(y-16))-19, burst, ring: addRing, bakes };
}
