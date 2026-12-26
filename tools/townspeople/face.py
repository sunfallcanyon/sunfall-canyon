"""A townsperson's face opened up: eyes, lids, lips, teeth and tongue made as real surfaces in place of the paint.

The front of the face (see region.py) is taken out and filled again with a finer mesh that shares every point of its edge,
so nothing can come apart. The eyes are cut out along their painted outlines, the mouth along its painted line."""
import json, cv2
import triangle as tri
from scipy.interpolate import PchipInterpolator, CubicSpline
from rigkit import *
from region import marks, region, inside
NE, NM = 13, 17          # points along an eyelid and along the lips, corner to corner
FACE, PARTS, BODY, HAND = 1, 2, 0, 3   # which picture a triangle takes its colours from

class Mesh:
    """Points, triangles, and the picture and place in it of each corner. ev: where on the skin a point takes its movement from
    (x, y), side: above (1) or below (-1) the line of the mouth, mode: what kind of part it is"""
    def __init__(s): s.P, s.ev, s.side, s.mode, s.gloss, s.T, s.UV, s.page = [], [], [], [], [], [], [], []
    def pts(s, p, side=0, mode='skin', gloss=0.0, ev=None):
        p = np.atleast_2d(np.asarray(p, float)); k = len(s.P); n = len(p); ev = p[:, :2] if ev is None else np.atleast_2d(ev)
        s.P += list(p); s.ev += list(ev); s.side += list(np.broadcast_to(side, n)); s.mode += [mode] * n; s.gloss += list(np.broadcast_to(gloss, n)); return np.arange(k, k + n)
    def tris(s, t, uv, page):
        t = np.asarray(t, int).reshape(-1, 3); uv = np.asarray(uv, float).reshape(-1, 3, 2); s.T += list(t); s.UV += list(uv); s.page += [page] * len(t)
    def strip(s, a, b, ua, ub, page, closed=True, flip=False):
        """Two rows of points joined, a then b (going inwards), rows running counter-clockwise from the front"""
        n = len(a); m = n if closed else n - 1; T, U = [], []
        for j in range(m):
            k = (j + 1) % n; q = [(a[j], ua[j]), (a[k], ua[k]), (b[k], ub[k]), (b[j], ub[j])]
            for x, y, z in ((0, 1, 2), (0, 2, 3)):
                t = [q[x], q[y], q[z]]; t = t[::-1] if flip else t
                if len({v[0] for v in t}) == 3: T.append([v[0] for v in t]); U.append([v[1] for v in t])
        if T: s.tris(T, U, page)

