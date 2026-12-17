from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
 for w,h,m,lang in [(1920,1080,False,'ko'),(390,844,True,'en'),(844,390,True,'ja')]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=m,has_touch=m)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://**/*',lambda r:r.abort())
  p.add_init_script(f"localStorage.setItem('goo10.lang','{lang}');localStorage.setItem('proto10.ver','1.01')")
  p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
  p.wait_for_timeout(500)
  if p.locator('#rotPort').is_visible():p.locator('#rotPort').tap()
  assert p.locator('#go').get_attribute('data-asset-icon')=='start'
  p.evaluate('__goo.start()');p.wait_for_timeout(850)
  p.evaluate('''()=>{let s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[]}''')
  urls=set()
  for element in ['fire','water','grass']:
   for branch in [None,'A','B']:
    p.evaluate('''([element,branch])=>{const s=__goo.state;s.el.id=element;for(const k of ['dash','shot','ult']){if(branch)s.branch[k]=branch;else delete s.branch[k]}}''',[element,branch])
    p.wait_for_timeout(100)
    srcs=p.locator('#trio .sk img').evaluate_all('(items)=>items.map(i=>i.src)')
    assert len(set(srcs))==3 and all(x.startswith('blob:') for x in srcs),srcs
    urls.update(srcs)
  assert len(urls)==27,len(urls)
  p.evaluate('''()=>{let s=__goo.state;s.branch={};s.offer=[{id:"el:shot:A",kind:"skill",skill:"shot",branch:"A",rarity:"rare",name:"A",desc:"A",icon:"icoShot"},{id:"el:shot:B",kind:"skill",skill:"shot",branch:"B",rarity:"rare",name:"B",desc:"B",icon:"icoShot"}]}''')
  p.wait_for_timeout(500)
  cards=p.locator('[data-card] .ci img').evaluate_all('(items)=>items.map(i=>i.src)')
  assert len(cards)==2 and cards[0]!=cards[1],cards
  assert p.locator('[data-card] .rarity-art').count()==2
  p.evaluate('__goo.closeDim(true)');p.evaluate('()=>{__goo.state.offer=null}')
  p.evaluate("__goo.openDim('slimeDim')");p.wait_for_timeout(250)
  assert p.locator('#elBook article img').count()==3
  p.evaluate('__goo.closeDim(true)')
  p.evaluate("__goo.openDim('setDim')");p.wait_for_timeout(200)
  assert p.locator('#resumeBtn').get_attribute('data-asset-icon')=='resume'
  assert not errors and not p.evaluate('__errLog'),(errors,p.evaluate('__errLog'))
  if not m:p.screenshot(path='../settings101.png')
  print('PASS',w,h,lang,'27 skill icons, branch cards, rarity, skill book and settings')
  p.close()
 b.close()
