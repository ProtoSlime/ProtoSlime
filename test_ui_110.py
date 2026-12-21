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
  p.evaluate("""()=>{const s=__goo.state;s.en=[];s.ores=[];s.p.fx=1;s.p.fy=0;s.spawnT=s.eliteT=999;s.cd.dash=0;s.cd.shot=0;s.p.inv=0;
    s.eshots=[{x:s.p.x+15,y:s.p.y,vx:-2,vy:0,r:4,life:4,dmg:1,shape:'bossBolt',affinity:'fire'}]}""")
  def act(i):
   if mobile:p.locator('.sk[data-i="'+str(i)+'"]').tap()
   else:p.keyboard.press(['Space','e','Shift'][i])
  act(0)
  p.wait_for_function('()=>!!__goo.state.p.caught110')
  assert p.evaluate("()=>__goo.state.p.caught110.element==='fire'&&!__goo.state.eshots.length")
  act(1)
  p.wait_for_function('()=>__goo.state.stats.released110===1')
  assert p.evaluate("()=>!__goo.state.p.caught110")
  for element in ["fire","water","grass"]:
   skin=p.evaluate("id=>{const s=__goo.state;s.el.id=id;s.el.charge=100;s.branch.ult='A';return s.skin}",element)
   act(2)
   p.wait_for_function('()=>__goo.state.el.live97?.length>0')
   p.wait_for_timeout(230)
   if not mobile:p.screenshot(path='/tmp/form110_'+element+'.png',clip=dict(x=810,y=390,width=300,height=300))
   p.wait_for_function('()=>!__goo.state.el.live97.length')
   assert p.evaluate('()=>__goo.state.skin')==skin
  assert not errors and not p.evaluate('window.__errLog'),(errors,p.evaluate('window.__errLog'))
  print("PASS dash capture, counter and three forms",lang,w,h,flush=True);p.close()
 b.close()
