// UI 픽셀 아트 생성기: 팔레트 16색만으로 9-슬라이스 테두리·원형 버튼 이미지를 만들어 CSS 변수로 등록.
// 나중에 실제 UI 이미지가 오면 같은 CSS 변수 이름으로 교체. Unity: 9-slice Sprite (Border) / UI Image
import { PALETTE, ELEMENTS } from "./data.js";

const K = 3;   // UI 픽셀 배율(고정: 화면 해상도와 무관)
function toURL(w, h, fn) {
  const c = document.createElement("canvas"); c.width = w * K; c.height = h * K;
  const g = c.getContext("2d");
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = fn(x, y); if (i) { g.fillStyle = PALETTE[i]; g.fillRect(x * K, y * K, K, K); } }
  return `url(${blobURL(c)})`;
}
// data URL 대신 blob URL: CSS 변수 문자열이 짧아져 스타일 재계산(특히 iOS Safari)이 가벼워짐
export function blobURL(canvas) {
  const d = canvas.toDataURL(), bin = atob(d.slice(d.indexOf(",") + 1)), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([u], { type: "image/png" }));
}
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
