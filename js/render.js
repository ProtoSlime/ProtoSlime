// 렌더 어댑터: core 상태는 읽기만. 카메라·연출(스프링·파티클·흔들림·체력바)은 시각 전용 상태. Unity: Camera + SpriteRenderer + FeelController
import { CFG, ENEMIES, PALETTE, JUICE, SKINS, GOO, SKILLS as SK0 } from "./data.js";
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
      col = !G[k + NW] && (py & 1) ? 9 : !G[k - NW] && !(py & 1) ? 12 : h < 0.035 ? 9 : 8;
    } else {                                                        // 모래: 위가 풀이면 그림자
      col = G[k - NW] && !(py & 1) ? 13 : h < 0.02 ? 13 : h > 0.992 ? 12 : 7;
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
function gCircle(g, x, y, r, c, ry = 1) { g.fillStyle = PALETTE[c]; const h = Math.round(r * ry);
  for (let dy = -h; dy <= h; dy++) { const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy / (h + 0.5)) ** 2))); g.fillRect(Math.round(x - w), Math.round(y + dy), w * 2 + 1, 1); } }
function gTree(g, x, y, k = 1) {                                     // 숲 나무: 그림자 → 줄기 → 수관(외곽선·그늘·하이라이트)
  gCircle(g, x + 1, y + 1, 8 * k, 11, 0.35);
  g.fillStyle = PALETTE[1]; g.fillRect(x - 3, y - 8 * k, 6, 9 * k);
  g.fillStyle = PALETTE[2]; g.fillRect(x - 2, y - 8 * k, 4, 8 * k);
  const cy = y - 14 * k, r = 10 * k;
  gCircle(g, x, cy, r + 1, 1, 0.9); gCircle(g, x, cy, r, 10, 0.9); gCircle(g, x - 1, cy - 2, r - 2, 9, 0.85); gCircle(g, x - 4 * k, cy - 5 * k, 3 * k, 8, 0.9);
}
function buildLobby(L) {
  const W = L.w + LM * 2, H = L.h + LM * 2, mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const back = mk(), front = mk(), g = back.getContext("2d"), f = front.getContext("2d");
  g.fillStyle = PALETTE[10]; g.fillRect(0, 0, W, H);                // 숲 바닥(짙은 청록)
  for (let i = 0; i < 900; i++) { const x = hash(i, 1) * W | 0, y = hash(i, 2) * H | 0; g.fillStyle = PALETTE[hash(i, 3) > 0.5 ? 9 : 4]; g.fillRect(x, y, 1, 1); }
  // 방 안 잔디 + 둥근 모서리 + 테두리 턱
  const ox = LM, oy = LM;
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
    const cx = Math.min(x, L.w - 1 - x), cy = Math.min(y, L.h - 1 - y); if (cx + cy < 6 && Math.hypot(6 - cx, 6 - cy) > 6) continue;
    const h = hash(x + 999, y + 77); g.fillStyle = PALETTE[h < 0.03 ? 9 : h > 0.995 ? 12 : 8]; g.fillRect(ox + x, oy + y, 1, 1);
  }
  g.fillStyle = PALETTE[9]; g.fillRect(ox + 4, oy + L.h, L.w - 8, 2);
  // 워프 게이트로 가는 흙길(징검돌)
  for (let y = L.spawn.y - 8, i = 0; y > 66; y -= 12, i++) { const x = L.w / 2 + Math.round(Math.sin(i * 1.3) * 6); gCircle(g, ox + x, oy + y, 5, 15, 0.55); gCircle(g, ox + x, oy + y - 1, 4, 7, 0.5); g.fillStyle = PALETTE[12]; g.fillRect(ox + x - 2, oy + y - 2, 2, 1); }
  // 꽃·버섯 장식
  for (let i = 0; i < 26; i++) { const x = ox + 10 + hash(i, 9) * (L.w - 20), y = oy + 10 + hash(i, 10) * (L.h - 20);
    if (Math.abs(x - ox - L.w / 2) < 20) continue;
    if (i % 3) { g.fillStyle = PALETTE[[3, 12, 5, 7][i % 4]]; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.fillStyle = PALETTE[7]; g.fillRect(x, y, 1, 1); }
    else { g.fillStyle = PALETTE[1]; g.fillRect(x - 2, y - 3, 5, 3); g.fillStyle = PALETTE[3]; g.fillRect(x - 1, y - 3, 3, 2); g.fillStyle = PALETTE[12]; g.fillRect(x, y - 3, 1, 1); g.fillRect(x - 1, y, 3, 2); } }
  // 테두리 숲(여러 겹): 아래쪽 줄은 앞 레이어(슬라임보다 앞)
  const trees = [];
  const RW = Math.ceil((LM + 30) / 15);                                // 숲 줄 수: 여백 끝까지(화면 밖 빈 바닥 없음)
  for (let x = -LM + 6; x < L.w + LM; x += 13) for (let row = 0; row < RW; row++) { trees.push([x + hash(x, row) * 6, -6 - row * 15 + hash(row, x) * 4]); trees.push([x + hash(x, row + 9) * 6, L.h + 22 + row * 15]); }
  for (let y = -10; y < L.h + 20; y += 13) for (let row = 0; row < RW; row++) { trees.push([-8 - row * 15 + hash(y, row) * 4, y + hash(row, y) * 6]); trees.push([L.w + 8 + row * 15, y + hash(row + 9, y) * 6]); }
  trees.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => gTree(y > L.h ? f : g, Math.round(ox + x), Math.round(oy + y), 1 + (hash(x | 0, y | 0) > 0.7 ? 0.25 : 0)));
  return { back, front };
}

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
    const R0 = Math.max(1, Math.round(r)), h = Math.max(1, Math.round(R0 * ry)), key = R0 * 1e7 + h * 1e4 + fill * 80 + rim * 2 + (dither ? 1 : 0);   // 팔레트 확장(35색)에도 키 충돌 없음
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

  const ground = new Map();
  let lobbyC = null;
  // 옷장 나무: 큰 나무 줄기에 옷장 문 · 가지에 걸린 모자
  function drawWardrobe(o, t) {
    const x = o.x, y = o.y;
    disc(x + 1, y + 2, 18, 11, 11, 0.3);
    px(x - 10, y - 26, 1, 20, 28); px(x - 9, y - 26, 2, 18, 27);
    px(x - 7, y - 22, 1, 14, 19); px(x - 6, y - 21, 14, 12, 17); px(x - 6, y - 21, 13, 12, 1); px(x, y - 21, 1, 1, 17);   // 옷장 문
    px(x - 2, y - 13, 7); px(x + 1, y - 13, 7);                                                                            // 손잡이
    const sway = Math.round(Math.sin(t * 1.5));
    disc(x, y - 40, 23, 1, 1, 0.72); disc(x, y - 40, 22, 10, 10, 0.7); disc(x - 2, y - 43, 19, 9, 9, 0.66); disc(x - 7, y - 46, 6, 16, 16, 0.8);
    px(x + 12, y - 30, 1, 10, 2); px(x + 18 + sway, y - 29, 1, 1, 4);                                                    // 가지 + 옷걸이 줄
    px(x + 15 + sway, y - 25, 1, 7, 4); px(x + 16 + sway, y - 24, 3, 5, 2); px(x + 16 + sway, y - 22, 12, 5, 1);        // 걸린 모자
    px(x - 18, y - 30, 3); px(x - 17, y - 29, 3); px(x + 6, y - 50, 3); px(x - 4, y - 34, 16);                           // 열매·반짝
  }
  // 워프 게이트: 무너진 폐허 속 이끼 낀 아치 + 파랑·남색이 일렁이는 포털
  function drawGate(o, t, frame) {
    const x = o.x, y = o.y, ax = x, ay = y - 40, R0 = 24;
    disc(x + 1, y + 3, 34, 11, 11, 0.25);
    // 포털(아치 안쪽 타원): 바깥→안쪽 링 색이 시간에 따라 흐름
    const cols = [1, 4, 5, 4, 1, 15, 4, 5], ph = Math.floor(t * 6);
    for (let k = 0; k < 6; k++) { const rr = 1 - k / 6.5, c = cols[(k + ph) % cols.length]; disc(x, y - 20, 15 * rr, c, c, 1.45, k % 2 === 1); }
    for (let i = 0; i < 6; i++) { const a = t * 2.2 + i * 1.05, r = 4 + ((t * 9 + i * 3) % 11); px(x + Math.cos(a) * r, y - 20 + Math.sin(a) * r * 1.4, i % 2 ? 6 : 12); }
    // 기둥: 왼쪽 온전, 오른쪽 부서짐
    const pillar = (x0, top, broken) => {
      px(x0 - 1, top - 1, 1, 12, y - top + 2);
      for (let yy = top; yy < y; yy += 6) { px(x0, yy, 14, 10, 5); px(x0, yy, 13, 10, 1); px(x0, yy, 13, 1, 5); px(x0, yy + 5, 15, 10, 1); px(x0 + (yy % 12 ? 5 : 2), yy, 15, 1, 5); }
      if (broken) { px(x0, top - 2, 14, 4, 2); px(x0 + 6, top - 1, 14, 3, 1); px(x0 - 1, top - 3, 1, 5, 1); }
      px(x0, top, 9, 10, 1); px(x0 + 2, top - 1, 8, 4, 1);                                                              // 이끼
    };
    pillar(x - 30, ay + 2, false); pillar(x + 20, ay + 14, true);
    // 아치 돌(오른쪽 위는 무너져 빠짐)
    for (let i = 0; i <= 9; i++) {
      const a = Math.PI + i / 9 * Math.PI; if (i >= 7) continue;
      const bx = ax + Math.cos(a) * R0, by = ay + 4 + Math.sin(a) * R0 * 0.9;
      px(bx - 3, by - 3, 1, 7, 7); px(bx - 2, by - 2, 14, 5, 5); px(bx - 2, by - 2, 13, 5, 1);
      if (i % 2 === 0) { px(bx - 2, by - 3, 9, 4, 1); px(bx - 1, by - 4, 8, 2, 1); }                                  // 이끼
      if (i === 2 || i === 4) for (let v = 0; v < 6 + i; v++) px(bx + (v % 3 === 2 ? 1 : 0), by + 3 + v, v % 4 ? 10 : 9);   // 늘어진 덩굴
    }
    // 무너진 돌무더기
    [[x + 30, y - 2], [x + 36, y + 1], [x + 25, y + 3], [x - 38, y + 2], [x + 8, y + 6]].forEach(([bx, by], i) => { px(bx - 3, by - 2, 1, 6 - (i % 2), 4); px(bx - 2, by - 1, 14, 4 - (i % 2), 2); px(bx - 2, by - 1, 13, 2, 1); });
    if (frame % 5 === 0) burst(x + rnd(-8, 8), y - 6, 1, [6, 12, 5], 8, 0.9, -18);                                     // 떠오르는 빛
  }
  // 점액 제단(판 밖 성장): 돌 받침 위 초록 점액 덩어리가 출렁 + 젤리 방울이 떠오름 (코드로 그린 픽셀)
  function drawAltar(o, t, frame) {
    const x = o.x, y = o.y, b = Math.round(Math.sin(t * 3) * 1);
    disc(x + 1, y + 2, 18, 11, 11, 0.3);
    px(x - 13, y - 8, 1, 26, 10); px(x - 12, y - 7, 15, 24, 8); px(x - 12, y - 7, 14, 24, 2); px(x - 12, y - 1, 13, 24, 1);   // 돌 받침
    px(x - 8, y - 4, 1, 2, 2); px(x + 5, y - 3, 1, 2, 2);                                                                  // 새김
    px(x - 10, y - 12, 1, 20, 4); px(x - 9, y - 11, 13, 18, 3);                                                             // 윗단
    disc(x, y - 20 + b, 11, 1, 1, 0.8); disc(x, y - 20 + b, 10, SKINS.base.idx[1], SKINS.base.idx[2], 0.78); disc(x - 3, y - 23 + b, 4, SKINS.base.idx[0], SKINS.base.idx[0], 0.8);
    px(x - 4, y - 21 + b, 1, 2, 2); px(x + 2, y - 21 + b, 1, 2, 2); px(x - 1, y - 17 + b, 1, 3, 1);                          // 얼굴
    const k = (t * 0.7) % 1, k2 = (t * 0.7 + 0.5) % 1;                                                                      // 떠오르는 젤리 방울
    px(x - 9, y - 30 - Math.round(k * 16), SKINS.base.idx[1], 2, 2); px(x + 8, y - 28 - Math.round(k2 * 16), SKINS.base.idx[0], 2, 2);
  }
  const LOBJ = { gate: drawGate, wardrobe: drawWardrobe, altar: drawAltar };
  const st = { cam: null, face: "", globMarks: [], parts: [], gooT: 0, goo: [], ghosts: [], rings: [], sucks: [], deaths: [], red: 0,
    q: sp(), u: sp(), hop: 0, moveT: 0, lastHopSign: 1, ghostN: 0, en: new Map(), vw: 320, vh: 180 };
  const enJ = id => { let o = st.en.get(id); if (!o) st.en.set(id, o = { q: sp(), chip: 1, chipT: 0, shake: 0, flash: 0 }); return o; };
  const burst = (x, y, n, cols, spd, life, grav = 0, up = 0, size = 0) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * rnd(0.35, 1);
      st.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life: life * rnd(0.6, 1), c: cols[i % cols.length], g: grav, z: size || (Math.random() < 0.25 ? 2 : 1) });
    }
    if (st.parts.length > 400) st.parts.splice(0, st.parts.length - 400);
  };
  const kickDir = (dx, dy, amt) => { st.q.x = amt * (Math.abs(dx) - Math.abs(dy)); st.q.v = 0; };

  function onEvent(e, s) {
    const p = s.p;
    switch (e.type) {
      case "dash": kickDir(e.dx, e.dy, J.dashStretch); st.u.x = -0.12; burst(p.x - e.dx * 4, p.y + 3 - e.dy * 4, 6, [13, 14, 12], 45, 0.28); break;
      case "dashEnd": st.q.x = J.landSquash * 0.7; st.q.v = 0; burst(p.x, p.y + 3, 4, [14, 13], 25, 0.25); break;
      // 타격·처치의 파편·흔들림·번쩍임은 JuiceManager(juice.js)가 처리. 여기선 몸 반응만
      case "hit": if (e.counter) burst(e.x, e.y, 8, [6, 12], 110, 0.25); st.q.x = -0.25; st.q.v = 0; break;
      case "dmg": { const o = enJ(e.id); o.q.x = Math.max(o.q.x, e.src === "pool" || e.src === "aura" || e.src === "burn" ? 0.08 : 0.4); o.shake = 0.18; o.chipT = 0.35; break; }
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
      case "slam": st.rings.push({ x: e.x, y: e.y, r: 4, max: 26, life: 0.3, c: 12 }); burst(e.x, e.y + 6, 12, [13, 14], 80, 0.35); break;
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
      for (const o of s.lobby.objs) if (o.y <= p.y) LOBJ[o.id](o, s.t, frame);                  // 슬라임보다 뒤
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
    for (const q of s.pools) if (q.life > 0.5 || (frame >> 2) % 2) disc(q.x, q.y, q.r, 6, 5, 0.55, true);   // 산성 장판(줄무늬 = 반투명 느낌)
    for (const q of s.pools) if (hash(q.x | 0, (frame >> 3) + (q.y | 0)) > 0.9) px(q.x + rnd(-q.r, q.r) * 0.6, q.y + rnd(-2, 2), 12);

    // 그림자 (+1,+1)
    // 그림자: 발바닥 바로 아래 중심(+1,+1). 슬라임은 뛰어올라도 그림자는 바닥에 남고 작아짐
    for (const e of s.en) ENEMIES[e.kind].r >= 5 ? spr("shadow12", e.x - 6 + 1, e.y + 2 + 1) : spr("shadow8", e.x - 3 + 1, e.y + 1);
    // 적 독 장판: 예고 = 깜빡이는 점선 원 + 안쪽이 차오름 / 활성 = 줄무늬(반투명) 독 웅덩이 + 거품
    for (const q of s.epools) {
      if (q.tele > 0) continue;                                              // 예고는 아래 붉은 하이라이트에서
      else if (q.life > 0.6 || (frame >> 2) % 2) { disc(q.x, q.y, q.r, 2, 1, 0.6, true); if (hash(q.x | 0, (frame >> 3) + (q.y | 0)) > 0.8) px(q.x + rnd(-q.r, q.r) * 0.6, q.y + rnd(-3, 3), 3, 2, 2); }
    }
    dangerZones(s);
    for (const g of s.drops) spr("shadow8", g.x - 3 + 1, g.y + 2);
    for (const it of s.items) spr("shadow8", it.x - 3 + 1, it.y + 1);
    const sw = Math.max(0.55, 1 - st.hop * 0.15) * (1 + st.q.x * 0.6) * p.size;
    if (s.splitT <= 0) squish("shadow16", p.x + 1, p.y + 2, sw, 1, -6, -1);
    for (const m of s.minis) spr("shadow8", m.x - 3 + 1, m.y + 1);

    // 회복 하트 (둥실 + 반짝)
    for (const it of s.items) {
      const pop = Math.max(0, it.pop), y = it.y - 3 + Math.round(Math.sin(s.t * 4 + it.x) * 1) - pop * 30 * (1 - pop / 0.3);
      cen("heart", it.x, y);
      if ((frame + (it.x | 0)) % 40 < 4) px(it.x + 2, y - 3, 12);
    }
    // 강화석 (둥실)
    for (const g of s.drops) cen("stone", g.x, g.y - 2 + Math.round(Math.sin(s.t * 6 + g.x) * 1));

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
      const swell = K.bomb && e.st === "tele" ? 1 + (1 - Math.max(0, e.tm) / K.bomb.tele) * 0.5 : 1;   // 폭탄버섯: 부풀어 오름
      if (K.tier === "boss") disc(e.x, e.y + 3, Math.round(K.r * (lift ? Math.max(0.4, 1 - lift / 160) : 1)), 11, 11, 0.45, true);
      squish(id, e.x + jx, e.y + (beetle ? 4 : 2) + bob - lift, (1 + q) * z * swell, (1 - q) * z * swell, -Math.round(r0.w / 2), -(r0.h - 2));
      if (e.slowT > 0 && (frame >> 3) % 2) px(e.x - 1, e.y - ENEMIES[e.kind].r - 2, 5, 2, 1);
      if (e.burnT > 0 && (frame + e.id) % 6 === 0) burst(e.x + rnd(-3, 3), e.y - 2, 1, [3, 7], 6, 0.3, -50);       // 화상 불씨
      if (e.rootT > 0) {                                                       // 속박: 점액 고치(줄무늬 = 반투명)
        const r = ENEMIES[e.kind].r + 2; disc(e.x, e.y, r, 8, 9, 0.9, true); px(e.x - r + 2, e.y - r + 2, 12);
        if (e.rootT < 0.3 && frame % 2) disc(e.x, e.y, r + 1, 12, 8, 0.9, true);
      }
    }
    // 미니 / 킹 슬라임
    const ending = s.splitT > 0 && s.splitT < 1 && (frame >> 2) % 2;
    for (const m of s.minis) { const h = Math.abs(Math.sin(s.t * 10 + m.hop)); squish(ending ? "miniW" : "mini", m.x, m.y + 2 - h * 1.5, 1 + (1 - h) * 0.15, 1 - (1 - h) * 0.15, -4, -6); }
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
    if (s.splitT <= 0) for (const g of st.ghosts) squish(g.life > 0.08 ? "slimeG" : "slimeG2", g.x, g.y + 3, g.sx * p.size, g.sy * p.size, -8, -13);
    const blink = jv.hidden();                                             // 피격: 2회 깜빡임(흰색 대신)
    if (!blink && s.mode !== "dead" && s.splitT <= 0) {
      const sx = (1 + st.q.x) * (1 + st.u.x) * p.size, sy = (1 - st.q.x) * (1 + st.u.x * 0.6) * p.size;
      const f = Math.abs(p.fy) > Math.abs(p.fx) * 1.2 ? (p.fy < 0 ? "U" : "") : p.fx > 0 ? "R" : "L";   // 바라보는 방향
      if (f !== st.face) { st.face = f; st.q.x = -0.2; st.q.v = 0; }                                      // 몸 돌릴 때 살짝 출렁
      const sk = s.skin && R["slime" + f + "@" + s.skin] ? "@" + s.skin : "";
      squish("slime" + f + sk, p.x, p.y + 3 - st.hop, sx, sy, -8, -13);
      if (p.inv > 0 && !jv.blinking() && s.mode === "play" && (frame >> 2) % 2) ring(p.x, p.y - 2, 10, JUICE.flash.invRing, 0.85, true);   // 남은 무적 시간 표시
    }
    if (s.lobby) {
      for (const o of s.lobby.objs) if (o.y > p.y) LOBJ[o.id](o, s.t, frame);                   // 슬라임보다 앞
      ctx.drawImage(lobbyC.front, -LM - ox, -LM - oy);
      if (s.near) { const o = s.lobby.objs.find(q => q.id === s.near); ring(o.x, o.y + 4, 14 + Math.sin(s.t * 6), 12, 0.35, true); }
    }
    if (p.shieldT > 0) ring(p.x, p.y - 2, 11 + Math.sin(s.t * 10), p.shieldT < 1 && (frame >> 2) % 2 ? 5 : 6, 0.9);
    if (p.auraT > 0) { const a = s.t * 3; for (let i = 0; i < 10; i++) { const b = a + i * 0.63; px(p.x + Math.cos(b) * 26, p.y + Math.sin(b) * 21, 8); } }
    if (p.satedT > 0 && frame % 6 === 0) burst(p.x + rnd(-6, 6), p.y + 2, 1, [7], 10, 0.4, -40);

    // 투사체
    for (const b of s.shots) {
      const l = Math.hypot(b.vx, b.vy) || 1, tx = b.vx / l, ty = b.vy / l;
      if (b.spit) { const [f, r] = (GOO.colors[b.spit] || GOO.colors.red).pal; disc(b.x, b.y, b.r, f, 1, 1); px(b.x - 2, b.y - 2, 12, 2, 1); px(b.x - tx * 7, b.y - ty * 7, f, 2, 2); px(b.x - tx * 10, b.y - ty * 10, r); continue; }   // 뱉은 적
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
    for (const z of Z) z.k = Math.max(0, Math.min(1, z.k));
    ctx.save(); ctx.fillStyle = PALETTE[3]; ctx.strokeStyle = PALETTE[3]; ctx.lineWidth = 1;
    for (const z of Z) {
      if (z.path) {
        const [x, y, dx, dy, len, w] = z.path, L = Math.round(len), W = Math.max(3, Math.round(w));
        ctx.setTransform(1, 0, 0, 1, Math.round(x - ox), Math.round(y - oy)); ctx.rotate(Math.atan2(dy, dx));
        ctx.globalAlpha = 0.22; ctx.fillRect(0, -W / 2, L, W);
        ctx.globalAlpha = 0.45; ctx.fillRect(0, -W / 2, Math.round(L * z.k), W);
        ctx.globalAlpha = 0.95; ctx.fillRect(0, -W / 2, L, 1); ctx.fillRect(0, W / 2 - 1, L, 1); ctx.fillRect(L - 2, -W / 2, 2, W);
      } else {
        const [x, y, r] = z.circ;
        ctx.setTransform(1, 0, 0, 1, Math.round(x - ox), Math.round(y - oy));
        if (!z.thin) { ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1, r * z.k), Math.max(1, r * 0.7 * z.k), 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 0.95; ctx.beginPath(); ctx.ellipse(0, 0, r - 0.5, r * 0.7 - 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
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
