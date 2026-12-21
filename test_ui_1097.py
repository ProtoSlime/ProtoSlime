from pathlib import Path
from playwright.sync_api import sync_playwright
import os
url=(Path(__file__).resolve().parents[1]/"index.html").as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 for w,h,lang in [(1280,780,"ko")]:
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
  p.evaluate("""()=>{const s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];s.t=299;s.stageT=__M.core.stageDur(s)}""")
  p.wait_for_function('()=>__goo.state.boss!=null')
  for branch in ['A','B']:
   p.evaluate("""v=>{const s=__goo.state,e=s.en.find(o=>o.id===s.boss);s.branch.ult=v;s.el.charge=100;Object.assign(e,{hp:2000,max:2000,x:s.p.x+40,y:s.p.y,st:"walk",cd:100,rootT:10,tm:0});}""",branch)
   p.keyboard.press("Shift")
   p.wait_for_function("()=>__goo.state.el.live97?.length===1")
   p.wait_for_function("()=>{const s=__goo.state;return s.el.live97.length&&s.t-s.el.live97[0].t>0.75}")
   hp='()=>{const s=__goo.state;return s.en.find(o=>o.id===s.boss).hp}'
   mid=p.evaluate(hp)
   p.wait_for_function("()=>!__goo.state.el.live97.length")
   end=p.evaluate(hp)
   assert end<mid<2000,(mid,end)
   assert not errors and not p.evaluate('window.__errLog'),(errors,p.evaluate('window.__errLog'))
   print('PASS Shift',branch,mid,end)
 b.close()
