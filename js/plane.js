// Contact page: after a message is sent, the paper sheet folds into a paper plane and flies off screen.
// window.flyPlane(done) is called from the Formspree renderSuccess hook in contact.html.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 7 points each, in the same order, so the clip-path can morph from the sheet to the plane.
  var SHEET = 'polygon(0% 0%, 50% 0%, 100% 0%, 100% 100%, 50% 100%, 0% 100%, 0% 50%)';
  var CORNERS = 'polygon(0% 22%, 50% 0%, 100% 22%, 100% 100%, 50% 100%, 0% 100%, 0% 50%)'; // top corners folded in
  var DART = 'polygon(0% 30%, 60% 44%, 100% 50%, 100% 50%, 60% 56%, 0% 70%, 22% 50%)';

  var PLANE_SVG =
    '<svg viewBox="0 0 100 50" width="100%" height="100%" aria-hidden="true">' +
    '<g fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round">' +
    '<path d="M28 22 L100 25 L16 44 L33 28 Z"/>' +
    '<path d="M0 6 L100 25 L28 22 Z"/>' +
    '</g></svg>';

  function finish(sheet, done) {
    sheet.style.display = 'none';
    if (done) done();
  }

  window.flyPlane = function (done) {
    var sheet = document.querySelector('.sheet');
    if (!sheet) { if (done) done(); return; }
    if (reduce || !sheet.animate) { finish(sheet, done); return; }

    var form = sheet.querySelector('form');
    sheet.classList.add('is-folding');

    // 1. the writing fades off the paper
    form.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });

    // 2. the sheet folds down into a dart shape
    var fold = sheet.animate([
      { clipPath: SHEET, transform: 'rotate(-1deg) scale(1, 1)', boxShadow: '6px 6px 0 #000' },
      { clipPath: CORNERS, transform: 'rotate(0deg) scale(.85, .75)', boxShadow: '0 0 0 #000', offset: .4 },
      { clipPath: DART, transform: 'rotate(0deg) scale(.42, .2)', boxShadow: '0 0 0 #000' }
    ], { duration: 700, delay: 200, easing: 'ease-in-out', fill: 'forwards' });

    fold.onfinish = function () {
      // 3. swap in a crisp paper plane at the same spot and launch it
      var r = sheet.getBoundingClientRect();
      var w = Math.min(180, Math.max(120, r.width * 0.9)), h = w / 2;
      var plane = document.createElement('div');
      plane.className = 'plane';
      plane.innerHTML = PLANE_SVG;
      plane.style.cssText = 'position:fixed;z-index:20;pointer-events:none;width:' + w + 'px;height:' + h + 'px;left:' +
        (r.left + r.width / 2 - w / 2) + 'px;top:' + (r.top + r.height / 2 - h / 2) + 'px';
      document.body.appendChild(plane);
      sheet.style.visibility = 'hidden';

      var dx = window.innerWidth - r.left + w, dy = -(r.top + r.height / 2 + h * 2);
      var fly = plane.animate([
        { transform: 'translate(0, 0) rotate(0deg) scale(.9)' },
        { transform: 'translate(-24px, 14px) rotate(6deg) scale(1)', offset: .18 },
        { transform: 'translate(' + dx * .45 + 'px, ' + dy * .2 + 'px) rotate(-10deg) scale(1)', offset: .55 },
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) rotate(-24deg) scale(.8)' }
      ], { duration: 1300, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'forwards' });

      fly.onfinish = function () {
        plane.remove();
        finish(sheet, done);
      };
    };
  };
})();
