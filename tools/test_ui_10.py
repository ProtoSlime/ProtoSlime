from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
 for w,h,m,lang in [(1920,1080,False,'ko'),(390,844,True,'en'),(844,390,True,'ja')]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=m,has_touch=m)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://**/*',lambda r:r.abort())
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}');localStorage.setItem('proto.meta','OLD')")
  p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
  p.wait_for_timeout(500)
  if p.locator('#rotPort').is_visible():p.locator('#rotPort').tap()
  p.evaluate('__goo.goLobby()');p.wait_for_timeout(900)
  assert p.evaluate('__goo.state.lobby.objs.length')==6
  assert p.evaluate("localStorage.getItem('proto.meta')")=='OLD'
  if not m:p.screenshot(path='../lobby10.png')
  p.evaluate('__goo.start()');p.wait_for_timeout(800)
  p.evaluate('''()=>{let s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];s.stageT=__M.core.stageDur(s)}''')
  p.wait_for_timeout(1600)
  for kind in ['boss1','bossThief','boss2','boss3','bossBug']:
   p.evaluate('''kind=>{const s=__goo.state,e=s.en.find(o=>o.id===s.boss);e.kind=kind;e.st="tele";e.tm=.5;e.piPattern=1;e.dx=1;e.dy=0;e.tx=s.p.x;e.ty=s.p.y;e.mark={id:"fire",until:s.t+20};e.x=s.p.x+35;e.y=s.p.y+15;}''',kind)
   p.wait_for_timeout(250)
  if not m:p.screenshot(path='../boss10.png')
  assert p.evaluate('''()=>{let s=__goo.state;s.el.charge=100;s.branch.ult="B";return !!s.boss}''')
  p.keyboard.press('Shift') if not m else p.evaluate('''()=>{const s=__goo.state;__M.elements.tick(s,{skill:[false,false,true]},1/60,()=>s.en[0],()=>{},()=>{})}''')
  p.wait_for_timeout(500)
  assert not errors and not p.evaluate('__errLog'),(errors,p.evaluate('__errLog'))
  print('PASS',w,h,lang,'lobby six objects, old save isolated, five bosses, mark, burst, no runtime errors')
  p.close()
 b.close()
