import fs from 'node:fs';
import { mergeEscalaWithRelatorio } from '/dev-server/src/lib/pdf/merge-with-escala.server.ts';
const escala = new Uint8Array(fs.readFileSync('/mnt/user-uploads/06JUL26_8587177_DAS_14H00_ÀS_22H00_OPERAÇÕES_1.pdf'));
// mini relatorio pdf (single blank page) via pdf-lib
import { PDFDocument } from 'pdf-lib';
const rel = await PDFDocument.create();
rel.addPage([595, 842]);
const relBytes = await rel.save();
const { bytes } = await mergeEscalaWithRelatorio({
  escalaBytes: escala,
  relatorioBytes: relBytes,
  ausentes: [{ re: '152083-A', nome: 'ALEXSANDER' }],
});
fs.writeFileSync('/tmp/testausente/out.pdf', bytes);
console.log('ok', bytes.length);
