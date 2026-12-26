"""The pictures a rigged body is coloured from: its old one, its face from straight in front, and the small parts nobody had painted"""
import cv2
from face import *
EYES_ARE = {   # iris (rim, middle) and white of the eye, after the paintings; teeth
    'boone': ((52, 30, 22), (104, 64, 42), (222, 207, 197), (226, 215, 192)), 'nell': ((52, 63, 68), (126, 146, 152), (214, 204, 195), (236, 230, 216)), 'amos': ((58, 68, 76), (134, 150, 160), (210, 188, 176), (214, 196, 160)),
    'wade': ((32, 22, 18), (78, 50, 36), (206, 197, 188), (236, 230, 216)), 'rosa': ((24, 17, 14), (74, 47, 33), (212, 207, 200), (238, 233, 222)), 'gus': ((58, 70, 77), (128, 144, 152), (212, 193, 183), (230, 220, 200)),
    'whitlock': ((48, 28, 20), (112, 73, 50), (216, 208, 200), (228, 218, 196)), 'ida': ((54, 40, 30), (122, 95, 69), (208, 193, 183), (236, 230, 216)), 'cole': ((40, 28, 23), (90, 61, 46), (226, 214, 204), (242, 238, 230)) }
def lin(c): return (np.asarray(c, float) / 255 if np.max(c) > 1.5 else np.asarray(c, float)) ** 2.2
def srgb(c): return np.clip(c, 0, 1) ** (1 / 2.2)
def mix(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t

def face_picture(b, f, px=512, over=3):
    """The front of the face straight on, only the face (no brim or curl before it), the eyes painted out"""
    m = f['m']; P, T, R, N = region(b, m); mid, size = f['win']; n = px * over; xy = np.stack([(P[:, 0] - mid[0]) / size + 0.5, 0.5 - (P[:, 1] - mid[1]) / size], -1) * n; sel = np.zeros(len(T), bool); sel[R] = True
    ids, bc, _ = raster(xy, P[:, 2], T, n, n, sel); ok = ids >= 0; t = np.maximum(ids, 0); uv = (b.uv[b.idx[t]] * bc[..., None]).sum(-2); img = np.where(ok[..., None], look(b.tex, uv), 0)
    k = cv2.resize(ok.astype(np.float32), (px, px), interpolation=cv2.INTER_AREA); img = cv2.resize(img.astype(np.float32), (px, px), interpolation=cv2.INTER_AREA) / np.maximum(k, 1e-3)[..., None]; ok = k > 0.5
    X = lambda q: np.stack([(np.asarray(q)[..., 0] - mid[0]) / size + 0.5, 0.5 - (np.asarray(q)[..., 1] - mid[1]) / size], -1) * px; mm = px * 0.001 / size; u8 = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
    if b.who == 'gus':   # the arms of the frames, painted along the temples: plain skin runs on over them
        Y_, X_ = np.mgrid[0:px, 0:px]; e = [X(m['iris' + s]) for s in 'RL']; cx = (e[0][0] + e[1][0]) / 2; ey = (e[0][1] + e[1][1]) / 2; g = img.mean(-1); zone = (np.abs(X_ - cx) > 34 * mm) & (Y_ > ey - 32 * mm) & (Y_ < ey + 6 * mm)
        for s in 'RL': p, o, *_ = eye_loop(m, s); a = np.zeros((px, px), np.uint8); cv2.fillPoly(a, [np.int32(X(p + o * 0.0075))], 1); zone &= a == 0
        sk = np.median(g[ok & (np.abs(X_ - cx) > 20 * mm) & (np.abs(X_ - cx) < 45 * mm) & (Y_ > ey + 14 * mm) & (Y_ < ey + 26 * mm)]); k = cv2.dilate(((g < sk - 0.05) & zone & ok).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(3 * mm) | 1,) * 2)); ok = ok & ~((k > 0) & zone)
    # past its edge the colours run on
    d, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((lab.max() + 1, 2), int); ys, xs = np.nonzero(ok); at[lab[ys, xs]] = np.c_[ys, xs]; q = at[lab]; img = img[q[..., 0], q[..., 1]]
    def fill(mask, img, r=3): return cv2.inpaint(u8(img), mask.astype(np.uint8), r, cv2.INPAINT_TELEA).astype(np.float32) / 255
    def poly(p, grow=0.0):
        a = np.zeros((px, px), np.uint8); cv2.fillPoly(a, [np.int32(X(p) * 16)], 1, cv2.LINE_AA, 4); return cv2.dilate(a, np.ones((2 * int(round(grow)) + 1,) * 2, np.uint8)) if grow >= 0.5 else a
    if b.who == 'gus':
        img = no_glasses(img, m, X, mm, fill); plain = img; img = ginger_brows(img, m, X, mm)
        # and the same on the patches of his forehead that keep the body's own picture
        C = P[T].mean(1); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12; ey = (np.array(m['irisR'])[1] + np.array(m['irisL'])[1]) / 2; col = np.array([look(b.tex, b.uv[b.idx[j]].mean(0)[None])[0] for j in range(len(T))]); mine = np.zeros(len(T), bool); mine[R] = True
        ys, xs, p = texels(b, np.nonzero(~mine & (C[:, 1] > ey - 0.004) & (C[:, 1] < ey + 0.046) & (C[:, 2] > 0.06) & (C[:, 2] < 0.114) & (fn[:, 2] > 0.3) & (np.abs(C[:, 0] - mid[0]) < 0.068) & (col[:, 0] > col[:, 2] - 0.0))[0]); u = X(p[:, :2]) / px; c = b.tex[ys, xs]; a0, a1 = look(plain, u), look(img, u); g = np.median(a0.mean(1)); dark = np.clip((g - 0.07 - c.mean(1)) / 0.06, 0, 1)[:, None]; base = c * (1 - dark) + a0 * dark
        br = np.clip((a0 - a1).max(1) / 0.10, 0, 1)[:, None]; b.tex = b.tex.copy(); b.tex[ys, xs] = (base * (1 - br) + a1 * br).astype(np.float32)
    if b.who == 'boone':   # a red smear in the moustache over the lip
        c = m['mc']; Y_, X_ = np.mgrid[0:px, 0:px]; x = ((X_ + .5) / px - 0.5) * size + mid[0] - c[0]; y = (0.5 - (Y_ + .5) / px) * size + mid[1] - c[1]; line = np.interp(x, m['mouth'][:, 0] - c[0], m['mouth'][:, 1] - c[1])
        red = (np.abs(x) < 0.013) & (y > line + 0.0003) & (y < 0.0125) & (img[..., 0] > img[..., 1] * 1.6) & (img[..., 0] > 0.13); img = fill(cv2.dilate(red.astype(np.uint8), np.ones((3, 3), np.uint8)), img, 4)
    if b.who == 'rosa': img = whole_lip(img, m, X, mm, mid, size, px)
    for sd in 'RL':
        p, o, *_ = eye_loop(m, sd); up = np.arange(len(p)) >= NE; img = fill(poly(p + o * np.where(up, 0.0005, 0.0004)[:, None]), img, 3)
    return img, ok

