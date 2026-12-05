"""Make web-sized copies of your photos and a starter photo list.

Setup (once):   pip install pillow pillow-heif
Run (from the project folder):   python3 tools/resize.py     (Windows: python tools/resize.py)

Put your originals in a folder named originals/ first. The script writes:
  img/thumbs/photo-001.jpg ...  (900px wide, for the grid)
  img/full/photo-001.jpg ...    (1800px wide, shown when a photo is opened)
  js/photos.js                  (one line per photo with its original size and an empty description; fill these in)
Saved copies have no location data.
"""
import os, glob, sys
from PIL import Image, ImageOps
try:
    import pillow_heif; pillow_heif.register_heif_opener()  # iPhone HEIC support
except ImportError:
    pass

if not os.path.isdir('originals'):
    sys.exit('Folder "originals" not found. Run this from the project folder, with your photos in originals/.')
os.makedirs('img/thumbs', exist_ok=True); os.makedirs('img/full', exist_ok=True)
files = sorted(f for f in glob.glob('originals/*') if f.lower().endswith(('.jpg', '.jpeg', '.png', '.heic')))
if not files:
    sys.exit('No photos found in originals/ (jpg, png or heic).')
lines = []
for i, f in enumerate(files, 1):
    name = f'photo-{i:03d}.jpg'
    im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
    for folder, w in (('thumbs', 900), ('full', 1800)):
        c = im.copy(); c.thumbnail((w, w)); c.save(f'img/{folder}/{name}', quality=82, optimize=True)
    lines.append(f'  {{ file: "{name}", size: "{im.width} x {im.height}", description: "" }},  // {os.path.basename(f)}')
    print(name, '<-', os.path.basename(f))

new = 'window.PHOTOS = [\n' + '\n'.join(lines) + '\n];\n'
# keep any descriptions you already wrote
if os.path.exists('js/photos.js') and 'Place, year' not in open('js/photos.js').read():
    open('js/photos.new.js', 'w').write(new)
    print('\njs/photos.js already has your edits, so a fresh list was saved to js/photos.new.js instead.')
else:
    open('js/photos.js', 'w').write(new)
    print('\nWrote js/photos.js. Open it and fill in each description.')
