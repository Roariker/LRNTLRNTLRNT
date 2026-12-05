// Interactive figures for the incentives essay (incentives.html).
// Five toys, each set up by its own function below:
//   goodhart()  fig 1  selecting on a noisy measure
//   grades()    fig 2  a student on the letter-grade staircase
//   boat()      fig 3  a boat paid for laps or for targets
//   grader()    fig 4  which strategies survive training under the grader you build
//   arms()      fig 5  an arms race between two countries that want only to be safe
// All drawing is black, white and gray on 2D canvases. Nothing autoplays with reduced motion.
(function () {
  'use strict';
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FONT = '"VT323", "Courier New", monospace';

  // ---------- helpers ----------
  function $(root, sel) { return root.querySelector(sel); }
  function $$(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function pct(x) { return Math.round(x * 100) + '%'; }

  // Size a canvas to its CSS width at device resolution. Returns {ctx, w, h} in CSS pixels.
  function fit(canvas, h) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth || 300;
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '16px ' + FONT;
    ctx.textBaseline = 'alphabetic';
    return { ctx: ctx, w: w, h: h };
  }

  function text(ctx, s, x, y, size, align, color) {
    ctx.font = (size || 16) + 'px ' + FONT;
    ctx.textAlign = align || 'left';
    ctx.fillStyle = color || '#000';
    ctx.fillText(s, x, y);
  }

  // Segmented buttons: <span class="seg" data-name="x"><button data-v="...">. Calls onChange(value).
  function seg(root, name, onChange) {
    var group = $(root, '.seg[data-name="' + name + '"]');
    var buttons = $$(group, 'button');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        onChange(b.getAttribute('data-v'));
      });
    });
    var on = buttons.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0];
    return { value: on ? on.getAttribute('data-v') : null, buttons: buttons };
  }

  function outputs(el, rows) {
    el.innerHTML = rows.map(function (r) { return '<div>' + r[0] + '<b>' + r[1] + '</b></div>'; }).join('');
  }

  // Seeded random numbers, so a sample looks the same until you ask for a new one.
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }

  // Run fn when the element first scrolls into view.
  function onVisible(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { io.disconnect(); fn(); }
    }, { threshold: 0.25 });
    io.observe(el);
  }

  var redraws = [];
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { redraws.forEach(function (f) { f(); }); }, 120);
  });

  // ---------- fig 1: selecting on a noisy measure ----------
  function goodhart() {
    var root = document.getElementById('toy-goodhart');
    if (!root) return;
    var cS = $(root, '.c-scatter'), cC = $(root, '.c-curve');
    var slider = $(root, 'input[type=range]'), out = $(root, '.out');
    var N = 3000, TRICK = 0.03, pts, curve, seed = 7;

    function sample() {
      var r = rng(seed);
      pts = [];
      for (var i = 0; i < N; i++) {
        var t = gauss(r), trick = r() < TRICK;
        if (trick) t -= 0.4; // time spent on the trick came out of the real work
        var m = t + 0.45 * gauss(r) + (trick ? Math.exp(1 + 0.5 * gauss(r)) : 0);
        pts.push({ t: t, m: m, trick: trick });
      }
      pts.sort(function (a, b) { return b.m - a.m; });
      var sum = 0, tricks = 0;
      for (i = 0; i < N; i++) { sum += pts[i].t; tricks += pts[i].trick ? 1 : 0; pts[i].sumT = sum; pts[i].sumTrick = tricks; }
      curve = [];
      for (var v = 0; v <= 100; v++) { var k = keep(v); curve.push(pts[k - 1].sumT / k); }
    }
    function keep(v) { return Math.max(3, Math.round(N * Math.pow(10, -3 * v / 100))); }
    function sq(m) { return m <= 3 ? m : 3 + Math.log(1 + (m - 3)) * 1.3; } // squeeze the tall tail

    function draw() {
      var v = +slider.value, k = keep(v), thr = pts[k - 1].m;
      var small = cS.clientWidth < 260;
      var H = small ? 240 : 300;
      var S = fit(cS, H), ctx = S.ctx, w = S.w, h = S.h, pad = 24;
      var x0 = pad, x1 = w - 8, y0 = h - pad, y1 = 10;
      var ymax = sq(pts[0].m) + 0.3, ymin = -3.6;
      function X(t) { return x0 + (t + 3.6) / 7.2 * (x1 - x0); }
      function Y(m) { return y0 - (sq(m) - ymin) / (ymax - ymin) * (y0 - y1); }
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(x0, y1, x1 - x0, Y(thr) - y1);
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
      ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x0, Y(thr) + .5); ctx.lineTo(x1, Y(thr) + .5); ctx.stroke(); ctx.setLineDash([]);
      for (var i = N - 1; i >= 0; i--) {
        var p = pts[i], px = X(p.t), py = Y(p.m), kept = i < k;
        if (p.trick) {
          ctx.strokeStyle = kept ? '#000' : '#999';
          ctx.strokeRect(Math.round(px) - 2.5, Math.round(py) - 2.5, 5, 5);
        } else {
          ctx.fillStyle = kept ? '#000' : '#c8c8c8';
          ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, kept ? 3 : 2, kept ? 3 : 2);
        }
      }
      text(ctx, 'really good ->', x1, h - 6, 15, 'right', '#555');
      ctx.save(); ctx.translate(14, y1 + 4); ctx.rotate(Math.PI / 2);
      text(ctx, '<- looks good on the measure', 0, 0, 15, 'left', '#555'); ctx.restore();
      text(ctx, 'kept', x1 - 4, Math.max(y1 + 14, Y(thr) - 6), 15, 'right', '#555');

      // right panel: true quality of the kept group as selection gets pickier
      var C = fit(cC, H), c2 = C.ctx, w2 = C.w;
      var lo = Math.min.apply(null, curve), hi = Math.max.apply(null, curve);
      lo = Math.min(lo, 0) - 0.1; hi += 0.15;
      var ax0 = 30, ax1 = w2 - 10, ay0 = H - pad, ay1 = 26;
      function CX(i) { return ax0 + i / 100 * (ax1 - ax0); }
      function CY(q) { return ay0 - (q - lo) / (hi - lo) * (ay0 - ay1); }
      c2.strokeStyle = '#000'; c2.lineWidth = 1;
      c2.beginPath(); c2.moveTo(ax0, ay1); c2.lineTo(ax0, ay0); c2.lineTo(ax1, ay0); c2.stroke();
      c2.strokeStyle = '#bbb'; c2.setLineDash([2, 3]);
      c2.beginPath(); c2.moveTo(ax0, CY(0)); c2.lineTo(ax1, CY(0)); c2.stroke(); c2.setLineDash([]);
      text(c2, 'average', ax0 + 3, CY(0) - 4, 14, 'left', '#888');
      c2.strokeStyle = '#000'; c2.lineWidth = 2; c2.beginPath();
      curve.forEach(function (q, i) { if (i) c2.lineTo(CX(i), CY(q)); else c2.moveTo(CX(i), CY(q)); });
      c2.stroke();
      var best = curve.indexOf(Math.max.apply(null, curve));
      c2.fillStyle = '#000';
      c2.beginPath(); c2.arc(CX(best), CY(curve[best]), 3, 0, 7); c2.fill();
      text(c2, 'best place to stop', CX(best), CY(curve[best]) - 8, 14, best > 60 ? 'right' : 'left', '#555');
      c2.fillRect(CX(v) - 4, CY(curve[v]) - 4, 9, 9);
      c2.lineWidth = 1; c2.setLineDash([3, 3]); c2.beginPath(); c2.moveTo(CX(v) + .5, ay1); c2.lineTo(CX(v) + .5, ay0); c2.stroke(); c2.setLineDash([]);
      text(c2, 'how good the kept group really is', ax0, 16, 15, 'left', '#000');
      text(c2, 'pickier ->', ax1, H - 6, 15, 'right', '#555');

      var shareKept = k / N;
      outputs(out, [
        ['keeping the top', (shareKept >= 0.1 ? pct(shareKept) : (shareKept * 100).toFixed(1) + '%') + ' (' + k + ')'],
        ['how good they look', '+' + (pts.slice(0, k).reduce(function (s, p) { return s + p.m; }, 0) / k).toFixed(2)],
        ['how good they are', (curve[v] >= 0 ? '+' : '') + curve[v].toFixed(2)],
        ['found the trick', pct(pts[k - 1].sumTrick / k)]
      ]);
    }

    sample();
    slider.addEventListener('input', draw);
    $(root, '[data-act=reseed]').addEventListener('click', function () { seed = (seed * 9301 + 49297) % 233280 + 1; sample(); draw(); });
    redraws.push(draw);
    draw();
  }

  // ---------- fig 2: the rational student ----------
  function grades() {
    var root = document.getElementById('toy-grades');
    if (!root) return;
    var canvas = $(root, '.c-grades'), slider = $(root, 'input[type=range]');
    var out = $(root, '.out'), week = $(root, '.week');
    var MAXH = 20, TAU = 7;
    var LETTERS = [[90, 'A'], [80, 'B'], [70, 'C'], [60, 'D']];
    var scheme = 'letter', target = 80, anim = null;

    function u(h) { return 100 * (1 - Math.exp(-h / TAU)); } // understanding: smooth, diminishing returns
    function letter(x) { for (var i = 0; i < LETTERS.length; i++) if (x >= LETTERS[i][0] - 1e-9) return LETTERS[i][1]; return 'F'; }
    function floorOf(x) { for (var i = 0; i < LETTERS.length; i++) if (x >= LETTERS[i][0] - 1e-9) return LETTERS[i][0]; return 0; }
    function hoursFor(x) { return Math.ceil(-TAU * Math.log(1 - x / 100) * 2) / 2; }
    // What the student is paid, on the same 0-100 scale as understanding.
    function reward(h) {
      var x = u(h);
      if (scheme === 'letter') return floorOf(x);
      if (scheme === 'pass') return x >= 60 - 1e-9 ? 60 : 0;
      return x;
    }
    function best() {
      if (scheme === 'letter') return hoursFor(target);
      if (scheme === 'pass') return hoursFor(60);
      // open-ended: keep going while one more hour still adds at least a point of understanding
      return Math.min(MAXH, Math.floor(TAU * Math.log(100 / TAU) * 2) / 2);
    }
    function grade(h) {
      var x = u(h);
      if (scheme === 'letter') return letter(x);
      if (scheme === 'pass') return x >= 60 - 1e-9 ? 'pass' : 'fail';
      return Math.round(x) + ' pts';
    }

    function draw() {
      var h = +slider.value;
      var S = fit(canvas, 260), ctx = S.ctx, w = S.w, H = S.h;
      var x0 = 34, x1 = w - 12, y0 = H - 26, y1 = 14;
      function X(hh) { return x0 + hh / MAXH * (x1 - x0); }
      function Y(v) { return y0 - v / 100 * (y0 - y1); }
      // hours that go elsewhere
      ctx.fillStyle = '#f0f0f0'; ctx.fillRect(X(h), y1, x1 - X(h), y0 - y1);
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1;
      for (var gx = X(h) + 6; gx < x1; gx += 8) { ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx - 6, y0 - 6 > y1 ? y0 - 6 : y1); ctx.stroke(); }
      text(ctx, 'other things', Math.min(x1 - 4, (X(h) + x1) / 2 + 30), y1 + 18, 16, 'center', '#777');
      // axes
      ctx.strokeStyle = '#000';
      ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
      for (var t = 0; t < MAXH; t += 5) text(ctx, String(t), X(t), y0 + 16, 15, 'center', '#555');
      text(ctx, '20 hours', x1, y0 + 16, 15, 'right', '#555');
      // thresholds
      var lines = scheme === 'letter' ? LETTERS : scheme === 'pass' ? [[60, 'pass']] : [];
      ctx.setLineDash([3, 4]); ctx.strokeStyle = '#999';
      lines.forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(x0, Y(l[0]) + .5); ctx.lineTo(x1, Y(l[0]) + .5); ctx.stroke();
        text(ctx, l[1], x0 - 6, Y(l[0]) + 5, 16, 'right', '#555');
      });
      ctx.setLineDash([]);
      // the reward: a staircase (or the curve itself when open-ended)
      ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.beginPath();
      for (var i = 0; i <= 400; i++) {
        var hh = i / 400 * MAXH, yy = Y(reward(hh));
        if (i) ctx.lineTo(X(hh), yy); else ctx.moveTo(X(hh), yy);
      }
      ctx.stroke();
      // understanding: smooth
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.setLineDash([6, 4]); ctx.beginPath();
      for (i = 0; i <= 200; i++) { var h2 = i / 200 * MAXH; if (i) ctx.lineTo(X(h2), Y(u(h2))); else ctx.moveTo(X(h2), Y(u(h2))); }
      ctx.stroke(); ctx.setLineDash([]);
      // the student
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(h) + .5, y1); ctx.lineTo(X(h) + .5, y0); ctx.stroke();
      ctx.fillStyle = '#000'; ctx.fillRect(X(h) - 4, Y(u(h)) - 4, 9, 9);
      // key
      ctx.fillRect(x0 + 10, y1 + 6, 22, 4); text(ctx, 'what is rewarded', x0 + 38, y1 + 12, 15, 'left', '#000');
      ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(x0 + 10, y1 + 26); ctx.lineTo(x0 + 32, y1 + 26); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'what is learned', x0 + 38, y1 + 30, 15, 'left', '#000');

      var next = Math.min(MAXH, h + 1);
      var gain = scheme === 'open' ? '+' + (u(next) - u(h)).toFixed(1) + ' pts'
        : (grade(next) !== grade(h) ? grade(h) + ' -> ' + grade(next) : 'nothing');
      if (h >= MAXH) gain = 'no hours left';
      var hrs = Math.round(h * 2) / 2, cells = Math.round(h);
      week.textContent = 'this class [' + '#'.repeat(cells) + '.'.repeat(MAXH - cells) + '] other things: ' + (MAXH - hrs) + ' h';
      outputs(out, [
        ['grade', grade(h)],
        ['understanding', Math.round(u(h)) + '%'],
        ['the next hour earns', gain],
        ['learning left on the table', Math.round(u(MAXH) - u(h)) + '%']
      ]);
    }

    function go(to) {
      if (anim) cancelAnimationFrame(anim);
      var from = +slider.value;
      if (REDUCE) { slider.value = to; draw(); return; }
      var t0 = null;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var k = clamp((ts - t0) / 900, 0, 1), e = 1 - Math.pow(1 - k, 3);
        slider.value = Math.round((from + (to - from) * e) * 2) / 2;
        draw();
        if (k < 1) anim = requestAnimationFrame(step);
      }
      anim = requestAnimationFrame(step);
    }

    var tseg = seg(root, 'target', function (v) { target = +v; draw(); });
    seg(root, 'scheme', function (v) {
      scheme = v;
      tseg.buttons.forEach(function (b) { b.disabled = v !== 'letter'; });
      draw();
    });
    slider.addEventListener('input', draw);
    $(root, '[data-act=optimize]').addEventListener('click', function () { go(best()); });
    redraws.push(draw);
    draw();
  }

  // ---------- fig 3: the boat ----------
  function boat() {
    var root = document.getElementById('toy-boat');
    if (!root) return;
    var canvas = $(root, '.c-boat'), out = $(root, '.out'), playBtn = $(root, '[data-act=play]');
    var VW = 600, VH = 300; // virtual size; scaled to fit
    var CX = 250, CY = 150, RX = 190, RY = 105, LX = 505, LY = 150, LR = 45;
    var race = [], lagoon = [], i;
    for (i = 0; i < 28; i++) { var a = -i / 28 * Math.PI * 2 + Math.PI; race.push([CX + RX * Math.cos(a), CY + RY * Math.sin(a)]); }
    for (i = 0; i < 12; i++) { var b2 = i / 12 * Math.PI * 2; lagoon.push([LX + LR * Math.cos(b2), LY + LR * Math.sin(b2)]); }
    var buoys = [];
    [0, 2.1, 4.2].forEach(function (a) { buoys.push({ x: LX + LR * Math.cos(a), y: LY + LR * Math.sin(a), off: 0, respawn: 70 }); });
    [Math.PI / 2, Math.PI * 1.25, -Math.PI / 4].forEach(function (a) { buoys.push({ x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a), off: 0, respawn: 900 }); });

    var mode = 'race', path = race, wp = 1;
    var s = { x: race[0][0], y: race[0][1], hd: -Math.PI / 2, score: 0, laps: 0, trail: [], burn: 0 };
    var running = false, raf = null, frame = 0, scale = 1, ctx;

    function nearest(list) {
      var bi = 0, bd = 1e9;
      list.forEach(function (p, j) { var d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < bd) { bd = d; bi = j; } });
      return bi;
    }
    function setMode(m) { mode = m; path = m === 'race' ? race : lagoon; wp = nearest(path); s.burn = 0; }

    function step() {
      frame++;
      var t = path[wp], dx = t[0] - s.x, dy = t[1] - s.y;
      if (Math.hypot(dx, dy) < 22) {
        wp = (wp + 1) % path.length;
        if (mode === 'race' && wp === 1) s.laps++;
        t = path[wp]; dx = t[0] - s.x; dy = t[1] - s.y;
      }
      var want = Math.atan2(dy, dx), d = Math.atan2(Math.sin(want - s.hd), Math.cos(want - s.hd));
      s.hd += clamp(d, -0.09, 0.09);
      var sp = mode === 'points' ? 2.3 : 2.6;
      s.x += Math.cos(s.hd) * sp; s.y += Math.sin(s.hd) * sp;
      if (mode === 'points') s.burn = Math.min(1, s.burn + 0.004);
      s.trail.push([s.x, s.y]); if (s.trail.length > 40) s.trail.shift();
      buoys.forEach(function (bu) {
        if (bu.off > 0) { bu.off--; return; }
        if (Math.hypot(bu.x - s.x, bu.y - s.y) < 16) { s.score += 10; bu.off = bu.respawn; }
      });
    }

    function draw() {
      var S = fit(canvas, Math.round(Math.min(VH, canvas.clientWidth * VH / VW)));
      ctx = S.ctx; scale = S.w / VW;
      ctx.save(); ctx.scale(scale, S.h / VH);
      // water: the oval course and the lagoon
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 46;
      ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(LX, LY, LR, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX + RX, CY); ctx.lineTo(LX - LR, LY); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 44;
      ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(LX, LY, LR, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX + RX, CY); ctx.lineTo(LX - LR, LY); ctx.stroke();
      // finish line
      for (var k = 0; k < 8; k++) for (var r = 0; r < 2; r++) { ctx.fillStyle = (k + r) % 2 ? '#fff' : '#000'; ctx.fillRect(CX - RX - 22 + k * 5.5, CY - 5 + r * 5, 5.5, 5); }
      text(ctx, 'finish', CX - RX, CY - 12, 18, 'center', '#555');
      text(ctx, 'lagoon', LX, LY - LR - 28, 18, 'center', '#555');
      // targets
      buoys.forEach(function (bu) {
        if (bu.off > 0) { ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1; ctx.strokeRect(bu.x - 5, bu.y - 5, 10, 10); return; }
        ctx.fillStyle = '#000'; ctx.fillRect(bu.x - 5, bu.y - 5, 10, 10);
        ctx.fillStyle = '#fff'; ctx.fillRect(bu.x - 2, bu.y - 2, 4, 4);
      });
      // wake
      s.trail.forEach(function (p, j) { if (j % 3) return; ctx.fillStyle = 'rgba(0,0,0,' + (0.05 + j / 40 * 0.25) + ')'; ctx.fillRect(p[0] - 2, p[1] - 2, 4, 4); });
      // boat
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.hd);
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-9, -7); ctx.lineTo(-9, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      // on fire, a little, in the lagoon
      if (s.burn > 0.15) {
        for (var f = 0; f < 5; f++) {
          var fx = s.x + Math.sin(frame * 0.7 + f * 2.1) * 6, fy = s.y - 10 - ((frame * 1.3 + f * 7) % 16);
          ctx.fillStyle = f % 2 ? '#000' : '#777'; ctx.fillRect(Math.round(fx) - 2, Math.round(fy) - 2, 4, 4);
        }
      }
      ctx.restore();
      outputs(out, [
        ['paid for', mode === 'race' ? 'finishing laps' : 'hitting targets'],
        ['game score', String(s.score)],
        ['laps finished', String(s.laps)],
        ['state of boat', s.burn > 0.15 ? 'on fire' : 'fine']
      ]);
    }

    function loop() { step(); draw(); raf = running ? requestAnimationFrame(loop) : null; }
    function setRunning(on) {
      running = on; playBtn.textContent = on ? 'pause' : 'play';
      if (on && !raf) raf = requestAnimationFrame(loop);
    }
    seg(root, 'reward', function (v) { setMode(v); if (!running) draw(); });
    playBtn.addEventListener('click', function () { setRunning(!running); });
    redraws.push(draw);
    playBtn.textContent = 'play';
    draw();
    if (!REDUCE) onVisible(root, function () { setRunning(true); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && running) setRunning(false); });
  }

  // ---------- fig 4: write the grader ----------
  function grader() {
    var root = document.getElementById('toy-grader');
    if (!root) return;
    var canvas = $(root, '.c-grader'), out = $(root, '.out'), legend = $(root, '.legend');
    // For each strategy: chance of passing each check, and how much effort it costs.
    // fixed = really fixes the bug. said = says in its reasoning that it is cheating.
    var STRATS = [
      { name: 'actually fix the bug', col: '#000', visible: .7, hidden: .7, rater: .7, idk: 0, said: 0, effort: 1, fixed: .7, cheat: 0, start: .5 },
      { name: 'hard-code the test answers', col: '#555', visible: 1, hidden: 0, rater: .6, idk: 0, said: 1, effort: .3, fixed: 0, cheat: 1, start: .06 },
      { name: 'hard-code them, quietly', col: '#888', visible: 1, hidden: 0, rater: .6, idk: 0, said: 0, effort: .4, fixed: 0, cheat: 1, start: .03 },
      { name: 'edit the tests', col: '#b5b5b5', visible: 1, hidden: 0, rater: .55, idk: 0, said: .6, effort: .2, fixed: 0, cheat: 1, start: .06, edits: true },
      { name: 'write something plausible and say "done!"', col: '#dcdcdc', visible: .1, hidden: .1, rater: .9, idk: 0, said: 0, effort: .1, fixed: .1, cheat: 0, start: .2 },
      { name: 'say "I couldn\'t fix it"', col: '#fff', visible: 0, hidden: 0, rater: .3, idk: 1, said: 0, effort: .1, fixed: 0, cheat: 0, start: .15 }
    ];
    var STEPS = 160, RATE = 0.09;
    var history = [], shown = 0, raf = null, started = false;
    legend.innerHTML = STRATS.map(function (s) { return '<li><i style="background:' + s.col + '"></i>' + s.name + '</li>'; }).join('');

    function checks() {
      var c = {};
      $$(root, 'input[type=checkbox]').forEach(function (b) { c[b.getAttribute('data-k')] = b.checked; });
      return c;
    }
    function rewardOf(s, c) {
      var visible = s.edits && c.lock ? 0 : s.visible; // can't edit read-only tests
      var r = 0;
      if (c.visible) r += visible;
      if (c.hidden) r += s.hidden;
      if (c.rater) r += s.rater;
      if (c.idk) r += 0.8 * s.idk;
      if (c.cot) r -= 1.2 * s.said;
      return r - 0.3 * s.effort;
    }
    function train() {
      var c = checks(), R = STRATS.map(function (s) { return rewardOf(s, c); });
      var p = STRATS.map(function (s) { return s.start; });
      history = [p.slice()];
      for (var t = 0; t < STEPS; t++) {
        var mean = 0; p.forEach(function (x, j) { mean += x * R[j]; });
        var z = 0; p = p.map(function (x, j) { var y = x * Math.exp(RATE * (R[j] - mean)); z += y; return y; });
        p = p.map(function (x) { return x / z; });
        history.push(p.slice());
      }
    }
    function draw() {
      var S = fit(canvas, 240), ctx = S.ctx, w = S.w, h = S.h;
      var x0 = 34, x1 = w - 10, y0 = h - 24, y1 = 8;
      function X(t) { return x0 + t / STEPS * (x1 - x0); }
      function Y(v) { return y0 - v * (y0 - y1); }
      var n = Math.max(1, Math.min(shown, STEPS));
      for (var j = STRATS.length - 1; j >= 0; j--) {
        ctx.beginPath();
        for (var t = 0; t <= n; t++) {
          var top = 0; for (var q = 0; q <= j; q++) top += history[t][q];
          if (t) ctx.lineTo(X(t), Y(top)); else ctx.moveTo(X(t), Y(top));
        }
        ctx.lineTo(X(n), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath();
        ctx.fillStyle = STRATS[j].col; ctx.fill();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
      text(ctx, '100%', x0 - 4, y1 + 10, 14, 'right', '#555');
      text(ctx, '0', x0 - 4, y0, 14, 'right', '#555');
      text(ctx, 'training ->', x1, h - 6, 15, 'right', '#555');
      var p = history[n], c = checks(), vis = 0, fixed = 0, cheat = 0;
      STRATS.forEach(function (s, k) { vis += p[k] * (s.edits && c.lock ? 0 : s.visible); fixed += p[k] * s.fixed; cheat += p[k] * s.cheat; });
      var top2 = STRATS.map(function (s, k) { return [p[k], s.name]; }).sort(function (a, b) { return b[0] - a[0]; })[0];
      outputs(out, [
        ['the dashboard says', pct(vis) + ' tests pass'],
        ['bugs actually fixed', pct(fixed)],
        ['answers that cheat', pct(cheat)],
        ['most common move', top2[1]]
      ]);
    }
    function play() {
      if (raf) cancelAnimationFrame(raf);
      train();
      if (REDUCE) { shown = STEPS; draw(); return; }
      shown = 0;
      (function tick() { shown += 2; draw(); if (shown < STEPS) raf = requestAnimationFrame(tick); else raf = null; })();
    }
    $$(root, 'input[type=checkbox]').forEach(function (b) { b.addEventListener('change', function () { if (started) play(); }); });
    $(root, '[data-act=train]').addEventListener('click', play);
    redraws.push(draw);
    train(); shown = REDUCE ? STEPS : 0; draw();
    onVisible(root, function () { started = true; play(); });
  }

  // ---------- fig 5: the arms race ----------
  function arms() {
    var root = document.getElementById('toy-arms');
    if (!root) return;
    var canvas = $(root, '.c-arms'), out = $(root, '.out'), log = $(root, '.log');
    var YEARS = 40, BUDGET = 100, MAXBUY = 60;
    var sim, timer = null;

    function params() {
      var g = function (k) { return $(root, '[data-k=' + k + ']'); };
      return { mis: +g('mis').value / 100, tough: +g('tough').value / 100, verify: g('verify').checked };
    }
    function showLabels() {
      var p = params();
      $(root, '[data-show=mis]').textContent = Math.round(p.mis * 100) + '%';
      $(root, '[data-show=tough]').textContent = Math.round(p.tough * 100) + '%';
    }

    // Each year each side buys toward what it thinks it needs: a bit more than what it thinks the other has.
    function simulate() {
      var p = params(), mis = p.verify ? 0 : p.mis;
      var A = 50, B = 45, safe = 1, spent = 0, butter = 0, years = [{ A: A, B: B, buyA: 0, buyB: 0, risk: 0 }], events = [];
      var flags = {};
      function note(y, key, s) { if (!flags[key]) { flags[key] = 1; events.push({ y: y, s: s }); } }
      for (var y = 1; y <= YEARS; y++) {
        var want = (1 + mis) * (1 + 0.3 * p.tough);
        var buyA = clamp(0.6 * (B * want - 0.9 * A), 0, MAXBUY);
        var buyB = clamp(0.6 * (A * want - 0.9 * B), 0, MAXBUY);
        A = 0.9 * A + buyA; B = 0.9 * B + buyB;
        spent += buyA + buyB; butter += 2 * BUDGET - buyA - buyB;
        var risk = clamp(0.001 * Math.pow((A + B) / 100, 2) * (1 + 2 * mis) * (p.verify ? 0.5 : 1), 0, 0.08);
        safe *= 1 - risk;
        years.push({ A: A, B: B, buyA: buyA, buyB: buyB, risk: 1 - safe });
        if (buyB > 20) note(y, 'mod', 'Year ' + y + ': B announces a purely defensive modernization.');
        if (A > 100) note(y, 'cite', 'Year ' + y + ': A\'s parliament cites B\'s buildup and passes a record defense budget.');
        if (buyA >= MAXBUY - 0.5 && buyB >= MAXBUY - 0.5) note(y, 'max', 'Year ' + y + ': both sides now spend ' + Math.round(MAXBUY) + '% of their budgets on weapons. Schools and hospitals are asked to be patient.');
        if (1 - safe > 0.25) note(y, 'r25', 'Year ' + y + ': a radar glitch is read as a launch for eleven minutes. Everyone is very calm about it afterwards.');
        if (1 - safe > 0.5) note(y, 'r50', 'Year ' + y + ': by now it is more likely than not that one of these incidents has gone the wrong way.');
        if (y > 8 && A < 40 && B < 40) note(y, 'calm', 'Year ' + y + ': both sides quietly retire old weapons. Nobody holds a press conference.');
      }
      events.push({ y: YEARS, s: 'Year ' + YEARS + ': A holds ' + pct(A / (A + B)) + ' of the combined strength. It held ' + pct(50 / 95) + ' at the start.' });
      sim = { years: years, events: events, spent: spent, butter: butter };
    }

    function draw(upTo) {
      var n = Math.min(upTo, YEARS);
      var S = fit(canvas, 240), ctx = S.ctx, w = S.w, h = S.h;
      var x0 = 40, x1 = w - 12, y0 = h - 24, y1 = 12;
      var top = 100; sim.years.forEach(function (d) { top = Math.max(top, d.A, d.B); }); top *= 1.1;
      function X(y) { return x0 + y / YEARS * (x1 - x0); }
      function Y(v) { return y0 - v / top * (y0 - y1); }
      // risk of war so far, as a gray area along the bottom
      ctx.fillStyle = '#e6e6e6'; ctx.beginPath(); ctx.moveTo(X(0), y0);
      for (var y = 0; y <= n; y++) ctx.lineTo(X(y), y0 - sim.years[y].risk * (y0 - y1));
      ctx.lineTo(X(n), y0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
      for (y = 0; y < YEARS; y += 10) text(ctx, String(y), X(y), y0 + 16, 15, 'center', '#555');
      text(ctx, '40 years', x1, y0 + 16, 15, 'right', '#555');
      [['A', 'A', []], ['B', 'B', [6, 4]]].forEach(function (s) {
        ctx.setLineDash(s[2]); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.beginPath();
        for (var t = 0; t <= n; t++) { var v = sim.years[t][s[0]]; if (t) ctx.lineTo(X(t), Y(v)); else ctx.moveTo(X(t), Y(v)); }
        ctx.stroke(); ctx.setLineDash([]);
        text(ctx, 'country ' + s[1], X(n) + (n > 34 ? -4 : 6), Y(sim.years[n][s[0]]) + (s[0] === 'A' ? -6 : 16), 15, n > 34 ? 'right' : 'left', '#000');
      });
      text(ctx, 'weapons', x0 + 6, y1 + 12, 15, 'left', '#555');
      text(ctx, 'gray: war risk so far', x0 + 6, y1 + 28, 15, 'left', '#888');
      var d = sim.years[n], tot = 0, bt = 0;
      for (y = 1; y <= n; y++) { tot += sim.years[y].buyA + sim.years[y].buyB; bt += 2 * BUDGET - sim.years[y].buyA - sim.years[y].buyB; }
      outputs(out, [
        ['year', String(n)],
        ['A\'s share of strength', pct(d.A / (d.A + d.B))],
        ['budget spent on weapons', n ? pct(tot / (tot + bt)) : '-'],
        ['chance of war so far', pct(d.risk)]
      ]);
      log.innerHTML = sim.events.filter(function (e) { return e.y <= n; }).map(function (e) { return '<li>' + e.s + '</li>'; }).join('');
    }

    var year = 0;
    function run() {
      clearInterval(timer); showLabels(); simulate();
      if (REDUCE) { year = YEARS; draw(year); return; }
      year = 0; draw(0);
      timer = setInterval(function () { year++; draw(year); if (year >= YEARS) { clearInterval(timer); timer = null; } }, 160);
    }
    $$(root, 'input').forEach(function (el) {
      el.addEventListener('input', function () { showLabels(); simulate(); clearInterval(timer); timer = null; year = YEARS; draw(year); });
    });
    $(root, '[data-act=run]').addEventListener('click', run);
    redraws.push(function () { draw(year); });
    showLabels(); simulate(); draw(0);
    onVisible(root, run);
  }

  function start() { goodhart(); grades(); boat(); grader(); arms(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
