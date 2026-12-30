# Draws the game's icon: a canyon whose river winds to the setting sun like the S of Sunfall.
#   pip install shapely && python3 tools/make_icon.py          (and Playwright for Node.js, as for the tests)
# writes, for the site:
#   icon.svg               for the browser tab: fewer terraces and no glider, so that it is still clear at 16 pixels
#   favicon.ico            the same for older browsers, in 16, 32 and 48 pixels
#   apple-touch-icon.png   the full picture, for a home screen
#   icon-512.png           the same, for links in a chat
# BIG=<file.png> writes the full picture in 1024 pixels as well, for shops and profiles.
import base64, json, os, struct, subprocess
import numpy as np
from shapely import affinity, transform
from shapely.geometry import MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FLAT = 0.6        # how flat the ground looks from up here
HORIZON = 228     # of 512


def winding(points, n=40):   # a smooth line through points of x, y and half the river's width
    at, out = lambda i: points[max(0, min(len(points) - 1, i))], []
    for i in range(len(points) - 1):
        for j in range(n + (i == len(points) - 2)):
            t, (a, b, c, d) = j / n, (at(i - 1), at(i), at(i + 1), at(i + 2))
            out.append([0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in range(3)])
    return out


def valley(river, k):   # the ground within k half-widths of the middle of the river
    spots = [affinity.scale(Point(x, y).buffer(max(0.3, w * k), 48), 1, FLAT) for x, y, w in river]
    return unary_union([unary_union(pair).convex_hull for pair in zip(spots, spots[1:])]).segmentize(3)


def path(shape, fine):
    shape = shape.simplify(fine); parts = [p for p in (shape.geoms if isinstance(shape, MultiPolygon) else [shape]) if isinstance(p, Polygon) and p.area > 6]
    n = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
    return ''.join('M' + 'L'.join(f'{n(x)} {n(y)}' for x, y in ring.coords[:-1]) + 'z' for p in parts for ring in [p.exterior, *p.interiors])


def picture(sun, river, terraces, fine=0.35, glider='', extras=False):
    line, room, ground = winding(river), box(0, HORIZON, 512, 512), []
    up = lambda shape, h: transform(shape, lambda a: np.column_stack([a[:, 0], a[:, 1] - h * np.clip((a[:, 1] - HORIZON) / (512 - HORIZON), 0, 2)])).buffer(0)   # the nearer, the higher it looks
    for k, floor, cliff, high, low in terraces:   # from the rim down to the river: each one is cut into the floor of the one before
        v = valley(line, k); room = room.intersection(up(v, high)); ground.append(f'<path fill="{cliff}" d="{path(room, fine)}"/>')
        for h in np.linspace(high, low, 91): room = room.intersection(up(v, h))   # what the cliffs leave to see
        ground.append(f'<path fill="{floor}" d="{path(room, fine)}"/>')
    x, y, r = sun; fade = lambda i, where, stops: f'<linearGradient id="{i}" {where}>' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>{fade('sky', 'x2="0" y2="1"', [(0, '#3a2a55'), (.27, '#a04f6b'), (.48, '#ff9455')])}{fade('sun', 'x2="0" y2="1"', [(0, '#fff7dc'), (1, '#ffc35a')])}{fade('river', f'gradientUnits="userSpaceOnUse" x1="0" y1="{HORIZON}" x2="0" y2="512"', [(0, '#fff3c4'), (.4, '#ffc566'), (1, '#ff7a3e')])}{'<radialGradient id="glow"><stop offset=".5" stop-color="#ffd48a" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a5c" stop-opacity="0"/></radialGradient>' if extras else ''}</defs>
