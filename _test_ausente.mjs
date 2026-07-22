import fs from 'node:fs';
import { mergeEscalaWithRelatorio } from '/dev-server/src/lib/pdf/merge-with-escala.server.ts';
const escala = new Uint8Array(fs.readFileSync('/mnt/user-uploads/15JUL26_8649043_DAS_10H00_ÀS_18H00_BTL_-_P3.pdf'));
// mini relatorio pdf (single blank page) via pdf-lib
import { PDFDocument } from 'pdf-lib';
const rel = await PDFDocument.create();
rel.addPage([595, 842]);
const relBytes = await rel.save();
const { bytes } = await mergeEscalaWithRelatorio({
  escalaBytes: escala,
  relatorioBytes: relBytes,
  ausentes: [{ re: '124404-3', nome: 'TESTE' }],
});
fs.writeFileSync('/tmp/testausente/out.pdf', bytes);
console.log('ok', bytes.length);
