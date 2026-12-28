(function () {
  var timeline = document.body.classList.contains('timeline'); // me.html
  var OPEN_AT = timeline ? 0 : 0.5; // fraction of the page after which the tabs appear
  var tabs = document.querySelector('.tabs');
  var bar = document.querySelector('.progress');
  var landing = document.body.classList.contains('landing');
  if (!landing && !timeline) return;

  function update() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    var filled = Math.round(p * 20);
    if (bar) bar.textContent = '[' + '#'.repeat(filled) + '-'.repeat(20 - filled) + '] ' + Math.round(p * 100) + '%';
    if (tabs) tabs.classList.toggle('is-open', p >= OPEN_AT || max <= 0); // nothing to scroll: show the tabs
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
