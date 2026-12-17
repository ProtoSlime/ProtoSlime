# (0.9) PNG 엔티티 에셋 → 게임 도트 스프라이트(js/pngArt.js) + 미리보기
# python3 -I tools/png_art.py   (원본: assets/png_src/*.png)
# 원본은 AI 생성(가짜 픽셀) → 판마다 정한 크기로 면적 축소 → 알파 0/1 → 스프라이트마다 최대 15색 양자화 → 1px 외곽선 보정
# 결과 형식: { id: { w, h, pal: ["#rrggbb", ...], px: "0..f 문자열(0 = 투명)" } } — atlas.js가 그대로 굽고, CFG.pngArt=false면 쓰지 않음(롤백)
import json, os, sys
from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "png_src")


def frames(im, gap=3, rowgap=6):
    a = np.array(im)[..., 3] > 40
    rows = a.any(1); H = len(rows); y = 0; bands = []
    while y < H:
        if rows[y]:
            y0 = y
            while y < H and rows[y:y + rowgap].any(): y += 1
            bands.append((y0, y))
        y += 1
    out = []
    for y0, y1 in bands:
        cols = a[y0:y1].any(0); W = len(cols); x = 0; row = []
        while x < W:
            if cols[x]:
                x0 = x
                while x < W and cols[x:x + gap].any(): x += 1
                sub = a[y0:y1, x0:x]; ys = np.where(sub.any(1))[0]
                b = (x0, y0 + ys[0], x, y0 + ys[-1] + 1)
                if not (b[2] - b[0] <= 50 and b[3] - b[1] <= 50 and x0 > W * 0.6): row.append(b)   # 오른쪽 아래 워터마크(48×48) 제외
            x += 1
        if row: out.append(row)
    return out


def shrink(im, box, scale, maxh=None):
    c = im.crop(box)
    w = max(1, round(c.width / scale)); h = max(1, round(c.height / scale))
    if maxh and h > maxh: w = max(1, round(w * maxh / h)); h = maxh
    arr = np.array(c).astype(float)
    a = arr[..., 3:4] / 255
    pre = np.concatenate([arr[..., :3] * a, a * 255], -1).astype(np.uint8)          # 미리 곱한 알파로 축소(테두리 흰 번짐 방지)
    sm = np.array(Image.fromarray(pre, "RGBA").resize((w, h), Image.BOX)).astype(float)
    al = sm[..., 3] / 255; m = al > 0.45
    rgb = np.where(al[..., None] > 0, sm[..., :3] / np.maximum(al[..., None], 1e-6), 0)
    return np.clip(rgb, 0, 255).astype(np.uint8), m


def quant(rgb, m, n=15):
    if not m.any(): return [], np.zeros(m.shape, int)
    pts = rgb[m]
    img = Image.fromarray(pts.reshape(1, -1, 3), "RGB").quantize(colors=min(n, len(pts)), method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = img.getpalette()[:3 * n]; idx = np.array(img).reshape(-1)
    used = sorted(set(idx.tolist())); remap = {u: i + 1 for i, u in enumerate(used)}
    out = np.zeros(m.shape, int); out[m] = [remap[i] for i in idx]
    cols = ["#%02x%02x%02x" % tuple(pal[3 * u:3 * u + 3]) for u in used]
    return cols, out


def outline(cols, px):
    # 가장 어두운 색 = 외곽선. 투명과 닿는 칸은 외곽선색으로(1px 외곽선 원칙) · 외톨이 1점 제거
    if not cols: return px
    lum = [sum(int(c[i:i + 2], 16) * k for i, k in ((1, .3), (3, .59), (5, .11))) for c in cols]
    dark = 1 + int(np.argmin(lum)); h, w = px.shape; out = px.copy()
    for y in range(h):
        for x in range(w):
            if not px[y, x]: continue
            nb = [px[y + dy, x + dx] if 0 <= y + dy < h and 0 <= x + dx < w else 0 for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))]
            if all(v == 0 for v in nb): out[y, x] = 0
            elif any(v == 0 for v in nb): out[y, x] = dark
    return out


