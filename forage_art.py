# 고대 유물 상자 · 점액 식물 스프라이트 생성기 (단일 원본)
# 출력: js/forageArt.js (게임이 쓰는 도트 문자열 + 애니메이션 표) · assets/forage/*.png (투명 배경 스프라이트 시트·개별 프레임) · assets/forage/anim.json
# 사용: python3 -I tools/forage_art.py   (PIL 필요) → node tools/build.mjs
# 규격(data.js '시각 규격'): 팔레트 0~f 번호만 · 1px 외곽선(1) · 광원 왼쪽 위 · 앵커 = 하단 중앙 · 외톨이 1점 금지
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEX = "0123456789abcdef"

def G(rows):                                   # 문자열 행 → 2차원 목록('.' = 투명)
    w = max(len(r) for r in rows)
    return [list(r.ljust(w, ".")) for r in rows]

def canvas(w, h): return [["."] * w for _ in range(h)]

def paste(dst, src, x, y):                    # 투명이 아닌 칸만 덮기
    for j, row in enumerate(src):
        for i, c in enumerate(row):
            if c != "." and 0 <= y + j < len(dst) and 0 <= x + i < len(dst[0]): dst[y + j][x + i] = c
    return dst

def recolor(src, m): return [[m.get(c, c) for c in row] for row in src]
def rows(g): return ["".join(r) for r in g]
def shift_rows(src, x0, x1_rows, dx):         # 위쪽 행(0..x1_rows-1)을 dx만큼 옆으로(흔들림)
    out = [r[:] for r in src]
    for j in range(x1_rows):
        r = src[j]; w = len(r)
        out[j] = (["."] * dx + r[:w - dx]) if dx > 0 else (r[-dx:] + ["."] * (-dx)) if dx < 0 else r[:]
    return out

