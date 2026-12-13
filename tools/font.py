# 내장 픽셀 글꼴 다시 만들기: 게임에서 쓰는 글자만 GNU Unifont-JP에서 뽑아 dev.html의 @font-face(PixelUni)에 넣음
# 새 문구(특히 일본어·한국어)를 추가한 뒤 실행: python3 -I tools/font.py && node tools/build.mjs
import glob, re, base64, io
from fontTools import subset
from fontTools.ttLib import TTFont
chars = set(chr(c) for c in range(0x20, 0x7f)) | set("·×◆★「」…–—“”‘’→←↑↓∞♥")
for f in glob.glob("js/*.js") + ["dev.html"]:
    chars |= set(re.sub(r"data:font/woff;base64,[A-Za-z0-9+/=]+", "", open(f, encoding="utf-8").read()))
opt = subset.Options(); opt.flavor = "woff"; opt.layout_features = []; opt.name_IDs = ["*"]; opt.notdef_outline = True
f = TTFont("/usr/share/fonts/opentype/unifont/unifont_jp.otf"); s = subset.Subsetter(opt); s.populate(text="".join(c for c in chars if ord(c) >= 0x20)); s.subset(f)
buf = io.BytesIO(); f.flavor = "woff"; f.save(buf)
b = base64.b64encode(buf.getvalue()).decode()
t = open("dev.html", encoding="utf-8").read()
t = re.sub(r"data:font/woff;base64,[A-Za-z0-9+/=]+", "data:font/woff;base64," + b, t, count=1)
open("dev.html", "w", encoding="utf-8").write(t); print("PixelUni", len(buf.getvalue()), "bytes,", len(chars), "chars")