def pack(rgb, m, flip=False, canvas=None, foot=None):
    cols, px = quant(rgb, m)
    px = outline(cols, px)
    if flip: px = px[:, ::-1]
    if canvas:                                                       # 슬라임: 16×16 칸에 발밑(foot 행)·가운데 맞춤 → render.js 기존 오프셋(-8,-13) 그대로
        W, H = canvas; c = np.zeros((H, W), int); h, w = px.shape
        x0 = (W - w) // 2; y0 = foot - h + 1
        ys, xs = slice(max(0, y0), y0 + h), slice(max(0, x0), x0 + w)
        c[ys, xs] = px[max(0, -y0):, max(0, -x0):][: c[ys, xs].shape[0], : c[ys, xs].shape[1]]
        px = c
    return {"w": int(px.shape[1]), "h": int(px.shape[0]), "pal": cols, "px": "".join("0123456789abcdef"[v] for v in px.reshape(-1))}


OUT = {}
# ── 플레이어 슬라임: 스킨별 시트 · 프레임 3 = 정면, 6 = 오른쪽(왼쪽 = 반전), 0 = 위로, 4 = 내려찍기 웅크림, 17 = 포식 입 벌림
SLIME = {"base": ("slime_green.png", 0), "berry": ("slime_red.png", 0), "sky": ("slime_blue.png", 0), "sun": ("slime_orange.png", 0),
         "mint": ("slime_teal_lilac_yellow.png", 0), "lilac": ("slime_teal_lilac_yellow.png", 1), "lemon": ("slime_teal_lilac_yellow.png", 2)}
FACE = {"": (3, False), "R": (6, False), "L": (6, True), "U": (0, False), "C": (4, False), "O": (17, False)}
for sk, (fn, row) in SLIME.items():
    im = Image.open(os.path.join(SRC, fn)).convert("RGBA"); F = frames(im)[row]
    sc = (F[3][2] - F[3][0]) / 14                                     # 정면 몸통 너비 = 14도트(기존과 같음)
    for k, (i, fl) in FACE.items():
        rgb, m = shrink(im, F[i], sc, 13)
        OUT[f"slime{k}@{sk}"] = pack(rgb, m, fl, (16, 16), 12)
# ── 일반 적: 줄 = 빨강·파랑·노랑, 칸 = 벌레·개미·달팽이·개구리·버섯·도둑 × 3프레임
im = Image.open(os.path.join(SRC, "enemies.png")).convert("RGBA"); R = frames(im)
sc = (R[0][0][2] - R[0][0][0]) / 12                                   # 벌레 너비 12도트 기준(나머지는 같은 비율)
KIND = ["bug", "ant", "snail", "frog", "shroom", "thief"]
for row, col in zip(R, ["red", "blue", "yellow"]):
    for j, kind in enumerate(KIND):
        for f in range(2):
            rgb, m = shrink(im, row[j * 3 + f], sc)
            OUT[f"{kind}{f}" + ("" if col == "red" else "@" + col)] = pack(rgb, m)
# ── 정예 딱정벌레 · 보스 3종(걷기 2 + 예고 자세 1)
def sheet(fn, ids, width):
    im = Image.open(os.path.join(SRC, fn)).convert("RGBA"); F = frames(im)[0]; sc = (F[0][2] - F[0][0]) / width
    for id, i in ids.items():
        rgb, m = shrink(im, F[i], sc); OUT[id] = pack(rgb, m)
sheet("elite_beetle.png", {"pBeetle0": 0, "pBeetle1": 1}, 18)
sheet("boss_bug.png", {"pBossBug0": 0, "pBossBug1": 1, "pBossBugT": 3}, 30)
sheet("boss_thief.png", {"pBossThief0": 0, "pBossThief1": 1, "pBossThiefT": 3}, 30)
sheet("boss_rhino.png", {"pBoss10": 0, "pBoss11": 1, "pBoss1T": 2}, 32)

with open(os.path.join(ROOT, "js", "pngArt.js"), "w") as f:
    f.write("// (0.9) tools/png_art.py 생성 — 직접 수정 금지. PNG 엔티티 에셋(스프라이트마다 자체 팔레트 ≤15색). CFG.pngArt=false면 미사용(기존 도트로 롤백)\n")
    f.write("export const PNG_ART = " + json.dumps(OUT, separators=(",", ":")) + ";\n")

