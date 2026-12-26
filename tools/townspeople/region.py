"""Which triangles of a face can be rebuilt from the front: facing it, nothing before them, joined to the middle of the face"""
import json, cv2
from concurrent.futures import ProcessPoolExecutor
from rigkit import *
# the numbers the landmarks have round each eye, and round the lips
EYE = [[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]]
LIP_O = [61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185]
from outlines import EYES, MOUTH
OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
def marks(b):
    """The face's landmarks and the hand-marked outlines, all in metres in the body's frame (x, y)"""
    L = np.array(json.load(open(f'{HERE}/faces/{b.name}.json'))['xy']); m = {'lm': L}
    for k, sd in enumerate('RL'):
        c = L[EYE[k]][:, :2].mean(0); a, up, z, lo = EYES[b.who][sd]; m[sd] = tuple(c + np.array(q, float) / 1000 for q in (a, up, z, lo))
        m['iris' + sd] = L[468 + 5 * k, :2].copy(); m['ir' + sd] = np.hypot(*(L[469 + 5 * k:473 + 5 * k, :2] - L[468 + 5 * k, :2]).T).mean()
    c = L[LIP_O][:, :2].mean(0); a, ln, z = MOUTH[b.who]; m['mouth'] = c + np.array([a, *ln, z], float) / 1000; m['mc'] = c
    return m
def inside(poly, q):
    x, y = q[..., 0], q[..., 1]; r = np.zeros(x.shape, bool); j = len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i], poly[j]; r ^= ((yi > y) != (yj > y)) & (x < (xj - xi) * (y - yi) / ((yj - yi) if yj != yi else 1e-12) + xi); j = i
    return r
