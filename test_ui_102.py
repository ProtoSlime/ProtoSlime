"""Classic visual rollback and shared elemental card icons, Chromium test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
base=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 for w,h,m,lang in [(1920,1080,False,"ko"),(390,844,True,"en"),(844,390,True,"ja")]:
  p=b.new_page(viewport={"width":w,"height":h},is_mobile=m,has_touch=m)
  err=[];p.on("pageerror",lambda e:err.append(str(e)))
  p.route("https://**/*",lambda r:r.abort())
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}');localStorage.setItem('proto.meta','OLD');localStorage.setItem('proto10.ver','1.01')")
  p.goto((base/"index.html").as_uri());p.wait_for_timeout(1200)
  if p.locator("#rotPort").is_visible():p.locator("#rotPort").tap()
  assert p.locator("#ov h1").inner_text().replace("\n","")=="ProtoSlime",p.locator("#ov h1").inner_text()
  assert p.locator("#ov").evaluate("(e)=>getComputedStyle(e).backgroundColor")=="rgb(255, 247, 236)"
  assert not p.locator("body").evaluate("(e)=>e.classList.contains('ab-icons')")
  if not m:p.screenshot(path='../title102.png')
  p.evaluate("__goo.goLobby()");p.wait_for_timeout(1200)
  assert p.evaluate("""()=>{let s=__goo.state;const L=__M.data.FOREST_HUB;return [L,L.port].some(l=>l.w===s.lobby.w&&l.h===s.lobby.h&&l.objs.every(o=>s.lobby.objs.some(a=>a.id===o.id&&a.x===o.x&&a.y===o.y)||!s.lobby.objs.some(a=>a.id===o.id))) }""")
  assert p.evaluate("localStorage.getItem('proto.meta')")=="OLD"
  p.evaluate("__goo.closeDim(true)");p.wait_for_timeout(180)
  if not m:p.screenshot(path='../lobby102.png')
  p.evaluate("__goo.closeDim(true);__goo.openDim('setDim')");p.wait_for_timeout(350)
  assert p.locator("#devOptBtn").is_visible()
  p.locator("#devOptBtn").scroll_into_view_if_needed();p.wait_for_timeout(300)
  (p.locator("#devOptBtn").tap if m else p.locator("#devOptBtn").click)()
  p.wait_for_timeout(350)
  assert p.locator("#devBtn").is_visible()
  p.locator("#devBtn").scroll_into_view_if_needed();p.wait_for_timeout(300)
  (p.locator("#devBtn").tap if m else p.locator("#devBtn").click)()
  p.wait_for_timeout(350)
  assert p.evaluate("localStorage.getItem('goo10.dev')")=="1"
  p.evaluate("__goo.closeDim(true)");p.evaluate("__goo.start()");p.wait_for_timeout(600)
  assert p.evaluate("__goo.state.freeStones")
  p.evaluate("__goo.openDim('slimeDim')");p.wait_for_timeout(300)
  before=p.evaluate("__goo.state.lv.shot")
  slot=p.locator('[data-element-slot="shot"]');(slot.tap if m else slot.click)();p.wait_for_timeout(300)
  up=p.locator('[data-dev-skill="shot"][data-dev-branch="A"]')
  assert up.count()==1
  up.scroll_into_view_if_needed();p.wait_for_timeout(300)
  (up.tap if m else up.click)();p.wait_for_timeout(350)
  assert p.evaluate("__goo.state.branch.shot")=="A"
  assert p.locator('[data-dev-skill="shot"][data-dev-branch="B"]').count()==0
  assert p.evaluate("__goo.state.lv.shot")==before+1
  p.evaluate("__goo.closeDim(true);__goo.closeDim(true)")
  p.evaluate("()=>{const s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[]}")
  for el in ['fire','water','grass']:
   p.evaluate("(el)=>{__goo.state.el.id=el}",el);p.wait_for_timeout(200)
   p.evaluate("""()=>{__goo.state.offer=[{id:"el:shot:A",kind:"skill",skill:"shot",branch:"A",rarity:"rare",icon:"icoShot",name:"A",desc:"A"},{id:"atk",kind:"passive",rarity:"common",icon:"icoAtk",name:"ATK",desc:"ATK"},{id:"crown",kind:"passive",rarity:"legend",icon:"icoAtk",name:"C",desc:"C"}]}""")
   p.wait_for_timeout(400)
   urls=p.locator("[data-card] .ci img").evaluate_all("(items)=>items.map(i=>i.src)")
   assert len(urls)==3 and set(urls)=={p.locator(f'[data-element="{el}"] img').evaluate("(e)=>e.src")},urls
   assert p.locator("[data-card] .rarity-art").count()==0
   p.evaluate("()=>{__goo.state.offer=null;__goo.closeDim(true)}");p.wait_for_timeout(150)
  p.evaluate("""()=>{const s=__goo.state;for(let i=0;i<6;i++){const kind=__M.data.ELITE_SPAWN_KINDS[i];s.en.push({id:400+i,kind,x:s.p.x-50+i*20,y:s.p.y+20,col:'red',affinity:['fire','water','grass'][i%3],mark:{id:['water','grass','fire'][i%3],until:s.t+30},hp:90,max:100,st:'walk',tm:0,cd:999,anim:0,size:i%2?1.3:1,eliteSpawn:true,slowT:0,slowK:1,acidT:0,atkCd:0,tcd:0,hurtT:i%2?2:0,burnT:0});}}""")
  p.wait_for_timeout(300)
  if not m:p.screenshot(path='../battle102.png')
  assert not err and not p.evaluate('__errLog'),(err,p.evaluate('__errLog'))
  print('PASS',w,h,lang,'classic title, lobby, dev option, shared card icons, enemy labels')
  p.close()
 b.close()