# 미리보기(4배)
def img(d):
    a = np.zeros((d["h"], d["w"], 4), np.uint8)
    for k, ch in enumerate(d["px"]):
        v = int(ch, 16)
        if v: a[k // d["w"], k % d["w"]] = [int(d["pal"][v - 1][i:i + 2], 16) for i in (1, 3, 5)] + [255]
    return Image.fromarray(a)
if len(sys.argv) > 1:
    groups = [[k for k in OUT if k.startswith("slime") and k.endswith("@" + sk)] for sk in SLIME] + [[k for k in OUT if k.startswith(kd) and not k.startswith("pB")] for kd in KIND] + [[k for k in OUT if k.startswith("pB")]]
    S = 4; pad = 4; rowsH = [max(OUT[k]["h"] for k in g) for g in groups]; W = max(sum(OUT[k]["w"] + pad for k in g) for g in groups)
    sheetI = Image.new("RGBA", (W * S + pad * S, (sum(rowsH) + pad * len(groups)) * S + pad * S), (52, 40, 70, 255)); y = pad
    for g, h in zip(groups, rowsH):
        x = pad
        for k in g:
            t = img(OUT[k]); sheetI.alpha_composite(t.resize((t.width * S, t.height * S), Image.NEAREST), (x * S, (y + h - t.height) * S)); x += t.width + pad
        y += h + pad
    sheetI.save(sys.argv[1])
print(len(OUT), "sprites", os.path.getsize(os.path.join(ROOT, "js", "pngArt.js")), "bytes")

# ── (0.902) 보스 2·3(거북 두 줄: 걷기 0·1, 예고 2) · 장애물·바닥 · 아이콘 · 이펙트
def rowsheet(fn, row, ids, width):
    im = Image.open(os.path.join(SRC, fn)).convert("RGBA"); F = frames(im)[row]; sc = (F[0][2] - F[0][0]) / width
    for id, i in ids.items():
        rgb, m = shrink(im, F[i], sc); OUT[id] = pack(rgb, m)
rowsheet("boss_turtles.png", 0, {"pBoss20": 0, "pBoss21": 1, "pBoss2T": 2}, 34)
rowsheet("boss_turtles.png", 1, {"pBoss30": 0, "pBoss31": 1, "pBoss3T": 2}, 36)

def darker(hexc, k):
    return "#%02x%02x%02x" % tuple(int(int(hexc[i:i + 2], 16) * k) for i in (1, 3, 5))
im = Image.open(os.path.join(SRC, "terrain.png")).convert("RGBA"); T = frames(im)[0]
for id, i, width in (("ob_stump", 0, 16), ("ob_rock", 1, 14)):
    rgb, m = shrink(im, T[i], (T[i][2] - T[i][0]) / width); d = pack(rgb, m)
    if id == "ob_stump":                                             # 그루터기 테두리 = 그루터기 나무색을 어둡게(검보라 외곽선 대신)
        lum = [sum(int(c[j:j + 2], 16) * k for j, k in ((1, .3), (3, .59), (5, .11))) for c in d["pal"]]
        o = int(np.argmin(lum)); browns = [c for c in d["pal"] if int(c[1:3], 16) > int(c[5:7], 16) + 30]
        base = sorted(browns, key=lambda c: sum(int(c[j:j + 2], 16) for j in (1, 3, 5)))[0] if browns else "#7a4a2a"
        d["pal"][o] = darker(base, 0.55)
    OUT[id] = d
import colorsys as _cs
_r = OUT["ob_rock"]; _pal = []
for c in _r["pal"]:                                                  # (0.91) 동굴 결정 = 바위 그림을 청록으로(밝기 유지, 외곽선은 그대로 어둡게)
    rr, gg, bb = (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)); h, l, sat = _cs.rgb_to_hls(rr, gg, bb)
    q = _cs.hls_to_rgb(0.48, l * 0.92, 0.6); _pal.append("#%02x%02x%02x" % tuple(int(v * 255) for v in q))
_dk = min(range(len(_r["pal"])), key=lambda i: sum(int(_r["pal"][i][j:j + 2], 16) for j in (1, 3, 5))); _pal[_dk] = _r["pal"][_dk]   # 외곽선 색 유지
OUT["ob_crystal"] = {**_r, "pal": _pal}
for id, i in (("tile_meadow", 2), ("tile_forest", 3), ("tile_swamp", 4)):   # 바닥 타일 32×32(이어 붙임)
    c = im.crop(T[i]).resize((32, 32), Image.BOX).convert("RGB")
    q = c.quantize(colors=15, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE); pal = q.getpalette()[:45]; a = np.array(q)
    OUT[id] = {"w": 32, "h": 32, "pal": ["#%02x%02x%02x" % tuple(pal[3 * u:3 * u + 3]) for u in range(15)], "px": "".join("0123456789abcdef"[v + 1] for v in a.reshape(-1))}