def resample(p, n, even=0.55):
    """n points along a curve through p, a little closer together near its ends"""
    p = np.asarray(p, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; d /= d[-1]; f = PchipInterpolator(d, p); j = np.linspace(0, 1, n); return f(even * j + (1 - even) * (1 - np.cos(np.pi * j)) / 2)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

class Surface:
    """How far forward the face is at (x, y): the old triangles, rounded by their corners' normals"""
    def __init__(s, P, T, nrm): s.P, s.T, s.n = P, T, nrm; s.a, s.b, s.c = (P[T[:, k], :2] for k in range(3)); s.D = (s.b[:, 0] - s.a[:, 0]) * (s.c[:, 1] - s.a[:, 1]) - (s.c[:, 0] - s.a[:, 0]) * (s.b[:, 1] - s.a[:, 1])
    def find(s, q):
        q = np.atleast_2d(q)[:, None, :2]; a, b, c = s.a[None], s.b[None], s.c[None]
        v = ((q[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (c[..., 0] - a[..., 0]) * (q[..., 1] - a[..., 1])) / s.D; u = ((b[..., 0] - a[..., 0]) * (q[..., 1] - a[..., 1]) - (q[..., 0] - a[..., 0]) * (b[..., 1] - a[..., 1])) / s.D
        B = np.stack([1 - u - v, v, u], -1); worst = B.min(-1); zz = (B * s.P[s.T][None, :, :, 2]).sum(-1); t = np.where((worst > -1e-9).any(1), np.where(worst > -1e-9, zz, -9e9).argmax(1), worst.argmax(1)); k = np.arange(len(t)); return t, B[k, t], worst[k, t]
    def z(s, q, round_=0.75):
        q = np.atleast_2d(q); t, B, out = s.find(q); B = np.clip(B, 0, 1); B /= B.sum(1, keepdims=True); V = s.P[s.T[t]]; N = s.n[s.T[t]]; flat = (B * V[..., 2]).sum(1)
        nz = np.maximum(N[..., 2], 0.4); pl = V[..., 2] - (N[..., 0] * (q[:, None, 0] - V[..., 0]) + N[..., 1] * (q[:, None, 1] - V[..., 1])) / nz; return flat + round_ * np.clip((B * pl).sum(1) - flat, -0.006, 0.006)

def eye_frame(b, m, S):
    """Where each eyeball sits: its middle, how big it is, and how far the lids stand off it"""
    out = {}; off = []
    for sd in 'RL':
        a, up, z, lo = m[sd]; mid = (a + z) / 2; ir = m['iris' + sd]; nose = 1 if sd == 'R' else -1; off.append(((ir[0] - mid[0]) * nose, ir[1] - (up[:, 1].max() + lo[:, 1].min()) / 2, np.hypot(*(z - a))))
    dn, dy, w = np.mean(off, 0); R = 0.68 * w; c = 0.0011
    for sd in 'RL':
        a, up, z, lo = m[sd]; nose = 1 if sd == 'R' else -1; mid = (a + z) / 2; x = mid[0] + dn * nose; y = (up[:, 1].max() + lo[:, 1].min()) / 2 + dy
        q = np.r_[[a], up, [z], lo]; r2 = (q[:, 0] - x) ** 2 + (q[:, 1] - y) ** 2; zs = S.z(q); cz = np.mean(zs - np.sqrt(np.maximum((R + c) ** 2 - r2, 1e-8))); out[sd] = dict(c=np.array([x, y, cz]), R=R, lid=c, r=float(np.mean([m['irR'], m['irL']])))
        top = np.array([[x, up[:, 1].max()]]); out[sd]['note'] = f"{sd}: middle out {1000 * (cz + np.sqrt((R + c) ** 2 - (top[0, 1] - y) ** 2) - S.z(top)[0]):.1f} mm, corners {1000 * (cz + np.sqrt((R + c) ** 2 - ((a - [x, y]) ** 2).sum()) - S.z(a)[0]):.1f} {1000 * (cz + np.sqrt((R + c) ** 2 - ((z - [x, y]) ** 2).sum()) - S.z(z)[0]):.1f}"
    return out
def on_ball(E, q, lift=0.0):
    """The point over the eyeball at (x, y), so far off its surface"""
    q = np.atleast_2d(q); r = E['R'] + E['lid'] + lift; d = q[:, :2] - E['c'][:2]; return E['c'][2] + np.sqrt(np.maximum(r * r - (d ** 2).sum(1), (0.35 * r) ** 2))
# ---- where things are on the little picture that eyes, teeth, lids and so on take their colours from (0..1, v down)
SPOT = dict(eye=(0, 0, .5, 1), upteeth=(.5, 0, 1, .16), loteeth=(.5, .18, 1, .34), uplip=(.5, .37, .75, .45), lolip=(.5, .47, .75, .55), tongue=(.76, .37, 1, .7), lidR=(.5, .58, .62, .7), lidL=(.63, .58, .75, .7), rimR=(.5, .73, .62, .8), rimL=(.63, .73, .75, .8), dark=(.5, .84, .58, .97), frame=(.6, .84, .68, .97), gum=(.7, .84, .78, .97), lash=(.8, .84, .88, .97))
def spot(n, u, v): x0, y0, x1, y1 = SPOT[n]; u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); return np.stack([x0 + (x1 - x0) * (0.02 + 0.96 * u), y0 + (y1 - y0) * (0.04 + 0.92 * v)], -1)

def eye_loop(m, sd):
    """The eye's outline as one loop from its left corner along the lower lid and back along the upper, and the way out from it"""
    a, up, z, lo = m[sd]; U = resample(np.r_[[a], up, [z]], NE); D = resample(np.r_[[a], lo, [z]], NE); p = np.r_[D, U[-2:0:-1]]; n = len(p)
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0); o = unit(np.stack([t[:, 1], -t[:, 0]], -1)); o[0] = unit(np.array([-1.0, -0.12])); o[NE - 1] = unit(np.array([1.0, -0.12]))
    for _ in range(2): q = unit(o * 2 + np.roll(o, 1, 0) + np.roll(o, -1, 0)); q[[0, NE - 1]] = o[[0, NE - 1]]; o = q
    s = np.r_[np.linspace(0, 1, NE), np.linspace(1, 0, NE)[1:-1]]; up_ = np.arange(n) >= NE; return p, o, np.sin(np.pi * s), up_, s

def crossing(V, seg):
    """Where any two of these lines cross"""
    s = np.array(seg); a, b = V[s[:, 0]], V[s[:, 1]]; out = []; cr = lambda p, q: p[..., 0] * q[..., 1] - p[..., 1] * q[..., 0]
    for i in range(len(s)):
        r = b[i] - a[i]; q = b - a; d = cr(r[None], q); w = a - a[i]
        with np.errstate(all='ignore'): t = cr(w, q) / d; u = cr(w, r[None]) / d
        bad = (t > 1e-9) & (t < 1 - 1e-9) & (u > 1e-9) & (u < 1 - 1e-9); bad &= ~np.isin(s, s[i]).any(1); bad[:i] = False
        out += [(a[i] + r * t[j], i, j) for j in np.nonzero(bad)[0]]
    return out

def draw_in(at, n, wall, low, step=0.88):
    """How much of its full way out each point of a ring may go without its touching the walls (segments). at(s) gives the ring"""
    s = np.ones(n); a, b = wall[:, 0], wall[:, 1]; cr = lambda p, q: p[..., 0] * q[..., 1] - p[..., 1] * q[..., 0]
    for _ in range(60):
        p = at(s); q = np.roll(p, -1, 0); r = (q - p)[:, None]; d = (b - a)[None]; w = a[None] - p[:, None]; D = cr(r, d)
        with np.errstate(all='ignore'): t = cr(w, d) / D; u = cr(w, r) / D
        x = ((t > -0.05) & (t < 1.05) & (u > -0.02) & (u < 1.02)).any(1)
        e = (b - a); k = np.clip(((p[:, None] - a) * e).sum(-1) / np.maximum((e * e).sum(-1), 1e-12), 0, 1); near = np.hypot(*(a + e * k[..., None] - p[:, None]).transpose(2, 0, 1)).min(1) < 0.0009
        bad = x | np.roll(x, 1) | near
        if not bad.any(): return s
        s = np.where(bad, np.maximum(s * step, low), s); s = np.minimum(s, np.minimum(np.roll(s, 1), np.roll(s, -1)) + 0.25)
    return s

def sheet(M, rows, uvs, page, k=0):
    """Rows of points joined into a sheet that faces forwards at its k-th row"""
    A = np.array(M.P); j = len(rows[0]) // 2; n = np.cross(A[rows[k][j + 1]] - A[rows[k][j]], A[rows[k + 1][j]] - A[rows[k][j]])[2]
    for a, c, u, v in zip(rows[:-1], rows[1:], uvs[:-1], uvs[1:]): M.strip(a, c, u, v, page, closed=False, flip=n < 0)

def mouth_inside(M, f, L0):
    """Teeth and a tongue, behind lips that are shut for now"""
    xm, hw, zf = f['xm'], f['hw'], f['zf']; y0 = f['ln'][NM // 2, 1]; at = lambda v: np.polyval(zf, v); f['teeth'] = {}
    # both rows run back round the jaw in a U, 72 mm along
    W = min(0.0235, hw * 0.86); t = np.linspace(0, np.pi / 2, 400); ax, az = W * np.sin(t), 0.038 * (1 - np.cos(t)); arc = np.r_[0, np.cumsum(np.hypot(np.diff(ax), np.diff(az)))]; s_ = np.linspace(-1, 1, 17); s_ = np.sign(s_) * np.abs(s_) ** 1.15 * 0.036; u = s_ / 0.072 + 0.5; x = np.sign(s_) * np.interp(np.abs(s_), arc, ax); z = np.minimum(at(0) - 0.0064 - np.interp(np.abs(s_), arc, az), at(x) - 0.0068)
    out_ = np.c_[np.gradient(z), -np.gradient(x)]; out_ /= -np.hypot(*out_.T)[:, None]
    for n, mode, R in (('upteeth', 'skull', ((9.5, -1.5, 0), (7, 0, .30), (2.5, .6, .65), (-1.6, -.2, 1), (-1.4, -2.2, .93), (5, -4, .4))), ('loteeth', 'jaw', ((-1.2, -4.4, .07), (-1.2, -2.4, 0), (-5, -1.8, .35), (-8.5, -2.2, .7), (-11, -3.2, 1)))):
        rows = [M.pts(np.c_[xm + x - out_[:, 0] * c / 1000, np.full(17, y0 + a / 1000), z - out_[:, 1] * c / 1000], 0, mode, 0.6) for a, c, _ in R]; sheet(M, rows, [spot(n, u, v) for *_, v in R], PARTS, 1); f['teeth'][n] = rows
    # the tongue, tip first
    s = np.linspace(-1, 1, 7); rows, uvs = [], []
    for k, (dz, dy, w, cr) in enumerate(((-4.6, -9.5, 7, 0), (-3.6, -7.6, 9.5, .6), (-5.4, -6.2, 11.5, 1.1), (-10, -5.2, 13.5, 1.6), (-17, -4.8, 15, 2.0), (-25, -6, 15.5, 2.2))):
        rows.append(M.pts(np.c_[xm + s * w / 1000, y0 + (dy + cr * (1 - s ** 2) - 0.5 * np.exp(-(s / 0.2) ** 2) * (k > 1) - 1.6 * s ** 4) / 1000, at(0) - 0.0064 + dz / 1000 - 0.0022 * s ** 2 * (k < 3)], 0, 'tongue', 0.6)); uvs.append(spot('tongue', (s + 1) / 2, k / 5))
    sheet(M, rows, uvs, PARTS, 0); f['tongue'] = rows

def tube(M, path, r, page, uv, closed=False, sides=6, mode='skull'):
    """A round rod along a path"""
    p = np.asarray(path, float); n = len(p); t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else unit(np.gradient(p, axis=0)); ref = np.array([0, 0, 1.0]) if abs(t[n // 2, 2]) < 0.8 else np.array([0, 1.0, 0]); a = unit(np.cross(t, ref)); b_ = np.cross(a, t); th = np.arange(sides) / sides * 2 * np.pi; r = np.broadcast_to(r, n)
    rows = [M.pts(p[k] + r[k] * (np.cos(th)[:, None] * a[k] + np.sin(th)[:, None] * b_[k]), 0, mode, 0.55) for k in range(n)]; uu = np.broadcast_to(uv, (sides, 2))
    for k in range(n if closed else n - 1): M.strip(rows[k], rows[(k + 1) % n], uu, uu, page)

def glasses(M, f, b, P, S):
    """Gus: the frames that were painted on him, made for real"""
    from region import front
    m = f['m']; uv = spot('frame', 0.5, 0.5); rims = []; mid = (m['irisR'] + m['irisL']) / 2; size, px = 0.12, 1200; img, *_ = front(b, mid[0], mid[1], size, px); g = cv2.GaussianBlur(img.mean(-1).astype(np.float32), (0, 0), 4)
    for sd in 'RL':
        c = m['iris' + sd] + np.array([0, -0.003]); th = np.arange(36) / 36 * 2 * np.pi; rr = np.arange(0.0125, 0.030, 0.0002); q = c + np.stack([np.cos(th)[:, None] * rr * 1.12, np.sin(th)[:, None] * rr], -1); v = g[np.clip(((0.5 - (q[..., 1] - mid[1]) / size) * px).astype(int), 0, px - 1), np.clip((((q[..., 0] - mid[0]) / size + 0.5) * px).astype(int), 0, px - 1)]
        r = rr[v.argmin(1)]; med = np.median(r); r = np.where(np.abs(r - med) > 0.006, med, r); k = np.fft.rfft(r); k[6:] = 0; r = np.fft.irfft(k, 36); rims.append(c + np.stack([np.cos(th) * r * 1.12, np.sin(th) * r], -1)); f.setdefault('rims', []).append((med, r.min(), r.max()))
    xc = mid[0]; bridge = S.z(np.array([[xc, mid[1] + 0.002]]))[0]; bow = lambda q: -((q[:, 0] - xc) ** 2) / (2 * 0.16); al = np.concatenate(rims); need = (S.z(al) - bow(al)).max() + 0.0016; z0 = max(need + 0.0018, bridge + 0.002); f['frame z'] = (need - bridge, z0 - bridge)
    for q in rims: tube(M, np.c_[q, z0 + bow(q)], 0.0013, PARTS, uv, True)
    a = rims[0][np.argmin(np.hypot(*(rims[0] - [xc - 0.009, mid[1] + 0.004]).T))]; c = rims[1][np.argmin(np.hypot(*(rims[1] - [xc + 0.009, mid[1] + 0.004]).T))]; t = np.linspace(0, 1, 7)[:, None]; q = a * (1 - t) + c * t + np.array([0, 0.0022]) * (4 * t * (1 - t)); tube(M, np.c_[q, z0 + bow(q) + 0.0008], 0.0014, PARTS, uv)
    y = mid[1] + 0.008; E = b.J['Head']
    for q, s in ((rims[0], -1), (rims[1], 1)):
        k = np.argmin(np.hypot(*(q - [xc + s * 0.055, y]).T)); st = np.r_[q[k], z0 + bow(q[k:k + 1])]; path = [st, st + [s * 0.004, 0.0008, -0.004]]
        for z in np.linspace(st[2] - 0.02, st[2] - 0.105, 6): m_ = (np.abs(P[:, 1] - y) < 0.016) & (np.abs(P[:, 2] - z) < 0.014) & ((P[:, 0] - xc) * s > 0); w = np.percentile(np.abs(P[m_, 0] - xc), 80) if m_.any() else 0.075; path.append(np.array([xc + s * (min(w, 0.088) + 0.0024), y + 0.0008, z]))
        path = np.array(path); path[1:, 0] = np.convolve(np.r_[path[1, 0], path[1:, 0], path[-1, 0]], [.25, .5, .25], 'valid'); tube(M, path, 0.0014, PARTS, uv)

def build(b, band=None):
    m = marks(b); P, T, R, N = region(b, m); nrm = np.zeros_like(P); nrm[b.weld] = b.nrm; S = Surface(P, T[R], nrm); E = eye_frame(b, m, S); M = Mesh(); info = {'m': m, 'E': E}
    uvc = b.uv[b.idx]; keep = np.ones(len(T), bool); keep[R] = False
    # ---- the picture of the face from straight in front, and what is seen in it
    q = P[np.unique(T[R])]; lo, hi = q[:, :2].min(0), q[:, :2].max(0); mid = (lo + hi) / 2; size = float((hi - lo).max() + 0.012); win = (mid, size); info['win'] = win
    uf = lambda p: np.stack([(p[..., 0] - mid[0]) / size + 0.5, 0.5 - (p[..., 1] - mid[1]) / size], -1)
    # ---- the old mesh, all but the part to be made again
    used = np.unique(T[keep]); new = np.full(len(P), -1); new[used] = M.pts(P[used]); M.tris(new[T[keep]], uvc[keep], BODY); info['old'] = len(used); info['oldid'] = used
    ed = {(t_[k], t_[(k + 1) % 3]) for t_ in T[R] for k in range(3)}; edge = [e for e in ed if (e[1], e[0]) not in ed]; wall = np.array([(P[x, :2], P[y, :2]) for x, y in edge])
    # ---- the mouth: rings round its line, the upper and the lower lip each with their own edge
    ln = resample(m['mouth'], NM, 0.75); xm = (ln[0, 0] + ln[-1, 0]) / 2; hw = (ln[-1, 0] - ln[0, 0]) / 2; u = (ln[:, 0] - xm) / hw; psi = np.pi / 2 * np.abs(u) ** 5; s = np.sign(u) * np.sin(psi)
    loop = np.r_[ln, ln[-2:0:-1]]; below = np.arange(len(loop)) < NM; cor = np.isin(np.arange(len(loop)), (0, NM - 1)); U = np.r_[u, u[-2:0:-1]]; dr = np.r_[np.stack([s, -np.cos(psi)], -1), np.stack([s, np.cos(psi)], -1)[-2:0:-1]]
    side = np.where(cor, 0, np.where(below, -1, 1)); rows = []; info.update(ln=ln, xm=xm, hw=hw)
    def relief(d): return -0.0017 * np.exp(-(d / 0.0017) ** 2) + 0.0009 * np.exp(-((d - 0.005) / 0.003) ** 2)
    info['mroom'] = go = draw_in(lambda s_: loop + dr * (0.0088 * s_)[:, None], len(loop), wall, 0.3)
    for k, d in enumerate((0, 0.0024, 0.0052, 0.0088)):
        d = d * go; p = loop + dr * d[:, None]; z = S.z(p) + relief(d) * (1 if k == 0 else 1 - np.abs(U) ** 6); rows.append(M.pts(np.c_[p, z], side))
    for k in range(3): M.strip(rows[k + 1], rows[k], uf(np.array(M.P)[rows[k + 1]]), uf(np.array(M.P)[rows[k]]), FACE)
    info['lip'] = rows; L0 = np.array(M.P)[rows[0]]; zf = np.polyfit(L0[:NM, 0] - xm, L0[:NM, 2], 2); info['zf'] = zf
    # inside the lips, and the dark behind them
    vs = np.where(below, -1.0, 1.0) * (~cor); lipu = (U + 1) / 2; inner = []
    for k, (dy, dz, sx) in enumerate(((0.0004, -0.0024, 0.985), (0.0026, -0.0046, 0.97), (0.009, -0.0095, 0.99), (0.013, -0.024, 0.98), (0.008, -0.044, 0.8))):
        p = np.c_[xm + (loop[:, 0] - xm) * sx, loop[:, 1] + vs * dy, L0[:, 2] + dz]
        if k > 1: p[:, 2] = np.minimum(p[:, 2], S.z(p[:, :2]) - 0.0045)
        inner.append(M.pts(p, side, 'lipin' if k < 2 else 'bag', 0.5 if k < 2 else 0.0, loop))
    row = [rows[0]] + inner; lu = lambda v: np.where(below[:, None], spot('lolip', lipu, v), spot('uplip', lipu, v))
    for k, (v0, v1) in enumerate(((0.0, 0.35), (0.35, 1.0))): M.strip(row[k], row[k + 1], lu(v0), lu(v1), PARTS)
    dk = np.broadcast_to(spot('dark', 0.5, 0.5), (len(loop), 2))
    for k in (2, 3, 4): M.strip(row[k], row[k + 1], dk, dk, PARTS)
    c = M.pts([[xm, ln[NM // 2, 1], L0[:, 2].max() - 0.052]], 0, 'bag', 0.0, [ln[NM // 2]]); n = len(loop); M.tris([[row[5][j], row[5][(j + 1) % n], c[0]] for j in range(n)], np.broadcast_to(dk[0], (n, 3, 2)), PARTS); info['bag'] = inner
    # ---- the eyes
    holes = [np.array(M.P)[rows[-1]][:, :2]]; rings = [rows[-1]]; info['eye'] = {}
    for sd in 'RL':
        e = E[sd]; p, o, sn, up, t = eye_loop(m, sd); bd = (band or 0.0031); n = len(p); outl = p
        lidz = lambda q, d, lift: (lambda f, w: w * np.maximum(on_ball(e, q, lift), f - 0.0032) + (1 - w) * f)(S.z(q), 1 - smooth(0.0028, 0.0125, d))
        E0 = M.pts(np.c_[p, lidz(p, 0, 0)]); q1 = p + o * np.where(up, bd * (0.6 + 0.4 * sn), 0.0024 * (0.7 + 0.3 * sn))[:, None]; E1 = M.pts(np.c_[q1, lidz(q1, 0.003, 0.0003)]); far = np.where(up, 0.0075, 0.0068) * (0.75 + 0.25 * sn); go = draw_in(lambda s_: p + o * (far * s_)[:, None], n, wall, 0.62); q2 = p + o * (far * go)[:, None]; E2 = M.pts(np.c_[q2, lidz(q2, 0.007, 0.0003)])
        ctr = p.mean(0); q0 = p - o * np.where(up, 0.0003, 0.0006)[:, None]; r = q0 - e['c'][:2]; rim = M.pts(np.c_[q0, e['c'][2] + np.sqrt(np.maximum((e['R'] - 0.0004) ** 2 - (r ** 2).sum(1), 1e-6))], 0, 'rim', 0.4, p)
        A = np.array(M.P); M.strip(E2, E1, uf(A[E2]), uf(A[E1]), FACE)
        # the lower lid is one piece with the cheek; the upper has a fold in it, rows of points lying on one another until it shuts
        lowr = [j for j in range(n) if not up[j]]; uprow = [NE - 1] + [j for j in range(n) if up[j]] + [0]
        M.strip(E1[lowr], E0[lowr], uf(A[E1[lowr]]), uf(A[E0[lowr]]), FACE, closed=False); K = 4; fold = [E1]
        for k in range(1, K): f = E1.copy(); f[up] = M.pts(A[E1[up]]); fold.append(f)
        for k in range(K - 1): M.strip(fold[k][uprow], fold[k + 1][uprow], spot('lid' + sd, t[uprow], k / (K - 1)), spot('lid' + sd, t[uprow], (k + 1) / (K - 1)), PARTS, closed=False)
        M.strip(fold[-1][uprow], E0[uprow], uf(A[E1[uprow]]), uf(A[E0[uprow]]), FACE, closed=False)
        ru = lambda v: spot('rim' + sd, t, np.where(up, 0.25, 0.75) + (v - 0.5) * 0.4); M.strip(E0, rim, ru(0), ru(1), PARTS)
        # the eyeball: rings round the middle of the iris, looking straight ahead
        ri = e['r'] / e['R']; angs = [0, 0.40 * ri, 0.72 * ri, 0.97 * ri, 1.12 * ri, 0.62, 0.95, 1.3]; rad = [0, 0.27, 0.47, 0.64, 0.72, 0.84, 0.93, 1.0]; ns = 20; th = np.arange(ns) / ns * 2 * np.pi; ball = []
        for k, (a, ru_) in enumerate(zip(angs, rad)):
            bulge = 0.0004 * max(0, 1 - (a / (1.1 * ri)) ** 2); d = np.stack([np.sin(a) * np.cos(th), np.sin(a) * np.sin(th), np.full(ns, np.cos(a))], -1) if k else np.array([[0, 0, 1.0]]); g = M.pts(e['c'] + d * (e['R'] + bulge), 0, 'ball' + sd, 1.0, np.broadcast_to(e['c'][:2], (len(d), 2)))
            uvb = spot('eye', 0.5 + 0.5 * ru_ * np.cos(th), 0.5 - 0.5 * ru_ * np.sin(th)) if k else spot('eye', [0.5], [0.5])
            if k == 1: M.tris([[ball[0][0][0], g[j], g[(j + 1) % ns]] for j in range(ns)], [[ball[0][1][0], uvb[j], uvb[(j + 1) % ns]] for j in range(ns)], PARTS)
            elif k: M.strip(g, ball[-1][0], uvb, ball[-1][1], PARTS)
            ball.append((g, uvb))
        info['eye'][sd] = dict(room=go, E0=E0, E1=E1, E2=E2, rim=rim, fold=fold, up=up, t=t, p=p, o=o, ball=np.concatenate([g for g, _ in ball])); holes.append(q2); rings.append(E2)
    mouth_inside(M, info, L0)
    if b.who == 'gus': glasses(M, info, b, P, S)
    # ---- the rest of the face: the edge of the old mesh, the rings, the old points between and as many more as it takes
    bp = np.unique(np.array(edge)); idx = {v: i for i, v in enumerate(bp)}; V = [P[v, :2] for v in bp]; ids = [new[v] for v in bp]; seg = [(idx[a], idx[c]) for a, c in edge]
    for r in rings:
        k = len(V); A = np.array(M.P)[r]; V += list(A[:, :2]); ids += list(r); seg += [(k + j, k + (j + 1) % len(r)) for j in range(len(r))]
    Vn = np.array(V); sg = np.array([(Vn[a], Vn[c]) for a, c in seg])
    def room(q): d = sg[:, 1] - sg[:, 0]; t = np.clip(((q - sg[:, 0]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-12), 0, 1); return np.hypot(*(sg[:, 0] + d * t[:, None] - q).T).min()
    lps = np.array([[Vn[a], Vn[c]] for a, c in seg[:len(edge)]])
    def within(q): (x0, y0), (x1, y1) = lps[:, 0].T, lps[:, 1].T; x, y = q; h = ((y0 > y) != (y1 > y)); return (h & (x < (x1 - x0) * (y - y0) / np.where(y1 != y0, y1 - y0, 1) + x0)).sum() % 2 == 1
    free = lambda q: within(q) and not any(inside(h, q) for h in holes); more = []
    for v in np.setdiff1d(np.unique(T[R]), bp):
        if free(P[v, :2]) and room(P[v, :2]) > 0.0022: more.append(P[v, :2])
    g = 0.0066; ny = int(size / (g * 0.866)) + 2
    for a in range(ny):
        for c_ in range(int(size / g) + 2):
            q = np.array([mid[0] - size / 2 + (c_ + 0.5 * (a % 2)) * g, mid[1] - size / 2 + a * g * 0.866])
            if free(q) and room(q) > 0.0036 and (not more or np.hypot(*(np.array(more) - q).T).min() > 0.0043): more.append(q)
    more = np.array(more); dist = np.min([np.min(np.hypot(*(more[:, None] - info['eye'][sd]['p'][None]).transpose(2, 0, 1)), 1) for sd in 'RL'], 0); w = 1 - smooth(0.0028, 0.0125, dist); z0 = S.z(more); near = [np.hypot(*(more - E[sd]['c'][:2]).T) for sd in 'RL']; zb = np.where(near[0] < near[1], np.maximum(on_ball(E['R'], more, 0.0003), z0 - 0.0032), np.maximum(on_ball(E['L'], more, 0.0003), z0 - 0.0032))
    ids += list(M.pts(np.c_[more, w * zb + (1 - w) * z0])); V = np.array(list(V) + list(more)); X = crossing(V, seg)
    kind = lambda k: 'edge' if k < len(edge) else 'mouth' if k < len(edge) + len(rings[0]) else 'eye'
    if X: raise ValueError(' '.join(f'{kind(i)}/{kind(j)} at {(q[0] - mid[0]) * 1000:.1f},{(q[1] - mid[1]) * 1000:.1f}' for q, i, j in X))
    r = tri.triangulate(dict(vertices=(V - mid) * 1000, segments=np.array(seg)), 'pc'); assert len(r['vertices']) == len(V), f"{len(r['vertices']) - len(V)} points too many"
    ids = np.array(ids); t = r['triangles']; cen = V[t].mean(1); ok = np.array([free(q) for q in cen]); t = t[ok]; a, bb, cc = V[t[:, 0]], V[t[:, 1]], V[t[:, 2]]; cr = (bb[:, 0] - a[:, 0]) * (cc[:, 1] - a[:, 1]) - (cc[:, 0] - a[:, 0]) * (bb[:, 1] - a[:, 1]); t[cr < 0] = t[cr < 0][:, ::-1]
    M.tris(ids[t], uf(V[t]), FACE); info['skin'] = ids; info['room'] = min(room_ for room_ in [np.min([np.hypot(*(Vn[:len(bp)] - q).T).min() for q in h]) for h in holes]); info['cover'] = [all(within(q) for q in h) for h in holes]
    return M, info
