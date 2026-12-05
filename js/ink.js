// Ink in water behind the landing screen.
// Moving the mouse (or a finger) stirs dark ink into a fluid simulation. The ink stays where it
// settles. Scrolling down fades it out; scrolling back up to the top fades the same ink back in.
// Starts after the page has loaded, and compiles its shaders in the background where the browser
// allows it, so setting up never holds up the rest of the landing page.
(function () {
  if (!document.body.classList.contains('landing')) return;
  if (document.readyState === 'complete') setTimeout(boot, 0);
  else window.addEventListener('load', function () { setTimeout(boot, 0); });
  function boot() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var hero = document.querySelector('.hero');
  if (!hero) return;

  // Tuning
  var INK_MAX = 0.55;        // darkest the ink can get (0 = none, 1 = black). Keeps text readable.
  var INK_AMOUNT = 0.07;     // ink added per mouse movement
  var SPLAT_RADIUS = 0.0012; // size of each drop
  var FORCE = 2000;          // how hard the mouse pushes the water
  var CURL = 22;             // swirliness
  var VELOCITY_FADE = 1.2;   // how fast the water calms down (overridden by the viscosity cycle)
  // Viscosity cycle: the water slowly thickens from 10% to 90%, then thins back to 10%, and repeats.
  var VISC_MIN = 0.1, VISC_MAX = 0.9;
  var VISC_RISE_S = 25;      // seconds to thicken from 10% to 90%
  var VISC_FALL_S = 4;       // seconds to thin back down to 10%
  var INK_FADE = 0.0;        // 0 = ink never fades on its own
  var FADE_BY = 0.8;         // fully faded once scrolled this fraction of the landing screen
  var SIM_RES = 128, DYE_RES = 768, PRESSURE_STEPS = 20;

  var canvas = document.createElement('canvas');
  canvas.className = 'ink';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.classList.add('ink-wait'); // hidden until the first frame is drawn
  document.body.insertBefore(canvas, document.body.firstChild);

  var params = { alpha: false, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: false };
  var gl = canvas.getContext('webgl2', params), isGL2 = !!gl;
  if (!gl) gl = canvas.getContext('webgl', params) || canvas.getContext('experimental-webgl', params);
  if (!gl) { canvas.remove(); return; }

  // Pick a float texture format this device can render into and filter.
  var halfType, linear, fmtRGBA, fmtRG, fmtR;
  if (isGL2) {
    gl.getExtension('EXT_color_buffer_float');
    linear = !!gl.getExtension('OES_texture_float_linear') || true; // half float is always filterable in WebGL2
    halfType = gl.HALF_FLOAT;
    fmtRGBA = pickFormat(gl.RGBA16F, gl.RGBA);
    fmtRG = pickFormat(gl.RG16F, gl.RG) || fmtRGBA;
    fmtR = pickFormat(gl.R16F, gl.RED) || fmtRG;
  } else {
    var hf = gl.getExtension('OES_texture_half_float');
    if (!hf) { canvas.remove(); return; }
    linear = !!gl.getExtension('OES_texture_half_float_linear');
    halfType = hf.HALF_FLOAT_OES;
    fmtRGBA = fmtRG = fmtR = pickFormat(gl.RGBA, gl.RGBA);
  }
  if (!fmtRGBA) { canvas.remove(); return; }

  function pickFormat(internal, format) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, format, halfType, null);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
    return ok ? { internal: internal, format: format } : null;
  }

  // Shaders
  var VERT = 'precision highp float;attribute vec2 aPos;varying vec2 vUv,vL,vR,vT,vB;uniform vec2 texel;' +
    'void main(){vUv=aPos*.5+.5;vL=vUv-vec2(texel.x,0.);vR=vUv+vec2(texel.x,0.);vT=vUv+vec2(0.,texel.y);vB=vUv-vec2(0.,texel.y);gl_Position=vec4(aPos,0.,1.);}';
  var HEAD = 'precision highp float;precision highp sampler2D;varying vec2 vUv,vL,vR,vT,vB;';
  var FRAG = {
    copy: 'uniform sampler2D uTex;void main(){gl_FragColor=texture2D(uTex,vUv);}',
    clear: 'uniform sampler2D uTex;uniform float value;void main(){gl_FragColor=value*texture2D(uTex,vUv);}',
    splat: 'uniform sampler2D uTarget;uniform float aspect,radius;uniform vec3 color;uniform vec2 point;' +
      'void main(){vec2 p=vUv-point;p.x*=aspect;vec3 s=exp(-dot(p,p)/radius)*color;gl_FragColor=vec4(texture2D(uTarget,vUv).xyz+s,1.);}',
    advect: 'uniform sampler2D uVelocity,uSource;uniform vec2 texel,dyeTexel;uniform float dt,dissipation;' +
      (linear ? 'vec4 samp(sampler2D t,vec2 uv,vec2 ts){return texture2D(t,uv);}'
              : 'vec4 samp(sampler2D t,vec2 uv,vec2 ts){vec2 st=uv/ts-.5;vec2 i=floor(st);vec2 f=fract(st);' +
                'vec4 a=texture2D(t,(i+vec2(.5,.5))*ts),b=texture2D(t,(i+vec2(1.5,.5))*ts),c=texture2D(t,(i+vec2(.5,1.5))*ts),d=texture2D(t,(i+vec2(1.5,1.5))*ts);' +
                'return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}') +
      'void main(){vec2 c=vUv-dt*samp(uVelocity,vUv,texel).xy*texel;gl_FragColor=samp(uSource,c,dyeTexel)/(1.+dissipation*dt);}',
    divergence: 'uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).x,R=texture2D(uVelocity,vR).x,T=texture2D(uVelocity,vT).y,B=texture2D(uVelocity,vB).y;' +
      'vec2 C=texture2D(uVelocity,vUv).xy;if(vL.x<0.)L=-C.x;if(vR.x>1.)R=-C.x;if(vT.y>1.)T=-C.y;if(vB.y<0.)B=-C.y;gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}',
    curl: 'uniform sampler2D uVelocity;void main(){float L=texture2D(uVelocity,vL).y,R=texture2D(uVelocity,vR).y,T=texture2D(uVelocity,vT).x,B=texture2D(uVelocity,vB).x;gl_FragColor=vec4(.5*(R-L-T+B),0.,0.,1.);}',
    vorticity: 'uniform sampler2D uVelocity,uCurl;uniform float curl,dt;void main(){float L=texture2D(uCurl,vL).x,R=texture2D(uCurl,vR).x,T=texture2D(uCurl,vT).x,B=texture2D(uCurl,vB).x,C=texture2D(uCurl,vUv).x;' +
      'vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+.0001;f*=curl*C;f.y*=-1.;vec2 v=texture2D(uVelocity,vUv).xy+f*dt;gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.);}',
    pressure: 'uniform sampler2D uPressure,uDivergence;void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x,d=texture2D(uDivergence,vUv).x;gl_FragColor=vec4((L+R+B+T-d)*.25,0.,0.,1.);}',
    gradient: 'uniform sampler2D uPressure,uVelocity;void main(){float L=texture2D(uPressure,vL).x,R=texture2D(uPressure,vR).x,T=texture2D(uPressure,vT).x,B=texture2D(uPressure,vB).x;' +
      'vec2 v=texture2D(uVelocity,vUv).xy-vec2(R-L,T-B);gl_FragColor=vec4(v,0.,1.);}',
    // White water, dark ink. A little paper grain so it reads as ink, not a gradient.
    display: 'uniform sampler2D uTex;uniform float inkMax;' +
      'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
      'void main(){float d=texture2D(uTex,vUv).x;float a=inkMax*(1.-exp(-d*1.6));a*=.94+.06*h(gl_FragCoord.xy);gl_FragColor=vec4(vec3(1.-a),1.);}'
  };

  // Start every compile and link without waiting on any of them. With KHR_parallel_shader_compile
  // the browser does the work off the main thread; finishPrograms() runs once all are done.
  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var parallel = gl.getExtension('KHR_parallel_shader_compile');
  var vs = shader(gl.VERTEX_SHADER, VERT), pending = {}, P = null;
  Object.keys(FRAG).forEach(function (k) {
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, HEAD + FRAG[k]));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    pending[k] = prog;
  });
  function programsDone() {
    if (!parallel) return true;
    return Object.keys(pending).every(function (k) { return gl.getProgramParameter(pending[k], parallel.COMPLETION_STATUS_KHR); });
  }
  function finishPrograms() {
    var out = {};
    try {
      Object.keys(pending).forEach(function (k) {
        var prog = pending[k];
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        var u = {}, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
        for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(prog, i).name; u[name] = gl.getUniformLocation(prog, name); }
        out[k] = { prog: prog, u: u };
      });
    } catch (e) { canvas.remove(); return false; }
    P = out; return true;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);

  function use(p) { gl.useProgram(p.prog); return p.u; }
  function blit(target) {
    if (target) { gl.viewport(0, 0, target.w, target.h); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); }
    else { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }
  var unit = 0;
  function bind(t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); return unit++; }

  function makeFBO(w, h, fmt) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    var f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt.internal, w, h, 0, fmt.format, halfType, null);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex: tex, fb: fb, w: w, h: h, texel: [1 / w, 1 / h] };
  }
  function makeDouble(w, h, fmt) {
    var a = makeFBO(w, h, fmt), b = makeFBO(w, h, fmt);
    return { w: w, h: h, texel: a.texel, read: a, write: b, swap: function () { var t = this.read; this.read = this.write; this.write = t; } };
  }
  function resizeDouble(old, w, h, fmt) {
    if (old.w === w && old.h === h) return old;
    var d = makeDouble(w, h, fmt);
    unit = 0; var u = use(P.copy); gl.uniform2f(u.texel, d.texel[0], d.texel[1]); gl.uniform1i(u.uTex, bind(old.read));
    blit(d.read); // keep the ink that is already there
    return d;
  }
  function gridSize(res) {
    var a = canvas.width / canvas.height; if (a < 1) a = 1 / a;
    var lo = Math.round(res), hi = Math.round(res * a);
    return canvas.width > canvas.height ? [hi, lo] : [lo, hi];
  }

  var velocity, dye, divergence, curlFBO, pressure;
  function setup() {
    var s = gridSize(SIM_RES), d = gridSize(Math.min(DYE_RES, Math.max(canvas.width, canvas.height)));
    dye = dye ? resizeDouble(dye, d[0], d[1], fmtRGBA) : makeDouble(d[0], d[1], fmtRGBA);
    velocity = velocity ? resizeDouble(velocity, s[0], s[1], fmtRG) : makeDouble(s[0], s[1], fmtRG);
    divergence = makeFBO(s[0], s[1], fmtR);
    curlFBO = makeFBO(s[0], s[1], fmtR);
    pressure = makeDouble(s[0], s[1], fmtR);
  }
  function fitCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w === canvas.width && h === canvas.height) return false;
    canvas.width = w; canvas.height = h; return true;
  }
  fitCanvas(); setup();

  function splat(x, y, dx, dy, amount) {
    var aspect = canvas.width / canvas.height;
    var r = radiusNow * (aspect > 1 ? aspect : 1);
    unit = 0; var u = use(P.splat);
    gl.uniform2f(u.texel, velocity.texel[0], velocity.texel[1]);
    gl.uniform1i(u.uTarget, bind(velocity.read)); gl.uniform1f(u.aspect, aspect); gl.uniform1f(u.radius, r);
    gl.uniform2f(u.point, x, y); gl.uniform3f(u.color, dx, dy, 0);
    blit(velocity.write); velocity.swap();
    unit = 0; u = use(P.splat);
    gl.uniform2f(u.texel, dye.texel[0], dye.texel[1]);
    gl.uniform1i(u.uTarget, bind(dye.read)); gl.uniform1f(u.aspect, aspect); gl.uniform1f(u.radius, r);
    gl.uniform2f(u.point, x, y); gl.uniform3f(u.color, amount, 0, 0);
    blit(dye.write); dye.swap();
  }

  function step(dt) {
    gl.disable(gl.BLEND);
    var t = velocity.texel, u;
    unit = 0; u = use(P.curl); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform1i(u.uVelocity, bind(velocity.read)); blit(curlFBO);
    unit = 0; u = use(P.vorticity); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform1i(u.uVelocity, bind(velocity.read));
    gl.uniform1i(u.uCurl, bind(curlFBO)); gl.uniform1f(u.curl, curlNow); gl.uniform1f(u.dt, dt); blit(velocity.write); velocity.swap();
    unit = 0; u = use(P.divergence); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform1i(u.uVelocity, bind(velocity.read)); blit(divergence);
    unit = 0; u = use(P.clear); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform1i(u.uTex, bind(pressure.read)); gl.uniform1f(u.value, 0.8); blit(pressure.write); pressure.swap();
    u = use(P.pressure); gl.uniform2f(u.texel, t[0], t[1]);
    for (var i = 0; i < PRESSURE_STEPS; i++) {
      unit = 0; gl.uniform1i(u.uDivergence, bind(divergence)); gl.uniform1i(u.uPressure, bind(pressure.read)); blit(pressure.write); pressure.swap();
    }
    unit = 0; u = use(P.gradient); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform1i(u.uPressure, bind(pressure.read)); gl.uniform1i(u.uVelocity, bind(velocity.read)); blit(velocity.write); velocity.swap();
    unit = 0; u = use(P.advect); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform2f(u.dyeTexel, t[0], t[1]);
    gl.uniform1i(u.uVelocity, bind(velocity.read)); gl.uniform1i(u.uSource, bind(velocity.read));
    gl.uniform1f(u.dt, dt); gl.uniform1f(u.dissipation, fadeNow); blit(velocity.write); velocity.swap();
    unit = 0; u = use(P.advect); gl.uniform2f(u.texel, t[0], t[1]); gl.uniform2f(u.dyeTexel, dye.texel[0], dye.texel[1]);
    gl.uniform1i(u.uVelocity, bind(velocity.read)); gl.uniform1i(u.uSource, bind(dye.read));
    gl.uniform1f(u.dissipation, INK_FADE); blit(dye.write); dye.swap();
  }
  function render() {
    unit = 0; var u = use(P.display);
    gl.uniform2f(u.texel, 1 / canvas.width, 1 / canvas.height);
    gl.uniform1i(u.uTex, bind(dye.read)); gl.uniform1f(u.inkMax, INK_MAX);
    blit(null);
  }

  // Input: queue strokes, apply them on the next frame.
  var pointer = null, queue = [];
  function move(cx, cy) {
    var r = canvas.getBoundingClientRect();
    var x = (cx - r.left) / r.width, y = 1 - (cy - r.top) / r.height;
    if (pointer) {
      var dx = x - pointer.x, dy = y - pointer.y;
      if (dx || dy) queue.push([x, y, dx * forceNow * (r.width / r.height), dy * forceNow]);
    }
    pointer = { x: x, y: y };
  }
  window.addEventListener('mousemove', function (e) { move(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener('mouseout', function (e) { if (!e.relatedTarget) pointer = null; });
  window.addEventListener('touchstart', function (e) { pointer = null; move(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  window.addEventListener('touchmove', function (e) { move(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  window.addEventListener('touchend', function () { pointer = null; }, { passive: true });

  // Scroll: fade the ink out going down, back in going up. The ink itself is kept.
  var visible = 1;
  function onScroll() {
    var span = hero.offsetHeight * FADE_BY;
    visible = Math.max(0, Math.min(1, 1 - window.scrollY / span));
    canvas.style.opacity = visible.toFixed(3);
    canvas.style.visibility = visible > 0 ? 'visible' : 'hidden';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // Viscosity 0..1 drives how quickly motion dies out, how much it swirls, and how far a stroke pushes.
  var viscT = 0, viscosity = VISC_MIN, fadeNow = VELOCITY_FADE, curlNow = CURL, forceNow = FORCE, radiusNow = SPLAT_RADIUS, amountNow = INK_AMOUNT;
  function updateViscosity(dt) {
    var period = VISC_RISE_S + VISC_FALL_S;
    viscT = (viscT + dt) % period;
    var k = viscT < VISC_RISE_S
      ? viscT / VISC_RISE_S                                                        // slow climb
      : 1 - (1 - Math.cos(Math.PI * (viscT - VISC_RISE_S) / VISC_FALL_S)) / 2;    // smooth drop
    viscosity = VISC_MIN + (VISC_MAX - VISC_MIN) * k;
    // Thin (10%): wide, pale, smoky ink that billows and keeps drifting.
    // Thick (90%): narrow, dark, sharp trails like dragging a brush through honey. Nothing swirls or moves on.
    var e = (viscosity - VISC_MIN) / (VISC_MAX - VISC_MIN);         // 0 at thinnest, 1 at thickest
    fadeNow = 0.15 * Math.pow(250, e);                               // 0.15 .. 37: how fast motion dies
    curlNow = CURL * 1.6 * (1 - e) * (1 - e);                        // 35 .. 0
    forceNow = FORCE * (1.5 - 1.2 * e);                              // 3000 .. 600
    radiusNow = SPLAT_RADIUS * (2.8 - 2.55 * e);                     // big soft drops .. fine lines
    amountNow = INK_AMOUNT * (0.55 + 5 * e * e);                     // pale .. dark
    canvas.dataset.viscosity = Math.round(viscosity * 100); // current %, handy to check in dev tools
  }

  var last = performance.now();
  function frame(now) {
    if (!P) { // shaders still compiling
      if (!programsDone()) { requestAnimationFrame(frame); return; }
      if (!finishPrograms()) return;
      last = now;
    }
    var raw = (now - last) / 1000, dt = Math.min(raw, 1 / 30); last = now;
    updateViscosity(Math.min(raw, 0.1));
    if (visible > 0 && !document.hidden) { // nothing to do while it is scrolled away
      if (fitCanvas()) setup();
      while (queue.length) { var q = queue.shift(); splat(q[0], q[1], q[2], q[3], amountNow * visible); }
      step(dt);
      render();
      if (canvas.classList.contains('ink-wait')) canvas.classList.remove('ink-wait');
    } else {
      queue.length = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  }
})();