def whole_lip(img, m, X, mm, mid, size, px):
    """Rosa: her lower lip up to the line of the upper, without the teeth painted between, and its smeared side after the good one"""
    from outlines import ROSA_LOWER
    c = m['mc']; low = c + np.array([(-27, 2.5), *ROSA_LOWER, (25.5, 3.0)]) / 1000; Y_, X_ = np.mgrid[0:px, 0:px]; x = ((X_ + .5) / px - 0.5) * size + mid[0]; y = (0.5 - (Y_ + .5) / px) * size + mid[1]; cx = c[0] - 0.0004
    top = np.interp(x, m['mouth'][:, 0], m['mouth'][:, 1]); lo = np.interp(x, low[:, 0], low[:, 1]); bot = c[1] - 0.0118 * np.sqrt(np.maximum(1 - ((x - cx) / 0.027) ** 2, 0)) - 0.001
    S = lambda a, x_, y_: cv2.remap(a.astype(np.float32), (((x_ - mid[0]) / size + 0.5) * px - 0.5).astype(np.float32), ((0.5 - (y_ - mid[1]) / size) * px - 0.5).astype(np.float32), cv2.INTER_LINEAR)
    t = np.clip((top - y) / np.maximum(top - bot, 1e-5), 0, 1); xs = cx + np.abs(x - cx); lx = np.interp(xs, low[:, 0], low[:, 1]); bx = c[1] - 0.0118 * np.sqrt(np.maximum(1 - ((xs - cx) / 0.027) ** 2, 0)) - 0.001   # the right side of the lip, stretched up to the line, for both sides
    src = S(img, xs, lx - 0.0008 + (bx - lx + 0.0008) * t); shade = 0.72 + 0.28 * smooth(0.0, 0.0022, top - y); w = smooth(0.0, 0.0004, top - y) * (1 - smooth(-0.0012, 0.0008, bot - y)) * (1 - smooth(0.021, 0.0245, np.abs(x - cx))); return mix(img, src * shade[..., None], w).astype(np.float32)

