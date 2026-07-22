import fs from 'node:fs';
import { getDocumentProxy } from 'unpdf';
const bytes = new Uint8Array(fs.readFileSync('/mnt/user-uploads/15JUL26_8649043_DAS_10H00_ÀS_18H00_BTL_-_P3.pdf'));
const pdf = await getDocumentProxy(bytes);
const page=await pdf.getPage(1);
const c=await page.getTextContent();
const items=c.items.filter(i=>i.str && i.str.trim()).map(i=>({s:i.str.trim(), x:i.transform[4], y:i.transform[5]}));
// group by y
const byY={};
items.forEach(i=>{const k=Math.round(i.y);byY[k]=byY[k]||[];byY[k].push(i);});
Object.keys(byY).sort((a,b)=>b-a).forEach(y=>{
  const row=byY[y].sort((a,b)=>a.x-b.x).map(i=>i.s).join(' | ');
  console.log(y,row);
});
