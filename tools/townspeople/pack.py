"""All nine bodies packed for the page: python tools/townspeople/pack.py build/townspeople [picture quality]"""
import sys, base64, zlib, io
from whole import *
from concurrent.futures import ProcessPoolExecutor
from shapes import NAMES_
BITS, UVQ = 65535, 8191
def eul(M):   # three.js Euler XYZ out of a rotation
    y = np.arcsin(np.clip(M[0, 2], -1, 1)); return [np.arctan2(-M[1, 2], M[2, 2]), y, np.arctan2(-M[0, 1], M[0, 0])] if abs(M[0, 2]) < 0.9999999 else [np.arctan2(M[2, 1], M[1, 1]), y, 0.0]
r4 = lambda v: [round(float(x), 4) + 0.0 for x in np.atleast_1d(v)]; ln_ = lambda v: float(np.linalg.norm(v))
def aim_e(d): d = d / np.linalg.norm(d); return [np.arctan2(-d[2], -d[1]), 0.0, np.arcsin(np.clip(d[0], -1, 1))]
def rig(b, f, info):
    J = {k: F_ @ v for k, v in b.J.items()}; hips = J['Hips']; W_ = {s: F_ @ info[s]['wrist'] for s in ('Left', 'Right')}; tors = J['Spine02']
    def arm(p): sh, el, hd = J[p + 'Arm'], J[p + 'ForeArm'], W_[p]; a = aim_e(el - sh); RS = Rx(a[0]) @ Rz(a[2]); return dict(at=r4(sh - tors), upper=r4(ln_(el - sh))[0], fore=r4(ln_(hd - el))[0], bindSh=r4(a), bindEl=r4(aim_e(RS.T @ (hd - el))), clav=r4(J[p + 'Shoulder'] - tors))
    def leg(p): hp, kn, an = J[p + 'UpLeg'], J[p + 'Leg'], J[p + 'Foot']; a = aim_e(kn - hp); RH = Rx(a[0]) @ Rz(a[2]); k = aim_e(RH.T @ (an - kn)); RK = Rx(k[0]) @ Rz(k[2]); return dict(at=r4(hp - hips), thigh=r4(ln_(kn - hp))[0], shin=r4(ln_(an - kn))[0], bindHip=r4(a), bindKnee=r4(k), bindAnk=r4(eul((RH @ RK).T)), toe=r4(J[p + 'ToeBase'] - an))
    E = {s: F_ @ f['E'][s]['c'] for s in 'LR'}; z = np.array([0, 1, 1.0]); return dict(hipY=r4(hips[1])[0], torso=r4((tors - hips) * z), head=r4((J['neck'] - tors) * z), skull=r4(J['Head'] - np.array([0, J['neck'][1], J['neck'][2]])), chest=r4(J['Spine'] - tors), arms=[arm('Left'), arm('Right')], legs=[leg('Left'), leg('Right')], eyes=[r4(E['L'] - J['Head']), r4(E['R'] - J['Head'])], hand=SIZE[b.who], **(dict(skirt=dict(y=list(SKY), out=b.skirt)) if hasattr(b, 'skirt') else {}), mouth=r4(F_ @ np.array([*f['m']['mc'], np.polyval(f['zf'], 0)]) - J['Head']))
def order(T, nv, keep=24):
    """Triangles so that neighbours come one after another (good for the packing and for drawing)"""
    adj = [[] for _ in range(nv)]
    for t, a in enumerate(T): [adj[v].append(t) for v in a]
    done = np.zeros(len(T), bool); left = [len(a) for a in adj]; age = {}; out = []; clock = 0; nxt = 0; cand = []
    while len(out) < len(T):
        best, bs = -1, -1
        for t in cand:
            if not done[t]:
                s = sum((1.0 if clock - age.get(v, -999) < keep else 0) + 0.35 / left[v] for v in T[t])
                if s > bs: best, bs = t, s
        if best < 0:
            while done[nxt]: nxt += 1
            best = nxt
        done[best] = True; out.append(best)
        for v in T[best]: left[v] -= 1; age[v] = clock; clock += 1
        cand = [t for v in sorted(age, key=age.get)[-16:] for t in adj[v] if not done[t]]
        if len(age) > 64: age = {v: a for v, a in age.items() if clock - a < 64}
    return np.array(out)
zz = lambda v: ((v << 1) ^ (v >> 31)).astype(np.int64)
def two(v): v = np.asarray(v, np.int64); assert v.min() >= 0 and v.max() < 65536, (v.min(), v.max()); return [(v & 255).astype(np.uint8).tobytes(), (v >> 8).astype(np.uint8).tobytes()]
def fresh(v):   # numbers that mostly count up: how far below the next new one
    mx = np.maximum.accumulate(np.r_[-1, v])[:-1]; return two(mx + 1 - v)
