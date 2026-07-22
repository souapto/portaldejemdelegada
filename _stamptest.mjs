import fs from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getDocumentProxy } from 'unpdf';

const escalaBytes = new Uint8Array(fs.readFileSync('/mnt/user-uploads/06JUL26_8587177_DAS_14H00_ÀS_22H00_OPERAÇÕES_1.pdf'));

const escalaPdf = await PDFDocument.load(escalaBytes, { ignoreEncryption: true });
console.log('escala pages:', escalaPdf.getPageCount());

// Direto: importa stampAusentes via merge
const mod = await import('/dev-server/src/lib/pdf/merge-with-escala.server.ts');
const { bytes, escalaIncluded } = await mod.mergeEscalaWithRelatorio({
  escalaBytes, relatorioBytes: await (await PDFDocument.create()).save(),
  ausentes: [{ re: '192889-9', nome: 'TESTE' }, { re: '202252-4', nome: 'TESTE' }],
});
console.log('escalaIncluded:', escalaIncluded, 'size:', bytes.length);
fs.writeFileSync('/tmp/stamp/out.pdf', bytes);
