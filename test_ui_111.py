from pathlib import Path
from playwright.sync_api import sync_playwright
import os
url=(Path(__file__).resolve().parents[1]/"index.html").as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 for w,h,lang in [(1920,1080,"ko"),(390,844,"en"),(844,390,"ja")]:
  mobile=w<1000
  p=b.new_page(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile)
  p.set_default_timeout(4500)
  errors=[]
  p.on("pageerror",lambda err:errors.append(str(err)))
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}')")
  p.goto(url);p.wait_for_timeout(900)
  def press(sel):
   loc=p.locator(sel)
   if mobile:loc.tap()
   else:loc.click()
   p.wait_for_timeout(350)
  if p.locator('#rotPort').is_visible():press('#rotPort')
  press('#go');p.wait_for_timeout(950)
  press('#startBtn')
  p.locator('#diffs').screenshot(path=f'/tmp/d94{lang}.png')
  assert all(x in p.locator('#diffs').inner_text() for x in ['×1','×1.5','×2'])
  press('[data-diff=normal]')
  p.wait_for_timeout(750)
  press('[data-card="1"]');press('[data-card="1"]')
  p.wait_for_function('()=>__goo.state.el.id==="water"&&!__goo.state.offer')
  p.evaluate("""()=>{const s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];s.stageT=4;}""")
  p.wait_for_function('()=>!!__goo.state.explore')
  def near(key):
   p.evaluate("""k=>{const s=__goo.state;const o=s.ores.find(q=>q.site===k);Object.assign(s.p,{x:o.x+6,y:o.y,vx:0,vy:0})}""",key)
   p.wait_for_timeout(250)
  for k in ["altar","hunt"]:
   near(k)
   p.wait_for_selector("#siteBtn")
   print(lang,k,p.locator("#siteBtn").inner_text(),flush=True)
   p.screenshot(path=f'/tmp/111{lang}{k}.png')
   before=p.evaluate('()=>__goo.state.p.hp')
   if mobile:press('#siteBtn')
   else:p.keyboard.press('f')
   p.wait_for_function('()=>!__goo.state.explore.near')
   if k=="altar":assert p.evaluate('()=>__goo.state.p.hp')==before-1
   else:assert p.evaluate('()=>!!__goo.state.explore.target')
   p.wait_for_timeout(450)
   for _ in range(4):
    if not p.evaluate("()=>!!__goo.state.offer"):break
    p.wait_for_timeout(600)
    press('[data-card="1"]');press('[data-card="1"]')
   p.wait_for_function("()=>!__goo.state.offer")
  near("pool")
  assert p.evaluate('()=>!__goo.state.ores.some(o=>o.site==="pool")')
  assert not errors and not p.evaluate('window.__errLog'),(errors,p.evaluate('window.__errLog'))
  print("PASS exploration",lang,w,h,flush=True);p.close()
 b.close()