<path fill="url(#sky)" d="M0 0h512v512H0z"/>{f'<circle cx="{x}" cy="{y}" r="{2 * r}" fill="url(#glow)"/>' if extras else ''}<circle cx="{x}" cy="{y}" r="{r}" fill="url(#sun)"/>{glider}
<path fill="#b5503d" d="M0 92h62v42h54v40h48v34h36v24H0zM512 114h-58v44h-46v40h-34v34h138z"/>{'<path fill="#cf6a4c" d="M0 92h62v7H0zM62 134h54v7H62zM116 174h48v7h-48zM164 208h36v7h-36zM454 114h58v7h-58zM408 158h46v7h-46zM374 198h34v7h-34z"/>' if extras else ''}
<path fill="#9c4236" d="M0 {HORIZON}h512v{512 - HORIZON}H0z"/><path fill="#9c4236" d="M0 170h40v32h50v28H0zM512 180h-46v28h-44v24h90z"/>
{''.join(ground)}</svg>
'''


full = picture(sun=(298, 152, 98), fine=0.08, extras=True,
               river=[[304, 230, 1.5], [262, 240, 10], [186, 259, 20], [128, 292, 27], [170, 330, 32], [286, 358, 36], [376, 396, 43], [350, 450, 52], [220, 506, 62], [60, 570, 76], [-120, 650, 96]],
               terraces=[(3.5, '#7d312d', '#4a1a22', 96, 64), (2.5, '#5f2428', '#36121b', 64, 34), (1.6, 'url(#river)', '#240c14', 34, 0)],
               glider='<g transform="translate(142 72) rotate(-9) scale(.56)" fill="#fff3e6"><path d="M0-17 24-10 140-32 143-20 30 21 0 29-30 21-143-20-140-32-24-10Z"/><path d="M-9-12 0-62 9-12Z"/></g>')
tab = picture(sun=(302, 146, 108),
              river=[[306, 230, 3], [262, 242, 14], [186, 264, 25], [122, 298, 32], [166, 336, 37], [286, 364, 41], [384, 402, 48], [356, 456, 57], [220, 512, 68], [60, 580, 84], [-120, 660, 100]],
              terraces=[(2.7, '#6a282a', '#451820', 84, 46), (1.6, 'url(#river)', '#240c14', 46, 0)])

# from drawings to pixels, in a browser. The corners of the tab's icon are round; a home screen rounds them itself
DRAW = '''const { chromium } = require('playwright'); let s = ''; process.stdin.on('data', (d) => (s += d)).on('end', async () => { const b = await chromium.launch(), out = [];
for (const { svg, size, round } of JSON.parse(s)) { const p = await b.newPage({ viewport: { width: size, height: size } }); await p.setContent(`<body style="margin:0"><img style="display:block;border-radius:${round}px" width="${size}" height="${size}" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`); out.push((await p.screenshot({ omitBackground: round > 0 })).toString('base64')); await p.close(); }
console.log(JSON.stringify(out)); await b.close(); });'''
jobs = [dict(svg=tab, size=n, round=n / 5) for n in (16, 32, 48)] + [dict(svg=full, size=n, round=0) for n in (180, 512, 1024)]
*small, touch, chat, big = [base64.b64decode(x) for x in json.loads(subprocess.run(['node', '-e', DRAW], input=json.dumps(jobs), capture_output=True, text=True, check=True, cwd=ROOT).stdout)]
ico, at = struct.pack('<3H', 0, 1, len(small)), 6 + 16 * len(small)
for n, png in zip((16, 32, 48), small): ico += struct.pack('<4B2H2I', n, n, 0, 0, 1, 32, len(png), at); at += len(png)

rounded = tab.replace('</defs>', '<clipPath id="r"><rect width="512" height="512" rx="102"/></clipPath></defs><g clip-path="url(#r)">').replace('</svg>', '</g></svg>')
for name, data in {'icon.svg': rounded.encode(), 'favicon.ico': ico + b''.join(small), 'apple-touch-icon.png': touch, 'icon-512.png': chat}.items():
    open(os.path.join(ROOT, name), 'wb').write(data); print(name, len(data))
if os.environ.get('BIG'): open(os.environ['BIG'], 'wb').write(big)
