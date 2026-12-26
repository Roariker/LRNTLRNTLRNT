// A black hole behind the Thoughts page.
// Each pixel follows a ray of light backwards through curved spacetime (Schwarzschild), so the
// accretion disk bends over and under the shadow the way it does in real simulations. The disk
// is brighter on the side spinning toward you (Doppler beaming) and redder close in (gravitational redshift).
//   Mouse:  just moving it turns the black hole (left/right spins around it, up/down tilts the
//           view above or below the disk). On touch screens, drag with a finger.
//   Scroll: zoom in or out (pinch on touch screens), within api.near..api.far.
// Other scripts (js/orbit.js) read and steer the camera through window.blackhole: the camera circles
// view.focus (the black hole itself unless orbit.js has flown to a planet) at view.dist.
// Hooks run every frame after the view eases and before it is drawn, so they can move the camera.
(function () {
  var canvas = document.createElement('canvas');
  canvas.className = 'blackhole';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);
  var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) { canvas.remove(); return; }
  document.body.classList.add('space');

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var QUALITY = 0.6;      // render scale: lower is faster and softer
  var MAX_DPR = 1.5;

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime,uElev,uAzim,uRoll,uDist;uniform vec3 uFocus;',
    'const float RIN=3.0;const float ROUT=14.0;', // disk from the innermost stable orbit (3 rs) outwards
    'float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
    'float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);',
    ' return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),',
    '            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}',
    'float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}',
    // Approximate colour of a black body at temperature t (kelvin), normalised.
    'vec3 blackbody(float t){t=clamp(t,1000.,40000.)/100.;vec3 c;',
    ' c.r=t<=66.?1.:clamp(1.292936*pow(t-60.,-.1332047),0.,1.);',
    ' c.g=t<=66.?clamp(.3900816*log(t)-.6318414,0.,1.):clamp(1.129891*pow(t-60.,-.0755148),0.,1.);',
    ' c.b=t>=66.?1.:(t<=19.?0.:clamp(.5432068*log(t-10.)-1.1962541,0.,1.));return c;}',
    'vec3 stars(vec3 d){vec3 c=vec3(0.);for(int i=0;i<3;i++){float s=i==0?70.:(i==1?160.:320.);float th=i==2?.955:.975;',
    ' vec3 q=d*s;vec3 id=floor(q)+float(i)*17.;',
    ' float h=hash(id);if(h>th){vec3 o=vec3(hash(id+1.),hash(id+2.),hash(id+3.))*.6+.2;float r=length(fract(q)-o);',
    ' float b=(h-th)/(1.-th);c+=blackbody(3000.+b*9000.)*smoothstep(.16,0.,r)*(.25+b*b*2.2)*(i==2?.7:1.);}}',
    ' return c;}',
    'vec3 disk(vec3 p,vec3 v,out float alpha){float r=length(p.xz);',
    ' float inner=smoothstep(RIN,RIN+.6,r),outer=1.-smoothstep(ROUT-5.,ROUT,r);',
    ' float ang=atan(p.z,p.x);float w=pow(r,-1.5)*2.2;', // Kepler: inner parts spin faster
    ' float a2=ang+uTime*w;',
    ' float n=fbm(vec3(cos(a2)*r*.9,sin(a2)*r*.9,r*1.7));float streak=fbm(vec3(r*4.,cos(a2)*1.5,sin(a2)*1.5));',
    ' float dens=inner*outer*(.35+.9*n*n+.4*streak);',
    // temperature profile of a thin disk
    ' float T=5200.*pow(RIN/r,.75)*pow(max(1.-sqrt(RIN/r)*.97,0.),.25)*1.9;',
    // orbital velocity and Doppler factor (photon leaves the disk along -v)
    ' vec3 orb=normalize(vec3(-p.z,0.,p.x));float b=clamp(sqrt(.5/max(r-1.,.1)),0.,.7);float gam=1./sqrt(1.-b*b);',
    ' float dop=1./(gam*(1.-b*dot(orb,-v)));float g=dop*sqrt(1.-1./r);',
    ' vec3 col=blackbody(T*g)*pow(g,4.)*dens*.75;',
    ' alpha=clamp(dens*1.3,0.,1.);return col;}',
    'void main(){vec2 uv=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);',
    ' float cr=cos(uRoll),sr=sin(uRoll);uv=mat2(cr,-sr,sr,cr)*uv;',
    ' vec3 dir=vec3(cos(uElev)*sin(uAzim),sin(uElev),cos(uElev)*cos(uAzim));vec3 cam=uFocus+uDist*dir;float D=length(cam);',
    ' vec3 fw=-dir,rt=normalize(cross(fw,vec3(0,1,0))),up=cross(rt,fw);',
    ' vec3 v=normalize(fw*1.55+uv.x*rt+uv.y*up);vec3 p=cam;',
    ' vec3 h=cross(p,v);float h2=dot(h,h);',
    ' vec3 col=vec3(0.);float trans=1.;bool hole=false;',
    ' for(int i=0;i<340;i++){',
    '  float r=length(p);if(r<1.){hole=true;break;}',
    '  if(r>max(45.,D+2.)&&dot(p,v)>0.)break;',
    '  float dt=clamp(.05*r,.02,r>40.?2.:1.2);',
    '  vec3 acc=-1.5*h2*p/pow(r,5.);', // bending of light around a mass, units where rs = 1
    '  vec3 np=p+v*dt;v=normalize(v+acc*dt);',
    '  if(p.y*np.y<0.){vec3 c=mix(p,np,p.y/(p.y-np.y));float rr=length(c.xz);',
    '   if(rr>RIN*.9&&rr<ROUT){float a;vec3 dc=disk(c,v,a);col+=trans*dc*a;trans*=1.-a;if(trans<.02)break;}}',
    '  p=np;}',
    ' if(!hole)col+=trans*stars(v);',
    ' col=col*1.1;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);', // filmic tone map
    ' col=pow(clamp(col,0.,1.),vec3(1./2.2));',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  try {
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    if (window.console) console.warn('black hole disabled:', e.message);
    canvas.remove(); document.body.classList.remove('space'); return;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {};
  ['uRes', 'uTime', 'uElev', 'uAzim', 'uRoll', 'uDist', 'uFocus'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  // View: what the input asks for (target) and what is drawn (eased toward the target).
  var ELEV_LIMIT = 1.35;             // about 77 degrees above or below the disk
  var DIST_NEAR = 27, DIST_FAR = 70; // zoom range, in Schwarzschild radii
  var target = { elev: 0.36, azim: 0.6, roll: -0.12, dist: window.innerWidth < window.innerHeight ? 60 : 46 };
  var view = { elev: target.elev, azim: target.azim, roll: target.roll, dist: target.dist, focus: [0, 0, 0] };
  var api = window.blackhole = { view: view, target: target, hooks: [], hold: false, canvas: canvas,
    ELEV_LIMIT: ELEV_LIMIT, near: DIST_NEAR, far: DIST_FAR };

  // Moving the mouse turns it. On touch screens a finger drag does the same.
  // api.hold (set by orbit.js while the pointer is on an essay or the card) stops the turning.
  var MOUSE_TURN = 0.0005;   // radians per pixel the mouse moves (low, so essays are easy to aim at)
  var DRAG_TURN = 0.0025;    // radians per pixel of a finger drag
  var lastPt = null;
  function clampElev(e) { return Math.max(-ELEV_LIMIT, Math.min(ELEV_LIMIT, e)); }
  function turn(x, y, rate) {
    if (lastPt) {
      target.azim -= (x - lastPt.x) * rate;
      target.elev = clampElev(target.elev + (y - lastPt.y) * rate);
    }
    lastPt = { x: x, y: y };
  }
  var pinch = false;
  window.addEventListener('pointermove', function (e) {
    if (api.hold || pinch) { lastPt = null; return; }
    if (e.pointerType !== 'mouse' && !lastPt) return;
    turn(e.clientX, e.clientY, e.pointerType === 'mouse' ? MOUSE_TURN : DRAG_TURN);
  });
  window.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') lastPt = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') lastPt = null; });
  window.addEventListener('pointercancel', function () { lastPt = null; });
  document.addEventListener('mouseleave', function () { lastPt = null; });

  // Scroll in to move closer. Works even when the page is too short to scroll.
  function zoom(f) { target.dist = Math.max(api.near, Math.min(api.far, target.dist * f)); }
  api.zoom = zoom;
  window.addEventListener('wheel', function (e) {
    if (e.target.closest && e.target.closest('.essay-card,.topic-panel')) return;
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoom(Math.exp(Math.max(-120, Math.min(120, dy)) * 0.0006));
  }, { passive: true });
  var pinchD = 0;
  function spread(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
  window.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) { pinch = true; pinchD = spread(e.touches); lastPt = null; }
  }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (!pinch || e.touches.length < 2) return;
    var d = spread(e.touches); if (d > 0 && pinchD > 0) zoom(pinchD / d); pinchD = d;
  }, { passive: true });
  window.addEventListener('touchend', function (e) { if (e.touches.length < 2) pinch = false; }, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === '+' || e.key === '=') zoom(0.9);
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === '-') zoom(1 / 0.9);
    if (e.key === 'ArrowLeft') target.azim += 0.15;
    if (e.key === 'ArrowRight') target.azim -= 0.15;
  });

  function fit() {
    var s = Math.min(window.devicePixelRatio || 1, MAX_DPR) * QUALITY;
    var w = Math.max(1, Math.round(canvas.clientWidth * s)), h = Math.max(1, Math.round(canvas.clientHeight * s));
    if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
  }

  var t0 = performance.now(), last = t0;
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.1); last = now;
    var k = 1 - Math.exp(-dt * 6);
    view.elev += (target.elev - view.elev) * k;
    view.azim += (target.azim - view.azim) * k;
    view.roll += (target.roll - view.roll) * k;
    view.dist += (target.dist - view.dist) * k;
    for (var i = 0; i < api.hooks.length; i++) api.hooks[i](now, dt);
    if (!document.hidden) {
      fit();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uTime, reduce ? 0 : (now - t0) / 1000 * 0.6);
      gl.uniform1f(U.uElev, view.elev);
      gl.uniform1f(U.uAzim, view.azim);
      gl.uniform1f(U.uRoll, view.roll);
      gl.uniform1f(U.uDist, view.dist);
      gl.uniform3f(U.uFocus, view.focus[0], view.focus[1], view.focus[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.view = view.elev.toFixed(2) + ',' + view.azim.toFixed(2) + ',' + view.roll.toFixed(2) + ',' + view.dist.toFixed(1);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