def pack(i):
    b, M, f, W, tp, info, pics = whole(i); P = np.array(M.P) @ F_; T = np.array(M.T); nrm = normals(np.array(M.P), T, np.arange(len(P))); O = shapes(b, M, f, nrm); O = {k: np.concatenate([v, np.zeros((len(P) - len(v), 3))]) @ F_ for k, v in O.items()}
    moved = np.zeros(len(P), bool)
    for v in O.values(): moved |= np.abs(v).max(1) > 4e-5
    pt, uv, idx = corners(M); face = moved[pt[idx]].any(1)
    # the face that moves first, then the rest
    o1, o2 = np.nonzero(face)[0], np.nonzero(~face)[0]; o = np.r_[o1[order(idx[o1], len(pt))], o2[order(idx[o2], len(pt))]]; idx = idx[o]; seen = np.full(len(pt), -1); q = idx.reshape(-1); _, first = np.unique(q, return_index=True); vo = q[np.sort(first)]; seen[vo] = np.arange(len(vo)); idx = seen[idx]; pt, uv = pt[vo], uv[vo]
    _, first = np.unique(pt, return_index=True); po = pt[np.sort(first)]; new = np.full(len(P), -1); new[po] = np.arange(len(po)); pt = new[pt]; P, W, G = P[po], W[po], np.array(M.gloss)[po]; O = {k: v[po] for k, v in O.items()}; parts = []
    lo = P.min(0); ext = np.ptp(P, 0); Q = np.round((P - lo) / ext * BITS).astype(np.int64); [parts.extend(two(zz(((np.diff(np.r_[0, Q[:, k]]) + 32768) & 0xffff) - 32768))) for k in range(3)]
    parts += fresh(pt); U = np.round(np.clip(uv, 0, 1) * UVQ).astype(np.int64); [parts.extend(two(zz(np.diff(np.r_[0, U[:, k]])))) for k in range(2)]; parts += fresh(idx.reshape(-1))
    top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); lost = float((1 - w.sum(1)).max()); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); top[w == 0] = 0; [parts.append(top[:, k].astype(np.uint8).tobytes()) for k in range(4)]; [parts.append(w[:, k].astype(np.uint8).tobytes()) for k in range(3)]; parts.append(np.round(G * 255).astype(np.uint8).tobytes()); sh = []
    for k in NAMES_:
        v = O[k]; m = np.nonzero(np.abs(v).max(1) > 4e-5)[0]; s = float(np.abs(v[m]).max()) / 127; q = np.round(v[m] / s).astype(int); parts += two(np.diff(np.r_[0, m])); [parts.append((q[:, c] & 255).astype(np.uint8).tobytes()) for c in range(3)]; sh.append([len(m), round(s * 1e6, 3)])
    a, p, hp = pics; im = Image.fromarray((np.clip(atlas(b, a, p, hp, M), 0, 1) * 255 + 0.5).astype(np.uint8)); bio = io.BytesIO(); im.save(bio, 'WEBP', quality=int(sys.argv[2]) if len(sys.argv) > 2 else 82, method=6)
    head = dict(np=len(P), nv=len(pt), nt=len(idx), nf=int(face.sum()), lo=[round(float(x), 6) for x in lo], ext=[round(float(x), 6) for x in ext], shapes=sh, R=rig(b, f, info)); return head, b''.join(parts), bio.getvalue(), (b.who, len(P), len(pt), len(idx), int(face.sum()), 'weight lost', round(lost, 3), 'bytes', sum(map(len, parts)), 'picture', len(bio.getvalue()))
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(pack, range(9)))
    for r in R: print(*r[3])
    tp = template(); joints = [[r4(p), [round(float(x), 5) for x in m.T.reshape(-1)]] for p, m in tp['J']]   # where each finger joint of the left hand sits, and how it is turned (columns)
    raw = b''.join(r[1] for r in R); z = zlib.compress(raw, 9); H = dict(v=2, q=BITS, uvq=UVQ, names=NAMES_, bones=BONES, fingers=joints, bodies=[r[0] for r in R]); open(out + '/folk-head.json', 'w').write(json.dumps(H, separators=(',', ':'))); open(out + '/folk-data.b64', 'w').write(base64.b64encode(z).decode()); open(out + '/folk-tex.json', 'w').write(json.dumps(['data:image/webp;base64,' + base64.b64encode(r[2]).decode() for r in R], separators=(',', ':')))
    print('meshes', len(raw), 'zlib', len(z), 'base64', len(z) * 4 // 3, 'pictures', sum(len(r[2]) for r in R) * 4 // 3, 'header', len(json.dumps(H)))
