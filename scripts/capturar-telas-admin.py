import asyncio, json, os
from playwright.async_api import async_playwright
S="/tmp/browser/adm/s/"
ROUTES=[("visao","/admin"),("relatorios","/admin/relatorios"),("escalas","/admin/escalas"),("estatisticas","/admin/estatisticas"),("config","/admin/config"),("grupos","/admin/escala-grupos"),("subtipos","/admin/dejem-subtipos"),("cpplocais","/admin/cpp-locais"),("cpp","/admin/cpp"),("parselog","/admin/parse-log"),("usuarios","/admin/usuarios"),("identidade","/admin/configuracoes"),("tutorial","/admin/tutorial")]
MASK="""() => { const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let n; while(n=w.nextNode()){ n.nodeValue=n.nodeValue.replace(/[\\w.+-]+@[\\w-]+\\.[\\w.]+/g,'usuario@exemplo.com').replace(/\\b\\d{5,6}-\\d\\b/g,'123456-7').replace(/RAQUEL/g,'FULANO'); } }"""
async def main():
  m=json.load(open(os.path.expanduser("~/.cache/lovable-auth/session.json")))
  async with async_playwright() as p:
    b=await p.chromium.launch(headless=True)
    c=await b.new_context(viewport={"width":1280,"height":800})
    pg=await c.new_page()
    await pg.goto("http://localhost:8080/auth")
    await pg.evaluate("([k,v])=>localStorage.setItem(k,v)",[m["storage_key"],json.dumps(m["session"])])
    for n,r in ROUTES:
      await pg.goto("http://localhost:8080"+r,wait_until="networkidle"); await pg.wait_for_timeout(2500)
      await pg.evaluate(MASK)
      await pg.screenshot(path=S+n+".png"); print(n,pg.url)
    await b.close()
asyncio.run(main())
