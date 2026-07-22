import fs from 'node:fs';
import { getDocumentProxy } from 'unpdf';
const bytes = new Uint8Array(fs.readFileSync('/mnt/user-uploads/15JUL26_8649043_DAS_10H00_ÀS_18H00_BTL_-_P3.pdf'));
const pdf = await getDocumentProxy(bytes);
for (let p=1;p<=pdf.numPages;p++){
  const page=await pdf.getPage(p);
  const c=await page.getTextContent();
  const items=c.items.filter(i=>i.str && i.str.trim()).map(i=>({s:i.str, x:i.transform[4], y:i.transform[5], w:i.width}));
  // find rows containing 124404
  const hits=items.filter(i=>/124404/.test(i.s.replace(/\D/g,'')));
  console.log('page',p,'hits',hits);
  for(const h of hits){
    const row=items.filter(i=>Math.abs(i.y-h.y)<3).sort((a,b)=>a.x-b.x).map(i=>i.s);
    console.log('  row@y',h.y,row);
  }
}
