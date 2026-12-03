/* Tiny PDF writer + canvas drawing helpers. No dependencies.
 * Every page is drawn on a <canvas> (so Vietnamese text uses the device's own fonts),
 * then stored in the PDF as one JPEG image per page (DCTDecode), plus optional link annotations. */
(function () {
  'use strict';

  var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';
  var A4 = { w: 595.28, h: 841.89 };
  var A5 = { w: 419.53, h: 595.28 };

  /* A stack of page canvases; draw in PDF points (1/72 inch), k = pixels per point. */
  function Sheet(wPt, hPt, k) {
    this.w = wPt; this.h = hPt; this.k = k || 3; this.pages = [];
    this.newPage();
  }
  Sheet.prototype.newPage = function (wPt, hPt) {
    if (wPt) { this.w = wPt; this.h = hPt; }
    var c = document.createElement('canvas');
    c.width = Math.round(this.w * this.k);
    c.height = Math.round(this.h * this.k);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(this.k, this.k);
    this.ctx = ctx;
    this.pages.push({ canvas: c, ctx: ctx, wPt: this.w, hPt: this.h, links: [] });
    return ctx;
  };

  function setFont(ctx, o) {
    ctx.font = (o.weight || 400) + ' ' + (o.size || 10) + 'px ' + FONT;
  }
  function fit(ctx, s, w) {
    if (ctx.measureText(s).width <= w) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1);
    return s + '…';
  }
  /* text(ctx, str, x, y, {size, weight, color, align, maxW, base}) -> drawn width */
  function text(ctx, s, x, y, o) {
    o = o || {};
    s = String(s == null ? '' : s);
    setFont(ctx, o);
    ctx.fillStyle = o.color || '#0f172a';
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'alphabetic';
    if (o.maxW) s = fit(ctx, s, o.maxW);
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function measure(ctx, s, o) { setFont(ctx, o || {}); return ctx.measureText(String(s)).width; }
  function wrap(ctx, s, w, o) {
    setFont(ctx, o || {});
    var words = String(s).split(/\s+/), lines = [], cur = '';
    words.forEach(function (wd) {
      var t = cur ? cur + ' ' + wd : wd;
      if (ctx.measureText(t).width <= w || !cur) cur = t; else { lines.push(cur); cur = wd; }
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function box(ctx, x, y, w, h, r, fill, stroke, lw) {
    rrect(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 0.8; ctx.stroke(); }
  }
  function hline(ctx, x1, x2, y, color, lw) {
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y);
    ctx.strokeStyle = color || '#e5e7eb'; ctx.lineWidth = lw || 0.7; ctx.stroke();
  }

  /* ---------- PDF ---------- */
  function b64ToBytes(dataUrl) {
    var b = atob(dataUrl.split(',')[1]), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  function pdfString(s) { // UTF-16BE hex string, works for Vietnamese titles
    var h = '<FEFF';
    for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16)).slice(-4).toUpperCase();
    return h + '>';
  }
  function num(x) { return (Math.round(x * 100) / 100).toString(); }

  /* pages: [{canvas, wPt, hPt, links:[{x,y,w,h,url}] in points, top-left origin}] -> Blob (application/pdf) */
  function makePdf(pages, title) {
    var enc = new TextEncoder(), chunks = [], len = 0, offsets = [];
    var NL = String.fromCharCode(10);
    function push(x) { var b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; }
    function obj(n, body) { offsets[n] = len; push(n + ' 0 obj' + NL); body(); push(NL + 'endobj' + NL); }
    var next = 4, ids = pages.map(function (pg) {
      var o = { page: next++, content: next++, image: next++, annots: [] };
      (pg.links || []).forEach(function () { o.annots.push(next++); });
      return o;
    });
    var d = new Date(), two = function (v) { return ('0' + v).slice(-2); };
    var stamp = d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds());

    push('%PDF-1.4' + NL);
    push(new Uint8Array([37, 226, 227, 207, 211, 10])); // binary marker line
    obj(1, function () { push('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { push('<< /Type /Pages /Kids [' + ids.map(function (o) { return o.page + ' 0 R'; }).join(' ') + '] /Count ' + pages.length + ' >>'); });
    obj(3, function () { push('<< /Title ' + pdfString(title || 'Hoa don') + ' /Producer (gtbadcost.github.io) /CreationDate (D:' + stamp + ') >>'); });
    pages.forEach(function (pg, i) {
      var o = ids[i], jpg = b64ToBytes(pg.canvas.toDataURL('image/jpeg', 0.92));
      var W = num(pg.wPt), H = num(pg.hPt);
      var content = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
      obj(o.page, function () {
        push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' +
          o.image + ' 0 R >> >> /Contents ' + o.content + ' 0 R' +
          (o.annots.length ? ' /Annots [' + o.annots.map(function (a) { return a + ' 0 R'; }).join(' ') + ']' : '') + ' >>');
      });
      obj(o.content, function () { push('<< /Length ' + content.length + ' >>' + NL + 'stream' + NL + content + NL + 'endstream'); });
      obj(o.image, function () {
        push('<< /Type /XObject /Subtype /Image /Width ' + pg.canvas.width + ' /Height ' + pg.canvas.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>' + NL + 'stream' + NL);
        push(jpg);
        push(NL + 'endstream');
      });
      (pg.links || []).forEach(function (l, j) {
        var url = String(l.url).replace(/[()\\]/g, '');
        obj(o.annots[j], function () {
          push('<< /Type /Annot /Subtype /Link /Rect [' + num(l.x) + ' ' + num(pg.hPt - l.y - l.h) + ' ' +
            num(l.x + l.w) + ' ' + num(pg.hPt - l.y) + '] /Border [0 0 0] /A << /S /URI /URI (' + url + ') >> >>');
        });
      });
    });
    var size = next, xref = len, x = 'xref' + NL + '0 ' + size + NL + '0000000000 65535 f ' + NL;
    for (var k = 1; k < size; k++) x += ('000000000' + offsets[k]).slice(-10) + ' 00000 n ' + NL;
    push(x);
    push('trailer' + NL + '<< /Size ' + size + ' /Root 1 0 R /Info 3 0 R >>' + NL + 'startxref' + NL + xref + NL + '%%EOF' + NL);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  function saveBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }

  window.PDFKit = {
    FONT: FONT, A4: A4, A5: A5, Sheet: Sheet,
    text: text, measure: measure, wrap: wrap, fit: fit, rrect: rrect, box: box, hline: hline,
    makePdf: makePdf, saveBlob: saveBlob
  };
})();
