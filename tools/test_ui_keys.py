"""Real Chromium keyboard regression. Run when a Chromium executable is available."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
    page=browser.new_page(viewport={"width":1920,"height":1080})
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("https://**/*",lambda r:r.abort())
    page.goto((root/"index.html").as_uri())
    page.wait_for_timeout(600)
    def press(key): page.keyboard.press(key);page.wait_for_timeout(100)
    def visible(id): assert page.locator("#"+id).is_visible(),id
    def hidden(id): assert page.locator("#"+id).is_hidden(),id
    press("Escape");visible("setDim")
    press("Escape");hidden("setDim")
    page.evaluate("__goo.start()")
    page.wait_for_timeout(500)
    page.evaluate("()=>{const s=__goo.state;s.p.inv=999;s.spawnT=s.eliteT=999;s.en=[];s.t=299;s.stage=3;}")
    for i in range(5):
        press("Escape");visible("setDim")
        press("Escape");hidden("setDim")
        press("r");visible("slimeDim")
        press("r");hidden("slimeDim")
    for k,e in [("z","fire"),("x","water"),("c","grass")]:
        page.locator("#slimeBtn").focus()
        press(k)
        assert page.evaluate("__goo.state.el.id")==e
    page.locator("#slimeBtn").focus()
    press("Space");hidden("slimeDim")
    press("Enter");hidden("slimeDim")
    page.evaluate('''()=>{__goo.state.offer=[
      {id:"atk",kind:"passive",rarity:"common",icon:"icoAtk",name:"ATK",desc:"ATK"},
      {id:"magnet",kind:"passive",rarity:"common",icon:"icoAtk",name:"MAG",desc:"MAG"}]}''')
    page.wait_for_timeout(500)
    visible("cardDim")
    press("1")
    press("Escape");visible("setDim");visible("cardDim")
    press("Escape");hidden("setDim");visible("cardDim")
    assert page.evaluate('document.querySelector("#cards")._sel')==0
    press("Enter");hidden("cardDim")
    assert not errors and not page.evaluate("__errLog"),(errors,page.evaluate("__errLog"))
    print("PASS real browser keyboard regression")
    browser.close()
