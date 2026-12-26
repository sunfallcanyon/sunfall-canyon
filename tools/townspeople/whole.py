"""A whole body: its face opened, its hands changed, its joints and weights in the game's order"""
import sys
from picture import *
from shapes import shapes
from hands import *
from skin import hand_picture
BONES = ['pelvis', 'torso', 'head', 'shL', 'elL', 'handL', 'shR', 'elR', 'handR', 'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR', 'chest', 'skull', 'clavL', 'clavR', 'toeL', 'toeR', 'eyeL', 'eyeR'] + ['L' + f for f in FING] + ['R' + f for f in FING] + [f's{a}{k}' for a in 'UL' for k in range(8)]
TO = dict(Hips='pelvis', Spine02='torso', Spine01='torso', Spine='chest', neck='head', Head='skull', head_end='skull', headfront='skull', LeftShoulder='clavL', RightShoulder='clavR', LeftArm='shL', LeftForeArm='elL', LeftHand='handL', RightArm='shR', RightForeArm='elR', RightHand='handR', LeftUpLeg='hipL', LeftLeg='kneeL', LeftFoot='ankleL', LeftToeBase='toeL', RightUpLeg='hipR', RightLeg='kneeR', RightFoot='ankleR', RightToeBase='toeR')
B_ = {n: i for i, n in enumerate(BONES)}; SKIRT = ('nell', 'rosa', 'ida')
def whole(i):
    b = load(i); M, f = build(b)
    if b.who == 'whitlock': white_collar(b)
    if b.who == 'gus': ginger_beard(b)
    T = b.weld[b.idx]; n = T.max() + 1; P = np.zeros((n, 3)); P[b.weld] = b.pos; W0 = np.zeros((n, 24)); W0[b.weld] = b.w; G = np.zeros((n, len(BONES)))
    for k, nm in enumerate(b.names): G[:, B_[TO[nm]]] += W0[:, k]
    # what sits on the skull goes with the skull alone, hats and all
    Hd = b.J['Head']; r = P - Hd; hat = (r[:, 1] >= -0.0) & (np.linalg.norm(r, axis=1) < 0.36); G[hat] = 0; G[hat, B_['skull']] = 1
    if b.who in SKIRT: G = skirt(b, P, G)
    W = np.zeros((len(M.P), len(BONES))); mode = np.array(M.mode); k = f['old']; W[:k] = G[f['oldid']]; W[k:, B_['skull']] = 1
    for s, nm in (('ballR', 'eyeR'), ('ballL', 'eyeL')): W[mode == s] = 0; W[mode == s, B_[nm]] = 1
    tp = template(); info = {}
    for sd, e, h, g in (('Left', 'elL', 'handL', 'L' + FING[0]), ('Right', 'elR', 'handR', 'R' + FING[0])): W, info[sd] = fit(M, W, b, sd, tp, (B_[e], B_[h], B_[g]))
    a, _ = face_picture(b, f); p = parts_picture(b, f, a); hp = hand_picture(b, tp, [info[s]['ring'] for s in info] if b.who in BARE else []); return b, M, f, W, tp, info, (a, p, hp)
def boots(b, P):
    """Which points are boots, by where they are and what colour they are: under the hem, and not the dress's own"""
    T = b.weld; n = len(P); col = np.zeros((n, 3)); cnt = np.zeros(n); np.add.at(col, T, look(b.tex, b.uv)[:, :3]); np.add.at(cnt, T, 1); col /= np.maximum(cnt, 1)[:, None]; y = P[:, 1]
    dress = np.median(col[(y > 0.4) & (y < 0.65) & (P[:, 2] < 0)], 0); boot = np.median(col[y < 0.06], 0); off = lambda c: np.linalg.norm(col / (np.linalg.norm(col, axis=1, keepdims=True) + 0.02) - c / (np.linalg.norm(c) + 0.02), axis=1) + 0.6 * np.linalg.norm(col - c, axis=1)
    return (y < 0.15) | ((y < 0.2) & (off(boot) < off(dress)))
def hang(b, P, G, y, n=8, wide=0.3):
    """How far out the skirt stands at a height, in n directions from the front round by the right (as the game sees it)"""
    T = b.weld[b.idx]; Q = P @ F_; arm = G[:, [B_[k] for k in ('shL', 'elL', 'handL', 'shR', 'elR', 'handR')]].sum(1); q = []
    for a, d in ((0, 1), (1, 2), (2, 0)): A, C = Q[T[:, a]], Q[T[:, d]]; m = ((A[:, 1] - y) * (C[:, 1] - y) < 0) & (arm[T[:, a]] < 0.2) & (arm[T[:, d]] < 0.2); k = ((y - A[m, 1]) / (C[m, 1] - A[m, 1]))[:, None]; q.append(A[m] + (C[m] - A[m]) * k)
    q = np.concatenate(q); th = np.arctan2(q[:, 0], -q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); return [float(np.percentile(r[np.abs(np.angle(np.exp(1j * (th - a)))) < wide], 90)) for a in np.arange(n) * 2 * np.pi / n]
SKY = (0.98, 0.56, 0.24)   # where a skirt starts to hang free, its joints at the knee, and near the hem
def skirt(b, P, G):
    """A long skirt hangs from joints of its own: eight all the way round at the waist, eight more at the knee"""
    legs = [B_[n] for n in ('hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR', 'toeL', 'toeR')]; d = ~boots(b, P); G = G.copy(); Q = P @ F_; y = P[:, 1]
    g = G[:, legs].sum(1) + G[:, 0]; k = np.arctan2(Q[:, 0], -Q[:, 2]) / (np.pi / 4) % 8; i0 = np.floor(k).astype(int) % 8; f = k - np.floor(k); f = f * f * (3 - 2 * f); i1 = (i0 + 1) % 8; free = 1 - smooth(SKY[0] - 0.13, SKY[0], y); low = 1 - smooth(SKY[1] - 0.09, SKY[1] + 0.09, y); r = np.nonzero(d)[0]
    G[np.ix_(r, legs)] = 0; G[r, 0] = (g * (1 - free))[r]
    for i, w in ((i0, 1 - f), (i1, f)): np.add.at(G, (r, B_['sU0'] + i[r]), (g * free * (1 - low) * w)[r]); np.add.at(G, (r, B_['sL0'] + i[r]), (g * free * low * w)[r])
    b.skirt = [[round(float(v), 4) for v in hang(b, P, G, h)] for h in SKY]; return G
