from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
 def snapshot(f):
  p=b.new_page()
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://**/*',lambda r:r.abort())
  p.goto(f.resolve().as_uri())
  a=p.evaluate("""()=>{const a=__M.atlas.buildAtlas();return [a.rects,a.canvas.toDataURL(),__M.data.CFG.forestLobby]}""")
  assert not errors,errors
  p.close()
  return a
 before=snapshot(Path(sys.argv[1]))
 after=snapshot(root/'index.html')
 assert before==after
 print("PASS atlas image and all sprite coordinates",len(after[0]))
 b.close()
