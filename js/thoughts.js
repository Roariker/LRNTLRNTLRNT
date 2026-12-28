// Which version of the Thoughts page to show. Loaded in blog.html's <head>, so the right one paints first.
//   blog.html              asks "How would you like my thoughts presented?"
//   blog.html?view=boring  the plain essay list, with a light/dark switch at the bottom
//   blog.html?view=space   the solar system (js/blackhole.js and js/orbit.js, only downloaded for this view)
// blog.html#economics (or any topic id) goes straight to the solar system. Coming back from an essay
// returns to the version the reader had picked, without asking again. Without JS, the plain list shows.
(function () {
  var root = document.documentElement;
  var SPACE_SCRIPTS = ['js/blackhole.js', 'js/orbit.js'];
  function load(store, key) { try { return window[store].getItem(key); } catch (e) { return null; } }
  function save(store, key, value) { try { window[store].setItem(key, value); } catch (e) {} }

  var m = /[?&]view=(boring|space)(?:&|$)/.exec(location.search);
  var view = m ? m[1] : location.hash.length > 1 ? 'space' : '';
  if (!view && fromEssay()) {
    view = load('sessionStorage', 'thoughts-view') || '';
    if (view !== 'boring' && view !== 'space') view = '';
    if (view) history.replaceState(null, '', '?view=' + view);
  }
  if (view) save('sessionStorage', 'thoughts-view', view);
  root.classList.add('view-' + (view || 'ask'));
  if (view === 'space') root.classList.add('space-loading');
  if (view === 'boring' && load('localStorage', 'thoughts-theme') === 'dark') root.classList.add('dark');

  // true when the previous page was one of this site's essays (any page that isn't in the nav)
  function fromEssay() {
    if (document.referrer.indexOf(location.origin + '/') !== 0) return false;
    var page = document.referrer.split(/[?#]/)[0].split('/').pop().replace(/\.html$/, '');
    return !/^(|index|blog|photography|contact)$/.test(page);
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (view === 'space') startSpace();
    if (view === 'boring') startBoring();
  });

  function startSpace() {
    var left = SPACE_SCRIPTS.length;
    function done() { if (--left === 0) root.classList.remove('space-loading'); }
    SPACE_SCRIPTS.forEach(function (src) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;            // keep them in order
      s.onload = s.onerror = done;
      document.body.appendChild(s);
    });
  }

  function startBoring() {
    // newest first; placeholders that don't link to an essay yet are left out
    var foot = document.querySelector('.theme-switch');
    var posts = Array.prototype.slice.call(document.querySelectorAll('main article.post'));
    function date(p) { return p.querySelector('time').getAttribute('datetime'); }
    posts.sort(function (a, b) { return date(b).localeCompare(date(a)); });
    posts.forEach(function (p) {
      if (p.querySelector('h3 a').getAttribute('href') === '#') { p.remove(); return; }
      var topic = p.getAttribute('data-topic');       // its planet in the space theme, shown as a #tag
      if (topic) {
        var tag = document.createElement('p');
        tag.className = 'post-tag muted';
        tag.textContent = '#' + topic;
        p.appendChild(tag);
      }
      foot.parentNode.insertBefore(p, foot);
    });

    var button = foot.querySelector('button');
    function label() { button.textContent = root.classList.contains('dark') ? 'Light mode' : 'Dark mode'; }
    button.addEventListener('click', function () {
      var dark = root.classList.toggle('dark');
      save('localStorage', 'thoughts-theme', dark ? 'dark' : 'light');
      label();
    });
    label();
  }
})();