def frame(src, W, H, dx=0, dy=0):             # 하단 중앙 앵커로 W×H 칸에 배치
    c = canvas(W, H); h = len(src); w = len(src[0])
    return paste(c, src, (W - w) // 2 + dx, H - h + dy)

# ───────────── 고대 유물 상자 (16×13 본체, 프레임 칸 18×22) ─────────────
LID = G([
    "..111111111111..",
    ".1ddddeeeeeeef1.",
    "1dd7777777777ef1",
    "1deeeeeeeeeeeff1",
    "1111111111111111",
])
BODY = G([
    "1dee71111117eef1",
    "1dee71665517eef1",
    "1dee71665517eef1",
    "1dee71111117eef1",
    "1e777777777777f1",
    "1eeeeeeeeeeeeff1",
    "1ffffffffffffff1",
    "1111111111111111",
])
INSIDE_GLOW = G(["1c77777777777771", "1ffcccccccccff1".ljust(16, ".")])
CROWN = {                                      # 등급 장식(뚜껑 위): 희귀 = 보석 · 전설 = 왕관 뿔 3개
    "common": None,
    "rare": G(["..1111..", ".133221.", "..1111.."]),
    "legend": G(["11....11....11", "171..1771..171", "1771177771177 1".replace(" ", "")]),
}
RAR = {                                        # 등급별 몸 색(0~f) — 장식과 함께 외형 구분
    "common": {},
    "rare": {"d": "e", "e": "b", "6": "3", "5": "2"},
    "legend": {"d": "c", "e": "7", "f": "e", "7": "3", "6": "c", "5": "6"},
}
CW, CH = 18, 22

def chest_full(rar, lid_dx=0, lid_dy=0, gem_bright=False, band_glow=False, light_gap=False):
    lid, body = [r[:] for r in LID], [r[:] for r in BODY]
    if gem_bright: body = recolor(body, {"6": "c", "5": "6"})
    if band_glow: lid = recolor(lid, {"7": "c"}); body = recolor(body, {"7": "c"})
    c = canvas(CW, CH); bx = (CW - 16) // 2; by = CH - len(BODY)
    paste(c, body, bx, by)
    ly = by - len(LID) + 1 + lid_dy
    if light_gap and lid_dy < 0:
        for j in range(ly + len(LID) - 1, by):
            for i in range(bx + 1, bx + 15): c[j][i] = "7" if j == by - 1 else "c"
    paste(c, lid, bx + lid_dx, ly)
    cr = CROWN[rar]
    if cr: paste(c, cr, (CW - len(cr[0])) // 2 + lid_dx, ly - len(cr) + 1)
    return recolor(c, RAR[rar])

def chest_open(rar, stage):                    # 0: 뚜껑 젖혀짐 + 빛 · 1: 빛 최대 · 2: 빈 상자
    c = canvas(CW, CH); bx = (CW - 16) // 2; by = CH - len(BODY)
    body = [r[:] for r in BODY]
    if stage < 2: body[0] = list("1c77777777777771")
    else: body[0] = list("1ffffffffffffff1")
    paste(c, body, bx, by)
    lidback = G(["..111111111111..", ".1dd7777777777e1.".replace("e1.", "1")[:16], "1111111111111111"])
    lidback = G(["..111111111111..", ".1dd77777777ef1.", "1111111111111111"])
    paste(c, lidback, bx, by - 3 - (1 if stage == 1 else 0))
    if stage < 2:                              # 위로 솟는 빛 기둥(2도트 이상 덩어리)
        top = 1 if stage == 1 else 4
        for j in range(top, by - 3 - (1 if stage == 1 else 0)):
            for i in range(bx + 5, bx + 11): c[j][i] = "c" if 6 <= i - bx <= 9 else "7"
    cr = CROWN[rar]
    return recolor(c, RAR[rar])

def chest_spawn(rar, k):                       # 땅에서 솟아오름: 보이는 위쪽 행 수 = 4·8·12 + 흙
    full = chest_full(rar); vis = [4, 8, 13][k]
    top = next(j for j in range(CH) if any(ch != "." for ch in full[j]))
    c = canvas(CW, CH)
    part = full[top: top + vis + (len(full) - top - 13 if k == 2 else 0)]
    paste(c, part, 0, CH - len(part) - 1)
    for i in range(1, CW - 1): c[CH - 1][i] = "1" if i in (1, 2, CW - 3, CW - 2) else "f"   # 흙더미
    for i in range(3, CW - 3): c[CH - 2][i] = c[CH - 2][i] if c[CH - 2][i] != "." else "e"
    return c

def chest_vanish(rar, k):                      # 부서져 사라짐: 금 → 무너짐 → 돌무더기
    if k == 0:
        c = chest_full(rar)
        for (x, y) in [(6, 9), (7, 10), (7, 11), (8, 12), (11, 15), (12, 16), (12, 17)]:
            if c[y][x] != ".": c[y][x] = "1"
        return c
    if k == 1:
        c = canvas(CW, CH); body = [r[:] for r in BODY]
        jag = G(["..11...11..11...", ".1ee1.1ee11ef1..", "1deee1deeeeeef1."])
        paste(c, body[3:], 1, CH - 5); paste(c, jag, 1, CH - 7)
        return recolor(c, RAR[rar])
    c = canvas(CW, CH)
    rub = G(["...11....11.....", "..1ee1..1ef1.11.", ".1deef11eeff1ef1", "1111111111111111"])
    paste(c, rub, 1, CH - 4)
    return recolor(c, RAR[rar])

# ───────────── 점액 식물 (12×14 칸) ─────────────
PW, PH = 14, 16
PLANT = {
    "mushroom": G([            # 푸른 버섯(마나 포자)
        "...111111...",
        "..1c555541..",
        ".1cc5cc5441.",
        "155555cc5441",
        "145555554441",
        ".1111111111.",
        "....1cd1....",
        "....1cd1....",
        "...1ccdd1...",
        "..11111111..",
    ]),
    "flower": G([              # 붉은 꽃(생명 정수)
        "...11..11...",
        "..1331133 1.".replace(" ", ""),
        ".13333333321",
        ".13337733221",
        "..1337732 1.".replace(" ", ""),
        "...1322221..",
        "....1891....",
        ".11.1891.11.",
        "1891189118 91".replace(" ", ""),
        ".1991891991.",
        "..11111111..",
    ]),
    "vine": G([                # 보라색 덩굴(변이 씨앗)
        "....11......",
        "...1bb1..11.",
        "..1ebbf11bb1",
        "..1bbff1ebf1",
        "...111a11f1.",
        ".11..1a1111.",
        "1981.1a1.11.",
        "19911a1.1bb1",
        ".111a1..1ff1",
        "...1a11..11.",
        "..11a9a11...",
        ".1111111111.",
    ]),
    "fruit": G([               # 황금 열매(응축 젤리)
        ".....11.....",
        "....1981....",
        "..11199111..",
        ".1c771177c1.",
        "1c7777177771",
        "17777e17777e1".replace("e1", "1")[:12],
        "1777e117777 1".replace(" ", "")[:12],
        ".11111.1111.",
        "....1981....",
        "...119911...",
        "..11111111..",
    ]),
}
BUD = {                                        # 자라는 중(종류별 꽃봉오리)
    "mushroom": G(["..1111..", ".1c5541.", "1555544 1".replace(" ", ""), ".111111.", "..1cd1..", ".111111."]),
    "flower": G(["..11..", ".1331.", "13322 1".replace(" ", ""), ".1221.", "..19 1".replace(" ", "")[:6].ljust(6, "."), ".1981.", "111111"]),
    "vine": G(["..11..", ".1bb1.", "1ebbf1", ".1ff1.", "..1a1.", ".11a1.", "111111"]),
    "fruit": G(["..11..", ".1981.", "1c7771", "177771", ".1111.", "..191.", "111111"]),
}
SPROUT = G(["1..1", "8118", ".19.", "1111"])
LEAF = {"mushroom": {"8": "d", "9": "e"}, "flower": {}, "vine": {"8": "a", "9": "a"}, "fruit": {}}
RARE_DECO = {                                  # 희귀: 금빛 왕관 잎 + 큰 반짝이(본체 위에 얹음)
    "mushroom": (G(["1..11..1", "171771 71".replace(" ", ""), "17777771", ".111111."]), -3),
    "flower": (G([".11..11.", "1771177 1".replace(" ", ""), ".111111."]), -2),
    "vine": (G(["..11..", ".1771.", "177c71", ".1771.", "..11.."]), -4),
    "fruit": (G(["1.11.1", "171171", "177771", ".1111."]), -3),
}
GLINT = G([".11.", "1cc1", "1cc1", ".11."])

def plant_full(kind, rare=False):
    c = frame(PLANT[kind], PW, PH)
    if rare:
        d, dy = RARE_DECO[kind]; top = next(j for j in range(PH) if any(ch != "." for ch in c[j]))
        paste(c, d, (PW - len(d[0])) // 2, max(0, top + dy))
    return c

def body_rows(kind):                           # 흔들릴 위쪽(줄기 위) 행 수
    return {"mushroom": 7, "flower": 7, "vine": 6, "fruit": 8}[kind] + (PH - len(PLANT[kind]))

def plant_frames(kind, rare):
    full = plant_full(kind, rare); n = body_rows(kind)
    F = {}
    F["spawn"] = [frame(recolor(SPROUT, LEAF[kind]), PW, PH), frame(BUD[kind], PW, PH), full]
    F["idle"] = [full, shift_rows(full, 0, n, -1), full, shift_rows(full, 0, n, 1)]
    squash = canvas(PW, PH); body = [r for r in full if any(ch != "." for ch in r)]
    paste(squash, body[:2] + body[3:], 0, PH - len(body) + 1)                  # 한 줄 눌림
    stretch = canvas(PW, PH); paste(stretch, body, 0, PH - len(body) - 2)     # 쏙 뽑혀 올라감
    F["pick"] = [squash, stretch]
    spirit = recolor(frame(BUD[kind], PW, PH), {k: "c" for k in HEX[2:] if k != "c"})
    spirit = recolor(spirit, {"1": "d"})
    F["vanish"] = [shift_rows(spirit, 0, PH, 0), frame(GLINT, PW, PH, 0, -6)]
    return F

def chest_frames(rar):
    return {
        "spawn": [chest_spawn(rar, k) for k in range(3)],
        "idle": [chest_full(rar), chest_full(rar), chest_full(rar, gem_bright=True), chest_full(rar)],
        "active": [chest_full(rar, gem_bright=True), chest_full(rar, gem_bright=True, band_glow=True)],
        "shake": [chest_full(rar, lid_dx=-1, gem_bright=True), chest_full(rar, lid_dx=1, gem_bright=True), chest_full(rar, lid_dy=-1, light_gap=True, gem_bright=True, band_glow=True)],
        "open": [chest_full(rar, lid_dy=-2, light_gap=True, band_glow=True), chest_open(rar, 0), chest_open(rar, 1), chest_open(rar, 2)],
        "vanish": [chest_vanish(rar, k) for k in range(3)],
    }

# 애니메이션 표: 프레임 순서·초당 프레임·반복 (게임과 PNG가 같은 표를 씀)
TIMING = {
    "chest": {"spawn": (10, False), "idle": (3, True), "active": (6, True), "shake": (14, True), "open": (8, False), "vanish": (9, False)},
    "plant": {"spawn": (6, False), "idle": (4, True), "pick": (14, False), "vanish": (10, False)},
}

def lint(name, g):                             # 규격 검사: 팔레트 0~f · 같은 색 외톨이 1점 금지(외곽선·투명 제외)
    h, w = len(g), len(g[0]); bad = []
    for y in range(h):
        for x in range(w):
            c = g[y][x]
            if c not in "." + HEX: raise SystemExit(f"{name}: 팔레트 밖 '{c}'")
            if c in ".1": continue
            if not any(0 <= y + dy < h and 0 <= x + dx < w and g[y + dy][x + dx] == c for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): bad.append((x, y, c))
    return bad

def main():
    sprites, anims, sheets, warn = {}, {}, {}, []
    for rar in ["common", "rare", "legend"]:
        A = {}
        for st, frs in chest_frames(rar).items():
            ids = []
            for i, f in enumerate(frs):
                fid = f"chest_{rar}_{st}{i}"; sprites[fid] = rows(f); ids.append(fid)
                warn += [(fid, b) for b in lint(fid, f)]
            fps, loop = TIMING["chest"][st]; A[st] = {"frames": ids, "fps": fps, "loop": loop}
        anims[f"chest_{rar}"] = A
    for kind in PLANT:
        for rare in (False, True):
            A = {}; key = f"plant_{kind}" + ("_rare" if rare else "")
            for st, frs in plant_frames(kind, rare).items():
                ids = []
                for i, f in enumerate(frs):
                    fid = f"{key}_{st}{i}"; sprites[fid] = rows(f); ids.append(fid)
                    warn += [(fid, b) for b in lint(fid, f)]
                fps, loop = TIMING["plant"][st]; A[st] = {"frames": ids, "fps": fps, "loop": loop}
            anims[key] = A
    for fid, r in sprites.items():
        if len(set(len(x) for x in r)) != 1: raise SystemExit(f"{fid}: 행 길이 불일치")
    # js 모듈
    js = ["// 자동 생성: tools/forage_art.py (직접 고치지 말고 생성기를 고친 뒤 다시 실행)",
          "// 고대 유물 상자·점액 식물 도트 프레임(팔레트 0~f) + 애니메이션 표(frames 순서 · fps · loop)",
          "export const FORAGE_SPRITES = {"]
    for fid, r in sprites.items(): js.append(f'  {fid}: {json.dumps(r)},')
    js.append("};"); js.append("export const FORAGE_ANIM = " + json.dumps(anims, ensure_ascii=False) + ";")
    open(os.path.join(ROOT, "js", "forageArt.js"), "w", encoding="utf-8").write("\n".join(js) + "\n")
    # PNG
    from PIL import Image
    src = open(os.path.join(ROOT, "js", "data.js"), encoding="utf-8").read()
    pal = re.search(r"const BG_PALETTE = \[([^\]]*)\]", src)
    cols = re.findall(r'"(#[0-9a-fA-F]{6,8})"', pal.group(1))[:16] if pal else None
    if not cols or len(cols) < 16: raise SystemExit("PALETTE 읽기 실패")
    rgba = [None] + [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,) for h in cols[1:16]]
    out = os.path.join(ROOT, "assets", "forage"); os.makedirs(os.path.join(out, "frames"), exist_ok=True)
    def img(r, scale=1):
        w, h = len(r[0]), len(r); im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); P = im.load()
        for y, row in enumerate(r):
            for x, ch in enumerate(row):
                if ch != ".": P[x, y] = rgba[int(ch, 16)]
        return im.resize((w * scale, h * scale), Image.NEAREST) if scale > 1 else im
    meta = {}
    for name, A in anims.items():
        fr = [f for st in A.values() for f in st["frames"]]
        w, h = len(sprites[fr[0]][0]), len(sprites[fr[0]])
        sheet = Image.new("RGBA", (w * len(fr), h), (0, 0, 0, 0)); col = 0; states = {}
        for st, a in A.items():
            states[st] = {"from": col, "count": len(a["frames"]), "fps": a["fps"], "loop": a["loop"]}
            for f in a["frames"]:
                sheet.paste(img(sprites[f]), (col * w, 0)); img(sprites[f]).save(os.path.join(out, "frames", f + ".png")); col += 1
        sheet.save(os.path.join(out, name + ".png"))
        meta[name] = {"sheet": name + ".png", "frameW": w, "frameH": h, "pivot": "bottom-center", "states": states}
    json.dump({"note": "가로 한 줄 스프라이트 시트. states[이름] = 시작 칸(from)·칸 수·fps·반복. 프레임 PNG는 frames/ 폴더.", "anims": meta}, open(os.path.join(out, "anim.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(sprites), "frames,", len(anims), "anims")
    if warn: print("외톨이 점:", len(warn)); [print(" ", f, b) for f, b in warn[:60]]

main()