im = Image.open(os.path.join(SRC, "icons.png")).convert("RGBA"); A2 = np.array(im)[..., 3] > 40
ys = np.where(A2[:600].any(1))[0]; y0, y1 = ys.min(), ys.max() + 1; cols = A2[y0:y1].any(0); I = []; x = 0
while x < len(cols):                                                 # 세로로 투영해 칸 나누기(분열 아이콘 두 덩이는 6px 안이면 합침)
    if cols[x]:
        x0 = x
        while x < len(cols) and cols[x:x + 6].any(): x += 1
        sub = A2[y0:y1, x0:x]; yy = np.where(sub.any(1))[0]; I.append((x0, y0 + yy[0], x, y0 + yy[-1] + 1))
    x += 1
print("icons", len(I))
ICON = [("ui_icoDash", 16), ("ui_icoShot", 16), ("ui_icoDevour", 16), ("ui_icoSplit", 16), ("ui_icoGlob", 16), ("ui_icoAcid", 16), ("ui_icoSlam", 16),
        ("ui_forkShop", 16), ("ui_forkEvent", 16), ("ui_forkHunt", 16), ("ui_heart", 16), ("ui_stone", 14), ("ui_mana", 16), ("ui_jelly", 16)]
for (id, width), b in zip(ICON, I):
    rgb, m = shrink(im, b, max(b[2] - b[0], b[3] - b[1]) / width); OUT[id] = pack(rgb, m)   # 긴 변 기준(아이콘 크기 고르게)
def tint(d, fn):                                                     # 빈 하트·임시 하트: 외곽선은 두고 안쪽 색만 밝기 유지해 바꿈
    lum = [sum(int(c[j:j + 2], 16) * k for j, k in ((1, .3), (3, .59), (5, .11))) / 255 for c in d["pal"]]; o = int(np.argmin(lum))
    return {**d, "pal": [c if i == o else fn(lum[i]) for i, c in enumerate(d["pal"])]}
OUT["ui_heartE"] = tint(OUT["ui_heart"], lambda L: "#%02x%02x%02x" % (int(60 + 70 * L), int(50 + 60 * L), int(80 + 70 * L)))
OUT["ui_heartT"] = tint(OUT["ui_heart"], lambda L: "#%02x%02x%02x" % (int(150 + 105 * L), int(120 + 110 * L), int(40 + 60 * L)))

im = Image.open(os.path.join(SRC, "effects.png")).convert("RGBA")
RB = [(11, 140), (150, 300), (320, 432), (440, 575), (582, 715), (716, 862)]; CB = [(0, 140), (140, 282), (282, 433), (433, 580), (580, 720)]
for name, (y0, y1), size in zip(["spark", "pop", "splash", "fire", "ice", "bolt"], RB, [22, 22, 24, 24, 24, 24]):
    for f, (x0, x1) in enumerate(CB):
        sub = im.crop((x0, y0, x1, y1)); bb = sub.getbbox()
        if not bb: continue
        box = (x0 + bb[0], y0 + bb[1], x0 + bb[2], y0 + bb[3])
        sc = max(box[2] - box[0], box[3] - box[1]) / size if f == 0 else scE
        if f == 0: scE = max((x1 - x0), (y1 - y0)) / (size * 1.25)  # 한 줄은 같은 배율(프레임이 커지며 퍼지게)
        rgb, m = shrink(im, box, scE)
        cols, px = quant(rgb, m)
        OUT[f"fx_{name}{f}"] = {"w": int(px.shape[1]), "h": int(px.shape[0]), "pal": cols, "px": "".join("0123456789abcdef"[v] for v in px.reshape(-1))}

