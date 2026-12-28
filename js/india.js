/* India essay: lays the article out into a notebook on a train desk. Scrolling turns the pages, then the view
   lifts to the mirror. The table, tea, pen, hand, wall and mirror frame are pictures in img/india/ (rendered by the
   scripts in tools/india/). The paper with its stains and cuts, the steam and the sounds are made here. */
(function () {
  var body = document.body, log = document.getElementById('log');
  var btnPlain = document.getElementById('plain'), btnSound = document.getElementById('sound');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STRIPS = 12;         // how many slices the turning page bends in
  var TURN = 640;         // pixels of scrolling per page turn
  var BOUNCE = 1;         // strength of the train's bumps (0 = none)
  var EYE = 1500;         // camera distance

  var frame = 0, deskEl, stage, world, book, R, papers, sheet, stash, hand, wall, cup, pen, ticket, steam, sun, spacer, after, blocks = [];
  var auto = false, pages = [], N = 0, two = true, W = 0, H = 0, edge = 0, mirrorZ = 0, vw = 0, vh = 0;
  var pos = 0, shown = -1, built = -1, on = false, lastScroll = 0, raf = 0, prev = 0;

  function el(cls, parent, tag) {
    var e = document.createElement(tag || 'div'); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e;
  }
  function css(e, o) { for (var k in o) e.style[k] = typeof o[k] === 'number' ? o[k] + 'px' : o[k]; return e; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  /* ---------- worn paper ---------- */
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function paper(seed) {                   // one sheet: its outline with cuts and frayed edges, and its stained surface
    var q = rng(seed * 7919 + 11), d = Math.min(2, Math.max(1.25, devicePixelRatio || 1)), i, x, y, k;
    var c = document.createElement('canvas'); c.width = W * d; c.height = H * d; var g = c.getContext('2d'); g.scale(d, d); g.lineJoin = 'round';
    var pts = [[0, 0]];
    function edge(len, put, corner) {
      var n = Math.round(len / 7), wob = 0, next = 6 + q() * 26;
      for (var i = 1; i < n; i++) {
        wob = wob * .72 + (q() - .45) * 1.5; var a = i * len / n;
        if (--next < 0 && i > 3 && i < n - 4) {          // a cut: some are nicks, a few run deep
          var deep = q() < .3 ? 16 + q() * 26 : 4 + q() * 7, lean = (q() - .5) * deep * .7, wide = 1.2 + deep * .07;
          put(a - wide, .6); put(a + lean * .55, deep * .55); put(a + lean, deep); put(a + lean * .5 + wide * .8, deep * .5); put(a + wide * 1.4, .8); next = 14 + q() * 34;
        } else put(a, Math.max(0, wob + .8) + (corner && i > n - 4 ? (i - n + 4) * corner : 0));
      }
    }
    var tr = q() < .6 ? 1.4 + q() * 3.4 : 0, br = q() < .7 ? 1.6 + q() * 4 : 0;
    edge(W, function (a, z) { pts.push([a, z]); }, tr);
    edge(H, function (a, z) { pts.push([W - z, a]); }, br);
    edge(W, function (a, z) { pts.push([W - a, H - z]); }, 0);
    pts.push([0, H]);
    function outline() { g.beginPath(); pts.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); }
    function soft(x, y, r, col, a) { var m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(' + col + ',' + a + ')'); m.addColorStop(.6, 'rgba(' + col + ',' + a * .55 + ')'); m.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.fillStyle = '#efe3c4'; g.fillRect(0, 0, W, H);
    for (i = 0; i < 46; i++) soft(q() * W, q() * H, W * (.08 + q() * .3), q() < .5 ? '255,246,214' : '150,104,48', .035 + q() * .055);
    for (i = 0; i < 700; i++) { x = q() * W; y = q() * H; k = q() * 6.28; g.strokeStyle = q() < .5 ? 'rgba(110,76,36,.10)' : 'rgba(255,250,228,.22)'; g.lineWidth = .5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(k) * 4, y + Math.sin(k) * 4, x + Math.cos(k + .7) * 9, y + Math.sin(k + .7) * 9); g.stroke(); }
    // ruled lines, a little faded where the paper has been wet
    var lh = paper.lh, off = paper.off; g.lineWidth = 1;
    for (y = off; y < H - 8; y += lh) for (x = 0; x < W; x += 24) { g.strokeStyle = 'rgba(74,108,138,' + (.26 + q() * .14) + ')'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24, y); g.stroke(); }
    g.strokeStyle = 'rgba(178,62,52,.36)'; g.beginPath(); g.moveTo(paper.margin, 0); g.lineTo(paper.margin, H); g.stroke();
    // water marks: pale inside, with a brown tide line
    function tide(x, y, r, a) {
      var n = 120, w = [], z = [q() * 6, q() * 6, q() * 6, q() * 6];
      for (var i = 0; i < n; i++) { var t = i / n * 6.283, m = r * (1 + .09 * Math.sin(t * 2 + z[0]) + .07 * Math.sin(t * 3 + z[1]) + .035 * Math.sin(t * 6 + z[2]) + .015 * Math.sin(t * 13 + z[3])); w.push([x + Math.cos(t) * m, y + Math.sin(t) * m]); }
      function ring() { g.beginPath(); w.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); }
      var m = g.createRadialGradient(x, y, r * .2, x, y, r * 1.15); m.addColorStop(0, 'rgba(158,106,46,' + a * .10 + ')'); m.addColorStop(1, 'rgba(150,96,38,' + a * .30 + ')'); ring(); g.fillStyle = m; g.fill();
      [[12, .05], [7, .08], [3.5, .14], [1.6, .2], [.8, .26]].forEach(function (s) { ring(); g.lineWidth = s[0]; g.strokeStyle = 'rgba(112,64,20,' + a * s[1] + ')'; g.stroke(); });
    }
    if (seed % 2) tide(W * (q() < .5 ? .96 : .1), H * (.75 + q() * .3), W * (.2 + q() * .16), .8); else tide(W * (.6 + q() * .4), -H * .01, W * (.16 + q() * .16), .75);
    // the bottom of a tea cup, then drips from it
    if (seed % 3 !== 1) {
      x = W * (.25 + q() * .6); y = H * (.2 + q() * .65); var cr = W * .13;
      for (i = 0; i < 70; i++) { k = i / 70 * 6.283; g.lineWidth = 2 + 2.6 * Math.abs(Math.sin(k * 1.5 + seed)); g.strokeStyle = 'rgba(118,66,20,' + (.08 + .2 * Math.pow(Math.abs(Math.sin(k * .5 + seed)), 2)) + ')'; g.beginPath(); g.arc(x, y, cr + Math.sin(k * 4) * .5, k, k + .1); g.stroke(); }
      for (i = 0; i < 9; i++) { k = q() * 6.283; var rr = cr * (1.1 + q() * .9), s = .8 + q() * q() * 5; g.beginPath(); g.ellipse(x + Math.cos(k) * rr, y + Math.sin(k) * rr, s, s * .85, k, 0, 7); g.fillStyle = 'rgba(126,72,24,.2)'; g.fill(); g.lineWidth = .7; g.strokeStyle = 'rgba(100,54,16,.32)'; g.stroke(); }
    }
    for (i = 0; i < 3; i++) soft(q() * W, q() * H, 8 + q() * 22, '120,82,30', .2);                       // oily thumbs
    for (i = 0; i < 60; i++) { g.fillStyle = 'rgba(128,78,30,' + (.08 + q() * .22) + ')'; g.beginPath(); g.arc(q() * W, q() * H, .4 + q() * q() * 2, 0, 7); g.fill(); } // foxing
    // creases from being shoved in a bag
    function crease(x1, y1, x2, y2, a) { var n = 14, ox = 0; for (var i = 0; i < n; i++) { var f = i / n, e = (i + 1) / n, o2 = (q() - .5) * 2; g.lineWidth = 1.1; g.strokeStyle = 'rgba(88,56,22,' + a * (.5 + q() * .5) + ')'; g.beginPath(); g.moveTo(x1 + (x2 - x1) * f + ox, y1 + (y2 - y1) * f + ox); g.lineTo(x1 + (x2 - x1) * e + o2, y1 + (y2 - y1) * e + o2); g.stroke(); g.strokeStyle = 'rgba(255,250,230,' + a * 1.5 + ')'; g.beginPath(); g.moveTo(x1 + (x2 - x1) * f + ox + 1.3, y1 + (y2 - y1) * f + ox + 1.2); g.lineTo(x1 + (x2 - x1) * e + o2 + 1.3, y1 + (y2 - y1) * e + o2 + 1.2); g.stroke(); ox = o2; } }
    crease(W, H * (.8 + q() * .08), W * (.72 + q() * .1), H, .3); crease(0, H * (.48 + q() * .05), W, H * (.47 + q() * .05), .15);
    if (q() < .7) crease(W * (.72 + q() * .1), 0, W, H * (.1 + q() * .08), .26); if (q() < .5) crease(W * (.2 + q() * .5), 0, W * (.3 + q() * .5), H, .11);
    // grime and fraying along the edges
    [[70, .035], [40, .05], [20, .07], [9, .10], [4, .15]].forEach(function (s) { outline(); g.lineWidth = s[0]; g.strokeStyle = 'rgba(104,64,22,' + s[1] + ')'; g.stroke(); });
    outline(); g.lineWidth = 2.4; g.strokeStyle = 'rgba(250,240,212,.75)'; g.stroke(); outline(); g.lineWidth = .8; g.strokeStyle = 'rgba(92,58,22,.55)'; g.stroke();
    var gut = g.createLinearGradient(0, 0, W * .16, 0); gut.addColorStop(0, 'rgba(60,32,8,.32)'); gut.addColorStop(.3, 'rgba(60,32,8,.10)'); gut.addColorStop(1, 'rgba(60,32,8,0)'); g.fillStyle = gut; g.fillRect(0, 0, W, H);
    wires(g, 0, true);
    var poly = pts.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; });
    return { url: 'url(' + c.toDataURL('image/jpeg', .86) + ')', clip: 'polygon(' + poly.map(function (p) { return p[0] + 'px ' + p[1] + 'px'; }).join() + ')',
      back: 'polygon(' + poly.map(function (p) { return Math.round((W - p[0]) * 10) / 10 + 'px ' + p[1] + 'px'; }).join() + ')' };
  }
  function wires(g, x0, onPage) {          // the spiral: holes and the half of each loop that lies on the page, or the half outside it
    var gap = paper.gap, n = Math.floor((H - gap) / gap), top = (H - (n - 1) * gap) / 2, hx = paper.hole;
    for (var i = 0; i < n; i++) {
      var y = top + i * gap;
      if (onPage) { g.fillStyle = '#23150b'; g.beginPath(); g.ellipse(hx, y, gap * .17, gap * .17, 0, 0, 7); g.fill(); g.lineWidth = .8; g.strokeStyle = 'rgba(255,246,220,.6)'; g.beginPath(); g.arc(hx, y, gap * .19, .4, 2.6); g.stroke(); }
      [-gap * .1, gap * .1].forEach(function (o) {
        function wire(w, col, dy) { g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.beginPath(); if (onPage) { g.moveTo(hx, y + o * .5 + dy); g.quadraticCurveTo(hx * .5, y + o - gap * .10 + dy, -2, y + o - gap * .08 + dy); } else { g.moveTo(x0 + 2, y + o - gap * .08 + dy); g.quadraticCurveTo(x0 - gap * .42, y + o - gap * .04 + dy, x0 - gap * .40, y + o + gap * .10 + dy); } g.stroke(); }
        wire(gap * .13, 'rgba(20,10,4,.45)', 2.2); wire(gap * .115, '#3b3a38', 0); wire(gap * .07, '#8d8b86', -.3); wire(gap * .028, '#f1eee6', -gap * .022);
      });
    }
  }

  /* ---------- the hand: 14 frames of one turn plus an open one, 5 to a row, with the grip at GRIP ---------- */
  var FRAMES = 14, CELL = 720, GRIP = [75 / 320, 95 / 320], sprite = new Image(); sprite.src = 'img/india/hand.webp';
  function drawHand(f) {
    if (hand.f === f || !sprite.complete || !sprite.naturalWidth) return; hand.f = f;
    var g = hand.getContext('2d'); g.clearRect(0, 0, CELL, CELL); g.drawImage(sprite, f % 5 * CELL, Math.floor(f / 5) * CELL, CELL, CELL, 0, 0, CELL, CELL);
  }

  /* ---------- laying the text out into pages ---------- */
  function paginate() {
    var fs = parseFloat(body.style.getPropertyValue('--fs')), lh = parseFloat(body.style.getPropertyValue('--line-h'));
    var padT = lh * 1.5, lines = Math.floor((H - padT - 34) / lh), inH = lines * lh, padX = paper.margin + W * .022;
    pages = [];
    function fresh() {
      var p = el('pg', book); css(p, { width: W, height: H }); 
      p.inn = el('pg-in', p); css(p.inn, { left: padX, right: W * .055, top: padT, height: inH });
      p.box = el('', p.inn); p.box.style.display = 'flow-root'; p.box.className = 'pg-in'; css(p.box, { position: 'static', overflow: 'visible' });
      pages.push(p); return p;
    }
    // margins below the last line don't count
    function fits(p) { var l = p.box.lastElementChild; return !l || l.getBoundingClientRect().bottom - p.box.getBoundingClientRect().top <= inH + 2; }
    function breaks(n) { // every place a line may break inside n
      var out = [], tw = document.createTreeWalker(n, 4), t, re, m;
      while ((t = tw.nextNode())) { re = /\s+/g; while ((m = re.exec(t.data))) if (m.index + m[0].length < t.data.length || t !== n.lastChild) out.push([t, m.index + m[0].length]); }
      return out;
    }
    function piece(n, from, to) {
      var r = document.createRange(), c = n.cloneNode(false);
      from ? r.setStart(from[0], from[1]) : r.setStart(n, 0); to ? r.setEnd(to[0], to[1]) : r.setEnd(n, n.childNodes.length);
      c.appendChild(r.cloneContents()); return c;
    }
    var p = fresh();
    blocks.forEach(function (b) {
      b = b.cloneNode(true); if (b.tagName !== 'FIGURE') shaky(b);
      var c = b.cloneNode(true); p.box.appendChild(c);
      if (fits(p)) return;
      p.box.removeChild(c);
      if (b.tagName === 'P') {
        var from = null, br = breaks(b), start = 0;
        for (;;) {
          var lo = start, hi = br.length, best = -1, test = piece(b, from, null);
          p.box.appendChild(test); if (fits(p)) return; p.box.removeChild(test);
          while (lo < hi) { var mid = (lo + hi) >> 1; test = piece(b, from, br[mid]); p.box.appendChild(test); if (fits(p)) { best = mid; lo = mid + 1; } else hi = mid; p.box.removeChild(test); }
          // at least two lines on each side of a break, so nothing dangles
          if (best >= 0) { test = piece(b, from, br[best]); p.box.appendChild(test); if (test.offsetHeight < lh * 1.5) { p.box.removeChild(test); best = -1; } }
          if (best < 0 && (!p.box.children.length || (p.box.children.length === 1 && p.box.firstChild.tagName === 'H2'))) best = start; // always move forward
          if (best >= br.length) { p.box.appendChild(piece(b, from, null)); return; }
          if (best >= 0) { from = br[best]; start = best + 1; }
          carry(); p = fresh2();
        }
      }
      carry(); p = fresh2(); p.box.appendChild(c);
    });
    var held = null;
    function carry() { var l = p.box.lastElementChild; held = l && l.tagName === 'H2' ? l : null; if (held) held.remove(); } // a heading never ends a page
    function fresh2() { var q = fresh(); if (held) q.box.appendChild(held); held = null; return q; }
    pages.forEach(function (q, i) { var n = el('num', q, 'span'); n.textContent = i + 1; });
  }

  // nobody writes on a perfectly straight line: nudge every word a little
  function shaky(n) {
    var tw = document.createTreeWalker(n, 4), all = [], t; while ((t = tw.nextNode())) all.push(t);
    all.forEach(function (t) {
      var f = document.createDocumentFragment();
      t.data.split(/(\s+)/).forEach(function (w) {
        if (!w) return; if (/^\s/.test(w)) return f.appendChild(document.createTextNode(w));
        var i = document.createElement('i'); i.textContent = w; shaky.y = (shaky.y || 0) * .7 + (Math.random() - .5) * .07;
        i.style.cssText = 'transform:translateY(' + shaky.y.toFixed(3) + 'em) rotate(' + ((Math.random() - .5) * 2.4).toFixed(2) + 'deg);opacity:' + (.88 + Math.random() * .12).toFixed(2); f.appendChild(i);
      });
      t.parentNode.replaceChild(f, t);
    });
  }

  /* ---------- building the scene ---------- */
  function build() {
    if (stage) { stage.remove(); spacer.remove(); after.remove(); }
    vw = innerWidth; vh = innerHeight; two = vw >= 860;
    if (two) { H = Math.min(vh * .87, 940); W = H * .7; }
    else { W = Math.min(vw - 40, 560); H = Math.min(vh - 158, W * 1.62); }
    var fs = clamp(W / 26.5, 17, 23), lh = Math.round(fs * 1.52);
    paper.lh = lh; paper.gap = Math.max(16, H / 34); paper.hole = paper.gap * .62; paper.margin = W * .115; paper.off = lh * 1.5 + lh * .84;
    body.style.setProperty('--fs', fs + 'px'); body.style.setProperty('--line-h', lh + 'px');
    body.classList.add('book');

    stage = el('stage', body); stage.style.perspective = EYE + 'px'; stage.style.perspectiveOrigin = '50% 50%';
    world = el('world', stage);
    edge = vh * .5 + 150;
    var dw = Math.max(vw * 1.7, 1500), dh = edge + vh * .8;
    deskEl = el('desk', world); css(deskEl, { left: -dw / 2, top: -edge, width: dw, height: dh });

    book = el('book3', world);
    papers = [1, 2, 3, 4, 5, 6, 7].map(paper);
    css(el('cover', book), { left: -4, top: -H / 2 - 5, width: W + 10, height: H + 11 });
    [[5, 4, 3], [3, 2.5, 1], [1.5, 1, 4]].forEach(function (u, i) {      // the pages still to come, not quite lined up
      var p = el('pg under', book), v = papers[u[2]]; css(p, { left: u[0], top: -H / 2 + u[1], width: W, height: H, backgroundImage: v.url, clipPath: v.clip, transform: 'translateZ(' + (.25 + i * .25) + 'px)' }); p.style.webkitClipPath = v.clip;
    });
    var coil = el('coil', book, 'canvas'), cd = Math.min(2, devicePixelRatio || 1) , cw = Math.ceil(paper.gap); coil.width = cw * cd; coil.height = H * cd; css(coil, { left: -cw + 1, top: -H / 2, width: cw, height: H });
    var cg = coil.getContext('2d'); cg.scale(cd, cd); wires(cg, cw - 1, false);
    paginate();

    R = pages; N = R.length;
    R.forEach(function (p, k) { p.v = papers[k % papers.length]; css(p, { left: 0, top: -H / 2, backgroundImage: p.v.url, clipPath: p.v.clip, transform: 'translateZ(1px)' }); p.style.webkitClipPath = p.v.clip; });
    sheet = el('sheet3', book); sheet.style.left = sheet.style.top = '0'; sheet.style.display = 'none';
    stash = el('pg verso', book); css(stash, { left: -W, top: -H / 2, width: W, height: H, display: 'none' }); el('tex', stash);
    hand = el('hand', stage, 'canvas'); hand.width = hand.height = CELL; hand.style.display = 'none';
    [[1, 'Next page'], [-1, 'Previous page']].forEach(function (d) {
      var b = el('corner', book, 'button'); b.type = 'button'; b.setAttribute('aria-label', d[1]);
      css(b, { width: Math.max(44, W * .13), height: H * .22, top: H / 2 - H * .22, left: d[0] > 0 ? W - Math.max(44, W * .13) : 0 });
      b.style.transform = 'translateZ(2px)';
      b.addEventListener('click', function () { go(d[0]); });
    });

    makeProps(); makeWall();
    sun = el('sun', stage); sun.shade = el('', sun);
    spacer = el('', body); css(spacer, { height: (N - 1) * TURN + 380 + vh * 1.5 + vh, position: 'relative' }); spacer.setAttribute('aria-hidden', 'true');
    after = el('after', body); after.innerHTML = '<a href="blog.html">back to my thoughts</a>';
    shown = built = -1;
  }

  function makeProps() {
    var room = (vw - W) / 2, r = two ? clamp(room * .27, 56, 100) : 50, c = r / .86;   // c: pixels per unit of the renders
    cup = el('cup', world); cup.r = r;
    cup.x = two ? Math.min(W / 2 + 44 + r, vw / 2 - r * .8) : vw / 2 - r * .75; cup.y = two ? -H * .24 : -H / 2 - r * .35;
    css(cup, { width: c * 5.6, height: c * 4.6, left: c * (.55 - 2.8), top: c * (.45 - 2.3) });
    if (two && room > 210) {
      pen = el('pen', world); var u = Math.min(84, room * .3); css(pen, { width: u * 3.4, height: u * 5, left: W / 2 + room * .52 - u * 1.7, top: H * .20 - u * 2.1 });
      ticket = el('ticket', world); ticket.innerHTML = '<b>ONE WAY</b><span>NEW DELHI<br>to BIHAR</span><em>this portion to be kept by the traveler</em>'; css(ticket, { left: -W / 2 - room * .56 - 100, top: -H * .27 });
    } else pen = ticket = null;
    steam = el('steam', stage, 'canvas'); steam.width = 200; steam.height = 320; css(steam, { width: r * 2.9, height: r * 5.2, left: 0, top: 0 });
  }

  function makeWall() {
    var ww = Math.max(vw * 1.5, 1400), wh = vh * 1.02;
    mirrorZ = vh * .465;
    wall = el('wall', world); css(wall, { width: ww, height: wh, left: -ww / 2, top: -edge - wh - 3 }); wall.style.transform = 'translateZ(2px) rotateX(-90deg)';
    // the frame picture is 6 x 7 units, with the glass 4.7 x 5.7 in the middle of it
    var un = Math.min(vh * .74 / 7, vw * .98 / 6), m = el('mirror', wall); css(m, { width: un * 6, height: un * 7, left: ww / 2 - un * 3, bottom: mirrorZ - un * 3.5 + vh * .015 });
    var VW = 600, VH = Math.round(600 * 5.7 / 4.7), b = VH, words = ['What is your', 'next adventure?'], size = 92, y0 = 122;
    var text = words.map(function (w, i) { return '<text x="300" y="' + (y0 + i * size * .92) + '" text-anchor="middle" font-family="Caveat,cursive" font-weight="600" font-size="' + size + '">' + w + '</text>'; }).join('');
    var yb = y0 + (words.length - 1) * size * .92, drip = '';
    [[128, 40], [262, 74], [431, 52], [486, 30]].forEach(function (d) { drip += '<path d="M' + d[0] + ' ' + (yb - 4) + 'q3 ' + d[1] / 2 + ' 0 ' + d[1] + '" stroke="#000" stroke-width="3.5" stroke-linecap="round" fill="none"/>'; });
    m.innerHTML = '<div class="glass"><svg viewBox="0 0 600 ' + VH + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A fogged mirror. A hazy figure looks back. Written in the fog: What is your next adventure?">' +
      '<defs><filter id="haze" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="15"/></filter><filter id="soft"><feGaussianBlur stdDeviation="1"/></filter>' +
      '<radialGradient id="fg" cx=".5" cy=".62" r=".75"><stop offset="0" stop-color="#eef3ef" stop-opacity=".5"/><stop offset=".6" stop-color="#eef3ef" stop-opacity=".72"/><stop offset="1" stop-color="#f6f9f6" stop-opacity=".9"/></radialGradient>' +
      '<mask id="fm"><rect width="600" height="' + VH + '" fill="#fff"/><g filter="url(#soft)" fill="#000">' + text + drip + '</g></mask></defs>' +
      '<g filter="url(#haze)"><rect x="-40" y="-40" width="680" height="' + (VH + 80) + '" fill="#38564f"/>' +
      '<rect x="-40" y="0" width="680" height="' + (yb + 50) + '" fill="#23423c"/>' +
      '<g class="scenery"><rect x="350" y="' + (b * .3) + '" width="210" height="' + (b * .36) + '" fill="#f3dca0"/><rect x="350" y="' + (b * .52) + '" width="210" height="' + (b * .14) + '" fill="#8fa24e"/><rect class="tree" x="380" y="' + (b * .36) + '" width="46" height="' + (b * .3) + '" fill="#3f5c2b"/></g>' +
      '<rect x="-40" y="' + (b * .7) + '" width="680" height="' + b * .4 + '" fill="#2c4a73"/>' +
      '<g class="rider"><path d="M92 ' + (b + 60) + 'Q100 ' + (b * .8) + ' 226 ' + (b * .755) + 'L374 ' + (b * .755) + 'Q500 ' + (b * .8) + ' 508 ' + (b + 60) + 'z" fill="#d9d0bb"/>' +
      '<rect x="262" y="' + (b * .66) + '" width="76" height="' + b * .13 + '" fill="#bd8568"/><ellipse cx="300" cy="' + (b * .56) + '" rx="70" ry="' + Math.min(92, b * .15) + '" fill="#d9a386"/>' +
      '<path d="M224 ' + (b * .56) + 'Q216 ' + (b * .4) + ' 300 ' + (b * .395) + 'T376 ' + (b * .56) + 'Q364 ' + (b * .47) + ' 300 ' + (b * .475) + 'T224 ' + (b * .56) + 'z" fill="#6d4b2c"/></g></g>' +
      '<rect width="600" height="' + VH + '" fill="url(#fg)" mask="url(#fm)"/>' +
      '<path d="M-20 ' + b * .5 + 'L230 -20H330L-20 ' + b * .78 + 'zM-20 ' + b * .88 + 'L390 -20H414L-20 ' + b * .95 + 'z" fill="#fff" opacity=".10"/></svg><canvas></canvas></div>';
    var dw = m.querySelector('canvas'), g, i, q = rng(77); dw.width = 600; dw.height = VH; g = dw.getContext('2d');   // beads of water
    for (i = 0; i < 2600; i++) { var x = q() * 600, y = q() * VH, s = .5 + q() * q() * q() * 4.4; g.fillStyle = 'rgba(30,52,48,' + (.05 + q() * .13) + ')'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,' + (.1 + q() * .35) + ')'; g.beginPath(); g.arc(x - s * .3, y - s * .35, s * .42, 0, 7); g.fill(); }
    wall.rider = m.querySelector('.rider'); wall.tree = m.querySelector('.tree');
  }

  /* ---------- turning a page ---------- */
  function verso(p, v) { p.style.clipPath = p.style.webkitClipPath = v.back; p.querySelector('.tex').style.backgroundImage = v.url; }
  function buildSheet(k) {
    built = k; sheet.innerHTML = ''; sheet.strips = []; if (k < 0) return;
    var s = W / STRIPS, parent = sheet, v = R[k].v; verso(stash, v);
    for (var i = 0; i < STRIPS; i++) {
      var st = el('strip', parent); css(st, { left: i ? s : 0, top: 0 });
      [0, 1].forEach(function (b) {
        var f = el('face', st), c = b ? stash.cloneNode(true) : R[k].cloneNode(true); css(f, { width: s + (i < STRIPS - 1 ? .7 : 0), height: H, top: -H / 2 });
        c.style.display = 'block'; c.style.top = '0'; c.style.transform = 'none'; c.style.left = (b ? -(W - s * (i + 1)) - .7 : -i * s) + 'px';
        c.querySelectorAll('a').forEach(function (a) { a.tabIndex = -1; });
        f.appendChild(c); f.sh = el('sh', f); if (b) f.style.transform = 'rotateY(180deg)';
        st[b ? 'b' : 'f'] = f;
      });
      sheet.strips.push(st); parent = st;
    }
  }
  function show(k, turning) {
    var id = k + (turning ? .5 : 0); if (id === shown) return; shown = id;
    R.forEach(function (p, i) { p.style.display = i === (turning ? k + 1 : k) ? 'block' : 'none'; });
  }

  function render(now) {
    var sPos = Math.min(pos, N - 1), k = Math.min(Math.floor(sPos + 1e-4), N - 1), u = clamp(sPos - k, 0, 1);
    var T0 = .2, T1 = .78, t = clamp((u - T0) / (T1 - T0), 0, 1), turning = t > 0 && t < 1;
    if (t >= 1) show(k + 1, false); else show(k, turning);
    sheet.style.display = turning ? 'block' : 'none';
    // turned over, the page is tucked behind the notebook, the way a spiral pad folds
    var tuck = ease((u - T1) / (1 - T1)); if (t >= 1 && u < 1 && built !== k) buildSheet(k);
    stash.style.display = t >= 1 && u < .995 ? 'block' : 'none'; stash.style.transform = 'translate3d(' + tuck * W + 'px,' + tuck * 3 + 'px,-5px)';
    var ex = W, ez = 2, i;
    if (turning) {
      if (built !== k) buildSheet(k);
      var a0 = 180 * Math.pow(t, 1.7), a1 = 180 * (1 - Math.pow(1 - t, 1.7)), da = (a1 - a0) / (STRIPS - 1), s = W / STRIPS, a = a0; ex = 0;
      for (i = 0; i < STRIPS; i++) {
        var st = sheet.strips[i], ang = a0 + da * i, rad = ang * Math.PI / 180;
        st.style.transform = (i ? '' : 'translateZ(1.3px) ') + 'rotateY(' + -(i ? da : a0) + 'deg)';
        ex += Math.cos(rad) * s; ez += Math.sin(rad) * s;
        st.f.sh.style.opacity = .3 * Math.sin(rad); st.b.sh.style.opacity = .34 * Math.sin(rad);
      }
      if (sfx.last !== k) { sfx.last = k; sfx.page(); }
    } else { if (t >= 1) ex = -W + tuck * W * .35; sfx.last = -1; }
    // camera: look down at the desk, then lift to the mirror
    var pan = ease(pos - (N - 1) - .001), sec = now / 1000, j = jolt(sec);
    var pitch = 5 + pan * 85, ey = (1 - pan) * EYE * Math.tan(5 * Math.PI / 180) + pan * (EYE - edge), hz = EYE + pan * (mirrorZ - EYE);
    var cx = (1 - pan) * W / 2, ox = W / 2;
    world.style.transform = 'translateZ(' + EYE + 'px) rotateX(' + pitch + 'deg) translate3d(' + (-cx + j.x * .5) + 'px,' + (-ey + j.y * .45) + 'px,' + -hz + 'px)';
    function at(x, y, z) {                 // where a point on the desk lands on the screen
      var a = pitch * Math.PI / 180, py = y - ey, pz = z - hz, d = -(py * Math.sin(a) + pz * Math.cos(a)), q = EYE / Math.max(1, d);
      return { x: vw / 2 + (x - cx) * q, y: vh / 2 + (py * Math.cos(a) - pz * Math.sin(a)) * q, s: q };
    }

    // the hand comes in from the lower right, carries the edge over, and leaves again
    var bookY = two ? 16 : 26, handOn = u > .01 && u < .995 && k < N - 1;
    hand.style.display = handOn ? 'block' : 'none';
    if (handOn) {
      var inn = 1 - ease(u / T0), out = ease((u - T1) / (1 - T1) * 1.15);
      var g = at(ex + inn * W * .55 + out * W * .2, H * .2 + inn * H * .75 + out * H * 1.05 + bookY, ez);
      var size = (two ? H * 1.06 : W * 1.5) * (1 + (g.s - 1) * .45);
      hand.style.transform = 'translate(' + (g.x - size * GRIP[0]) + 'px,' + (g.y - size * GRIP[1]) + 'px) scale(' + size / CELL + ')';
      drawHand(inn > .03 ? FRAMES : Math.round(t * (FRAMES - 1)));
    }

    book.style.transform = 'translate3d(' + j.x + 'px,' + (bookY + j.y * .8) + 'px,' + (10 + Math.abs(j.y) * 1.2) + 'px) rotateZ(' + j.r + 'deg)';
    book.style.visibility = pan > .7 ? 'hidden' : '';
    cup.style.transform = 'translate3d(' + (ox + cup.x + j.x * 1.3) + 'px,' + (cup.y + j.y * .5) + 'px,1px) rotateZ(' + j.r * 2.4 + 'deg)';
    if (pen) { pen.style.transform = 'translate3d(' + (ox + j.x * 1.8) + 'px,' + j.y * .3 + 'px,1.5px) rotateZ(' + j.x * .5 + 'deg)'; ticket.style.transform = 'translate3d(' + (ox + j.x * .4) + 'px,0,1.5px) rotateZ(-11deg)'; pen.style.visibility = ticket.style.visibility = pan > .7 ? 'hidden' : ''; }
    var sp = at(ox + cup.x + cup.r * .22, cup.y - cup.r * .55, 0);
    steam.style.transform = 'translate(' + (sp.x - cup.r * 1.45) + 'px,' + (sp.y - cup.r * 5.0) + 'px)'; steam.style.opacity = 1 - ease(pan * 3);
    drawSteam(sec);
    // close to the camera the desk is enormous, so once it is out of view only its far edge is kept
    deskEl.style.clipPath = pan > .75 ? 'inset(0 0 ' + (edge + vh * .8 - 240) + 'px 0)' : ''; 
    cup.style.visibility = book.style.visibility;
    wall.style.visibility = pan > .12 ? '' : 'hidden';
    if (pan > .12 && (frame = (frame + 1) % 3) === 0) { // the blur is costly, so not every frame
      wall.rider.setAttribute('transform', 'translate(' + (j.x * 2 + Math.sin(sec * .7) * 4) + ' ' + (j.y * 3 + Math.sin(sec * 1.3) * 2) + ')');
      wall.tree.setAttribute('transform', 'translate(' + (240 - (sec * 260) % 620) + ' 0)');
    }
    // light through the window, broken up by whatever the train passes
    sun.shade.style.transform = 'translateX(' + ((sec * .11 % 1) * 3 - 1.2) * vw + 'px) skewX(-22deg)';
    after.classList.toggle('on', pan > .97);
  }

  /* ---------- the train ---------- */
  var bumps = [], nextBump = 0, step = 0;
  function jolt(sec) {
    if (sec > nextBump) {                  // ta-tak ... ta-tak over the rail joints, with a bigger bump now and then
      var big = step % 14 === 6 ? 1.9 : 1, first = step % 2 === 0;
      bumps.push({ t: sec, a: (first ? 1 : .7) * big * (.8 + Math.random() * .4), d: Math.random() < .5 ? -1 : 1 }); if (bumps.length > 4) bumps.shift();
      sfx.clack(first ? 1 : .7, big); step++; nextBump = sec + (first ? .17 : 1.25);
    }
    var y = 0, r = 0;
    bumps.forEach(function (b) { var d = sec - b.t, e = Math.exp(-d * 7) * b.a; y -= e * Math.sin(d * 34) * 3.2; r += e * Math.sin(d * 27) * .16 * b.d; });
    return { x: (Math.sin(sec * 1.1) * .9 + Math.sin(sec * 2.7) * .4) * BOUNCE, y: y * BOUNCE, r: (r + Math.sin(sec * .8) * .05) * BOUNCE };
  }

  var puff;
  function drawSteam(sec) {
    if (!puff) {
      puff = document.createElement('canvas'); puff.width = puff.height = 64; var q = puff.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,250,240,.5)'); gr.addColorStop(.5, 'rgba(255,250,240,.16)'); gr.addColorStop(1, 'rgba(255,250,240,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    }
    var g = steam.getContext('2d'); g.clearRect(0, 0, 200, 320);
    for (var w = 0; w < 3; w++) for (var i = 0; i < 74; i++) {
      var f = i / 74, y = 312 - f * 290, amp = 5 + f * 34;
      var x = 100 + (w - 1) * 17 * (1 - f * .4) + Math.sin(f * 7.5 - sec * 1.5 + w * 2.1) * amp * .7 + Math.sin(f * 15 - sec * 2.3 + w) * amp * .28;
      var s = 9 + f * 25; g.globalAlpha = Math.sin(Math.min(1, f * 1.04) * Math.PI) * (.26 - f * .12) * (.75 + .25 * Math.sin(sec * .9 + w * 2 + f * 5));
      g.drawImage(puff, x - s, y - s, s * 2, s * 2);
    }
  }

  /* ---------- sound: made in the browser, off until asked for ---------- */
  var sfx = { ctx: null, on: false, last: -1,
    start: function () {
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
      if (!sfx.ctx) {
        var c = sfx.ctx = new A(), n = c.sampleRate * 5, b = c.createBuffer(2, n, c.sampleRate), ch, i;
        for (ch = 0; ch < 2; ch++) { var d = b.getChannelData(ch), v = 0; for (i = 0; i < n; i++) { v = (v + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; } for (i = 0; i < 4000; i++) { var m = i / 4000; d[i] = d[i] * m + d[n - 4000 + i] * (1 - m); } }
        sfx.white = c.createBuffer(1, c.sampleRate * .4, c.sampleRate); var wd = sfx.white.getChannelData(0); for (i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
        sfx.out = c.createGain(); sfx.out.gain.value = 0; sfx.out.connect(c.destination);
        [['lowpass', 170, 1.1], ['bandpass', 520, .28]].forEach(function (k, q) {
          var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; s.playbackRate.value = q ? .8 : 1;
          f.type = k[0]; f.frequency.value = k[1]; g.gain.value = k[2]; s.connect(f); f.connect(g); g.connect(sfx.out); s.start();
        });
      }
      sfx.ctx.resume(); return true;
    },
    set: function (v) { if (v && !sfx.start()) return; sfx.on = v; if (sfx.ctx) sfx.out.gain.setTargetAtTime(v ? .55 : 0, sfx.ctx.currentTime, .25);
      btnSound.setAttribute('aria-pressed', v); btnSound.textContent = 'train sounds: ' + (v ? 'on' : 'off'); },
    burst: function (freq, q, gain, len, delay) {
      var c = sfx.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = sfx.white; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + len);
      s.connect(f); f.connect(g); g.connect(sfx.out); s.start(t, Math.random() * .1); s.stop(t + len);
    },
    clack: function (v, big) {
      if (!sfx.on || document.hidden) return; sfx.burst(1250, 3, .5 * v, .06); sfx.burst(340, 2, .8 * v * big, .12);
      var c = sfx.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(88, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
      g.gain.setValueAtTime(.5 * v * big, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g); g.connect(sfx.out); o.start(t); o.stop(t + .2);
    },
    page: function () { if (!sfx.on) return; sfx.burst(3200, .6, .22, .3); sfx.burst(5200, .8, .14, .22, .16); }
  };

  /* ---------- scrolling ---------- */
  function scrollPos() {                   // in page turns; the lift to the mirror is one more unit after the last page
    var y = scrollY, turns = (N - 1) * TURN;
    return y <= turns ? y / TURN : N - 1 + clamp((y - turns - 380) / (vh * 1.5 - 20), 0, 1);
  }
  function go(d) {
    var at = Math.round(Math.min(scrollPos(), N - 1)), to = clamp(at + d, 0, N - 1);
    if (d > 0 && at === N - 1) scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    else scrollTo({ top: to * TURN, behavior: 'smooth' });
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    var dt = Math.min(.05, (now - prev) / 1000 || .016); prev = now;
    var want = scrollPos();
    if (want < N - 1 && now - lastScroll > 170) { var f = want - Math.floor(want); want = Math.floor(want) + (f > .28 ? 1 : 0); } // let go mid-turn and the page finishes falling
    var gap = want - pos, move = gap * (1 - Math.exp(-dt * 9)), max = Math.max(1.15, Math.abs(gap) * 3) * dt;
    pos = Math.abs(gap) < .0008 ? want : pos + clamp(move, -max, max);
    render(now);
  }
  function small() { return innerHeight < 480; }   // a phone on its side: no room for a notebook
  function start() { on = true; build(); pos = scrollPos(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); btnPlain.textContent = 'plain text'; }
  function stop() { on = false; cancelAnimationFrame(raf); if (stage) { stage.remove(); spacer.remove(); after.remove(); stage = null; } body.classList.remove('book'); body.style.removeProperty('--fs'); body.style.removeProperty('--line-h'); sfx.set(false); btnPlain.textContent = 'open the notebook'; scrollTo({ top: 0, behavior: 'instant' }); }

  log.querySelectorAll(':scope > *').forEach(function (n) {
    if (n.className === 'plain-end') return;
    if (n.tagName !== 'OL') return blocks.push(n);
    Array.prototype.forEach.call(n.children, function (li, i) { li.insertAdjacentText('afterbegin', i + 1 + '. '); var p = document.createElement('p'); p.innerHTML = li.innerHTML; blocks.push(p); });
  });
  addEventListener('scroll', function () { lastScroll = performance.now(); }, { passive: true });
  addEventListener('resize', function () {
    if (!on && auto && !small()) { auto = false; start(); return; }
    if (!on || (innerWidth === vw && Math.abs(innerHeight - vh) < 130)) return; // phone address bars come and go
    clearTimeout(build.wait); build.wait = setTimeout(function () { if (small()) { stop(); auto = true; return; } var f = N > 1 ? Math.min(1, pos / (N - 1)) : 0; build(); scrollTo(0, Math.round(f * (N - 1)) * TURN); pos = scrollPos(); }, 150);
  });
  addEventListener('keydown', function (e) {
    if (!on || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
  });
  document.addEventListener('visibilitychange', function () { if (sfx.ctx) document.hidden ? sfx.ctx.suspend() : sfx.on && sfx.ctx.resume(); });
  btnPlain.addEventListener('click', function () { on ? stop() : start(); });
  btnSound.addEventListener('click', function () { sfx.set(!sfx.on); });

  if (still || small()) { auto = !still; btnPlain.textContent = 'open the notebook'; return; }
  var ready = document.fonts && document.fonts.load ? Promise.all(['18px "Over the Rainbow"', '600 60px Caveat', '18px "Nothing You Could Do"'].map(function (f) { return document.fonts.load(f, 'xX a'); })) : Promise.resolve();
  if (sprite.decode) ready = Promise.all([ready, sprite.decode()]);
  Promise.race([ready.catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]).then(start);
})();
