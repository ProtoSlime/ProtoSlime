"""Late-game modal, paid upgrades, resource UI, reaction text and camera probes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
 for w,h,m,lang in [(1920,1080,False,"ko"),(390,844,True,"en"),(844,390,True,"ja")]:
  p=b.new_page(viewport={"width":w,"height":h},is_mobile=m,has_touch=m)
  errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.route("https://**/*",lambda r:r.abort())
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}')")
  p.goto((root/"index.html").as_uri());p.wait_for_timeout(600)
  if p.locator("#rotPort").is_visible():p.locator("#rotPort").tap()
  p.evaluate("__goo.start()");p.wait_for_timeout(600)
  p.evaluate("""()=>{let s=__goo.state;s.t=299;s.stage=3;s.stageT=30;__M.elements.enterField(s,()=>.5);s.spawnT=s.eliteT=999;s.p.inv=999;s.en=[];s.stones=60;s.cardProgress=0;}""")
  p.wait_for_timeout(120)
  assert p.locator("#cardProgress").is_visible()
  assert p.locator("#stones").inner_text()=="60"
  def click(sel):
   el=p.locator(sel);el.scroll_into_view_if_needed();p.wait_for_timeout(230)
   (el.tap if m else el.click)();p.wait_for_timeout(300)
  click("#slimeBtn")
  assert p.locator("#slimeDim").is_visible()
  before=p.evaluate("__goo.state.lv.shot")
  click('[data-element-slot="shot"]')
  assert p.locator("#detailDim").is_visible()
  click('[data-dev-skill="shot"][data-dev-branch="B"]')
  assert p.evaluate("__goo.state.branch.shot")=="B"
  assert p.evaluate("__goo.state.lv.shot")==before+1
  assert p.evaluate("__goo.state.stones")==60-([5,10,16,24,34][before])
  assert p.evaluate("__goo.state.cardProgress")==0
  assert p.locator('[data-dev-skill="shot"][data-dev-branch="A"]').count()==0
  click("#detailDim [data-close]")
  p.evaluate("__goo.openDim('setDim')")
  assert p.locator("#setDim").evaluate("(e)=>+getComputedStyle(e).zIndex")>p.locator("#slimeDim").evaluate("(e)=>+getComputedStyle(e).zIndex")
  click("#resumeBtn")
  assert p.locator("#setDim").is_hidden() and p.locator("#slimeDim").is_visible()
  click("#slimeDim [data-close]")
  for i in range(4):
   click("#setBtn");assert p.locator("#setDim").is_visible()
   click("#resumeBtn");assert p.locator("#setDim").is_hidden()
   click("#slimeBtn");assert p.locator("#slimeDim").is_visible()
   click("#slimeDim [data-close]")
  p.evaluate("""()=>{let s=__goo.state;s.el.field="lava";s.el.id="water";s.el.icd={};s.en=[{id:999,kind:"bug",affinity:"fire",col:"red",hp:999,max:999,st:"walk",size:1,x:s.p.x+25,y:s.p.y,anim:0,cd:99,tm:0,slowT:0,slowK:1,acidT:0,atkCd:99,tcd:0,hurtT:0,burnT:0}];__M.elements.impact(s,__M.elements.cast(s,"shot"),s.en[0],()=>{},()=>{});}""")
  p.wait_for_timeout(160)
  lab=p.locator(".reaction");assert lab.count()==1
  assert lab.evaluate("(e)=>getComputedStyle(e).color")=="rgb(165, 237, 255)"
  assert lab.evaluate("(e)=>getComputedStyle(e).getPropertyValue('--reaction-edge').trim()")=="#193e72"
  if not m:p.screenshot(path="../reaction102.png")
  if not m:
   p.keyboard.down("d");p.wait_for_timeout(1100);p.keyboard.up("d")
   assert p.locator("#cv").evaluate("(e)=>e.style.transform.startsWith('translate(')")
  assert not errors and not p.evaluate("__errLog"),(errors,p.evaluate("__errLog"))
  print("PASS",w,h,lang,"late game repeated modals, paid skill branch, separate progress, reaction label, no runtime errors")
  p.close()
 b.close()
