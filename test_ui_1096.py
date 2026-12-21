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
  p.evaluate('''()=>{const s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];s.t=299;s.stageT=__M.core.stageDur(s);s.p.focusEnd=301}''')
  p.wait_for_timeout(450)
  assert p.evaluate('__goo.state.boss!=null')
  p.evaluate('''()=>{let s=__goo.state,e=s.en.find(k=>k.id===s.boss);Object.assign(e,{x:s.p.x-68,y:s.p.y,cd:0,st:"walk",tm:0,turn:5,hp:e.max*.49});}''')
  p.wait_for_timeout(700)
  p.wait_for_function('()=>document.querySelector("#bossbar span").textContent.includes("Ⅱ")')
  if not mobile:p.screenshot(path='/tmp/battle94.png',clip=dict(x=415,y=230,width=850,height=640))
  p.wait_for_timeout(1300)
  if not mobile:
   for key,panel in [('Escape','setDim'),('r','slimeDim')]:
    p.keyboard.press(key);p.wait_for_timeout(300);assert p.locator('#'+panel).is_visible()
    p.keyboard.press(key);p.wait_for_timeout(300);assert not p.locator('#'+panel).is_visible()
   p.keyboard.press('Space');p.keyboard.down('e');p.wait_for_timeout(600);p.keyboard.up('e')
  else:
   p.evaluate('''()=>{let s=__goo.state;s.cd.dash=s.cd.shot=0;s.p.focusEnd=s.t+2.4}''')
   press('.sk[data-i="1"]')
   assert p.evaluate('__goo.state.stats.powerShots>0')
   press('.sk[data-i="0"]')
   assert p.evaluate('Number.isFinite(__goo.state.p.dashStart)')
   press('#slimeBtn');assert p.locator('#slimeDim').is_visible()
  assert not errors and not p.evaluate('window.__errLog'),(errors,p.evaluate('window.__errLog'))
  print("PASS",lang,w,h,flush=True);p.close()
 b.close()
