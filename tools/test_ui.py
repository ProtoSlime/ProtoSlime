"""Run after build with Playwright and its Chromium installed.
Optional CHROMIUM_BIN points to an existing local Chromium executable.
Uses isolated profiles and disables remote stylesheets for offline tests.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
errors=[]
def page(w,h,m,lang):
 p=browser.new_page(viewport={"width":w,"height":h},is_mobile=m,has_touch=m)
 p.on("pageerror",lambda e: errors.append(str(e)))
 p.route("https://**/*",lambda r:r.abort())
 p.add_init_script(f"localStorage.setItem('goo.lang','{lang}')")
 p.goto(url)
 p.wait_for_timeout(400)
 return p
def assert_no_errors(p):
 assert not p.evaluate('__errLog'),p.evaluate('__errLog')
def run(w,h,m,lang,classic=False):
 p=page(w,h,m,lang)
 wait=p.wait_for_timeout
 ev=p.evaluate
 def tap(q):
  b=p.locator(q).first
  if m:b.tap(timeout=3000)
  else:b.click(timeout=3000)
  wait(390)
 if p.locator('#rotPort').is_visible():tap('#rotPort')
 wait(400)
 tap('#go'); wait(2300)
 print(lang,'lobby',ev('__goo.scene'))
 if m:tap('#startBtn')
 else:p.keyboard.press('Enter')
 wait(500)
 if classic: tap('#oldRules')
 tap('[data-diff="normal"]'); wait(1100)
 print(lang,'started',ev('[__goo.state.t,__goo.scene,__goo.state.slots,window.__errLog]'))
 assert ev('__goo.scene==="game"')
 if classic:
  assert ev('!__goo.state.el')
  p.keyboard.press('Space');wait(100);assert ev('__goo.state.cd.dash>0')
  assert_no_errors(p)
  p.close()
  print('PASS classic')
  return
 assert ev('__goo.state.el.id==="fire"')
 for key,id in [('x','water'),('c','grass'),('z','fire')]:
  if m:tap('[data-element="'+id+'"]')
  else:p.keyboard.press(key);wait(100)
  assert ev('__goo.state.el.id')==id
 s='__goo.state'
 ev('''()=>{let s=__goo.state;s.p.inv=999;s.en=[]; s.spawnT=50;s.ores=[];s.stones=0;s.cd.shot=0;s.splats=[{x:s.p.x,y:s.p.y,col:"wild",t:s.t,kind:"bug",seed:2}];}''')
 wait(180)
 assert ev('!__goo.state.splats.length && __goo.state.el.charge>=9')
 if m:tap('.sk[data-i="1"]')
 else:
  p.keyboard.press('e');wait(85)
  assert ev('__goo.state.shots.some(b=>b.cast.element==="fire")')
  wait(400); p.mouse.click(w*0.5,h*0.56); wait(80)
 assert ev('__goo.state.shots.length>0')
 if m:tap('.sk[data-i="0"]')
 else:p.keyboard.press('Space');wait(75)
 assert ev('__goo.state.cd.dash>0')
 ev('''()=>{let s=__goo.state;s.el.charge=100;s.shots=[];s.en=[{kind:'bug',id:102,x:s.p.x+30,y:s.p.y,max:500,hp:500,st:'walk',tm:0,cd:5,anim:0,col:'blue',slowT:0,slowK:1,burnT:0,atkCd:0,tcd:0,acidT:0,hurtT:0,size:1,chain:0}]}''')
 wait(130)
 if m:tap('.sk[data-i="2"]')
 else:p.keyboard.press('Shift');wait(120)
 assert ev('__goo.state.el.charge<1 && __goo.state.en[0].hp<500')
 ev('''()=>{let s=__goo.state;s.stage=1;s.el.stage=1;s.el.field="thunder";s.el.charge=67;}''')
 tap('[data-element="water"]')
 tap('#elMeter')
 print(lang,'book',ev('document.getElementById("elBook").innerText')[:115])
 assert ev('!document.getElementById("slimeDim").hidden')
 tap('#slimeDim [data-close]')
 ev('__goo.state.stones=2')
 wait(650)
 print(lang,ev('[__goo.state.offer?.map(c=>c.name),window.__errLog]'))
 c=ev('__goo.state.offer[0]')
 if m:
  tap('[data-card="0"]');tap('#cards .cslot:first-child .cpick')
 else:
  p.keyboard.press('1');wait(350);p.keyboard.press('Enter');wait(250)
 assert ev('__goo.state.branch')[c['skill']]==c['branch']
 tap('[data-element="grass"]')
 assert ev('__goo.state.branch')[c['skill']]==c['branch']
 p.keyboard.press('Escape');wait(320)
 save=ev("JSON.parse(localStorage.getItem('proto.run'))")
 assert save['s']['el']['id']=='grass'
 p.reload();wait(900)
 print('Resume check',ev("[__goo.scene,JSON.parse(localStorage.getItem('proto.run'))?.s?.mode,document.getElementById('contBtn').hidden,__errLog]"))
 if p.locator('#rotPort').is_visible():tap('#rotPort')
 tap('#contBtn');wait(1200)
 assert ev('__goo.state.el.field==="thunder"&&__goo.state.el.id==="grass"')
 assert ev('__goo.state.branch')[c['skill']]==c['branch']
 assert_no_errors(p)
 print(lang,'PASS')
 p.close()
try:
 for spec in [(1280,720,False,'ko'),(390,844,True,'en'),(844,390,True,'ja'),(960,650,False,'ko',True)]:
  run(*spec)
 assert not errors,errors
finally:
 browser.close()
 pw.stop()
