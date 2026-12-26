"""What a face can do: for every shape how far each of its points moves when it is fully made. The game adds them together"""
from face import *
NAMES_ = ['jaw', 'blinkL', 'blinkR', 'wide', 'squint', 'browL', 'browR', 'sad', 'frown', 'smileL', 'smileR', 'down', 'oo', 'ee', 'mm', 'ff', 'up', 'lo', 'tongue']
BROW = {'R': ([70, 63, 105, 66, 107], [46, 53, 52, 65, 55]), 'L': ([300, 293, 334, 296, 336], [276, 283, 282, 295, 285])}   # outer end first
JAW = 0.157   # how far the jaw drops at 1, in radians
def gauss(d, s): return np.exp(-(d / s) ** 2)

def shapes(b, M, f, nrm):
    """name -> (points, 3). nrm: the skin's normals, for sliding along it"""
    P = np.array(M.P); ev = np.array(M.ev); side = np.array(M.side); mode = np.array(M.mode); n = len(P); L = f['m']['lm']; O = {k: np.zeros((n, 3)) for k in NAMES_}; xm, hw, ln = f['xm'], f['hw'], f['ln']; mm = 0.001
    skin = mode == 'skin'; lips = mode == 'lipin'; bag = mode == 'bag'; face_ = skin | lips
    x, y, z = ev[:, 0], ev[:, 1], P[:, 2]; u = (x - xm) / hw; au = np.abs(u); v = y - np.interp(x, ln[:, 0], ln[:, 1]); ab = (v > 0) | (side > 0); ab &= ~(side < 0); zl = np.polyval(f['zf'], 0); near = z > zl - 0.075    # near: the front of the head, not the back of it or the hat
    N = nrm.copy(); N[:, 2] = np.maximum(N[:, 2], 0.45)
    def slide(name, dx, dy, dz=0.0, sel=face_):
        """Along the skin, and dz out of it"""
        k = sel & near; dx, dy, dz = (np.broadcast_to(q, n) for q in (dx, dy, dz)); s = -(N[:, 0] * dx + N[:, 1] * dy) / N[:, 2] * skin; lim = 1.15 * np.hypot(dx, dy); s = np.clip(s, -lim * 0.8, lim); O[name][k] += np.stack([dx, dy, dz + s], -1)[k]
    # ---- the jaw, turning about a point in front of the ears. The upper lip stays, the lower goes with it, the corners half way
    eyey = (f['E']['R']['c'][1] + f['E']['L']['c'][1]) / 2; piv = np.array([xm, eyey - 0.026, zl - 0.095]); c0 = 0.42
    wl = c0 + (1 - c0) * np.maximum(1 - np.minimum(au, 1) ** 2.4, 0) ** 0.8; wu = c0 * np.minimum(au, 1) ** 3.2; mid_ = np.where(ab, wu * gauss(np.maximum(v, 0), 0.012), wl + (1 - wl) * smooth(0, 0.014, -v)); out = 1 - smooth(-0.020, 0.014, v); w = mid_ + (out - mid_) * smooth(0.95, 1.5, au); w[(side == 0) & (au > 0.98) & (np.abs(v) < 1e-6)] = c0
    chin = L[152]; zc = zl - 0.004; low = chin[1] + np.maximum(zc - z, 0) * 0.28 - y; fade = 1 - smooth(0.002, 0.042, low); beard = b.who == 'amos'
    if beard: fade = np.maximum(fade, smooth(zl - 0.062, zl - 0.022, z)); fade *= 1 - smooth(0.13, 0.20, chin[1] - y)
    w = np.where(face_, w * smooth(piv[2] + 0.004, piv[2] + 0.046, z) * fade * (np.abs(P[:, 0] - xm) < 0.11), 0); w[mode == 'jaw'] = 1; w[mode == 'tongue'] = 0.95; dep = np.clip((zl - z) / 0.036, 0, 1); w[bag] = np.where(side < 0, 1 - 0.45 * dep, np.where(side > 0, 0, c0))[bag]; f['jaww'] = w
    q = P - piv; c_, s_ = np.cos(JAW), np.sin(JAW); D = np.stack([np.zeros(n), q[:, 1] * (c_ - 1) - q[:, 2] * s_, q[:, 2] * (c_ - 1) + q[:, 1] * s_], -1); O['jaw'] += D * w[:, None]
    slide('jaw', -np.sign(u) * 1.6 * mm * smooth(0.4, 1, au) * gauss(np.maximum(au - 1, 0) * hw, 0.012) * gauss(v, 0.012), 0); slide('jaw', 0, np.where(ab, 0.9 * mm * np.maximum(1 - u ** 2, 0) * gauss(v, 0.009), 0))
    # ---- lips
    prof = np.maximum(1 - np.minimum(au, 1) ** 4, 0); prof2 = np.maximum(1 - np.minimum(au, 1) ** 2, 0); wide_ = gauss(np.maximum(au - 1, 0) * hw, 0.016)
    for s, nm in ((1, 'smileL'), (-1, 'smileR')):
        cx, cy = xm + s * hw, ln[-1 if s > 0 else 0, 1]; r = np.hypot(x - cx, (y - cy) * 1.1); k = smooth(-0.25, 1.0, u * s) * gauss(np.maximum(r - 0.004, 0) * (r > 0.004), 0.021) + 0.25 * smooth(-0.2, 1, u * s) * (au < 1) * gauss(v, 0.010); k = np.minimum(k, 1)
        slide(nm, s * 5.2 * mm * k, 4.8 * mm * k, -0.9 * mm * k); g = np.exp(-((x - cx - s * 0.009) / 0.016) ** 2 - ((y - cy - 0.024) / 0.014) ** 2); slide(nm, s * 0.6 * mm * g, 3.0 * mm * g, 2.6 * mm * g)
        slide('down', -s * 0.8 * mm * k, -4.6 * mm * k)
    grow = gauss(np.maximum(np.hypot((x - xm) / hw, v / 0.012) - 1, 0), 0.75)
    slide('oo', -0.37 * (x - xm) * grow, 0, 0); slide('oo', 0, np.where(ab, 0.5, -1.2) * mm * prof2 * gauss(v, 0.009), 6.0 * mm * (0.35 + 0.65 * prof2) * gauss(v, 0.013) * wide_)
    slide('ee', np.sign(u) * 4.6 * mm * smooth(0.1, 1, au) * gauss(np.maximum(au - 1, 0) * hw, 0.015) * gauss(v, 0.013), np.where(ab, 1.5, -3.2) * mm * prof * gauss(v, 0.010), -0.8 * mm * smooth(0.5, 1, au) * wide_ * gauss(v, 0.012))
    slide('mm', 0, -0.42 * np.clip(v, -0.008, 0.008) * prof * gauss(v, 0.012), -2.0 * mm * prof * gauss(v, 0.0034)); slide('mm', np.sign(u) * 0.8 * mm * smooth(0.3, 1, au) * wide_ * gauss(v, 0.01), 0)
    slide('ff', 0, np.where(ab, 2.0, 2.9) * mm * prof * gauss(v, 0.0085), np.where(ab, 0.2, -3.4) * mm * prof * gauss(v, 0.0065))
    slide('up', 0, np.where(ab, 4.0 * mm * prof * gauss(v, 0.012), 0), np.where(ab, 0.5 * mm * prof * gauss(v, 0.008), 0)); slide('lo', 0, np.where(ab, 0, -4.2 * mm * prof * gauss(v, 0.011)), np.where(ab, 0, 0.7 * mm * prof * gauss(v, 0.008)))
    for k in NAMES_[9:18]:   # what is inside the lips goes with their edge, less the deeper it lies
        O[k][lips, 2] *= 0.9
        for j, r_ in enumerate(f['bag'][2:]): O[k][r_] = O[k][f['bag'][1]] * (0.55, 0.2, 0.0)[j]
    # ---- the tongue's tip up to the teeth
    for j, (dy, dz) in enumerate(((7.2, 2.6), (7.4, 2.4), (6.6, 1.6), (4.4, .6), (1.8, 0), (0, 0))): O['tongue'][f['tongue'][j]] = np.array([0, dy, dz]) * mm
    # ---- brows, each from its outer to its inner end
    for sd, nm in (('R', 'browR'), ('L', 'browL')):
        c = (L[BROW[sd][0]] + L[BROW[sd][1]])[:, :2] / 2; s = 1 if sd == 'R' else -1; o = np.argsort(c[:, 0]); cx, cy = c[o, 0], c[o, 1]; by = np.interp(x, cx, cy); d = y - by; off = np.maximum(np.maximum(cx[0] - x, x - cx[-1]), 0); inn = np.clip((x - c[0, 0]) / (c[-1, 0] - c[0, 0]), 0, 1); g = np.where(d > 0, gauss(d, 0.0135), gauss(d, 0.0078)) * gauss(off, 0.008); f.setdefault('brow', {})[sd] = c
        slide(nm, 0, 6.2 * mm * g * (0.75 + 0.25 * np.sin(np.pi * inn))); slide('sad', s * 1.3 * mm * g * inn, (6.0 * inn ** 1.6 - 1.4 * (1 - inn)) * mm * g); slide('frown', s * 2.8 * mm * g * inn ** 1.5, -(4.2 * inn ** 1.2 + 0.6) * mm * g, 0.8 * mm * g * inn ** 3)
    # ---- the lids, over the eyeball
    for sd in 'RL':
        I = f['eye'][sd]; e = f['E'][sd]; up = I['up']; p = I['p']; nn = len(p); pair = (2 * (NE - 1) - np.arange(nn)) % nn; k = np.arange(nn); A = P; sn = np.sin(np.pi * I['t']); gap = np.where(up, p[:, 1] - p[pair, 1], p[pair, 1] - p[:, 1])
        off = lambda q3: q3[:, 2] - on_ball(e, q3); lift = np.maximum((off(A[I['E0']]) + off(A[I['E0'][pair]])) / 2, 0); lay = lambda q, extra=0.0: np.c_[q, on_ball(e, q) + lift + extra]
        xc = (p[:, 0] + p[pair, 0]) / 2; yc = np.where(up, p[pair, 1], p[:, 1]) + 0.16 * gap; shut = np.c_[xc, yc]; b1 = A[I['E1']][:, :2] - A[I['E0']][:, :2]; rimz = lambda q: e['c'][2] + np.sqrt(np.maximum((e['R'] - 0.0004) ** 2 - ((q - e['c'][:2]) ** 2).sum(1), 1e-6))
        def lids(name, m_up, m_lo, crease):
            """m_up, m_lo: how the two margins move (x, y); crease: how the fold's upper edge does"""
            mv = np.where(up[:, None], m_up, m_lo); q = p + mv; T0 = lay(q); O[name][I['E0']] += T0 - A[I['E0']]; r = A[I['rim']][:, :2] + mv; O[name][I['rim']] += np.c_[r, np.minimum(rimz(r), T0[:, 2] - 0.0006)] - A[I['rim']]
            top = A[I['E1']][:, :2] + np.where(up[:, None], crease, m_lo * 0.62); t1 = lay(top, 0.0003); base = A[I['E1']][:, 2] - lay(A[I['E1']][:, :2], 0.0003)[:, 2]; O[name][I['E1']] += np.c_[top, t1[:, 2] + base] - A[I['E1']]; F = I['fold']
            low_ = q + b1
            for j in range(1, len(F)): t_ = j / (len(F) - 1); qj = top * (1 - t_) + low_ * t_; zj = lay(qj, 0.0003)[:, 2] + base * (1 - t_); O[name][F[j][up]] += (np.c_[qj, zj] - A[F[j]])[up]
            q2 = np.where(up[:, None], crease * 0.45, m_lo * 0.30); O[name][I['E2']] += np.c_[q2, np.zeros(nn)]
        lids('blink' + sd, shut - p, shut - p, np.c_[np.zeros(nn), -0.7 * mm * sn]); lids('wide', np.c_[np.zeros(nn), 1.9 * mm * sn], np.c_[np.zeros(nn), -0.5 * mm * sn], np.c_[np.zeros(nn), 1.7 * mm * sn])
        sq = np.minimum(2.4 * mm, 0.27 * gap) * sn; lids('squint', np.c_[np.zeros(nn), -0.45 * sq], np.c_[np.zeros(nn), sq], np.c_[np.zeros(nn), -0.35 * sq]); own = np.zeros(n, bool); own[np.r_[I['E0'], I['rim'], np.concatenate(I['fold']), I['E2']]] = True
        c = (p[0] + p[NE - 1]) / 2; g = np.exp(-((x - c[0]) / 0.019) ** 2 - ((y - c[1] + 0.017) / 0.010) ** 2); slide('squint', 0, 2.3 * mm * g, 1.0 * mm * g, skin & ~own); O['squint'][I['E2'][~up]] += np.c_[np.zeros((~up).sum()), 0.9 * mm * sn[~up], np.zeros((~up).sum())]
    return O
