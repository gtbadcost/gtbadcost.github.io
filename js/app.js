/* BADMINTON - COST - TTGT  ·  https://gtbadcost.github.io/
 * Ghi trận theo round/sân, thống kê thắng thua, chia tiền sân + cầu theo số trận, hóa đơn PDF.
 * Dữ liệu nằm trong localStorage của trình duyệt. */
(function () {
  'use strict';

  var K = window.PDFKit;
  var KEY = 'gtbadcost:v1';
  var SITE = 'gtbadcost.github.io';
  var SITE_URL = 'https://gtbadcost.github.io/';
  var BRAND = 'BADMINTON - COST - TTGT';
  var MAX_PER_COURT = 4;
  var GREEN = '#15803d';
  var S, qrImg = null;

  /* ---------- small utils ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function moneyN(n) { return Math.round(n || 0).toLocaleString('vi-VN'); }
  function money(n) { return moneyN(n) + ' đ'; }
  function pct(x, d) {
    d = d || 0;
    return (x * 100).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  }
  function ascii(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '');
  }
  var WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function dmy(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function weekday(iso) {
    if (!iso) return '';
    var p = iso.split('-').map(Number);
    return WD[new Date(p[0], p[1] - 1, p[2]).getDay()];
  }
  function parseMoney(s) {
    s = String(s || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return 0;
    var mul = 1;
    if (/k$/.test(s)) { mul = 1e3; s = s.slice(0, -1); }
    else if (/(tr|m)$/.test(s)) { mul = 1e6; s = s.replace(/(tr|m)$/, ''); }
    if (mul > 1) { var v = parseFloat(s.replace(',', '.')); return isFinite(v) ? Math.round(v * mul) : 0; }
    return parseInt(s.replace(/\D/g, ''), 10) || 0;
  }
  function nameKey(s) { return String(s).normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' '); }
  var toastT;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  /* ---------- icons (inline SVG, drawn by hand) ---------- */
  var P_SHUTTLE_SKIRT = 'M22 40 L12 8 H52 L42 40 Z';
  var P_SHUTTLE_RIBS = 'M27 40 L24 8 M32 40 V8 M37 40 L40 8 M15 19 H49 M18 29 H46';
  var P_SHUTTLE_CORK = 'M22 40 H42 V44 A10 10 0 0 1 22 44 Z';
  var ICON = {
    shuttle: '<svg class="ico" viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      P_SHUTTLE_SKIRT + '"/><path d="' + P_SHUTTLE_RIBS + '" stroke-width="2"/></g><path d="' + P_SHUTTLE_CORK + '" fill="currentColor"/></svg>',
    racket: '<svg class="ico" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-40 32 32)" fill="none" stroke="currentColor" stroke-linecap="round"><ellipse cx="32" cy="20" rx="13" ry="16" stroke-width="3.5"/><path d="M26 7v26M32 4v32M38 7v26M20 14h24M19 20h26M20 26h24" stroke-width="1.4"/><path d="M32 36V50" stroke-width="3.5"/><path d="M32 50V61" stroke-width="7"/></g></svg>',
    clock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></g></svg>',
    pin: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></g></svg>',
    chart: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20h16"/><path d="M7 16v-4M12 16V7M17 16v-7"/></g></svg>',
    qr: '<svg class="ico big" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/></g></svg>'
  };

  /* ---------- state ---------- */
  function blank() {
    return {
      v: 1, nextId: 1, view: 'setup',
      info: { group: '', venue: '', address: '', date: todayISO(), start: '20:00', end: '22:00', courts: [], host: '', bank: '' },
      players: [], rounds: [],
      cost: { courtFee: 0, shuttles: 0, shuttlePrice: 0, rounding: 'up1000' },
      qr: ''
    };
  }
  function merge(d) {
    var b = blank();
    if (!d || typeof d !== 'object') return b;
    var players = Array.isArray(d.players) ? d.players.filter(function (p) { return p && p.name; }).map(function (p) {
      return { id: +p.id, name: String(p.name), gender: p.gender === 'F' ? 'F' : 'M' };
    }) : [];
    var maxId = players.reduce(function (m, p) { return Math.max(m, p.id || 0); }, 0);
    var info = Object.assign(b.info, d.info || {});
    if (!Array.isArray(info.courts)) info.courts = [];
    info.courts = info.courts.map(String);
    return {
      v: 1, nextId: Math.max(+d.nextId || 1, maxId + 1), view: d.view || 'setup',
      info: info, players: players,
      rounds: Array.isArray(d.rounds) ? d.rounds.map(function (r) { return { courts: (r && r.courts) || {} }; }) : [],
      cost: Object.assign(b.cost, d.cost || {}),
      qr: typeof d.qr === 'string' ? d.qr : ''
    };
  }
  function load() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    return merge(d);
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Không lưu được vào trình duyệt (bộ nhớ đầy?). Hãy dùng "Lưu file".'); }
  }
  function getPath(p) { return p.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, S); }
  function setPath(p, v) {
    var ks = p.split('.'), o = S;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }
  function player(id) { for (var i = 0; i < S.players.length; i++) if (S.players[i].id === id) return S.players[i]; return null; }
  function names(ids) { return ids.map(function (id) { var p = player(id); return p ? p.name : '?'; }).join(', '); }
  function title() { return S.info.group || S.info.venue || 'Buổi cầu lông'; }
  function placeLine() { return [S.info.venue, S.info.address].filter(Boolean).join(' · '); }
  function timeLine() { return (S.info.start || '') + ' - ' + (S.info.end || '') + ', ' + dmy(S.info.date); }
  function dateTag() { return dmy(S.info.date).replace(/\//g, '-') || 'buoi'; }

  /* ---------- rounds / slots ---------- */
  function slot(ri, c) {
    var rd = S.rounds[ri];
    if (!rd.courts) rd.courts = {};
    var s = rd.courts[c];
    if (!s) s = rd.courts[c] = { p: [], done: false, w: null };
    if (!Array.isArray(s.p)) s.p = [];
    return s;
  }
  function roundEmpty(ri) {
    return S.info.courts.every(function (c) { var s = slot(ri, c); return !s.p.length && !s.done; });
  }
  function normalize() {
    var ids = {};
    S.players.forEach(function (p) { ids[p.id] = 1; });
    S.rounds.forEach(function (rd, ri) {
      S.info.courts.forEach(function (c) {
        var s = slot(ri, c);
        s.p = s.p.filter(function (id) { return ids[id]; });
        if (s.w) {
          s.w = s.w.filter(function (id) { return s.p.indexOf(id) >= 0; });
          if (!s.w.length || s.w.length === s.p.length) s.w = null;
        }
        if (s.done && s.p.length < 2) { s.done = false; s.w = null; }
      });
    });
    if (!S.rounds.length) S.rounds.push({ courts: {} });
    if (!S.info.courts.length) return;
    while (S.rounds.length > 1 && roundEmpty(S.rounds.length - 1) && roundEmpty(S.rounds.length - 2)) S.rounds.pop();
    if (!roundEmpty(S.rounds.length - 1)) S.rounds.push({ courts: {} });
  }
  function commit() { normalize(); save(); }
  function activeMap() {
    var m = {};
    S.rounds.forEach(function (rd, ri) {
      S.info.courts.forEach(function (c) {
        var s = slot(ri, c);
        if (!s.done) s.p.forEach(function (id) { if (!m[id]) m[id] = { ri: ri, c: c }; });
      });
    });
    return m;
  }

  /* ---------- stats & money ---------- */
  var ROUNDING = {
    none: 'Không làm tròn', near1000: 'Làm tròn 1.000 đ', up1000: 'Làm tròn lên 1.000 đ', up5000: 'Làm tròn lên 5.000 đ'
  };
  function roundPay(x, mode) {
    if (!x) return 0;
    if (mode === 'none') return Math.round(x);
    if (mode === 'near1000') return Math.round(x / 1000) * 1000;
    if (mode === 'up5000') return Math.ceil(x / 5000 - 1e-9) * 5000;
    return Math.ceil(x / 1000 - 1e-9) * 1000;
  }
  function computeStats() {
    var per = {}, slots = 0, matches = 0, hasRes = false, pending = [];
    S.players.forEach(function (p, i) { per[p.id] = { p: p, idx: i, games: 0, win: 0, loss: 0, list: [] }; });
    S.rounds.forEach(function (rd, ri) {
      S.info.courts.forEach(function (c) {
        var s = rd.courts && rd.courts[c];
        if (!s || !s.p) return;
        if (!s.done) { if (s.p.length) pending.push({ ri: ri, c: c }); return; }
        matches++;
        if (s.w) hasRes = true;
        s.p.forEach(function (id) {
          var st = per[id];
          if (!st) return;
          st.games++; slots++;
          var res = null, mates, opp = [];
          if (s.w) {
            var mine = s.w.indexOf(id) >= 0;
            res = mine ? 'W' : 'L';
            mates = s.p.filter(function (x) { return x !== id && (s.w.indexOf(x) >= 0) === mine; });
            opp = s.p.filter(function (x) { return (s.w.indexOf(x) >= 0) !== mine; });
          } else {
            mates = s.p.filter(function (x) { return x !== id; });
          }
          if (res === 'W') st.win++; else if (res === 'L') st.loss++;
          st.list.push({ round: ri + 1, court: c, res: res, mates: mates, opp: opp });
        });
      });
    });
    var C = S.cost, total = (+C.courtFee || 0) + (+C.shuttles || 0) * (+C.shuttlePrice || 0), collected = 0;
    var rows = Object.keys(per).map(function (k) { return per[k]; });
    rows.forEach(function (st) {
      st.share = slots ? st.games / slots : 0;
      st.raw = total * st.share;
      st.pay = roundPay(st.raw, C.rounding);
      st.rate = st.games ? st.win / st.games : 0;
      collected += st.pay;
    });
    rows.sort(function (a, b) {
      return ((b.games > 0) - (a.games > 0)) ||
        (hasRes ? (b.rate - a.rate) || (b.win - a.win) : 0) ||
        (b.games - a.games) || (a.idx - b.idx);
    });
    return { per: per, rows: rows, slots: slots, matches: matches, hasRes: hasRes, pending: pending, total: total, collected: collected };
  }
  function isMvp(st, row, i) { return st.hasRes && i === 0 && row.win > 0; }
  function rateClass(r) { return r >= 0.5 ? 'hi' : r > 0 ? 'mid' : 'lo'; }

  /* ---------- players ---------- */
  function parseLine(line) {
    var s = String(line).replace(/ /g, ' ').trim();
    if (!s) return null;
    s = s.replace(/^[-•*+]\s*/, '').replace(/^\d+\s*[.)\-:/]?\s+/, '').replace(/^\d+[.)]\s*/, '').trim();
    var g = 'M';
    var m = s.match(/^(.*?)\s*[(\[]\s*(nữ|nu|nam)\s*[)\]]\s*$/iu) ||
      s.match(/^(.*?)\s*[-–:,]\s*(nữ|nu|nam)\s*$/iu) ||
      s.match(/^(.*?)\s+(nữ)\s*$/iu);
    if (m && m[1].trim()) { s = m[1].trim(); g = /^n(ữ|u)$/iu.test(m[2]) ? 'F' : 'M'; }
    return s ? { name: s, gender: g } : null;
  }
  function addPlayers(items) {
    var have = {}, added = 0, dup = 0;
    S.players.forEach(function (p) { have[nameKey(p.name)] = 1; });
    items.forEach(function (it) {
      var k = nameKey(it.name);
      if (have[k]) { dup++; return; }
      have[k] = 1;
      S.players.push({ id: S.nextId++, name: it.name, gender: it.gender });
      added++;
    });
    return { added: added, dup: dup };
  }
  function removePlayer(id) {
    S.players = S.players.filter(function (p) { return p.id !== id; });
    S.rounds.forEach(function (rd) {
      Object.keys(rd.courts || {}).forEach(function (c) {
        var s = rd.courts[c];
        s.p = (s.p || []).filter(function (x) { return x !== id; });
        if (s.w) s.w = s.w.filter(function (x) { return x !== id; });
      });
    });
    commit();
  }

  /* ---------- courts ---------- */
  function parseCourts(s) {
    var out = [];
    String(s || '').replace(/sân/giu, ',').split(/[,;\/|\s]+/).forEach(function (x) {
      x = x.trim();
      if (x && out.indexOf(x) < 0) out.push(x);
    });
    return out;
  }
  function applyCourts(list) {
    var old = S.info.courts;
    if (list.join('|') === old.join('|')) return true;
    var dropped = old.filter(function (c) { return list.indexOf(c) < 0; });
    var added = list.filter(function (c) { return old.indexOf(c) < 0; });
    var renameTo = {}; // new name -> old name (data moves along when a court is renamed)
    dropped.forEach(function (c, i) { if (i < added.length) renameTo[added[i]] = c; });
    var lost = dropped.slice(added.length), lostN = 0;
    S.rounds.forEach(function (rd) {
      lost.forEach(function (c) { var s = rd.courts && rd.courts[c]; if (s && ((s.p && s.p.length) || s.done)) lostN++; });
    });
    if (lostN && !confirm('Bỏ sân ' + lost.join(', ') + ' sẽ xóa ' + lostN + ' ô trận đã ghi ở sân đó. Tiếp tục?')) return false;
    S.rounds.forEach(function (rd) {
      var oc = rd.courts || {}, nc = {};
      list.forEach(function (c) { nc[c] = oc[renameTo[c] || c] || { p: [], done: false, w: null }; });
      rd.courts = nc;
    });
    S.info.courts = list;
    return true;
  }

  /* ---------- views ---------- */
  function showView(v) {
    if (['setup', 'board', 'summary'].indexOf(v) < 0) v = 'setup';
    S.view = v; save();
    $$('.view').forEach(function (s) { s.hidden = s.id !== 'view-' + v; });
    $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.view === v); });
    if (v === 'setup') renderSetup();
    if (v === 'board') {
      renderBoard();
      var w = $('#board-wrap');
      requestAnimationFrame(function () { w.scrollLeft = w.scrollWidth; });
    }
    if (v === 'summary') renderSummary();
    window.scrollTo(0, 0);
  }
  function fillBinds() {
    $$('[data-bind]').forEach(function (inp) {
      if (document.activeElement === inp) return;
      var v = getPath(inp.dataset.bind);
      inp.value = v == null ? '' : v;
    });
  }

  /* setup */
  function renderSetup() {
    fillBinds();
    if (document.activeElement !== $('#courts')) $('#courts').value = S.info.courts.join(', ');
    renderRoster();
  }
  function renderRoster() {
    $('#roster-count').textContent = S.players.length ? S.players.length + ' người' : '';
    $('#roster').innerHTML = S.players.map(function (p, i) {
      return '<li data-id="' + p.id + '"><span class="stt">' + (i + 1) + '</span>' +
        '<input class="pname" value="' + esc(p.name) + '" aria-label="Tên người số ' + (i + 1) + '">' +
        '<button class="pill ' + p.gender + '" data-act="gender" title="Đổi Nam/Nữ">' + (p.gender === 'F' ? 'Nữ' : 'Nam') + '</button>' +
        '<button class="x" data-act="del" title="Xóa người này">✕</button></li>';
    }).join('') || '<li class="empty-li">' + ICON.shuttle + ' Chưa có ai. Dán danh sách ở trên rồi bấm “Thêm vào danh sách”.</li>';
  }

  /* board */
  function sessionLine() {
    var I = S.info, bits = [];
    bits.push(ICON.clock + ' ' + esc((I.start || '') + ' - ' + (I.end || '')) + ', ' + esc(weekday(I.date)) + ' ' + esc(dmy(I.date)));
    if (placeLine()) bits.push(ICON.pin + ' ' + esc(placeLine()));
    if (I.courts.length) bits.push('Sân ' + esc(I.courts.join(', ')));
    if (I.host) bits.push('Host: ' + esc(I.host));
    return '<div class="sl-title">' + ICON.racket + '<b>' + esc(title()) + '</b></div><span>' + bits.join(' <i>·</i> ') + '</span>';
  }
  function renderBoard() {
    var C = S.info.courts, P = S.players, wrap = $('#board-wrap');
    $('#board-info').innerHTML = sessionLine();
    if (!C.length || P.length < 2) {
      wrap.innerHTML = '<div class="empty">' + ICON.shuttle + '<p>' + (!C.length ? 'Chưa có <b>sân số</b>.' : 'Cần ít nhất 2 người tham gia.') +
        ' Nhập ở bước <a href="#" data-go="setup">1. Thông tin buổi</a>.</p></div>';
      return;
    }
    normalize();
    var st = computeStats(), act = activeMap(), sl = wrap.scrollLeft, stp = wrap.scrollTop;
    var h1 = '', h2 = '', h3 = '', body = '';
    S.rounds.forEach(function (rd, ri) {
      var alt = ri % 2 ? ' alt' : '';
      var isNew = ri === S.rounds.length - 1 && roundEmpty(ri);
      h1 += '<th class="r-head' + alt + '" colspan="' + C.length + '">Round ' + (ri + 1) + (isNew ? ' <small>mới</small>' : '') + '</th>';
      C.forEach(function (c) {
        var s = slot(ri, c), key = ri + '|' + esc(c), b;
        h2 += '<th class="c-court' + alt + (!s.done && s.p.length ? ' playing' : '') + '">Sân ' + esc(c) + '<small>' + s.p.length + '/' + MAX_PER_COURT + '</small></th>';
        if (s.done) b = '<button class="done-btn is-done" data-done="' + key + '" title="Sửa kết quả hoặc mở lại">✓ Done</button>';
        else if (s.p.length >= 2) b = '<button class="done-btn ready" data-done="' + key + '">Done</button>';
        else b = '<button class="done-btn wait" data-done="' + key + '" tabindex="-1">Done</button>';
        h3 += '<th class="' + alt.trim() + '">' + b + '</th>';
      });
    });
    P.forEach(function (p, i) {
      var a = act[p.id], g = st.per[p.id].games;
      body += '<tr><td class="c-stt">' + (i + 1) + '</td><td class="c-name" title="' + esc(p.name) + '">' + esc(p.name) +
        '<span class="n" title="Số trận đã Done">' + g + '</span>' + (a ? '<em>sân ' + esc(a.c) + '</em>' : '') + '</td>';
      S.rounds.forEach(function (rd, ri) {
        C.forEach(function (c) {
          var s = slot(ri, c), inn = s.p.indexOf(p.id) >= 0, cls = 'cell', txt = '';
          if (inn) {
            if (s.done) {
              if (s.w) { var w = s.w.indexOf(p.id) >= 0; cls += w ? ' win' : ' loss'; txt = w ? 'W' : 'L'; }
              else { cls += ' done'; txt = '✓'; }
            } else { cls += ' on'; txt = '✓'; }
          } else if (s.done) cls += ' locked';
          else if (a) cls += ' busy';
          body += '<td' + (ri % 2 ? ' class="alt"' : '') + '><button class="' + cls + '" data-cell="' + ri + '|' + esc(c) + '|' + p.id +
            '" aria-label="' + esc(p.name) + ', Round ' + (ri + 1) + ', sân ' + esc(c) + '">' + txt + '</button></td>';
        });
      });
      body += '</tr>';
    });
    wrap.innerHTML = '<table class="board"><thead><tr><th class="c-stt" rowspan="3">STT</th><th class="c-name" rowspan="3">Tên</th>' +
      h1 + '</tr><tr>' + h2 + '</tr><tr>' + h3 + '</tr></thead><tbody>' + body + '</tbody></table>';
    wrap.scrollLeft = sl; wrap.scrollTop = stp;
  }
  function toggleCell(ri, c, pid) {
    var s = slot(ri, c), p = player(pid);
    if (!p) return;
    if (s.done) return toast('Round ' + (ri + 1) + ' sân ' + c + ' đã Done. Bấm “✓ Done” ở đầu cột để mở lại.');
    var i = s.p.indexOf(pid);
    if (i >= 0) s.p.splice(i, 1);
    else {
      var a = activeMap()[pid];
      if (a) return toast(p.name + ' đang ở sân ' + a.c + ' (Round ' + (a.ri + 1) + '), chưa Done.');
      if (s.p.length >= MAX_PER_COURT) return toast('Sân ' + c + ' Round ' + (ri + 1) + ' đã đủ ' + MAX_PER_COURT + ' người.');
      s.p.push(pid);
    }
    commit();
    renderBoard();
  }

  /* modal */
  var modalHandler = null;
  function openModal(html, handler) { $('#modal-body').innerHTML = html; modalHandler = handler; $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; modalHandler = null; }

  function openDone(ri, c) {
    var s = slot(ri, c);
    if (!s.done && s.p.length < 2) return toast('Tick ít nhất 2 người vào sân ' + c + ' rồi mới Done.');
    var sel = {};
    (s.w || []).forEach(function (id) { sel[id] = 1; });
    function html() {
      var win = s.p.filter(function (id) { return sel[id]; }), lose = s.p.filter(function (id) { return !sel[id]; });
      return '<h3>' + ICON.shuttle + ' Round ' + (ri + 1) + ' · Sân ' + esc(c) + '</h3>' +
        '<p>Chạm vào người <b>thắng</b>. Bỏ trống nếu không ghi thắng/thua.</p>' +
        '<div class="chips">' + s.p.map(function (id) {
          return '<button class="chip' + (sel[id] ? ' sel' : '') + '" data-pick="' + id + '">' + esc(player(id).name) + '</button>';
        }).join('') + '</div>' +
        '<p class="preview">' + (win.length ? 'Thắng: <b>' + esc(names(win)) + '</b> · Thua: <b>' + esc(names(lose)) + '</b>' :
          'Không ghi thắng/thua, chỉ tính số trận.') + '</p>' +
        '<div class="modal-actions">' + (s.done ? '<button class="ghost danger" data-m="reopen">Mở lại (bỏ Done)</button>' : '') +
        '<button class="ghost" data-m="close">Hủy</button>' +
        '<button class="primary" data-m="save">' + (s.done ? 'Lưu kết quả' : '✓ Done trận này') + '</button></div>';
    }
    openModal(html(), function (e) {
      var pk = e.target.closest('[data-pick]');
      if (pk) { var id = +pk.dataset.pick; if (sel[id]) delete sel[id]; else sel[id] = 1; $('#modal-body').innerHTML = html(); return; }
      var m = e.target.closest('[data-m]');
      if (!m) return;
      var act = m.dataset.m;
      if (act === 'close') return closeModal();
      if (act === 'reopen') {
        s.done = false; s.w = null;
        commit(); closeModal(); renderBoard();
        return toast('Đã mở lại Round ' + (ri + 1) + ' sân ' + c + '.');
      }
      if (act === 'save') {
        var w = s.p.filter(function (id) { return sel[id]; });
        if (w.length && w.length === s.p.length) return toast('Phải có người thua, bỏ chọn bớt.');
        s.done = true; s.w = w.length ? w : null;
        commit(); closeModal(); renderBoard();
        toast('Đã ghi Round ' + (ri + 1) + ' sân ' + c + '.');
      }
    });
  }

  /* summary */
  function renderSummary() {
    fillBinds();
    $$('[data-money]').forEach(function (i) {
      if (document.activeElement !== i) i.value = S.cost[i.dataset.money] ? moneyN(S.cost[i.dataset.money]) : '';
    });
    $$('[data-num]').forEach(function (i) {
      if (document.activeElement !== i) i.value = S.cost[i.dataset.num] || '';
    });
    renderQR();
    renderResults();
  }
  function renderResults() {
    var st = computeStats(), C = S.cost, I = S.info;
    var diff = st.collected - st.total;
    $('#formula').innerHTML =
      '<p><b>Tổng chi</b> = ' + money(C.courtFee) + ' (sân) + ' + (C.shuttles || 0) + ' quả × ' + money(C.shuttlePrice) +
      ' = <b>' + money(st.total) + '</b></p>' +
      '<p><b>Tổng lượt đánh</b> = ' + st.slots + ' lượt (' + st.matches + ' trận đã Done)' +
      (st.slots ? ' → 1 lượt ≈ ' + money(st.total / st.slots) : '') + '</p>' +
      '<p>Tiền mỗi người = Tổng chi × (số trận của người đó ÷ ' + (st.slots || 'tổng lượt') + '), ' + ROUNDING[C.rounding].toLowerCase() + '.</p>' +
      (st.slots ? '<p>Tổng thu sau làm tròn: <b>' + money(st.collected) + '</b>' +
        (Math.round(diff) ? ' (' + (diff > 0 ? 'dư ' : 'thiếu ') + money(Math.abs(diff)) + ' so với tổng chi)' : '') + '</p>' : '') +
      (st.pending.length ? '<p class="warn">⚠ Còn ' + st.pending.length + ' sân chưa Done nên chưa tính: ' +
        st.pending.map(function (x) { return 'R' + (x.ri + 1) + '·sân ' + esc(x.c); }).join(', ') + '</p>' : '');

    var head = '<div class="stats-head"><div class="deco">' + ICON.shuttle + ICON.racket + '</div><h1>' + esc(title()) + '</h1>' +
      '<p>' + ICON.clock + ' ' + esc(timeLine()) + (placeLine() ? ' &nbsp; ' + ICON.pin + ' ' + esc(placeLine()) : '') + '</p>' +
      '<p class="sub">' + (I.courts.length ? 'Sân ' + esc(I.courts.join(', ')) : '') + (I.host ? ' · Host: ' + esc(I.host) : '') + '</p></div>' +
      '<div class="stats-title">' + ICON.chart + ' THỐNG KÊ</div>';
    if (!S.players.length) { $('#stats').innerHTML = head + '<div class="empty">Chưa có người tham gia.</div>'; return; }
    var R = st.hasRes;
    var th = '<tr><th>STT</th><th class="name">Tên</th><th>Giới tính</th><th>Tổng trận</th>' +
      (R ? '<th>Thắng</th><th>Thua</th><th>Tỷ lệ thắng</th>' : '') + '<th>% tham gia</th><th class="money">Thành tiền</th><th>Hóa đơn</th></tr>';
    var sw = 0, sl = 0;
    var rows = st.rows.map(function (r, i) {
      sw += r.win; sl += r.loss;
      return '<tr><td>' + (i + 1) + '</td><td class="name">' + esc(r.p.name) + (isMvp(st, r, i) ? '<span class="mvp">MVP</span>' : '') + '</td>' +
        '<td><span class="pill ' + r.p.gender + '">' + (r.p.gender === 'F' ? 'Nữ' : 'Nam') + '</span></td><td><b>' + r.games + '</b></td>' +
        (R ? '<td class="w">' + r.win + '</td><td class="l">' + r.loss + '</td><td><span class="rate ' + rateClass(r.rate) + '">' + pct(r.rate) + '</span></td>' : '') +
        '<td>' + pct(r.share, 1) + '</td><td class="money"><b>' + money(r.pay) + '</b></td>' +
        '<td>' + (r.games ? '<button class="pdf-btn" data-pdf="' + r.p.id + '">PDF</button>' : '<span class="muted">—</span>') + '</td></tr>';
    }).join('');
    var foot = '<tr><td></td><td class="name">Tổng</td><td></td><td>' + st.slots + '</td>' +
      (R ? '<td class="w">' + sw + '</td><td class="l">' + sl + '</td><td></td>' : '') +
      '<td>' + (st.slots ? '100%' : '0%') + '</td><td class="money">' + money(st.collected) + '</td>' +
      '<td><button class="pdf-btn all" data-pdf="all"' + (st.slots ? '' : ' disabled') + '>PDF tất cả</button></td></tr>';
    $('#stats').innerHTML = head + '<div class="table-wrap"><table class="stats"><thead>' + th + '</thead><tbody>' + rows +
      '</tbody><tfoot>' + foot + '</tfoot></table></div>';
  }

  /* QR */
  function renderQR() {
    var has = !!S.qr;
    $('#qr-box').innerHTML = has ? '<img src="' + S.qr + '" alt="QR chuyển khoản của host">' : ICON.qr + '<span>Chưa có QR</span>';
    $('#qr-clear').hidden = !has;
  }
  function loadQRFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 720, k = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        var x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        var url = c.toDataURL('image/png');
        if (url.length > 900000) url = c.toDataURL('image/jpeg', 0.92);
        S.qr = url; qrImg = null; save(); renderQR();
        toast('Đã lưu QR, sẽ in ở cuối hóa đơn PDF.');
      };
      img.onerror = function () { toast('Không đọc được ảnh này.'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function getQRImage() {
    return new Promise(function (res) {
      if (!S.qr) return res(null);
      if (qrImg && qrImg.src === S.qr) return res(qrImg);
      var im = new Image();
      im.onload = function () { qrImg = im; res(im); };
      im.onerror = function () { res(null); };
      im.src = S.qr;
    });
  }

  /* ---------- canvas drawing (PDF + PNG) ---------- */
  var pathCache = {};
  function path(d) { return pathCache[d] || (pathCache[d] = new Path2D(d)); }
  function drawShuttle(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(size / 64, size / 64);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = 3.5; ctx.stroke(path(P_SHUTTLE_SKIRT));
    ctx.lineWidth = 2; ctx.stroke(path(P_SHUTTLE_RIBS));
    ctx.fill(path(P_SHUTTLE_CORK));
    ctx.restore();
  }
  function drawNet(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (var i = x; i <= x + w; i += 4) { ctx.moveTo(i, y); ctx.lineTo(i, y + h); }
    for (var j = y + 2; j <= y + h; j += 2.5) { ctx.moveTo(x, j); ctx.lineTo(x + w, j); }
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x, y, w, 1.2);
    ctx.restore();
  }
  /* top band: BRAND title line on green + net strip */
  function pageHeader(ctx, W, s) {
    s = s || 1;
    ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W, 26 * s);
    drawShuttle(ctx, 18 * s, 13 * s, 17 * s, '#ffffff');
    K.text(ctx, BRAND, 32 * s, 17.6 * s, { size: 11 * s, weight: 800, color: '#ffffff' });
    K.text(ctx, 'Ghi trận · chia tiền sân', W - 16 * s, 17.2 * s, { size: 8 * s, color: '#bbf7d0', align: 'right' });
    drawNet(ctx, 0, 26 * s, W, 6 * s);
  }
  /* footer: left = web link, centre = host, right = page number */
  function pageFooter(pg, i, n, s, rightText) {
    s = s || 1;
    var ctx = pg.ctx, W = pg.wPt, H = pg.hPt, y = H - 13 * s, fs = 7.5 * s;
    K.hline(ctx, 20 * s, W - 20 * s, H - 25 * s, '#d1d5db', 0.6 * s);
    var lw = K.text(ctx, SITE, 20 * s, y, { size: fs, weight: 700, color: GREEN });
    if (pg.links) pg.links.push({ x: 20 * s - 2, y: y - fs - 2, w: lw + 4, h: fs + 6, url: SITE_URL });
    if (S.info.host) K.text(ctx, 'Host: ' + S.info.host, W / 2, y, { size: fs, color: '#334155', align: 'center', maxW: W / 2 - 70 * s });
    K.text(ctx, rightText || ('Trang ' + (i + 1) + '/' + n), W - 20 * s, y, { size: fs, color: '#475569', align: 'right' });
  }
  function footers(sheet) {
    sheet.pages.forEach(function (pg, i) { pageFooter(pg, i, sheet.pages.length, pg.wPt > 500 ? 1.15 : 1); });
  }
  function pill(ctx, cx, cy, txt, fs, bg, fg) {
    var w = K.measure(ctx, txt, { size: fs, weight: 700 }) + fs * 1.3, h = fs * 1.75;
    K.box(ctx, cx - w / 2, cy - h / 2, w, h, h / 2.6, bg);
    K.text(ctx, txt, cx, cy + 0.5, { size: fs, weight: 700, color: fg, align: 'center', base: 'middle' });
  }
  var PILL = {
    M: ['#e0f2fe', '#0369a1'], F: ['#fce7f3', '#be185d'],
    hi: ['#dcfce7', '#15803d'], mid: ['#ffedd5', '#c2410c'], lo: ['#fee2e2', '#b91c1c']
  };

  /* Pay block: QR image + transfer text. Returns its height (draw=false only measures). */
  function payBlock(ctx, x, y, w, qr, lines, q, fs, draw) {
    var pad = fs * 1.1, qw = 0, qh = 0;
    if (qr) { var k = Math.min(q / qr.width, q / qr.height); qw = qr.width * k; qh = qr.height * k; }
    var tx = x + pad + (qr ? q + pad : 0), tw = x + w - pad - tx, lh = fs * 1.45, all = [];
    lines.forEach(function (l) {
      K.wrap(ctx, l.t, tw, { size: l.size || fs, weight: l.bold ? 700 : 400 }).forEach(function (t, j) {
        all.push({ t: t, bold: l.bold, color: l.color, size: l.size || fs, gap: j === 0 ? (l.gap || 0) : 0 });
      });
    });
    var textH = all.reduce(function (a, l) { return a + l.size * 1.45 + l.gap; }, 0);
    var h = Math.max(qr ? q : 0, textH) + pad * 2;
    if (!draw) return h;
    K.box(ctx, x, y, w, h, fs * 0.9, '#f0fdf4', '#86efac', 1);
    if (qr) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qr, x + pad + (q - qw) / 2, y + pad + (q - qh) / 2, qw, qh);
      ctx.restore();
    }
    var ty = y + pad + (Math.max(qr ? q : 0, textH) - textH) / 2;
    all.forEach(function (l) {
      ty += l.gap + l.size * 1.45;
      K.text(ctx, l.t, tx, ty - l.size * 0.35, { size: l.size, weight: l.bold ? 700 : 400, color: l.color || '#0f172a' });
    });
    void lh;
    return h;
  }
  function payLines(row, fs) {
    var I = S.info, L = [{ t: 'CHUYỂN KHOẢN CHO HOST', bold: true, color: GREEN, size: fs * 1.05 }];
    if (I.host) L.push({ t: 'Host: ' + I.host, bold: true });
    if (I.bank) L.push({ t: I.bank });
    if (row) {
      L.push({ t: 'Số tiền: ' + money(row.pay), bold: true, size: fs * 1.15, gap: fs * 0.3 });
      L.push({ t: 'Nội dung: ' + ascii(row.p.name).replace(/_/g, ' ') + ' cau long ' + dmy(S.info.date).slice(0, 5) });
    } else {
      L.push({ t: 'Mỗi người chuyển đúng số tiền ở cột Thành tiền, nội dung: tên + ngày chơi.', gap: fs * 0.3 });
    }
    if (S.qr) L.push({ t: 'Quét mã QR bên trái bằng app ngân hàng / ví.', color: '#64748b', size: fs * 0.9, gap: fs * 0.2 });
    return L;
  }

  function drawInvoice(sheet, st, row, qr, newPage) {
    var A = K.A5, W = A.w, H = A.h, M = 24, I = S.info, C = S.cost;
    var ctx = newPage ? sheet.newPage(A.w, A.h) : sheet.ctx;
    var BOTTOM = H - 32;
    pageHeader(ctx, W);
    var y = 50;
    K.text(ctx, 'HÓA ĐƠN TIỀN SÂN CẦU LÔNG', M, y, { size: 8.5, weight: 800, color: '#64748b' });
    K.text(ctx, 'Số: ' + (S.info.date || '').replace(/-/g, '') + '-' + pad(row.idx + 1), W - M, y, { size: 8.5, color: '#64748b', align: 'right' });
    y += 20;
    K.text(ctx, title(), M, y, { size: 17, weight: 800, color: GREEN, maxW: W - 2 * M });
    y += 15;
    K.text(ctx, 'Thời gian: ' + (I.start || '') + ' - ' + (I.end || '') + ', ' + weekday(I.date) + ' ' + dmy(I.date), M, y, { size: 9, color: '#334155', maxW: W - 2 * M });
    var place = [I.venue, I.courts.length ? 'sân ' + I.courts.join(', ') : '', I.address].filter(Boolean).join(' · ');
    if (place) {
      K.wrap(ctx, 'Địa điểm: ' + place, W - 2 * M, { size: 9 }).slice(0, 2).forEach(function (l) {
        y += 12.5; K.text(ctx, l, M, y, { size: 9, color: '#334155' });
      });
    }
    y += 12;

    // player box
    K.box(ctx, M, y, W - 2 * M, 46, 8, '#f0fdf4', '#bbf7d0');
    K.text(ctx, 'NGƯỜI CHƠI', M + 12, y + 15, { size: 7.5, weight: 800, color: '#64748b' });
    K.text(ctx, row.p.name, M + 12, y + 35, { size: 15, weight: 800, maxW: 180 });
    K.text(ctx, 'STT ' + (row.idx + 1) + ' · ' + (row.p.gender === 'F' ? 'Nữ' : 'Nam'), W - M - 12, y + 15, { size: 8, color: '#64748b', align: 'right' });
    K.text(ctx, row.games + ' trận' + (st.hasRes ? ' · ' + row.win + ' thắng · ' + row.loss + ' thua · ' + pct(row.rate) : ''),
      W - M - 12, y + 34, { size: 9.5, weight: 700, color: '#334155', align: 'right' });
    y += 46 + 20;

    // calculation
    K.text(ctx, 'CÁCH TÍNH', M, y, { size: 8, weight: 800, color: '#64748b' });
    y += 5;
    var calc = [
      ['Tiền thuê sân', money(C.courtFee)],
      ['Tiền cầu (' + (C.shuttles || 0) + ' quả × ' + money(C.shuttlePrice) + ')', money((C.shuttles || 0) * (C.shuttlePrice || 0))],
      ['Tổng chi phí buổi', money(st.total), true],
      ['Số trận của bạn / tổng lượt cả buổi', row.games + ' / ' + st.slots + '  (' + pct(row.share, 2) + ')'],
      ['Phần của bạn = ' + moneyN(st.total) + ' × ' + pct(row.share, 2), money(row.raw)]
    ];
    if (C.rounding !== 'none') calc.push([ROUNDING[C.rounding], money(row.pay)]);
    calc.forEach(function (r) {
      y += 17;
      K.text(ctx, r[0], M + 2, y, { size: 9.5, weight: r[2] ? 800 : 400, color: '#0f172a', maxW: W - 2 * M - 120 });
      K.text(ctx, r[1], W - M - 2, y, { size: 9.5, weight: r[2] ? 800 : 600, color: '#0f172a', align: 'right' });
      K.hline(ctx, M, W - M, y + 5.5, '#eef2f0', 0.6);
    });
    y += 14;

    // amount due
    K.box(ctx, M, y, W - 2 * M, 40, 8, GREEN);
    drawShuttle(ctx, M + 20, y + 20, 22, 'rgba(255,255,255,0.9)');
    K.text(ctx, 'SỐ TIỀN CẦN TRẢ', M + 38, y + 24.5, { size: 10, weight: 800, color: '#ffffff' });
    K.text(ctx, money(row.pay), W - M - 14, y + 27, { size: 19, weight: 800, color: '#ffffff', align: 'right' });
    y += 40 + 22;

    // matches played
    var cols = st.hasRes ?
      [['#', 16, 'center'], ['Round', 40, 'center'], ['Sân', 36, 'center'], ['Kết quả', 46, 'center'], ['Đồng đội', 100, 'left'], ['Đối thủ', 0, 'left']] :
      [['#', 16, 'center'], ['Round', 44, 'center'], ['Sân', 40, 'center'], ['Cùng sân', 0, 'left']];
    var used = cols.reduce(function (a, c) { return a + c[1]; }, 0);
    cols[cols.length - 1][1] = W - 2 * M - used;
    function tableHead(yy) {
      K.text(ctx, 'CÁC TRẬN ĐÃ ĐÁNH (' + row.list.length + ')', M, yy, { size: 8, weight: 800, color: '#64748b' });
      yy += 5;
      ctx.fillStyle = '#f1f5f2'; ctx.fillRect(M, yy, W - 2 * M, 16);
      var cx = M;
      cols.forEach(function (c) {
        K.text(ctx, c[0], c[2] === 'center' ? cx + c[1] / 2 : cx + 4, yy + 11, { size: 8, weight: 700, color: '#475569', align: c[2] });
        cx += c[1];
      });
      return yy + 16;
    }
    y = tableHead(y);
    row.list.forEach(function (m, i) {
      if (y + 15 > BOTTOM) {
        ctx = sheet.newPage(A.w, A.h);
        pageHeader(ctx, W);
        K.text(ctx, row.p.name + ' (tiếp)', M, 52, { size: 10, weight: 800, color: GREEN });
        y = tableHead(70);
      }
      var vals = st.hasRes ?
        [i + 1, m.round, m.court, m.res === 'W' ? 'Thắng' : m.res === 'L' ? 'Thua' : '—', names(m.mates) || '—', names(m.opp) || '—'] :
        [i + 1, m.round, m.court, names(m.mates) || '—'];
      var cx = M;
      cols.forEach(function (c, j) {
        var col = '#0f172a', wt = 400;
        if (st.hasRes && j === 3) { col = m.res === 'W' ? '#15803d' : m.res === 'L' ? '#b91c1c' : '#64748b'; wt = 700; }
        K.text(ctx, vals[j], c[2] === 'center' ? cx + c[1] / 2 : cx + 4, y + 11, { size: 8.5, weight: wt, color: col, align: c[2], maxW: c[1] - 6 });
        cx += c[1];
      });
      y += 15;
      K.hline(ctx, M, W - M, y, '#eef2f0', 0.5);
    });

    // QR / transfer block anchored at the bottom of the (last) page
    if (qr || S.info.bank || S.info.host) {
      var lines = payLines(row, 8.5), q = qr ? 104 : 0;
      var h = payBlock(ctx, M, 0, W - 2 * M, qr, lines, q, 8.5, false);
      if (y + 12 + h > BOTTOM) {
        ctx = sheet.newPage(A.w, A.h);
        pageHeader(ctx, W);
        K.text(ctx, row.p.name + ' (tiếp)', M, 52, { size: 10, weight: 800, color: GREEN });
      }
      payBlock(ctx, M, BOTTOM - 6 - h, W - 2 * M, qr, lines, q, 8.5, true);
    }
  }

  /* Statistics block like the shared picture. Width 740*s. Returns the y after the block. */
  function statCols(st) {
    var c = [{ k: 'rank', t: 'STT', w: 6 }, { k: 'name', t: 'Tên', w: st.hasRes ? 19 : 26, al: 'left' }, { k: 'g', t: 'Giới tính', w: 10 }, { k: 'games', t: 'Tổng trận', w: 9 }];
    if (st.hasRes) c.push({ k: 'win', t: 'Thắng', w: 8 }, { k: 'loss', t: 'Thua', w: 8 }, { k: 'rate', t: 'Tỷ lệ thắng', w: 11 });
    c.push({ k: 'share', t: '% tham gia', w: 10 }, { k: 'pay', t: 'Thành tiền', w: 14, al: 'right' });
    return c;
  }
  function statsHeight(st) { return 150 + 40 + (st.rows.length + 1) * 34 + 16; }
  function drawStats(ctx, x, y, s, st) {
    var I = S.info, w = 740 * s, cx = x + w / 2;
    y += 34 * s;
    var tw = K.text(ctx, title(), cx, y, { size: 28 * s, weight: 800, color: GREEN, align: 'center', maxW: w - 90 * s });
    drawShuttle(ctx, cx - tw / 2 - 24 * s, y - 10 * s, 26 * s, GREEN);
    drawShuttle(ctx, cx + tw / 2 + 24 * s, y - 10 * s, 26 * s, GREEN);
    y += 28 * s;
    K.text(ctx, timeLine() + (placeLine() ? '   •   ' + placeLine() : ''), cx, y, { size: 14 * s, color: '#475569', align: 'center', maxW: w });
    y += 21 * s;
    K.text(ctx, [I.courts.length ? 'Sân ' + I.courts.join(', ') : '', I.host ? 'Host: ' + I.host : ''].filter(Boolean).join('   •   '),
      cx, y, { size: 13 * s, color: '#64748b', align: 'center', maxW: w });
    y += 17 * s;
    K.hline(ctx, x, x + w, y, '#e5e7eb', 1 * s);
    y += 33 * s;
    var tt = K.text(ctx, 'THỐNG KÊ', cx + 11 * s, y, { size: 17 * s, weight: 800, color: GREEN, align: 'center' });
    // tiny bar-chart icon
    var bx = cx - tt / 2 - 14 * s;
    ctx.fillStyle = GREEN;
    [[0, 6], [5, 11], [10, 8]].forEach(function (b) { ctx.fillRect(bx + b[0] * s, y - b[1] * s, 3 * s, b[1] * s); });
    y += 15 * s;

    var cols = statCols(st), tot = cols.reduce(function (a, c) { return a + c.w; }, 0), px = x;
    cols.forEach(function (c) { c.x = px; c.ww = c.w / tot * w; px += c.ww; });
    function colX(c) { return c.al === 'left' ? c.x + 10 * s : c.al === 'right' ? c.x + c.ww - 10 * s : c.x + c.ww / 2; }
    var hh = 40 * s, rh = 34 * s, fs = 14 * s;
    ctx.fillStyle = '#f1f5f2'; ctx.fillRect(x, y, w, hh);
    cols.forEach(function (c) {
      K.text(ctx, c.t, colX(c), y + hh / 2, { size: 12 * s, weight: 600, color: '#64748b', align: c.al || 'center', base: 'middle' });
    });
    y += hh;
    var sw = 0, sl = 0;
    st.rows.forEach(function (r, i) {
      sw += r.win; sl += r.loss;
      if (i % 2) { ctx.fillStyle = '#fafbfa'; ctx.fillRect(x, y, w, rh); }
      var my = y + rh / 2;
      cols.forEach(function (c) {
        var X = colX(c), o = { size: fs, align: c.al || 'center', base: 'middle' };
        switch (c.k) {
          case 'rank': o.color = '#64748b'; K.text(ctx, i + 1, X, my, o); break;
          case 'name':
            o.weight = 700; o.maxW = c.ww - 20 * s - (isMvp(st, r, i) ? 44 * s : 0);
            var nw = K.text(ctx, r.p.name, X, my, o);
            if (isMvp(st, r, i)) {
              K.box(ctx, X + nw + 7 * s, my - 9 * s, 36 * s, 18 * s, 4 * s, '#facc15');
              K.text(ctx, 'MVP', X + nw + 25 * s, my + 0.5, { size: 10 * s, weight: 800, color: '#713f12', align: 'center', base: 'middle' });
            }
            break;
          case 'g': pill(ctx, X, my, r.p.gender === 'F' ? 'Nữ' : 'Nam', 11.5 * s, PILL[r.p.gender][0], PILL[r.p.gender][1]); break;
          case 'games': o.weight = 700; K.text(ctx, r.games, X, my, o); break;
          case 'win': o.weight = 700; o.color = '#16a34a'; K.text(ctx, r.win, X, my, o); break;
          case 'loss': o.weight = 700; o.color = '#dc2626'; K.text(ctx, r.loss, X, my, o); break;
          case 'rate': var rc = PILL[rateClass(r.rate)]; pill(ctx, X, my, pct(r.rate), 11.5 * s, rc[0], rc[1]); break;
          case 'share': o.color = '#334155'; K.text(ctx, pct(r.share, 1), X, my, o); break;
          case 'pay': o.weight = 800; K.text(ctx, money(r.pay), X, my, o); break;
        }
      });
      y += rh;
      K.hline(ctx, x, x + w, y, '#eef2f0', 0.8 * s);
    });
    ctx.fillStyle = '#ecfdf3'; ctx.fillRect(x, y, w, rh);
    K.hline(ctx, x, x + w, y, '#bbf7d0', 1.5 * s);
    var my2 = y + rh / 2;
    cols.forEach(function (c) {
      var X = colX(c), o = { size: fs, weight: 800, align: c.al || 'center', base: 'middle' }, v = '';
      if (c.k === 'name') v = 'Tổng';
      if (c.k === 'games') v = st.slots;
      if (c.k === 'win') { v = sw; o.color = '#16a34a'; }
      if (c.k === 'loss') { v = sl; o.color = '#dc2626'; }
      if (c.k === 'share') v = st.slots ? '100%' : '0%';
      if (c.k === 'pay') v = money(st.collected);
      if (v !== '') K.text(ctx, v, X, my2, o);
    });
    y += rh + 16 * s;
    return y;
  }
  function costLine() {
    var C = S.cost;
    return 'Tổng chi ' + money(costTotal()) + ' = sân ' + money(C.courtFee) + ' + ' + (C.shuttles || 0) + ' quả cầu × ' + money(C.shuttlePrice) +
      '  ·  chia theo số trận mỗi người';
  }
  function costTotal() { var C = S.cost; return (+C.courtFee || 0) + (+C.shuttles || 0) * (+C.shuttlePrice || 0); }

  function drawSummaryPage(sheet, st, qr) {
    var A = K.A4, W = A.w, H = A.h, M = 24, ctx = sheet.ctx;
    pageHeader(ctx, W, 1.15);
    var top = 48, bottom = H - 36;
    var lines = payLines(null, 9.5), q = qr ? 120 : 0, hasPay = !!(qr || S.info.bank || S.info.host);
    var payH = hasPay ? payBlock(ctx, M, 0, W - 2 * M, qr, lines, q, 9.5, false) : 0;
    var need = statsHeight(st) + 24; // + cost line
    var s = Math.min((W - 2 * M) / 740, (bottom - top - (payH ? payH + 14 : 0)) / need);
    var x = (W - 740 * s) / 2;
    var y = drawStats(ctx, x, top, s, st);
    K.text(ctx, costLine(), W / 2, y + 4 * s, { size: 11 * s, color: '#475569', align: 'center', maxW: W - 2 * M });
    if (hasPay) payBlock(ctx, M, bottom - 6 - payH, W - 2 * M, qr, lines, q, 9.5, true);
  }

  /* ---------- exports ---------- */
  function pdfOne(id) {
    var st = computeStats(), row = st.per[id];
    if (!row || !row.games) return toast('Người này chưa có trận nào Done.');
    getQRImage().then(function (qr) {
      var sh = new K.Sheet(K.A5.w, K.A5.h, 3);
      drawInvoice(sh, st, row, qr, false);
      footers(sh);
      K.saveBlob(K.makePdf(sh.pages, 'Hóa đơn ' + row.p.name + ' ' + dmy(S.info.date)),
        'HoaDon_' + dateTag() + '_' + (ascii(row.p.name) || 'nguoi_choi') + '.pdf');
      toast('Đã tạo hóa đơn PDF cho ' + row.p.name + '.');
    });
  }
  function pdfAll() {
    var st = computeStats();
    if (!st.slots) return toast('Chưa có trận nào Done.');
    toast('Đang tạo PDF...');
    getQRImage().then(function (qr) {
      setTimeout(function () {
        var sh = new K.Sheet(K.A4.w, K.A4.h, 2.4);
        drawSummaryPage(sh, st, qr);
        st.rows.filter(function (r) { return r.games; }).forEach(function (r) { drawInvoice(sh, st, r, qr, true); });
        footers(sh);
        K.saveBlob(K.makePdf(sh.pages, 'Tổng hợp & hóa đơn ' + title() + ' ' + dmy(S.info.date)),
          'TongHop_HoaDon_' + dateTag() + '_' + (ascii(title()) || 'cau_long') + '.pdf');
        toast('Đã tạo PDF: 1 trang tổng hợp + ' + (sh.pages.length - 1) + ' trang hóa đơn.');
      }, 30);
    });
  }
  function png() {
    var st = computeStats();
    if (!S.players.length) return toast('Chưa có người tham gia.');
    getQRImage().then(function (qr) {
      var Wl = 780, k = 2, s = 1, probe = document.createElement('canvas').getContext('2d');
      var lines = payLines(null, 13), q = qr ? 150 : 0, hasPay = !!(qr || S.info.bank || S.info.host);
      var payH = hasPay ? payBlock(probe, 20, 0, Wl - 40, qr, lines, q, 13, false) : 0;
      var Hl = 38 + statsHeight(st) + 30 + (payH ? payH + 16 : 0) + 40;
      var c = document.createElement('canvas');
      c.width = Wl * k; c.height = Math.ceil(Hl * k);
      var ctx = c.getContext('2d');
      ctx.scale(k, k);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, Wl, Hl);
      pageHeader(ctx, Wl, 1.3);
      var y = drawStats(ctx, 20, 38, s, st);
      K.text(ctx, costLine(), Wl / 2, y + 6, { size: 12, color: '#475569', align: 'center', maxW: Wl - 40 });
      y += 30;
      if (hasPay) { payBlock(ctx, 20, y, Wl - 40, qr, lines, q, 13, true); }
      var d = new Date();
      pageFooter({ ctx: ctx, wPt: Wl, hPt: Hl }, 0, 1, 1.3, 'Tạo ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear());
      c.toBlob(function (b) {
        K.saveBlob(b, 'ThongKe_' + dateTag() + '_' + (ascii(title()) || 'cau_long') + '.png');
        toast('Đã tải ảnh bảng thống kê.');
      }, 'image/png');
    });
  }
  function exportJson() {
    var blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    K.saveBlob(blob, 'BuoiCauLong_' + dateTag() + '_' + (ascii(S.info.venue || title()) || 'san') + '.json');
  }
  function importJson(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d || !Array.isArray(d.players) || !d.info) throw new Error('bad');
        S = merge(d); qrImg = null; commit();
        showView(S.players.length ? 'board' : 'setup');
        toast('Đã mở buổi ' + dmy(S.info.date) + ' (' + S.players.length + ' người).');
      } catch (e) { toast('File không đúng định dạng của web này.'); }
    };
    fr.readAsText(file);
  }
  function newSession() {
    openModal('<h3>' + ICON.shuttle + ' Buổi mới</h3><p>Nên bấm <b>Lưu file</b> trước để giữ lại buổi hiện tại.</p>' +
      '<div class="modal-actions"><button class="ghost" data-m="close">Hủy</button>' +
      '<button class="ghost" data-m="keep">Giữ người, sân &amp; QR, xóa trận</button>' +
      '<button class="primary" data-m="all">Xóa hết</button></div>', function (e) {
      var m = e.target.closest('[data-m]');
      if (!m) return;
      if (m.dataset.m === 'close') return closeModal();
      if (m.dataset.m === 'keep') { S.rounds = []; S.cost.shuttles = 0; S.info.date = todayISO(); }
      if (m.dataset.m === 'all') { S = blank(); qrImg = null; }
      commit(); closeModal(); showView('setup');
      toast('Đã tạo buổi mới.');
    });
  }

  /* ---------- events ---------- */
  function bind() {
    $('#tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]');
      if (b) showView(b.dataset.view);
    });
    document.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]');
      if (g) { e.preventDefault(); showView(g.dataset.go); }
    });
    function onBind(e) {
      var t = e.target;
      if (!t.matches || !t.matches('[data-bind]')) return;
      setPath(t.dataset.bind, t.value);
      save();
      if (t.dataset.bind.indexOf('cost.') === 0) renderResults();
    }
    document.addEventListener('input', onBind);
    document.addEventListener('change', onBind);

    $('#courts').addEventListener('change', function () {
      var list = parseCourts(this.value);
      if (applyCourts(list)) { commit(); toast(list.length ? 'Sân: ' + list.join(', ') : 'Chưa có sân nào.'); }
      this.value = S.info.courts.join(', ');
    });
    $('#btn-add-list').addEventListener('click', function () {
      var items = $('#roster-paste').value.split(/\r?\n/).map(parseLine).filter(Boolean);
      if (!items.length) return toast('Dán mỗi dòng một tên vào ô trên.');
      var r = addPlayers(items);
      $('#roster-paste').value = '';
      commit(); renderRoster();
      toast('Đã thêm ' + r.added + ' người' + (r.dup ? ', bỏ qua ' + r.dup + ' tên trùng' : '') + '.');
    });
    $('#roster').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var id = +b.closest('li').dataset.id, p = player(id);
      if (!p) return;
      if (b.dataset.act === 'gender') { p.gender = p.gender === 'F' ? 'M' : 'F'; commit(); renderRoster(); }
      if (b.dataset.act === 'del') {
        var g = computeStats().per[id].games, inSlots = S.rounds.some(function (rd) {
          return Object.keys(rd.courts || {}).some(function (c) { return (rd.courts[c].p || []).indexOf(id) >= 0; });
        });
        if (inSlots && !confirm(p.name + ' đã có ' + g + ' trận. Xóa sẽ bỏ người này khỏi các trận. Tiếp tục?')) return;
        removePlayer(id); renderRoster();
      }
    });
    $('#roster').addEventListener('change', function (e) {
      var inp = e.target.closest('.pname');
      if (!inp) return;
      var p = player(+inp.closest('li').dataset.id), v = inp.value.trim();
      if (!p) return;
      if (!v) { inp.value = p.name; return; }
      p.name = v; commit();
    });
    $('#add-late').addEventListener('submit', function (e) {
      e.preventDefault();
      var it = parseLine($('#late-name').value);
      if (!it) return;
      var r = addPlayers([it]);
      if (!r.added) return toast('Tên này đã có trong danh sách.');
      $('#late-name').value = '';
      commit(); renderBoard();
      toast('Đã thêm ' + it.name + '.');
    });
    $('#board-wrap').addEventListener('click', function (e) {
      var c = e.target.closest('[data-cell]');
      if (c) { var a = c.dataset.cell.split('|'); return toggleCell(+a[0], a[1], +a[2]); }
      var d = e.target.closest('[data-done]');
      if (d) { var b = d.dataset.done.split('|'); openDone(+b[0], b[1]); }
    });
    $('#modal').addEventListener('click', function (e) {
      if (e.target.id === 'modal') return closeModal();
      if (modalHandler) modalHandler(e);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

    $$('[data-money]').forEach(function (i) {
      i.addEventListener('input', function () { S.cost[i.dataset.money] = parseMoney(i.value); save(); renderResults(); });
      i.addEventListener('blur', function () { i.value = S.cost[i.dataset.money] ? moneyN(S.cost[i.dataset.money]) : ''; });
    });
    $$('[data-num]').forEach(function (i) {
      i.addEventListener('input', function () { S.cost[i.dataset.num] = parseInt(i.value.replace(/\D/g, ''), 10) || 0; save(); renderResults(); });
    });
    $('#qr-file').addEventListener('change', function () { loadQRFile(this.files[0]); this.value = ''; });
    $('#qr-clear').addEventListener('click', function () { S.qr = ''; qrImg = null; save(); renderQR(); toast('Đã xóa QR.'); });
    $('#stats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pdf]');
      if (!b) return;
      if (b.dataset.pdf === 'all') pdfAll(); else pdfOne(+b.dataset.pdf);
    });
    $('#btn-pdf-all').addEventListener('click', pdfAll);
    $('#btn-png').addEventListener('click', png);
    $('#btn-export').addEventListener('click', exportJson);
    $('#file-import').addEventListener('change', function () { importJson(this.files[0]); this.value = ''; });
    $('#btn-new').addEventListener('click', newSession);
  }

  /* ---------- start ---------- */
  S = load();
  normalize();
  bind();
  showView(S.view);

  // handle for quick checks from the console / tests
  window.GTB = {
    state: function () { return S; }, stats: computeStats, parseLine: parseLine, parseMoney: parseMoney,
    parseCourts: parseCourts, roundPay: roundPay, render: function () { showView(S.view); }
  };
})();