# ── (0.903) 치장 모자 12종(요리사 모자는 옛 도트 유지). 원본 = 깨끗한 도트(격자 32·32·29.3·20px) → a·b·c는 원래 격자, d는 옛 모자 너비에 맞춰 축소
HAT_SRC = [("hats_a.png", ["ushanka", "cap", "beret"], 32), ("hats_b.png", ["wizard", "flowers", "pirate"], 32), ("hats_c.png", ["bow", "viking", "frog"], 29.3), ("hats_d.png", ["straw", "crown", "tiara"], None)]
OLD_W = {"straw": 13, "crown": 11, "tiara": 11}
for fn, names, cell in HAT_SRC:
    im = Image.open(os.path.join(SRC, fn)).convert("RGBA"); A3 = np.array(im)[..., 3] > 40
    XR = {"hats_b.png": [(0, 420), (420, 836), (836, 1300)], "hats_c.png": [(0, 424), (424, 812), (812, 1300)]}.get(fn)   # 붙어 있는 모자는 칸을 손으로 나눔
    if XR: F = []; [F.append((x0 + np.where(A3[:, x0:x1].any(0))[0][0], np.where(A3[:, x0:x1].any(1))[0][0], x0 + np.where(A3[:, x0:x1].any(0))[0][-1] + 1, np.where(A3[:, x0:x1].any(1))[0][-1] + 1)) for x0, x1 in XR]
    else: F = [b for row in frames(im, gap=3) for b in row]; F.sort(key=lambda b: b[0])
    for name, b in zip(names, F):
        sc = cell or (b[2] - b[0]) / OLD_W[name]
        if name == "ushanka": continue                               # (0.903) 털모자 삭제
        rgb, m = shrink(im, b, sc); OUT["hat_" + name] = pack(rgb, m, name == "wizard")   # (0.903) 마법사 모자는 기본 방향 반전(끝이 왼쪽)

# ── (0.912) 손도트 새 적(기존 슬라임 화풍 = 깨끗한 도트, 팔레트 색만): 산성 박쥐(5단계 · 빨·파·노) · 도망 상자 · 문자 → 색
HAND_PAL = {"1": "#3b2d4f", "2": "#b02f6e", "3": "#ff4d7d", "f": "#7a64a8", "e": "#c2a8e0", "C": "#fff7ec", "8": "#b4f25c", "9": "#3fd06c",
            "r": "#5c3726", "t": "#a2683a", "s": "#e0a463", "7": "#ffd55a", "z": "#e3b444"}
HAND = {
    "bat0": ["1.........1", "31.......13", "331.111.133", "3331fef1333", ".31fCfCf13.", "..1fffff1..", "...1fff1...", "....191....", ".....8....."],
    "bat1": ["...........", "....111....", "...1fef1...", ".11fCfCf11.", "1331fff1331", "13331f13331", ".113111311.", "....191....", ".....8....."],
    "chest0": ["..11111111..", ".1ssssssss1.", "1tsssssssst1", "177777777771", "1tt1tttt1tt1", "1tttt77tttt1", "1tttt11tttt1", ".1111111111.", "..1r1..1r1..", "..11....11.."],
    "chest1": ["..11111111..", ".1ssssssss1.", "1tsssssssst1", "177777777771", "1tt1tttt1tt1", "1tttt77tttt1", "1tttt11tttt1", ".1111111111.", ".1r1....1r1.", ".11......11."],
}
SWAP = {"blue": {"#b02f6e": "#3f63f0", "#ff4d7d": "#4aa8ff"}, "yellow": {"#b02f6e": "#c9772a", "#ff4d7d": "#ffd55a"}}
for id, rows in HAND.items():
    cols = sorted({c for r in rows for c in r if c != "."}); pal = [HAND_PAL[c] for c in cols]
    d = {"w": len(rows[0]), "h": len(rows), "pal": pal, "px": "".join("0" if c == "." else "0123456789abcdef"[cols.index(c) + 1] for r in rows for c in r)}
    assert all(len(r) == d["w"] for r in rows), id
    OUT[id] = d
    if id.startswith("bat"):
        for col, m in SWAP.items(): OUT[f"{id}@{col}"] = {**d, "pal": [m.get(c, c) for c in pal]}

