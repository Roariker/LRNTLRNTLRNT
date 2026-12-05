(function () {
  var grid = document.getElementById('gallery');
  var dlg = document.getElementById('viewer');
  if (!grid || !dlg || !window.PHOTOS) return;
  var big = dlg.querySelector('img'), cap = dlg.querySelector('p');
  window.PHOTOS.forEach(function (p) {
    var alt = p.description || 'Photograph';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Open photo: ' + alt);
    var img = document.createElement('img');
    img.src = 'img/thumbs/' + p.file; img.alt = alt; img.loading = 'lazy';
    btn.appendChild(img);
    if (p.size) { var d = document.createElement('span'); d.className = 'dims'; d.textContent = p.size + ' px'; btn.appendChild(d); }
    grid.appendChild(btn);
    btn.addEventListener('click', function () {
      big.src = 'img/full/' + p.file; big.alt = alt; cap.textContent = p.description || ''; dlg.showModal();
    });
  });
  dlg.querySelector('button').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
})();