def no_glasses(img, m, X, mm, fill):
    """Gus: the skin without the frames that were painted on it"""
    h = img.shape[0]; Y_, X_ = np.mgrid[0:h, 0:h]; g = img.mean(-1); skin = cv2.GaussianBlur(cv2.medianBlur((np.clip(g, 0, 1) * 255).astype(np.uint8), 41).astype(np.float32) / 255, (0, 0), 6 * mm); dark = g < skin - 0.09
    e = [X(m['iris' + s]) for s in 'RL']; r = [np.hypot((X_ - c[0]) / 1.12, Y_ - c[1] - 3 * mm) / mm for c in e]; zone = ((np.minimum(*r) > 12.5) & (np.minimum(*r) < 30)) | ((np.abs(X_ - (e[0][0] + e[1][0]) / 2) < 14 * mm) & (np.abs(Y_ - e[0][1] + 6 * mm) < 13 * mm)); zone &= (Y_ > e[0][1] - 24 * mm) & (Y_ < e[0][1] + 27 * mm)
    for s in 'RL': p, o, *_ = eye_loop(m, s); a = np.zeros((h, h), np.uint8); cv2.fillPoly(a, [np.int32(X(p + o * 0.0062))], 1); zone &= a == 0
    k = cv2.dilate((dark & zone).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(3.6 * mm) | 1,) * 2)); k &= zone.astype(np.uint8); f = fill(k, img, 5); rng = np.random.default_rng(3); n = cv2.GaussianBlur(rng.normal(size=(h, h)).astype(np.float32), (0, 0), 1.0) * 0.022; w = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 1.2)
    f = mix(img, cv2.GaussianBlur(f, (0, 0), 1.0 * mm), np.clip(w * 1.6, 0, 1)); f = np.clip(f + (n * w)[..., None], 0, 1).astype(np.float32); g = f.mean(-1); sk = cv2.GaussianBlur(cv2.medianBlur((g * 255).astype(np.uint8), 31).astype(np.float32) / 255, (0, 0), 4 * mm); cx = (e[0][0] + e[1][0]) / 2
    spot_ = ((g < sk - 0.045) & (Y_ > e[0][1] - 27 * mm) & (Y_ < e[0][1] - 5 * mm) & (np.abs(X_ - cx) < 64 * mm)).astype(np.uint8); cnt, lab, st, _ = cv2.connectedComponentsWithStats(spot_, connectivity=8)
    for s in 'RL': p, o, *_ = eye_loop(m, s); a = np.zeros((h, h), np.uint8); cv2.fillPoly(a, [np.int32(X(p + o * 0.0072))], 1); spot_[a > 0] = 0
    small = np.isin(lab, [j for j in range(1, cnt) if st[j, 4] < 60 * mm * mm]) & (spot_ > 0); f = fill(cv2.dilate(small.astype(np.uint8), np.ones((5, 5), np.uint8)), f, 5); return f

