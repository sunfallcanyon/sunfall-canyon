"""A better-shaped pair of hands for a body, in its own size and colours, with a joint in every finger"""
import cv2
from face import *
from handglb import read
from palms import aim, frame, Rx, Rz, F_
from section import slice_
FING = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal'] + [f'{f}-finger-phalanx-{p}' for f in ('index', 'middle', 'ring', 'pinky') for p in ('proximal', 'intermediate', 'distal')]
SIZE = dict(boone=1.0, nell=0.93, amos=1.05, wade=1.07, rosa=0.93, gus=1.02, whitlock=1.0, ida=0.91, cole=1.05); BARE = ('boone', 'nell', 'wade', 'gus'); ROLL = np.radians(8)
def Ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

def template():
    """The left hand, hanging, palm inwards (+x), thumb forwards (-z), its wrist joint at the origin: points, triangles, weights on (hand, 15 joints), joints"""
    g = read('left'); w0 = g['bind'][g['names'].index('wrist')][:3, 3]; P = g['pos'] - w0; T = g['idx']; key = np.round(P / 2e-5).astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; cap = (n[:, 1] > 0.8) & (P[T][:, :, 1].min(1) > 0.008); T = inv[T[~cap]]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    W = np.zeros((len(first), 16)); col = {nm: (FING.index(nm) + 1 if nm in FING else FING.index(nm.replace('tip', 'phalanx-distal')) + 1 if nm.endswith('tip') else 0) for nm in g['names']}
    for v, i in enumerate(inv):
        if first[i] == v:
            for j, x in zip(g['jnt'][v], g['wgt'][v]): W[i, col[g['names'][j]]] += x
    used = np.unique(T); new = np.full(len(first), -1); new[used] = np.arange(len(used)); R = Ry(-ROLL); P = P[first][used] @ R.T; J = [(R @ (g['bind'][g['names'].index(nm)][:3, 3] - w0), R @ g['bind'][g['names'].index(nm)][:3, :3]) for nm in FING]
    W = W[used]; return dict(P=P, T=new[T], W=W / W.sum(1, keepdims=True), J=J)
def h_uv(v): return np.stack([(v[..., 2] + 0.092) / 0.166, (0.032 - v[..., 1]) / 0.228], -1)   # inside a half of the hands' picture
def soft_normals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(n, T[:, k], f) for k in range(3)]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)
def corner_uv(P, T, N): back = N[T][:, :, 0].mean(1) < 0; u = h_uv(P[T]); return np.stack([np.clip(u[..., 0], 0.01, 0.99) * 0.5 + np.where(back, 0.0, 0.5)[:, None], np.clip(u[..., 1], 0.004, 0.996)], -1)

