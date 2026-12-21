from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 p=b.new_page(viewport={'width':844,'height':390},locale='ko-KR',is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
 p.wait_for_timeout(800)
 p.locator('#go').tap()
 p.wait_for_timeout(1800)
 p.evaluate('''()=>{const s=__goo.state;s.p.x=62;s.p.y=104;window.room=s.lobby}''')
 for w,h in [(844,390),(390,844),(768,1024),(844,390)]:
  p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(850)
  result=p.evaluate('''()=>{const s=__goo.state;return [s.lobby===window.room,s.p.x,s.p.y,s.near,window.__errLog]}''')
  assert result==[True,62,104,'pond',[]] and not errors,(result,errors)
  print('PASS',w,h,result)
 b.close()