def texels(b, tris, grow=2):
    """Every pixel of the body's picture that belongs to some triangles, and where on the body it is"""
    n = b.tex.shape[0]; uv = b.uv[b.idx[tris]] * n; ids, bc, _ = raster(uv.reshape(-1, 2), np.zeros(len(tris) * 3), np.arange(len(tris) * 3).reshape(-1, 3), n, n); ok = ids >= 0
    d, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((lab.max() + 1, 2), int); ys, xs = np.nonzero(ok); at[lab[ys, xs]] = np.c_[ys, xs]; own = np.zeros((n, n), np.uint8); rest = np.setdiff1d(np.arange(len(b.idx)), tris)
    for t in np.int32(np.round(b.uv[b.idx[rest]] * n * 16 - 8)): cv2.fillConvexPoly(own, t, 1, cv2.LINE_8, 4)
    ys, xs = np.nonzero((d <= grow) & ((own == 0) | ok)); q = at[lab[ys, xs]]; i = ids[q[:, 0], q[:, 1]]; return ys, xs, (b.pos[b.idx[tris[i]]] * bc[q[:, 0], q[:, 1]][..., None]).sum(1)

def ginger_beard(b):
    """Gus: under his chin the beard was painted grey, and down his neck. Ginger to the edge of the jaw, and skin below it"""
    C = b.pos[b.idx].mean(1); ys, xs, p = texels(b, np.nonzero((C[:, 1] > 1.44) & (C[:, 1] < 1.70) & (np.abs(C[:, 0]) < 0.12) & (C[:, 2] > -0.03))[0]); c = b.tex[ys, xs]; lum = c.mean(1); grey = np.clip(1 - (c[:, 0] - c[:, 2] - 0.02) / 0.30, 0, 1) * np.clip((lum - 0.18) / 0.12, 0, 1)
    k = smooth(1.534, 1.552, p[:, 1] + 0.25 * (p[:, 2] - 0.07))[:, None]; hair = np.array([0.60, 0.335, 0.165]) * (0.45 + 0.95 * lum)[:, None]; skin = np.array([0.90, 0.62, 0.53]) * (0.62 + 0.52 * lum)[:, None]; w = np.clip(grey * 1.5, 0, 1)[:, None] * (c[:, 2] < 0.95 * c[:, 0] + 0.03)[:, None]
    b.tex = b.tex.copy(); b.tex[ys, xs] = (c * (1 - w) + (hair * k + skin * (1 - k)) * w).astype(np.float32)