def rim(b, P, T, W, sd, a, H):
    """Where a cuff ends: the plane (normal, distance) its edge lies in"""
    k = [b.names.index(sd + 'Hand'), b.names.index(sd + 'ForeArm')]; arm = W[:, k].sum(1) > 0.4; tt = np.nonzero(arm[T].all(1))[0]; S = []
    rng = np.random.default_rng(1); tri = P[T[tt]]; ar = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1); pick = rng.choice(len(tt), 60000, p=ar / ar.sum()); r = rng.random((60000, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r); bc = np.c_[1 - r.sum(1), r]; q = (tri[pick] * bc[..., None]).sum(1) - H; c = look(b.tex, (b.uv[b.idx[tt[pick]]] * bc[..., None]).sum(1)); t = q @ a
    lab = lambda c: cv2.cvtColor(np.clip(c, 0, 1).astype(np.float32)[None], cv2.COLOR_RGB2LAB)[0]; L = lab(c); hand = np.median(L[t > 0.075], 0); cloth = np.median(L[(t > -0.02) & (t < 0.005)], 0); isc = np.linalg.norm(L - cloth, axis=1) < np.linalg.norm(L - hand, axis=1); s = unit(np.cross(a, [0.3, 0.2, 1])); s2 = np.cross(a, s); th = np.arctan2(q @ s2, q @ s); A = []
    for j in range(24):
        m = (np.abs((th - (j - 12) / 12 * np.pi + np.pi) % (2 * np.pi) - np.pi) < 0.2) & (t > -0.01) & (t < 0.08); o = np.argsort(t[m]); ct = isc[m][o].astype(float); tv = t[m][o]
        if len(tv) < 30: continue
        err = np.r_[0, np.cumsum(1 - ct)] + (ct.sum() - np.r_[0, np.cumsum(ct)]); A.append(((j - 12) / 12 * np.pi, tv[min(int(err.argmin()), len(tv) - 1)]))
    A = np.array(A); X = np.c_[np.ones(len(A)), np.cos(A[:, 0]), np.sin(A[:, 0])]; w = np.ones(len(A))
    for _ in range(12): f = np.linalg.lstsq(X * w[:, None], A[:, 1] * w, rcond=None)[0]; e = np.abs(X @ f - A[:, 1]); w = 1 / (1 + (e / 0.002) ** 2)
    rad = np.median(np.linalg.norm(q - np.outer(t, a), axis=1)[(t > 0) & (t < 0.02)]); n = unit(a - (s * f[1] + s2 * f[2]) / rad); return n, n @ (H + a * f[0]), f[0], e.max()

def saw(M, W, sel, n, d):
    """Cut the picked triangles off beyond the plane; the new points and their loop (points in order round it), and what colour each has there"""
    P = np.array(M.P); T = np.array(M.T); UV = np.array(M.UV); h = P @ n - d; up = h[T] > 0; gone = sel & up.all(1); part = np.nonzero(sel & up.any(1) & ~up.all(1))[0]; pt = {}; addT, addU = [], []; nxt = {}; uvs = {}; Wn = [W]
    def mid(u, v):
        key = (min(u, v), max(u, v))
        if key not in pt: x = h[key[0]] / (h[key[0]] - h[key[1]]); pt[key] = M.pts([P[key[0]] * (1 - x) + P[key[1]] * x])[0]; Wn.append((W[key[0]] * (1 - x) + W[key[1]] * x)[None])
        return pt[key]
    for t in part:
        a = T[t]; poly = []; cut_ = []
        for k in range(3):
            u, v = int(a[k]), int(a[(k + 1) % 3]); hu, hv = h[u], h[v]
            if hu <= 0: poly.append((u, UV[t, k]))
            if (hu > 0) != (hv > 0): x = hu / (hu - hv); p = mid(u, v); q = UV[t, k] * (1 - x) + UV[t, (k + 1) % 3] * x; poly.append((p, q)); cut_.append((p, hu <= 0)); uvs.setdefault(p, q)
        for k in range(1, len(poly) - 1): addT.append([poly[0][0], poly[k][0], poly[k + 1][0]]); addU.append([poly[0][1], poly[k][1], poly[k + 1][1]])
        o, i = [c for c, out in cut_ if out][0], [c for c, out in cut_ if not out][0]; nxt[o] = i   # leaving the kept side at o, coming back at i
    keep = ~gone; keep[part] = False; pg = np.array(M.page); M.T = [list(x) for x in T[keep]] ; M.UV = list(UV[keep]); M.page = list(pg[keep]); M.tris(addT, np.array(addU), BODY)
    loops = []; left = set(nxt)
    while left:
        s = left.pop(); L = [s]
        while nxt.get(L[-1]) in left: L.append(nxt[L[-1]]); left.discard(L[-1])
        loops.append(L)
    L = max(loops, key=lambda l: np.linalg.norm(np.diff(np.array(M.P)[l + l[:1]], axis=0), axis=1).sum()); return L, np.array([uvs[p] for p in L]), np.concatenate(Wn), len(loops)

def zip_(M, A, B, th_a, th_b, uv_a, uv_b, page, out, place=None):
    """Two rings joined, each given in order with its angles. out: which way is outwards"""
    P = np.array(M.P); oa, ob = np.argsort(th_a), np.argsort(th_b); A, B, ta, tb, ua, ub = np.array(A)[oa], np.array(B)[ob], th_a[oa], th_b[ob], uv_a[oa], uv_b[ob]; n, m = len(A), len(B); i = j = 0; T, U = [], []
    while i < n or j < m:
        na = ta[i + 1] if i + 1 < n else ta[0] + 2 * np.pi if i < n else 9e9; nb = tb[j + 1] if j + 1 < m else tb[0] + 2 * np.pi if j < m else 9e9; a0, b0 = i % n, j % m
        if i < n and (na <= nb or j >= m): a1 = (i + 1) % n; T.append([A[a0], A[a1], B[b0]]); U.append([ua[a0], ua[a1], ub[b0]]); i += 1
        else: b1 = (j + 1) % m; T.append([A[a0], B[b1], B[b0]]); U.append([ua[a0], ub[b1], ub[b0]]); j += 1
    T = np.array(T); U = np.array(U); c = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); f = (c * out(P[T].mean(1))).sum() < 0
    if f: T, U = T[:, ::-1], U[:, ::-1]
    if place is not None: U = place(P[T])   # the back or the palm, a whole triangle at a time
    M.tris(T, U, page)

