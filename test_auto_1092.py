from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
 for old in ['land','port',None]:
  p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  if old:p.add_init_script(f"localStorage.setItem('goo10.orient','{old}')")
  p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
  for w,h in [(390,844),(844,390),(390,760)]:
   p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(500)
   p.evaluate('document.dispatchEvent(new Event("fullscreenchange"))')
   p.wait_for_timeout(150)
   assert p.evaluate("""()=>{const s=document.getElementById('stage'),r=s.getBoundingClientRect();return getComputedStyle(s).transform==='none'&&r.width===innerWidth&&r.height===innerHeight&&document.querySelector('#rotDim').hidden&&document.querySelector('#orientBtn').hidden}""")
   assert not errors and not p.evaluate("window.__errLog")
  print('PASS automatic orientation',old);p.close()
 b.close()
