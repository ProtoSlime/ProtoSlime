from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
 def sprites(path):
  p=b.new_page();p.route('https://**/*',lambda r:r.abort());p.goto(path.as_uri());p.wait_for_timeout(300)
  a=p.evaluate("""()=>{const a=__M.atlas.buildAtlas(),g=a.canvas.getContext('2d'),out={};for(const [id,r] of Object.entries(a.rects)){let data=g.getImageData(r.x,r.y,r.w,r.h).data;out[id]=[r.w,r.h,Array.from(data).join(',')];}return out}""");p.close();return a
 old=sprites(root.parent/'original'/'index.html')
 new=sprites(root/'index.html')
 diff=[k for k,v in old.items() if new.get(k)!=v]
 assert not diff,diff
 print('PASS',len(old),'original atlas sprites exact RGBA pixels and dimensions, including stone and mana')
 for n in ['favicon-32.png','apple-touch-icon.png','icon-192.png','icon-512.png']:
  assert (root/n).read_bytes()==(root.parent/'original'/n).read_bytes()
 print('PASS 4 original app icons byte-identical')
 b.close()
