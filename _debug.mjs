import fs from 'node:fs';
import { getDocumentProxy } from 'unpdf';
const bytes = new Uint8Array(fs.readFileSync('/mnt/user-uploads/06JUL26_8587177_DAS_14H00_ÀS_22H00_OPERAÇÕES_1.pdf'));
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
