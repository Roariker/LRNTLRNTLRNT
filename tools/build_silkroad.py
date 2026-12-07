"""Build the map data for the Biking the silk road essay (silk-road.html).

Writes js/silkroad-data.js (outlines, route, cities) and img/silkroad/terrain-*.jpg (shaded relief).
Inputs (downloaded once into a cache folder):
  - Natural Earth 10m countries, lakes and roads (public domain), github.com/nvkelso/natural-earth-vector
  - Terrarium elevation tiles, zoom 7 (AWS open data, Mapzen/Tilezen terrain)
Bike legs follow the shortest path along Natural Earth's major roads through the VIA towns below,
so distances are road distances on a simplified network (typically within ~10% of real roads).
Usage: python build_silkroad.py <cache dir> <site folder>
Needs: numpy, scipy, shapely, pillow.
"""
import json, math, heapq, os, sys, io, urllib.request
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from shapely.geometry import shape, box, mapping, Polygon, MultiPolygon

CACHE, SITE = sys.argv[1], sys.argv[2]
Z = 7
WORLD = 256 * 2 ** Z

# --- The trip. Stops are the 12 essay sections; VIA towns steer the route and get labels on the map.
STOPS = [
    ('beijing', 'Beijing', 116.397, 39.907),
    ('zhangjiakou', 'Zhangjiakou', 114.886, 40.768),
    ('zhangye', 'Zhangye', 100.450, 38.930),
    ('urumqi', 'Urumqi', 87.617, 43.825),
    ('khorgos', 'Khorgos', 80.420, 44.210),
    ('korday', 'Korday', 74.710, 43.040),
    ('osh', 'Osh', 72.800, 40.530),
    ('langar', 'Langar', 72.650, 37.040),
    ('samarkand', 'Samarkand', 66.960, 39.650),
    ('baku', 'Baku', 49.870, 40.410),
    ('kutaisi', 'Kutaisi', 42.700, 42.270),
    ('istanbul', 'Istanbul', 28.980, 41.010),
]
# One entry per leg (stop i -> stop i+1): how it was travelled, and the towns on the way.
LEGS = [
    ('bike', []),
    ('bike', [('Datong', 113.30, 40.08), ('Ordos', 109.98, 39.82), ('Yinchuan', 106.23, 38.49), ('Zhongwei', 105.19, 37.51), ('Wuwei', 102.64, 37.93)]),
    ('bike', [('Jiuquan', 98.49, 39.73), ('Hami', 93.51, 42.82), ('Barkol', 93.01, 43.60, 'direct'), ('Barkol west', 92.00, 43.72, 'direct'), ('Mulei east', 91.00, 43.80, 'direct'), ('Mulei', 90.28, 43.83, 'direct'), ('Qitai', 89.59, 44.02)]),
    ('bike', [('Sayram Lake', 81.20, 44.60), ('Ili (Yining)', 81.32, 43.92)]),
    ('bike', [('Almaty', 76.95, 43.24)]),
    ('bike', [('Bishkek', 74.59, 42.87), ('Kara-Kol', 72.68, 41.62), ('Manas', 73.00, 40.93)]),
    ('bike', [('Sary-Tash', 73.25, 39.73), ('Murghab', 73.97, 38.17)]),
    ('bike', [('Ishkashim', 71.61, 36.73), ('Khorog', 71.55, 37.49), ('Kalai-Khumb', 70.76, 38.45), ('Kulob', 69.78, 37.91), ('Dushanbe', 68.78, 38.56), ('Penjikent', 67.61, 39.49)]),
    ('plane', []),
    ('bike', [('Shamakhi', 48.64, 40.63), ('Sheki', 47.17, 41.19), ('Lagodekhi', 46.28, 41.82), ('Tbilisi', 44.79, 41.72), ('Gori', 44.11, 41.98)]),
    ('bike', [('Batumi', 41.64, 41.64), ('Trabzon', 39.72, 41.00), ('Samsun', 36.33, 41.29)]),
]
# Towns that steer the route but get no label
QUIET = {'Sayram Lake', 'Jiuquan', 'Barkol', 'Barkol west', 'Mulei east', 'Mulei', 'Qitai', 'Penjikent'}
# A via town marked 'direct' is reached in a straight line from the previous point (the road there is missing
# from Natural Earth). Use sparingly: straight lines are a little shorter than the real road.
# Mountain passes: name, lon, lat, metres, feet (marked once the rider is over them)
PASSES = [('Akbaytal Pass', 73.5975, 38.5609, 4655, 15272)]
COUNTRY_LABELS = [
    ('China', 95.0, 36.6), ('Mongolia', 103.0, 46.4), ('Kazakhstan', 67.0, 47.3), ('Kyrgyzstan', 75.6, 41.6),
    ('Tajikistan', 70.6, 38.9), ('Uzbekistan', 63.3, 41.6), ('Turkmenistan', 58.8, 39.2), ('Afghanistan', 66.0, 34.4),
    ('Iran', 54.0, 33.6), ('Azerbaijan', 47.6, 40.0), ('Georgia', 43.6, 42.75), ('Armenia', 45.0, 40.25),
    ('Turkey', 34.5, 39.2), ('Russia', 46.0, 46.5), ('Pakistan', 71.0, 34.0), ('India', 77.0, 33.6),
]
TERRAIN = (26.0, 127.0, 31.0, 49.5)   # lon min, lon max, lat min, lat max
OUTLINE = (0.0, 150.0, 5.0, 68.0)    # area to keep country outlines for
CHUNKS = 4                            # terrain image is cut into this many pieces (mobile texture limits)

NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
def cached(name, url):
    p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True)
        urllib.request.urlretrieve(url, p)
    return p

def px(lon, lat):
    s = math.sin(math.radians(lat))
    return ((lon + 180) / 360 * WORLD, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD)

def hav(a, b):
    R = 6371.0088
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(math.radians(b[0] - a[0]) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

# --- road graph
roads = json.load(open(cached('ne_10m_roads.geojson', NE + 'ne_10m_roads.geojson')))
key = lambda p: (round(p[0], 5), round(p[1], 5))
nodes, coords, adj, ends = {}, [], {}, set()
def nid(p):
    k = key(p)
    if k not in nodes: nodes[k] = len(coords); coords.append(k)
    return nodes[k]
def link(a, b):
    w = hav(coords[a], coords[b]); adj.setdefault(a, []).append((b, w)); adj.setdefault(b, []).append((a, w))
for f in roads['features']:
    if 'Ferry' in (f['properties'].get('type') or ''): continue
    g = f['geometry']
    for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        if not any(24 < x < 121 and 32 < y < 48 for x, y in (q[:2] for q in l)): continue
        ids = [nid(q[:2]) for q in l]
        for a, b in zip(ids, ids[1:]):
            if a != b: link(a, b)
        ends.update([ids[0], ids[-1]])
arr = np.array(coords); tree = cKDTree(arr)
for e in ends:  # close small gaps where roads meet without sharing a point
    for j in tree.query_ball_point(arr[e], 0.03):
        if j != e and hav(coords[e], coords[j]) < 3: link(e, j)

def shortest(a, b):
    s, t = tree.query(a)[1], tree.query(b)[1]
    dist, prev, pq = {s: 0}, {}, [(0, s)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == t: break
        if d > dist[u]: continue
        for v, w in adj.get(u, []):
            if d + w < dist.get(v, 1e18): dist[v] = d + w; prev[v] = u; heapq.heappush(pq, (d + w, v))
    path = [t]
    while path[-1] != s: path.append(prev[path[-1]])
    return [list(a)] + [list(coords[i]) for i in reversed(path)] + [list(b)]

r1 = lambda v: round(v, 1)
legs, cities, total = [], [], 0.0
for i, (mode, via) in enumerate(LEGS):
    a, b = STOPS[i], STOPS[i + 1]
    if mode == 'plane':
        legs.append({'mode': 'plane', 'km': round(hav(a[2:], b[2:])), 'pts': []})
        continue
    stops = [a[2:]] + [v[1:3] for v in via] + [b[2:]]
    direct = [False] + [len(v) > 3 and v[3] == 'direct' for v in via] + [False]
    line, marks = [], []
    for j, (p, q) in enumerate(zip(stops, stops[1:])):
        if direct[j + 1]:
            n = max(2, int(hav(p, q) / 5))
            seg = [[p[0] + (q[0] - p[0]) * t / n, p[1] + (q[1] - p[1]) * t / n] for t in range(n + 1)]
        else:
            seg = shortest(p, q)
        line += seg if not line else seg[1:]
        if j < len(via): marks.append(len(line) - 1)
    km, flat = 0.0, []
    kms = [0.0]
    for p, q in zip(line, line[1:]): km += hav(p, q); kms.append(km)
    for p, k in zip(line, kms):
        x, y = px(*p); flat += [r1(x), r1(y), round(total + k, 2)]
    for (name, lon, lat, *_), m in zip(via, marks):
        if name in QUIET: continue
        x, y = px(lon, lat); cities.append({'name': name, 'x': r1(x), 'y': r1(y), 'km': round(total + kms[m], 1)})
    legs.append({'mode': 'bike', 'km': round(km, 1), 'pts': flat})
    print(f'{a[1]:>12} -> {b[1]:<12} {km:7.0f} km')
    total += km
print(f'total biked {total:.0f} km = {total / 1.609344:.0f} mi')

passes = []
for name, lon, lat, m, ft in PASSES:
    x, y = px(lon, lat); best = None
    for L in legs:
        p = L['pts']
        for i in range(0, len(p), 3):
            d2 = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2
            if best is None or d2 < best[0]: best = (d2, p[i + 2])
    print(f'{name}: route passes {best[0] ** 0.5:.1f} px away, km {best[1]:.0f}')
    passes.append({'name': name, 'x': r1(x), 'y': r1(y), 'km': best[1], 'm': m, 'ft': ft})
stops_out, k = [], 0.0
for i, s in enumerate(STOPS):
    x, y = px(s[2], s[3]); stops_out.append({'id': s[0], 'name': s[1], 'x': r1(x), 'y': r1(y), 'km': round(k, 1)})
    if i < len(legs) and legs[i]['mode'] == 'bike': k += legs[i]['km']

# --- outlines
cty = json.load(open(cached('ne_10m_admin_0_countries.geojson', NE + 'ne_10m_admin_0_countries.geojson')))
lakes = json.load(open(cached('ne_10m_lakes.geojson', NE + 'ne_10m_lakes.geojson')))
clip = box(OUTLINE[0], OUTLINE[2], OUTLINE[1], OUTLINE[3])
def rings(geom, tol):
    geom = geom.intersection(clip).simplify(tol, preserve_topology=True)
    polys = [geom] if isinstance(geom, Polygon) else list(getattr(geom, 'geoms', []))
    out = []
    for pg in polys:
        if not isinstance(pg, Polygon) or pg.is_empty: continue
        for r in [pg.exterior] + list(pg.interiors):
            pts = [px(x, y) for x, y in r.coords]
            if len(pts) > 3: out.append([v for p in pts for v in (round(p[0]), round(p[1]))])
    return out
china, others, land = [], [], []
for f in cty['features']:
    g = shape(f['geometry'])
    if not g.intersects(clip): continue
    land.append(g)
    if f['properties']['ADM0_A3'] == 'CHN': china = rings(g, 0.015)
    else: others += rings(g, 0.035)
lake_geoms = [shape(f['geometry']) for f in lakes['features'] if f['properties'].get('scalerank', 9) <= 3 and shape(f['geometry']).intersects(clip)]
lake_rings = [r for g in lake_geoms for r in rings(g, 0.02)]

# --- terrain
lon0, lon1, lat0, lat1 = TERRAIN
X0, Y1 = px(lon0, lat0); X1, Y0 = px(lon1, lat1)
X0, Y0, X1, Y1 = int(X0), int(Y0), int(math.ceil(X1)), int(math.ceil(Y1))
tx0, ty0, tx1, ty1 = X0 // 256, Y0 // 256, (X1 - 1) // 256, (Y1 - 1) // 256
big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
for tx in range(tx0, tx1 + 1):
    for ty in range(ty0, ty1 + 1):
        p = cached(f'tiles/{Z}_{tx}_{ty}.png', f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png')
        a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
        big[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
ox, oy = X0 - tx0 * 256, Y0 - ty0 * 256
e = big[oy:oy + Y1 - Y0, ox:ox + X1 - X0]
H, W = e.shape
ys = np.arange(Y0, Y1) + 0.5
lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * ys / WORLD))))
res = (40075016.686 / WORLD) * np.cos(np.radians(lat))[:, None]   # metres per pixel
EXAG = 2.2
gy, gx = np.gradient(e * EXAG)
dzdx, dzdy = gx / res, gy / res
az, alt = math.radians(315), math.radians(42)
slope = np.arctan(np.hypot(dzdx, dzdy))
aspect = np.arctan2(-dzdx, dzdy)
hs = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect + math.pi / 2)
flat = math.sin(alt)
shade = np.clip((flat - hs) / flat, 0, 1) ** 0.9            # 0 = flat or lit, 1 = deep shadow
lit = np.clip((hs - flat) / (1 - flat), 0, 1)
height = np.clip(e / 6000, 0, 1)
v = 255 - 170 * shade - 45 * height + 10 * lit
# land mask: sea and big lakes stay white
mask = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(mask)
def poly_px(g, fill):
    for pg in ([g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))):
        if not isinstance(pg, Polygon): continue
        dm.polygon([(px(x, y)[0] - X0, px(x, y)[1] - Y0) for x, y in pg.exterior.coords], fill=fill)
        for r in pg.interiors: dm.polygon([(px(x, y)[0] - X0, px(x, y)[1] - Y0) for x, y in r.coords], fill=255 - fill)
