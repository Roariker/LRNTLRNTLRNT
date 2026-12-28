"""Draws the camel tessellation logo and writes the icon files.

Terracotta and white camels share every outline: the back and head of one camel is the
belly and legs of the camel above it, and its chest is the rump of the next one.
Edit TOP / FRONT below to change the camel; the pattern always stays gap free.

Needs: pip install cairosvg pillow numpy      Run: python tools/build_logo.py
"""
import io, os
import numpy as np, cairosvg
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CLAY, WHITE, INK = "#c9775b", "#fff", "#222"
W = 9.4                         # distance to the camel in front
DOWN = np.array([-.5, -9.0])    # offset to the camel below

# outline points: x, y (up), 1 = sharp corner
TOP = [(-.6,5.4,1),(.25,5.5,0),(.7,6.5,0),(1.15,8.3,0),(1.95,10.2,0),(2.85,10.85,0),(3.75,10.2,0),(4.35,8.4,0),
       (4.6,6.7,0),(4.85,5.6,0),(5.6,5.4,0),(6.0,6.3,0),(6.0,7.8,0),(5.95,9.6,0),(5.55,11.5,1),(6.3,11.15,0),
       (7.2,11.2,0),(8.1,10.6,0),(9.0,10.05,0),(9.1,9.35,0),(8.6,9.05,0),(7.75,9.2,0),(7.3,8.7,0),(7.4,7.3,0),
       (7.3,5.95,0),(7.75,5.35,0),(8.8,5.4,1)]
FRONT = [(-.6,5.4,1),(-.72,4.2,0),(-.35,2.6,0),(-.35,.6,0),(-.85,-1.6,0),(-1.1,-3.6,1)]
EYE = (7.45, 10.35)
LINES = [[(8.95,9.75),(8.5,9.7),(8.1,9.85)],                     # mouth
         [(.2,4.6),(1.0,3.7),(1.25,2.2),(.75,.9)],               # haunch
         [(6.1,4.7),(5.6,3.7),(5.7,2.6)],                        # shoulder
         [(2.0,9.1),(2.35,8.5),(2.5,7.8)], [(2.8,9.6),(3.05,8.9),(3.1,8.1)], [(1.5,7.4),(1.8,6.8),(1.9,6.1)]]


def smooth(points, n=8):
    a = np.array([p[:2] for p in points], float)
    out = []
    def tangent(i, chord):
        if points[i][2] or i in (0, len(a) - 1):
            return chord
        d = a[i + 1] - a[i - 1]
        return d / np.linalg.norm(d)
    for i in range(len(a) - 1):
        d = a[i + 1] - a[i]
        size = np.linalg.norm(d)
        c1 = a[i] + tangent(i, d / size) * size / 3
        c2 = a[i + 1] - tangent(i + 1, d / size) * size / 3
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append((1-t)**3*a[i] + 3*(1-t)**2*t*c1 + 3*(1-t)*t*t*c2 + t**3*a[i+1])
    return np.array(out + [a[-1]])


def camel():
    top, front = smooth(TOP), smooth(FRONT)
    return np.vstack([top, (front + [W, 0])[1:], (top + DOWN)[::-1][1:], front[::-1][1:-1]])


def draw(x0, y0, width, height, eyes=True, lines=False, clear=False):
    """SVG of the window with lower left corner x0, y0. clear=True leaves the white camels see-through."""
    shape, clay, marks = camel(), [], []
    path = lambda q: "M" + "L".join(f"{x:.2f} {-y:.2f}" for x, y in q)
    for r in range(-3, 8):
        for c in range(-3, 9):
            at = np.array([c * W, 0]) - r * DOWN
            q = shape + at
            lo, hi = q.min(0), q.max(0)
            if hi[0] < x0 or lo[0] > x0 + width or hi[1] < y0 or lo[1] > y0 + height:
                continue
            is_clay = (c + r) % 2
            if is_clay:
                clay.append(path(q) + "Z")
            if eyes:
                e = at + EYE
                marks.append(f'<circle cx="{e[0]:.2f}" cy="{-e[1]:.2f}" r=".22" fill="{WHITE if is_clay else INK}"/>')
            for l in LINES if lines else []:
                marks.append(f'<path d="{path(smooth([(*p, 0) for p in l], 5) + at)}" fill="none" '
                             f'stroke="{WHITE if is_clay else CLAY}" stroke-width=".13" stroke-linecap="round"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
            + ("" if clear else f'<rect width="100" height="100" fill="{WHITE}"/>') +
            f'<g transform="scale({100/width:.4f} {100/height:.4f}) translate({-x0:.3f} {y0+height:.3f})">'
            f'<path fill="{CLAY}" d="{"".join(clay)}"/>{"".join(marks)}</g></svg>\n')


def png(svg, size):
    big = cairosvg.svg2png(svg.encode(), output_width=size * 4, output_height=size * 4)
    return Image.open(io.BytesIO(big)).convert("RGBA").resize((size, size), Image.LANCZOS)


FOUR = dict(x0=-.2, y0=5.4, width=4 * W, height=36)     # 4 x 4 camels
TAB = dict(x0=5.75, y0=-3.75, width=15.4, height=15.4)  # one whole terracotta camel and its neighbours

if __name__ == "__main__":
    save = lambda name, text: open(os.path.join(ROOT, name), "w", newline="\n").write(text)
    save("img/camels.svg", draw(**FOUR, lines=True))
    save("img/favicon.svg", draw(**TAB, eyes=False, clear=True))
    # phones paint see-through icons black, so this one keeps its white
    png(draw(**TAB, eyes=False), 180).convert("RGB").save(os.path.join(ROOT, "img/apple-touch-icon.png"))
    sizes = [png(draw(**TAB, eyes=False, clear=True), s) for s in (48, 32, 16)]
    sizes[0].save(os.path.join(ROOT, "favicon.ico"), sizes=[(48, 48), (32, 32), (16, 16)], append_images=sizes[1:])
