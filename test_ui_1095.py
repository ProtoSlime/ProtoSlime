from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
 p=b.new_page(viewport={'width':1280,'height':780})
 p.set_default_timeout(6500)
 errors=[]
 p.on("pageerror",lambda err:errors.append(str(err)))
 p.add_init_script("""localStorage.setItem('proto10.meta',JSON.stringify({total:{clears:12},best:{byDifficulty:{easy:{clears:4,best:320},normal:{clears:4,best:370},hard:{clears:4,best:390}}}}))""")
 p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
 def press(sel):p.locator(sel).click();p.wait_for_timeout(400)
 press('#go');p.wait_for_timeout(1100)
 if p.locator("#updDim").is_visible():p.keyboard.press("Escape");p.wait_for_timeout(300)
 p.evaluate('__goo.openDim("hallDim")')
 p.wait_for_timeout(400)
 assert '삼색 별관' in p.locator('#hallList').inner_text()
 p.locator('#hallList').screenshot(path='/tmp/hall95.png')
 p.evaluate('__goo.closeDim();__goo.openDim("skinDim")')
 press('[data-hat=aurora]')
 assert p.evaluate('__goo.state.hat')=='aurora'
 p.evaluate('__goo.closeDim()')
 press('#startBtn');press('[data-diff=normal]');p.wait_for_timeout(800)
 press('[data-card="1"]');press('[data-card="1"]')
 p.wait_for_function('()=>!__goo.state.offer')
 p.evaluate('__goo.state.cardProgress=2')
 p.wait_for_selector('[data-card="2"]')
 p.wait_for_timeout(400)
 p.locator('#cards').screenshot(path='/tmp/card95.png')
 key=p.evaluate('__goo.state.offer[2].id')
 press('[data-card="2"]');press('[data-card="2"]')
 assert p.evaluate('k=>__goo.state.cards[k]',key)==1
 assert not errors and not p.evaluate('window.__errLog'),(errors,p.evaluate('window.__errLog'))
 print('PASS hall, equipping hat, new card selection in Chromium')
 b.close()
