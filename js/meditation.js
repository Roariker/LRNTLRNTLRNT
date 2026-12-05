// Meditations on meditation: the rest of the essay opens only after a 10 minute sit.
// The timer only counts while the page is visible, keeps the screen awake where the browser allows it,
// and rings a soft bell at the end. Finishing is remembered in this browser (localStorage), so
// returning readers go straight to the full essay.
// Without JS the whole essay is shown, with a note asking the reader to sit first.
(function () {
  var MINUTES = 10;                       // length of the sit
  var REMEMBER = true;                    // false = everyone sits on every visit
  var KEY = 'roariker-meditated';
  var CUES = [                            // [seconds elapsed, text, seconds to show]
    [0, 'Close your eyes. Follow the breath. When you wander, come back.', 30],
    ['half', 'Halfway. Wherever you are, come back to the next breath.', 12]
  ];
  var LAST_MINUTE_CUE = 'One more minute.';

  // Testing shortcut, only on your own computer: meditation.html?minutes=0.1
  var local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var m = local && /[?&]minutes=([\d.]+)/.exec(location.search);
  if (m) MINUTES = parseFloat(m[1]);
  var TOTAL = MINUTES * 60 * 1000;
  CUES.forEach(function (c) { if (c[0] === 'half') c[0] = MINUTES * 30; });

  var body = document.body;
  var rest = document.querySelector('.med-rest');
  var start = document.querySelector('.med-start');
  var doneNote = document.querySelector('.med-done-note');
  var again = document.querySelector('.med-again');
  var overlay = document.querySelector('.med-overlay');
  var clock = overlay.querySelector('.med-clock');
  var cue = overlay.querySelector('.med-cue');
  var breath = overlay.querySelector('.med-breath');
  var finish = overlay.querySelector('.med-finish');
  var cont = overlay.querySelector('.med-continue');
  var pacer = overlay.querySelector('.med-pacer');
  var quit = overlay.querySelector('.med-quit');

  function remembered() { try { return REMEMBER && localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function remember() { try { if (REMEMBER) localStorage.setItem(KEY, '1'); } catch (e) {} }

  // ---- initial state ----
  start.textContent = 'start meditation (' + fmt(TOTAL) + ')';
  if (remembered()) {
    doneNote.hidden = false;
  } else {
    rest.hidden = true;
    start.hidden = false;
  }

  // ---- timer ----
  var elapsed = 0, last = 0, timer = null, cueUntil = 0, shown = {}, lock = null, audio = null;

  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var mm = Math.floor(s / 60), ss = s % 60;
    return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function say(text, secs) {
    cue.textContent = text;
    cue.classList.remove('is-faded');
    cueUntil = elapsed + secs * 1000;
  }

  function tick() {
    var now = Date.now();
    if (document.hidden) { last = now; return; }
    elapsed += Math.min(now - last, 2000);  // a big jump means the tab was asleep: don't count it
    last = now;
    var secs = elapsed / 1000;
    CUES.forEach(function (c, i) {
      if (!shown[i] && secs >= c[0] && c[0] * 1000 < TOTAL) { shown[i] = 1; say(c[1], c[2]); }
    });
    if (!shown.last && TOTAL > 120000 && TOTAL - elapsed <= 60000) { shown.last = 1; say(LAST_MINUTE_CUE, 10); }
    if (cueUntil && elapsed > cueUntil) { cue.classList.add('is-faded'); cueUntil = 0; }
    clock.textContent = fmt(TOTAL - elapsed);
    if (elapsed >= TOTAL) done();
  }

  function onVisibility() {
    if (!timer) return;
    if (document.hidden) {
      clock.textContent = fmt(TOTAL - elapsed);
    } else {
      last = Date.now();
      say('Paused while you were away. Back to the breath.', 10);
      keepAwake();
    }
  }

  function keepAwake() {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {});
  }
  function letSleep() { if (lock) { lock.release().catch(function () {}); lock = null; } }

  function bell() {
    if (!audio) return;
    try {
      if (audio.state === 'suspended') audio.resume();
      var t = audio.currentTime;
      [[528, 0.25], [1056, 0.08], [1584, 0.04]].forEach(function (p) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = p[0];
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(p[1], t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
        o.connect(g); g.connect(audio.destination);
        o.start(t); o.stop(t + 6.1);
      });
    } catch (e) {}
  }

  function begin() {
    elapsed = 0; last = Date.now(); shown = {}; cueUntil = 0;
    // The bell needs an audio context made during a click, or browsers keep it muted.
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
    finish.hidden = true;
    overlay.classList.remove('is-finished');
    clock.hidden = false;
    cue.hidden = false;
    quit.hidden = false;
    clock.textContent = fmt(TOTAL);
    overlay.hidden = false;
    body.classList.add('med-sitting');
    keepAwake();
    clock.setAttribute('tabindex', '-1');
    clock.focus();
    timer = setInterval(tick, 250);
    tick();
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
    letSleep();
  }

  function done() {
    stopTimer();
    remember();
    bell();
    clock.hidden = true;
    cue.hidden = true;
    quit.hidden = true;
    finish.hidden = false;
    overlay.classList.add('is-finished');
    cont.focus();
  }

  function close() {
    overlay.hidden = true;
    body.classList.remove('med-sitting');
  }

  start.addEventListener('click', begin);
  again.addEventListener('click', begin);
  quit.addEventListener('click', function () {
    stopTimer();
    close();
    document.getElementById('gate').scrollIntoView();
    start.focus();
  });
  cont.addEventListener('click', function () {
    close();
    rest.hidden = false;
    start.hidden = true;
    doneNote.hidden = false;
    rest.scrollIntoView({ behavior: 'smooth' });
  });
  pacer.addEventListener('click', function () {
    var on = pacer.getAttribute('aria-pressed') !== 'true';
    pacer.setAttribute('aria-pressed', on ? 'true' : 'false');
    pacer.textContent = 'breathing square: ' + (on ? 'on' : 'off');
    breath.classList.toggle('is-off', !on);
  });
  document.addEventListener('visibilitychange', onVisibility);
})();
