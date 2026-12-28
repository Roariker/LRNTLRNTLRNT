// Interactive figures for battery-load.html. Station data: js/battery-load-data.js. Everything is black, white and gray.
//   receipt()   the night price before and after the switch, split in two
//   guess()     the reader guesses the night share, then sees the three predictions and the result
//   operator()  set the electricity discount and the service fee, compare what three kinds of driver do
//   robust()    the gap between the two price responses under every check
//   city()      Shenzhen's stations, drawn as you scroll
//   cheaper()   one station and the cheapest rival nearby
//   rings()     what happens to a station when its neighbors get dearer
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
  function line(ctx, x0, y0, x1, y1, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 1; ctx.beginPath();
    ctx.moveTo(Math.round(x0) + .5, Math.round(y0) + .5); ctx.lineTo(Math.round(x1) + .5, Math.round(y1) + .5); ctx.stroke();
  }
  function dot(ctx, x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function press(buttons, on) { buttons.forEach(function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }
  function outputs(el, rows) { el.innerHTML = rows.map(function (r) { return '<div>' + r[0] + '<b>' + r[1] + '</b></div>'; }).join(''); }
  function signed(v, d) { return (v < 0 ? '-' : '+') + Math.abs(v).toFixed(d); }
  function clock(h) { return (h < 10 ? '0' : '') + h + ':00'; }
  var redraws = [], timer;
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { redraws.forEach(function (f) { f(); }); }, 120); });

  // ---------- the two parts of the night price (mean across posts, yuan per kWh) ----------
  var PRICE = [[.78, .43], [.45, .72]];
  function receipt() {
    var root = document.getElementById('toy-receipt'), canvas = $(root, 'canvas'), seg = $$(root, '.seg button'), out = $(root, '.out'), split = true;
    function draw() {
      var S = fit(canvas, 170), ctx = S.ctx, x0 = 62, k = (S.w - x0 - 56) / 1.3;
      PRICE.forEach(function (p, i) {
        var y = 26 + i * 70, total = p[0] + p[1], e = p[0] * k, all = total * k;
        text(ctx, i ? 'after' : 'before', x0 - 8, y + 30, 19, 'right');
        ctx.fillStyle = split ? '#000' : '#888'; ctx.fillRect(x0, y, split ? e : all, 46);
        if (split) {
          ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(x0 + e + .5, y + .5, all - e - 1, 45);
          text(ctx, p[0].toFixed(2), x0 + e / 2, y + 30, 20, 'center', '#fff');
          text(ctx, p[1].toFixed(2), x0 + (e + all) / 2, y + 30, 20, 'center');
        }
        text(ctx, total.toFixed(2), x0 + all + 8, y + 30, 20);
      });
      outputs(out, split ? [['electricity fee', '-0.33'], ['service fee', '+0.29'], ['what you pay', '-0.04']] : [['what you pay', '-0.04']]);
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { split = b.getAttribute('data-v') === 'split'; press(seg, b); draw(); }); });
    redraws.push(draw); draw();
  }

  // ---------- three kinds of driver ----------
  // Change in the night share, in points: share x (1 - share) x response x price change relative to the day.
  // Responses per 1 yuan/kWh are the regression results; .24 and .13 are the real changes at the switch.
  var BASE = .213, OBSERVED = 6.4, REAL_E = .24, REAL_S = .13;
  function predict(cut, rise) {
    var k = 100 * BASE * (1 - BASE);
    return [k * .93 * (cut - rise), k * (1.27 * cut - .89 * rise), k * 1.27 * cut];
  }
  var DRIVERS = ['adds up the bill', 'weighs the two parts differently', 'sees only the electricity fee'];
  var SHORT = ['adds up the bill', 'weighs each part', 'only electricity'];
  var SOURCE = [1.7, 3.1, 5.0]; // the analysis's own rounding for the real switch

  function guess() {
    var root = document.getElementById('toy-guess'), canvas = $(root, 'canvas'), slider = $(root, 'input'), show = $(root, '[data-act]'), val = $(root, '[data-show]'), verdict = $(root, '.verdict'), open = false;
    function draw() {
      var g = +slider.value, small = canvas.clientWidth < 460, S = fit(canvas, open ? 262 : 96), ctx = S.ctx, x0 = 14, x1 = S.w - 14;
      function X(v) { return x0 + (v - 10) / 30 * (x1 - x0); }
      val.textContent = g.toFixed(1) + '%';
      var rows = [['before the switch', 21.3, '#888'], ['your guess', g, '#fff']];
      if (open) rows = rows.concat(SOURCE.map(function (v, i) { return [(small ? SHORT : DRIVERS)[i], 21.3 + v, '#bbb']; }), [['what happened', 21.3 + OBSERVED, '#000']]);
      var foot = S.h - 24;
      [10, 20, 30, 40].forEach(function (v) { line(ctx, X(v), 4, X(v), foot, '#e4e4e4'); text(ctx, v + '%', X(v), S.h - 7, 15, v === 10 ? 'left' : v === 40 ? 'right' : 'center', '#555'); });
      line(ctx, X(21.3), 4, X(21.3), foot, '#888');
      rows.forEach(function (r, i) {
        var y = 20 + i * 36, right = X(r[1]) < S.w * .5;
        dot(ctx, X(r[1]), y, 7, r[2], '#000');
        text(ctx, r[0] + ' ' + r[1].toFixed(1), X(r[1]) + (right ? 13 : -13), y + 5, small ? 15 : 18, right ? 'left' : 'right');
      });
    }
    slider.addEventListener('input', draw);
    show.addEventListener('click', function () {
      open = true; show.hidden = true;
      var d = +slider.value - (21.3 + OBSERVED);
      verdict.textContent = (Math.abs(d) < 1.5 ? 'You were close. ' : d < 0 ? 'You guessed low. ' : 'You guessed high. ') + 'The night share rose 6.4 points, almost four times what the change in the total price predicts.';
      draw();
    });
    redraws.push(draw); draw();
  }

  function operator() {
    var root = document.getElementById('toy-operator'), canvas = $(root, 'canvas'), cut = $(root, '[data-k=cut]'), rise = $(root, '[data-k=rise]'), out = $(root, '.out'), reset = $(root, '[data-act]');
    function draw() {
      var c = +cut.value / 100, r = +rise.value / 100, p = predict(c, r), small = canvas.clientWidth < 460;
      $(root, '[data-show=cut]').textContent = '-' + c.toFixed(2); $(root, '[data-show=rise]').textContent = '+' + r.toFixed(2);
      var S = fit(canvas, 190), ctx = S.ctx, x0 = 12, x1 = S.w - 46;
      function X(v) { return x0 + (v + 6.5) / 16 * (x1 - x0); }
      (small ? SHORT : DRIVERS).forEach(function (d, i) {
        var y = 26 + i * 54, a = X(0), b = X(p[i]);
        text(ctx, d, X(0) + 4, y - 5, small ? 16 : 18);
        ctx.fillStyle = ['#bbb', '#777', '#000'][i]; ctx.fillRect(Math.min(a, b), y, Math.max(1, Math.abs(b - a)), 20);
        text(ctx, signed(p[i], 1), p[i] < 0 ? b - 6 : b + 6, y + 16, 19, p[i] < 0 ? 'right' : 'left');
      });
      line(ctx, X(0), 6, X(0), 170, '#000');
      text(ctx, 'change in the night share, percentage points', x0, 186, 15, 'left', '#555');
      outputs(out, [['driver saves', (c - r < 0 ? '-' : '') + Math.abs(c - r).toFixed(2) + ' yuan/kWh'], ['station takes back', c ? Math.round(r / c * 100) + '%' : 'n/a']]);
    }
    [cut, rise].forEach(function (s) { s.addEventListener('input', draw); });
    reset.addEventListener('click', function () { cut.value = REAL_E * 100; rise.value = REAL_S * 100; draw(); });
    redraws.push(draw); draw();
  }

  // ---------- every check: extra response to the electricity fee, and its t value ----------
  var CHECKS = [
    ['main result', .38, 5.4, 'Everything in: 92 posts, two years, 1.57 million post-hours. Drivers respond more to the electricity fee.'],
    ['only the months of the switch', .47, 6.6, 'May to October 2020, when most posts changed over. The gap is larger.'],
    ['without the first covid months', .52, 7.9, 'January to May 2020 removed, when some service fees were close to zero. The gap is larger still.'],
    ['a separate trend for every post', .11, 1.6, 'The hardest test for charging sessions: compare each post only with itself in the same month. The gap shrinks, and can\'t be told apart from zero.'],
    ['energy sold', .32, 4.5, 'Counting kilowatt-hours instead of sessions. Same story.'],
    ['energy sold, separate trends', .22, 2.3, 'The hardest test again, on kilowatt-hours. Smaller, but it survives.'],
    ['drivers who never got a coupon', .33, 2.7, 'Coupons mostly cut the service fee, so they could fake this result. Without anyone who ever got one, the gap in sessions is still there.'],
    ['no coupons, energy sold', .12, 1.0, 'The same people, counting kilowatt-hours. Here the gap can\'t be told apart from zero.']
  ];
  function robust() {
    var root = document.getElementById('toy-robust'), canvas = $(root, 'canvas'), sel = $(root, 'select'), verdict = $(root, '.verdict');
    sel.innerHTML = CHECKS.map(function (c, i) { return '<option value="' + i + '">' + c[0] + '</option>'; }).join('');
    function draw() {
      var on = +sel.value, small = canvas.clientWidth < 460, S = fit(canvas, CHECKS.length * 36 + 34), ctx = S.ctx, x0 = small ? 12 : 250, x1 = S.w - 14, foot = S.h - 28;
      function X(v) { return x0 + (v + .15) / .95 * (x1 - x0); }
      [0, .2, .4, .6].forEach(function (v) { line(ctx, X(v), 4, X(v), foot, v ? '#e4e4e4' : '#000'); text(ctx, v ? '+' + v : '0', X(v), S.h - 9, 15, 'center', '#555'); });
      CHECKS.forEach(function (c, i) {
        var y = 22 + i * 36, half = 1.96 * c[1] / c[2], clear = c[2] > 1.96, color = i === on ? '#000' : '#999', yy = small ? y + 6 : y;
        if (i === on) { ctx.fillStyle = '#eee'; ctx.globalCompositeOperation = 'multiply'; ctx.fillRect(0, y - 17, S.w, 35); ctx.globalCompositeOperation = 'source-over'; }
        text(ctx, c[0], small ? X(0) + 5 : x0 - 12, small ? y - 4 : y + 6, small ? 15 : 18, small ? 'left' : 'right', i === on ? '#000' : '#555');
        line(ctx, X(c[1] - half), yy, X(c[1] + half), yy, color, 2);
        dot(ctx, X(c[1]), yy, 5, clear ? color : '#fff', color);
      });
      verdict.textContent = CHECKS[on][3];
    }
    canvas.addEventListener('click', function (e) { var i = Math.floor((e.clientY - canvas.getBoundingClientRect().top - 4) / 36); if (CHECKS[i]) { sel.value = i; draw(); } });
    sel.addEventListener('change', draw); redraws.push(draw); draw();
  }

  // ---------- Shenzhen ----------
  var DATA = window.BATTERY_LOAD_DATA, KX = Math.cos(22.6 * Math.PI / 180), SHADES = ['#e2e2e2', '#bdbdbd', '#8a8a8a', '#4d4d4d', '#000'], ST = [];
  if (DATA) ST = DATA.stations.map(function (s) { // positions in km
    return { x: s[0] / 1e4 * KX * 111.32, y: s[1] / 1e4 * 111.32, piles: s[2], e: DATA.schedules[s[3]] || null, s: DATA.schedules[s[4]] || null,
      occ: s[5] && s[5].match(/../g).map(Number), gap: s[6] };
  });
  var PRICED = ST.filter(function (s) { return s.e && s.s; });
  function total(s, h) { return (s.e[h] + s.s[h]) / 100; }
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  function band(v, limits) { var i = 0; while (i < limits.length && v >= limits[i]) i++; return i; }
  var NIGHT = [0, 1, 2, 3, 4, 5, 6, 7], PEAK = [10, 11, 14, 15, 16, 17, 18];
  function at(a, hours) { return mean(hours.map(function (h) { return a[h]; })); }
  // stations whose electricity is at least 0.10 cheaper at night than at the peak
  var TIMED = PRICED.filter(function (s) { return at(s.e, PEAK) - at(s.e, NIGHT) > 10; });
  var VIEWS = [
    { title: 'Public charging stations' },
    { title: 'Posted price at noon', limits: [1.4, 1.6, 1.8, 2], names: ['under 1.4', '1.4', '1.6', '1.8', '2 or more'], value: function (s) { return s.e && s.s ? total(s, 12) : null; }, foot: 'stations by price, yuan per kWh', lo: .9, step: .1, bins: 15, tick: 5 },
    { title: 'Cheaper within 1 km', limits: [.01, .1, .3, .5], names: ['no', '0.01', '0.10', '0.30', '0.50 or more'], value: function (s) { return s.gap === null ? null : s.gap / 100; }, foot: 'stations by gap to the cheapest nearby, yuan per kWh', lo: 0, step: .1, bins: 11, tick: 5 },
    { title: 'Piles in use', limits: [10, 20, 35, 50], names: ['under 10%', '10', '20', '35', '50% or more'], value: function (s, h) { return s.occ ? s.occ[h] : null; } }
  ];
  function city() {
    var root = document.getElementById('city');
    if (!root || !DATA) return;
    var canvas = $(root, 'canvas'), steps = $$(root, '.step'), view = 0, hour = 0;
    var xs = ST.map(function (s) { return s.x; }), ys = ST.map(function (s) { return s.y; });
    var L = Math.min.apply(null, xs), R = Math.max.apply(null, xs), B = Math.min.apply(null, ys), T = Math.max.apply(null, ys);
    var means = [0, 1].map(function (k) { return hoursOf(function (h) { return mean(TIMED.map(function (s) { return (k ? s.s : s.e)[h] / 100; })); }); });
    function hoursOf(f) { var a = []; for (var h = 0; h < 24; h++) a.push(f(h)); return a; }
    function draw() {
      var V = VIEWS[view], w0 = canvas.clientWidth, small = w0 < 460, k = (w0 - 28) / (R - L), mapH = (T - B) * k, footH = small ? 128 : 165;
      var S = fit(canvas, Math.round(40 + mapH + 44 + footH)), ctx = S.ctx, w = S.w, h = S.h, limits = V.limits;
      text(ctx, V.title, 10, 24, small ? 18 : 22);
      if (view === 3) text(ctx, clock(hour), w - 10, 24, small ? 20 : 26, 'right');
      ST.map(function (s) { var v = limits ? V.value(s, hour) : 0; return [s, v === null ? -1 : limits ? band(v, limits) : 4]; })
        .sort(function (a, b) { return a[1] - b[1]; }).forEach(function (p) {
          var r = Math.max(1.3, Math.sqrt(p[0].piles) * w / 1700), x = 14 + (p[0].x - L) * k, y = 40 + (T - p[0].y) * k;
          if (p[1] < 0) { ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
          else dot(ctx, x, y, r, SHADES[p[1]], limits || small ? null : '#fff');
        });
      var by = 40 + mapH + 4;
      line(ctx, 14, by + 14, 14 + 10 * k, by + 14, '#000', 2); text(ctx, '10 km', 14, by + 9, 15, 'left', '#555');
      if (limits) {
        var x = w - 10;
        for (var i = 4; i >= 0; i--) {
          text(ctx, V.names[i], x, by + 14, small ? 13 : 15, 'right', '#555'); x -= ctx.measureText(V.names[i]).width + 14;
          ctx.fillStyle = SHADES[i]; ctx.fillRect(x, by + 4, 11, 11); x -= small ? 6 : 10;
        }
      }
      var y1 = h - footH + 34, y0 = h - 22, x0 = 34, x1 = w - 12;
      if (view === 0) {
        text(ctx, '1,682 stations', 14, y1 + 26, small ? 28 : 40); text(ctx, '24,798 piles. A bigger dot has more.', 14, y1 + 54, small ? 17 : 20, 'left', '#555');
      } else if (view < 3) {
        var bins = [], bw = (x1 - x0) / V.bins, j;
        for (j = 0; j < V.bins; j++) bins.push(0);
        ST.forEach(function (s) { var v = V.value(s); if (v !== null) bins[Math.max(0, Math.min(V.bins - 1, Math.floor((v - V.lo) / V.step + 1e-6)))]++; });
        var max = Math.max.apply(null, bins);
        text(ctx, small ? V.foot.replace(' per ', '/').replace('the cheapest nearby', 'cheapest') : V.foot, 14, y1 - 12, small ? 15 : 17, 'left', '#555');
        bins.forEach(function (n, b) {
          var bh = n / max * (y0 - y1 - 14), left = V.lo + b * V.step;
          ctx.fillStyle = SHADES[band(left + V.step / 2, limits)]; ctx.fillRect(x0 + b * bw + 1, y0 - bh, bw - 2, bh);
          if (n) text(ctx, n, x0 + (b + .5) * bw, y0 - bh - 3, small ? 12 : 15, 'center');
          if (!small || b % 2 === 0) text(ctx, (view === 1 && !b ? '<' : '') + (view === 1 && !b ? '1.0' : left.toFixed(1)) + (b === V.bins - 1 ? '+' : ''), x0 + (b + .5) * bw, h - 6, small ? 12 : 14, 'center', '#555');
        });
        line(ctx, x0, y0, x1, y0, '#000');
      } else {
        var Y = function (v) { return y0 - v / 1.8 * (y0 - y1); }, X = function (i) { return x0 + i / 23 * (x1 - x0); };
        text(ctx, small ? 'where night power is cheaper, yuan/kWh' : 'average price where electricity is cheaper at night, yuan per kWh', 14, y1 - 12, small ? 15 : 17, 'left', '#555');
        [0, .5, 1, 1.5].forEach(function (v) { line(ctx, x0, Y(v), x1, Y(v), v ? '#e4e4e4' : '#000'); text(ctx, v, x0 - 6, Y(v) + 5, 14, 'right', '#555'); });
        [0, 6, 12, 18, 23].forEach(function (i) { text(ctx, clock(i), X(i), h - 6, 14, i ? i === 23 ? 'right' : 'center' : 'left', '#555'); });
        line(ctx, X(hour), y1, X(hour), y0, '#999');
        [[means[0], [], 2.5, 'electricity'], [means[1], [6, 4], 2, 'service'], [hoursOf(function (i) { return means[0][i] + means[1][i]; }), [], 1, 'total']].forEach(function (l) {
          ctx.strokeStyle = '#000'; ctx.lineWidth = l[2]; ctx.setLineDash(l[1]); ctx.beginPath();
          l[0].forEach(function (v, i) { ctx[i ? 'lineTo' : 'moveTo'](X(i), Y(v)); }); ctx.stroke(); ctx.setLineDash([]);
          text(ctx, l[3], X(3), Y(l[0][3]) + (l[3] === 'total' ? -5 : l[3] === 'service' ? 14 : -6), small ? 14 : 16, 'center');
        });
      }
    }
    function onScroll() {
      var mark = window.innerHeight * (window.innerWidth <= 800 ? .72 : .55), n = 0;
      steps.forEach(function (s, i) { if (s.getBoundingClientRect().top < mark) n = i; });
      var r = steps[n].getBoundingClientRect(), t = Math.max(0, Math.min(1, (mark - r.top) / r.height * 1.15)), next = n === 3 ? Math.round(t * 23) : 0;
      steps.forEach(function (s, i) { s.classList.toggle('is-on', i === n); });
      if (n !== view || next !== hour) { view = n; hour = next; draw(); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    redraws.push(draw); draw(); onScroll();
  }

  // ---------- one station and its neighbors ----------
  function cheaper() {
    var root = document.getElementById('toy-cheaper');
    if (!root || !DATA) return;
    var canvas = $(root, 'canvas'), kwh = $(root, '[data-k=kwh]'), hr = $(root, '[data-k=hour]'), seg = $$(root, '.seg button'), out = $(root, '.out'), reach = 1, me, hits = [];
    function km(a, b) { return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2)); }
    var usable = PRICED.filter(function (s) { return s.piles >= 4 && PRICED.filter(function (o) { return o !== s && km(o, s) <= 1; }).length > 5; });
    me = usable.filter(function (s) { return s.gap >= 24 && s.gap <= 28; })[0] || usable[0];
    function draw() {
      var h = +hr.value, view = reach * 1.12, size = Math.min(canvas.clientWidth, 420), S = fit(canvas, size), ctx = S.ctx, cx = S.w / 2, cy = size / 2, k = (size / 2 - 8) / view, small = S.w < 460;
      $(root, '[data-show=kwh]').textContent = kwh.value + ' kWh'; $(root, '[data-show=hour]').textContent = clock(h);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = '#999'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, reach * k, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      var best = null, mine = total(me, h); hits = [];
      PRICED.forEach(function (s) {
        var x = cx + (s.x - me.x) * k, y = cy - (s.y - me.y) * k;
        if (s === me || x < -5 || x > S.w + 5 || y < -5 || y > size + 5) return;
        var d = km(s, me), c = total(s, h) < mine - .01;
        if (d <= reach && c && (!best || total(s, h) < total(best, h) || (total(s, h) === total(best, h) && d < km(best, me)))) best = s;
        hits.push([x, y, s, c, d]);
      });
      hits.forEach(function (p) { dot(ctx, p[0], p[1], 5, p[4] > reach ? '#eee' : p[3] ? '#000' : '#fff', p[4] > reach ? '#ccc' : '#000'); });
      if (best) {
        var bx = cx + (best.x - me.x) * k, by = cy - (best.y - me.y) * k;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
        dot(ctx, bx, by, 9, '#000');
      }
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 9, cy - 9, 18, 18); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(cx - 8, cy - 8, 16, 16);
      function tag(s, x, y) {
        ctx.font = (small ? 17 : 19) + 'px ' + FONT; var tw = ctx.measureText(s).width, tx = Math.max(4, Math.min(S.w - tw - 12, x - tw / 2 - 4)); y = y < 34 ? y + 40 : y;
        ctx.fillStyle = '#fff'; ctx.fillRect(tx, y - 30, tw + 8, 19); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(tx + .5, y - 29.5, tw + 7, 18); text(ctx, s, tx + 4, y - 15, small ? 17 : 19);
      }
      var flip = best && best.y > me.y;
      if (best) tag(total(best, h).toFixed(2), bx, flip ? by : by + 41);
      tag('you: ' + mine.toFixed(2), cx, flip ? cy + 41 : cy);
      var save = best ? mine - total(best, h) : 0, d = best ? km(best, me) : 0;
      outputs(out, best ? [['you would save', (save * kwh.value).toFixed(1) + ' yuan'], ['off the price', Math.round(save / mine * 100) + '%'], ['straight-line distance', d < .05 ? 'same spot' : d.toFixed(1) + ' km']]
        : [['you would save', 'nothing'], ['nearby', 'you are at the cheapest']]);
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { reach = +b.getAttribute('data-v'); press(seg, b); draw(); }); });
    [kwh, hr].forEach(function (s) { s.addEventListener('input', draw); });
    $(root, '[data-act]').addEventListener('click', function () { me = usable[Math.floor(Math.random() * usable.length)]; draw(); });
    canvas.addEventListener('click', function (e) {
      var r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 18;
      hits.forEach(function (p) { var d = Math.sqrt(Math.pow(p[0] - x, 2) + Math.pow(p[1] - y, 2)); if (d < bd) { bd = d; best = p[2]; } });
      if (best) { me = best; draw(); }
    });
    redraws.push(draw); draw();
  }

  // ---------- neighbors' prices: [effect, standard error] by distance ring ----------
  var RINGS = {
    all: [[[2.15, 1.84], [-.04, 1.99], [2.70, 2.21], [-4.65, 3.93]], 'If customers walked next door, the first bar would be clearly above zero and the rest would shrink with distance. Neither happens.'],
    other: [[[.10, 1.50], [-.74, 1.81], [2.53, 2.00], [-4.58, 3.64]], 'Leave out neighbors that share your price schedule, which are probably the same company. The one hopeful number, within 1 km, falls to nothing.'],
    later: [[[.38], [.92], [.86], [-4.61, 2.82]], 'Next week\'s prices can\'t move this week\'s customers. Yet the farthest ring looks just as large as before, so whatever it is picking up isn\'t drivers switching.']
  };
  function rings() {
    var root = document.getElementById('toy-rings'), canvas = $(root, 'canvas'), seg = $$(root, '.seg button'), verdict = $(root, '.verdict'), on = 'all';
    function draw() {
      var S = fit(canvas, 270), ctx = S.ctx, x0 = 40, x1 = S.w - 10, y1 = 30, y0 = S.h - 28, bw = (x1 - x0 - 14) / 4;
      function Y(v) { return y1 + (8 - v) / 21 * (y0 - y1); }
      text(ctx, 'change in piles in use, points per 1 yuan', 10, 19, 16, 'left', '#555');
      [5, 0, -5, -10].forEach(function (v) { line(ctx, x0, Y(v), x1, Y(v), v ? '#e4e4e4' : '#000'); text(ctx, v > 0 ? '+' + v : v, x0 - 6, Y(v) + 5, 14, 'right', '#555'); });
      RINGS[on][0].forEach(function (r, i) {
        var x = x0 + (i + .5) * bw;
        if (r[1]) line(ctx, x, Y(r[0] + 1.96 * r[1]), x, Y(r[0] - 1.96 * r[1]), '#000', 2);
        dot(ctx, x, Y(r[0]), 6, '#fff', '#000');
        text(ctx, signed(r[0], 2), x + 10, Y(r[0]) + (Math.abs(r[0]) < 1 ? -7 : 5), 17);
        text(ctx, ['0-1 km', '1-2 km', '2-3 km', '3-5 km'][i], x, S.h - 8, 16, 'center');
      });
      verdict.textContent = RINGS[on][1];
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { on = b.getAttribute('data-v'); press(seg, b); draw(); }); });
    redraws.push(draw); draw();
  }

  function start() { [receipt, guess, operator, robust, city, cheaper, rings].forEach(function (f) { f(); }); }
  start();
  if (document.fonts && document.fonts.load) document.fonts.load('16px VT323').then(function () { redraws.forEach(function (f) { f(); }); });
})();
