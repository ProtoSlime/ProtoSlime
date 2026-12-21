"""Chromium smoke test for 0.94: run build first."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 for w,h,m,lang in [(1920,1080,False,"ko"),(390,844,True,"en"),(844,390,True,"ja")]:
  p=browser.new_page(viewport={"width":w,"height":h},is_mobile=m,has_touch=m)
  err=[]
  p.on("pageerror",lambda e:err.append(str(e)))
  p.route("https://**/*",lambda r:r.abort())
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}')")
  p.goto((Path(__file__).resolve().parents[1]/"index.html").as_uri());p.wait_for_timeout(500)
  if p.locator("#rotPort").is_visible():p.locator("#rotPort").tap()
  p.evaluate("__goo.start()");p.wait_for_timeout(1000)
  p.evaluate("()=>{let s=__goo.state;s.p.inv=999;s.spawnT=999;s.eliteT=999;s.en=[];}")
  assert p.evaluate("__goo.state.el.id")=="fire"
  if not m:
   p.mouse.move(w/2,h/2);p.mouse.wheel(0,120);p.wait_for_timeout(250);assert p.evaluate("__goo.state.el.id")=="water"
   p.mouse.wheel(0,-120);p.wait_for_timeout(250);assert p.evaluate("__goo.state.el.id")=="fire"
   p.keyboard.press("c");p.wait_for_timeout(150);assert p.evaluate("__goo.state.el.id")=="grass"
  else:
   p.locator('[data-element="grass"]').tap();p.wait_for_timeout(150);assert p.evaluate("__goo.state.el.id")=="grass"
  p.evaluate("""()=>{let s=__goo.state; s.offer=[{id:"atk",kind:"passive",rarity:"rare",icon:"icoAtk",name:"단단해짐",desc:"모든 피해 +10%",fx:{atk:.1}},{id:"crown",kind:"passive",rarity:"legend",icon:"icoAtk",name:"왕의 점액",desc:"모든 피해 +35%",fx:{atk:.35}}];}""")
  p.wait_for_timeout(700)
  b=p.locator('[data-card="1"]')
  assert b.locator(".rec").count()==1
  (b.tap if m else b.click)();p.wait_for_timeout(1000)
  assert p.evaluate("!!__goo.state.offer")
  (b.tap if m else b.click)();p.wait_for_timeout(550)
  assert p.evaluate("__goo.state.cards.crown===1")
  p.evaluate("__goo.openDim('metaDim')");p.wait_for_timeout(400)
  x=p.locator("#metaDim h2 .x");header=p.locator("#metaDim h2")
  a=x.bounding_box();b=header.bounding_box()
  assert a and b and a["x"]>=b["x"] and a["x"]+a["width"]<=b["x"]+b["width"]+2 and a["y"]<b["y"]+b["height"],(a,b)
  (x.tap if m else x.click)();p.wait_for_timeout(350)
  assert p.locator("#metaDim").is_hidden()
  # Controlled encounter using the real renderer and simulation.
  p.evaluate("""()=>{const s=__goo.state;s.en=[];for(let i=0;i<6;i++){const k=__M.data.ELITE_SPAWN_KINDS[i], a=__M.data.ELITE_ATTACKS[k];s.en.push({id:200+i,kind:k,x:s.p.x+Math.cos(i)*a.range*.7,y:s.p.y+Math.sin(i)*a.range*.7,col:["red","blue","yellow"][i%3],hp:999,max:999,st:"walk",tm:0,cd:0,anim:0,size:1,eliteSpawn:true,slowT:0,slowK:1,acidT:0,atkCd:0,tcd:0,hurtT:0,burnT:0});}s.en.push({id:350,kind:"chest",x:s.p.x+380,y:s.p.y,col:"wild",hp:30,max:30,st:"walk",tm:0,cd:0,anim:0,size:1,life:14,slowT:0,slowK:1,acidT:0,atkCd:0,tcd:0,hurtT:0,burnT:0});}""")
  p.wait_for_timeout(1800)
  assert not err and not p.evaluate("__errLog"),(err,p.evaluate("__errLog"))
  if not m:p.screenshot(path=str(Path(__file__).resolve().parents[2]/"elite_battle.png"))
  print("PASS",w,h,lang,"wheel/touch, delayed second card click, rarity, altar close, elite and chest render")
  p.close()
 browser.close()
