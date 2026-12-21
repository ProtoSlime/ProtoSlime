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
  p.add_init_script("""localStorage.setItem('proto10.meta',JSON.stringify({stamps112:['fire.easy','fire.normal','fire.hard']}))""")
  p.goto(url);p.wait_for_timeout(900)
  def press(sel):
   loc=p.locator(sel)
   if mobile:loc.tap()
   else:loc.click()
   p.wait_for_timeout(350)
  if p.locator('#rotPort').is_visible():press('#rotPort')
  press('#go');p.wait_for_timeout(950)

  p.evaluate('()=>__goo.openDim("hallDim")')
  p.wait_for_timeout(600)
  print(lang,p.locator('#hallList').inner_text()[:120],flush=True)
  assert "3/9" in p.locator('#hallList').inner_text()
  assert p.evaluate("()=>[...document.querySelectorAll('#hallList img')].slice(0,4).every(im=>im.naturalWidth>0)")
  p.keyboard.press("Escape");p.wait_for_timeout(400)
  p.evaluate('()=>__goo.openDim("skinDim")');p.wait_for_timeout(500)
  p.locator("[data-hat=sunWing]").evaluate("e=>e.scrollIntoView({block: \"center\"})");p.wait_for_timeout(500)
  p.screenshot(path=f"/tmp/hat112{lang}.png")
  press('[data-hat=sunWing]')
  assert p.evaluate("()=>localStorage.getItem('goo10.hat')")== "sunWing"
  p.keyboard.press("Escape");p.wait_for_timeout(400)
  p.evaluate('()=>__goo.openDim("diffDim")');p.wait_for_timeout(500)
  p.locator('#diffs').screenshot(path=f'/tmp/d112{lang}.png')
  press('[data-diff=hard]')
  p.wait_for_timeout(850)
  press('[data-card="1"]');press('[data-card="1"]')
  p.wait_for_function('()=>__goo.state.el.id==="water"&&!__goo.state.offer')
  assert not errors and not p.evaluate("window.__errLog"),errors
  print("PASS hall, hat and hard start",lang,flush=True)
  p.close()
 b.close()