# ── (0.9) 로비 시설 6종: 한 장(2×3)을 잘라 도트로 줄이고, 색 계열별로 밝기 물결을 4프레임 굽기(포털 소용돌이·연못 일렁임·불꽃·트로피 반짝임)
import colorsys
LOB = {"gate": (0, 0, 64), "pond": (0, 1, 60), "hatch": (0, 2, 50), "hall": (1, 0, 50), "altar": (1, 1, 46), "cart": (1, 2, 52)}
# 애니 규칙: (색상 범위°, 채도 최소, 영역[x0,y0,x1,y1 비율], 물결 종류)
ANIM = {
    "gate":  [((185, 235), 0.45, (0.28, 0.12, 0.72, 0.8), "swirl")],
    "pond":  [((60, 115), 0.4, (0.15, 0.25, 0.85, 0.8), "ripple")],
    "hatch": [((15, 50), 0.5, (0.35, 0.55, 0.65, 0.85), "flicker"), ((70, 120), 0.4, (0.25, 0.05, 0.8, 0.5), "bob")],
    "hall":  [((38, 58), 0.45, (0.2, 0.0, 0.8, 0.4), "sweep"), ((38, 58), 0.5, (0.0, 0.35, 1.0, 0.7), "twinkle")],
    "altar": [((70, 125), 0.35, (0.25, 0.0, 0.75, 0.65), "swirl"), ((10, 50), 0.5, (0.0, 0.5, 1.0, 0.85), "flicker")],
    "cart":  [((15, 50), 0.5, (0.0, 0.3, 0.25, 0.7), "flicker"), ((70, 125), 0.35, (0.25, 0.0, 0.7, 0.35), "bob")],
}
LOBBY_META = {}
im = Image.open(os.path.join(SRC, "lobby_objects.png")).convert("RGBA"); A = np.array(im)[..., 3] > 40
for id, (r, c, width) in LOB.items():
    sub = A[r * 512:(r + 1) * 512, c * 512:(c + 1) * 512]; ys, xs = np.where(sub)
    box = (c * 512 + xs.min(), r * 512 + ys.min(), c * 512 + xs.max() + 1, r * 512 + ys.max() + 1)
    rgb, m = shrink(im, box, (box[2] - box[0]) / width)
    cols, px = quant(rgb, m, 15); px = outline(cols, px)
    h, w = px.shape; rgbc = [tuple(int(cc[i:i + 2], 16) / 255 for i in (1, 3, 5)) for cc in cols]
    hsv = [colorsys.rgb_to_hsv(*q) for q in rgbc]
    frames_px = []
    for f in range(4):
        out = px.copy()
        for (h0, h1), smin, (rx0, ry0, rx1, ry1), kind in ANIM.get(id, []):
            cls = [i + 1 for i, (H, S, V) in enumerate(hsv) if h0 <= H * 360 <= h1 and S >= smin]
            if len(cls) < 2: continue
            cls.sort(key=lambda i: hsv[i - 1][2]); rank = {v: k for k, v in enumerate(cls)}
            cx, cy = (rx0 + rx1) / 2 * w, (ry0 + ry1) / 2 * h
            for y in range(int(ry0 * h), int(ry1 * h)):
                for x in range(int(rx0 * w), int(rx1 * w)):
                    v = px[y, x]
                    if v not in rank: continue
                    if kind == "swirl": d = round(np.sin(np.hypot(x - cx, (y - cy) * 1.2) * 0.9 - f * np.pi / 2))
                    elif kind == "ripple": d = round(np.sin((x * 0.7 + y * 1.3) * 0.6 - f * np.pi / 2))
                    elif kind == "flicker": d = [0, 1, 0, -1][(f + (x + y) % 2) % 4]
                    elif kind == "bob": d = 1 if (y - int(ry0 * h)) % 4 == f else 0
                    elif kind == "sweep": d = 2 if abs((x - y) - (f * w * 0.3 - w * 0.2)) < 2 else 0
                    else: d = 1 if (x * 7 + y * 3 + f) % 9 == 0 else 0
                    out[y, x] = cls[max(0, min(len(cls) - 1, rank[v] + d))]
        frames_px.append(out)
    for f, fp in enumerate(frames_px):
        OUT[f"lob_{id}{f}"] = {"w": w, "h": h, "pal": cols, "px": "".join("0123456789abcdef"[v] for v in fp.reshape(-1))}
    LOBBY_META[id] = {"w": w, "h": h}
from collections import deque as _dq
def unbg(fn, tol=26):
    im = Image.open(os.path.join(SRC, fn)).convert("RGBA"); a = np.array(im).astype(int)
    if (a[..., 3] < 20).mean() > 0.3: return im
    h, w = a.shape[:2]; bg = a[2, 2, :3]; seen = np.zeros((h, w), bool); q = _dq([(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)])
    near = np.abs(a[..., :3] - bg).max(-1) <= tol
    while q:
        y, x = q.popleft()
        if seen[y, x] or not near[y, x]: continue
        seen[y, x] = True
        if y > 0: q.append((y - 1, x))
        if y < h - 1: q.append((y + 1, x))
        if x > 0: q.append((y, x - 1))
        if x < w - 1: q.append((y, x + 1))
    a[seen, 3] = 0; return Image.fromarray(a.astype(np.uint8))
