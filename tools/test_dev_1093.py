from pathlib import Path
from playwright.sync_api import sync_playwright
import os
url=(Path(__file__).resolve().parents[1]/"index.html").as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 for w,h,lang in [(1280,800,"ko")]:
  mobile=w<1000
  p=b.new_page(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile)
  p.set_default_timeout(4500)
  errors=[]
  p.on("pageerror",lambda err:errors.append(str(err)))
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}')")
  p.add_init_script("localStorage.setItem('goo10.devUnlock','1');localStorage.setItem('goo10.dev','1')")
  p.goto(url);p.wait_for_timeout(900)
  def press(sel):
   loc=p.locator(sel)
   if mobile:loc.tap()
   else:loc.click()
   p.wait_for_timeout(350)
  if p.locator('#rotPort').is_visible():press('#rotPort')
  press('#go');p.wait_for_timeout(950)
  press('#startBtn');press('[data-diff=normal]')
  p.wait_for_timeout(750)
  press('[data-card="1"]');press('[data-card="1"]')
  p.wait_for_function('()=>__goo.state.el.id==="water"&&!__goo.state.offer')
  p.evaluate("()=>{__goo.state.p.inv=999;__goo.state.spawnT=999}")
  def flag():return p.evaluate('__M.data.JUICE.hitstop.on')
  assert p.evaluate('document.fonts.check(`15px "Proto Pond Bold"`)')
  assert not flag()
  p.keyboard.press('1')
  assert not flag() and not p.evaluate('__goo.state.freeStones')
  for on in [True,False]:
   p.keyboard.press('Escape');p.wait_for_timeout(400)
   assert p.locator('#devOptBtn').count()==0
   assert p.locator('#devBtn').is_visible()!=on
   if on:p.locator('#setDim .panel').first.screenshot(path='/tmp/font93.png') if p.locator('#setDim .panel').count() else p.screenshot(path='/tmp/font93.png',clip=dict(x=400,y=75,width=480,height=650))
   press('#codeBtn')
   p.locator('#codeIn').fill('dev');p.wait_for_timeout(250)
   if on:p.keyboard.press('Enter')
   else:press('#codeGo')
   p.wait_for_timeout(400)
   assert p.locator('#devBtn').is_visible()==on,(errors,p.evaluate('window.__errLog'))
   assert not flag()
   p.keyboard.press('Escape');p.wait_for_timeout(400)
   p.keyboard.press('1')
   assert flag()==on
  assert not errors and not p.evaluate('window.__errLog'),errors
  print('PASS developer session, old unlock ignored, keyboard, toggle')
 b.close()
