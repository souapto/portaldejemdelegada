import asyncio, datetime, re
from playwright.async_api import async_playwright
S="/tmp/browser/usr/s/"
FAKE=["SILVA","OLIVEIRA","PEREIRA","SOUZA","COSTA","SANTOS","RIBEIRO","CARVALHO","ALMEIDA","GOMES"]
NAMES=set()
COLLECT=[False]
async def mask(pg):
  txt=await pg.locator("body").inner_text()
  for m in ([] if not COLLECT[0] else re.finditer(r"^([A-ZÀ-Ú][A-ZÀ-Ú ]{7,})\n(?:[A-Z][a-zçã]+ PM|Sd|Cb|Sgt|Ten|Cap|Subten|Asp|Maj|Cel)",txt,re.M)): NAMES.add(m.group(1).strip())
  await pg.evaluate("""([F,NN])=>{ if(!window.__map){window.__map={};window.__i=0;}
   const M=window.__map; document.querySelectorAll('input').forEach(i=>{});
   const names=NN;
   names.forEach(n=>n.split(/\\s+/).forEach(t=>{ if(t.length>3 && !M[t] && !F.includes(t)) M[t]=F[(window.__i++)%F.length]; }));
   const rep=s=>{ s=s.replace(/\\b\\d{6}-\\d\\b/g,'123456-7'); for(const k in M) s=s.split(k).join(M[k]); return s; };
   const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let n; while(n=w.nextNode()) n.nodeValue=rep(n.nodeValue);
   document.querySelectorAll('input,textarea').forEach(i=>{ if(i.value) i.value=rep(i.value); });
  }""",[FAKE,list(NAMES)])
async def shot(pg,name):
  await mask(pg); await pg.screenshot(path=S+name+".png")
async def nxt(pg):
  await pg.get_by_role("button",name="Próximo").first.click(); await pg.wait_for_timeout(1500)
async def main():
  async with async_playwright() as p:
    c=await p.chromium.launch_persistent_context("/tmp/browser/usr/profile",headless=True,viewport={"width":390,"height":844},device_scale_factor=2)
    b=c
    pg=await c.new_page()
    await pg.clock.install(time=datetime.datetime(2026,10,31,15,0))
    await pg.goto("http://localhost:8080/55i",wait_until="networkidle"); await pg.wait_for_timeout(2000)
    tb=pg.locator("input:visible"); await tb.nth(0).fill("123456-7"); await tb.nth(1).fill("8872882")
    await pg.screenshot(path=S+"00.png")
    await pg.get_by_role("button",name="Baixar escala e continuar").click(); await pg.wait_for_timeout(6000)
    e=pg.get_by_role("button",name="entendi")
    if await e.count(): await e.first.click()
    await shot(pg,"01"); await nxt(pg)
    COLLECT[0]=True; await mask(pg); COLLECT[0]=False; print("names",len(NAMES))
    cards=pg.locator("text=Marcar como Encarregado")
    await cards.first.click()
    n=await pg.get_by_role("button",name="Assinar").count()
    for k in range(n):
      chips=pg.locator("text=Toque em um ou mais nomes").nth(k).locator("xpath=preceding-sibling::*[1]//button")
      if await chips.count(): await chips.nth(await chips.count()-1).click()
    tels=pg.locator("input[type=tel]:visible")
    for k in range(await tels.count()): await tels.nth(k).fill("11987654321")
    for k in range(n):
      await pg.get_by_role("button",name="Assinar").nth(0).click(); await pg.wait_for_timeout(700)
      cv=pg.locator("[role=dialog] canvas").first; bb=await cv.bounding_box()
      await pg.mouse.move(bb["x"]+30,bb["y"]+bb["height"]/2); await pg.mouse.down()
      for j in range(12): await pg.mouse.move(bb["x"]+30+j*20,bb["y"]+bb["height"]/2+(15 if j%2 else -15))
      await pg.mouse.up()
      print([await x.inner_text() for x in await pg.locator("[role=dialog] button").all()])
      await pg.locator("[role=dialog] button").filter(has_text=re.compile("Salvar|Confirmar|Concluir|OK",re.I)).first.click(); await pg.wait_for_timeout(700)
    await pg.evaluate("window.scrollTo(0,0)"); await shot(pg,"02")
    await nxt(pg)
    TXT={3:"Patrulhamento preventivo na área do Mercadão, com abordagens e orientação ao público. Sem alterações.",4:"Sem alterações durante o turno."}
    for st in range(3,8):
      ta=pg.locator("textarea:visible")
      if st in TXT and await ta.count(): await ta.first.fill(TXT[st])
      if st==6:
        for el in await pg.locator("input:visible").all():
          try:
            if not await el.input_value(): await el.fill("1234567")
          except Exception: pass
      await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(500)
      await shot(pg,f"{st:02d}")
      if st==5:
        await pg.get_by_placeholder("Ex.: I-12345").first.fill("I-12345")
        await pg.get_by_text("Selecione o local").first.click(); await pg.wait_for_timeout(600)
        await pg.get_by_role("option").first.click(); await pg.wait_for_timeout(400)
        await pg.get_by_role("button",name="Adicionar policial").first.click(); await pg.wait_for_timeout(700)
        await shot(pg,"05add")
        opts=pg.locator("[role=dialog] button").filter(has_text=re.compile("PM"))
        for k in range(await opts.count()): await opts.nth(k).click(); await pg.wait_for_timeout(500)
        await shot(pg,"05add")
        print("after",[await x.inner_text() for x in await pg.locator("[role=dialog] button").all()])
        cl=pg.locator("[role=dialog] button").filter(has_text=re.compile("Concluir|Fechar|Pronto|OK|Confirmar",re.I))
        if await cl.count(): await cl.first.click()
        elif await pg.locator("[role=dialog]").count(): await pg.keyboard.press("Escape")
        await pg.wait_for_timeout(600)
        await pg.evaluate("window.scrollTo(0,600)"); await shot(pg,"05b")
      if st==7:
        for y in (700,1400): await pg.evaluate(f"window.scrollTo(0,{y})"); await shot(pg,f"07_{y}")
        break
      await nxt(pg)
      for _ in range(2):
        if f"Etapa {st+1} / 7" in await pg.locator("body").inner_text(): break
        dlg=pg.locator("[role=alertdialog] button, [role=dialog] button").filter(has_text=re.compile("Continuar|Avançar|Prosseguir|Próximo|Seguir",re.I))
        if await dlg.count(): await dlg.last.click(); await pg.wait_for_timeout(1200)
        else:
          await pg.screenshot(path=S+"dbgx.png"); print((await pg.locator("body").inner_text())[-800:]); await nxt(pg)
      print(st, f"Etapa {st+1} / 7" in await pg.locator("body").inner_text()); await pg.screenshot(path=S+f"dbg{st}.png")
    await b.close()
asyncio.run(main())
