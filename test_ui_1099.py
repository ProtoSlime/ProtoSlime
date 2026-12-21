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
  p.evaluate("""()=>{const s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];Object.assign(s.cards,{fan95:1,nova95:1});s.bossKills=1;s.bossOffer=true}""")
  p.wait_for_function('()=>__goo.state.offer?.boss')
  press('[data-card="0"]');press('[data-card="0"]')
  p.wait_for_selector('#cards.evo99')
  for index,key in [(1,"fan95"),(0,"nova95")]:
   assert p.locator("#cardTimer").is_hidden()
   assert p.locator("[data-card]").count()==2
   assert p.evaluate("()=>__goo.state.offer[0].base")==key
   print(lang,p.locator("#cardTitle").inner_text(),p.locator('#cards b').all_inner_texts(),flush=True)
   assert p.evaluate("""()=>Array.from(document.querySelectorAll('[data-card]')).every(b=>b.getBoundingClientRect().top>=0&&b.getBoundingClientRect().bottom<=innerHeight)""")
   if not mobile:
    p.keyboard.press(str(index+1));p.wait_for_timeout(300);p.keyboard.press(str(index+1));p.wait_for_timeout(300)
   else:
    press('[data-card="'+str(index)+'"]');press('[data-card="'+str(index)+'"]')
   assert p.evaluate("k=>__goo.state.evo99[k]",key)==('B' if index else 'A')
  p.wait_for_selector('#cardDim',state='hidden')
  assert p.evaluate("()=>JSON.parse(localStorage.getItem('proto10.run')).s.evo99")==dict(fan95='B',nova95='A')
  assert not errors and not p.evaluate('window.__errLog'),(errors,p.evaluate('window.__errLog'))
  print("PASS",lang,w,h,flush=True);p.close()
 b.close()