def region(b, m, nz=0.30, grow=0.93):
    """The points of the body, its triangles, and which of them are the front of the face: turned to the front, wholly in sight,
    inside the face's outline and joined to one another. Close to the eyes and the mouth they may be steeper"""
    L = m['lm']; T = b.weld[b.idx]; n = b.weld.max() + 1; P = np.zeros((n, 3)); P[b.weld] = b.pos
    a, bb, cc = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; N = np.cross(bb - a, cc - a); l = np.linalg.norm(N, axis=1); N = N / np.maximum(l, 1e-12)[:, None]; mid = (a + bb + cc) / 3
    ov = L[OVAL][:, :2]; o = ov.mean(0); ov = o + (ov - o) * grow; c = (L[10] + L[152])[:2] / 2; size, px = 0.24, 1200
    xy = np.stack([(P[:, 0] - c[0]) / size + 0.5, 0.5 - (P[:, 1] - c[1]) / size], -1) * px; near_ = np.zeros(len(T), bool)
    for ring in [np.r_[[m[k][0]], m[k][1], [m[k][2]], m[k][3]] for k in 'RL'] + [m['mouth']]:
        for q in (a, bb, cc, mid, (a + bb) / 2, (bb + cc) / 2, (cc + a) / 2): near_ |= np.hypot(*(q[:, None, :2] - ring[None]).transpose(2, 0, 1)).min(1) < 0.011
    ok = (N[:, 2] > np.where(near_, 0.10, nz)) & (inside(ov, mid) | near_) & (l > 1e-10)
    # what of each is in sight: anything partly behind something else stays as it is
    near = front(b, L[1][0], L[1][1], 0.30, 900)[3]; Z = lambda k: near[int((0.5 - (L[k][1] - L[1][1]) / 0.30) * 900), int(((L[k][0] - L[1][0]) / 0.30 + 0.5) * 900)]
    brow = max(L[105][1], L[334][1]); ok &= ~((mid[:, 1] > brow + 0.004) & (mid[:, 2] > max(Z(105), Z(334), Z(151) if Z(151) < Z(6) + 0.02 else -1) + 0.012))
    ids, _, front_ = raster(xy, P[:, 2], T, px, px, ok)
    for t in np.nonzero(ok)[0]:
        q = xy[T[t]]; x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); D = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
        v = ((X + 0.5 - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (Y + 0.5 - q[0, 1])) / D; u = ((q[1, 0] - q[0, 0]) * (Y + 0.5 - q[0, 1]) - (X + 0.5 - q[0, 0]) * (q[1, 1] - q[0, 1])) / D; k = (u >= 0) & (v >= 0) & (u + v <= 1); z = P[T[t]][:, 2]; zz = (1 - u - v) * z[0] + v * z[1] + u * z[2]
        hid = (front_[Y[k], X[k]] - zz[k] > 0.0012).sum(); ok[t] = hid <= 0.02 * k.sum() + 1
    # and no two of them one over the other, by however little
    while True:
        r = np.nonzero(ok)[0]; ed = {}
        for t in r:
            for e in range(3): ed[(T[t, e], T[t, (e + 1) % 3])] = t
        ed = [(a_, b_, t) for (a_, b_), t in ed.items() if (b_, a_) not in ed]; s = np.array([(a_, b_) for a_, b_, _ in ed]); A, B = P[s[:, 0], :2], P[s[:, 1], :2]; cr = lambda p, q: p[..., 0] * q[..., 1] - p[..., 1] * q[..., 0]; drop = set()
        for i in range(len(s)):
            g = B[i] - A[i]; q = B - A; d = cr(g[None], q); w = A - A[i]
            with np.errstate(all='ignore'): x = (cr(w, q) / d > 1e-9) & (cr(w, q) / d < 1 - 1e-9) & (cr(w, g[None]) / d > 1e-9) & (cr(w, g[None]) / d < 1 - 1e-9)
            for j in np.nonzero(x & ~np.isin(s, s[i]).any(1))[0]: t0, t1 = ed[i][2], ed[j][2]; drop.add(t0 if N[t0, 2] < N[t1, 2] else t1)
        if not drop: break
        ok[list(drop)] = False
    E = {}
    for t in np.nonzero(ok)[0]:
        for e in range(3): E.setdefault(tuple(sorted((T[t, e], T[t, (e + 1) % 3]))), []).append(t)
    nb = {}
    for v in E.values():
        if len(v) == 2: nb.setdefault(v[0], []).append(v[1]); nb.setdefault(v[1], []).append(v[0])
    seed = L[205][:2]; k = np.nonzero(ok)[0]; s = k[np.argmin(np.hypot(*(mid[k][:, :2] - seed).T))]; got = {s}; st = [s]
    while st:
        for u in nb.get(st.pop(), []):
            if u not in got: got.add(u); st.append(u)
    # slivers and folds shut in on all sides by the rest: made again with it
    side = {}
    for t in range(len(T)):
        for e in range(3): side.setdefault(tuple(sorted((T[t, e], T[t, (e + 1) % 3]))), []).append(t)
    area = lambda t: abs(np.linalg.det(np.array([P[T[t, 1], :2] - P[T[t, 0], :2], P[T[t, 2], :2] - P[T[t, 0], :2]]))) / 2; done = set(got)
    for t0 in list(got):
        for e in range(3):
            for t in side[tuple(sorted((T[t0, e], T[t0, (e + 1) % 3])))]:
                if t in done: continue
                comp = {t}; st = [t]
                while st and len(comp) < 40:
                    k = st.pop()
                    for e2 in range(3):
                        for u in side[tuple(sorted((T[k, e2], T[k, (e2 + 1) % 3])))]:
                            if u not in comp and u not in got: comp.add(u); st.append(u)
                done |= comp
                if len(comp) < 9 and all(N[u, 2] > 0.03 or area(u) < 1.5e-6 for u in comp) or len(comp) < 40 and any(near_[u] for u in comp) and all(abs(mid[u, 0] - L[4][0]) > 0.017 or mid[u, 1] < m['mouth'][:, 1].max() + 0.004 or mid[u, 1] > min(m['R'][3][:, 1].min(), m['L'][3][:, 1].min()) - 0.012 for u in comp): got |= comp
    return P, T, np.array(sorted(got)), N
def one(i):
    b = load(i); m = marks(b); P, T, R, N = region(b, m); L = m['lm']; c = (L[10] + L[152])[:2] / 2; size = 0.24; px = 720
    img, ids, bc, near = front(b, c[0], c[1], size, px); u = (np.clip(img, 0, 1) * 255).astype(np.uint8).copy(); X = lambda q: np.int32(np.stack([((q[..., 0] - c[0]) / size + 0.5) * px, (0.5 - (q[..., 1] - c[1]) / size) * px], -1) * 8)
    o = u.copy(); isin = np.isin(ids, R); o[isin] = (o[isin] * 0.6 + np.array([40, 160, 60]) * 0.4).astype(np.uint8)
    for t in np.unique(ids[ids >= 0]): cv2.polylines(o, [X(P[T[t]])], True, (255, 255, 255) if t in set(R) else (90, 90, 160), 1, cv2.LINE_AA, 3)
    for sd in 'RL': a, up, z, lo = m[sd]; cv2.polylines(o, [X(np.array([a, *up, z, *lo[::-1]]))], True, (255, 255, 0), 2, cv2.LINE_AA, 3)
    cv2.polylines(o, [X(m['mouth'])], False, (255, 255, 0), 2, cv2.LINE_AA, 3); cv2.putText(o, f'{b.who} {len(R)}', (8, 24), 0, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
    miss = [t for t in np.unique(ids[ids >= 0]) if t not in set(R)]; rg = np.concatenate([np.r_[[m[k][0]], m[k][1], [m[k][2]], m[k][3]] for k in 'RL'] + [m['mouth']]); mid = P[T].mean(1)
    for t in miss:
        d = np.hypot(*(mid[t][None, :2] - rg).T).min()
        if d < 0.012: print(b.who, t, 'off', round(d * 1000, 1), 'nz', round(N[t, 2], 2), 'at', np.round((mid[t, :2] - c) * 1000, 1), 'size', round(np.linalg.norm(np.cross(P[T[t, 1]] - P[T[t, 0]], P[T[t, 2]] - P[T[t, 0]])) / 2 * 1e6, 1))
    return o
