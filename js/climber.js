// 8-bit climber on the Me page timeline (me.html).
// window.Climber.make(parent) draws the climber; js/journey.js uses it on the winding path,
// and js/silkroad.js uses it (bike, plane and crash frames) on the silk road essay.
// When the winding path is off (reduced motion), this file runs the plain vertical timeline:
// the climber waves at the top, jumps onto the line once you start scrolling,
// then shimmies down the line as you scroll. Scroll back to the top and it hops back up.
(function () {
  var TIMELINE = document.body.classList.contains('timeline');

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

  // Rides for the winding path (js/journey.js). Drawn wider than the climber.
  // A and B frames alternate as it moves (pedals and wheels turn, the propeller spins).
  // monkey bars: hanging under the line, hands on the top row
  F.hangA = [
    'kk.......kk', '.k.......k.', '.k.kkkkk.k.', '.k.kkkkk.k.', '.k.kwwwk.k.', '.k.wkwkw.k.', '.kkwwwwwkk.',
    '..kkkkkkk..', '...kkkkk...', '...kkkkk...', '...kkkkk...', '...kkkkk...', '...kk.kk...', '..kk...kk..',
    '.kk.....kk.', '.k.......k.'
  ];
  F.hangB = [
    '..kk...kk..', '..k.....k..', '..kkkkkkk..', '..kkkkkkk..', '..kkwwwkk..', '...wkwkw...', '..kwwwwwk..',
    '..kkkkkkk..', '...kkkkk...', '...kkkkk...', '...kkkkk...', '...kkkkk...', '....kkkk...', '....kk.kk..',
    '....kk..kk.', '....kk...kk'
  ];
  // bike
  F.bikeA = [
    '..........kkkkk.........', '.........kkkkkkk........', '.........kkkkwwk........',
    '.........kkkwkwk........', '.........kkkwwwwk.......', '.........kkkwkkk........',
    '..........kk............', '..........kkk...........', '.........kkk.kk.........',
    '.........kk....kkkk.....', '.........kk.....k.......', '........kkkkk...k.......',
    '.........kkkkkkkk.......', '....kkk.kk...kkkkkkk....', '..kk.k.kk.k..kkkkkk.kk..',
    '..k..kk.k.k..k.k.kk..k..', '.k...kk..k.kkkk...k...k.', '.kkkkkkkkkkk.kkkkkkkkkk.',
    '.k...k...k...kk...k...k.', '..k..k..k......k..k..k..', '..kk.k.kk......kk.k.kk..',
    '....kkk..........kkk....'
  ];
  F.bikeB = [
    '..........kkkkk.........', '.........kkkkkkk........', '.........kkkkwwk........',
    '.........kkkwkwk........', '.........kkkwwwwk.......', '.........kkkwkkk........',
    '..........kk............', '..........kkk...........', '.........kkk.kk.........',
    '.........kk....kkkk.....', '.........kk.....k.......', '........kkk.....k.......',
    '.........kkkkkkkk.......', '....kkk.kk.kk..kkkkk....', '..kk...kk.kkk.kkkk..kk..',
    '..kk..kkk.k..k.kkk..kk..', '.k..k.k..k.kk.k..kkk..k.', '.k...kkkkkkk..k...k...k.',
    '.k..k.k..k....k..k.k..k.', '..kk...kk......kk...kk..', '..kk...kk......kk...kk..',
    '....kkk..........kkk....'
  ];
  // motorcycle
  F.motoA = [
    '............................', '...........kkkkk............', '..........kkkkkkk...........',
    '..........kkkkwwk...........', '..........kkkwkwk...........', '..........kkkwwwwk..........',
    '..........kkkwkkk...........', '...........kk...............', '...........kkkkkkkkkkkkk....',
    '............kk.......k......', '............kkk.....k.......', '.........kkkkkkkkkkkkk......',
    '........kkkkkkkkkkkkkk......', '....kkk.kkkkwwwkkkkkkkkk....', 'k.kkkkkkkkkkkkkkkkkkkkkkkk..',
    '..kkkkkkkkkkkkkkkkkkkkk.kk..', 'kkkkkk..kk........kk..kk.kk.', '.kkkkkkkkkkkk.....kkkkkkkkk.',
    '.kk..k..kk........kk..k..kk.', '..kk.k.kk..........kk.k.kk..', '..kkkkkkk..........kkkkkkk..',
    '....kkk..............kkk....'
  ];
  F.motoB = [
    '............................', '...........kkkkk............', '..........kkkkkkk...........',
    '..........kkkkwwk...........', '..........kkkwkwk...........', '..........kkkwwwwk..........',
    '..........kkkwkkk...........', '...........kk...............', '...........kkkkkkkkkkkkk....',
    '............kk.......k......', '............kkk.....k.......', '.........kkkkkkkkkkkkk......',
    '........kkkkkkkkkkkkkk......', '....kkk.kkkkwwwkkkkkkkkk....', '.kkkkkkkkkkkkkkkkkkkkkkkkk..',
    'k.kkkkkkkkkkkkkkkkkkkkk.kk..', '.kkkk.k.kk........kk.kkk.kk.', '.kk..kkkkkkkk.....kk..kk.kk.',
    '.kk.k.k.kk........kk.k.k.kk.', '..kk...kk..........kk...kk..', '..kkkkkkk..........kkkkkkk..',
    '....kkk..............kkk....'
  ];
  // prop plane
  F.planeA = [
    '............................', '..............kkk...........', '..kk.........kkkkk..........',
    '..kk.........kwwkk..........', '..kkk......kkkkwwkk........k', '..kkk......k......kk.......k',
    '..kk.kkkkkkkkkkkkkkkkkk....k', '..kkkkkkkkkkkkkkkkkkkkkkk..k', '..kkkkkkkkwwwwwwwwwkkkkkkkkk',
    '..kkkkkkkkkkkkkkkkkkkkkkk..k', '.......kkkkkkkkkkkkkkk.....k', '............k.......k......k',
    '...........kkk.....kkk.....k', '...........kwk.....kwk......', '............................'
  ];
  F.planeB = [
    '............................', '..............kkk...........', '..kk.........kkkkk..........',
    '..kk.........kwwkk..........', '..kkk......kkkkwwkk.........', '..kkk......k......kk........',
    '..kk.kkkkkkkkkkkkkkkkkk.....', '..kkkkkkkkkkkkkkkkkkkkkkk..k', '..kkkkkkkkwwwwwwwwwkkkkkkkkk',
    '..kkkkkkkkkkkkkkkkkkkkkkk..k', '.......kkkkkkkkkkkkkkk......', '............k.......k.......',
    '...........kkk.....kkk......', '...........kwk.....kwk......', '............................'
  ];
  // Crash (silk road essay): the bike on its own, the rider lying down, and dizzy stars.
  F.bikeEmptyA = F.bikeA.map(function (r, y) {
    if (y < 9) return '........................';
    if (y < 12) return ['...............kkkk.....', '................k.......', '........kkkk....k.......'][y - 9];
    return r;
  });
  F.bikeEmptyB = F.bikeEmptyA.slice(0, 13).concat(F.bikeB.slice(13));
  F.lying = [
    '..............kkkkk.', '.............kkkkkkk', '.............kwwwwkk',
    'kk...kkkkkkkkkwkwkkk', 'kkkkkkkkkkkkkkwwwwkk', 'kk...kkkkkkkk.kkkkk.', '.......k...k........'
  ];
  F.dizzyA = ['.k.....k...', 'kkk...kkk..', '.k.....k...'];
  F.dizzyB = ['...k.....k.', '..kkk...kkk', '...k.....k.'];

  // Where each frame touches the path, in frame pixels (x from the left, y from the top).
  var ANCHOR = {
    waveA: [5.5, 16], waveB: [5.5, 16], jump: [5.5, 8], climbA: [5.5, 8], climbB: [5.5, 8],
    walkA: [5.5, 15.5], walkB: [5.5, 15.5], hangA: [5.5, 0.5], hangB: [5.5, 0.5],
    bikeA: [11.5, 21.5], bikeB: [11.5, 21.5], motoA: [13.5, 21.5], motoB: [13.5, 21.5], planeA: [14, 19], planeB: [14, 19],
    bikeEmptyA: [11.5, 21.5], bikeEmptyB: [11.5, 21.5], lying: [10, 7], dizzyA: [5.5, 3], dizzyB: [5.5, 3]
  };

  var COLORS = { k: 'var(--climber-ink, #000)', w: 'var(--climber-face, #fff)' };
  var NS = 'http://www.w3.org/2000/svg';
  var W = 11 * PX, H = 16 * PX;

  // make(parent, anchored): with anchored, the element's position is the frame's ANCHOR point
  // (journey.js). Without it, the position is the frame's top left corner (plain timeline).
  function make(parent, anchored) {
    var el = document.createElement('div');
    el.className = 'climber';
    el.setAttribute('aria-hidden', 'true');
    var svg = document.createElementNS(NS, 'svg');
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
        flip = !!flip;
        if (shown === name && flip === flipped) return;
        if (shown !== name) {
          if (shown) groups[shown].style.display = 'none';
          groups[name].style.display = '';
          var fw = F[name][0].length, fh = F[name].length;
          svg.setAttribute('width', fw * PX); svg.setAttribute('height', fh * PX);
          svg.setAttribute('viewBox', '0 0 ' + fw + ' ' + fh);
          shown = name;
        }
        var a = anchored ? ANCHOR[name] : [0, 0];
        svg.style.left = (-a[0] * PX) + 'px';
        svg.style.top = (-a[1] * PX) + 'px';
        svg.style.transformOrigin = (a[0] * PX) + 'px 50%';
        svg.style.transform = flip ? 'scaleX(-1)' : '';
        flipped = flip;
      }
    };
  }
  window.Climber = { make: make };

  // Plain vertical timeline (the winding path is off).
  if (!TIMELINE || document.documentElement.classList.contains('winding')) return;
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
