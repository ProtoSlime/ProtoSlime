// 그리드/플레이스홀더 → 런타임 아틀라스. 팔레트 밖 색은 생성 단계에서 차단.
import { PALETTE, SPRITES, SKINS, GOO } from "./data.js";

const parse = rows => {
  const h = rows.length, w = rows[0].length;
  return { w, h, px: rows.flatMap((r, y) => {
    if (r.length !== w) throw new Error(`스프라이트 행 길이 불일치 y=${y}`);
    return [...r].map(c => (c === "." ? 0 : parseInt(c, 16)));
  }) };
};
const recolor = (s, map) => ({ ...s, px: s.px.map(i => (i in map ? map[i] : i)) });
const allTo = (s, c) => ({ ...s, px: s.px.map(i => (i ? c : 0)) });
const circle = (r, fill, ring) => {
  const d = r * 2 + 1, px = [];
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const q = Math.hypot(x - r, y - r);
    px.push(q <= r - 1 ? fill : q <= r + 0.3 ? ring : 0);
  }
  return { w: d, h: d, px };
};
const ellipse = (w, h, c) => {
  const px = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    px.push(((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2 <= 1 ? c : 0);
  return { w, h, px };
};
const block = ({ w, h, fill }) => {
  const px = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    px.push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : fill);
  return { w, h, px };
};
const tile = (base, dots) => {
  const px = Array(256).fill(base);
  dots.forEach(([x, y, c]) => (px[y * 16 + x] = c));
  return { w: 16, h: 16, px };
};

export function buildAtlas() {
  const face = Object.fromEntries(Object.entries(SPRITES.slimeFace).map(([k, rows]) => [k, SPRITES.slime.map((r, i) => (i === 7 ? rows[0] : i === 8 ? rows[1] : r))]));
  const S = Object.fromEntries(Object.entries(SPRITES).filter(([k]) => k !== "slimeFace").map(([k, v]) => [k, parse(v)]));
  for (const k in face) S["slime" + k] = parse(face[k]);
  const out = {
    ...S,
    slimeW: allTo(S.slime, 12), slimeRW: allTo(S.slime, 12), slimeLW: allTo(S.slime, 12), slimeUW: allTo(S.slime, 12), slimeG: allTo(S.slime, 10), slimeG2: allTo(S.slime, 11),   // 피격 흰색 · 돌진 잔상
    bug0S: recolor(S.bug0, { 2: 1 }), bugW: allTo(S.bug0, 12), beetleW: allTo(S.beetle, 12),
    miniW: allTo(S.mini, 12),
    heartE: recolor(S.heart, { 3: 14, 12: 13, 2: 15 }),
    shadow16: ellipse(13, 3, 11), shadow8: ellipse(7, 2, 11), shadow12: ellipse(12, 3, 11),   // 그림자 = 라벤더(파스텔)
    // 지형은 render.js 청크 캐시에서 도트 단위로 생성(타일 이음새 없음)
    joyBase: circle(16, 0, 13), joyKnob: circle(6, 14, 12),
  };
  // 슬라임 스킨: 방향별 슬라임을 스킨 색으로 바꿔 "slime{방향}@{스킨}" 이름으로 추가
  // 원본(8·9·10)에서 스킨 색으로 교체 → 기본 슬라임·미니·킹도 슬라임 전용 팔레트 사용(배경과 구분)
  for (const [sk, K] of Object.entries(SKINS)) for (const f of ["", "R", "L", "U"]) if (out["slime" + f]) out[`slime${f}@${sk}`] = recolor(out["slime" + f], K.map);
  for (const f of ["", "R", "L", "U"]) out["slime" + f] = out[`slime${f}@base`];
  out.mini = recolor(out.mini, SKINS.base.map);
  // 적 색(웅덩이 흡수 시스템): 벌레를 색별로 교체 → "bug0@blue" 등
  for (const [c, map] of Object.entries(GOO.sprite)) if (Object.keys(map).length) for (const id of ["bug0", "bug1", "bug0S"]) out[`${id}@${c}`] = recolor(out[id], map);
  const rgb = PALETTE.map(h => [1, 3, 5, 7].map(i => parseInt(h.slice(i, i + 2), 16)));
  const W = 256, pad = 2, rects = {};
  let x = pad, y = pad, rowH = 0;
  const list = Object.entries(out).sort((a, b) => b[1].h - a[1].h);
  list.forEach(([id, s]) => {
    if (x + s.w + pad > W) { x = pad; y += rowH + pad; rowH = 0; }
    rects[id] = { x, y, w: s.w, h: s.h }; x += s.w + pad; rowH = Math.max(rowH, s.h);
  });
  const H = y + rowH + pad;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(W, H);
  list.forEach(([id, s]) => {
    const r = rects[id];
    s.px.forEach((i, k) => {
      if (!(i >= 0 && i < PALETTE.length)) throw new Error(`팔레트 밖 색 ${id}:${i}`);
      if (!i) return;
      const o = ((r.y + ((k / s.w) | 0)) * W + r.x + (k % s.w)) * 4;
      img.data.set([...rgb[i].slice(0, 3), 255], o);
    });
  });
  ctx.putImageData(img, 0, 0);
  return { canvas: cv, rects };   // rects = Unity Sprite Editor 슬라이스 좌표와 동일
}