tclip = box(lon0 - 1, lat0 - 1, lon1 + 1, lat1 + 1)
for g in land:
    if g.intersects(tclip): poly_px(g.intersection(tclip), 255)
for g in lake_geoms:
    if g.intersects(tclip): poly_px(g.intersection(tclip), 0)
m = np.asarray(mask).astype(np.float32) / 255
v = 255 * (1 - m) + np.clip(v, 0, 255) * m
# fade the edges of the relief to white so it has no hard border
F = 220
rx = np.clip(np.minimum(np.arange(W), W - 1 - np.arange(W)) / F, 0, 1)
ry = np.clip(np.minimum(np.arange(H), H - 1 - np.arange(H)) / F, 0, 1)
ramp = np.outer(ry * ry * (3 - 2 * ry), rx * rx * (3 - 2 * rx))
v = 255 - (255 - v) * ramp
img = Image.fromarray(np.clip(v, 0, 255).astype(np.uint8), 'L')
os.makedirs(os.path.join(SITE, 'img', 'silkroad'), exist_ok=True)
tiles, cw = [], int(math.ceil(W / CHUNKS))
for c in range(CHUNKS):
    x = c * cw; w = min(cw, W - x)
    name = f'img/silkroad/terrain-{c + 1}.jpg'
    img.crop((x, 0, x + w, H)).save(os.path.join(SITE, name), quality=78, optimize=True, progressive=True)
    tiles.append({'src': name, 'x': X0 + x, 'y': Y0, 'w': w, 'h': H})

labels = []
for n, lo, la in COUNTRY_LABELS:
    x, y = px(lo, la); labels.append({'name': n, 'x': r1(x), 'y': r1(y)})
data = {'zoom': Z, 'china': china, 'countries': others, 'lakes': lake_rings, 'terrain': tiles,
        'stops': stops_out, 'legs': legs, 'cities': cities, 'passes': passes, 'countryLabels': labels, 'totalKm': round(total, 1)}
with open(os.path.join(SITE, 'js', 'silkroad-data.js'), 'w') as f:
    f.write('// Map data for silk-road.html. Generated by tools/build_silkroad.py: edit that file, not this one.\n')
    f.write('// Coordinates are Web Mercator pixels at zoom %d. Route points are [x, y, km biked so far, ...].\n' % Z)
    f.write('window.SILKROAD_DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n')
print('terrain', W, 'x', H)
