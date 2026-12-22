// UI 픽셀 아트 생성기: 팔레트 16색만으로 9-슬라이스 테두리·원형 버튼 이미지를 만들어 CSS 변수로 등록.
// 나중에 실제 UI 이미지가 오면 같은 CSS 변수 이름으로 교체. Unity: 9-slice Sprite (Border) / UI Image
import { PALETTE, ELEMENTS } from "./data.js";

const K = 3;   // UI 픽셀 배율(고정: 화면 해상도와 무관)
// 색 번호 그림 → PNG(색표 방식, 압축 없음) → blob URL. 캔버스·toDataURL을 거치지 않아 시작이 빠르고 결과가 기기마다 같음
const CRC = (() => { const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } return T; })();
export function pngURL(w, h, at, k = 1) {                                // at(x, y) = "#rrggbb" 또는 [r,g,b] 또는 빈 값(투명) · k = 확대 배율
  const W = w * k, H = h * k, ix = new Map(), pal = [0, 0, 0], row = new Uint8Array(w), raw = new Uint8Array((W + 1) * H);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) { const c = at(x, y); if (!c) { row[x] = 0; continue; }
      let i = ix.get(c); if (i === undefined) { const v = typeof c === "string" ? [1, 3, 5].map(q => parseInt(c.slice(q, q + 2), 16)) : c; i = pal.length / 3; if (i > 255) throw new Error("색이 너무 많음"); pal.push(v[0], v[1], v[2]); ix.set(c, i); } row[x] = i; }
    const o0 = y * k * (W + 1); for (let x = 0, o = o0 + 1; x < w; x++) for (let q = 0; q < k; q++) raw[o++] = row[x];
    for (let q = 1; q < k; q++) raw.copyWithin(o0 + q * (W + 1), o0, o0 + W + 1);
  }
  const blocks = Math.ceil(raw.length / 65535), z = new Uint8Array(2 + raw.length + blocks * 5 + 4); z[0] = 0x78; z[1] = 1;
  let p = 2, a = 1, b = 0;
  for (let i = 0; i < raw.length; i += 65535) { const n = Math.min(65535, raw.length - i); z[p++] = i + n >= raw.length ? 1 : 0; z[p++] = n & 255; z[p++] = n >> 8; z[p++] = ~n & 255; z[p++] = (~n >> 8) & 255; z.set(raw.subarray(i, i + n), p); p += n; }
  for (let i = 0; i < raw.length;) { const e = Math.min(raw.length, i + 3800); for (; i < e; i++) { a += raw[i]; b += a; } a %= 65521; b %= 65521; }
  z[p++] = b >> 8; z[p++] = b & 255; z[p++] = a >> 8; z[p++] = a & 255;
  const u32 = v => [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const chunk = (type, data) => { const u = new Uint8Array(data.length + 12); u.set(u32(data.length)); for (let i = 0; i < 4; i++) u[4 + i] = type.charCodeAt(i); u.set(data, 8);
    let c = 0xffffffff; for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); u.set(u32((c ^ 0xffffffff) >>> 0), data.length + 8); return u; };
  return URL.createObjectURL(new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", [...u32(W), ...u32(H), 8, 3, 0, 0, 0]), chunk("PLTE", pal), chunk("tRNS", [0]), chunk("IDAT", z), chunk("IEND", [])], { type: "image/png" }));
}
const toURL = (w, h, fn) => `url(${pngURL(w, h, (x, y) => { const i = fn(x, y); return i ? PALETTE[i] : 0; }, K)})`;
// 12×12 테두리: 둥근 픽셀 모서리 · 외곽선 · 위 하이라이트 · 아래 두께(그림자)
function frame(fill, light, shade, pressed = false) {
  const n = 12;
  return toURL(n, n, (x, y) => {
    const cx = Math.min(x, n - 1 - x), cy = Math.min(y, n - 1 - y);
    if (cx + cy < 1) return 0;                               // 모서리 깎기
    if (cx === 0 || cy === 0 || cx + cy === 1) return 1;     // 외곽선
    if (!pressed && y >= n - 2) return shade;               // 아래 두께
    if (pressed && y <= 1) return shade;
    if (y === (pressed ? 2 : 1) || x === 1) return light;   // 하이라이트
    return fill;
  });
}
// 원형 버튼 (지름 d): 외곽선 · 좌상 하이라이트 호 · 아래 두께
function circle(d, fill, light, shade) {
  const r = d / 2;
  return toURL(d, d, (x, y) => {
    const q = Math.hypot(x + 0.5 - r, y + 0.5 - r);
    if (q > r) return 0;
    if (q > r - 1.2) return 1;
    if (y + 0.5 - r > r * 0.45 && q > r - 3.2) return shade;
    const a = Math.atan2(y + 0.5 - r, x + 0.5 - r);
    if (q > r - 3 && a < -1.2 && a > -2.9) return light;
    return fill;
  });
}
// 빈 슬롯: 점선 네모 상자 + 가운데 픽셀 +
function emptySlot() {
  const n = 16;
  return toURL(n, n, (x, y) => {
    const edge = x === 1 || y === 1 || x === n - 2 || y === n - 2;
    if (edge && x > 0 && y > 0 && x < n - 1 && y < n - 1) return (x + y) % 3 === 0 ? 0 : 15;
    if ((x === 7 || x === 8) && y >= 4 && y <= 11) return 15;
    if ((y === 7 || y === 8) && x >= 4 && x <= 11) return 15;
    return 0;
  });
}
function lockIcon() {
  const rows = ["..1111..", ".1....1.", ".1....1.", "11111111", "1EEEEEE1", "1EE11EE1", "1EEEEEE1", "11111111"];
  return toURL(8, 8, (x, y) => { const c = rows[y][x]; return c === "." ? 0 : parseInt(c, 16); });
}

export function installPixelUI() {
  const root = document.documentElement.style;
  const F = {   // 이름: [채움, 하이라이트, 두께]
    cream: [12, 12, 13], mint: [9, 8, 10], pink: [3, 12, 2], butter: [7, 12, 14], lilac: [13, 12, 14], sky: [5, 6, 4], dim: [12, 12, 13], mana: [6, 12, 5],   // dim(잠김) = 크림 · mana = 마나석 줍기
  };
  for (const [k, [f, l, s]] of Object.entries(F)) {
    root.setProperty(`--fr-${k}`, frame(f, l, s));
    root.setProperty(`--frp-${k}`, frame(f, l, s, true));
    root.setProperty(`--ci-${k}`, circle(28, f, l, s));
  }
  for (const [id, E] of Object.entries(ELEMENTS)) root.setProperty(`--ci-el-${id}`, circle(28, E.pal[2], E.pal[1], E.pal[3]));   // (1.13) 원소색 기술 버튼
  root.setProperty("--px-empty", emptySlot());
  root.setProperty("--px-lock", lockIcon());
  root.setProperty("--ci-joy", circle(32, 13, 12, 14));
  root.setProperty("--ci-knob", circle(14, 12, 12, 13));
  root.setProperty("--ci-knobS", circle(8, 12, 12, 14));          // 게이지 손잡이: 8도트 원(×3 = 24px, 화면에 1:1)
}
