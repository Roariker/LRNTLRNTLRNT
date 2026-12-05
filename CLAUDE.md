# Roariker personal website

Static site: plain HTML, CSS and JavaScript. No build step, no frameworks. Owner works on Windows.

## Design
- White background, black text. Retro coder, less is more. No emoji, sentence case.
- Fonts (Google Fonts): VT323 for all body text, Silkscreen bold for the large "Roariker" header on the landing page.

## Pages
- index.html: scroll journey through the owner's life (7 chapters). The chapters sit on a winding path (js/journey.js, turns in BENDS): scrolling moves along it, the view pans to keep the current point on the left, and the 8-bit climber (drawn by js/climber.js) climbs on steep parts. Each stretch between chapters has a ride (RIDES in journey.js): walking, monkey bars, prop plane, motorcycle, walking (staircase), bike, walking. Sprites and their anchor points are in climber.js. With reduced motion or no JS it falls back to the plain vertical timeline. The nav tabs are hidden until 50% scroll (OPEN_AT in js/main.js). ASCII progress bar bottom left.
- blog.html: 5 placeholder posts. Real essays to come.
- photography.html: 2-column grayscale grid. On hover a photo grows 30% and fades to color. Click opens the full photo in color with a short description underneath.
  - Photo list lives in js/photos.js (file + description). Gallery code is js/gallery.js.
  - Images in img/thumbs and img/full are generated from originals/ by tools/resize.py (Windows: double-click resize-photos.bat).
- contact.html: Formspree form (id myejgawb) using @formspree/ajax. The owner's email must never appear in the site code. Recipient is set in the Formspree dashboard.

## Open items
- Fill in photo descriptions in js/photos.js.
- Replace placeholder blog posts with essays.
- Check css/style.css ends with the photo hover block (grow 30% plus color fade).
- Confirm Formspree notifications reach the owner, then send a test message.
- Deploy (GitHub Pages) and connect Roariker.com (bought on GoDaddy).
