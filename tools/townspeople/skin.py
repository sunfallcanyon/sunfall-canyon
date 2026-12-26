"""The hands' picture: the back and the palm of the template in a body's own colours, with nails, knuckles and creases"""
from hands import *
def hand_picture(b, tp, rings, w=512, h=256):
    """rings: (angles, colours) round the cut wrists, for the colours to meet there"""
    s = SIZE[b.who]; P, T = tp['P'], tp['T']; N = soft_normals(P, T); H = w // 2; out = np.zeros((h, w, 3), np.float32); rng = np.random.default_rng(11 + b.i); lum = lambda c: float(np.mean(c))
    # its own colours: the backs and the palms of the old hands
    cols = {'back': [], 'palm': []}
    for sd in ('Left', 'Right'):
        A, E, Hd = (F_ @ b.J[sd + n] for n in ('Arm', 'ForeArm', 'Hand')); RS, RE = frame(A, E, Hd); q = (b.pos @ F_ - Hd) @ (RS @ RE); n = (b.nrm @ F_) @ (RS @ RE); q[:, 0] *= 1 if sd == 'Left' else -1; n[:, 0] *= 1 if sd == 'Left' else -1; m = (b.w[:, b.names.index(sd + 'Hand')] > 0.6) & (q[:, 1] < -0.06) & (q[:, 1] > -0.15)
        for k, g in (('back', -1), ('palm', 1)): v = m & (n[:, 0] * g > 0.55); cols[k] += list(look(b.tex, b.uv[v]))
    back, palm = (np.median(np.array(cols[k]), 0) for k in ('back', 'palm')); 
    if lum(back) < 0.35: palm = palm * 0.35 + np.array([0.56, 0.37, 0.29]) * 0.65   # the palms of dark hands are lighter
    else: palm = palm * 0.75 + (back * np.array([1.05, 0.94, 0.91])) * 0.25
    dark = lum(back) < 0.35; pinkish = np.array([0.80, 0.36, 0.30]); ga = np.linspace(-np.pi, np.pi, 33); rc = np.zeros((33, 3)); rn = 0
    for th, c in rings: o = np.argsort(th); rc += np.stack([np.interp(ga, np.r_[th[o] - 2 * np.pi, th[o], th[o] + 2 * np.pi], np.r_[c[o, k], c[o, k], c[o, k]]) for k in range(3)], -1); rn += 1
    rc = rc / max(rn, 1); joint = {n: (p, R) for n, (p, R) in zip(FING, tp['J'])}
    for half, sg in ((0, -1), (1, 1)):   # the back, then the palm
        uv = h_uv(P); xy = np.stack([uv[:, 0] * H, uv[:, 1] * h], -1); ids, bc, _ = raster(xy, P[:, 0] * sg, T, H, h, np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])[:, 0] * sg > 0); ok = ids >= 0; t = T[np.maximum(ids, 0)]; p = (P[t] * bc[..., None]).sum(-2); n = (N[t] * bc[..., None]).sum(-2)
        d, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((lab.max() + 1, 2), int); ys, xs = np.nonzero(ok); at[lab[ys, xs]] = np.c_[ys, xs]; q = at[lab]; p, n = p[q[..., 0], q[..., 1]], n[q[..., 0], q[..., 1]]
        inn = cv2.distanceTransform(ok.astype(np.uint8), cv2.DIST_L2, 5) * ok; midc = palm * 0.45 + back * 0.55; c = mix_(np.broadcast_to(midc, (*inn.shape, 3)), back if sg < 0 else palm, smooth(1.2, 6.5, inn)); near = lambda o, r: np.exp(-((p - o) ** 2).sum(-1) / r ** 2)
        red = sum(near(joint[f'{f}-finger-phalanx-proximal'][0], 0.011) * 0.8 + near(joint[f'{f}-finger-phalanx-intermediate'][0], 0.009) for f in ('index', 'middle', 'ring', 'pinky')) * (sg < 0) + near(joint['thumb-phalanx-distal'][0], 0.010) * (sg < 0); shade = np.ones(c.shape[:2])
        for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
            nm = 'thumb-phalanx-distal' if f == 'thumb' else f'{f}-finger-phalanx-distal'; o, R = joint[nm]; L = (p - o) @ R; X, Y, Z = L[..., 0], L[..., 1], -L[..., 2]; k = 1.25 if f == 'thumb' else 0.86 if f == 'pinky' else 1.0; mine = (np.abs(X) < 0.012 * k) & (Z > -0.05) & (Z < 0.04)
            red += 0.9 * np.exp(-((Z - 0.020 * k) / 0.010) ** 2) * mine * (0.4 if sg < 0 else 1)
            if sg < 0:   # the nail
                e = (np.abs(X / (0.0052 * k)) ** 2.6 + np.abs((Z - 0.0145 * k) / (0.0066 * k)) ** 2.6) ** (1 / 2.6); up = (n @ R[:, 1] > 0.15) & mine; nail = (1 - smooth(0.90, 1.06, e)) * up; edge = np.exp(-((e - 1.06) / 0.13) ** 2) * up
                nc = mix_(back * 0.72 + np.array([0.90, 0.68, 0.62]) * 0.28 * (0.62 if dark else 1.0), np.array([0.93, 0.89, 0.82]) * (0.82 if dark else 1), smooth(0.019 * k, 0.0203 * k, Z) * 0.75); nc = nc * (1 + 0.10 * np.exp(-(X / (0.0022 * k)) ** 2))[..., None]; c = mix_(c * (1 - 0.22 * edge)[..., None], nc, nail)
        for f in ('index', 'middle', 'ring', 'pinky'):
            for j, (pt, rows) in enumerate((('proximal', (0.0,) if sg > 0 else ()), ('intermediate', (-0.0014, 0.0016) if sg > 0 else (-0.0042, -0.0015, 0.0012, 0.004)), ('distal', (0.0,) if sg > 0 else (-0.002, 0.0008)))):
                o, R = joint[f'{f}-finger-phalanx-{pt}']; L = (p - o) @ R; X, Z = L[..., 0], -L[..., 2]
                for r in rows: r = r + (0.017 if pt == 'proximal' else 0); shade *= 1 - (0.26 if sg > 0 else 0.12) * np.exp(-((Z - r - 6 * X ** 2 * (1 if sg < 0 else -1)) / 0.00075) ** 2) * (np.abs(X) < 0.0105) * (1 - 0.6 * (np.abs(X) / 0.0105) ** 2)
        o, R = joint['thumb-phalanx-distal']; L = (p - o) @ R
        for r in ((0.0,) if sg > 0 else (-0.002, 0.001)): shade *= 1 - 0.24 * np.exp(-((-L[..., 2] - r) / 0.0008) ** 2) * (np.abs(L[..., 0]) < 0.012)
        if sg > 0:   # the lines of the palm
            u8 = np.zeros((h * 4, H * 4), np.uint8); U = lambda pts: np.int32(np.stack([(np.array(pts)[:, 0] / 1000 + 0.092) / 0.166 * H * 4, (0.032 + np.array(pts)[:, 1] / 1000) / 0.228 * h * 4], -1))
            for pts, wd in (([(-26, 66), (-16, 70), (-4, 74), (10, 82), (22, 88), (34, 87)], 3), ([(-30, 74), (-18, 76), (-6, 82), (8, 88), (24, 92), (30, 93)][:0] or [(-33, 70), (-20, 72), (-6, 68), (10, 62), (24, 56)], 3), ([(-33, 72), (-20, 66), (-10, 56), (-5, 44), (-4, 30), (-6, 16)], 4)):
                f_ = CubicSpline(np.arange(len(pts)), np.array(pts, float)); cv2.polylines(u8, [U(f_(np.linspace(0, len(pts) - 1, 40)))], False, 255, wd, cv2.LINE_AA)
            ln = cv2.resize(cv2.GaussianBlur(u8, (0, 0), 3.6), (H, h), interpolation=cv2.INTER_AREA).astype(float) / 255; shade *= 1 - 0.40 * ln
        else:        # sinews over the back of the hand
            for f in ('index', 'middle', 'ring', 'pinky'):
                k = joint[f'{f}-finger-phalanx-proximal'][0]; a_, b_ = np.array([0.0, -0.012, 0.0 + k[2] * 0.35]), k; ax = b_ - a_; tt = np.clip(((p - a_) @ ax) / (ax @ ax), 0, 1); dd = np.linalg.norm((p - a_ - tt[..., None] * ax)[..., 1:], axis=-1); shade *= 1 + 0.07 * np.exp(-(dd / 0.0028) ** 2) * smooth(0, 0.3, tt) - 0.035 * np.exp(-((dd - 0.006) / 0.003) ** 2) * smooth(0, 0.3, tt)
        side = 1 - np.abs(n[..., 0]); shade *= 1 - 0.20 * smooth(0.55, 1.0, side) * (p[..., 1] < -0.09)   # between the fingers
        c = mix_(c, np.clip(c * np.array([1.12, 0.80, 0.76]), 0, 1), np.clip(red, 0, 1) * (0.55 if not dark else 0.3)); g = cv2.GaussianBlur(rng.normal(size=(h, H)).astype(np.float32), (0, 0), 0.8); g2 = cv2.GaussianBlur(rng.normal(size=(h, H)).astype(np.float32), (0, 0), 6); c = c * (shade * (1 + 0.035 * g / g.std() + 0.03 * g2 / g2.std()))[..., None]
        if rn: th = np.arctan2(p[..., 2], p[..., 0]); wc = np.stack([np.interp(th, ga, rc[:, k]) for k in range(3)], -1); c = mix_(c, wc * (1 + 0.03 * g / g.std())[..., None], smooth(-0.040, 0.012, p[..., 1]))
        out[:, half * H:(half + 1) * H] = c
    return np.clip(out, 0, 1)
def mix_(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
