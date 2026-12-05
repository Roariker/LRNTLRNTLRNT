// 8-bit climber on the landing page timeline.
// window.Climber.make(parent) draws the climber; js/journey.js uses it on the winding path.
// When the winding path is off (reduced motion), this file runs the plain vertical timeline:
// the climber waves at the top, jumps onto the line once you start scrolling,
// then shimmies down the line as you scroll. Scroll back to the top and it hops back up.
(function () {
  if (!document.body.classList.contains('landing')) return;

  var PX = 4;            // size of one "pixel"
  var JUMP_AT = 30;      // scroll distance (px) that makes it jump onto the line
  var HOLD_AT = 0.45;    // where on screen it hangs while climbing (0 = top, 1 = bottom)
  var STEP = 22;         // scroll distance (px) per climbing step
  var JUMP_MS = 550;

  // Pixel frames, 11 x 16. k = outline/clothes, w = face.
  var F = {
    waveA: [
      '..kkkkkkk.k', '..kkkkkkk.k', '..kwwwwwk.k', '..kwkwkwk.k',
      '..kwwwwwk.k', '..kwkkkwkk.', '..kkkkkkkk.', '...kkkkkk..',
      '..kkkkkkk..', '.k.kkkkk...', '.k.kkkkk...', '...kkkkk...',
      '...kk.kk...', '...kk.kk...', '...kk.kk...', '..kkk.kkk..'
    ],
    waveB: [
      '..kkkkkkk..', '..kkkkkkk..', '..kwwwwwk..', '..kwkwkwk.k',
      '..kwwwwwk.k', '..kwkkkwk.k', '..kkkkkkkkk', '...kkkkkk..',
      '..kkkkkkk..', '.k.kkkkk...', '.k.kkkkk...', '...kkkkk...',
      '...kk.kk...', '...kk.kk...', '...kk.kk...', '..kkk.kkk..'
    ],
    jump: [
      '..kkkkkkk..', 'k.kkkkkkk.k', 'k.kwwwwwk.k', 'k.kwkwkwk.k',
      'k.kwwwwwk.k', 'kkkwwkwwkkk', '.kkkkkkkkk.', '...kkkkk...',
      '...kkkkk...', '...kkkkk...', '..kk...kk..', '.kk.....kk.',
      '...........', '...........', '...........', '...........'
    ],
    climbA: [
      '.kk........', '.kk........', '.k......kk.', '.k.kkkkk.k.',
      '.k.kkkkk.k.', '.k.kkkkk.k.', '.k.kkkkk.k.', '.kk.kkk.kk.',
      '..kkkkkkk..', '...kkkkk...', '...kkkkk...', '...kkkkk...',
      '..kk...kk..', '.kk.....kk.', '..kk...kk..', '...........'
    ]
  };
  F.climbB = F.climbA.map(function (r) { return r.split('').reverse().join(''); });
  // Side view, facing right, for flat stretches of the winding path. Feet on the bottom row.
  F.walkA = [
    '...kkkkk...', '..kkkkkkk..', '..kkkkwwk..', '..kkkwkwk..',
    '..kkkwwwwk.', '..kkkwkkk..', '...kkkkk...', '...kkkkk...',
    '..kkkkkkk..', '.kk.kkk.kk.', '.k..kkk..k.', '....kkk....',
    '...kk.kk...', '..kk...kk..', '.kk.....kk.', '.k.......kk'
  ];
  F.walkB = [
    '...kkkkk...', '..kkkkkkk..', '..kkkkwwk..', '..kkkwkwk..',
    '..kkkwwwwk.', '..kkkwkkk..', '...kkkkk...', '...kkkkk...',
    '...kkkkk...', '...kkkkk...', '...kkkkk...', '....kkk....',
    '....kkk....', '....kk.k...', '....kk.k...', '....kkkkk..'
  ];

  var COLORS = { k: 'var(--climber-ink, #000)', w: 'var(--climber-face, #fff)' };
  var NS = 'http://www.w3.org/2000/svg';
  var W = 11 * PX, H = 16 * PX;

  function make(parent) {
  var el = document.createElement('div');
  el.className = 'climber';
  el.setAttribute('aria-hidden', 'true');
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  svg.setAttribute('viewBox', '0 0 11 16');
  svg.setAttribute('shape-rendering', 'crispEdges');
  var groups = {};
  Object.keys(F).forEach(function (name) {
    var g = document.createElementNS(NS, 'g');
    F[name].forEach(function (row, y) {
      row.split('').forEach(function (c, x) {
        if (!COLORS[c]) return;
        var r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', x); r.setAttribute('y', y);
        r.setAttribute('width', 1); r.setAttribute('height', 1);
        r.setAttribute('style', 'fill:' + COLORS[c]);
        g.appendChild(r);
      });
    });
    g.style.display = 'none';
    groups[name] = g;
    svg.appendChild(g);
  });
  el.appendChild(svg);
  parent.appendChild(el);

  var shown = null, flipped = false;
  return {
    el: el, W: W, H: H,
    show: function (name, flip) {
      if (shown !== name) {
        if (shown) groups[shown].style.display = 'none';
        groups[name].style.display = '';
        shown = name;
      }
      if (!!flip !== flipped) { flipped = !!flip; svg.style.transform = flipped ? 'scaleX(-1)' : ''; }
    }
  };
  }
  window.Climber = { make: make };

  // Plain vertical timeline (the winding path is off).
  if (document.body.classList.contains('winding')) return;
  var main = document.querySelector('main');
  var hero = document.querySelector('.hero');
  var chapters = document.querySelectorAll('.chapter');
  if (!main || !hero || !chapters.length) return;
  var c = make(main), el = c.el, show = c.show;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mode = null, jump = null, pos = { x: 0, y: 0 }, lastStepY = null, stepFrame = 'climbA';

  function lineX() { return chapters[0].offsetLeft + 0.5 - W / 2; }
  function waveSpot() {
    var last = hero.lastElementChild;
    return { x: lineX(), y: last.offsetTop + last.offsetHeight + 16 };
  }
  function climbSpot() {
    var top = chapters[0].offsetTop; // the line starts at the first chapter
    var lastCh = chapters[chapters.length - 1];
    var bottom = lastCh.offsetTop + lastCh.offsetHeight - H;
    var mainTop = main.getBoundingClientRect().top + window.scrollY;
    var want = window.scrollY + window.innerHeight * HOLD_AT - mainTop - H / 2;
    return { x: lineX(), y: Math.max(top, Math.min(bottom, want)) };
  }
  function place(p) {
    pos = p;
    el.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px)';
  }

  function tick(now) {
    var want = window.scrollY < JUMP_AT ? 'wave' : 'climb';
    if (want !== mode) {
      if (mode === null || reduce) { jump = null; }
      else { jump = { from: pos, start: now }; }
      mode = want;
      lastStepY = null;
    }
    var target = mode === 'wave' ? waveSpot() : climbSpot();

    if (jump) {
      var t = Math.min(1, (now - jump.start) / JUMP_MS);
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var hop = Math.sin(Math.PI * t) * 70;
      place({
        x: jump.from.x + (target.x - jump.from.x) * e,
        y: jump.from.y + (target.y - jump.from.y) * e - hop
      });
      show('jump');
      if (t >= 1) jump = null;
    } else if (mode === 'wave') {
      place(target);
      show(reduce ? 'waveA' : (Math.floor(now / 350) % 2 ? 'waveB' : 'waveA'));
    } else {
      place(target);
      if (lastStepY === null) lastStepY = target.y;
      if (Math.abs(target.y - lastStepY) >= STEP) {
        stepFrame = stepFrame === 'climbA' ? 'climbB' : 'climbA';
        lastStepY = target.y;
      }
      show(stepFrame);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
