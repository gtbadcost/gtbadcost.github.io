// Builds a 3-page PDF with js/pdf.js (fake canvases holding a tiny real JPEG) and writes it to tests/out/check.pdf.
// Run: node tests/pdf_check.js  then  python tests/pdf_check.py
const fs = require('fs'), path = require('path'), vm = require('vm');
const here = __dirname;
const jpg = fs.readFileSync(path.join(here, 'tiny.jpg'));
const dataUrl = 'data:image/jpeg;base64,' + jpg.toString('base64');
const ctx = { window: {}, TextEncoder, Blob, atob: s => Buffer.from(s, 'base64').toString('binary'), document: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, '..', 'js', 'pdf.js'), 'utf8'), ctx);
const K = ctx.window.PDFKit;
const canvas = { width: 8, height: 8, toDataURL: () => dataUrl };
const pages = [
  { canvas, wPt: K.A4.w, hPt: K.A4.h, links: [{ x: 20, y: 820, w: 90, h: 12, url: 'https://gtbadcost.github.io/' }] },
  { canvas, wPt: K.A5.w, hPt: K.A5.h, links: [] },
  { canvas, wPt: K.A5.w, hPt: K.A5.h, links: [{ x: 18, y: 575, w: 80, h: 12, url: 'https://gtbadcost.github.io/' }] }
];
const blob = K.makePdf(pages, 'Hóa đơn thử Khang');
blob.arrayBuffer().then(buf => {
  fs.mkdirSync(path.join(here, 'out'), { recursive: true });
  fs.writeFileSync(path.join(here, 'out', 'check.pdf'), Buffer.from(buf));
  console.log('wrote tests/out/check.pdf', buf.byteLength, 'bytes');
});
