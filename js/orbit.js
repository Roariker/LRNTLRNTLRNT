// The Thoughts page as a solar system, plus shooting stars.
// The black hole in the middle (js/blackhole.js) is Life and Death. Four planets orbit it, one per topic
// (TOPICS below). Hovering a world lights it up and shows its description; clicking it flies the camera
// there, and that topic's essays circle it as small moons. Moving the mouse turns the view, scroll zooms.
// Essays are the <article class="post"> entries in blog.html. Give each one a data-topic with a topic id
// below (life-and-death, ai, people-and-being, economics, fun); that is all it takes to add an essay.
// blog.html#economics (or any topic id) opens straight onto that world.
// Without WebGL, without JS, or with reduced motion, the plain list in blog.html is shown instead.
(function () {
  var TOPICS = [
    { id: 'life-and-death', name: 'Life and Death',
      desc: 'The black hole at the center, which everything else circles. Mortality, meaning, and what to do with the time we get.' },
    // a: average orbit radius, e: how stretched the orbit is, inc: tilt against the disk, node: which way it tilts,
    // period: seconds per orbit, size: planet radius (the black hole's disk ends at 14, its shadow is 2.6 across)
    { id: 'ai', name: 'AI', a: 17.5, e: 0.07, inc: 0.10, node: 0.4, period: 38, size: 1.0,
      desc: 'The closest world. Ultra hot, ultra dense, hard to stand on. Essays on artificial intelligence and what it is doing to everything else.' },
    { id: 'people-and-being', name: 'People and Being', a: 23.5, e: 0.13, inc: -0.16, node: 2.1, period: 64, size: 1.9,
      desc: 'Oceans, weather and living things. Essays on minds, relationships, attention, and how to be a person.' },
    { id: 'economics', name: 'Economics', a: 31, e: 0.05, inc: 0.07, node: 4.0, period: 105, size: 2.9,
      desc: 'A gas giant whose pull bends everything nearby. Essays on incentives, markets, and the systems we build.' },
    { id: 'fun', name: 'Fun', a: 40, e: 0.12, inc: -0.24, node: 5.3, period: 150, size: 1.6,
      desc: 'The far out one with the rings. Adventures, games, and things done for the joy of them.' }
  ];
  var FUN = 4;                   // the ringed one
  var tall = window.innerWidth < window.innerHeight;   // phones: look down from higher so the orbits spread vertically
  var SYSTEM_VIEW = { elev: tall ? 0.8 : 0.42, dist: tall ? 98 : 82, near: 45, far: 140 };
  var HOLE_VIEW = { elev: 0.22, dist: 30, near: 20, far: 60 };   // landing on Life and Death
  var PLANET_DIST = 9;           // camera distance when landed, in planet radii
  var FLY_TIME = 1.6;            // seconds to fly between views
  var STAR_EVERY = [2.5, 6];     // seconds between shooting stars (random in this range)

  var bh = window.blackhole;
  var posts = Array.prototype.slice.call(document.querySelectorAll('main article.post'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function topicOf(id) { for (var i = 0; i < TOPICS.length; i++) if (TOPICS[i].id === id) return i; return 0; }

  // Name the topic on each essay in the plain list too.
  posts.forEach(function (el) {
    var t = el.querySelector('time');
    if (!t || el.querySelector('.post-topic')) return;
    var s = document.createElement('span');
    s.className = 'post-topic muted';
    s.textContent = ' / ' + TOPICS[topicOf(el.getAttribute('data-topic'))].name.toLowerCase();
    t.insertAdjacentElement('afterend', s);
  });
  if (!bh || reduce) return;

  var essays = posts.map(function (el) {
    var a = el.querySelector('h3 a') || el.querySelector('a');
    var t = el.querySelector('time');
    var d = el.querySelector('p');
    return {
      title: a ? a.textContent.trim() : 'Untitled',
      href: a ? a.getAttribute('href') : '#',
      date: t ? t.textContent.trim() : '',
      desc: d ? d.textContent.trim() : '',
      topic: topicOf(el.getAttribute('data-topic')),
      speed: 1
    };
  });
  TOPICS.forEach(function (t, ti) {
    t.essays = essays.filter(function (e) { return e.topic === ti; });
    var n = t.essays.length;
    t.essays.forEach(function (e, k) {               // moons: spread out radii, tilts and starting points
      var f = n > 1 ? k / (n - 1) : 0.5;
      e.r = ti === 0 ? 8.5 + 3.5 * f : 1.75 + 1.1 * f; // around the black hole in its units, else in planet radii
      e.inc = (0.12 + 0.14 * ((k * 0.618) % 1)) * (k % 2 ? -1 : 1);
      e.node = k * 1.9;
      e.phase = k * 2.39996;
      e.period = 26 + 10 * k;
    });
    t.theta = ti * 1.7;
    t.spin = ti;
    t.speed = 1;
    t.hi = 0;
    t.pos = [0, 0, 0];
  });

  document.body.classList.add('orbit');

  // ---------------------------------------------------------------- planets, drawn by their own WebGL canvas
  var pc = document.createElement('canvas');
  pc.className = 'planets';
  pc.setAttribute('aria-hidden', 'true');
  bh.canvas.insertAdjacentElement('afterend', pc);
  var gl = pc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  var PFRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime,uRoll;uniform vec3 uCam,uFw,uRt,uUp;',
    'uniform vec4 uP[4];uniform float uSpin[4];uniform float uHi[4];uniform vec3 uRingN;',
    'float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
    'float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);',
    ' return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),',
    '            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}',
    'float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.02+vec3(1.7,9.2,3.1);a*=.5;}return s;}',
    'vec3 atm(int k){return k==0?vec3(1.,.38,.08):k==1?vec3(.35,.6,1.):k==2?vec3(1.,.8,.5):vec3(1.,.55,.9);}',
    // surface colour of planet k at local direction q (turning with the planet), plus what glows by itself
    'vec3 surface(int k,vec3 q,out vec3 glow){glow=vec3(0.);float lat=asin(clamp(q.y,-1.,1.));',
    ' if(k==0){', // AI: charred, crushed crust split by white hot cracks
    '  float n=fbm(q*3.);float c=abs(fbm(q*5.+n*1.5)-.5);float crack=smoothstep(.045,.0,c);',
    '  float pulse=.75+.25*sin(uTime*2.+n*12.);',
    '  glow=mix(vec3(1.,.25,.03),vec3(1.,.85,.5),crack*crack)*crack*2.2*pulse+vec3(.5,.08,.0)*smoothstep(.55,.8,n)*.6;',
    '  return mix(vec3(.05,.035,.03),vec3(.22,.12,.08),n);}',
    ' if(k==1){', // People and Being: oceans, land, ice caps, clouds
    '  float h=fbm(q*2.3);float land=smoothstep(.5,.53,h);',
    '  vec3 sea=mix(vec3(.02,.09,.25),vec3(.05,.25,.45),smoothstep(.3,.5,h));',
    '  vec3 gr=mix(vec3(.13,.32,.1),vec3(.45,.36,.2),smoothstep(.55,.7,h));',
    '  vec3 c=mix(sea,gr,land);c=mix(c,vec3(.92),smoothstep(1.1,1.2,abs(lat)+h*.2));',
    '  float cl=smoothstep(.5,.7,fbm(q*3.5+vec3(uTime*.03,0.,0.)));return mix(c,vec3(1.),cl*.85);}',
    ' if(k==2){', // Economics: banded gas giant with a storm
    '  float w=fbm(vec3(q.x*2.,lat*3.,q.z*2.))*2.4;float b=sin(lat*13.+w);',
    '  vec3 c=mix(vec3(.62,.4,.2),vec3(.96,.86,.62),.5+.5*b);c=mix(c,vec3(.85,.62,.28),smoothstep(.6,1.,sin(lat*5.+w*.5)));',
    '  float lon=atan(q.z,q.x);float st=length(vec2((lon-1.)*.55,(lat+.38)*1.6));',
    '  c=mix(c,vec3(.7,.25,.12),smoothstep(.2,.1,st+fbm(q*8.)*.08));return c;}',
    // Fun: swirled candy stripes
    ' float sw=fbm(q*2.5+vec3(0.,uTime*.02,0.))*3.;float h2=lat*1.2+sw*.5;',
    ' vec3 c=.62+.38*cos(6.2832*(h2+vec3(0.,.33,.67)));return mix(c,vec3(1.),.25);}',
    'void main(){vec2 uv=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);',
    ' float cr=cos(uRoll),sr=sin(uRoll);uv=mat2(cr,-sr,sr,cr)*uv;',
    ' vec3 v=normalize(uFw*1.55+uv.x*uRt+uv.y*uUp);float px=1./min(uRes.x,uRes.y)/1.55;',
    // nearest planet along the ray, and the black hole shadow (which hides what is behind it)
    ' float tb=1e9;int kb=-1;vec3 add=vec3(0.);',
    ' float bt=dot(-uCam,v);float bd=length(uCam+v*bt);float tHole=(bd<2.6&&bt>0.)?bt-sqrt(6.76-bd*bd):1e9;',
    ' for(int k=0;k<4;k++){vec3 oc=uP[k].xyz-uCam;float R=uP[k].w;float t=dot(oc,v);if(t<.1)continue;',
    '  float d=length(oc-v*t);float aa=px*t*1.5;',
    '  if(d<R+aa&&t<tb&&t<tHole){tb=t;kb=k;}',
    '  float vis=t<tHole?1.:0.;float g=exp(-max(d-R,0.)/(R*(k==0?.35:.18)))*step(R,d);', // atmosphere halo
    '  add+=(atm(k)*g*(k==0?.55:.3)+vec3(1.)*uHi[k]*exp(-abs(d-R*1.12)/(R*.035))*.5)*vis;}',
    ' vec4 outc=vec4(add,0.);',
    ' if(kb>=0){vec4 P=uP[0];float sp=uSpin[0];float hi=uHi[0];',
    '  if(kb==1){P=uP[1];sp=uSpin[1];hi=uHi[1];}if(kb==2){P=uP[2];sp=uSpin[2];hi=uHi[2];}if(kb==3){P=uP[3];sp=uSpin[3];hi=uHi[3];}',
    '  vec3 oc=P.xyz-uCam;float R=P.w;float t=dot(oc,v);float d=length(oc-v*t);float aa=px*t*1.5;',
    '  float th=t-sqrt(max(R*R-d*d,0.));vec3 X=uCam+v*th;vec3 n=normalize(X-P.xyz);',
    '  float cs=cos(sp),ss=sin(sp);vec3 q=vec3(cs*n.x-ss*n.z,n.y,ss*n.x+cs*n.z);',
    '  vec3 glow;vec3 base=surface(kb,q,glow);',
    '  vec3 L=normalize(-P.xyz);float dif=max(dot(n,L),0.);float wrap=max(dot(n,L)*.5+.5,0.);',
    '  float fill=max(dot(n,-v),0.);', // soft light from the viewer so the night side still shows its colours
    '  vec3 light=vec3(1.,.86,.7)*dif*1.25+vec3(.55,.6,.75)*.22*fill+vec3(1.,.6,.35)*.06*wrap;',
    '  float rim=pow(1.-max(dot(n,-v),0.),3.);',
    '  vec3 c=base*light+glow+atm(kb)*rim*(.25+dif*.6)+vec3(1.)*rim*hi*.35;c*=1.+hi*.25;',
    '  if(kb==1){float spec=pow(max(dot(reflect(-L,n),-v),0.),40.)*dif;c+=vec3(1.,.9,.8)*spec*.5;}',
    '  float a=smoothstep(R+aa,R-aa,d);',
    // a planet behind the inner disk shows through it only partly
    '  float tdisk=-uCam.y/v.y;vec3 Xd=uCam+v*tdisk;float rd=length(Xd.xz);',
    '  if(tdisk>0.&&tdisk<th&&rd>3.&&rd<14.)a*=.45+.55*smoothstep(9.,14.,rd);',
    '  outc=vec4(c*a+add*(1.-a),a);}',
    // rings of Fun (planet 3), lit by the black hole, hidden where the planet is in front
    ' {vec4 P=uP[3];float R=P.w;float den=dot(v,uRingN);',
    '  if(abs(den)>1e-4){float t=dot(P.xyz-uCam,uRingN)/den;',
    '   if(t>.1&&t<tHole&&(kb<0||t<tb)){vec3 X=uCam+v*t;float r=length(X-P.xyz)/R;',
    '    if(r>1.35&&r<2.45){',
    '     float band=.5+.5*sin(r*38.)*sin(r*11.+1.);float gap=smoothstep(.0,.04,abs(r-1.85));',
    '     float ra=(.35+.55*band)*gap*smoothstep(1.35,1.45,r)*smoothstep(2.45,2.3,r);',
    '     vec3 rc=.6+.4*cos(6.2832*(r*.8+vec3(0.,.33,.67)));',
    // the planet's shadow falls across the ring
    '     vec3 L=normalize(-X);vec3 oc2=P.xyz-X;float tt=dot(oc2,L);float sh=tt>0.?mix(.3,1.,smoothstep(R*.85,R*1.05,length(oc2-L*tt))):1.;',
    '     rc*=(.35+.9*abs(dot(uRingN,L)))*sh*(1.+uHi[3]*.3);',
    '     outc=vec4(rc*ra+outc.rgb*(1.-ra),ra+outc.a*(1.-ra));}}}}',
    ' outc.rgb=outc.rgb/(1.+outc.rgb*.35);',
    ' gl_FragColor=outc;}'
  ].join('\n');
  var PU = null;
  if (gl) {
    try {
      var sh = function (type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      var prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, PFRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      PU = {};
      ['uRes', 'uTime', 'uRoll', 'uCam', 'uFw', 'uRt', 'uUp', 'uP', 'uSpin', 'uHi', 'uRingN'].forEach(function (n) {
        PU[n] = gl.getUniformLocation(prog, n);
      });
    } catch (err) { PU = null; if (window.console) console.warn('planets disabled:', err.message); }
  }
  if (!PU) { pc.remove(); document.body.classList.remove('orbit'); return; }

  // ---------------------------------------------------------------- labels: world names and essay moons
  var layer = document.createElement('div');
  layer.className = 'orbit-layer';
  document.body.appendChild(layer);

  var hover = -1;            // world under the pointer (system view)
  var labelHover = -1;       // world whose name label is hovered or focused
  TOPICS.forEach(function (t, ti) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'planet-label';
    b.textContent = t.name;
    b.setAttribute('aria-label', t.name + ', ' + t.essays.length + (t.essays.length === 1 ? ' essay' : ' essays') + '. Fly there.');
    b.addEventListener('click', function (ev) { ev.stopPropagation(); go(ti); });
    b.addEventListener('pointerenter', function () { labelHover = ti; });
    b.addEventListener('pointerleave', function () { labelHover = -1; });
    b.addEventListener('focus', function () { labelHover = ti; });
    b.addEventListener('blur', function () { labelHover = -1; });
    layer.appendChild(b);
    t.label = b;
  });

  essays.forEach(function (e, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'orbit-essay';
    b.style.display = 'none';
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

  // description shown while hovering a world
  var tip = document.createElement('div');
  tip.className = 'planet-tip';
  tip.hidden = true;
  tip.innerHTML = '<h2></h2><p class="planet-tip-desc"></p><p class="muted planet-tip-count"></p>';
  document.body.appendChild(tip);

  // panel shown once you land on a world: its essays, and the way back
  var panel = document.createElement('section');
  panel.className = 'topic-panel';
  panel.hidden = true;
  panel.innerHTML = '<button type="button" class="topic-back">&lt; solar system</button><h2></h2>' +
    '<p class="topic-desc"></p><ul class="topic-essays"></ul>';
  document.body.appendChild(panel);
  panel.querySelector('.topic-back').addEventListener('click', function (ev) { ev.stopPropagation(); go(-1); });
  panel.addEventListener('click', function (ev) { ev.stopPropagation(); });

  function fillPanel(ti) {
    var t = TOPICS[ti];
    panel.querySelector('h2').textContent = t.name;
    panel.querySelector('.topic-desc').textContent = t.desc;
    var ul = panel.querySelector('.topic-essays');
    ul.innerHTML = '';
    if (!t.essays.length) {
      var li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Nothing has landed here yet.';
      ul.appendChild(li);
    }
    t.essays.forEach(function (e) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = e.title;
      b.addEventListener('click', function () { openCard(essays.indexOf(e)); });
      b.addEventListener('pointerenter', function () { e.hover = true; e.el.classList.add('is-lit'); });
      b.addEventListener('pointerleave', function () { e.hover = false; e.el.classList.remove('is-lit'); });
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  // ---------------------------------------------------------------- essay card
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

  // ---------------------------------------------------------------- flying between the system and a world
  var at = -1;               // -1: the whole system; otherwise the topic you are at
  var from = -1, fly = 1;    // fly goes 0..1 while travelling from `from` to `at`
  var flyDist0 = SYSTEM_VIEW.dist, flyDist1 = SYSTEM_VIEW.dist;
  var orbitAngle = null;     // at a planet the camera turns with the planet's orbit, so the lit side stays in view

  function viewFor(ti) {
    if (ti < 0) return SYSTEM_VIEW;
    if (ti === 0) return HOLE_VIEW;
    var R = TOPICS[ti].size;
    return { elev: 0.28, dist: R * PLANET_DIST, near: R * 4, far: R * 16 };
  }
  function focusOf(ti) { return ti <= 0 ? [0, 0, 0] : TOPICS[ti].pos; }
  function nearAngle(a, ref) { while (a - ref > Math.PI) a -= 2 * Math.PI; while (a - ref < -Math.PI) a += 2 * Math.PI; return a; }

  function go(ti) {
    if (ti === at) return;
    closeCard();
    from = at; at = ti; fly = 0;
    var v = viewFor(ti);
    flyDist0 = bh.view.dist; flyDist1 = v.dist;
    bh.near = Math.min(v.near, flyDist0); bh.far = Math.max(v.far, flyDist0);
    bh.target.elev = v.elev;
    if (ti > 0) {
      // look at the planet from about 50 degrees off the black hole's direction: mostly lit, with a terminator
      var P = TOPICS[ti].pos;
      bh.target.azim = nearAngle(Math.atan2(-P[0], -P[2]) + 0.9, bh.view.azim);
      orbitAngle = Math.atan2(P[0], P[2]);
    } else orbitAngle = null;
    hover = -1; labelHover = -1;
    tip.hidden = true;
    document.body.classList.toggle('landed', ti >= 0);
    TOPICS.forEach(function (t) { t.label.tabIndex = ti >= 0 ? -1 : 0; });
    if (ti >= 0) { fillPanel(ti); panel.hidden = false; } else panel.hidden = true;
    var want = ti >= 0 ? '#' + TOPICS[ti].id : '';
    if ((location.hash || '') !== want && history.pushState) {
      history.pushState(null, '', want || location.pathname + location.search);
    }
  }
  function fromHash() {
    var h = (location.hash || '').slice(1), ti = -1;
    TOPICS.forEach(function (t, i) { if (t.id === h) ti = i; });
    go(ti);
  }
  window.addEventListener('popstate', fromHash);

  // ---------------------------------------------------------------- pointer
  var overUI = false;
  document.addEventListener('pointerover', function (ev) {
    overUI = !!ev.target.closest('.orbit-essay,.planet-label,.essay-card,.topic-panel,.tabs,.view-toggle');
  });
  var mouse = null;
  window.addEventListener('pointermove', function (ev) { mouse = ev.pointerType === 'mouse' ? { x: ev.clientX, y: ev.clientY } : null; });
  document.addEventListener('mouseleave', function () { mouse = null; });

  var proj = [];             // where each world was drawn last frame
  function worldAt(x, y) {
    var hit = -1, best = 1e9;
    for (var i = 1; i < TOPICS.length; i++) {
      var q = proj[i]; if (!q || q.hidden) continue;
      var rr = Math.max(16, TOPICS[i].size * q.k * (i === FUN ? 1.7 : 1.2));
      if (Math.hypot(x - q.x, y - q.y) < rr && q.depth < best) { best = q.depth; hit = i; }
    }
    var h = proj[0];
    if (hit < 0 && h && Math.hypot(x - h.x, y - h.y) < Math.max(26, 5 * h.k)) hit = 0;
    return hit;
  }

  // clicks (or taps) on the sky: a world there takes you to it
  document.addEventListener('click', function (ev) {
    if (ev.target.closest('.essay-card,.orbit-essay,.planet-label,.topic-panel,.tabs,.view-toggle')) return;
    if (open >= 0) { closeCard(); return; }
    if (!document.body.classList.contains('orbit') || at >= 0 || fly < 1) return;
    var w = worldAt(ev.clientX, ev.clientY);
    if (w >= 0) go(w);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (open >= 0) closeCard(); else if (at >= 0) go(-1);
  });

  // ---------------------------------------------------------------- list / solar system toggle
  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'view-toggle';
  document.body.appendChild(toggle);
  function setMode(on) {
    document.body.classList.toggle('orbit', on);
    toggle.textContent = on ? '[list view]' : '[solar system]';
    if (!on) { closeCard(); tip.hidden = true; }
    panel.hidden = !on || at < 0;
  }
  toggle.addEventListener('click', function () { setMode(!document.body.classList.contains('orbit')); });
  setMode(true);

  var hint = document.createElement('p');
  hint.className = 'orbit-hint muted';
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  hint.textContent = touch ? 'drag to look around. tap a world.' : 'move the mouse to look around. click a world.';
  document.body.appendChild(hint);
  document.addEventListener('click', function () { hint.classList.add('is-gone'); });

  // ---------------------------------------------------------------- shooting stars and orbit paths (2D canvas)
  var sky = document.createElement('canvas');
  sky.className = 'shooting-stars';
  sky.setAttribute('aria-hidden', 'true');
  bh.canvas.insertAdjacentElement('afterend', sky);
  var sctx = sky.getContext('2d');
  var meteors = [], nextStar = 1.5 + Math.random() * 2;
  function rand(a, b) { return a + Math.random() * (b - a); }
  function spawnMeteor(W, H) {
    var fromLeft = Math.random() < 0.5;
    var ang = rand(0.25, 0.65);
    meteors.push({
      x: fromLeft ? rand(-0.1, 0.5) * W : rand(0.5, 1.1) * W,
      y: rand(-0.05, 0.45) * H,
      dx: (fromLeft ? 1 : -1) * Math.cos(ang), dy: Math.sin(ang),
      v: rand(700, 1200), len: rand(110, 240), life: rand(0.7, 1.2), age: 0
    });
  }
  function drawSky(dt, W, H, systemAmount) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (sky.width !== Math.round(W * dpr) || sky.height !== Math.round(H * dpr)) {
      sky.width = Math.round(W * dpr); sky.height = Math.round(H * dpr);
    }
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, W, H);
    // faint dotted orbit paths, only in the system view
    if (systemAmount > 0.01 && document.body.classList.contains('orbit')) {
      sctx.lineWidth = 1;
      sctx.setLineDash([2, 5]);
      for (var ti = 1; ti < TOPICS.length; ti++) {
        var t = TOPICS[ti];
        sctx.strokeStyle = 'rgba(255,255,255,' + (0.16 * systemAmount * (1 + 2 * t.hi)).toFixed(3) + ')';
        sctx.beginPath();
        var started = false;
        for (var k = 0; k <= 120; k++) {
          var q = project(orbitPoint(t, k / 120 * 2 * Math.PI));
          if (!q || q.hidden) { started = false; continue; }
          if (started) sctx.lineTo(q.x, q.y); else { sctx.moveTo(q.x, q.y); started = true; }
        }
        sctx.stroke();
      }
      sctx.setLineDash([]);
    }
    nextStar -= dt;
    if (nextStar <= 0) { spawnMeteor(W, H); nextStar = rand(STAR_EVERY[0], STAR_EVERY[1]); }
    meteors = meteors.filter(function (m) { return m.age < m.life; });
    meteors.forEach(function (m) {
      m.age += dt;
      m.x += m.dx * m.v * dt; m.y += m.dy * m.v * dt;
      var p = m.age / m.life;
      var a = Math.min(1, p * 6) * (1 - p);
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

  // ---------------------------------------------------------------- geometry
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp3(a, b, s) { return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; }
  // a point on a circle (radius r, angle th) tilted by inc around the node direction
  function tilted(r, th, inc, node) {
    var x = r * Math.cos(th), z = r * Math.sin(th);
    var y = -z * Math.sin(inc); z = z * Math.cos(inc);
    var cn = Math.cos(node), sn = Math.sin(node);
    return [x * cn + z * sn, y, -x * sn + z * cn];
  }
  function orbitPoint(t, th) { return tilted(t.a * (1 - t.e * t.e) / (1 + t.e * Math.cos(th)), th, t.inc, t.node); }

  var C = {};   // this frame's camera (the same one the black hole shader uses)
  function project(P) {
    var rel = sub(P, C.cam);
    var depth = dot(rel, C.fw);
    if (depth < 0.5) return null;
    var cx = 1.55 * dot(rel, C.rt) / depth, cy = 1.55 * dot(rel, C.up) / depth;
    var sx = C.cr * cx - C.sr * cy, sy = C.sr * cx + C.cr * cy;
    var x = C.W / 2 + sx * C.S, y = C.H / 2 - sy * C.S;
    var hidden = false;            // behind the black hole's shadow?
    if (C.hole && dot(P, P) > 1 && depth > C.hole.depth) hidden = Math.hypot(x - C.hole.x, y - C.hole.y) < 2.6 * C.hole.k * 1.1;
    return { x: x, y: y, depth: depth, k: 1.55 * C.S / depth, hidden: hidden };
  }

  var ringN = norm([0.35, 1, -0.25]);
  var t0 = performance.now();
  function ease(s) { return s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2; }
  function place(t) { t.pos = orbitPoint(t, t.theta); }
  for (var p0 = 1; p0 < TOPICS.length; p0++) place(TOPICS[p0]);

  // ---------------------------------------------------------------- every frame
  bh.hooks.push(function (now, dt) {
    var on = document.body.classList.contains('orbit');
    var W = window.innerWidth, H = window.innerHeight;
    var lit = at < 0 && fly >= 1 ? (labelHover >= 0 ? labelHover : hover) : -1;

    // planets along their orbits: faster near the black hole, and faster at the near end of each orbit.
    // The hovered one slows almost to a stop so it is easy to click.
    for (var ti = 1; ti < TOPICS.length; ti++) {
      var t = TOPICS[ti];
      t.speed += ((lit === ti ? 0.12 : 1) - t.speed) * Math.min(1, dt * 4);
      var f = Math.pow(1 + t.e * Math.cos(t.theta), 2) / Math.pow(1 - t.e * t.e, 1.5);
      t.theta += dt * t.speed * f * 2 * Math.PI / t.period;
      t.spin += dt * (ti === 3 ? 0.22 : 0.1);
      place(t);
    }

    // fly the camera
    if (fly < 1) fly = Math.min(1, fly + dt / FLY_TIME);
    var s = ease(fly);
    var focus = lerp3(focusOf(from), focusOf(at), s);
    if (fly < 1) {
      bh.view.dist = bh.target.dist = Math.exp(Math.log(flyDist0) + (Math.log(flyDist1) - Math.log(flyDist0)) * s);
    } else {
      var vw = viewFor(at); bh.near = vw.near; bh.far = vw.far;
    }
    if (at > 0 && orbitAngle != null) {
      var P0 = TOPICS[at].pos, ang = Math.atan2(P0[0], P0[2]);
      var dA = nearAngle(ang, orbitAngle) - orbitAngle;
      orbitAngle = ang;
      bh.view.azim += dA; bh.target.azim += dA;
    }
    bh.view.focus = focus;
    var systemAmount = at < 0 ? s : 1 - s;

    var vv = bh.view;
    var dir = [Math.cos(vv.elev) * Math.sin(vv.azim), Math.sin(vv.elev), Math.cos(vv.elev) * Math.cos(vv.azim)];
    C.cam = add(focus, mul(dir, vv.dist));
    C.fw = mul(dir, -1);
    C.rt = norm(cross(C.fw, [0, 1, 0]));
    C.up = cross(C.rt, C.fw);
    C.cr = Math.cos(vv.roll); C.sr = Math.sin(vv.roll);
    C.W = W; C.H = H; C.S = Math.min(W, H);
    C.hole = null; C.hole = project([0, 0, 0]);
    proj = TOPICS.map(function (t, i) { return i ? project(t.pos) : C.hole; });

    drawSky(dt, W, H, systemAmount);

    hover = on && at < 0 && fly >= 1 && mouse && !overUI && open < 0 ? worldAt(mouse.x, mouse.y) : -1;
    document.body.classList.toggle('over-world', hover >= 0);
    bh.hold = overUI || open >= 0 || lit >= 0;

    if (!on) return;

    // draw the planets
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (pc.width !== cw || pc.height !== ch) { pc.width = cw; pc.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.uniform2f(PU.uRes, cw, ch);
    gl.uniform1f(PU.uTime, (now - t0) / 1000);
    gl.uniform1f(PU.uRoll, vv.roll);
    gl.uniform3fv(PU.uCam, C.cam); gl.uniform3fv(PU.uFw, C.fw); gl.uniform3fv(PU.uRt, C.rt); gl.uniform3fv(PU.uUp, C.up);
    var pv = [], spins = [], his = [];
    TOPICS.forEach(function (T, j) {
      T.hi += ((lit === j ? 1 : 0) - T.hi) * Math.min(1, dt * 8);
      if (j) { pv.push(T.pos[0], T.pos[1], T.pos[2], T.size); spins.push(T.spin); his.push(T.hi); }
    });
    gl.uniform4fv(PU.uP, pv); gl.uniform1fv(PU.uSpin, spins); gl.uniform1fv(PU.uHi, his);
    gl.uniform3fv(PU.uRingN, ringN);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // world names under each world, faded out once you land
    TOPICS.forEach(function (t, i) {
      var q = proj[i], el = t.label;
      if (!q || systemAmount < 0.02) { el.style.visibility = 'hidden'; return; }
      var rad = i ? t.size * q.k * (i === FUN ? 1.5 : 1) : 3.4 * q.k;
      el.style.visibility = 'visible';
      el.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + (q.y + rad + 6).toFixed(1) + 'px) translateX(-50%)';
      el.style.opacity = (systemAmount * (q.hidden ? 0.15 : 1)).toFixed(2);
      el.style.pointerEvents = systemAmount > 0.9 && !q.hidden ? '' : 'none';
      el.classList.toggle('is-lit', lit === i);
      el.style.zIndex = Math.round(1000 - q.depth * 5);
    });

    // description next to the lit world
    if (lit >= 0 && proj[lit]) {
      var tq = proj[lit], T2 = TOPICS[lit];
      if (tip.dataset.topic !== String(lit)) {
        tip.dataset.topic = String(lit);
        tip.querySelector('h2').textContent = T2.name;
        tip.querySelector('.planet-tip-desc').textContent = T2.desc;
        var n = T2.essays.length;
        tip.querySelector('.planet-tip-count').textContent = (n ? n + (n === 1 ? ' essay' : ' essays') : 'no essays yet') + '. click to fly there.';
      }
      tip.hidden = false;
      var r2 = lit ? T2.size * tq.k * (lit === FUN ? 1.6 : 1.1) : 4 * tq.k;
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      var tx = tq.x + r2 + 24, ty = tq.y - th / 2;
      if (tx + tw > W - 12) tx = tq.x - r2 - 24 - tw;
      tx = Math.max(12, Math.min(W - tw - 12, tx)); ty = Math.max(60, Math.min(H - th - 40, ty));
      tip.style.transform = 'translate(' + tx.toFixed(0) + 'px,' + ty.toFixed(0) + 'px)';
    } else if (!tip.hidden) { tip.hidden = true; tip.dataset.topic = ''; }

    // essay moons around the world you are at
    essays.forEach(function (e) { if (e.el.style.display !== 'none' && (at < 0 || e.topic !== at)) e.el.style.display = 'none'; });
    if (at < 0) return;
    var landed = from === at ? 1 : s;
    var centre = focusOf(at), Rp = at ? TOPICS[at].size : 2.6;
    var cq = project(centre);
    var list = TOPICS[at].essays;
    list.forEach(function (e) {
      if (e.el.style.display === 'none') e.el.style.display = '';
      e.dotX = e.el.querySelector('.orbit-dot').offsetLeft + 3;
    });
    list.forEach(function (e) {
      var want = (e.hover || essays.indexOf(e) === open) ? 0 : 1;
      e.speed += (want - e.speed) * Math.min(1, dt * 5);
      e.phase -= dt * e.speed * 2 * Math.PI / e.period;
      var P = add(centre, tilted(at ? e.r * Rp : e.r, e.phase, e.inc, e.node));
      var q = project(P);
      if (!q || !cq) { e.el.style.visibility = 'hidden'; return; }
      var far = q.depth > cq.depth;
      var behind = far && Math.hypot(q.x - cq.x, q.y - cq.y) < Rp * cq.k;
      var left = q.x > W / 2;
      if (left !== e.left) { e.left = left; e.el.classList.toggle('is-left', left); return; }
      e.el.style.visibility = 'visible';
      e.el.style.transform = 'translate(' + (q.x - e.dotX).toFixed(1) + 'px,' + q.y.toFixed(1) + 'px)';
      e.el.style.opacity = (Math.max(0, landed * 1.6 - 0.6) * (behind ? 0.08 : (far ? 0.7 : 1))).toFixed(2);
      e.el.style.pointerEvents = behind || landed < 0.9 ? 'none' : '';
      e.el.style.zIndex = Math.round(1000 - q.depth * 5);
    });
  });

  // start in the system view, or straight on a world if the address names one (blog.html#economics)
  bh.view.dist = bh.target.dist = SYSTEM_VIEW.dist;
  bh.view.elev = bh.target.elev = SYSTEM_VIEW.elev;
  bh.near = SYSTEM_VIEW.near; bh.far = SYSTEM_VIEW.far;
  if (location.hash.length > 1) fromHash();
})();
