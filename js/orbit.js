// Essays orbiting the black hole on the Thoughts page, plus shooting stars.
// The essays are the <article class="post"> entries in blog.html: to add one, add an article there
// (time, h3 > a with the link, p with the description). This script reads them, so nothing here changes.
// Each essay gets its own orbit around the black hole. Scroll (or pinch) to move closer.
// Clicking an essay shows its description first, with a link to open it.
// Without WebGL, without JS, or with reduced motion, the plain list in blog.html is shown instead.
(function () {
  var bh = window.blackhole;
  var posts = Array.prototype.slice.call(document.querySelectorAll('main article.post'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!bh || reduce || !posts.length) return;

  var ORBIT_PERIOD = 150;      // seconds for one orbit at radius 20 (further out is slower, like planets)
  var R_MIN = 17, R_MAX = 27;  // orbit radii, in the same units as the black hole (the disk ends at 14)
  var SHADOW = 2.6;            // apparent radius of the black hole's shadow
  var STAR_EVERY = [2.5, 6];   // seconds between shooting stars (random in this range)

  var essays = posts.map(function (el, i) {
    var a = el.querySelector('h3 a') || el.querySelector('a');
    var t = el.querySelector('time');
    var d = el.querySelector('p');
    var n = posts.length;
    return {
      title: a ? a.textContent.trim() : 'Untitled',
      href: a ? a.getAttribute('href') : '#',
      date: t ? t.textContent.trim() : '',
      desc: d ? d.textContent.trim() : '',
      r: n > 1 ? R_MIN + (R_MAX - R_MIN) * ((i * 0.618) % 1) : (R_MIN + R_MAX) / 2,
      inc: ((i * 0.37) % 0.34) - 0.17,     // tilt of the orbit against the disk
      node: i * 1.3,                       // direction the tilt leans
      phase: i * 2.39996,                  // golden angle, so the essays start spread out
      speed: 1
    };
  });

  document.body.classList.add('orbit');

  // ---- layer of essay labels ----
  var layer = document.createElement('div');
  layer.className = 'orbit-layer';
  document.body.appendChild(layer);
  essays.forEach(function (e, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'orbit-essay';
    b.innerHTML = '<span class="orbit-dot" aria-hidden="true"></span><span class="orbit-title"></span>';
    b.querySelector('.orbit-title').textContent = e.title;
    b.setAttribute('aria-label', e.title + ', show description');
    b.addEventListener('click', function (ev) { ev.stopPropagation(); openCard(i); });
    b.addEventListener('pointerenter', function () { e.hover = true; });
    b.addEventListener('pointerleave', function () { e.hover = false; });
    b.addEventListener('focus', function () { e.hover = true; });
    b.addEventListener('blur', function () { e.hover = false; });
    layer.appendChild(b);
    e.el = b;
  });

  // ---- description card ----
  var card = document.createElement('div');
  card.className = 'essay-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'essay-card-title');
  card.hidden = true;
  card.innerHTML = '<p class="muted essay-card-date"></p><h2 id="essay-card-title"></h2><p class="essay-card-desc"></p>' +
    '<p class="essay-card-actions"><a class="essay-card-open" href="#">open essay &gt;</a>' +
    '<button type="button" class="essay-card-close">close</button></p>';
  document.body.appendChild(card);
  var open = -1;
  function openCard(i) {
    var e = essays[i];
    open = i;
    card.querySelector('.essay-card-date').textContent = e.date;
    card.querySelector('h2').textContent = e.title;
    card.querySelector('.essay-card-desc').textContent = e.desc;
    card.querySelector('.essay-card-open').setAttribute('href', e.href);
    card.hidden = false;
    essays.forEach(function (x, j) { x.el.classList.toggle('is-open', j === i); });
    card.querySelector('.essay-card-open').focus({ preventScroll: true });
  }
  function closeCard() {
    if (open < 0) return;
    var back = essays[open].el;
    open = -1;
    card.hidden = true;
    essays.forEach(function (x) { x.el.classList.remove('is-open'); });
    if (card.contains(document.activeElement)) back.focus({ preventScroll: true });
  }
  card.querySelector('.essay-card-close').addEventListener('click', closeCard);
  card.addEventListener('click', function (ev) { ev.stopPropagation(); });
  document.addEventListener('click', function (ev) {
    if (open >= 0 && !ev.target.closest('.essay-card,.orbit-essay,.tabs,.view-toggle')) closeCard();
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeCard(); });

  // While the pointer is on an essay or the card (or the card is open), the view stops turning.
  var overUI = false;
  document.addEventListener('pointerover', function (ev) {
    overUI = !!ev.target.closest('.orbit-essay,.essay-card,.tabs,.view-toggle');
  });

  // ---- list / orbit toggle (also the easy way to read the list on a phone) ----
  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'view-toggle';
  document.body.appendChild(toggle);
  function setMode(orbit) {
    document.body.classList.toggle('orbit', orbit);
    toggle.textContent = orbit ? '[list view]' : '[orbit view]';
    if (!orbit) closeCard();
  }
  toggle.addEventListener('click', function () { setMode(!document.body.classList.contains('orbit')); });
  setMode(true);

  var hint = document.createElement('p');
  hint.className = 'orbit-hint muted';
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  hint.textContent = touch ? 'pinch to move closer. tap an essay.' : 'scroll to move closer. click an essay.';
  document.body.appendChild(hint);
  var hintGone = false;
  function dropHint() { if (!hintGone) { hintGone = true; hint.classList.add('is-gone'); } }
  window.addEventListener('wheel', dropHint, { passive: true });
  window.addEventListener('touchmove', dropHint, { passive: true });
  layer.addEventListener('click', dropHint);

  // ---- shooting stars, drawn on their own canvas just above the black hole ----
  var sky = document.createElement('canvas');
  sky.className = 'shooting-stars';
  sky.setAttribute('aria-hidden', 'true');
  bh.canvas.insertAdjacentElement('afterend', sky);
  var sctx = sky.getContext('2d');
  var meteors = [], nextStar = 1.5 + Math.random() * 2;
  function rand(a, b) { return a + Math.random() * (b - a); }
  function spawnMeteor(W, H) {
    var fromLeft = Math.random() < 0.5;
    var ang = rand(0.25, 0.65);                       // radians below horizontal
    meteors.push({
      x: fromLeft ? rand(-0.1, 0.5) * W : rand(0.5, 1.1) * W,
      y: rand(-0.05, 0.45) * H,
      dx: (fromLeft ? 1 : -1) * Math.cos(ang), dy: Math.sin(ang),
      v: rand(700, 1200), len: rand(110, 240), life: rand(0.7, 1.2), age: 0
    });
  }
  function drawMeteors(dt) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight;
    if (sky.width !== Math.round(W * dpr) || sky.height !== Math.round(H * dpr)) {
      sky.width = Math.round(W * dpr); sky.height = Math.round(H * dpr);
    }
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, W, H);
    nextStar -= dt;
    if (nextStar <= 0) { spawnMeteor(W, H); nextStar = rand(STAR_EVERY[0], STAR_EVERY[1]); }
    meteors = meteors.filter(function (m) { return m.age < m.life; });
    meteors.forEach(function (m) {
      m.age += dt;
      m.x += m.dx * m.v * dt; m.y += m.dy * m.v * dt;
      var p = m.age / m.life;
      var a = Math.min(1, p * 6) * (1 - p);           // quick fade in, slow fade out
      var tx = m.x - m.dx * m.len, ty = m.y - m.dy * m.len;
      var g = sctx.createLinearGradient(m.x, m.y, tx, ty);
      g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      sctx.strokeStyle = g; sctx.lineWidth = 1.5; sctx.lineCap = 'round';
      sctx.beginPath(); sctx.moveTo(m.x, m.y); sctx.lineTo(tx, ty); sctx.stroke();
      sctx.fillStyle = 'rgba(255,255,255,' + a + ')';
      sctx.fillRect(m.x - 1, m.y - 1, 2, 2);
    });
  }

  // ---- place the essays every frame, using the same camera as the black hole shader ----
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; }

  bh.hooks.push(function (now, dt) {
    bh.hold = overUI || open >= 0;
    drawMeteors(dt);
    if (!document.body.classList.contains('orbit')) return;

    var v = bh.view, D = v.dist;
    var cam = [D * Math.cos(v.elev) * Math.sin(v.azim), D * Math.sin(v.elev), D * Math.cos(v.elev) * Math.cos(v.azim)];
    var fw = norm([-cam[0], -cam[1], -cam[2]]);
    var rt = norm(cross(fw, [0, 1, 0]));
    var up = cross(rt, fw);
    var cr = Math.cos(v.roll), sr = Math.sin(v.roll);
    var W = window.innerWidth, H = window.innerHeight, S = Math.min(W, H);
    var shadowPx = SHADOW * 1.55 / D * S;

    // measure the labels first (reading layout), then move them (writing), so the browser lays out once
    essays.forEach(function (e) {
      e.w = e.el.offsetWidth;
      e.dotX = e.el.querySelector('.orbit-dot').offsetLeft + 3;
    });

    essays.forEach(function (e) {
      // ease the orbit to a stop while the essay is hovered or open
      var want = (e.hover || essays.indexOf(e) === open) ? 0 : 1;
      e.speed += (want - e.speed) * Math.min(1, dt * 5);
      e.phase -= dt * e.speed * (2 * Math.PI / ORBIT_PERIOD) * Math.pow(20 / e.r, 1.5);

      // position on a circle in the disk plane, tilted by inc around the node direction
      var x = e.r * Math.cos(e.phase), z = e.r * Math.sin(e.phase);
      var y = -z * Math.sin(e.inc); z = z * Math.cos(e.inc);
      var cn = Math.cos(e.node), sn = Math.sin(e.node);
      var P = [x * cn + z * sn, y, -x * sn + z * cn];

      var rel = sub(P, cam);
      var depth = dot(rel, fw);
      if (depth < 4) { e.el.style.visibility = 'hidden'; return; }
      var cx = 1.55 * dot(rel, rt) / depth, cy = 1.55 * dot(rel, up) / depth;
      var sx = cr * cx - sr * cy, sy = sr * cx + cr * cy;    // undo the shader's roll
      var X = W / 2 + sx * S, Y = H / 2 - sy * S;

      var behind = dot(P, fw) > 0;                           // on the far side of the black hole
      var hidden = behind && Math.hypot(X - W / 2, Y - H / 2) < shadowPx * 1.2;
      var scale = Math.max(0.6, Math.min(2.4, 46 / depth));
      // on the right half of the screen the title goes left of the dot, so it never runs off the edge
      var left = X > W / 2;
      if (left !== e.left) { e.left = left; e.el.classList.toggle('is-left', left); return; }
      var ox = e.dotX;
      e.el.style.visibility = 'visible';
      e.el.style.transformOrigin = ox + 'px 50%';
      e.el.style.transform = 'translate(' + (X - ox).toFixed(1) + 'px,' + Y.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
      e.el.style.opacity = hidden ? 0.06 : (behind ? 0.6 : 1);
      e.el.style.pointerEvents = hidden ? 'none' : '';
      e.el.style.zIndex = Math.round(1000 - depth * 10);
    });
  });
})();
