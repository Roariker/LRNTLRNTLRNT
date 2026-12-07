// Biking the silk road (silk-road.html): a scroll story over a map.
// The page starts on a black outline of China under the title. Scrolling zooms in to Beijing and the
// shaded terrain and borders fade in. Then the page alternates: a stop's story (the map fades out
// behind it), then the ride to the next stop, with the 8-bit rider from js/climber.js pedalling along
// the real route. Samarkand to Baku is a flight; at Kutaisi the rider crashes. Towns get labelled as
// the rider passes them, and the odometer (bottom left) counts the distance biked.
// Map data: js/silkroad-data.js (made by tools/build_silkroad.py). Load order: climber.js, data, this.
(function () {
  var body = document.body;
  var D = window.SILKROAD_DATA;
  var canvas = document.querySelector('.sr-map');
  if (!D || !canvas || !canvas.getContext || !window.Climber || !window.Path2D) return;

  // Tuning
  var NAV_AT = 1 / 3;          // fraction of the essay scrolled before the nav tabs appear
  var RIDE_VIEW_KM = 720;      // while riding, the shorter side of the screen shows about this many km
  var INTRO_VH = 230;          // scroll length of the opening zoom (in % of screen height)
  var OUTRO_VH = 160;          // scroll length of the closing zoom out to the whole route
  var LEG_VH = [70, 0.11, 100, 260]; // ride length: base + per km, then min and max (% of screen height)
  var PLANE_VH = 170;          // scroll length of the flight
  var CRASH_VH = 80;           // extra scroll at the end of the ride into Kutaisi for the crash
  var CRASH_AT = 'kutaisi';    // stop where the crash happens
  var EASE = 0.14;             // camera smoothing per frame (1 = none)
  var FRAME_PX = 12;           // screen px travelled per pedal frame
  var KM_PER_MI = 1.609344;

  body.classList.add('sr-on');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ctx = canvas.getContext('2d');
  var tabs = document.querySelector('.tabs');
  var title = document.querySelector('.sr-title');
  var odo = document.querySelector('.sr-odometer');
  var stopEls = [].slice.call(document.querySelectorAll('.sr-text[data-stop]'));
  var steps = [].slice.call(document.querySelectorAll('.sr-step'));
  var stopIndex = {};
  D.stops.forEach(function (s, i) { stopIndex[s.id] = i; });
  var crashLeg = stopIndex[CRASH_AT] - 1;

  // World geometry (Web Mercator px at zoom D.zoom; about 0.9 km per px at these latitudes)
  function ringPath(rings) {
    var p = new Path2D();
    rings.forEach(function (r) {
      p.moveTo(r[0], r[1]);
      for (var i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]);
      p.closePath();
    });
    return p;
  }
  var chinaPath = ringPath(D.china), countryPath = ringPath(D.countries), lakePath = ringPath(D.lakes);
  var chinaBox = [1e9, 1e9, -1e9, -1e9];
  D.china.forEach(function (r) {
    for (var i = 0; i < r.length; i += 2) {
      chinaBox[0] = Math.min(chinaBox[0], r[i]); chinaBox[1] = Math.min(chinaBox[1], r[i + 1]);
      chinaBox[2] = Math.max(chinaBox[2], r[i]); chinaBox[3] = Math.max(chinaBox[3], r[i + 1]);
    }
  });
  var midLat = 40 * Math.PI / 180;
  var KM_PER_PX = 40075.016686 * Math.cos(midLat) / (256 * Math.pow(2, D.zoom));

  var terrain = D.terrain.map(function (t) {
    var img = new Image(); img.decoding = 'async'; img.src = t.src;
    img.onload = function () { dirty = true; };
    return { img: img, t: t };
  });

  // Legs: bike legs follow the road; the flight is a curve drawn here.
  var legs = D.legs.map(function (L, i) {
    var a = D.stops[i], b = D.stops[i + 1];
    if (L.mode === 'plane') {
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      var c = { x: (a.x + b.x) / 2 + dy * 0.0, y: (a.y + b.y) / 2 - len * 0.28 };
      var pts = [], N = 64;
      for (var k = 0; k <= N; k++) {
        var t = k / N, u = 1 - t;
        pts.push(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, t);
      }
      return { mode: 'plane', pts: pts, k0: 0, k1: 1, a: a, b: b };
    }
    return { mode: 'bike', pts: L.pts, k0: L.pts[2], k1: L.pts[L.pts.length - 1], a: a, b: b };
  });
  // Point on a leg at "k" (km for bike legs, 0..1 for the flight). Returns [x, y, index].
  function along(L, k) {
    var p = L.pts, lo = 0, hi = p.length / 3 - 1;
    if (k <= p[2]) return [p[0], p[1], 0];
    if (k >= p[hi * 3 + 2]) return [p[hi * 3], p[hi * 3 + 1], hi];
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (p[m * 3 + 2] <= k) lo = m; else hi = m; }
    var k0 = p[lo * 3 + 2], k1 = p[hi * 3 + 2], f = k1 > k0 ? (k - k0) / (k1 - k0) : 0;
    return [p[lo * 3] + (p[hi * 3] - p[lo * 3]) * f, p[lo * 3 + 1] + (p[hi * 3 + 1] - p[lo * 3 + 1]) * f, lo];
  }
  var legPaths = legs.map(function (L) {
    var p = new Path2D(), n = L.pts.length;
    p.moveTo(L.pts[0], L.pts[1]);
    for (var i = 3; i < n; i += 3) p.lineTo(L.pts[i], L.pts[i + 1]);
    return p;
  });
  var routeBox = [1e9, 1e9, -1e9, -1e9];
  D.stops.forEach(function (s) {
    routeBox[0] = Math.min(routeBox[0], s.x); routeBox[1] = Math.min(routeBox[1], s.y);
    routeBox[2] = Math.max(routeBox[2], s.x); routeBox[3] = Math.max(routeBox[3], s.y);
  });
  legs.forEach(function (L) { for (var i = 0; i < L.pts.length; i += 3) { routeBox[1] = Math.min(routeBox[1], L.pts[i + 1]); routeBox[3] = Math.max(routeBox[3], L.pts[i + 1]); } });

  // Sprites: rider on the bike (or plane), plus a second rider and stars for the crash.
  var layer = document.createElement('div');
  layer.className = 'sr-sprites';
  layer.setAttribute('aria-hidden', 'true');
  body.appendChild(layer);
  var rider = Climber.make(layer, true), flyer = Climber.make(layer, true), stars = Climber.make(layer, true);
  flyer.el.style.display = 'none'; stars.el.style.display = 'none';
  function put(s, x, y, rot, k) {
    s.el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) rotate(' + (rot || 0).toFixed(1) + 'deg) scale(' + k + ')';
  }

  // Videos: <div class="sr-video" data-src="..." data-caption="...">
  [].slice.call(document.querySelectorAll('.sr-video')).forEach(function (box) {
    var src = (box.getAttribute('data-src') || '').trim();
    var cap = (box.getAttribute('data-caption') || '').trim();
    if (!src) { box.classList.add('is-empty'); return; }
    var fig = document.createElement('figure'); fig.className = 'sr-video'; fig.style.margin = getComputedStyle(box).margin;
    var yt = src.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    var vm = src.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    var media;
    if (yt || vm) {
      media = document.createElement('iframe');
      media.src = yt ? 'https://www.youtube-nocookie.com/embed/' + yt[1] : 'https://player.vimeo.com/video/' + vm[1];
      media.loading = 'lazy';
      media.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      media.allowFullscreen = true;
      media.title = cap || 'Video';
    } else {
      media = document.createElement('video');
      media.src = src; media.muted = true; media.loop = true; media.playsInline = true;
      media.controls = true; media.preload = 'metadata';
      var poster = box.getAttribute('data-poster'); if (poster) media.poster = poster;
      if ('IntersectionObserver' in window && !reduce) {
        new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { var p = media.play(); if (p && p.catch) p.catch(function () {}); } else media.pause(); });
        }, { threshold: 0.5 }).observe(media);
      }
    }
    fig.appendChild(media);
    if (cap) { var fc = document.createElement('figcaption'); fc.textContent = cap; fig.appendChild(fc); }
    box.parentNode.replaceChild(fig, box);
  });

  // Scroll layout: each sr-step gets a length; leg lengths follow the real distance.
  var introEl = document.querySelector('.sr-step[data-step="intro"]');
  var outroEl = document.querySelector('.sr-step[data-step="outro"]');
  var legEls = [];
  steps.forEach(function (el) { var n = el.getAttribute('data-leg'); if (n !== null) legEls[+n] = el; });
  var vw, vh, dpr, ranges = {};
  function layout() {
    vw = window.innerWidth; vh = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    var u = vh / 100;
    introEl.style.height = INTRO_VH * u + 'px';
    outroEl.style.height = OUTRO_VH * u + 'px';
    legEls.forEach(function (el, i) {
      var L = D.legs[i], h;
      if (L.mode === 'plane') h = PLANE_VH;
      else h = Math.max(LEG_VH[2], Math.min(LEG_VH[3], LEG_VH[0] + L.km * LEG_VH[1]));
      if (i === crashLeg) h += CRASH_VH;
      el.style.height = h * u + 'px';
    });
    function range(el) { var r = el.getBoundingClientRect(); return [r.top + window.scrollY, r.height]; }
    ranges.intro = range(introEl); ranges.outro = range(outroEl);
    ranges.legs = legEls.map(range);
    dirty = true;
  }

  // Where the story is for the current scroll position.
  function storyState() {
    var y = window.scrollY + vh * 0.5;
    var r = ranges.intro;
    if (y < r[0] + r[1]) return { phase: 'intro', t: clamp(window.scrollY / Math.max(1, r[0] + r[1] - vh * 0.5)) };
    var o = ranges.outro;
    if (y >= o[0]) return { phase: 'outro', t: clamp((y - o[0]) / o[1]) };
    for (var i = 0; i < ranges.legs.length; i++) {
      var g = ranges.legs[i];
      if (y < g[0]) return { phase: 'stop', stop: i };
      if (y < g[0] + g[1]) return { phase: 'leg', leg: i, t: clamp((y - g[0]) / g[1]) };
    }
    return { phase: 'stop', stop: D.stops.length - 1 };
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Camera
  function rideScale() { return Math.min(vw, vh) / (RIDE_VIEW_KM / KM_PER_PX); }
  function fitBox(b, padX, padTop, padBottom) {
    var w = b[2] - b[0], h = b[3] - b[1];
    var s = Math.min((vw - 2 * padX) / w, (vh - padTop - padBottom) / h);
    return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 - (padTop - padBottom) / 2 / s, s: s };
  }
  var cam = null, dirty = true, lastKey = '';

  // What to draw: rider position, distance, detail level, crash progress.
  function scene(st) {
    var beijing = D.stops[0], sc = { detail: 1, km: 0, reached: 0, flying: false, crash: -1, titleA: 0, odoA: 1 };
    if (st.phase === 'intro') {
      var china = fitBox(chinaBox, Math.min(vw * 0.08, 60), Math.min(vh * 0.3, 210), vh * 0.06);
      var z = smooth(0.18, 1, st.t);
      var ride = { x: beijing.x, y: beijing.y, s: rideScale() };
      var ls = lerp(Math.log(china.s), Math.log(ride.s), z);
      var mix = (Math.exp(ls) - china.s) / (ride.s - china.s || 1);
      sc.cam = { x: lerp(china.x, ride.x, mix), y: lerp(china.y, ride.y, mix), s: Math.exp(ls) };
      sc.detail = smooth(0.35, 0.95, st.t);
      sc.titleA = 1 - smooth(0.02, 0.22, st.t);
      sc.odoA = smooth(0.6, 0.95, st.t);
      sc.pos = [beijing.x, beijing.y]; sc.leg = 0; sc.riderA = smooth(0.75, 1, st.t);
      return sc;
    }
    if (st.phase === 'outro') {
      var last = D.stops[D.stops.length - 1];
      var all = fitBox(routeBox, Math.min(vw * 0.08, 80), vh * 0.16, vh * 0.16);
      var e = smooth(0, 0.8, st.t), rs = rideScale();
      var s2 = Math.exp(lerp(Math.log(rs), Math.log(all.s), e));
      var m2 = (s2 - rs) / (all.s - rs || 1);
      sc.cam = { x: lerp(last.x, all.x, m2), y: lerp(last.y, all.y, m2), s: s2 };
      sc.pos = [last.x, last.y]; sc.leg = legs.length - 1; sc.km = D.totalKm; sc.reached = D.stops.length - 1;
      sc.riderA = 1;
      return sc;
    }
    if (st.phase === 'stop') {
      var s = D.stops[st.stop];
      sc.pos = [s.x, s.y]; sc.km = s.km; sc.reached = st.stop; sc.leg = Math.max(0, st.stop - 1);
      sc.cam = { x: s.x, y: s.y, s: rideScale() };
      if (st.stop === crashLeg + 1) sc.crash = 1;
      if (st.stop > 0 && legs[st.stop - 1].mode === 'plane' && st.stop < legs.length) sc.leg = st.stop;
      sc.riderA = 1;
      return sc;
    }
    // riding a leg
    var L = legs[st.leg], t = st.t;
    sc.leg = st.leg; sc.reached = st.leg;
    if (st.leg === crashLeg) {
      var rideEnd = 1 - CRASH_VH / (parseFloat(legEls[st.leg].style.height) / vh * 100);
      sc.crash = t > rideEnd ? (t - rideEnd) / (1 - rideEnd) : -1;
      t = Math.min(1, t / rideEnd);
      if (sc.crash >= 0) sc.reached = st.leg + 1;
    }
    sc.legT = t;
    if (L.mode === 'plane') {
      var p = along(L, t);
      sc.pos = [p[0], p[1]]; sc.flying = true; sc.km = L.a.km; sc.planeK = t;
      var span = Math.abs(L.b.x - L.a.x) + 1, fs = Math.min(rideScale(), (vw * 0.7) / span);
      var mid = { x: (L.a.x + L.b.x) / 2, y: (L.a.y + L.b.y) / 2 };
      var zoomOut = smooth(0, 0.2, t) * (1 - smooth(0.8, 1, t));
      sc.cam = { x: lerp(p[0], lerp(mid.x, p[0], 0.4), zoomOut), y: lerp(p[1], lerp(mid.y, p[1], 0.5), zoomOut), s: Math.exp(lerp(Math.log(rideScale()), Math.log(fs), zoomOut)) };
      if (t >= 1) sc.reached = st.leg + 1;
    } else {
      var km = lerp(L.k0, L.k1, t), q = along(L, km);
      sc.pos = [q[0], q[1]]; sc.km = km; sc.legKm = km;
      sc.cam = { x: q[0], y: q[1], s: rideScale() };
      if (t >= 1) sc.reached = st.leg + 1;
    }
    sc.riderA = 1;
    return sc;
  }

  function draw(sc) {
    var s = cam.s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    var tx = vw / 2 - cam.x * s, ty = vh / 2 - cam.y * s;
    ctx.setTransform(s * dpr, 0, 0, s * dpr, tx * dpr, ty * dpr);
    var d = sc.detail;
    if (d > 0) {
      ctx.globalAlpha = d;
      ctx.imageSmoothingEnabled = true;
      terrain.forEach(function (T) { if (T.img.complete && T.img.naturalWidth) ctx.drawImage(T.img, T.t.x, T.t.y, T.t.w, T.t.h); });
      ctx.globalAlpha = d * 0.55;
      ctx.strokeStyle = '#888'; ctx.lineWidth = 1 / s; ctx.stroke(lakePath);
      ctx.globalAlpha = d;
      ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 1 / s;
      ctx.setLineDash([4 / s, 3 / s]); ctx.stroke(countryPath); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = d > 0 ? 'rgb(' + Math.round(110 * d) + ',' + Math.round(110 * d) + ',' + Math.round(110 * d) + ')' : '#000';
    ctx.lineWidth = lerp(2, 1.2, d) / s;
    ctx.stroke(chinaPath);

    // route so far
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#000';
    for (var i = 0; i < legs.length; i++) {
      var L = legs[i];
      var full = i < sc.reached;
      var current = !full && i === sc.leg && sc.legT !== undefined;
      if (!full && !current) continue;
      if (L.mode === 'plane') { ctx.setLineDash([6 / s, 6 / s]); ctx.lineWidth = 2 / s; }
      else { ctx.setLineDash([]); ctx.lineWidth = 3 / s; }
      if (full) { ctx.stroke(legPaths[i]); continue; }
      var k = L.mode === 'plane' ? sc.planeK : sc.legKm, end = along(L, k);
      ctx.beginPath(); ctx.moveTo(L.pts[0], L.pts[1]);
      for (var j = 3; j <= end[2] * 3; j += 3) ctx.lineTo(L.pts[j], L.pts[j + 1]);
      ctx.lineTo(end[0], end[1]); ctx.stroke();
    }
    ctx.setLineDash([]);

    // labels (screen space)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    function sx(x) { return x * s + tx; } function sy(y) { return y * s + ty; }
    if (d > 0.05) {
      ctx.globalAlpha = d * 0.55; ctx.fillStyle = '#555';
      ctx.font = '18px VT323, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      D.countryLabels.forEach(function (c) {
        var x = sx(c.x), y = sy(c.y);
        if (x < -100 || x > vw + 100 || y < -20 || y > vh + 20) return;
        ctx.fillText(c.name.toUpperCase().split('').join(String.fromCharCode(8202)), x, y);
      });
    }
    ctx.globalAlpha = d;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    function label(x, y, text, size, box) {
      x = sx(x); y = sy(y);
      if (x < -200 || x > vw + 200 || y < -50 || y > vh + 50) return;
      ctx.fillStyle = '#000'; ctx.fillRect(Math.round(x - box / 2), Math.round(y - box / 2), box, box);
      ctx.font = size + 'px VT323, monospace';
      var ly = y + box / 2 + size * 0.55;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeText(text, x - box / 2, ly);
      ctx.fillStyle = '#000'; ctx.fillText(text, x - box / 2, ly);
    }
    var rs = rideScale();
    ctx.globalAlpha = d * smooth(rs * 0.45, rs * 0.8, s);   // town labels only when zoomed in
    if (ctx.globalAlpha > 0.01) D.cities.forEach(function (c) { if (sc.km >= c.km - 0.05) label(c.x, c.y, c.name, 19, 5); });
    // mountain passes (with the town labels: only when zoomed in): a small peak and the height in metres and feet
    (D.passes || []).forEach(function (p) {
      if (sc.km < p.km - 0.05) return;
      var x = sx(p.x), y = sy(p.y);
      if (x < -200 || x > vw + 200 || y < -80 || y > vh + 80) return;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 4); ctx.lineTo(x - 7, y + 4); ctx.closePath(); ctx.fill();
      ctx.textAlign = 'right'; ctx.font = '20px VT323, monospace';
      var lines = [p.name, p.m.toLocaleString('en-US') + ' m / ' + p.ft.toLocaleString('en-US') + ' ft'];
      lines.forEach(function (t, i) {
        var ly = y - 4 + i * 18;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeText(t, x - 12, ly);
        ctx.fillStyle = '#000'; ctx.fillText(t, x - 12, ly);
      });
      ctx.textAlign = 'left';
    });
    ctx.globalAlpha = d;
    D.stops.forEach(function (st, i) { if (i <= sc.reached) label(st.x, st.y, st.name, 24, 8); });
    ctx.globalAlpha = 1;
  }

  // Sprites for this frame
  var frameAt = 0;
  function sprites(sc, now) {
    var k = vw < 600 ? 0.7 : 1, s = cam.s;
    var x = (sc.pos[0] - cam.x) * s + vw / 2, y = (sc.pos[1] - cam.y) * s + vh / 2;
    rider.el.style.opacity = sc.riderA;
    flyer.el.style.display = 'none'; stars.el.style.display = 'none';

    // heading from the route around the rider
    var dir = -1, tilt = 0;
    var L = legs[sc.leg];
    if (L && L.mode === 'bike') {
      var km = sc.legKm !== undefined ? sc.legKm : (sc.reached > sc.leg ? L.k1 : L.k0);
      var a = along(L, Math.max(L.k0, km - 25)), b = along(L, Math.min(L.k1, km + 25));
      var dx = b[0] - a[0], dy = b[1] - a[1];
      if (Math.abs(dx) > 0.5) dir = dx < 0 ? -1 : 1;
    }
    var pedal = Math.floor((sc.km / KM_PER_PX) * s / FRAME_PX) % 2 ? 'B' : 'A';

    if (sc.flying) {
      var P = legs[sc.leg], t = sc.planeK, e = 0.01;
      var p0 = along(P, Math.max(0, t - e)), p1 = along(P, Math.min(1, t + e));
      var fdx = p1[0] - p0[0], fdy = p1[1] - p0[1];
      var fdir = fdx < 0 ? -1 : 1;
      var ang = Math.max(-30, Math.min(30, Math.atan2(fdy, Math.abs(fdx)) * 180 / Math.PI * fdir));
      rider.show(Math.floor(now / 90) % 2 ? 'planeA' : 'planeB', fdir < 0);
      put(rider, x, y, ang, k * (1 + 0.25 * Math.sin(Math.PI * t)));
      return;
    }
    if (sc.crash >= 0) { crash(sc.crash, x, y, k, dir, now); return; }
    rider.show('bike' + pedal, dir < 0);
    put(rider, x, y, tilt, k);
  }

  // Crash at Kutaisi, driven by scroll (c from 0 to 1), drawn around the crash point (x, y).
  function crash(c, x, y, k, dir, now) {
    var H = 22 * 4 * k;
    if (c < 0.3) {   // wobble
      var w = reduce ? 0 : Math.sin(c * 70) * 14 * (c / 0.3);
      rider.show('bike' + (Math.floor(c * 40) % 2 ? 'A' : 'B'), dir < 0);
      put(rider, x, y, w, k);
      return;
    }
    if (c < 0.42) {  // goes over the handlebars
      var u = (c - 0.3) / 0.12;
      rider.show('bikeA', dir < 0);
      put(rider, x + dir * 14 * u * k, y, dir * 65 * u, k);
      return;
    }
    // bike tumbles to a stop upside down, wheels spinning; rider flies and lands
    var v = smooth(0.42, 0.7, c);
    var spin = Math.floor(now / 110) % 2 ? 'A' : 'B';
    rider.show('bikeEmpty' + spin, dir < 0);
    put(rider, x + dir * (14 + 30 * v) * k, y - H * v * 0.8, dir * (65 + 115 * v), k);
    flyer.el.style.display = '';
    var f = smooth(0.42, 0.78, c);
    var fx = x + dir * (30 + 75 * f) * k, fy = y - 70 * k - Math.sin(Math.PI * f) * 90 * k + 70 * k * f;
    if (f < 1) { flyer.show('jump', dir < 0); put(flyer, fx, fy, dir * 360 * f, k); }
    else { flyer.show('lying', dir < 0); put(flyer, fx, y, 0, k); }
    if (c > 0.82) {
      stars.el.style.display = '';
      stars.show(Math.floor(now / 260) % 2 ? 'dizzyA' : 'dizzyB', false);
      put(stars, fx + dir * 30 * k, y - 40 * k, 0, k);
    }
  }

  function odometer(sc) {
    var km = Math.round(sc.km), mi = Math.round(sc.km / KM_PER_MI);
    var txt = 'biked ' + mi.toLocaleString('en-US') + ' mi / ' + km.toLocaleString('en-US') + ' km';
    var html = txt + (sc.flying ? ' <span class="sr-fly">(flying)</span>' : '');
    if (odo.innerHTML !== html) odo.innerHTML = html;
    odo.style.opacity = sc.odoA;
  }

  function frame(now) {
    var st = storyState(), sc = scene(st);
    if (!cam) cam = { x: sc.cam.x, y: sc.cam.y, s: sc.cam.s };
    var e = reduce ? 1 : EASE;
    var ns = Math.exp(lerp(Math.log(cam.s), Math.log(sc.cam.s), e));
    var nx = lerp(cam.x, sc.cam.x, e), ny = lerp(cam.y, sc.cam.y, e);
    if (Math.abs(ns - sc.cam.s) / sc.cam.s < 1e-4 && Math.abs(nx - sc.cam.x) * ns < 0.2 && Math.abs(ny - sc.cam.y) * ns < 0.2) { ns = sc.cam.s; nx = sc.cam.x; ny = sc.cam.y; }
    var moved = ns !== cam.s || nx !== cam.x || ny !== cam.y;
    cam.s = ns; cam.x = nx; cam.y = ny;
    var key = [st.phase, st.t, st.leg, st.stop, sc.reached, Math.round(sc.km * 10)].join('|');
    if (moved || dirty || key !== lastKey) { draw(sc); dirty = false; lastKey = key; }
    sprites(sc, now);
    odometer(sc);
    title.style.opacity = sc.titleA;
    title.style.visibility = sc.titleA > 0 ? '' : 'hidden';
    var max = document.documentElement.scrollHeight - vh;
    if (tabs) tabs.classList.toggle('is-open', max > 0 && window.scrollY / max >= NAV_AT);
    requestAnimationFrame(frame);
  }

  layout();
  window.addEventListener('resize', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dirty = true; });
  requestAnimationFrame(frame);
})();
