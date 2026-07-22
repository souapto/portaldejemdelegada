import { readFileSync, writeFileSync } from 'fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getDocumentProxy } from 'unpdf';
const bytes = new Uint8Array(readFileSync('/tmp/esc/e.pdf'));
const pdf = await getDocumentProxy(bytes);
const page = await pdf.getPage(1);
const c = await page.getTextContent();
const items = c.items.map(it=>({s:(it.str||'').trim(), x:it.transform[4], y:it.transform[5], w:it.width, h:it.height})).filter(i=>i.s);
const hAus = items.find(i=>/^ausente$/i.test(i.s));
const hSub = items.find(i=>/horas\s*a\s*subtrair/i.test(i.s));
console.log('hAus',hAus,'hSub',hSub);
const targetRe='1244043';
const cands = items.filter(i=>i.s.replace(/\D/g,'')===targetRe);
console.log('cands', cands);
const horaRegex=/\d{1,2}\s*[:hH]\s*\d{2}/;
let picked=null;
for (const c2 of cands.sort((a,b)=>b.y-a.y)) {
  const row = items.filter(i=>Math.abs(i.y-c2.y)<3);
  if (row.some(i=>horaRegex.test(i.s))) { picked={c:c2,row}; break; }
}
console.log('picked', picked.c);
const doc = await PDFDocument.load(bytes);
const font = await doc.embedFont(StandardFonts.HelveticaBold);
const pg = doc.getPages()[0];
const y = picked.c.y;
pg.drawText('AUSENTE',{x:hAus.x, y, size:8, font, color:rgb(0.85,0,0)});
pg.drawText('-08:00',{x:hSub.x+15, y, size:8, font, color:rgb(0.85,0,0)});
writeFileSync('/tmp/esc/stamped.pdf', await doc.save());
console.log('OK');
