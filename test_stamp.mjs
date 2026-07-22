import { PDFDocument } from 'pdf-lib';
import fs from 'fs';
import { mergeEscalaWithRelatorio } from './src/lib/pdf/merge-with-escala.server.ts';

const escalaBytes = new Uint8Array(fs.readFileSync('tmp_escala.pdf'));
// Fake tiny relatorio
const rel = await PDFDocument.create();
rel.addPage([595,842]);
const relBytes = await rel.save();

const {bytes} = await mergeEscalaWithRelatorio({
  escalaBytes,
  relatorioBytes: relBytes,
  ausentes: [{re:'211583-2', nome:'MARCIO GIOVANI DE ATHAIDE'}],
});
fs.writeFileSync('/tmp/out.pdf', bytes);
console.log('wrote', bytes.length);
