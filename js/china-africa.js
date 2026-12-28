// Interactive figures for china-africa.html. Country data: js/china-africa-data.js. Everything is black, white and gray.
//   update()   old picture against new, one topic at a time
//   count()    the same year under four definitions
//   arc()      map of Africa and yearly commitments, drawn as you scroll
//   country()  one country's commitments by year
//   turn()     why a lender turns into a collector
//   growth()   what one more aid project does to growth, by data and method
(function () {
  'use strict';
  var FONT = '"VT323", "Courier New", monospace';
  function $(r, s) { return r.querySelector(s); }
  function $$(r, s) { return Array.prototype.slice.call(r.querySelectorAll(s)); }
  function fit(canvas, h) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth || 300;
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  function text(ctx, s, x, y, size, align, color) {
    ctx.font = (size || 16) + 'px ' + FONT; ctx.textAlign = align || 'left'; ctx.fillStyle = color || '#000';
    ctx.fillText(s, x, y);
  }
  function line(ctx, x0, y0, x1, y1, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(Math.round(x0) + .5, Math.round(y0) + .5); ctx.lineTo(Math.round(x1) + .5, Math.round(y1) + .5); ctx.stroke();
  }
  function press(buttons, on) { buttons.forEach(function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }
  function outputs(el, rows) { el.innerHTML = rows.map(function (r) { return '<div>' + r[0] + '<b>' + r[1] + '</b></div>'; }).join(''); }
  var redraws = [], timer;
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { redraws.forEach(function (f) { f(); }); }, 120); });

  var DATA = window.CHINA_AFRICA_DATA, YEARS = 24;
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function money(m) { // from millions
    if (m >= 1000) return '$' + (m / 1000).toFixed(1) + 'bn';
    return m >= 1 ? '$' + Math.round(m) + 'm' : '$0';
  }

  // ---------- the short version ----------
  var UPDATE = {
    loans: ['Chinese state banks lend African governments well over $10 billion a year.', 'Under $5 billion a year since 2020. In 2024 it was $2.1 billion, for six projects.'],
    deals: ['The money is government to government: a loan, a Chinese builder, a railway.', 'Companies lead. Announced investment hit a record $33.5 billion in the first half of 2026, most of it in two countries. Much less has arrived.'],
    debt: ['Debt to China is piling up.', 'Now it is being paid down. African countries paid China $22.1 billion more than they received from 2020 to 2024.'],
    trade: ['China buys raw materials and sells everything else.', 'Still true, and larger. Africa\'s deficit passed $100 billion in the first ten months of 2026, even with tariffs on its goods gone since May.'],
    minerals: ['Chinese companies dig, and the ore leaves.', 'Governments push back. DR Congo limits cobalt exports, and Zimbabwe bans unprocessed lithium from January 2027.'],
    growth: ['One extra Chinese aid project adds about 0.7 points to growth.', 'On newer data the same method gives 0.07, which can\'t be told apart from zero.']
  };
  function update() {
    var root = document.getElementById('toy-update'), seg = $$(root, '.seg button'), ps = $$(root, '.ledger p');
    function show(b) { press(seg, b); UPDATE[b.getAttribute('data-v')].forEach(function (s, i) { ps[i].textContent = s; }); }
    seg.forEach(function (b) { b.addEventListener('click', function () { show(b); }); });
    show(seg[0]);
  }

  // ---------- one square is $100 million ----------
  var COUNTS = [
    [61.2, '$61.2 billion', 'Investments announced plus construction contracts signed in 2025. For the contracts, the Chinese company is the one being paid.'],
    [18.8, '$18.8 billion', 'Only deals where the Chinese side would own something. Still announcements, not money that has arrived.'],
    [2.29, '$2.29 billion', 'Direct investment in 2025 according to China\'s own statistics, counted by its first destination.'],
    [2.1, '$2.1 billion', 'New loans to African governments and their companies in 2024. In 2016, the record year, energy loans alone came to about $18 billion.']
  ];
  function count() {
    var root = document.getElementById('toy-count'), canvas = $(root, 'canvas'), seg = $$(root, '.seg button'), out = $(root, '.out'), verdict = $(root, '.verdict'), on = 0, N = 612;
    function draw() {
      var cols = canvas.clientWidth < 460 ? 34 : 51, rows = Math.ceil(N / cols), cell = canvas.clientWidth / cols;
      var ctx = fit(canvas, Math.ceil(cell * rows)).ctx, full = Math.round(COUNTS[on][0] * 10), m = Math.max(1, cell * .14), s = cell - 2 * m;
      for (var i = 0; i < N; i++) {
        var x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
        if (i < full) { ctx.fillStyle = '#000'; ctx.fillRect(x + m, y + m, s, s); }
        else { ctx.fillStyle = '#ddd'; ctx.fillRect(x + cell / 2 - 1.5, y + cell / 2 - 1.5, 3, 3); }
      }
      outputs(out, [['total', COUNTS[on][1]], ['squares', full + ' of ' + N]]);
      verdict.textContent = COUNTS[on][2];
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { on = +b.getAttribute('data-v'); press(seg, b); draw(); }); });
    redraws.push(draw); draw();
  }

  // ---------- map shared by two figures ----------
  var BOX = [452, 107, 204, 261], paths = {}; // left, top, width, height of Africa in map units
  if (DATA) Object.keys(DATA.shapes).forEach(function (iso) {
    var p = new Path2D();
    DATA.shapes[iso].forEach(function (r) {
      var x = 0, y = 0;
      for (var i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p[i ? 'lineTo' : 'moveTo'](x / 2, y / 2); }
      p.closePath();
    });
    paths[iso] = p;
  });
  var LIMITS = [100, 500, 2000, 5000], SHADES = ['#ececec', '#c4c4c4', '#8f8f8f', '#555', '#000'];
  function shade(m) { var i = 0; while (i < 4 && m >= LIMITS[i]) i++; return SHADES[i]; }
  function drawMap(ctx, x, y, k, fill, ring) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-BOX[0], -BOX[1]); ctx.lineWidth = .7 / k;
    Object.keys(paths).forEach(function (iso) {
      if (fill[iso]) { ctx.fillStyle = fill[iso]; ctx.fill(paths[iso]); ctx.strokeStyle = '#fff'; }
      else ctx.strokeStyle = '#bbb';
      ctx.stroke(paths[iso]);
    });
    if (ring && paths[ring]) { ctx.fillStyle = '#000'; ctx.fill(paths[ring]); }
    ctx.restore();
  }

  // ---------- the rise and the fall ----------
  function arc() {
    var root = document.getElementById('arc'), canvas = $(root, 'canvas'), stage = $(root, '.stage'), steps = $$(root, '.step'), at = 0;
    var total = []; for (var i = 0; i < YEARS; i++) total.push(sum(DATA.countries.map(function (c) { return c[2][i] + c[3][i]; })) / 1000);
    function draw() {
      var phone = window.innerWidth <= 800, H = phone ? Math.min(380, window.innerHeight * .5) : Math.max(380, stage.clientHeight - 10);
      var S = fit(canvas, Math.round(H)), ctx = S.ctx, w = S.w, h = S.h, small = w < 460;
      var barH = phone ? 100 : 150, top = 34, mapH = h - top - barH - 44, k = Math.min(mapH / BOX[3], w * .58 / BOX[2]), from = Math.max(0, at - 4);
      var window5 = DATA.countries.map(function (c) { return [c[0], c[1], sum(c[2].slice(from, at + 1)) + sum(c[3].slice(from, at + 1))]; });
      var fill = {}; window5.forEach(function (c) { if (c[2] > 0) fill[c[0]] = shade(c[2]); });
      text(ctx, small ? 'Chinese loans and aid' : 'Chinese loans and aid committed', 10, 23, small ? 17 : 20);
      text(ctx, String(2000 + at), w - 10, 23, small ? 20 : 24, 'right');
      drawMap(ctx, 10, top, k, fill);
      // largest recipients beside the map
      var lx = 10 + BOX[2] * k + 12, ly = top + 18, fs = small ? 15 : 18, step = small ? 17 : 23;
      text(ctx, from === at ? 'in ' + (2000 + at) : (2000 + from) + ' to ' + (2000 + at), lx, ly, fs, 'left', '#555');
      window5.sort(function (a, b) { return b[2] - a[2]; }).slice(0, 5).forEach(function (c, i) {
        text(ctx, c[1], lx, ly + (i + 1) * step, fs); text(ctx, money(c[2]), w - 10, ly + (i + 1) * step, fs, 'right');
      });
      var ky = ly + 6 * step + 4;
      SHADES.forEach(function (c, i) {
        if (small && i % 2) return;
        var y = ky + (small ? i / 2 : i) * (small ? 15 : 19);
        ctx.fillStyle = c; ctx.fillRect(lx, y, 13, 11);
        text(ctx, ['under $0.1bn', '$0.1 to 0.5bn', '$0.5 to 2bn', '$2 to 5bn', 'over $5bn'][i], lx + 19, y + 10, small ? 13 : 15, 'left', '#555');
      });
      // bars
      var x0 = 34, x1 = w - 10, y0 = h - 22, y1 = h - barH, bw = (x1 - x0) / YEARS;
      function Y(v) { return y0 - v / 36 * (y0 - y1); }
      text(ctx, small ? '$ billion a year' : 'all of Africa, $ billion a year', 10, y1 - 12, 15, 'left', '#555');
      [0, 10, 20, 30].forEach(function (v) { line(ctx, x0, Y(v), x1, Y(v), v ? '#e4e4e4' : '#000'); text(ctx, v, x0 - 6, Y(v) + 5, 14, 'right', '#555'); });
      total.forEach(function (v, i) {
        ctx.fillStyle = i > at ? '#eee' : i >= from ? '#000' : '#999';
        ctx.fillRect(x0 + i * bw + 1, Y(v), Math.max(2, bw - 2), y0 - Y(v));
        if (i % 5 === 0) text(ctx, 2000 + i, x0 + (i + .5) * bw, h - 6, 14, 'center', '#555');
      });
      text(ctx, total[at].toFixed(1), Math.min(x0 + (at + .5) * bw, x1 - 12), Y(total[at]) - 4, 17, 'center');
    }
    function onScroll() {
      var mark = window.innerHeight * (window.innerWidth <= 800 ? .72 : .55), n = 0;
      steps.forEach(function (s, i) { if (s.getBoundingClientRect().top < mark) n = i; });
      var r = steps[n].getBoundingClientRect(), t = Math.max(0, Math.min(1, (mark - r.top) / r.height * 1.15));
      var a = +steps[n].getAttribute('data-from'), z = +steps[n].getAttribute('data-to'), next = Math.round(a + (z - a) * t);
      steps.forEach(function (s, i) { s.classList.toggle('is-on', i === n); });
      if (next !== at) { at = next; draw(); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    redraws.push(draw); draw(); onScroll();
  }

  // ---------- one country ----------
  function country() {
    var root = document.getElementById('toy-country'), cs = $$(root, 'canvas'), sel = $(root, 'select'), seg = $$(root, '.seg button'), out = $(root, '.out'), mode = 'usd', geo = null;
    var list = DATA.countries.slice().sort(function (a, b) { return a[1].localeCompare(b[1]); });
    sel.innerHTML = list.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('');
    sel.value = 'AGO';
    var all = sum(DATA.countries.map(function (c) { return sum(c[2]) + sum(c[3]); }));
    function draw() {
      var c = list.filter(function (r) { return r[0] === sel.value; })[0], H = 300;
      var M = fit(cs[0], H), k = Math.min((M.w - 16) / BOX[2], (H - 16) / BOX[3]), mx = (M.w - BOX[2] * k) / 2, fill = {};
      list.forEach(function (r) { fill[r[0]] = '#ccc'; });
      geo = [mx, 8, k]; drawMap(M.ctx, mx, 8, k, fill, c[0]);
      var S = fit(cs[1], H), ctx = S.ctx, usd = mode === 'usd', aid = c[usd ? 2 : 4], oth = c[usd ? 3 : 5], scale = usd ? 1000 : 1;
      var tot = aid.map(function (v, i) { return (v + oth[i]) / scale; }), max = Math.max.apply(null, tot.concat(usd ? .05 : 4)) * 1.1;
      var ticks = [.02, .05, .1, .2, .5, 1, 2, 5, 10, 20].filter(function (s) { return max / s <= 5 && (usd || s >= 1); })[0];
      var x0 = 44, x1 = S.w - 8, y0 = H - 26, y1 = 34, bw = (x1 - x0) / YEARS;
      function Y(v) { return y0 - v / max * (y0 - y1); }
      text(ctx, c[1] + (usd ? ', $ billion a year' : ', projects a year'), 8, 20, S.w < 360 ? 16 : 18);
      for (var v = 0; v <= max; v += ticks) { line(ctx, x0, Y(v), x1, Y(v), v ? '#e4e4e4' : '#000'); text(ctx, +v.toFixed(2), x0 - 6, Y(v) + 5, 14, 'right', '#555'); }
      tot.forEach(function (t, i) {
        var x = x0 + i * bw + 1, b = Math.max(2, bw - 2), o = oth[i] / scale;
        ctx.fillStyle = '#000'; ctx.fillRect(x, Y(o), b, y0 - Y(o));
        if (aid[i]) { ctx.lineWidth = 1; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; var hh = Y(o) - Y(t); if (hh > 2) { ctx.fillRect(x, Y(t), b, hh); ctx.strokeRect(x + .5, Y(t) + .5, b - 1, hh - 1); } else ctx.strokeRect(x + .5, Y(t), b - 1, .5); }
        if (i % 5 === 0) text(ctx, 2000 + i, x + b / 2, H - 8, 14, 'center', '#555');
      });
      var dollars = c[2].map(function (a, i) { return a + c[3][i]; }), sumD = sum(dollars), n = sum(c[4]) + sum(c[5]), best = dollars.indexOf(Math.max.apply(null, dollars));
      outputs(out, [['total', money(sumD)], ['share of Africa', (sumD / all * 100).toFixed(1) + '%'], ['projects', n], ['biggest year', sumD ? (2000 + best) + ', ' + money(dollars[best]) : 'none']]);
    }
    cs[0].addEventListener('click', function (e) {
      var b = cs[0].getBoundingClientRect(), x = (e.clientX - b.left - geo[0]) / geo[2] + BOX[0], y = (e.clientY - b.top - geo[1]) / geo[2] + BOX[1], probe = document.createElement('canvas').getContext('2d');
      Object.keys(paths).forEach(function (iso) { if (iso !== 'ESH' && probe.isPointInPath(paths[iso], x, y)) sel.value = iso; });
      draw();
    });
    sel.addEventListener('change', draw);
    seg.forEach(function (b) { b.addEventListener('click', function () { mode = b.getAttribute('data-v'); press(seg, b); draw(); }); });
    redraws.push(draw); draw();
  }

  // ---------- how a lender becomes a collector ----------
  var SPAN = 30, REPAY = 10;
  function turn() {
    var root = document.getElementById('toy-turn'), canvas = $(root, 'canvas'), inputs = $$(root, 'input'), out = $(root, '.out');
    function draw() {
      var v = {}; inputs.forEach(function (i) { var k = i.getAttribute('data-k'); v[k] = +i.value; $(root, '[data-show=' + k + ']').textContent = i.value + (k === 'grace' ? '' : '%'); });
      var net = [], i, s, t; for (i = 0; i < SPAN; i++) net.push(0);
      for (s = 0; s < SPAN; s++) {
        var loan = s < 10 ? 100 : v.after, owed = loan;
        net[s] += loan;
        for (t = s + 1; t < SPAN && owed > .001; t++) {
          net[t] -= owed * v.rate / 100;
          if (t - s > v.grace) { net[t] -= loan / REPAY; owed -= loan / REPAY; }
        }
      }
      var S = fit(canvas, 280), ctx = S.ctx, x0 = 48, x1 = S.w - 10, y1 = 34, y0 = S.h - 26, bw = (x1 - x0) / SPAN;
      function Y(n) { return y1 + (110 - n) / 250 * (y0 - y1); }
      text(ctx, S.w < 460 ? 'net to the borrower, $' : 'money to the borrower minus money back, $ a year (years 1 to 30)', 8, 20, 17);
      [100, 50, 0, -50, -100].forEach(function (n) { line(ctx, x0, Y(n), x1, Y(n), n ? '#e4e4e4' : '#000'); text(ctx, n, x0 - 6, Y(n) + 5, 14, 'right', '#555'); });
      net.forEach(function (n, j) {
        var x = x0 + j * bw + 1, b = Math.max(2, bw - 2);
        if (n >= 0) { ctx.fillStyle = '#000'; ctx.fillRect(x, Y(n), b, Y(0) - Y(n)); }
        else { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.fillRect(x, Y(0), b, Y(n) - Y(0)); ctx.strokeRect(x + .5, Y(0) + .5, b - 1, Y(n) - Y(0)); }
        if (j === 0 || j % 5 === 4) text(ctx, j + 1, x + b / 2, S.h - 8, 14, 'center', '#555');
      });
      var flip = -1, low = 0;
      net.forEach(function (n, j) { if (n < -.01 && flip < 0) flip = j; if (n < net[low]) low = j; });
      outputs(out, [['money turns around', flip < 0 ? 'not in 30 years' : 'year ' + (flip + 1)], ['worst year', net[low] < -.01 ? 'year ' + (low + 1) + ', -$' + Math.round(-net[low]) : 'none'], ['net over 30 years', (sum(net) < 0 ? '-$' : '$') + Math.abs(Math.round(sum(net)))]]);
    }
    inputs.forEach(function (i) { i.addEventListener('input', draw); });
    redraws.push(draw); draw();
  }

  // ---------- does it help? ----------
  var GROWTH = [ // button, estimate, low, high, what it means
    ['the paper', .69, -.01, 1.39, 'The original 2017 result. It just touches zero, so even this was never airtight.'],
    ['my rerun', .79, -.13, 1.72, 'Same data, same method, my code. Close enough to say the result reproduces.'],
    ['new data', .25, -.24, .74, 'The same years, 2000 to 2014, with the projects AidData has found since. Two thirds of the effect goes.'],
    ['to 2023', .07, -.29, .50, 'Nine more years. Close to nothing, though the range still allows half a point per project.'],
    ['without Africa', .03, -.64, .60, 'New data, 2000 to 2014, leaving out sub-Saharan Africa. What effect there was depended on it.'],
    ['Africa only', .42, -.57, 2.14, 'New data, 2000 to 2014, sub-Saharan Africa alone. Too uncertain to use. Run it through 2023 and the method gives no answer at all.']
  ];
  function growth() {
    var root = document.getElementById('toy-growth'), canvas = $(root, 'canvas'), box = $(root, '.seg'), out = $(root, '.out'), verdict = $(root, '.verdict'), on = 0;
    box.innerHTML = GROWTH.map(function (g, i) { return '<button type="button" data-v="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + g[0] + '</button>'; }).join('');
    var seg = $$(box, 'button');
    function signed(n) { return (n < 0 ? '-' : '+') + Math.abs(n).toFixed(2); }
    function draw() {
      var S = fit(canvas, 270), ctx = S.ctx, x0 = S.w < 460 ? 112 : 130, x1 = S.w - 16, row = 36;
      function X(v) { return x0 + (v + .8) / 3.1 * (x1 - x0); }
      [-.5, 0, .5, 1, 1.5, 2].forEach(function (v) { line(ctx, X(v), 12, X(v), 12 + row * 6, v ? '#e4e4e4' : '#000'); text(ctx, v, X(v), 12 + row * 6 + 18, 15, 'center', '#555'); });
      GROWTH.forEach(function (g, i) {
        var y = 12 + row * (i + .5), c = i === on ? '#000' : '#aaa';
        text(ctx, g[0], x0 - 10, y + 5, S.w < 460 ? 16 : 18, 'right', i === on ? '#000' : '#555');
        ctx.strokeStyle = c; ctx.lineWidth = i === on ? 3 : 2; ctx.beginPath(); ctx.moveTo(X(g[2]), y); ctx.lineTo(X(g[3]), y); ctx.stroke();
        ctx.fillStyle = c; ctx.fillRect(X(g[1]) - 5, y - 5, 11, 11);
      });
      var g = GROWTH[on];
      outputs(out, [['effect on growth', signed(g[1]) + ' points'], ['range', signed(g[2]) + ' to ' + signed(g[3])]]);
      verdict.textContent = g[4];
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { on = +b.getAttribute('data-v'); press(seg, b); draw(); }); });
    redraws.push(draw); draw();
  }

  [update, count, arc, country, turn, growth].forEach(function (f) { f(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { redraws.forEach(function (f) { f(); }); });
})();
