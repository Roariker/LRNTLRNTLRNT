// Interactive figures for ai-democratization.html. Data for the first four: js/democratization-data.js. Everything is black, white and gray.
//   flip()     the world map that flips as you scroll, with the income link under it
//   explore()  every country, month by month: income against depth or amount of use
//   apps()     app building and beyond-human work by income third
//   breakit()  the main result under each robustness check
//   scrolly()  the access story: online -> using AI -> the gap over time -> the price
//   price()    what a subscription costs as a share of a monthly income
//   langs()    how many tokens the same text takes in each language
//   ledger()   one place at a time: how AI helps, how it harms, what decides
//   country()  1,000 workers in a simulated country
(function () {
  'use strict';
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  function press(buttons, on) { buttons.forEach(function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }
  function outputs(el, rows) { el.innerHTML = rows.map(function (r) { return '<div>' + r[0] + '<b>' + r[1] + '</b></div>'; }).join(''); }
  var redraws = [], timer;
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { redraws.forEach(function (f) { f(); }); }, 120); });

  // ---------- shared by the first four figures ----------
  var DATA = window.DEMOCRATIZATION_DATA;
  var NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthName(i) { var m = DATA.months[i].split('-'); return NAMES[+m[1] - 1] + ' ' + m[0]; }
  function signed(r, d) { return (r < 0 ? '-' : '+') + Math.abs(r).toFixed(d === undefined ? 2 : d); }
  function ranks(a) { // average ranks for ties
    var o = a.map(function (v, i) { return [v, i]; }).sort(function (x, y) { return x[0] - y[0]; }), r = [];
    for (var i = 0; i < o.length;) { var j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (var k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; }
    return r;
  }
  function spearman(x, y) {
    x = ranks(x); y = ranks(y);
    var n = x.length, m = (n - 1) / 2, a = 0, b = 0, c = 0;
    for (var i = 0; i < n; i++) { a += (x[i] - m) * (y[i] - m); b += Math.pow(x[i] - m, 2); c += Math.pow(y[i] - m, 2); }
    return a / Math.sqrt(b * c);
  }

  // ---------- the map that flipped ----------
  var SHADES = ['#ececec', '#c4c4c4', '#8f8f8f', '#555', '#000'];
  function flip() {
    var root = document.getElementById('flip');
    if (!root || !DATA) return;
    var canvas = $(root, 'canvas'), steps = $$(root, '.step'), month = 0, use = false, paths = {};
    Object.keys(DATA.shapes).forEach(function (iso) {
      var p = new Path2D();
      DATA.shapes[iso].forEach(function (r) {
        var x = 0, y = 0;
        for (var i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p[i ? 'lineTo' : 'moveTo'](x / 2, y / 2); }
        p.closePath();
      });
      paths[iso] = p;
    });
    function shades(m, col) { // fifths of the ranking, averaged over up to three months
      var have = [];
      DATA.countries.forEach(function (c) {
        var v = [m - 1, m, m + 1].map(function (i) { return c[col][i]; }).filter(function (x) { return x !== null && x !== undefined; });
        if (v.length) have.push([c[0], v.reduce(function (a, b) { return a + b; }, 0) / v.length]);
      });
      have.sort(function (a, b) { return a[1] - b[1]; });
      var out = {};
      have.forEach(function (h, i) { out[h[0]] = SHADES[Math.floor(i / have.length * 5)]; });
      return out;
    }
    function draw() {
      var phone = window.innerWidth <= 800, w0 = canvas.clientWidth, k = (w0 - 16) / 1000;
      var mapH = 455 * k, small = w0 < 460, lineH = phone ? 120 : 170;
      var S = fit(canvas, Math.round(34 + mapH + 26 + lineH)), ctx = S.ctx, w = S.w, h = S.h, m = Math.round(month);
      var fill = shades(m, use ? 4 : 3);
      text(ctx, use ? 'Claude use per person' : 'Work beyond a person', 10, 23, small ? 16 : 20);
      text(ctx, monthName(m), w - 10, 23, small ? 18 : 24, 'right');
      ctx.save(); ctx.translate(8, 34); ctx.scale(k, k); ctx.lineWidth = .5 / k; ctx.strokeStyle = '#fff';
      Object.keys(paths).forEach(function (iso) {
        if (fill[iso]) { ctx.fillStyle = fill[iso]; ctx.fill(paths[iso]); ctx.strokeStyle = '#fff'; ctx.stroke(paths[iso]); }
        else { ctx.strokeStyle = '#ccc'; ctx.stroke(paths[iso]); }
      });
      ctx.restore();
      // key
      var ky = 34 + mapH + 6, kx = 10;
      text(ctx, 'least', kx, ky + 10, 14, 'left', '#555');
      SHADES.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(kx + 34 + i * 16, ky, 14, 11); });
      text(ctx, small ? 'most' : 'most. Outline only: no data', kx + 118, ky + 10, 14, 'left', '#555');
      // link with income
      var x0 = 40, x1 = w - 12, y1 = h - lineH + 24, y0 = h - 12, n = DATA.months.length;
      function X(i) { return x0 + i / (n - 1) * (x1 - x0); }
      function Y(r) { return y1 + (1 - r) / 2 * (y0 - y1); }
      text(ctx, small ? 'link with income (+1 to -1)' : 'link with income per person (rank correlation, +1 to -1)', x0, y1 - 8, 15, 'left', '#555');
      [1, 0, -1].forEach(function (v) {
        ctx.strokeStyle = v ? '#ddd' : '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, Math.round(Y(v)) + .5); ctx.lineTo(x1, Math.round(Y(v)) + .5); ctx.stroke();
        text(ctx, v > 0 ? '+1' : String(v), x0 - 6, Y(v) + 5, 14, 'right', '#555');
      });
      function series(a, upto, dash, width) {
        ctx.strokeStyle = '#000'; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
        for (var i = 0; i <= upto; i++) ctx[i ? 'lineTo' : 'moveTo'](X(i), Y(a[i]));
        ctx.stroke(); ctx.setLineDash([]);
      }
      var b = DATA.rho.beyond_pct, u = DATA.rho.usage_index;
      series(b, m, [], 2);
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(X(m), Y(b[m]), 4, 0, 7); ctx.fill();
      text(ctx, signed(b[m]), X(m) + (m > n - 5 ? -2 : 8), Y(b[m]) + (b[m] > 0 ? -7 : 18), 17, m > n - 5 ? 'right' : 'left');
      if (use) {
        series(u, n - 1, [6, 4], 2);
        text(ctx, 'how much', X(n - 1), Y(u[n - 1]) + 16, 15, 'right');
        text(ctx, 'how deep', X(3), Y(0) + 15, 15, 'left');
      }
    }
    function onScroll() {
      var line = window.innerHeight * (window.innerWidth <= 800 ? .72 : .55), n = 0, r;
      steps.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) n = i; });
      r = steps[n].getBoundingClientRect();
      var t = Math.max(0, Math.min(1, (line - r.top) / r.height * 1.15));
      var a = +steps[n].getAttribute('data-from'), z = +steps[n].getAttribute('data-to');
      var next = a + (z - a) * t, u = steps[n].hasAttribute('data-use');
      steps.forEach(function (s, i) { s.classList.toggle('is-on', i === n); });
      if (Math.round(next) !== Math.round(month) || u !== use) { month = next; use = u; draw(); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    redraws.push(draw); draw(); onScroll();
  }

  // ---------- every country, month by month ----------
  function explore() {
    var root = document.getElementById('toy-explore');
    if (!root || !DATA) return;
    var canvas = $(root, 'canvas'), slider = $(root, 'input'), sel = $(root, 'select'), out = $(root, '.out');
    var seg = $$(root, '.seg button'), play = $(root, '[data-act=play]'), col = 3, dots = [], timer2 = 0;
    var list = DATA.countries.filter(function (c) { return c[2]; });
    sel.innerHTML = list.slice().sort(function (a, b) { return a[1].localeCompare(b[1]); }).map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('');
    sel.value = 'NGA';
    function draw() {
      var m = +slider.value, w0 = canvas.clientWidth, small = w0 < 460, S = fit(canvas, small ? 300 : 380), ctx = S.ctx, w = S.w, h = S.h;
      var pts = list.filter(function (c) { return c[col][m] !== null; });
      var ys = pts.map(function (c) { return c[col][m]; }), max = Math.max.apply(null, ys) * 1.08;
      var step = [.5, 1, 2, 5, 10].filter(function (s) { return max / s <= 6; })[0] || 10;
      var x0 = 42, x1 = w - 14, y0 = h - 44, y1 = 34, L0 = Math.log(1500), L1 = Math.log(160000);
      function X(g) { return x0 + (Math.log(g) - L0) / (L1 - L0) * (x1 - x0); }
      function Y(v) { return y0 - v / max * (y0 - y1); }
      for (var v = 0; v <= max; v += step) {
        ctx.strokeStyle = v ? '#e4e4e4' : '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, Math.round(Y(v)) + .5); ctx.lineTo(x1, Math.round(Y(v)) + .5); ctx.stroke();
        text(ctx, v + (col === 3 ? '%' : ''), x0 - 6, Y(v) + 5, 15, 'right', '#555');
      }
      [2000, 10000, 50000].forEach(function (g) { text(ctx, '$' + g / 1000 + 'k', X(g), y0 + 18, 15, 'center', '#555'); });
      text(ctx, 'income per person ->', x1, h - 8, 15, 'right', '#555');
      text(ctx, col === 3 ? (small ? 'beyond-human share' : 'share of chats judged beyond a person') : (small ? 'use per person (1 = average)' : 'Claude use per person (1 = its fair share)'), 10, 20, small ? 16 : 18);
      text(ctx, monthName(m), w - 10, 20, small ? 16 : 20, 'right');
      dots = pts.map(function (c) { return [X(c[2]), Y(c[col][m]), c]; });
      dots.forEach(function (d) { ctx.fillStyle = '#999'; ctx.fillRect(Math.round(d[0]) - 2, Math.round(d[1]) - 2, 5, 5); });
      var on = dots.filter(function (d) { return d[2][0] === sel.value; })[0], rk = ranks(ys);
      if (on) {
        ctx.fillStyle = '#fff'; ctx.fillRect(on[0] - 7, on[1] - 7, 15, 15); ctx.fillStyle = '#000'; ctx.fillRect(on[0] - 5, on[1] - 5, 11, 11);
        var left = on[0] > w * .6; ctx.font = '18px ' + FONT; ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.textAlign = left ? 'right' : 'left';
        ctx.strokeText(on[2][1], on[0] + (left ? -11 : 11), on[1] + 5); text(ctx, on[2][1], on[0] + (left ? -11 : 11), on[1] + 5, 18, left ? 'right' : 'left');
      }
      var rho = spearman(pts.map(function (c) { return c[2]; }), ys);
      canvas.setAttribute('data-rho', rho.toFixed(4));
      outputs(out, [
        [on ? on[2][1] : 'this country', on ? (col === 3 ? on[2][3][m].toFixed(1) + '%' : on[2][4][m].toFixed(2) + 'x') : 'no data'],
        ['rank', on ? Math.round(pts.length - rk[pts.indexOf(on[2])]) + ' of ' + pts.length : '-'],
        ['link with income', signed(rho)]]);
    }
    function pick(e) {
      var b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, bd = 900;
      dots.forEach(function (d) { var q = Math.pow(d[0] - x, 2) + Math.pow(d[1] - y, 2); if (q < bd) { bd = q; best = d; } });
      if (best && best[2][0] !== sel.value) { sel.value = best[2][0]; draw(); }
    }
    function stop() { clearInterval(timer2); timer2 = 0; play.textContent = 'play'; }
    canvas.addEventListener('pointermove', pick); canvas.addEventListener('pointerdown', pick);
    sel.addEventListener('change', draw);
    slider.addEventListener('input', function () { stop(); draw(); });
    seg.forEach(function (b) { b.addEventListener('click', function () { col = +b.getAttribute('data-v'); press(seg, b); draw(); }); });
    play.addEventListener('click', function () {
      if (timer2) { stop(); return; }
      if (+slider.value >= +slider.max) slider.value = 0;
      play.textContent = 'pause'; draw();
      timer2 = setInterval(function () { slider.value = +slider.value + 1; draw(); if (+slider.value >= +slider.max) stop(); }, 260);
    });
    redraws.push(draw); draw();
  }

  // ---------- apps came first ----------
  function apps() {
    var root = document.getElementById('toy-apps');
    if (!root || !DATA) return;
    var cs = $$(root, 'canvas'), out = $(root, '.out'), at = 17, KEYS = ['Lower-income', 'Middle', 'Higher-income'];
    var geo = [];
    function panel(k) {
      var S = fit(cs[k], 260), ctx = S.ctx, w = S.w, h = S.h, max = k ? 20 : 8, tick = k ? 5 : 2;
      var x0 = 34, x1 = w - 10, y0 = h - 26, y1 = 32, n = DATA.months.length; geo[k] = [x0, x1];
      function X(i) { return x0 + i / (n - 1) * (x1 - x0); }
      function Y(v) { return y0 - v / max * (y0 - y1); }
      text(ctx, k ? '% beyond a person' : '% building an app or website', 8, 18, 17);
      for (var v = 0; v <= max; v += tick) {
        ctx.strokeStyle = v ? '#e4e4e4' : '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, Math.round(Y(v)) + .5); ctx.lineTo(x1, Math.round(Y(v)) + .5); ctx.stroke();
        text(ctx, v, x0 - 6, Y(v) + 5, 14, 'right', '#555');
      }
      [2, 14, 26].forEach(function (i) { text(ctx, monthName(i), X(i), h - 8, 14, 'center', '#555'); });
      ctx.strokeStyle = '#999'; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(X(at), y1); ctx.lineTo(X(at), y0); ctx.stroke(); ctx.setLineDash([]);
      KEYS.forEach(function (key, j) {
        ctx.strokeStyle = j === 1 ? '#999' : '#000'; ctx.lineWidth = j === 0 ? 3 : 2; ctx.setLineDash(j === 2 ? [5, 4] : []);
        ctx.beginPath(); DATA.thirds[key][k].forEach(function (v, i) { ctx[i ? 'lineTo' : 'moveTo'](X(i), Y(v)); }); ctx.stroke(); ctx.setLineDash([]);
      });
    }
    function draw() {
      panel(0); panel(1);
      outputs(out, [['month', monthName(at)]].concat(KEYS.map(function (key) {
        return [key.toLowerCase().replace('middle', 'middle-income'), DATA.thirds[key][0][at].toFixed(1) + '% / ' + DATA.thirds[key][1][at].toFixed(1) + '%'];
      })));
    }
    cs.forEach(function (c, k) {
      function move(e) {
        var b = c.getBoundingClientRect(), i = Math.round((e.clientX - b.left - geo[k][0]) / (geo[k][1] - geo[k][0]) * 30);
        i = Math.max(0, Math.min(30, i)); if (i !== at) { at = i; s.value = i; draw(); }
      }
      c.addEventListener('pointermove', move); c.addEventListener('pointerdown', move);
    });
    var s = $(root, 'input'); s.addEventListener('input', function () { at = +s.value; draw(); });
    redraws.push(draw); draw();
  }

  // ---------- try to break it ----------
  // [label, estimate, 95% low, 95% high, countries, comment]
  var CHECKS = [
    ['change nothing', -.6746, -.7767, -.5358, 116, 'The main result, May to October 2026.'],
    ['drop all coding chats', -.6271, -.7507, -.4664, 95, 'Not just programmers.'],
    ['rich countries only', -.4645, -.6819, -.2155, 50, 'It holds inside the rich world.'],
    ['everyone else only', -.3697, -.5688, -.1283, 66, 'Weaker, but it holds here too.'],
    ['drop Europe and Central Asia', -.4199, -.5987, -.1943, 73, 'The region that matters most. It still holds.'],
    ['drop Sub-Saharan Africa', -.6402, -.7582, -.4922, 97, 'Not just an African story.'],
    ['drop South Asia', -.6852, -.791, -.5503, 112, 'Not just India and its neighbors.'],
    ['account for app building', -.1335, -.3291, .0555, 116, 'This one breaks it. The range now includes zero.']
  ];
  function breakit() {
    var root = document.getElementById('toy-break');
    if (!root) return;
    var canvas = $(root, 'canvas'), out = $(root, '.out'), say = $(root, '.verdict'), box = $(root, '.seg'), pick = 0;
    box.innerHTML = CHECKS.map(function (c, i) { return '<button type="button" aria-pressed="' + !i + '">' + c[0] + '</button>'; }).join('');
    var bs = $$(box, 'button');
    function draw() {
      var S = fit(canvas, 104), ctx = S.ctx, w = S.w, c = CHECKS[pick], small = w < 460;
      function X(r) { return 16 + (r + 1) / 1.4 * (w - 32); }
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(-1), 70.5); ctx.lineTo(X(.4), 70.5); ctx.stroke();
      ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(0), 12); ctx.lineTo(X(0), 70); ctx.stroke(); ctx.setLineDash([]);
      [-1, -.5, 0].forEach(function (v) { text(ctx, String(v), X(v), 88, 15, v === -1 ? 'left' : 'center', '#555'); });
      text(ctx, small ? 'no link' : 'no link with income', X(0) + 6, 24, 14, 'left', '#555');
      ctx.fillStyle = '#ccc'; ctx.fillRect(X(CHECKS[0][1]) - 1, 30, 2, 40);
      ctx.fillStyle = '#000'; ctx.fillRect(X(c[2]), 47, X(c[3]) - X(c[2]), 4);
      ctx.fillRect(X(c[1]) - 6, 43, 12, 12);
      outputs(out, [['link with income', signed(c[1])], ['95% range', signed(c[2]) + ' to ' + signed(c[3])], ['countries', c[4]]]);
      say.textContent = c[5];
    }
    bs.forEach(function (b, i) { b.addEventListener('click', function () { pick = i; press(bs, b); draw(); }); });
    redraws.push(draw); draw();
  }

  // ---------- the access story ----------
  var GAP = [['H2 2025', 24.7, 14.1], ['Q1 2026', 27.5, 15.4], ['Q2 2026', 28.8, 16.2]]; // Microsoft, % of people 15 to 64
  var PEOPLE = [ // [left label, left %, right label, right %, caption]
    ['high-income countries', 100, 'low-income countries', 100, 'Two groups of 100 people'],
    ['high-income countries', 93, 'low-income countries', 32, 'Filled: uses the internet (ITU, 2026)'],
    ['Global North', 28.8, 'Global South', 16.2, 'Filled: used generative AI (Microsoft, Q2 2026)']
  ];
  function scrolly() {
    var root = document.getElementById('access');
    if (!root) return;
    var canvas = $(root, 'canvas'), steps = $$(root, '.step'), scene = 0;
    var l = 100, r = 100, raf = 0;

    function grid(ctx, x, y, size, value, label) {
      var gap = 3, cell = (size - gap * 9) / 10;
      for (var i = 0; i < 100; i++) {
        var cx = x + (i % 10) * (cell + gap), cy = y + Math.floor(i / 10) * (cell + gap);
        ctx.strokeStyle = '#999'; ctx.lineWidth = 1; ctx.strokeRect(cx + .5, cy + .5, cell - 1, cell - 1);
        var f = Math.max(0, Math.min(1, value - i));
        if (f > 0) { ctx.fillStyle = '#000'; ctx.fillRect(cx, cy + cell * (1 - f), cell, cell * f); }
      }
      text(ctx, label, x, y - 10, size < 170 ? 15 : 20);
      text(ctx, scene === 0 ? '100' : String(Math.round(value * 10) / 10) + '%', x, y + size + 34, 34);
    }
    function lines(ctx, w, h) {
      var x0 = 44, x1 = w - (w < 460 ? 92 : 130), y0 = h - 44, y1 = 58, max = 35;
      function X(i) { return x0 + 20 + i / 2 * (x1 - x0 - 20); }
      function Y(v) { return y0 - v / max * (y0 - y1); }
      [0, 10, 20, 30].forEach(function (v) {
        ctx.strokeStyle = v ? '#ddd' : '#000'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, Y(v) + .5); ctx.lineTo(x1, Y(v) + .5); ctx.stroke();
        text(ctx, v + '%', x0 - 8, Y(v) + 5, 16, 'right', '#555');
      });
      GAP.forEach(function (g, i) {
        text(ctx, g[0], X(i), y0 + 22, 16, i === 2 ? 'right' : 'center', '#555');
        ctx.strokeStyle = '#999'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(i), Y(g[1])); ctx.lineTo(X(i), Y(g[2])); ctx.stroke(); ctx.setLineDash([]);
        var mid = (Y(g[1]) + Y(g[2])) / 2 + 5, gap = (g[1] - g[2]).toFixed(1) + (w < 460 ? '' : ' points');
        text(ctx, gap, X(i) + (i === 2 ? -8 : 8), mid, 18, i === 2 ? 'right' : 'left');
      });
      [[1, 'Global North', false], [2, 'Global South', true]].forEach(function (s) {
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.setLineDash(s[2] ? [7, 4] : []);
        ctx.beginPath(); GAP.forEach(function (g, i) { ctx[i ? 'lineTo' : 'moveTo'](X(i), Y(g[s[0]])); }); ctx.stroke(); ctx.setLineDash([]);
        GAP.forEach(function (g, i) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(X(i), Y(g[s[0]]), 4, 0, 7); ctx.fill(); });
        text(ctx, GAP[2][s[0]] + '%', X(2) + 10, Y(GAP[2][s[0]]) + 2, 20);
        text(ctx, s[1], X(2) + 10, Y(GAP[2][s[0]]) + 18, w < 460 ? 14 : 17, 'left', '#555');
      });
      text(ctx, 'People 15 to 64 who used generative AI', 16, 28, w < 460 ? 17 : 21);
    }
    function data(ctx, w, h) {
      var rows = [['world median', 1.2], ['UN target', 2], ['least developed countries', 6.1]];
      text(ctx, w < 460 ? 'Mobile data, % of average income' : 'Basic mobile data, as a share of average income', 16, 28, w < 460 ? 17 : 21);
      var top = 70, rowH = Math.min(90, (h - top - 20) / 3);
      rows.forEach(function (d, i) {
        var y = top + i * rowH, len = d[1] / 7 * (w - 90);
        text(ctx, d[0], 16, y, 18, 'left', '#555');
        ctx.fillStyle = i === 2 ? '#000' : '#999'; ctx.fillRect(16, y + 8, len, 20);
        text(ctx, d[1] + '%', 16 + len + 8, y + 25, 22);
      });
    }
    function draw() {
      var phone = window.innerWidth <= 800;
      var h = phone ? Math.min(330, Math.round(window.innerHeight * .42)) : Math.min(520, window.innerHeight - 130);
      h = Math.min(h, Math.round((canvas.clientWidth - 60) / 2) + 130); // no empty space under the squares
      var S = fit(canvas, h), ctx = S.ctx, w = S.w;
      if (scene === 3) { lines(ctx, w, h); return; }
      if (scene === 4) { data(ctx, w, h); return; }
      var p = PEOPLE[scene], size = Math.min((w - 60) / 2, h - 120), pad = (w - size * 2) / 3;
      text(ctx, p[4], pad, 26, w < 460 ? 15 : 20, 'left', '#555');
      grid(ctx, pad, 66, size, l, p[0]);
      grid(ctx, pad * 2 + size, 66, size, r, p[2]);
    }
    function go(n) {
      if (n === scene) return;
      scene = n;
      steps.forEach(function (s, i) { s.classList.toggle('is-on', i === n); });
      cancelAnimationFrame(raf);
      if (n > 2) { draw(); return; }
      var a = l, b = r, tl = PEOPLE[n][1], tr = PEOPLE[n][3], t0 = 0;
      if (REDUCE) { l = tl; r = tr; draw(); return; }
      raf = requestAnimationFrame(function tick(t) {
        t0 = t0 || t; var k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 3);
        l = a + (tl - a) * e; r = b + (tr - b) * e; draw();
        if (k < 1) raf = requestAnimationFrame(tick);
      });
    }
    function onScroll() {
      var line = window.innerHeight * (window.innerWidth <= 800 ? .72 : .55), n = 0;
      steps.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) n = i; });
      go(n);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    redraws.push(draw); steps[0].classList.add('is-on'); draw(); onScroll();
  }

  // ---------- price as a share of income ----------
  function price() {
    var root = document.getElementById('toy-price');
    if (!root) return;
    var s = $(root, 'input'), out = $(root, '.out');
    function draw() {
      var income = Math.round(50 * Math.pow(100, s.value / 100) / 10) * 10; // $50 to $5,000 a month
      function share(p) { var x = p / income * 100; return (x < 1 ? x.toFixed(1) : Math.round(x)) + '%'; }
      $(root, '[data-show=income]').textContent = '$' + income.toLocaleString('en-US') + ' a month';
      outputs(out, [['$8 plan', share(8) + ' of income'], ['$20 plan', share(20) + ' of income'],
        ['same bite on $5,000 a month', '$' + Math.round(20 / income * 5000).toLocaleString('en-US') + ' a month']]);
    }
    s.addEventListener('input', draw); draw();
  }

  // ---------- languages ----------
  // Tokens needed for the Universal Declaration of Human Rights, counted for this essay with two OpenAI
  // tokenizers: [language, cl100k_base (2023), o200k_base (2024)]. English: 1975 and 1977.
  var EN = [1975, 1977];
  var LANGS = [['English', 1975, 1977], ['Spanish', 2945, 2467], ['French', 3086, 2602], ['Portuguese', 2998, 2386], ['Arabic', 5260, 2310],
    ['Indonesian', 3753, 2908], ['Swahili', 4084, 3003], ['Hindi', 11174, 3255], ['Bengali', 11803, 3283], ['Zulu', 4094, 3227],
    ['Igbo', 5275, 3505], ['Hausa', 5918, 4330], ['Quechua', 5152, 4627], ['Tamil', 19232, 4953], ['Khmer', 17323, 6528],
    ['Yoruba', 9673, 8387], ['Burmese', 30806, 8492], ['Tigrinya', 15798, 11983]];
  function langs() {
    var root = document.getElementById('toy-langs');
    if (!root) return;
    var list = $(root, '.langs'), out = $(root, '.out'), seg = $$(root, '.seg button'), v = 1, pick = 15;
    list.innerHTML = LANGS.map(function (d, i) { return '<button type="button" data-i="' + i + '"><span>' + d[0] + '</span><i></i><span></span></button>'; }).join('');
    var rows = $$(list, 'button');
    function times(d, k) { return d[k + 1] / EN[k]; }
    function draw() {
      rows.forEach(function (b, i) {
        var x = times(LANGS[i], v);
        b.children[1].style.width = x / 15.6 * 100 + '%';
        b.children[2].textContent = x.toFixed(1) + 'x';
      });
      press(rows, rows[pick]);
      var d = LANGS[pick];
      outputs(out, [[d[0] + ', 2023 tokenizer', times(d, 0).toFixed(1) + 'x English'], [d[0] + ', 2024 tokenizer', times(d, 1).toFixed(1) + 'x English'],
        ['text that fits where 100 pages of English do', Math.round(100 / times(d, v)) + ' pages']]);
    }
    rows.forEach(function (b, i) { b.addEventListener('click', function () { pick = i; draw(); }); });
    seg.forEach(function (b) { b.addEventListener('click', function () { v = +b.getAttribute('data-v'); press(seg, b); draw(); }); });
    draw();
  }

  // ---------- the ledger ----------
  var LEDGER = {
    school: ['In Nigeria, six weeks of after-school English with an AI tutor and a teacher in the room raised scores by about 0.3 standard deviations.<sup><a href="#s9">9</a></sup>',
      'Students who were already ahead gained the most. A tutor that needs a device, a connection and good English helps the schools that have them.',
      'Is there a teacher in the room and a computer that turns on?'],
    clinic: ['In a trial at 16 Nairobi clinics, clinicians with an AI checking their notes made better diagnoses and treatment plans, for about four cents a patient.<sup><a href="#s10">10</a></sup>',
      'The fall in treatment failures was too small to be statistically certain. A tool trained elsewhere can also be confidently wrong about local disease, and a busy clinic has little time to argue.',
      'Does it back up a trained person, or replace one who was never hired?'],
    shop: ['In a Kenyan trial with 640 small business owners, stronger businesses that got an AI adviser on WhatsApp may have done better.<sup><a href="#s11">11</a></sup>',
      'Weaker businesses did worse than if they had never had it. The advice was similar. What differed was which advice people chose to follow.',
      'Can the person tell good advice from advice that only sounds good?'],
    office: ['Only about 4.5% of jobs in developing economies are at high risk of automation, against 14.2% in rich ones, and about 16% could become more productive.<sup><a href="#s12">12</a></sup>',
      'The jobs at risk are the good ones: call centers, data entry, back offices. They were the ladder from farm to middle class, and they are already online.',
      'Do new kinds of work arrive before the old contracts leave?'],
    model: ['Labeling data, translating and testing models is paid work that can be done from anywhere with a connection.',
      'Kenyan workers who labeled violent and abusive text to make ChatGPT safer took home about $1.32 to $2 an hour.<sup><a href="#s13">13</a></sup> The value is booked elsewhere.',
      'Who owns the model, and who sets the wage?']
  };
  function ledger() {
    var root = document.getElementById('toy-ledger');
    if (!root) return;
    var seg = $$(root, '.seg button');
    function show(b) {
      var d = LEDGER[b.getAttribute('data-v')]; press(seg, b);
      $(root, '.help p').innerHTML = d[0]; $(root, '.harm p').innerHTML = d[1]; $(root, '.hinge span').textContent = d[2];
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { show(b); }); });
    show(seg[0]);
  }

  // ---------- 1,000 workers ----------
  // gain / risk: workers per 1,000 whose job AI could improve / replace.
  // Being replaced needs only the employer to be online. Being helped needs the worker to be reached.
  var RAISE = 0.20, LOSS = 0.50; // assumptions: a helped worker earns 20% more, a displaced one loses half
  var PRESETS = {
    low: { gain: 120, risk: 30, online: 32, lang: 60, pay: 50, adopt: 50, keep: 60 },
    avg: { gain: 162, risk: 45, online: 70, lang: 75, pay: 60, adopt: 50, keep: 60 },
    hub: { gain: 200, risk: 120, online: 85, lang: 90, pay: 70, adopt: 60, keep: 60 }
  };
  function country() {
    var root = document.getElementById('toy-country');
    if (!root) return;
    var canvas = $(root, 'canvas'), out = $(root, '.out'), verdict = $(root, '.verdict');
    var seg = $$(root, '.seg button'), inputs = $$(root, 'input'), base = PRESETS.low;
    function draw() {
      var v = {};
      inputs.forEach(function (i) { var k = i.getAttribute('data-k'); v[k] = +i.value; $(root, '[data-show=' + k + ']').textContent = i.value + '%'; });
      var reached = v.online * v.lang * v.pay / 1e6;
      var helped = Math.round(base.gain * reached), lost = Math.round(base.risk * v.adopt / 100), missed = base.gain - helped;
      var gain = helped * RAISE * v.keep / 100 / 10, loss = lost * LOSS / 10, net = gain - loss; // % of total wages
      var cols = canvas.clientWidth < 460 ? 40 : 50, rows = 1000 / cols, cell = canvas.clientWidth / cols;
      var S = fit(canvas, Math.ceil(cell * rows)), ctx = S.ctx;
      for (var i = 0; i < 1000; i++) {
        var x = (i % cols) * cell, y = Math.floor(i / cols) * cell, m = Math.max(1, cell * .14), s = cell - 2 * m;
        if (i < helped) { ctx.fillStyle = '#000'; ctx.fillRect(x + m, y + m, s, s); }
        else if (i < helped + missed) { ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(x + m + .5, y + m + .5, s - 1, s - 1); }
        else if (i >= 1000 - lost) { ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + m, y + m); ctx.lineTo(x + m + s, y + m + s); ctx.moveTo(x + m + s, y + m); ctx.lineTo(x + m, y + m + s); ctx.stroke(); }
        else { ctx.fillStyle = '#ddd'; ctx.fillRect(x + cell / 2 - 1.5, y + cell / 2 - 1.5, 3, 3); }
      }
      function sign(n) { if (Math.abs(n) < .05) return '0.0%'; return (n >= 0 ? '+' : '-') + Math.abs(n).toFixed(1) + '%'; }
      outputs(out, [['helped', helped + ' of ' + base.gain], ['could be helped, not reached', missed], ['displaced', lost + ' of ' + base.risk], ['wages in the country', sign(net)]]);
      verdict.textContent = Math.abs(net) < .15 ? 'About even. Some people are better off, some are worse off, and the average hides both.' :
        net > 0 ? 'The country comes out ahead. The people displaced still do not, unless someone shares the gain.' :
        'Disruption without the dividend. What was lost outweighs what was gained.';
    }
    function load(k) { base = PRESETS[k]; inputs.forEach(function (i) { i.value = base[i.getAttribute('data-k')]; }); draw(); }
    seg.forEach(function (b) { b.addEventListener('click', function () { press(seg, b); load(b.getAttribute('data-v')); }); });
    inputs.forEach(function (i) { i.addEventListener('input', draw); });
    redraws.push(draw); load('low');
  }

  [flip, explore, apps, breakit, scrolly, price, langs, ledger, country].forEach(function (f) { f(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { redraws.forEach(function (f) { f(); }); });
})();