def fit(M, W, b, sd, tp, bones):
    """Saw one hand off and put the new one on. W: weights over the game's bones. bones: columns (fore, hand, first finger)"""
    left = sd == 'Left'; s = SIZE[b.who]; T0 = b.weld[b.idx]; P0 = np.zeros((T0.max() + 1, 3)); P0[b.weld] = b.pos; W0 = np.zeros((len(P0), b.w.shape[1])); W0[b.weld] = b.w; H, E, A_ = b.J[sd + 'Hand'], b.J[sd + 'ForeArm'], b.J[sd + 'Arm']; a = unit(H - E); arm = W0[:, [b.names.index(sd + 'Hand'), b.names.index(sd + 'ForeArm')]].sum(1) > 0.4; tt = T0[arm[T0].all(1)]
    tmax = ((P0 - H) @ a)[arm].max(); o = tmax - 0.1895 * s; info = {}; bare = b.who in BARE
    ring = lambda t: max(slice_(P0, tt, a, a @ H + t), key=lambda l: len(l[0]))[0]
    cen = lambda r: (lambda q, w: (q * w[:, None]).sum(0) / w.sum())((r + np.roll(r, -1, 0)) / 2, np.linalg.norm(np.roll(r, -1, 0) - r, axis=1))
    if bare: tc = o - 0.024 * s; n, d = a, a @ H + tc; wrist = cen(ring(o))
    else: n, d, tc, info['rim error'] = rim(b, P0, T0, W0, sd, a, H); d -= 0.0078 if b.who == 'ida' else 0.0045; wrist = cen(ring(min(o, tc - 0.006))) + a * max(0, o - tc + 0.006)
    a2 = unit(wrist - E); wrist = E + a2 * ((H + a * o - E) @ a2); info.update(offset=o, cut=tc); RS, RE = frame(F_ @ A_, F_ @ E, F_ @ wrist); Rb = RS @ RE; to_rig = lambda v: (F_ @ wrist + v @ Rb.T) @ F_; to_loc = lambda p: (p @ F_ - F_ @ wrist) @ Rb
    PM = np.array(M.P); TM = np.array(M.T); near = np.linalg.norm(PM - H, axis=1) < 0.30; onarm = W[:, [bones[0], bones[1]]].sum(1) > 0.35; sel = (near & onarm)[TM].all(1) & (np.array(M.page) == BODY)
    L, uvl, W, k = saw(M, W, sel, n, d); info['loops'] = k; R_ = to_loc(np.array(M.P)[L]); mir = np.array([1.0 if left else -1.0, 1, 1]); R_ = R_ * mir; col = look(b.tex, uvl); info['ring'] = (np.arctan2(R_[:, 2] - R_[:, 2].mean(), R_[:, 0] - R_[:, 0].mean()), col)
    V = tp['P'] * s; T = tp['T']; Wt = tp['W']; yc = R_[:, 1].mean()
    if bare:   # trim it to just past the cut, and swell its wrist to the arm's
        gone = V[:, 1] > yc - 0.0035; keep = ~gone[T].any(1); T = T[keep]; us = np.unique(T); nw = np.full(len(V), -1); nw[us] = np.arange(len(us)); V, T, Wt = V[us], nw[T], Wt[us]
        cr = R_[:, [0, 2]].mean(0); th = np.arctan2(R_[:, 2] - cr[1], R_[:, 0] - cr[0]); r = np.hypot(R_[:, 0] - cr[0], R_[:, 2] - cr[1]); q = np.argsort(th); rr = lambda t: np.interp(t, np.r_[th[q] - 2 * np.pi, th[q], th[q] + 2 * np.pi], np.r_[r[q], r[q], r[q]])
        own = max(slice_(V, T, np.array([0, 1.0, 0]), yc - 0.018 * s), key=lambda l: len(l[0]))[0][:, [0, 2]]; ct = (own.max(0) + own.min(0)) / 2; to = np.arctan2(own[:, 1] - ct[1], own[:, 0] - ct[0]); ro = np.hypot(*(own - ct).T); k_ = np.argsort(to); tv = np.arctan2(V[:, 2] - ct[1], V[:, 0] - ct[0]); topm = V[:, 1] > yc - 0.02 * s
        w = smooth(yc - 0.052, yc - 0.002, V[:, 1])
        g = rr(tv) / np.interp(tv, np.r_[to[k_] - 2 * np.pi, to[k_], to[k_] + 2 * np.pi], np.r_[ro[k_], ro[k_], ro[k_]]); info['swell'] = (float(g[topm].min()), float(g[topm].max())); rad = np.hypot(V[:, 0] - ct[0], V[:, 2] - ct[1]); new = cr + np.stack([np.cos(tv), np.sin(tv)], -1) * (rad * g)[:, None]; V = V.copy(); V[:, [0, 2]] = V[:, [0, 2]] * (1 - w[:, None]) + new * w[:, None]
    def halves(c):
        def place(q): q = to_loc(q.reshape(-1, 3)).reshape(q.shape) * mir / s; u = h_uv(q); return np.stack([np.clip(u[..., 0], 0.01, 0.99) * 0.5 + np.where(q[..., 0].mean(1) < c[0] / s, 0.0, 0.5)[:, None], np.clip(u[..., 1], 0.03, 0.996)], -1)
        return place
    N = soft_normals(V, T); uv = corner_uv(V / s, T, N); T_ = T if left else T[:, ::-1]; uv = uv if left else uv[:, ::-1]; ids = M.pts(to_rig(V * mir)); M.tris(ids[T_], uv, HAND); Wh = np.zeros((len(V), W.shape[1])); Wh[:, bones[1]] = Wt[:, 0]; Wh[:, bones[2]:bones[2] + 15] = Wt[:, 1:]; W = np.concatenate([W, Wh])
    ed = {(int(t[k]), int(t[(k + 1) % 3])) for t in T for k in range(3)}; bd = np.array(sorted({x for e in ed if (e[1], e[0]) not in ed for x in e})); out = lambda c: (c - wrist) - ((c - wrist) @ a2)[:, None] * a2
    if bare:
        cr = R_[:, [0, 2]].mean(0); ang = lambda q: np.arctan2(q[:, 2] - cr[1], q[:, 0] - cr[0]); hu = lambda q: np.c_[np.clip(h_uv(q / s)[:, 0], 0.01, 0.99) * 0.5 + np.where(q[:, 0] < cr[0], 0, 0.5), np.clip(h_uv(q / s)[:, 1], 0.004, 0.996)]; zip_(M, L, ids[bd], ang(R_), ang(V[bd]), hu(R_), hu(V[bd]), HAND, out, halves(cr))
        q = to_loc(np.array(M.P)); w = smooth(0.020, -0.012, q[:, 1])   # one bend for the arm and the hand
    else:      # the end of the sleeve: its thickness, then the dark
        up = V[bd].copy(); up[:, 1] = np.maximum(up[:, 1], yc) + 0.024; up[:, [0, 2]] = up[:, [0, 2]].mean(0) + (up[:, [0, 2]] - up[:, [0, 2]].mean(0)) * 0.96; ub = M.pts(to_rig(up * mir)); cu = up[:, [0, 2]].mean(0); au = np.arctan2(up[:, 2] - cu[1], up[:, 0] - cu[0]); W = np.concatenate([W, np.repeat(W[ids[bd[:1]]], len(bd), 0)]); ub_ = lambda q: np.c_[np.clip(h_uv(q / s)[:, 0], 0.01, 0.99) * 0.5 + np.where(q[:, 0] < cu[0], 0, 0.5), np.full(len(q), 0.05)]; zip_(M, ids[bd], ub, au, au, ub_(V[bd]), ub_(up), HAND, out, halves(cu)); ids = np.r_[ids, ub]
        c = R_.mean(0); K = np.array(M.P)[L]; mid = K.mean(0); inn = mid + (K - mid) * (1 - 0.0026 / np.linalg.norm(K - mid, axis=1))[:, None]; dp = mid + (K - mid) * 0.8 - a2 * 0.016; ang = np.arctan2(R_[:, 2] - c[2], R_[:, 0] - c[0]); A1 = M.pts(inn); A2 = M.pts(dp); ce = M.pts([mid - a2 * 0.020]); W = np.concatenate([W, W[L], W[L], W[L].mean(0, keepdims=True)])
        zip_(M, L, A1, ang, ang, uvl, uvl, BODY, lambda c_: np.broadcast_to(a2, c_.shape)); dk = np.broadcast_to(spot('dark', .5, .5), (len(L), 2)); zip_(M, A1, A2, ang, ang, dk, dk, PARTS, lambda c_: -out(c_)); zip_(M, A2, np.repeat(ce, 1), ang, np.array([0.0]), dk, dk[:1], PARTS, lambda c_: np.broadcast_to(a2, c_.shape))
        q = to_loc(np.array(M.P)); w = smooth(0.030, -0.006, q[:, 1]); info['stub'] = float((V[:, 1].max() - yc) * 1000)
    own = np.zeros(len(q), bool); own[ids] = True; m = own | ((np.abs(q[:, 1]) < 0.06) & (np.hypot(q[:, 0], q[:, 2]) < 0.09) & (W[:, [bones[0], bones[1]]].sum(1) > 0.4)); f = W[m, bones[0]] + W[m, bones[1]]; W[m, bones[0]] = f * (1 - w[m]); W[m, bones[1]] = f * w[m]
    info['wrist'] = wrist; info['ids'] = ids; return W, info
