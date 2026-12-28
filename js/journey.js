// Winding timeline on the Me page (me.html).
// The chapters sit along a path that twists and turns. Scrolling moves you along the path:
// the view pans so the current point on the path stays on the left of the screen, and the
// 8-bit climber follows it, climbing where the path runs up or down and walking where it
// runs sideways. With reduced motion (or without JavaScript) the page stays the plain
// vertical timeline, run by js/climber.js.
// Load order in me.html: journey.js, then climber.js (which draws the climber).
// The small script in me.html's <head> marks the page "winding pending" before anything is
// drawn, so the plain timeline never flashes; the page shows "loading" until this file is ready.
(function () {
  var body = document.body, root = document.documentElement;
  function giveUp() { root.classList.remove('winding', 'pending'); } // fall back to the plain timeline
  if (!body.classList.contains('timeline') || !root.classList.contains('winding')) return giveUp();
  if (!document.createElementNS || !('getTotalLength' in document.createElementNS('http://www.w3.org/2000/svg', 'path'))) return giveUp();

  // Tuning
  var ANCHOR_Y = 0.36;     // where the current point sits, from the top of the screen (0..1)
  var ANCHOR_X_MAX = 0.25; // the point never sits further right than this fraction of the screen
  var GAP = 34;            // space between the path and a chapter's text
  var CARD_MAX = 480;      // widest a chapter's text gets (px)
  var CORNER = 70;         // how round the corners are (px)
  var SPEED = 1.5;         // path distance (px) travelled per pixel scrolled
  var EASE = 0.2;          // camera smoothing per frame (1 = none, lower = floatier)
  var JUMP_AT = 30;        // scroll distance (px) that makes the climber jump onto the path
  var JUMP_MS = 550;
  var STEP = 22;           // path distance (px) per climbing or walking step
  // How the climber gets along each stretch, from the intro to the first chapter, then
  // chapter to chapter. On steep parts it always climbs the line.
  // walk, hang (monkey bars), plane, moto (motorcycle), bike
  var RIDES = ['walk', 'hang', 'plane', 'moto', 'walk', 'bike', 'walk'];
  var TILT_MAX = { plane: 40, moto: 35, bike: 35 }; // most a ride leans with the path (degrees)
  var RIDE_FROM = { walk: 0.7, hang: 0.6, moto: 0.7, bike: 0.7 }; // how level the path must be

  // The turns between chapters. Each list starts just below the previous chapter
  // (or below the intro text); x is in chapter widths, y in px. The last point is the next chapter.
  var BENDS = [
    [[0, 200], [1.1, 200], [1.1, 420], [-0.5, 420], [-0.5, 620], [0.15, 760], [0.15, 880]],                  // intro -> 1
    [[-0.6, 0], [-0.6, -150], [-1.15, -150], [-1.15, 260], [-0.25, 260], [0.4, 380], [0.4, 520]],              // hook back up on the left
    [[0, 60], [0.7, 200], [-0.1, 360], [0.7, 520], [0.7, 640]],                                                // zigzag
    [[0, 80], [0.35, 80], [0.35, 200], [1.7, 200], [1.7, 330], [1.05, 450], [1.05, 580]],                      // long walk right
    [[0, 60], [0.5, 60], [0.5, 180], [1.0, 180], [1.0, 300], [1.5, 300], [1.5, 420], [1.0, 520], [1.0, 640]],  // staircase
    [[0, 60], [-0.6, 140], [-0.9, 300], [-0.4, 440], [0.3, 460], [0.3, 600]],                                  // swoop left
    [[0, 100], [0.9, 100], [0.9, 260], [0.2, 260], [0.2, 380], [-0.3, 460], [-0.3, 580]]                       // to the end
  ];

  var NS = 'http://www.w3.org/2000/svg';

  function start() {
    var main = document.querySelector('main');
    var hero = document.querySelector('.hero');
    var cards = [].slice.call(document.querySelectorAll('main > .chapter, main > .end'));
    if (!main || !hero || !cards.length || !window.Climber) return giveUp();

    // Stage (stays on screen) > world (pans) > intro, chapters, path, climber.
    var stage = document.createElement('div');
    stage.className = 'stage';
    var world = document.createElement('div');
    world.className = 'world';
    stage.appendChild(world);
    main.appendChild(stage);
    world.appendChild(hero);
    cards.forEach(function (c) { world.appendChild(c); });

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'trail');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '1'); svg.setAttribute('height', '1');
    var ahead = document.createElementNS(NS, 'path'); ahead.setAttribute('class', 'ahead');
    var done = document.createElementNS(NS, 'path'); done.setAttribute('class', 'done');
    var marks = document.createElementNS(NS, 'g'); marks.setAttribute('class', 'marks');
    svg.appendChild(ahead); svg.appendChild(done); svg.appendChild(marks);
    world.insertBefore(svg, world.firstChild);

    var climber = window.Climber.make(world, true);
    var W = climber.W, H = climber.H;

    // Measures the page the way the plain layout would, to line the intro up with the other pages.
    var probe = document.createElement('div');
    probe.className = 'probe';
    body.appendChild(probe);

    var vw, vh, anchorX, P0, len, xs, ys, SAMPLE = 3, nodeS, startS, maxS, wave;

    function layout() {
      vw = document.documentElement.clientWidth;
      vh = window.innerHeight;
      stage.style.height = vh + 'px';

      var pr = probe.getBoundingClientRect();
      var pad = parseFloat(getComputedStyle(probe).paddingLeft) || 24;
      anchorX = Math.max(28, Math.min(pr.left + pad, vw * ANCHOR_X_MAX));
      var textW = Math.min(pr.width - 2 * pad, vw - anchorX - 20);
      var cw = Math.max(200, Math.min(CARD_MAX, vw - anchorX - GAP - 20));

      hero.style.width = textW + 'px';
      hero.style.minHeight = vh + 'px';
      var last = hero.lastElementChild;
      P0 = { x: 0, y: last.offsetTop + last.offsetHeight + 16 + H + 14 };
      wave = { x: 0, y: P0.y - 10 }; // feet

      // Waypoints: intro, then for each chapter its bends, the chapter, and the drop past its text.
      var pts = [P0], nodes = [], drops = [], a = P0;
      cards.forEach(function (card, i) {
        BENDS[i % BENDS.length].forEach(function (b) { pts.push({ x: a.x + b[0] * cw, y: a.y + b[1] }); });
        var n = pts[pts.length - 1];
        nodes.push(n);
        card.style.width = cw + 'px';
        card.style.left = (n.x + GAP) + 'px';
        card.style.top = (n.y - 18) + 'px';
        a = { x: n.x, y: n.y - 18 + card.offsetHeight + 50 };
        pts.push(a); drops.push(a);
      });

      var d = roundedPath(pts, CORNER);
      ahead.setAttribute('d', d);
      done.setAttribute('d', d);
      len = done.getTotalLength();
      done.style.strokeDasharray = len + ' ' + len;

      // Sample the path once so each frame is a cheap lookup.
      var n = Math.ceil(len / SAMPLE) + 1;
      xs = new Float32Array(n); ys = new Float32Array(n);
      for (var k = 0; k < n; k++) {
        var p = done.getPointAtLength(Math.min(len, k * SAMPLE));
        xs[k] = p.x; ys[k] = p.y;
      }
      // Where along the path each chapter sits, and where each stretch between chapters starts.
      function find(list) {
        var out = [], from = 0;
        list.forEach(function (nd) {
          var best = from, bd = Infinity;
          for (var k = from; k < n; k++) {
            var dd = (xs[k] - nd.x) * (xs[k] - nd.x) + (ys[k] - nd.y) * (ys[k] - nd.y);
            if (dd < bd) { bd = dd; best = k; }
            if (dd < 4) break; // first time the path passes through it
          }
          out.push(best * SAMPLE); from = best;
        });
        return out;
      }
      nodeS = find(nodes);
      startS = [0].concat(find(drops));
      // The scroll ends at the last chapter, plus however far it takes to bring all of its text on screen.
      var tail = cards[cards.length - 1].offsetHeight - 18 + 70 - (1 - ANCHOR_Y) * vh;
      maxS = Math.min(len, nodeS[nodeS.length - 1] + Math.max(0, tail));

      while (marks.firstChild) marks.removeChild(marks.firstChild);
      nodes.concat([pts[pts.length - 1]]).forEach(function (nd) {
        var r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', nd.x - 4.5); r.setAttribute('y', nd.y - 4.5);
        r.setAttribute('width', 9); r.setAttribute('height', 9);
        marks.appendChild(r);
      });

      main.style.height = Math.ceil(maxS / SPEED + vh) + 'px';
    }

    function roundedPath(pts, R) {
      var d = 'M' + pts[0].x + ' ' + pts[0].y;
      for (var i = 1; i < pts.length - 1; i++) {
        var p = pts[i], a = pts[i - 1], b = pts[i + 1];
        var l1 = Math.hypot(p.x - a.x, p.y - a.y), l2 = Math.hypot(b.x - p.x, b.y - p.y);
        if (!l1 || !l2) continue;
        var r = Math.min(R, l1 / 2, l2 / 2);
        var ux = (p.x - a.x) / l1, uy = (p.y - a.y) / l1, vx = (b.x - p.x) / l2, vy = (b.y - p.y) / l2;
        d += ' L' + (p.x - ux * r).toFixed(1) + ' ' + (p.y - uy * r).toFixed(1) +
             ' Q' + p.x + ' ' + p.y + ' ' + (p.x + vx * r).toFixed(1) + ' ' + (p.y + vy * r).toFixed(1);
      }
      var e = pts[pts.length - 1];
      return d + ' L' + e.x + ' ' + e.y;
    }

    function at(s) {
      var f = Math.max(0, Math.min(len, s)) / SAMPLE, i = Math.floor(f), j = Math.min(i + 1, xs.length - 1), t = f - i;
      return { x: xs[i] + (xs[j] - xs[i]) * t, y: ys[i] + (ys[j] - ys[i]) * t };
    }
    function jumpTo(y) { window.scrollTo({ top: Math.round(y), left: 0, behavior: 'instant' }); }
    function smooth(e0, e1, x) { var t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

    layout();

    // Keep the layout right when the window changes or the fonts arrive.
    var lastW = vw, lastH = vh, timer = null;
    function relayout() {
      var frac = maxS ? window.scrollY * SPEED / maxS : 0;
      layout();
      jumpTo(frac * maxS / SPEED);
      sNow = Math.min(maxS, window.scrollY * SPEED);
    }
    window.addEventListener('resize', function () {
      var w = document.documentElement.clientWidth, h = window.innerHeight;
      if (w === lastW && Math.abs(h - lastH) < 120) { stage.style.height = h + 'px'; return; } // phone toolbars
      lastW = w; lastH = h;
      clearTimeout(timer); timer = setTimeout(relayout, 150);
    });
    // Show the page once the fonts are in (so the text doesn't jump), or after 2.5 s at most.
    function reveal() { root.classList.remove('pending'); }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { relayout(); reveal(); });
      setTimeout(reveal, 2500);
    } else reveal();

    // Tabbing to a link in a chapter scrolls the page to that chapter.
    stage.addEventListener('scroll', function () { stage.scrollTop = 0; stage.scrollLeft = 0; });
    world.addEventListener('focusin', function (e) {
      var i = -1;
      cards.forEach(function (c, k) { if (c.contains(e.target)) i = k; });
      requestAnimationFrame(function () { // after the browser's own scroll-into-view
        stage.scrollTop = 0; stage.scrollLeft = 0;
        if (i >= 0) { jumpTo(nodeS[i] / SPEED); sNow = nodeS[i]; }
        else if (hero.contains(e.target)) jumpTo(0);
      });
    });

    // Frame loop: camera and climber.
    var sNow = Math.min(maxS, window.scrollY * SPEED), mode = null, jump = null, pos = { x: 0, y: 0 };
    var stepS = 0, stepFrame = 0, dir = 1;

    function place(p, deg) {
      pos = p;
      climber.el.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px)' +
        (deg ? ' rotate(' + deg.toFixed(1) + 'deg)' : '');
    }

    // The ride for this stretch, and whether s is past the straight drops at either end of it.
    function rideAt(s) {
      for (var i = 0; i < nodeS.length; i++) if (s <= nodeS[i]) break;
      i = Math.min(i, nodeS.length - 1);
      return { ride: RIDES[i % RIDES.length], inner: s > startS[i] + 40 && s < nodeS[i] - 110 };
    }

    function tick(now) {
      var target = Math.max(0, Math.min(maxS, window.scrollY * SPEED));
      sNow += (target - sNow) * EASE;
      if (Math.abs(target - sNow) < 0.3) sNow = target;

      // Camera: plain scrolling at first, then lock the current point to the left of the screen.
      var p = at(sNow);
      var t = smooth(0, vh * 0.7, sNow);
      var plain = sNow / SPEED;
      var camY = plain + (p.y - ANCHOR_Y * vh - plain) * t;
      var camX = p.x;
      world.style.transform = 'translate3d(' + (anchorX - camX).toFixed(1) + 'px,' + (-camY).toFixed(1) + 'px,0)';
      done.style.strokeDashoffset = (len - sNow).toFixed(1);

      // Climber.
      var want = window.scrollY < JUMP_AT ? 'wave' : 'path';
      if (want !== mode) {
        jump = mode === null ? null : { from: pos, start: now };
        mode = want;
      }
      var spot = mode === 'wave' ? wave : p;
      if (jump) {
        var k = Math.min(1, (now - jump.start) / JUMP_MS);
        var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        place({ x: jump.from.x + (spot.x - jump.from.x) * e, y: jump.from.y + (spot.y - jump.from.y) * e - Math.sin(Math.PI * k) * 70 });
        climber.show('jump', false);
        if (k >= 1) jump = null;
      } else if (mode === 'wave') {
        place(wave);
        climber.show(Math.floor(now / 350) % 2 ? 'waveB' : 'waveA', false);
        stepS = sNow;
      } else {
        // Direction of the path here, and how level it is (0 = straight up or down, 1 = level).
        var a = at(sNow - 6), b = at(sNow + 6);
        var dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        var flat = Math.abs(dx) / l;
        if (target !== sNow) dir = target > sNow ? 1 : -1;   // scrolling back up goes back the other way
        var faceLeft = dir > 0 ? dx < 0 : dx > 0;
        if (Math.abs(sNow - stepS) >= STEP) { stepFrame ^= 1; stepS = sNow; }

        var r = rideAt(sNow), ride = r.ride;
        if (ride === 'plane' ? !r.inner : flat < RIDE_FROM[ride]) ride = 'climb'; // the plane flies the whole stretch
        var deg = 0;
        if (TILT_MAX[ride]) {
          var ux = dx < 0 ? -dx : dx, uy = dx < 0 ? -dy : dy;  // the path's direction, pointing right
          deg = Math.max(-TILT_MAX[ride], Math.min(TILT_MAX[ride], Math.atan2(uy, ux) * 180 / Math.PI));
        }
        place(p, deg);
        if (ride === 'climb') climber.show(stepFrame ? 'climbB' : 'climbA', false);
        else if (ride === 'walk') climber.show(stepFrame ? 'walkB' : 'walkA', faceLeft);
        else if (ride === 'hang') climber.show(Math.floor(sNow / (STEP * 1.6)) % 2 ? 'hangB' : 'hangA', false);
        else if (ride === 'plane') climber.show(Math.floor(now / 70) % 2 ? 'planeB' : 'planeA', faceLeft); // propeller always spins
        else climber.show(ride + (Math.floor(sNow / 10) % 2 ? 'B' : 'A'), faceLeft);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  try { start(); } catch (e) { giveUp(); throw e; } // me.html loads this at the end of the page, after climber.js
})();
