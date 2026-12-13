// 렌더 어댑터: core 상태는 읽기만. 카메라·연출(스프링·파티클·흔들림·체력바)은 시각 전용 상태. Unity: Camera + SpriteRenderer + FeelController
import { CFG, ENEMIES, PALETTE, JUICE, SKINS, GOO, FOREST, DANGER, META, SKILLS as SK0, SKILLS } from "./data.js";
const SK = { devour: SK0.devour.base };

const T = CFG.tile, J = JUICE, SP = J.spring;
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
const RGB = PALETTE.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
function paint(im, x, y, c) { const o = (y * CH + x) * 4, r = RGB[c]; im.data[o] = r[0]; im.data[o + 1] = r[1]; im.data[o + 2] = r[2]; im.data[o + 3] = 255; }
function buildGround(cx, cy) {
  const c = document.createElement("canvas"); c.width = c.height = CH;
  const g = c.getContext("2d"), im = g.createImageData(CH, CH), x0 = cx * CH, y0 = cy * CH, G = new Uint8Array(NW * NW);
  for (let j = 0; j < NW; j++) for (let i = 0; i < NW; i++) G[j * NW + i] = isGrass(x0 + (i - 1) * CELL + 1, y0 + (j - 1) * CELL + 1) ? 1 : 0;
  for (let py = 0; py < CH; py++) for (let px = 0; px < CH; px++) {
    const i = (px >> 1) + 1, j = (py >> 1) + 1, k = j * NW + i, wx = x0 + px, wy = y0 + py, h = hash(wx, wy);
    let col;
    if (G[k]) {                                                     // 풀: 아래가 모래면 짙은 턱(입체감)
      const F = FOREST.field; col = !G[k + NW] && (py & 1) ? F.dark : !G[k - NW] && !(py & 1) ? F.edge : h < 0.035 ? F.edge : F.grass;   // 테두리·그늘 = 풀색의 어두운 단계
    } else {                                                        // 모래: 위가 풀이면 그림자
      col = G[k - NW] && !(py & 1) ? FOREST.field.sandShade : h < 0.02 ? FOREST.field.sandShade : h > 0.992 ? 12 : 7;   // 모래 그늘 = 모래의 어두운 단계
    }
    paint(im, px, py, col);
  }
  g.putImageData(im, 0, 0);
  for (let ty = 0; ty < CH / 16; ty++) for (let tx = 0; tx < CH / 16; tx++) {      // 장식: 꽃 · 조약돌
    const wx = x0 + tx * 16 + 6, wy = y0 + ty * 16 + 7, h = hash(wx >> 4, wy >> 4 ^ 77);
    if (h < 0.06 && isGrass(wx, wy)) { g.fillStyle = PALETTE[12]; g.fillRect(tx * 16 + 5, ty * 16 + 7, 3, 1); g.fillRect(tx * 16 + 6, ty * 16 + 6, 1, 3); g.fillStyle = PALETTE[3]; g.fillRect(tx * 16 + 6, ty * 16 + 7, 1, 1); }
    else if (h > 0.96 && !isGrass(wx, wy)) { g.fillStyle = PALETTE[14]; g.fillRect(tx * 16 + 6, ty * 16 + 8, 4, 2); g.fillStyle = PALETTE[12]; g.fillRect(tx * 16 + 6, ty * 16 + 8, 2, 1); }
  }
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
function buildLobby(L) {
  const W = L.w + LM * 2, H = L.h + LM * 2, ox = LM, oy = LM, mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const back = mk(), front = mk(), g = back.getContext("2d"), f = front.getContext("2d");
  const D = FOREST.depth.map(r => r.map(rgbOf)), FL = rgbOf(FOREST.floor);
  const G = 15, pts = (cx, cy) => [cx * G + 2 + hash(cx, cy + 50) * (G - 4), cy * G + 2 + hash(cx + 90, cy) * (G - 4), 0.7 + hash(cx * 7 + 3, cy * 13 + 1) * 0.55];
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
      const [px0, py0, sc] = pts(cx + i, cy + j), dd = Math.hypot((X - px0) * 0.95, (Y - py0) * 1.08) / (G * 0.78 * sc);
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
  const G0 = rgbOf(8), GS = rgbOf(FOREST.edgeShade);
  for (let y = -2; y < L.h + 2; y++) for (let x = -2; x < L.w + 2; x++) {
    const X = x + ox, Y = y + oy; if (mask[Y * W + X]) continue;
    let sh = false; for (let t = 1; t <= 3; t++) if (mask[(Y - t) * W + X]) { sh = true; break; }
    put(bi, X, Y, sh ? GS : G0);
  }
  for (let i = 0; i < bi.data.length; i += 4) if (!bi.data[i + 3]) { bi.data[i] = FL[0]; bi.data[i + 1] = FL[1]; bi.data[i + 2] = FL[2]; bi.data[i + 3] = 255; }
  g.putImageData(bi, 0, 0); f.putImageData(fi, 0, 0);
  // 잔디 포기(2도트 폭 ㅅ 모양)
  g.fillStyle = hex(FOREST.grassTuft);
  for (let i = 0; i < 46; i++) { const x = ox + 6 + hash(i, 41) * (L.w - 12) | 0, y = oy + 8 + hash(i, 42) * (L.h - 14) | 0; if (mask[y * W + x] || mask[(y - 4) * W + x]) continue;
    g.fillRect(x - 2, y - 2, 1, 2); g.fillRect(x, y - 3, 1, 3); g.fillRect(x + 2, y - 2, 1, 2); }
  // 워프 게이트로 가는 흙길(징검돌)
  for (let y = L.spawn.y - 8, i = 0; y > 66; y -= 12, i++) { const x = L.w / 2 + Math.round(Math.sin(i * 1.3) * 6); gCircle(g, ox + x, oy + y + 1, 5, 15, 0.55); gCircle(g, ox + x, oy + y, 5, 15, 0.55); gCircle(g, ox + x, oy + y - 1, 4, 7, 0.5); g.fillStyle = PALETTE[12]; g.fillRect(ox + x - 2, oy + y - 2, 2, 1); }
  // 꽃·버섯·덤불·돌 장식(외톨이 1점 없이 2도트 이상 덩어리)
  for (let i = 0; i < 40; i++) { const x = Math.round(ox + 8 + hash(i, 9) * (L.w - 16)), y = Math.round(oy + 10 + hash(i, 10) * (L.h - 18));
    if (Math.abs(x - ox - L.w / 2) < 20 || mask[y * W + x] || mask[(y + 3) * W + x]) continue;
    if ([...L.objs, ...(L.deco || [])].some(o => Math.abs(x - ox - o.x) < 34 && y - oy > o.y - 52 && y - oy < o.y + 12)) continue;   // 오브젝트와 겹치는 덤불·돌·꽃은 안 그림
    const near = -roomD(x - ox, y - oy) < 30, P0 = FOREST.depth[0];
    if (i % 5 === 0 && near) { gCircle(g, x, y, 6, P0[0], 0.6); gCircle(g, x, y - 1, 5, P0[1], 0.55); gCircle(g, x - 2, y - 2, 2, P0[3], 0.7); gCircle(g, x + 2, y + 1, 3, P0[2], 0.4); g.fillStyle = PALETTE[3]; g.fillRect(x + 2, y - 3, 2, 2); g.fillRect(x - 4, y, 2, 2); }   // 덤불(열매 2×2)
    else if (i % 5 === 1) { g.fillStyle = PALETTE[1]; g.fillRect(x - 3, y - 1, 6, 3); g.fillStyle = PALETTE[15]; g.fillRect(x - 2, y - 1, 4, 2); g.fillStyle = PALETTE[13]; g.fillRect(x - 2, y - 1, 2, 1); }   // 돌
    else if (i % 5 === 2) { g.fillStyle = PALETTE[1]; g.fillRect(x - 2, y - 3, 5, 3); g.fillStyle = PALETTE[3]; g.fillRect(x - 1, y - 3, 3, 2); g.fillStyle = PALETTE[12]; g.fillRect(x - 1, y, 3, 2); }   // 버섯
    else { g.fillStyle = PALETTE[[3, 12, 5, 7][i % 4]]; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }   // 꽃(십자 5도트)
  return { back, front };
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
const SHADOW_OF = { red: 37, blue: 32, yellow: 27, wild: 34 };     // 적 색 → 그림자(같은 색의 어두운 단계)
const DZ = Object.fromEntries(Object.entries(DANGER).map(([k, v]) => [k, hex(v)]));   // 공격 범위 색(팔레트)
const NOJ = { shake: () => ({ x: 0, y: 0 }), flash: () => false, hidden: () => false, blinking: () => false };
export function createRenderer(ctx, atlas, hooks = {}) {
  const R = atlas.rects, img = atlas.canvas;
  let ox = 0, oy = 0;                                                    // 월드→화면 오프셋(정수 도트)
  const spr = (id, x, y) => { const r = R[id]; ctx.drawImage(img, r.x, r.y, r.w, r.h, Math.round(x - ox), Math.round(y - oy), r.w, r.h); };
  const cen = (id, x, y) => { const r = R[id]; spr(id, x - (r.w >> 1), y - (r.h >> 1)); };
  const squish = (id, fx, fy, sx, sy, dx, dy) => {
    const r = R[id]; ctx.save(); ctx.translate(Math.round(fx - ox), Math.round(fy - oy)); ctx.scale(sx, sy);
    ctx.drawImage(img, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h); ctx.restore();
  };
  const px = (x, y, c, w = 1, h = 1) => { ctx.fillStyle = PALETTE[c]; ctx.fillRect(Math.round(x - ox), Math.round(y - oy), w, h); };
  const ring = (x, y, r, c, ry = 0.8, skip = 0) => {
    const n = Math.max(8, r * 3 | 0);
    for (let i = 0; i < n; i++) { if (skip && i % 2) continue; const a = i / n * Math.PI * 2; px(x + Math.cos(a) * r, y + Math.sin(a) * r * ry, c); }
  };
  // 타원(웅덩이·장판·폭탄): 모양별로 한 번만 그려 캐시 → 매 프레임 fillRect 수천 번 대신 drawImage 1번
  const discC = new Map();
  const disc = (x, y, r, fill, rim, ry = 0.6, dither = false) => {
    const R0 = Math.max(1, Math.round(r)), h = Math.max(1, Math.round(R0 * ry)), key = `${R0},${h},${fill},${rim},${dither ? 1 : 0}`;   // 팔레트가 늘어도 키 충돌 없음
    let c = discC.get(key);
    if (!c) {
      if (discC.size > 400) discC.clear();
      c = document.createElement("canvas"); c.width = R0 * 2 + 1; c.height = h * 2 + 1;
      const g = c.getContext("2d");
      for (let dy = -h; dy <= h; dy++) {
        if (dither && dy & 1) continue;
        const w = Math.round(R0 * Math.sqrt(1 - (dy / (h + 0.5)) ** 2));
        g.fillStyle = PALETTE[fill]; g.fillRect(R0 - w, h + dy, w * 2 + 1, 1);
        g.fillStyle = PALETTE[rim]; g.fillRect(R0 - w, h + dy, 1, 1); g.fillRect(R0 + w, h + dy, 1, 1);
      }
      c._r = R0; c._h = h; discC.set(key, c);
    }
    ctx.drawImage(c, Math.round(x - ox) - c._r, Math.round(y - oy) - c._h);
  };

  // 은은한 간접 조명: 같은 팔레트 색을 아주 옅게 '스크린' 합성으로 2단 원(계단식, 그라데이션 없음). 사용자 결정 예외(반투명)
  const lobbyOrder = L => L._order || (L._order = [...L.objs, ...(L.deco || [])].sort((a, b) => a.y - b.y));   // 매 프레임 정렬·배열 생성 안 함
  const glow = (x, y, r, c, a) => { if (a <= 0 || hooks.lowFx?.()) return; ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = a; disc(x, y, r, c, c, 0.6); disc(x, y, Math.max(2, Math.round(r * 0.55)), c, c, 0.6); ctx.restore(); };
  const ground = new Map();
  let lobbyC = null;
  // 옷장 나무: 큰 나무 줄기에 옷장 문 · 가지에 걸린 모자
  const SH = FOREST.shadow;                                                                  // 오브젝트 바닥 그림자(테마 색)
  // 슬라임 연못(스킨 고르기): 이끼 낀 돌 테두리 + 지금 스킨 색 점액 물 · 물결 · 떠오르는 방울 · 가끔 눈만 빼꼼 · 새 스킨이면 빨간 느낌표
  function drawPond(o, t, frame, s) {
    const x = o.x, y = o.y, K = SKINS[s.skin] || SKINS.base, [cl, cm, cd] = K.idx, RX = 22, RY = 10;
    disc(x + 1, y + 3, RX + 7, SH.pond, SH.pond, 0.48);                                    // 그림자(짙은 청록)
    disc(x, y + 1, RX + 6, 34, 34, 0.5);                                                   // 돌 테두리 바닥(외곽선 = 돌의 어두운 색)
    disc(x, y, RX + 5, 15, 15, 0.5);
    disc(x, y + 1, RX + 1, 1, 1, RY / (RX + 1));                                           // 물 외곽선
    disc(x, y + 1, RX, cd, cd, RY / RX);                                                   // 깊은 곳
    disc(x, y, RX - 1, cm, cm, (RY - 1.5) / (RX - 1));                                     // 몸통
    disc(x - 5, y - 4, 9, cl, cl, 0.22);                                                   // 위쪽 빛 띠
    px(x - 12, y - 4, 12, 3, 1); px(x + 8, y - 5, 12, 2, 1);                              // 반사
    const k = (t % 1.6) / 1.6, rx0 = (hash(Math.floor(t / 1.6), 3) - 0.5) * 18;
    if (k < 0.85) ring(x + rx0, y + 2, 2 + k * 9, cl, 0.4, 1);
    for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3) % 1, bx = x - 12 + i * 11 + Math.round(Math.sin(t * 2 + i) * 1);
      if (q < 0.8) { px(bx, y + 4 - Math.round(q * 8), cl, 2, 2); px(bx, y + 4 - Math.round(q * 8), 12, 1, 1); } else ring(bx + 1, y - 3, 3, cl, 0.6, 1); }
    const pk = (t % 6) / 6; if (pk > 0.72) { const up = Math.round(Math.sin((pk - 0.72) / 0.28 * Math.PI) * 4);
      if (up > 0) { disc(x + 6, y + 2 - up, 6, cm, cd, 0.6); px(x + 3, y - up, 1, 2, 2); px(x + 8, y - up, 1, 2, 2); px(x + 3, y - up, 12, 1, 1); px(x + 8, y - up, 12, 1, 1); } }
    // 돌 테두리: 타원 둘레 돌 16개(외곽선 1 · 윗면 빛 · 아랫면 그늘) · 이끼 = 연두
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + 0.2, sx = Math.round(x + Math.cos(a) * (RX + 3)), sy = Math.round(y + Math.sin(a) * (RY + 3)), w = 5 + (i % 3 === 0 ? 1 : 0), L = sx - (w >> 1);
      px(L - 1, sy - 3, 34, w + 2, 6); px(L, sy - 2, 14, w, 3); px(L, sy - 2, 13, w - 2, 1); px(L, sy + 1, 15, w, 1); px(L + w - 1, sy - 1, 15, 1, 2);
      if (i % 4 === 1) { px(L, sy - 3, 22, 3, 1); px(L + 1, sy - 4, 22, 2, 1); px(L + 1, sy - 4, 21, 1, 1); } }
    glow(x, y, RX + 2, cl, 0.08 + 0.03 * Math.sin(t * 1.5));                               // 물빛(은은하게)
    if (s.flags && s.flags.pond) bang(x, y - 24 + ((frame >> 4) % 2), frame);
  }
  // 빨간 느낌표 말풍선(픽셀): 새 항목 알림
  function bang(x, y, frame) {
    px(x - 4, y - 9, 1, 9, 13); px(x - 3, y - 8, 3, 7, 11); px(x - 3, y - 8, 12, 2, 1);   // 몸통
    px(x - 1, y + 4, 1, 3, 2); px(x, y + 4, 3, 1, 1);                                       // 꼬리
    px(x, y - 6, 12, 2, 5); px(x, y + 0, 12, 2, 2);                                         // 느낌표
  }
  // 명예의 전당: 살짝 위에서 본 2단 돌 받침(윗면이 보임) + 황금 트로피(잔 입구 = 타원) · 받침 앞면 보석 3개 = 얻은 명예
  const HONOR_IDS = ["hero", "knight", "adventurer"];
  function drawHall(o, t, frame, s) {
    const x = o.x, y = o.y, H = (s.flags && s.flags.honors) || [];
    disc(x + 2, y + 1, 18, SH.hall, SH.hall, 0.3);                                              // 그림자(금 갈색)
    glow(x, y - 26, 24, 26, 0.09 + 0.03 * Math.sin(t * 1.6));                                  // 금빛 간접 조명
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
    if (H.length && (frame >> 3) % 10 === 0) { px(x - 8, y - 42, 12, 1, 3); px(x - 9, y - 41, 12, 3, 1); }
    if (s.flags && s.flags.hall) bang(x + 18, y - 40 + ((frame >> 4) % 2), frame);
  }
  function drawTree(o) { const c = makeTree(TREE_SHAPE[o.v] || TREE_SHAPE.green); disc(o.x + 2, o.y + 1, 14, SH.tree, SH.tree, 0.28); ctx.drawImage(c, Math.round(o.x - ox) - c._x, Math.round(o.y - oy) - c._y); }
  // 워프 게이트: 무너진 폐허 속 이끼 낀 아치 + 포털(어지럽지 않게: 색 고정 동심원 + 천천히 한 줄 물결만)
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
    if (frame % 16 === 0) burst(x + rnd(-8, 8), y - 6, 1, [31, 12], 6, 1.1, -12);                                     // 떠오르는 빛(드물게)
  }
  // 점액 제단(판 밖 성장): 돌 받침 위 초록 점액 덩어리가 출렁 + 젤리 방울이 떠오름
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
  // 떠돌이 상인: 살짝 위에서 본 나무 포장마차(짐칸 윗면·차양 지붕이 보임) + 손잡이를 잡은 두건 상인 · 등불 간접 조명. 로비에선 움직이지 않음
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
  const LOBJ = { gate: drawGate, pond: drawPond, hall: drawHall, altar: drawAltar, tree: drawTree, cart: drawCart };
  const HONOR_COL = Object.fromEntries((META.honors || []).map(H => [H.id, H.col]));
  const st = { knights: [], cam: null, face: "", globMarks: [], parts: [], gooT: 0, goo: [], ghosts: [], rings: [], sucks: [], deaths: [], red: 0,
    oreFx: new Map(), q: sp(), u: sp(), hop: 0, moveT: 0, lastHopSign: 1, ghostN: 0, en: new Map(), vw: 320, vh: 180, lift: 0 };
  const oreJ = id => { let o = st.oreFx.get(id); if (!o) st.oreFx.set(id, o = { shake: 0, flash: 0, nx: 0 }); return o; };
  const enJ = id => { let o = st.en.get(id); if (!o) st.en.set(id, o = { q: sp(), chip: 1, chipT: 0, shake: 0, flash: 0 }); return o; };
  const burst = (x, y, n, cols, spd, life, grav = 0, up = 0, size = 0) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * rnd(0.35, 1);
      st.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life: life * rnd(0.6, 1), c: cols[i % cols.length], g: grav, z: size || (Math.random() < 0.25 ? 2 : 1) });
    }
    const PM = hooks.lowFx?.() ? 140 : 260; if (st.parts.length > PM) st.parts.splice(0, st.parts.length - PM);   // 파티클 상한(저사양 자동 축소)
  };
  // ── 스킬 연출(5단계 트리): 바닥 효과 · 적 상태 · 순간 이펙트 ──
  const lineFx = (x0, y0, x1, y1, c, w = 2, step = 3) => { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, d / step | 0); for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n - (w >> 1), y0 + (y1 - y0) * i / n - (w >> 1), c, w, w); };
  function groundFx(s, frame) {
    for (const k of s.cracks || []) {                                   // 균열: 지그재그 금(2도트) · 사라질 때 깜빡
      if (k.t < 0.2 && (frame >> 1) % 2) continue;
      const n = 6, j = (k.x * 3 + k.y) | 0; let lx = k.x, ly = k.y;
      for (let i = 1; i <= n; i++) { const u = k.len * i / n, w = ((j + i * 7) % 5 - 2) * 1.2, x = k.x + k.ux * u - k.uy * w, y = k.y + k.uy * u + k.ux * w * 0.75; lineFx(lx, ly, x, y, i < 3 ? 1 : 34, 2, 2); lx = x; ly = y; }
    }
    if (s.quake) { const q = s.quake; ring(q.x, q.y, q.r, 15, 0.75, 1); if (frame % 3 === 0) { const a = Math.random() * 6.283, d = Math.random() * q.r; burst(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d * 0.75, 2, [15, 14], 30, 0.3, 80, 20, 2); } }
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
    if (e.evo > 0 && !e.evolved) { const P = (GOO.colors[e.evoCol] || GOO.colors.red).pal, warn = e.evo >= CFG.evo.warn;   // 진화 게이지(점) · 직전엔 깜빡이는 고리
      for (let i = 0; i < CFG.evo.need; i++) px(e.x - CFG.evo.need + i * 2, e.y + 4, i < e.evo ? P[0] : 1, 2, 1);
      if (warn && (frame >> 2) % 2) ring(e.x, e.y - 3 - lift, R0 + 4, P[0], 0.8, 1); }
    if (e.evolved) { const P = (GOO.colors[e.col] || GOO.colors.red).pal, cy = e.y - R0 * 2 - 4 - lift; px(e.x - 4, cy, 1, 9, 3); px(e.x - 3, cy + 1, P[0], 7, 1); px(e.x - 4, cy - 2, 1, 2, 2); px(e.x - 1, cy - 3, 1, 3, 3); px(e.x + 3, cy - 2, 1, 2, 2); px(e.x, cy - 2, P[0], 1, 2);   // 진화 엘리트 = 색 왕관
      if ((frame + e.id) % 12 === 0) burst(e.x + rnd(-R0, R0), e.y - lift, 1, [P[0], 12], 15, 0.4, -30); }
    const top = e.y - (K.r * (K.scale || 1)) * 2 - lift, R0 = K.r * (K.scale || 1);
    if (e.goopT > 0 || e.inf) { const dy = (frame + e.id * 7) % 24; px(e.x - R0 + 1, e.y - R0 - lift, 9, 3, 2); if (dy < 16) px(e.x + R0 - 3, e.y - R0 + 2 + (dy >> 2) - lift, e.inf ? 8 : 9, 2, 2); }   // 점액이 묻어 흘러내림
    if (e.inf && (frame + e.id) % 10 === 0) burst(e.x + rnd(-R0, R0), e.y - lift, 1, [8, 9], 15, 0.4, 120);
    if (e.fuseT > 0 && e.fuseT < 1.2 && (frame >> 2) % 2) ring(e.x, e.y - 2 - lift, R0 + 3, e.fuseT < 0.5 ? 12 : 8, 0.8, 1);   // 곧 터짐
    if (e.cond > 0) for (let i = 0; i < e.cond; i++) px(e.x - 5 + i * 2, top - 3, 9, 1, 2);
    if (e.encT > 0) { const k = e.encT / SKILLS.shot.base.cond.hold, r = Math.round((R0 + 6) * (0.55 + 0.45 * k)); disc(e.x, e.y - 3 - lift, r, 9, 10, 0.95, true); px(e.x - r * 0.5, e.y - 3 - r * 0.6 - lift, 12, 2, 2); }   // 점액 구체에 갇힘 → 압축
    if (e.acidT > 0) { if ((frame + e.id * 3) % 14 < 3) px(e.x + rnd(-R0, R0) - 1, e.y - R0 - lift, 6, 2, 2); if (e.melt) for (let i = 0; i < e.melt; i++) px(e.x - 6 + i * 2, top - 6, 6, 1, 2); }
  }
  function fxEvent(e, s) {
    const p = s.p, r = e.r || 12, ring2 = (c1, c2) => st.rings.push({ x: e.x, y: e.y, r: 3, max: r, life: 0.28, c: c1 }, { x: e.x, y: e.y, r: 2, max: r * 0.6, life: 0.34, c: c2 });
    switch (e.k) {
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

  function onEvent(e, s) {
    const p = s.p;
    switch (e.type) {
      case "dash": { const K = (SKINS[s.skin] || SKINS.base).idx; kickDir(e.dx, e.dy, J.dashStretch); st.u.x = -0.12; burst(p.x - e.dx * 4, p.y + 3 - e.dy * 4, 6, [K[0], K[1], 12], 45, 0.28); break; }   // 돌진 먼지 = 스킨 색
      case "dashEnd": { const K = (SKINS[s.skin] || SKINS.base).idx; st.q.x = J.landSquash * 0.7; st.q.v = 0; burst(p.x, p.y + 3, 4, [K[1], K[0]], 25, 0.25); break; }
      // 타격·처치의 파편·흔들림·번쩍임은 JuiceManager(juice.js)가 처리. 여기선 몸 반응만
      case "hit": if (e.counter) burst(e.x, e.y, 8, [6, 12], 110, 0.25); st.q.x = -0.25; st.q.v = 0; break;
      case "dmg": { const o = enJ(e.id); o.q.x = Math.max(o.q.x, e.src === "pool" || e.src === "aura" || e.src === "burn" ? 0.08 : 0.4); o.shake = 0.18; o.chipT = 0.35; break; }
      case "knight": st.knights.push({ x: e.x, y: e.y, a: e.a, t: 0 }); break;
      case "poof": burst(e.x, e.y - 2, 6, [12, 13, 15], 30, 0.45, 0, 10); break;
      case "kill": st.en.delete(e.id); if (e.eaten) { st.sucks.push({ x: e.x, y: e.y, t: 0, kind: e.kind, col: e.col }); st.u.v += J.gulp; }
        else if (!e.boss) st.deaths.push({ x: e.x, y: e.y, t: 0, kind: e.kind, col: e.col, sz: ENEMIES[e.kind].scale || 1 }); break;   // 사망: 흰 번쩍 → 옆으로 퍼지며 납작
      case "hopLand": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r, life: 0.3, c: 3 }); burst(e.x, e.y + 2, 8, [13, 12], 60, 0.3, 80, 10); break;
      case "shroomBoom": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r + 4, life: 0.35, c: 7 }); burst(e.x, e.y, 18, [3, 7, 12], 120, 0.45, 80, 20); break;
      case "bossPhase": st.rings.push({ x: e.x, y: e.y - 6, r: 6, max: 60, life: 0.6, c: 3 }); st.rings.push({ x: e.x, y: e.y - 6, r: 2, max: 40, life: 0.5, c: 12 }); burst(e.x, e.y - 6, 30, [3, 2, 12], 150, 0.6, 60, 20); st.red = 0.25; break;
      case "bump": st.q.x = 0.25; st.q.v = 0; break;
      case "absorb": { const P = GOO.colors[e.col].pal; st.rings.push({ x: e.x, y: e.y + 2, r: 7, max: 2, life: 0.2, c: P[0] }); burst(p.x, p.y - 2, 5, P, 40, 0.35, -40); st.u.v += 4; break; }
      case "gooOn": { const P = GOO.colors[e.col].pal; st.rings.push({ x: p.x, y: p.y - 2, r: 4, max: 22, life: 0.4, c: P[0] }); burst(p.x, p.y, 12, P, 80, 0.5, 60, 10); st.u.v += 10; break; }
      case "bossLand": st.rings.push({ x: e.x, y: e.y, r: 6, max: 48, life: 0.5, c: 12 }); burst(e.x, e.y, 30, [13, 12, 11], 140, 0.6, 120, 30); break;
      case "bossSlam": st.rings.push({ x: e.x, y: e.y, r: 4, max: e.r + 6, life: 0.35, c: 3 }); burst(e.x, e.y, 20, [3, 2, 12], 120, 0.5, 120, 30); break;
      case "bossSummon": burst(e.x, e.y, 16, [13, 14, 12], 90, 0.5); break;
      case "prism": { const P = GOO.colors[e.col].pal; st.rings.push({ x: e.x, y: e.y - 6, r: 6, max: 44, life: 0.5, c: P[0] }); burst(e.x, e.y - 6, 24, P, 120, 0.6, 100, 20); break; }
      case "spit": st.q.x = -0.35 * (Math.abs(e.dx) - Math.abs(e.dy)); st.q.v = 0; st.u.x = 0.2; break;
      case "spitLand": { const P = GOO.colors[e.col].pal; st.rings.push({ x: e.x, y: e.y, r: 3, max: 16, life: 0.25, c: P[0] }); burst(e.x, e.y, 10, P, 80, 0.35, 120, 20, 2); break; }
      case "devour": st.u.x = 0.25; st.u.v = 0; st.rings.push({ x: e.x, y: e.y, r: 10, max: 2, life: 0.18, c: 8 });
        if (e.lunge) { st.q.x = 0.4; st.q.v = 0; st.rings.push({ x: e.x, y: e.y, r: 4, max: (SK.devour.area.r * 0.8) | 0, life: 0.22, c: 3 }); } break;
      case "wave": st.rings.push({ x: e.x, y: e.y, r: 3, max: e.r, life: 0.25, c: 12 }); burst(e.x, e.y + 3, 8, [13, 12], 60, 0.3); break;
      case "shoot": st.q.x = -0.15 * (Math.abs(e.dx) - Math.abs(e.dy)); st.q.v = 0; burst(p.x + e.dx * 7, p.y + e.dy * 7, 2, [8, 9], 30, 0.15); break;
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
      case "hurt": burst(p.x, p.y, 12, [3, 2, 8], 85, 0.45, 120, 20); st.red = 0.22; st.q.x = rnd(-0.4, 0.4); st.u.x = -0.25; break;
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
      case "perfect": st.rings.push({ x: p.x, y: p.y, r: 4, max: 34, life: 0.45, c: 12 }, { x: p.x, y: p.y, r: 2, max: 22, life: 0.35, c: 6 }); burst(p.x, p.y, 18, [12, 6, 7], 120, 0.5); break;
      case "multi": st.rings.push({ x: e.x, y: e.y, r: 4, max: 40 + e.n * 4, life: 0.5, c: 7 }); burst(e.x, e.y, 20, [7, 12, 3], 130, 0.6, 60); break;
      case "comboMark": st.rings.push({ x: p.x, y: p.y, r: 4, max: 60, life: 0.6, c: 3 }); burst(p.x, p.y, 24, [3, 7, 12, 6], 140, 0.7, 40, 20); break;
      case "slotOpen": st.rings.push({ x: p.x, y: p.y, r: 4, max: 50, life: 0.6, c: 7 }); st.u.v += 12; burst(p.x, p.y, 14, [7, 12, 3], 80, 0.6, 60); break;
      case "upgrade": st.rings.push({ x: p.x, y: p.y, r: 4, max: 40, life: 0.5, c: 7 }); st.u.v += 12; break;
      case "stone": st.u.v += 1.5; break;
      case "dead": burst(p.x, p.y, 30, [8, 9, 10, 3], 110, 0.9, 120, 30); break;
      case "oreHit": { const f = oreJ(e.id); f.shake = 0.2; f.flash = 0.07; f.nx = e.nx; burst(e.x, e.y - 6, 7, [14, 15, 13], 90, 0.35, 160, 30); burst(e.x, e.y - 8, 6, [31, 5, 12], 110, 0.4, 60, 20, 2); st.rings.push({ x: e.x, y: e.y - 5, r: 3, max: 14, life: 0.2, c: 31 }); break; }
      case "oreBreak": st.oreFx.delete(e.id); burst(e.x, e.y - 5, 16, [14, 15, 13, 1], 120, 0.5, 180, 40, 2); burst(e.x, e.y - 6, 10, [31, 5, 4], 90, 0.6, 40, 20); st.rings.push({ x: e.x, y: e.y - 4, r: 4, max: 22, life: 0.35, c: 5 }); break;
      case "manaPick": st.rings.push({ x: p.x, y: p.y - 2, r: 3, max: 16, life: 0.3, c: 31 }); burst(p.x, p.y - 4, 8, [31, 5, 12], 60, 0.45, -40); st.u.v += 6; break;
      case "manaBounce": burst(e.x, e.y, 2, [31, 12], 30, 0.2, 60, 10); break;
    }
  }

  function update(s, dt) {
    const p = s.p, frozen = dt === 0 && s.mode === "play";             // 히트 스톱 중: 연출 정지(카메라만)
    // 카메라: 중앙 데드존 안에선 고정, 벗어나면 그 방향으로 따라감
    if (!st.cam || st.cam.s !== s) st.cam = { s, x: p.x, y: p.y };
    const dz = (s.lobby ? CFG.camera.lobbyDead : CFG.camera.dead) * Math.min(st.vw, st.vh), c = st.cam, k = Math.min(1, CFG.camera.follow * dt);   // 로비: 넓은 데드존(화면이 덜 움직임)
    const ex = p.x - c.x, ey = p.y - c.y;
    const hold = s.lobby && s.near;                                       // 로비: 오브젝트 근처에선 카메라 고정 → 안내 말풍선이 화면에서 안 움직임
    if (!hold && Math.abs(ex) > dz) c.x += (ex - Math.sign(ex) * dz) * k;
    if (!hold && Math.abs(ey) > dz) c.y += (ey - Math.sign(ey) * dz) * k;
    if (s.lobby) {                                                  // 로비: 방이 화면보다 작으면 가운데 고정, 크면 방 밖이 너무 보이지 않게
      const L = s.lobby, mx = 24;
      const fitAx = (v, len, view) => len + mx * 2 <= view ? len / 2 : len <= view ? Math.max(len - view / 2, Math.min(view / 2, v))   // 방이 화면에 딱 들어가면 방 전체가 보이는 범위에서만
        : Math.max(view / 2 - mx, Math.min(len - view / 2 + mx, v));
      c.x = fitAx(c.x, L.w, st.vw); c.y = fitAx(c.y, L.h, st.vh);
    }
    st.red -= dt;
    if (frozen) return;
    const spd = Math.hypot(p.vx, p.vy), dashing = p.dashT > 0;
    const qT = dashing ? J.dashStretch * 0.7 * (Math.abs(p.dx) - Math.abs(p.dy)) : (Math.abs(p.vx) - Math.abs(p.vy)) / CFG.player.speed * 0.08;
    spStep(st.q, qT, dt); spStep(st.u, Math.sin(s.t * 3) * 0.03, dt, SP.k * 0.8, SP.d * 0.8);
    if (!dashing && spd > 12) {
      st.moveT += dt * J.hopRate * Math.min(1.2, spd / CFG.player.speed);
      const sn = Math.sin(st.moveT), sg = Math.sign(sn) || 1; st.hop = Math.abs(sn) * J.hopH;
      if (sg !== st.lastHopSign) { st.lastHopSign = sg; st.q.x = Math.max(st.q.x, J.landSquash * 0.5);
        st.goo.push({ x: p.x + rnd(-2, 2), y: p.y + 3, life: 2.5, c: (SKINS[s.skin] || SKINS.base).idx[Math.random() < 0.5 ? 1 : 0] }); hooks.step?.(); }
    } else st.hop = Math.max(0, st.hop - dt * 20);
    { const SL = p.slam; st.lift = SL && SL.ph === 1 ? Math.sin((1 - Math.max(0, SL.t) / SL.air) * Math.PI) * 72 * SL.air : 0; }   // 내려찍기 도약 높이
    if (dashing && (st.ghostN++ % J.ghostEvery === 0)) st.ghosts.push({ x: p.x, y: p.y, life: 0.16, sx: 1 + st.q.x, sy: 1 - st.q.x });
    for (const g of st.ghosts) g.life -= dt; st.ghosts = st.ghosts.filter(g => g.life > 0);
    if (s.goo && (st.gooT -= dt) <= 0) {                               // 흡수한 색이 몸에서 뚝뚝(슬라임은 먹은 걸 닮는다)
      st.gooT = 0.12; const on = Object.keys(s.goo).filter(c => s.goo[c] >= GOO.need);
      if (on.length) { const P = GOO.colors[on[(Math.random() * on.length) | 0]].pal; burst(p.x + rnd(-5, 5), p.y - rnd(2, 9), 1, P, 8, 0.45, 90); }
    }
    for (const q of st.parts) { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 3 * dt; q.life -= dt; }
    st.parts = st.parts.filter(q => q.life > 0);
    for (const g of st.goo) g.life -= dt; st.goo = st.goo.filter(g => g.life > 0).slice(-60);
    for (const r of st.rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 12); } st.rings = st.rings.filter(r => r.life > 0);
    for (const k of st.sucks) k.t += dt; st.sucks = st.sucks.filter(k => k.t < 0.14);
    for (const k of st.deaths) k.t += dt; if (st.deaths.length) st.deaths = st.deaths.filter(k => k.t < 0.24);
    for (const f of st.oreFx.values()) { f.shake -= dt; f.flash -= dt; }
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

  function drawWorld(s) {
    const cx0 = Math.floor(ox / CH), cy0 = Math.floor(oy / CH), cx1 = Math.floor((ox + st.vw) / CH), cy1 = Math.floor((oy + st.vh) / CH);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const k = cx + "," + cy;
      let gc = ground.get(k);
      if (!gc) { gc = buildGround(cx, cy); ground.set(k, gc); if (ground.size > 160) ground.delete(ground.keys().next().value); }
      ctx.drawImage(gc, cx * CH - ox, cy * CH - oy);
    }
  }

  // jv: JuiceManager.view (흔들림 오프셋·번쩍임·깜빡임). 로비 등에선 없음
  function draw(s, ui, frame, dt, vw, vh, jv = NOJ) {
    st.vw = vw; st.vh = vh;
    update(s, dt);
    const p = s.p, c = st.cam, sh = jv.shake();
    ox = Math.round(c.x - vw / 2) + sh.x; oy = Math.round(c.y - vh / 2) + sh.y;
    if (s.lobby) {
      if (!lobbyC || lobbyC.L !== s.lobby) { lobbyC = buildLobby(s.lobby); lobbyC.L = s.lobby; }   // 가로/세로 방 전환 시 다시 그림
      ctx.fillStyle = PALETTE[10]; ctx.fillRect(0, 0, vw, vh);
      ctx.drawImage(lobbyC.back, -LM - ox, -LM - oy);
      if (s.near) { const o = s.lobby.objs.find(q => q.id === s.near); if (o) ring(o.x, o.y + 4, 14 + Math.sin(s.t * 6), 12, 0.35, true); }   // 상호작용 원 = 바닥(오브젝트 뒤로 가려짐)
      const LO = lobbyOrder(s.lobby);
      for (const o of LO) if (o.y <= p.y) LOBJ[o.id](o, s.t, frame, s);                  // 슬라임보다 뒤
    } else drawWorld(s);
    // 쓰러진 적 자리 웅덩이(적 색): 25초 뒤부터 줄무늬로 흐려지고 40초에 사라짐
    for (const q of s.splats) {
      const age = s.t - q.t; if (age > 40) continue;
      const bug = q.kind !== "beetle", r = (bug ? 4 : 7) + (q.seed % 3) - 1 + Math.min(4, (q.n || 0)), [fill, rim] = (GOO.colors[q.col] || GOO.colors.red).pal;   // 도둑이 떨군 웅덩이는 큼
      disc(q.x, q.y + 2, r, fill, rim, 0.5, age > 25);
      if (age < 25) { px(q.x - r * 0.4, q.y + 1, 12); if (q.seed % 2) disc(q.x + r + 1, q.y + 3, 1, fill, rim, 1); }
    }
    for (const m of st.globMarks) if (m.life > 1.5 || (frame >> 2) % 2) disc(m.x, m.y + 1, m.r, 9, 10, 0.5, m.life < 3);   // 폭탄 자국
    for (const g of st.goo) if (g.life > 0.4 || (frame >> 1) % 2) px(g.x - 1, g.y, g.c, 2, 1);
    for (const q of s.pools) if (q.kind === "goo") {                                                   // 점액 웅덩이: 초록 · 거품
      const k = Math.min(1, q.life / 0.45), r = Math.max(2, Math.round(q.r * (0.6 + 0.4 * k))), sd = ((q.x * 5 + q.y * 11) | 0) & 3;
      disc(q.x, q.y + 1, r, 10, 10, 0.5); disc(q.x, q.y, r - 1, 9, 10, 0.5); if (r > 5) disc(q.x - 2, q.y - 1, Math.round(r * 0.45), 8, 8, 0.5);
      if ((frame + sd * 9) % 36 < 6 && r > 4) px(q.x + (sd & 1 ? 2 : -3), q.y - 1, 12, 2, 1);
    }
    for (const q of s.pools) if (q.kind !== "goo") {                                                   // 산성액: 걸쭉하게 묻은 덩어리(단색·짙은 테두리·빛) · 끝날 때 줄어듦
      const k = Math.min(1, q.life / 0.45), r = Math.max(2, Math.round(q.r * (0.55 + 0.45 * k))), sd = ((q.x * 7 + q.y * 13) | 0) & 3;
      disc(q.x, q.y, r, 23, 23, 0.5); disc(q.x + (sd & 1 ? 2 : -2), q.y + 1, Math.max(2, r - 2), 23, 23, 0.5);
      disc(q.x, q.y - 1, r - 1, 8, 22, 0.45); if (r > 3) disc(q.x + (sd & 2 ? 2 : -2), q.y, r - 3, 8, 8, 0.45);
      if (r > 3) px(q.x - (r >> 1), q.y - 2, 12, 2, 1);
    }

    groundFx(s, frame);
    // 그림자 (+1,+1)
    // 그림자: 발바닥 바로 아래 중심(+1,+1). 슬라임은 뛰어올라도 그림자는 바닥에 남고 작아짐
    for (const e of s.en) { const c = SHADOW_OF[e.col] || 34; ENEMIES[e.kind].r >= 5 ? disc(e.x + 1, e.y + 4, 6, c, c, 0.25) : disc(e.x + 1, e.y + 2, 3, c, c, 0.34); }   // 그림자 = 적 색의 어두운 색
    // 적 독 장판: 예고 = 깜빡이는 점선 원 + 안쪽이 차오름 / 활성 = 줄무늬(반투명) 독 웅덩이 + 거품
    for (const q of s.epools) {
      if (q.tele > 0) continue;                                              // 예고는 아래 붉은 하이라이트에서
      else if (q.life > 0.6 || (frame >> 2) % 2) { disc(q.x, q.y, q.r, 2, 1, 0.6, true); if (hash(q.x | 0, (frame >> 3) + (q.y | 0)) > 0.8) px(q.x + rnd(-q.r, q.r) * 0.6, q.y + rnd(-3, 3), 3, 2, 2); }
    }
    dangerZones(s);
    for (const g of s.drops) disc(g.x + 1, g.y + 3, 3, 34, 34, 0.34);
    for (const it of s.items) disc(it.x + 1, it.y + 2, 3, 37, 37, 0.34);
    const sw = Math.max(0.55, 1 - st.hop * 0.15) * (1 + st.q.x * 0.6) * p.size * Math.max(0.45, 1 - st.lift / 44);   // 도약 중엔 그림자가 작아짐
    const PSH = (SKINS[s.skin] || SKINS.base).idx[2];                    // 슬라임 그림자 = 스킨의 가장 어두운 색
    if (s.splitT <= 0) disc(p.x + 1, p.y + 3, Math.max(3, Math.round(6 * sw)), PSH, PSH, 0.25);
    for (const m of s.minis) disc(m.x + 1, m.y + 2, m.twin ? 5 : 3, PSH, PSH, 0.34);
    for (const m of s.blobs || []) disc(m.x + 1, m.y + 2, 3, 23, 23, 0.34);

    // 회복 하트 (둥실 + 반짝)
    for (const it of s.items) {
      const pop = Math.max(0, it.pop), y = it.y - 3 + Math.round(Math.sin(s.t * 4 + it.x) * 1) - pop * 30 * (1 - pop / 0.3);
      cen("heart", it.x, y);
      if ((frame + (it.x | 0)) % 40 < 4) px(it.x + 2, y - 3, 12);
    }
    // 강화석 (둥실)
    for (const g of s.drops) cen("stone", g.x, g.y - 2 + Math.round(Math.sin(s.t * 6 + g.x) * 1));
    // 마나석 돌더미: 돌 3덩이(테두리 = 돌의 어두운 색 · 왼쪽 위 빛) + 남은 개수만큼 결정(최대 5) · 맞으면 흔들림·흰 번쩍
    for (const o of s.ores || []) {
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
    // 떨어진 마나석: 통통 튀다 바닥에 놓임 · 둥실 · 은은한 빛 · 줍기 안내는 HUD 버튼(F)
    for (const m of s.mana || []) {
      const by = Math.round(m.y - m.z - (m.z ? 0 : Math.sin(s.t * 4 + m.id) * 1));
      glow(m.x, m.y - 3, 8, 5, 0.12);
      disc(m.x, m.y + 1, 3, 34, 34, 0.5);
      spr("mana", m.x - 3, by - 9);
      if ((frame + m.id * 5) % 40 < 4) px(m.x - 2, by - 11, 12, 2, 1);
    }

    // 적 (y 정렬)
    const ens = [...s.en].sort((a, b) => a.y - b.y);
    for (const e of ens) {
      const o = enJ(e.id), K = ENEMIES[e.kind], beetle = e.kind === "beetle", f = Math.floor(e.anim * 8) % 2, base = K.frames[f];
      let id = base + (R[`${base}@${e.col}`] ? "@" + e.col : "");
      if ((e.st === "tele" && (frame >> 2) % 2) || jv.flash(e.id)) id = base + "W";   // 예고 깜빡임 · 흰 번쩍임(팔레트 크림색 단색 덮기)
      const q = o.q.x, bob = e.st === "walk" ? (f ? 0 : -0.5) : 0, jx = e.st === "tele" ? (frame % 2) - 0.5 : 0, z = (e.size || 1) * (K.scale || 1), r0 = R[base];
      if (e.st === "tele") teleMark(e, K, frame);
      // 보스: 등장 = 하늘에서 떨어짐 · 내려찍기 = 포물선(공중). 그림자는 땅에
      let lift = 0;
      if (e.st === "enter") { const k = Math.max(0, e.tm) / K.enter; lift = Math.round(k * k * 140); }
      else if (e.air && e.st === "tele") { const P = K[e.pat], k = 1 - Math.max(0, e.tm) / P.tele; lift = Math.round(Math.sin(k * Math.PI) * 40); }
      else if (e.st === "jump") { const k = 1 - Math.max(0, e.tm) / K.hop.air; lift = Math.round(Math.sin(k * Math.PI) * 24); }
      if (e.airT > 0) lift = Math.max(lift, Math.round(Math.sin((1 - e.airT / (e.airMax || 0.7)) * Math.PI) * 18));   // 종말의 심판: 공중으로 떠오름
      const swell = (K.bomb && e.st === "tele" ? 1 + (1 - Math.max(0, e.tm) / K.bomb.tele) * 0.5 : 1) * (e.inf ? 1.12 + 0.05 * Math.sin(s.t * 9 + e.id) : 1);   // 폭탄버섯·감염: 부풀어 오름
      if (K.tier === "boss") disc(e.x, e.y + 3, Math.round(K.r * (lift ? Math.max(0.4, 1 - lift / 160) : 1)), 11, 11, 0.45, true);
      squish(id, e.x + jx, e.y + (beetle ? 4 : 2) + bob - lift, (1 + q) * z * swell, (1 - q) * z * swell, -Math.round(r0.w / 2), -(r0.h - 2));
      if (e.minion) { const cx = e.x, cy = e.y - r0.h + (beetle ? 2 : 0) - lift - 1; px(cx - 3, cy - 1, 1, 7, 3); px(cx - 2, cy - 2, 14, 5, 2); px(cx - 3, cy - 3, 14, 1, 1); px(cx, cy - 3, 14, 1, 1); px(cx + 3, cy - 3, 14, 1, 1); px(cx - 3, cy - 4, 1, 1, 1); px(cx, cy - 4, 1, 1, 1); px(cx + 3, cy - 4, 1, 1, 1); px(cx - 1, cy - 1, 12, 1, 1); }   // 보스 소환 정예 = 보라 왕관
      if (e.slowT > 0 && (frame >> 3) % 2) px(e.x - 1, e.y - ENEMIES[e.kind].r - 2, 5, 2, 1);
      enStatus(e, K, lift, frame);
      if (e.burnT > 0 && (frame + e.id) % 6 === 0) burst(e.x + rnd(-3, 3), e.y - 2, 1, [3, 7], 6, 0.3, -50);       // 화상 불씨
      if (e.rootT > 0) {                                                       // 속박: 점액 고치(줄무늬 = 반투명)
        const r = ENEMIES[e.kind].r + 2; disc(e.x, e.y, r, 8, 9, 0.9, true); px(e.x - r + 2, e.y - r + 2, 12);
        if (e.rootT < 0.3 && frame % 2) disc(e.x, e.y, r + 1, 12, 8, 0.9, true);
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
      const b0 = ENEMIES[k.kind].frames[0], id = k.t < 0.06 ? b0 + "W" : R[`${b0}@${k.col}`] ? `${b0}@${k.col}` : b0, r0 = R[b0], u = Math.max(0, k.t - 0.06) / 0.18;
      squish(id, k.x, k.y + 2, (1 + u * 0.9) * k.sz, Math.max(0.05, 1 - u) * k.sz, -Math.round(r0.w / 2), -(r0.h - 2));
    }
    for (const k of st.sucks) { const t = k.t / 0.14, b0 = ENEMIES[k.kind].frames[0] + "S"; squish(R[`${b0}@${k.col}`] ? `${b0}@${k.col}` : b0, k.x + (p.x - k.x) * t, k.y + (p.y - k.y) * t + 2, 1 - t, 1 - t * 0.6, -4, -6); }

    // 슬라임
    const gk = R["slimeG@" + s.skin] ? "@" + s.skin : "@base";                // 돌진 잔상 = 지금 스킨 색
    if (s.splitT <= 0) for (const g of st.ghosts) squish((g.life > 0.08 ? "slimeG" : "slimeG2") + gk, g.x, g.y + 3, g.sx * p.size, g.sy * p.size, -8, -13);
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
      squish(bid, p.x, yy, bx, by, -8, oy2);
      { const top = Math.round(yy - 10 * by * (p.size || 1));                                   // 머리 위 치장(정수 좌표·확대 없음 = 픽셀 원칙)
        if (s.hat && R["hat_" + s.hat]) { const r = R["hat_" + s.hat]; spr("hat_" + s.hat, p.x - (r.w >> 1), top - (r.h - 2)); } else if (SKINS[s.skin]?.gear === "helm") spr("helm", p.x - 4, top - 5); }   // 고른 모자가 있으면 모자(용사 투구보다 우선)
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
    if (p.satedT > 0 && frame % 6 === 0) burst(p.x + rnd(-6, 6), p.y + 2, 1, [7], 10, 0.4, -40);

    // 투사체
    for (const b of s.shots) {
      const l = Math.hypot(b.vx, b.vy) || 1, tx = b.vx / l, ty = b.vy / l;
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
    for (const b of s.eshots) { const [f] = (GOO.colors[b.col] || GOO.colors.red).pal; disc(b.x, b.y, b.r + 1, f, 1, 1); px(b.x - 1, b.y - 1, 12); }   // 적 점액탄
    for (const q of st.parts) if (q.life > 0.06 || frame % 2) px(q.x, q.y, q.c, q.z, q.z);
    for (const r of st.rings) ring(r.x, r.y, r.r, r.c, 0.8, r.life < 0.12);

    // 적 체력바 (피격 후 잠시 표시 · 흔들림 · 흰 번쩍 · 늦게 줄어드는 잔상)
    for (const e of ens) {
      if (e.hurtT <= 0 || (e.hurtT < 0.3 && (frame >> 1) % 2)) continue;
      const o = enJ(e.id), beetle = e.kind === "beetle", w = beetle ? 20 : 12;
      const jx = o.shake > 0 ? Math.round(rnd(-1, 1)) : 0, jy = o.shake > 0.1 ? -1 : 0;
      if (ENEMIES[e.kind].tier !== "boss") bar(e.x + jx, e.y - ENEMIES[e.kind].r - (beetle ? 9 : 6) + jy, w, Math.max(0, e.hp / e.max), o.chip, jv.flash(e.id), 3);
    }

    // 피격 테두리
    const B = s.boss && s.en.find(e => e.id === s.boss);                       // 화면 밖 보스: 가장자리에 붉은 화살표
    if (B && B.st !== "enter") {
      const sx = B.x - ox, sy = B.y - oy, m = 10;
      if (sx < 0 || sy < 0 || sx > vw || sy > vh) {
        const cx = vw / 2, cy = vh / 2, a = Math.atan2(sy - cy, sx - cx), t = Math.min((vw / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (vh / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
        const ax = Math.round(cx + Math.cos(a) * t), ay = Math.round(cy + Math.sin(a) * t), bob = (frame >> 3) % 2;
        ctx.save(); ctx.setTransform(1, 0, 0, 1, ax, ay); ctx.rotate(a); ctx.translate(bob, 0);
        ctx.fillStyle = PALETTE[1]; ctx.fillRect(-7, -5, 10, 10); ctx.beginPath(); ctx.moveTo(3, -7); ctx.lineTo(10, 0); ctx.lineTo(3, 7); ctx.fill();
        ctx.fillStyle = PALETTE[3]; ctx.fillRect(-6, -4, 9, 8); ctx.beginPath(); ctx.moveTo(3, -5); ctx.lineTo(8, 0); ctx.lineTo(3, 5); ctx.fill();
        ctx.restore();
      }
    }
    if (st.red > 0) { ctx.fillStyle = PALETTE[3]; const w = st.red > 0.12 ? 3 : 1; ctx.fillRect(0, 0, vw, w); ctx.fillRect(0, vh - w, vw, w); ctx.fillRect(0, 0, w, vh); ctx.fillRect(vw - w, 0, w, vh); }
  }
  // 바닥 공격 범위(붉은 하이라이트): 돌진 경로 · 내려찍기/착지/폭발 원 · 조준선 · 독 장판 예고.
  // 옅은 바탕 + 시간에 따라 차오르는 진한 칸 + 선명한 테두리. 겹치면 늦게 시전한 것이 위(시작 시각 순으로 그림)
  function dangerZones(s) {
    const Z = [];
    for (const e of s.en) {
      if (e.st !== "tele" || e.dead) continue;
      const K = ENEMIES[e.kind], at = e.teleAt ?? 0;
      let k = 0, tele = 0;
      if (K.tier === "boss") {
        const P = K[e.pat]; if (!P) continue; tele = P.tele; k = 1 - Math.max(0, e.tm) / tele;
        if (e.pat === "charge") Z.push({ at, k, path: [e.x, e.y, e.dx, e.dy, P.speed * P.time + K.r, K.r * 2 + 2] });
        else if (e.pat === "slam") Z.push({ at, k, circ: [e.tx, e.ty, P.r] });
        else if (e.pat === "ring") Z.push({ at, k, circ: [e.x, e.y, 26], thin: true });
        continue;
      }
      if (K.hop) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.hop.tele, circ: [e.tx, e.ty, K.hop.r] });
      else if (K.bomb) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.bomb.tele, circ: [e.x, e.y, K.bomb.r] });
      else if (K.ranged) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.ranged.tele, path: [e.x, e.y, e.dx, e.dy, Math.min(120, K.ranged.speed * K.ranged.life), 3] });
      else if (K.lunge && K.ai === "chase" && e.dx + e.dy !== 0) Z.push({ at, k: 1 - Math.max(0, e.tm) / K.lunge.tele, path: [e.x, e.y, e.dx, e.dy, K.lunge.speed * K.lunge.time + K.r, K.r * 2 + 2] });
    }
    for (const q of s.epools) if (q.tele > 0) Z.push({ at: q.at ?? 0, k: 1 - q.tele / q.max, circ: [q.x, q.y, q.r] });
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
  const stripePat = () => { if (!stripe) { const c = document.createElement("canvas"); c.width = c.height = 6; const g = c.getContext("2d");
    g.fillStyle = DZ.fill; for (let i = 0; i < 6; i++) { g.fillRect(i, (6 - i) % 6, 1, 1); g.fillRect(i, (7 - i) % 6, 1, 1); } stripe = ctx.createPattern(c, "repeat"); } return stripe; };
  // 원(착지·폭발·내려찍기·독 장판): 도트 타원 줄 단위. 옅은 바탕 → 흐르는 사선 → 가운데서 차오르는 진한 원 → 차오름 앞선 밝은 테 → 바깥 도트 테두리 + 십자 조준
  function zCirc(z, fade, hot, T) {
    const [wx, wy, r0] = z.circ, R0 = Math.max(3, Math.round(r0)), H = Math.max(2, Math.round(R0 * 0.7)), cx = Math.round(wx - ox), cy = Math.round(wy - oy);
    const row = (dy, rr, hh) => Math.round(rr * Math.sqrt(Math.max(0, 1 - (dy / (hh + 0.5)) ** 2)));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!z.thin) {
      ctx.globalAlpha = 0.24 * fade; ctx.fillStyle = DZ.fill;
      for (let dy = -H; dy <= H; dy++) { const w = row(dy, R0, H); ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1); }
      ctx.globalAlpha = 0.32 * fade; ctx.fillStyle = stripePat(); const sh = (T * 10 | 0) % 6;
      ctx.save(); ctx.translate(sh, 0); for (let dy = -H; dy <= H; dy++) { const w = row(dy, R0, H); ctx.fillRect(cx - w - sh, cy + dy, w * 2 + 1, 1); } ctx.restore();
      const r = Math.max(1, Math.round(R0 * z.k)), h = Math.max(1, Math.round(H * z.k));
      ctx.globalAlpha = (0.35 + z.k * 0.3) * fade; ctx.fillStyle = DZ.fill;
      for (let dy = -h; dy <= h; dy++) { const w = row(dy, r, h); ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1); }
      ctx.globalAlpha = 0.85 * fade; ctx.fillStyle = DZ.edge; dotRing(cx, cy, r, h, 1);   // 차오르는 앞선
    }
    ctx.fillStyle = DZ.dark; ctx.globalAlpha = 0.75 * fade; dotRing(cx, cy, R0 + 1, H + 1, z.thin ? 2 : 1);   // 바깥 어두운 테(모래·풀 위에서도 또렷)
    ctx.globalAlpha = fade; ctx.fillStyle = hot ? DZ.hot : DZ.fill; dotRing(cx, cy, R0, H, z.thin ? 2 : 1);
    if (!z.thin) { ctx.globalAlpha = fade; ctx.fillStyle = hot ? DZ.hot : DZ.edge; ctx.fillRect(cx - 2, cy, 5, 1); ctx.fillRect(cx, cy - 1, 1, 3); }
  }
  // 도트 타원 테두리(빈틈 없는 1px 외곽선). step 2 = 점선
  function dotRing(cx, cy, r, h, step) {
    const W = dy => Math.abs(dy) > h ? -1 : Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / (h + 0.5)) ** 2)));
    for (let dy = -h; dy <= h; dy++) {
      if (step > 1 && (dy + h) % 2) continue;
      const w = W(dy), wn = W(dy + (dy < 0 ? -1 : 1)), n = Math.max(1, w - wn);   // 바깥쪽 이웃 줄과 이어지게
      if (Math.abs(dy) === h) { ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1); continue; }
      ctx.fillRect(cx - w, cy + dy, n, 1); ctx.fillRect(cx + w - n + 1, cy + dy, n, 1);
    }
  }
  // 직선(돌진·조준): 옅은 띠 + 시전자에서 끝까지 차오름 + 방향으로 흐르는 쐐기(›) + 끝 화살촉 + 도트 가장자리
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
    if (!thin) for (let u = 0; u <= L; u++) { P(u, -hw - 1, DZ.dark, 0.75); P(u, hw + 1, DZ.dark, 0.75); P(u, -hw, edgeC, 1); P(u, hw, edgeC, 1); }
    else for (let u = 0; u <= L; u++) { P(u, -1, DZ.dark, 0.5); P(u, 1, DZ.dark, 0.5); P(u, 0, DZ.fill, 0.7); }
    // 흐르는 쐐기: 간격 9도트, 시간에 따라 앞으로. 차오른 구간은 밝게
    const gap = thin ? 6 : 9, off = (T * (thin ? 30 : 22)) % gap, ch = thin ? 1 : Math.min(hw - 1, 4);
    for (let u = off; u < L - 4; u += gap) {
      const al = u < L * z.k ? 1 : 0.65, col = DZ.hot;
      if (thin) { P(u, 0, col, al); P(u + 1, 0, col, al); continue; }
      for (let v = -ch; v <= ch; v++) { P(u - Math.abs(v), v, col, al); P(u - Math.abs(v) - 1, v, col, al * 0.6); }
    }
    // 끝 화살촉
    const ah = thin ? 3 : hw + 2;
    for (let v = -ah; v <= ah; v++) for (let u = 0; u <= ah - Math.abs(v); u++) P(L - 2 + u, v, u === ah - Math.abs(v) ? edgeC : DZ.fill, u === ah - Math.abs(v) ? 1 : 0.55);
  }
  // 예고 표시: 원거리 = 조준 점선(짧게) · 돌격 = 돌격 경로 점선 · 도둑 = 웅덩이에서 빨려 드는 방울
  function teleMark(e, K, frame) {
    const blink = (frame >> 2) % 2 ? 3 : 12;
    if (K.tier === "boss") {                                                   // 보스 패턴 예고
      const P = K[e.pat];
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
  const toScreen = (x, y) => ({ x: x - ox, y: y - oy });
  const addRing = (x, y, r0, max, c, life) => st.rings.push({ x, y, r: r0, max, life, c });
  return { draw, onEvent, toScreen, burst, ring: addRing };
}
