# 로비 정적 스프라이트(연못·명예의 전당) PNG 내보내기 (Unity 이식용)
# 사용: python3 -I tools/export_sprites.py  (node tools/build.mjs 먼저 · /usr/bin/google-chrome + playwright 필요) → assets/lobby/*.png
import asyncio, base64, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
async def main():
    out = os.path.join(ROOT, "assets", "lobby"); os.makedirs(out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 900, "height": 600})
        await pg.add_init_script("localStorage.setItem('proto.ver','9');localStorage.setItem('goo.orientAsked','1');")
        await pg.goto("file://" + os.path.join(ROOT, "index.html")); await pg.wait_for_timeout(1200)
        await pg.evaluate("window.__goo.goLobby()"); await pg.wait_for_timeout(1500)
        for k, url in (await pg.evaluate("window.__goo.sprites()")).items():
            fn = k.replace(":", "_") + ".png"
            open(os.path.join(out, fn), "wb").write(base64.b64decode(url.split(",", 1)[1])); print(fn)
        await b.close()
asyncio.run(main())
