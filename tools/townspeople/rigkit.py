"""Shared tools for rigging the townspeople: loading a body, drawing it in software, looking up its texture."""
import json, os, glob
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.normpath(HERE + '/../../build/townspeople')   # (what unpack.mjs wrote)
NAMES = ['1-cowboy', '2-woman-blue', '3-old-man', '4-cowboy-tan-hat', '5-woman-plum', '6-workman-cap', '7-banker', '8-woman-brown', '9-cowboy-black-hat']
WHO = ['boone', 'nell', 'amos', 'wade', 'rosa', 'gus', 'whitlock', 'ida', 'cole']


class Body: pass


def load(i):
    """A body at rest, scaled as the game scales it (hip joints 0.95 up), facing +z with its left at +x, feet on y = 0"""
    d = f'{WORK}/src/{NAMES[i]}'; b = Body(); b.i, b.name, b.who = i, NAMES[i], WHO[i]
    f = lambda n, k: np.fromfile(f'{d}/{n}.f32', np.float32).reshape(-1, k).astype(np.float64)
    pos, b.uv, jnt, wgt = f('pos', 3), f('uv', 2), f('jnt', 4).astype(int), f('wgt', 4)
    b.idx = np.fromfile(f'{d}/idx.u32', np.uint32).reshape(-1, 3).astype(int)
    r = json.load(open(f'{d}/rig.json')); b.names = r['names']
    mat = lambda a: np.array(a, float).reshape(4, 4).T
    W = [mat(m) for m in r['world']]; M = np.stack([w @ mat(i_) for w, i_ in zip(W, r['ibm'])])
    h = np.c_[pos, np.ones(len(pos))]; s = wgt.sum(1, keepdims=True); wgt = wgt / s
    p = np.einsum('nk,nkij,nj->ni', wgt, M[jnt], h)[:, :3]
    J = {n: w[:3, 3].copy() for n, w in zip(b.names, W)}
    lo = p[:, 1].min(); b.sc = 0.95 / ((J['LeftUpLeg'][1] + J['RightUpLeg'][1]) / 2 - lo); ox, oz = J['Hips'][0], J['Hips'][2]
    T = lambda q: (q - np.array([ox, lo, oz])) * b.sc
    b.pos = T(p); b.J = {n: T(q) for n, q in J.items()}
    b.w = np.zeros((len(pos), len(b.names))); np.add.at(b.w, (np.repeat(np.arange(len(pos)), 4), jnt.ravel()), wgt.ravel())
    b.tex = np.asarray(Image.open(glob.glob(f'{d}/tex.*')[0]).convert('RGB')).astype(np.float32) / 255
    # one number for every place in space: vertices that only differ in texture coordinates share it
    q = np.round(b.pos * 20000).astype(np.int64); _, b.weld = np.unique(q, axis=0, return_inverse=True); b.weld = b.weld.ravel()
    b.nrm = normals(b.pos, b.idx, b.weld)
    return b


def normals(pos, idx, weld):
    a, bb, c = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]; n = np.cross(bb - a, c - a); acc = np.zeros((weld.max() + 1, 3))
    for k in range(3): np.add.at(acc, weld[idx[:, k]], n)
    l = np.linalg.norm(acc, axis=1, keepdims=True); acc /= np.maximum(l, 1e-12); return acc[weld]


def raster(xy, z, tris, w, h, cull=None):
    """Which triangle is in front at every pixel (-1: none), where in it, and how near. xy in pixels, larger z is nearer"""
    ids = np.full((h, w), -1, int); near = np.full((h, w), -1e9); bary = np.zeros((h, w, 3))
    for t, (a, b, c) in enumerate(tris):
        if cull is not None and not cull[t]: continue
        A, B, C = xy[a], xy[b], xy[c]; x0, y0 = np.floor(np.minimum(np.minimum(A, B), C)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(A, B), C)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w - 1), min(y1, h - 1)
        if x0 > x1 or y0 > y1: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5); D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])
        if abs(D) < 1e-9: continue
        v = ((X - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Y - A[1])) / D; u = ((B[0] - A[0]) * (Y - A[1]) - (X - A[0]) * (B[1] - A[1])) / D; k = 1 - u - v
        m = (u >= -1e-6) & (v >= -1e-6) & (k >= -1e-6); zz = k * z[a] + v * z[b] + u * z[c]; m &= zz > near[y0:y1 + 1, x0:x1 + 1]
        if not m.any(): continue
        near[y0:y1 + 1, x0:x1 + 1][m] = zz[m]; ids[y0:y1 + 1, x0:x1 + 1][m] = t; bary[y0:y1 + 1, x0:x1 + 1][m] = np.stack([k, v, u], -1)[m]
    return ids, bary, near


def look(tex, uv):
    """The texture's colour at uv (0..1, v downwards), smoothly between pixels"""
    H, W = tex.shape[:2]; x = np.clip(uv[..., 0] * W - 0.5, 0, W - 1.001); y = np.clip(uv[..., 1] * H - 0.5, 0, H - 1.001); x0, y0 = x.astype(int), y.astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    return (tex[y0, x0] * (1 - fx) + tex[y0, x0 + 1] * fx) * (1 - fy) + (tex[y0 + 1, x0] * (1 - fx) + tex[y0 + 1, x0 + 1] * fx) * fy


def front(b, cx, cy, size, px, tris=None, cull=None):
    """The body from the front, straight on: a colour picture, triangle numbers and depth"""
    tris = b.idx if tris is None else tris; xy = np.stack([(b.pos[:, 0] - cx) / size + 0.5, 0.5 - (b.pos[:, 1] - cy) / size], -1) * px
    ids, bc, near = raster(xy, b.pos[:, 2], tris, px, px, cull); ok = ids >= 0; T = tris[np.maximum(ids, 0)]
    uv = (b.uv[T] * bc[..., None]).sum(-2); img = np.where(ok[..., None], look(b.tex, uv), 0.55); return img, ids, bc, near


def save(img, path): Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=93)