def cells(im, rows=None):
    A = np.array(im)[..., 3] > 40; ys = A.any(1); bands = []; y = 0
    while y < len(ys):
        if ys[y]:
            y0 = y
            while y < len(ys) and ys[y:y + 8].any(): y += 1
            bands.append((y0, y))
        y += 1
    out = []
    for y0, y1 in bands:
        if y1 - y0 < 40: continue                                     # 작은 반짝이·워터마크 줄 제외
        cs = A[y0:y1].any(0); row = []; x = 0
        while x < len(cs):
            if cs[x]:
                x0 = x
                while x < len(cs) and cs[x:x + 14].any(): x += 1
                if x - x0 > 40: sub = A[y0:y1, x0:x]; yy = np.where(sub.any(1))[0]; row.append((x0, y0 + yy[0], x, y0 + yy[-1] + 1))
            x += 1
        out.append(row)
    return out
# ── (0.903) 로비 가운데 스폰 발판(목업에서 잘라 풀 배경 제거) · 하늘색 문양 4프레임 숨쉬듯 밝아짐
im = unbg("lobby_spawn.png"); _A = np.array(im)[..., 3] > 40; _A[:, im.width // 2:] = False; _xs = np.where(_A.sum(0) > 6)[0];   # 오른쪽 아래 워터마크 제외
_ys = np.where(_A.sum(1) > 6)[0];   # 흩어진 잡티는 빼고 그림 영역만
im = im.crop((_xs.min(), _ys.min(), _xs.max() + 1, _ys.max() + 1))                # (0.913) 새 스폰 발판 그림(배경 지우고 그림 영역만)
rgb, m = shrink(im, (0, 0, im.width, im.height), im.width / 90)   # 원본 도트를 약 90px 너비로(문양 선이 남는 크기)
cols, px = quant(rgb, m, 15); px = outline(cols, px)
hsv = [colorsys.rgb_to_hsv(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))) for c in cols]
cyan = sorted([i + 1 for i, (H, S, V) in enumerate(hsv) if 170 <= H * 360 <= 215 and S > 0.35], key=lambda i: hsv[i - 1][2]); rk = {v: k for k, v in enumerate(cyan)}
h, w = px.shape
for f in range(4):
    o = px.copy()
    if len(cyan) > 1:
        for y in range(h):
            for x in range(w):
                v = px[y, x]
                if v in rk: d = round(np.sin(np.hypot(x - w / 2, (y - h / 2) * 1.6) * 0.35 - f * np.pi / 2)); o[y, x] = cyan[max(0, min(len(cyan) - 1, rk[v] + d))]
    OUT[f"lob_spawn{f}"] = {"w": w, "h": h, "pal": cols, "px": "".join("0123456789abcdef"[v] for v in o.reshape(-1))}
LOBBY_META["spawn"] = {"w": w, "h": h}

# ── (0.913) 받은 시트로 교체: 산성 박쥐(3색×4) · 도망 상자(5) · 황금 점액(4). 불투명 배경은 가장자리에서 번지는 채우기로 지움
im = unbg("bat.png"); B = cells(im); sc = (B[0][0][2] - B[0][0][0]) / 18
for row, col in zip(B, ["", "@blue", "@yellow"]):
    for i, nm in enumerate(["bat0", "bat1", "batT", "batH"]):
        if i < len(row): rgb, m = shrink(im, row[i], sc); OUT[nm + col] = pack(rgb, m)
for k in [k for k in OUT if k.startswith("bat")]:                    # 박쥐 몸통이 어두운 동굴 바닥(#4c3f74)에 묻히지 않게: 외곽선만 두고 어두운 색을 밝은 보라로 끌어올림
    d = OUT[k]; L = [sum(int(c[j:j + 2], 16) * w for j, w in ((1, .3), (3, .59), (5, .11))) for c in d["pal"]]; o = int(np.argmin(L)); np_ = []
    for i, c in enumerate(d["pal"]):
        r, g, b = (int(c[j:j + 2], 16) for j in (1, 3, 5))
        if i != o and L[i] < 110: f = 1.0 + (110 - L[i]) / 110 * 0.9; r, g, b = (min(255, int(v * f + 22)) for v in (r, g, b))
        np_.append("#%02x%02x%02x" % (r, g, b))
    d["pal"] = np_
