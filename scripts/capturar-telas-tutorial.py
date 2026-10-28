import asyncio
from playwright.async_api import async_playwright
S="scripts/tutorial-capturas/"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(headless=True)
    c=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)
    pg=await c.new_page()
    await pg.goto("http://localhost:8080/55i",wait_until="networkidle")
    await pg.wait_for_timeout(2500)
    print(pg.url)
    tb=pg.locator("input:visible")
    vals=["123456-7","DJ-2026-0001"]
    for k in range(min(2,await tb.count())): await tb.nth(k).fill(vals[k])
    await pg.screenshot(path=S+"inicio.png")
    await pg.get_by_text("Tutorial guiado").first.click()
    await pg.wait_for_timeout(800)
    for i in range(20):
      d=pg.get_by_role("dialog")
      await d.get_by_text("Portal DEJEM e Delegada").first.locator("xpath=../..").screenshot(path=S+f"passo{i+1:02d}.png")
      nx=d.get_by_role("button",name="Próximo")
      if await nx.count()==0 or not await nx.is_enabled(): break
      await nx.click(); await pg.wait_for_timeout(400)
    print("passos",i+1)
    await b.close()
asyncio.run(main())
