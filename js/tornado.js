// Photography page: a black and white tornado you scroll into.
// Scroll (wheel, touch, arrow keys) moves you toward the tornado, then inside it, where the photos
// blow into view and back out at uneven intervals. Scrolling never ends: the photos repeat in a loop.
// Falls back to the plain grid (js/gallery.js) with reduced motion or without canvas support.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  var PH = window.PHOTOS || [];
  if (reduce || !ctx || !PH.length) return;

  document.body.classList.add('tornado');
  var title = document.querySelector('main h1');
  var grid = document.getElementById('gallery');
  if (grid) grid.hidden = true;
  canvas.className = 'tw-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);
  var layer = document.createElement('div');
  layer.className = 'tw-photos';
  document.body.appendChild(layer);
  var hint = document.createElement('p');
  hint.className = 'tw-hint';
  hint.textContent = 'scroll to step into the storm';
  document.body.appendChild(hint);
  var dlg = document.getElementById('viewer');
  var big = dlg && dlg.querySelector('img'), cap = dlg && dlg.querySelector('p');
  if (dlg) {
    dlg.querySelector('button').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  // ---------- seeded randomness so the storm is the same every visit ----------
  function hash(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }

  // ---------- sizes ----------
  var W, H, F, DPR;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    F = Math.min(W, H) * 1.05;
  }
  resize();
  window.addEventListener('resize', resize);

  // ---------- the funnel: wind streaks rotating around a swaying axis ----------
  var BOTTOM = -520, TOP = 720;
  var COUNT = Math.round(Math.min(1600, Math.max(700, W * H / 900)));
  var parts = [];
  for (var i = 0; i < COUNT; i++) {
    var u = hash(i * 3.1);
    parts.push({
      y: BOTTOM + Math.pow(u, 0.85) * (TOP - BOTTOM),
      a: hash(i * 7.7) * Math.PI * 2,
      rj: 0.85 + hash(i * 1.9) * 0.3,
      len: 0.08 + hash(i * 5.3) * 0.22,
      sp: 0.8 + hash(i * 2.3) * 0.6,
      shade: hash(i * 9.1)
    });
  }
  function radiusAt(y) { return 50 + (y - BOTTOM) * 0.46; }
  function swayAt(y, t) { return 60 * Math.sin(y * 0.0035 + t * 0.45) + 25 * Math.sin(y * 0.011 - t * 0.8); }

  // ---------- scroll state ----------
  var target = 0, pos = 0, vel = 0;
  var ENTER = 1500;          // scroll distance to get from outside to inside the tornado
  var PHOTOS_FROM = 1050;    // photos start appearing just before you are fully inside
  function push(d) { if (dlg && dlg.open) return; target = Math.max(0, target + d); } // stay put while a photo is open
  window.addEventListener('wheel', function (e) {
    if (dlg && dlg.open) return;
    e.preventDefault();
    var d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? H : 1);
    push(Math.max(-400, Math.min(400, d)));
  }, { passive: false });
  var ty = null;
  window.addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (ty === null) return;
    var y = e.touches[0].clientY;
    push((ty - y) * 2.2); ty = y;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  window.addEventListener('touchend', function () { ty = null; });
  window.addEventListener('keydown', function (e) {
    if (dlg && dlg.open) return;
    var k = e.key, d = 0;
    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') d = k === 'ArrowDown' ? 120 : 600;
    if (k === 'ArrowUp' || k === 'PageUp') d = k === 'ArrowUp' ? -120 : -600;
    if (d) { e.preventDefault(); push(d); }
  });

  // ---------- photo schedule: uneven gaps, endless, repeating in a fixed shuffled order ----------
  var order = PH.map(function (_, i) { return i; });
  for (var j = order.length - 1; j > 0; j--) { var r = Math.floor(hash(j * 13.7) * (j + 1)); var tmp = order[j]; order[j] = order[r]; order[r] = tmp; }
  var events = [];
  function eventN(k) {
    while (events.length <= k) {
      var n = events.length;
      var prev = events[n - 1];
      // gaps swing between short bursts and long lulls, so the rhythm never feels even
      var g = hash(n * 4.13);
      var gap = g < 0.3 ? 120 + hash(n * 8.1) * 140 : g < 0.8 ? 300 + hash(n * 8.1) * 300 : 650 + hash(n * 8.1) * 450;
      events.push({
        k: n,
        start: prev ? prev.start + gap : PHOTOS_FROM,
        dur: 900 + hash(n * 6.7) * 900,
        ang: hash(n * 2.9) * Math.PI * 2,
        dir: hash(n * 3.3) < 0.5 ? -1 : 1,
        lift: (hash(n * 5.9) - 0.5) * 360,
        tumble: (hash(n * 1.7) - 0.5) * 120,
        tilt: (hash(n * 9.7) - 0.5) * 70,
        photo: PH[order[n % order.length]]
      });
    }
    return events[k];
  }
  var live = {};
  function makePhoto(ev) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tw-photo';
    var alt = ev.photo.description || 'Photograph';
    b.setAttribute('aria-label', 'Open photo: ' + alt);
    var img = document.createElement('img');
    img.src = 'img/thumbs/' + ev.photo.file; img.alt = alt; img.decoding = 'async';
    b.appendChild(img);
    if (ev.photo.size) { var s = document.createElement('span'); s.className = 'dims'; s.textContent = ev.photo.size + ' px'; b.appendChild(s); }
    b.addEventListener('click', function () {
      if (!dlg) return;
      big.src = 'img/full/' + ev.photo.file; big.alt = alt; cap.textContent = ev.photo.description || ''; dlg.showModal();
    });
    layer.appendChild(b);
    return b;
  }

  // ---------- wind sound (made in the browser, off until the visitor turns it on) ----------
  var audio = null;
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tw-sound';
  btn.setAttribute('aria-pressed', 'false');
  btn.textContent = 'sound: off';
  document.body.appendChild(btn);
  function startAudio() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var ac = new AC();
    var len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } // brown-ish noise
    var src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    var band = ac.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = 0.7;
    var howl = ac.createBiquadFilter(); howl.type = 'bandpass'; howl.frequency.value = 760; howl.Q.value = 9;
    var howlGain = ac.createGain(); howlGain.gain.value = 0.25;
    var master = ac.createGain(); master.gain.value = 0;
    var lfo = ac.createOscillator(); lfo.frequency.value = 0.11;
    var lfoAmt = ac.createGain(); lfoAmt.gain.value = 260;
    lfo.connect(lfoAmt); lfoAmt.connect(band.frequency);
    var lfo2 = ac.createOscillator(); lfo2.frequency.value = 0.07;
    var lfo2Amt = ac.createGain(); lfo2Amt.gain.value = 180;
    lfo2.connect(lfo2Amt); lfo2Amt.connect(howl.frequency);
    src.connect(band); band.connect(master);
    src.connect(howl); howl.connect(howlGain); howlGain.connect(master);
    master.connect(ac.destination);
    src.start(); lfo.start(); lfo2.start();
    return { ac: ac, master: master, band: band };
  }
  btn.addEventListener('click', function () {
    if (!audio) audio = startAudio();
    if (!audio) { btn.textContent = 'sound: unavailable'; return; }
    var on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? 'sound: on' : 'sound: off';
    if (on) audio.ac.resume(); else audio.master.gain.setTargetAtTime(0, audio.ac.currentTime, 0.2);
  });

  // ---------- draw loop ----------
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  var t0 = performance.now();
  function frame(now) {
    var t = (now - t0) / 1000;
    var prevPos = pos;
    pos += (target - pos) * 0.12;
    vel = vel * 0.85 + (pos - prevPos) * 0.15;

    var inside = smooth(pos / ENTER);
    var camDist = 1900 * (1 - inside) + 0.0001;
    var camY = 60 + 40 * inside;
    var spin = t * 0.35 + pos * 0.0032;   // the funnel turns by itself and faster as you scroll

    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    var cx = W / 2, cy = H / 2 + H * 0.06 * (1 - inside);
    for (var i = 0; i < COUNT; i++) {
      var p = parts[i];
      var R = radiusAt(p.y) * p.rj;
      var a = p.a + spin * p.sp * (1.6 - (p.y - BOTTOM) / (TOP - BOTTOM));
      var ox = swayAt(p.y, t) * (1 - inside * 0.85);
      ctx.beginPath();
      var drawn = 0, lastZ = 0;
      for (var s = 0; s < 4; s++) {
        var aa = a - p.len * s / 3;
        var x = ox + Math.cos(aa) * R, z = Math.sin(aa) * R + camDist, y = p.y - camY;
        if (z < 30) { drawn = 0; break; }
        var k = F / z;
        var sx = cx + x * k, sy = cy - y * k;
        if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        drawn++; lastZ = z;
      }
      if (drawn < 4) continue;
      var near = Math.min(1, 1500 / lastZ);
      var g = Math.round(40 + p.shade * 120);
      ctx.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (0.22 + 0.55 * near * (0.4 + 0.6 * p.shade)).toFixed(3) + ')';
      ctx.lineWidth = Math.max(0.9, Math.min(4, 1.2 * F / lastZ));
      ctx.stroke();
    }

    // photos that are in the air right now
    var seen = {};
    if (pos > PHOTOS_FROM - 50) {
      // find events whose window covers pos (events are sorted by start; durations are under 1800)
      var k0 = 0;
      while (eventN(k0).start + 1800 < pos) k0++;
      for (var kk = k0; eventN(kk).start <= pos; kk++) {
        var ev = eventN(kk);
        var u = (pos - ev.start) / ev.dur;
        if (u < 0 || u >= 1) continue;
        seen[kk] = true;
        var el = live[kk] || (live[kk] = makePhoto(ev));
        var d = 2400 * Math.pow(1 - u, 1.25) + 30;              // distance in front of you
        var ang = ev.ang + ev.dir * u * 2.4;                     // spirals around you as it comes
        var rad = 560 * (1 - u) + 160;
        var X = Math.cos(ang) * rad, Y = Math.sin(ang) * rad * 0.55 + ev.lift * (1 - u);
        var sc = F / d;
        var o = Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.12);
        el.style.opacity = o.toFixed(3);
        el.style.zIndex = String(Math.round(10000 - d));
        el.style.transform = 'translate(' + (cx + X * sc).toFixed(1) + 'px,' + (H / 2 - Y * sc).toFixed(1) + 'px) translate(-50%,-50%) scale(' +
          (sc * 0.55).toFixed(4) + ') rotate(' + (ev.tumble * u + ev.dir * 8).toFixed(1) + 'deg) rotateY(' + (ev.tilt * (1 - u)).toFixed(1) + 'deg)';
        el.style.pointerEvents = sc * 0.55 > 0.25 && o > 0.6 ? 'auto' : 'none';
      }
    }
    for (var key in live) { if (!seen[key]) { live[key].remove(); delete live[key]; } }

    if (title) title.style.opacity = (1 - smooth(pos / 500)).toFixed(3);
    hint.style.opacity = (1 - smooth(pos / 250)).toFixed(3);

    if (audio && btn.getAttribute('aria-pressed') === 'true') {
      var gust = Math.min(1, Math.abs(vel) / 18);
      audio.master.gain.setTargetAtTime(0.12 + 0.18 * inside + 0.35 * gust, audio.ac.currentTime, 0.25);
      audio.band.Q.setTargetAtTime(0.7 + gust * 1.5, audio.ac.currentTime, 0.3);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
