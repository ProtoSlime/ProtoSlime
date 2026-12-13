// 그리드/플레이스홀더 → 런타임 아틀라스. 팔레트 밖 색은 생성 단계에서 차단.
import { PALETTE, SPRITES, SKINS, GOO, ENEMIES } from "./data.js";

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
    
    miniW: allTo(S.mini, 12),
    heartE: recolor(S.heart, { 3: 14, 12: 13, 2: 15 }),
    heartT: recolor(S.heart, { 3: 17, 2: 18 }),                     // 임시 하트(금빛)
    manaW: allTo(S.mana, 12), manaSW: allTo(S.manaS, 12),          // 맞을 때 흰 번쩍
    shadow16: ellipse(13, 3, 11), shadow8: ellipse(7, 2, 11), shadow12: ellipse(12, 3, 11),   // 그림자 = 라벤더(파스텔)
    // 지형은 render.js 청크 캐시에서 도트 단위로 생성(타일 이음새 없음)
    joyBase: circle(16, 0, 13), joyKnob: circle(6, 14, 12),
  };
  // 슬라임 스킨: 방향별 슬라임을 스킨 색으로 바꿔 "slime{방향}@{스킨}" 이름으로 추가
  // 원본(8·9·10)에서 스킨 색으로 교체 → 기본 슬라임·미니·킹도 슬라임 전용 팔레트 사용(배경과 구분)
  for (const [sk, K] of Object.entries(SKINS)) for (const f of ["", "R", "L", "U", "O", "C"]) if (out["slime" + f]) out[`slime${f}@${sk}`] = recolor(out["slime" + f], K.map);
  for (const f of ["", "R", "L", "U", "O", "C"]) out["slime" + f] = out[`slime${f}@base`];
  for (const [sk, K] of Object.entries(SKINS)) { out[`slimeG@${sk}`] = allTo(S.slime, K.idx[2]); out[`slimeG2@${sk}`] = allTo(S.slime, K.idx[2]); }   // 돌진 잔상 = 슬라임 그림자 색(스킨의 가장 어두운 색)
  out.blob = { ...out.mini, px: [...out.mini.px] };                    // 점액 군락 슬라임 = 초록 점액색(스킨과 무관)
  for (const f of ["mini", "mini1", "mini2"]) { out[f + "W"] = allTo(out[f], 12); for (const [sk, K] of Object.entries(SKINS)) out[`${f}@${sk}`] = recolor(out[f], K.map); }   // 분열체 = 지금 스킨 색 · 이동 3프레임
  out.mini = recolor(out.mini, SKINS.base.map);
  // 슬라임 강화 버튼 아이콘: 슬라임 + 오른쪽 위 노란 위 화살표(외곽선 = 게임 외곽선색)
  { const A = ["..11..", ".1771.", "177771", "117711", ".1771.", ".1111."], up = { ...out.slime, px: [...out.slime.px] };
    A.forEach((r, y) => [...r].forEach((c, x) => { if (c !== ".") up.px[y * 16 + 10 + x] = c === "1" ? 1 : 17; })); out.slimeUp = up; }
  // 적 색(웅덩이 흡수 시스템): 벌레를 색별로 교체 → "bug0@blue" 등
  // 적: 프레임마다 흰 실루엣(W) · 삼켜지는 모습(S) · 색 교체(@색)
  for (const K of Object.values(ENEMIES)) for (const id of new Set(K.frames)) {
    out[id + "W"] = allTo(out[id], 12); out[id + "S"] = recolor(out[id], { 2: 1 });
    if (K.colored) for (const [c, map] of Object.entries(GOO.sprite)) if (Object.keys(map).length) { out[`${id}@${c}`] = recolor(out[id], map); out[`${id}S@${c}`] = recolor(out[id + "S"], map); }
  }
  // 카드 물방울: 웅덩이 색별(@red 원본 · @blue · @yellow · @wild = 보라)
  out["drop@red"] = out.drop; out["drop@blue"] = recolor(out.drop, GOO.sprite.blue); out["drop@yellow"] = recolor(out.drop, GOO.sprite.yellow); out["drop@wild"] = recolor(out.drop, { 3: 14, 2: 15 });
  out.phoneH = { w: out.phoneV.h, h: out.phoneV.w, px: Array.from({ length: out.phoneV.w * out.phoneV.h }, (_, k) => { const x = k % out.phoneV.h, y = (k / out.phoneV.h) | 0; return out.phoneV.px[(out.phoneV.h - 1 - x) * out.phoneV.w + y]; }) };   // 가로 폰 = 세로 폰 90° 회전(도트 그대로)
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