im = unbg("chest.png"); C = cells(im)[0]; sc = (C[0][2] - C[0][0]) / 14
for i, nm in enumerate(["chest0", "chest1", "chestT", "chestH", "chestX"]):
    if i < len(C): rgb, m = shrink(im, C[i], sc); OUT[nm] = pack(rgb, m)
im = unbg("gold_slime.png"); G = cells(im)[0]; sc = (G[0][2] - G[0][0]) / 21
for i, nm in enumerate(["gslime0", "gslime1", "gslimeT", "gslimeH"]):
    if i < len(G): rgb, m = shrink(im, G[i], sc); OUT[nm] = pack(rgb, m)
print("bat rows", [len(r) for r in B], "chest", len(C), "gold", len(G))

# ── (0.912) 그림 통일: 적·정예·보스·장애물 PNG의 색을 게임 팔레트(data.js PALETTE)의 가장 가까운 색으로 맞춤 → 손도트 슬라임·옛 적과 같은 색 세계
import re as _re
_PAL = _re.findall(r'"(#[0-9a-fA-F]{6})"', open(os.path.join(ROOT, "js", "data.js")).read().split("BG_PALETTE = [", 1)[1].split("];", 1)[0])
_PRGB = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in _PAL]
def _near(h):
    r, g, b = (int(h[i:i + 2], 16) for i in (1, 3, 5))
    best = min(_PRGB, key=lambda q: 2 * (q[0] - r) ** 2 + 4 * (q[1] - g) ** 2 + 3 * (q[2] - b) ** 2)
    return "#%02x%02x%02x" % best
for id, d in OUT.items():
    if _re.match(r"^(bug|ant|snail|frog|shroom|thief)[01](@|$)|^pB|^ob_", id): d["pal"] = [_near(c) for c in d["pal"]]

# (0.914) 꺼 둔 그림(PNG 슬라임 7스킨·바닥 타일 · 털모자)은 게임 파일에서 빼서 따로 보관 → pngArt.js 가벼워짐. 다시 쓰려면 이 파일에서 되살림
_UNUSED = {k: OUT.pop(k) for k in [k for k in OUT if (k.startswith("slime") and "@" in k) or k.startswith("tile_")]}
os.makedirs(os.path.join(ROOT, "assets", "png_cut"), exist_ok=True)
json.dump(_UNUSED, open(os.path.join(ROOT, "assets", "png_cut", "unused_art.json"), "w"), separators=(",", ":"))

with open(os.path.join(ROOT, "js", "pngArt.js"), "w") as f:
    f.write("// (0.9) tools/png_art.py 생성 — 직접 수정 금지. PNG 에셋(스프라이트마다 자체 팔레트 ≤15색). CFG.pngArt / CFG.pngLobby = false면 미사용(기존 도트로 롤백)\n")
    f.write("export const PNG_ART = " + json.dumps(OUT, separators=(",", ":")) + ";\n")
    f.write("export const PNG_LOBBY = " + json.dumps(LOBBY_META, separators=(",", ":")) + ";   // 로비 시설 크기(이름표 높이·충돌 상자 계산용)\n")
if len(sys.argv) > 2:
    S = 4; ids = list(LOB); Wt = sum(LOBBY_META[i]["w"] + 6 for i in ids) + 6; Ht = max(LOBBY_META[i]["h"] for i in ids)
    sh = Image.new("RGBA", ((Wt) * S, (Ht * 4 + 30) * S), (40, 34, 49, 255))
    for f in range(4):
        x = 6
        for i in ids:
            t = img(OUT[f"lob_{i}{f}"]); sh.alpha_composite(t.resize((t.width * S, t.height * S), Image.NEAREST), (x * S, (f * (Ht + 6) + 6 + Ht - t.height) * S)); x += t.width + 6
    sh.save(sys.argv[2])
    gif = []
    for f in range(4):
        fr = Image.new("RGBA", (Wt * S, (Ht + 12) * S), (40, 34, 49, 255)); x = 6
        for i in ids:
            t = img(OUT[f"lob_{i}{f}"]); fr.alpha_composite(t.resize((t.width * S, t.height * S), Image.NEAREST), (x * S, (6 + Ht - t.height) * S)); x += t.width + 6
        gif.append(fr.convert("RGB"))
    gif[0].save(sys.argv[2].replace(".png", ".gif"), save_all=True, append_images=gif[1:], duration=160, loop=0)
print("lobby", LOBBY_META)
