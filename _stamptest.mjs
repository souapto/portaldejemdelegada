import fs from 'node:fs';
import { mergeEscalaWithRelatorio } from '/dev-server/src/lib/pdf/merge-with-escala.server.ts';
import { PDFDocument } from 'pdf-lib';

const escala = new Uint8Array(fs.readFileSync('/mnt/user-uploads/06JUL26_8587177_DAS_14H00_ÀS_22H00_OPERAÇÕES_1.pdf'));

// pega os REs reais da escala via unpdf
import { getDocumentProxy } from 'unpdf';
const pdf = await getDocumentProxy(escala);
let allText = '';
for (let p=1; p<=pdf.numPages; p++) {
  const page = await pdf.getPage(p);
  const c = await page.getTextContent();
  allText += ' ' + c.items.map(i=>i.str).join(' ');
}
const res = [...allText.matchAll(/\b(\d{5,6}-\d)\b/g)].map(m=>m[1]);
console.log('REs encontrados:', [...new Set(res)].slice(0,10));

const rel = await PDFDocument.create();
rel.addPage([595,842]);
const relBytes = await rel.save();

// marca 2 primeiros como ausentes
const alvo = [...new Set(res)].slice(0,2);
const ausentes = alvo.map(re => ({ re, nome: 'TESTE SOBRENOME' }));
console.log('ausentes:', ausentes);

const { bytes } = await mergeEscalaWithRelatorio({
  escalaBytes: escala, relatorioBytes: relBytes, ausentes,
});
fs.writeFileSync('/tmp/stamp/out.pdf', bytes);
console.log('pdf ok', bytes.length);