def ginger_brows(img, m, X, mm):
    """Gus: a pair of eyebrows like his beard, just over the glasses (the painted frames had taken their place)"""
    h = img.shape[0]; k = 4; rng = np.random.default_rng(12); e = [X(m['iris' + s]) for s in 'RL']; cx, ey = (e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2; a = np.zeros((h * k, h * k), np.float32); bed = np.zeros_like(a)
    mid_ = lambda u: np.interp(u, [0, 0.3, 0.62, 1], [21.4, 24.0, 25.0, 20.4]); half = lambda u: np.interp(u, [0, 0.1, 0.5, 0.8, 1], [1.7, 2.9, 2.6, 1.7, 0.5])
    for sd in (-1, 1):
        us = np.linspace(0, 1, 40); P = lambda x, y: [(cx + sd * x * mm) * k * 16, (ey - y * mm) * k * 16]; ring = [P(10.5 + 38 * u, mid_(u) + half(u)) for u in us] + [P(10.5 + 38 * u, mid_(u) - half(u)) for u in us[::-1]]; cv2.fillPoly(bed, [np.int32(ring)], 1.0, cv2.LINE_AA, 4)
        for _ in range(1500):
            u = rng.random(); x = 10.5 + 37 * u; v = np.clip(rng.normal() * 0.6, -1.25, 1.1); y0 = mid_(u) + v * half(u); an = np.interp(u, [0, 0.25, 0.7, 1], [1.2, 0.6, 0.05, -0.5]) - 0.25 * v + rng.normal() * 0.14; ln = rng.uniform(2.6, 4.8) * (1 - 0.3 * u)
            p = [np.array([cx + sd * (x + ln * t * np.cos(an)) * mm, ey - (y0 + ln * t * np.sin(an - 0.35 * t)) * mm]) * k for t in (0, 0.5, 1)]; cv2.polylines(a, [np.int32(np.array(p) * 16)], False, float(rng.uniform(0.6, 1)), max(1, int(round(0.36 * mm * k))), cv2.LINE_AA, 4)
    a = cv2.resize(cv2.GaussianBlur(a, (0, 0), 0.9), (h, h), interpolation=cv2.INTER_AREA); bed = cv2.resize(cv2.GaussianBlur(bed, (0, 0), 0.9 * mm * k), (h, h), interpolation=cv2.INTER_AREA); a = np.clip(a * 0.7 + bed * 0.62, 0, 0.94)[..., None]
    col = np.array([0.37, 0.205, 0.085], np.float32) * (1 + 0.2 * cv2.GaussianBlur(rng.normal(size=(h, h)).astype(np.float32), (0, 0), 1.0))[..., None]; return (img * (1 - a) + col * a).astype(np.float32)

def white_collar(b):
    """Whitlock: his stand-up collar was painted the colour of his neck. White, like the rest of his shirt, from its rim down"""
    T = b.pos[b.idx]; C = T.mean(1); r = np.hypot(C[:, 0] - 0.003, C[:, 2] + 0.013); an = np.abs(np.degrees(np.arctan2(C[:, 0] - 0.003, C[:, 2] + 0.013))); fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    rim = np.interp(an, [0, 20, 30, 42, 57, 72, 90, 110, 130, 180], [1.598, 1.6, 1.607, 1.6125, 1.6175, 1.6235, 1.63, 1.6355, 1.6405, 1.6435]); low = np.where(an < 16, 1.5625, 1.535)
    on = (C[:, 1] < rim) & (C[:, 1] > low) & (r > 0.045) & (r < 0.112) & (fn[:, 1] > -0.75); n = b.tex.shape[0]; m = np.zeros((n, n), np.uint8)
    for t in np.int32(np.round(b.uv[b.idx[on]] * n * 16 - 8)): cv2.fillConvexPoly(m, t, 1, cv2.LINE_8, 4)
    m = cv2.dilate(m, np.ones((3, 3), np.uint8)); x = b.tex; lum = x.mean(-1); skin = np.clip((x[..., 0] - x[..., 2] - 0.07) / 0.1, 0, 1) * np.clip((lum - 0.32) / 0.12, 0, 1); w = cv2.GaussianBlur((m * skin).astype(np.float32), (0, 0), 0.8)[..., None]
    soft = cv2.GaussianBlur(lum, (0, 0), 14); b.tex = (x * (1 - w) + np.array([0.90, 0.90, 0.885]) * np.clip(1 + 1.6 * (lum - soft) / np.maximum(soft, 0.2), 0.8, 1.1)[..., None] * w).astype(np.float32)

def parts_picture(b, f, face, w=512, h=256):
    who = b.who; rim_, mid_, white, tooth = (np.array(c, float) / 255 for c in EYES_ARE[who]); rng = np.random.default_rng(7 + b.i); m = f['m']; mid, size = f['win']; px = face.shape[0]
    S = lambda q: look(face, np.stack([(q[..., 0] - mid[0]) / size + 0.5, 0.5 - (q[..., 1] - mid[1]) / size], -1)); skin = np.median(S(m['lm'][[50, 280, 205, 425], :2]), 0); out = np.broadcast_to(skin, (h, w, 3)).copy().astype(np.float32)
    def box(n): x0, y0, x1, y1 = SPOT[n]; X0, X1, Y0, Y1 = int(x0 * w), int(round(x1 * w)), int(y0 * h), int(round(y1 * h)); V, U = np.mgrid[0:Y1 - Y0, 0:X1 - X0]; return slice(Y0, Y1), slice(X0, X1), np.clip(((U + .5) / (X1 - X0) - 0.02) / 0.96, 0, 1), np.clip(((V + .5) / (Y1 - Y0) - 0.04) / 0.92, 0, 1)
    # ---- an eye, unrolled from the middle of the iris
    ys, xs, U, V = box('eye'); r = np.hypot(U - 0.5, V - 0.5) * 2; th = np.arctan2(0.5 - V, U - 0.5); e = f['E']['R']; ri = e['r'] / e['R']; a = np.interp(r, [0, 0.27, 0.47, 0.64, 0.72, 0.84, 0.93, 1.0, 1.5], np.array([0, 0.40 * ri, 0.72 * ri, 0.97 * ri, 1.12 * ri, 0.62, 0.95, 1.3, 1.6])); q = a / ri
    k = np.arange(1, 46); ph = rng.uniform(0, 2 * np.pi, (2, 45)); am = rng.normal(size=(2, 45)) / np.sqrt(k + 6); fib = sum(am[0, j] * np.cos(k[j] * th + ph[0, j] + 2.2 * q * np.sin(3 * th)) for j in range(45)); fib = fib / fib.std(); fi2 = sum(am[1, j] * np.cos(k[j] * th + ph[1, j]) for j in range(45)); fi2 /= fi2.std()
    pr = 0.37; body = smooth(pr, pr + 0.13, q) * (1 - smooth(0.62 + 0.05 * fi2, 0.97, q)); ir = mix(np.broadcast_to(rim_, (*q.shape, 3)), mid_, np.clip(body * (0.8 + 0.22 * fib), 0, 1.15)); ir = ir * (1 + 0.10 * fib * smooth(pr, 0.6, q))[..., None] * (1 - 0.55 * smooth(0.86, 1.0, q))[..., None]; ir = ir * (1 + 0.30 * np.clip(-np.sin(th), -0.4, 1) * smooth(0.3, 0.7, q))[..., None]
    wh = np.broadcast_to(white, (*q.shape, 3)) * (1 - 0.10 * smooth(1.6, 3.4, q))[..., None]; pink = np.array([0.80, 0.52, 0.47]); wh = mix(wh, pink, 0.34 * smooth(1.7, 3.6, q) * np.abs(np.cos(th)) ** 1.5); wh = wh * (1 - 0.24 * smooth(0.15, 0.85, np.sin(th) * np.minimum(q, 2.2) / 1.7))[..., None]
    wh = wh * {'wade': 0.80, 'cole': 0.80, 'rosa': 0.82}.get(who, 0.90); eye = mix(ir, wh, smooth(0.95, 1.10, q)); eye = mix(eye, np.array([0.012, 0.010, 0.010]), 1 - smooth(pr - 0.035, pr + 0.035, q)); out[ys, xs] = eye
    # ---- teeth
    for n, wd, gl in (('upteeth', [8.4, 6.6, 7.4, 6.8, 6.8, 9], 0.80), ('loteeth', [5.4, 5.9, 6.7, 6.9, 7.0, 9], 0.66)):
        ys, xs, U, V = box(n); x = (U - 0.5) * 72; ed = np.r_[0, np.cumsum(wd)]; ax = np.abs(x); j = np.clip(np.searchsorted(ed, ax, 'right') - 1, 0, 5); wj = np.array(wd)[j]; t = (ax - ed[j]) / wj; upp = n == 'upteeth'; v = V if upp else 1 - V; gap = np.minimum(t, 1 - t) * wj
        gum = np.array([0.62, 0.30, 0.28]) * (0.8 + 0.3 * V[..., None]); col = np.broadcast_to(tooth, (*x.shape, 3)) * (0.94 + 0.06 * np.array([1, .92, .84, .98, .9, .86])[j])[..., None]; col = col * (1 - 0.42 * np.exp(-(gap / 0.42) ** 2) )[..., None] * (0.84 + 0.16 * smooth(0.3, 0.7, v))[..., None]; notch = np.exp(-((1 - v) / 0.06) ** 2) * (1 - smooth(0.0, 0.26, gap / wj)); col = col * (1 - 0.75 * notch)[..., None]
        ga = 0.30 + 0.07 * (np.abs(2 * t - 1) ** 2); out[ys, xs] = mix(gum, col, smooth(ga - 0.03, ga + 0.03, v)) * (0.6 + 0.4 * smooth(0, 0.25, v))[..., None] * (gl * (1 - 0.72 * smooth(7, 31, ax)))[..., None]
    # ---- inside the lips, from what is painted just above and below the line
    for n, s in (('uplip', 1), ('lolip', -1)):
        ys, xs, U, V = box(n); x = f['xm'] + (U - 0.5) * 2 * f['hw'] * 0.86; y = np.interp(x, f['ln'][:, 0], f['ln'][:, 1]); c = np.mean([S(np.stack([x, y + s * d], -1)) for d in (0.0014, 0.0022, 0.003)], 0); wet = c * np.array([0.92, 0.70, 0.68]); inn = np.array([0.42, 0.14, 0.13]) * (0.55 + 0.6 * skin.mean()); out[ys, xs] = mix(mix(c * 0.86, wet, smooth(0, 0.35, V)), inn, smooth(0.3, 0.95, V))
    # ---- the skin of the upper lids, hidden in the fold until they shut; the edges of both lids
    for sd in 'RL':
        p, o, sn, up, t = eye_loop(m, sd); U1 = np.r_[[0], np.nonzero(up)[0][::-1], [NE - 1]]; bd = 0.0031 * (0.6 + 0.4 * sn); edge = np.array([p[j] + o[j] * (bd[j] if up[j] else 0.0024) for j in U1]); col = np.mean([S(edge + o[U1] * d) for d in (0.0, 0.0008, 0.0016)], 0); warm = 0.12 if who in ('nell', 'ida', 'rosa') else 0.62; col = mix(col, skin * 0.86, warm); col = cv2.GaussianBlur(col[None].astype(np.float32), (0, 0), 1.2, borderType=cv2.BORDER_REPLICATE)[0]
        ys, xs, U, V = box('lid' + sd); c = np.stack([np.interp(U, t[U1], col[:, k_]) for k_ in range(3)], -1); out[ys, xs] = c * (1 - 0.13 * np.exp(-(V / 0.13) ** 2) + 0.05 * np.sin(np.pi * V))[..., None]
        ys, xs, U, V = box('rim' + sd); lo = np.arange(NE); cu = S(p[U1] + o[U1] * 0.0006); cl = S(p[lo] + o[lo] * 0.0008); a_ = np.stack([np.interp(U, t[U1], cu[:, k_]) for k_ in range(3)], -1) * 0.55; b_ = mix(np.stack([np.interp(U, t[lo], cl[:, k_]) for k_ in range(3)], -1), np.array([0.78, 0.47, 0.42]) * (0.35 + 0.75 * skin.mean()), 0.45); out[ys, xs] = mix(a_, b_, (V > 0.5).astype(float))
    ys, xs, U, V = box('tongue'); out[ys, xs] = np.array([0.66, 0.31, 0.30]) * (0.78 + 0.22 * np.sin(np.pi * U) - 0.20 * np.exp(-((U - 0.5) / 0.05) ** 2) * smooth(0, 0.3, V) + 0.05 * rng.normal(size=U.shape))[..., None]
    for n, c in (('dark', (0.075, 0.016, 0.016)), ('frame', (0.085, 0.045, 0.040)), ('gum', (0.55, 0.25, 0.23)), ('lash', (0.05, 0.035, 0.03))): ys, xs, U, V = box(n); out[ys, xs] = c
    return np.clip(out, 0, 1)
