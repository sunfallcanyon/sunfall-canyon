# rig + skin weights for the decimated astronaut.
# Joints are measured on the source (unscaled, facing -Z, before the hip shift) and mapped into the game frame.
# Each vertex gets its two strongest bones from simple body-region rules with soft blends at every joint.
import sys, json, numpy as np
work = sys.argv[1]
cfg = json.load(open(work + '/src.json')); s = cfg['scale']; SH = 0.04 * s          # z shift that put the hips on z=0
buf = open(work + '/dec.bin', 'rb').read()
nv, nt = np.frombuffer(buf, '<u4', 2)
P = np.frombuffer(buf, '<f4', nv * 3, 8).reshape(-1, 3).astype(np.float64)
I = np.frombuffer(buf, '<u4', nt * 3, 8 + nv * 12).reshape(-1, 3)
U = P.copy(); U[:, 2] -= SH; U /= s                    # back to the measuring frame
X, Y, Z = np.abs(U[:, 0]), U[:, 1], U[:, 2]; sd = np.where(U[:, 0] >= 0, 1, -1)
ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
g = lambda v: [round(float(c), 5) for c in v]
toG = lambda p: np.array([p[0] * s, p[1] * s, p[2] * s + SH])
# ---- joints (measuring frame), right side (+X); the left mirrors
J = {
  'hip': (0.110, 0.840, -0.040), 'knee': (0.145, 0.500, -0.020), 'ankle': (0.190, 0.110, -0.010),
  'waist': (0.0, 1.020, -0.040), 'neck': (0.0, 1.575, -0.040),
  'sh': (0.235, 1.470, -0.012), 'el': (0.480, 1.462, -0.010), 'wr': (0.710, 1.461, -0.030),
}
JG = {k: toG(np.array(v)) for k, v in J.items()}
# ---- weights over 15 bones: 0 pelvis 1 torso 2 head | arms sd=-1: 3 sh 4 el 5 hand | sd=+1: 6 sh 7 el 8 hand | legs sd=-1: 9 hip 10 knee 11 ankle | sd=+1: 12 13 14
Wt = np.zeros((nv, 15))
arm = ss(0.195, 0.245, X) * ss(1.30, 1.375, Y) * (Y < 1.70)
up, fo, ha = 1 - ss(0.45, 0.51, X), ss(0.45, 0.51, X) * (1 - ss(0.69, 0.73, X)), ss(0.69, 0.73, X)
pack = (Z > 0.13) & (Y > 0.98)                      # the life-support pack rides the chest, rigidly
head = ss(1.575, 1.60, Y) * (Z < 0.11) * (X < 0.2)
y0 = 0.70 + 0.55 * np.clip(X - 0.03, 0, 0.2)
leg = (1 - ss(y0, y0 + 0.10, Y)) * (~pack)
th, kn = ss(0.47, 0.53, Y), ss(0.09, 0.15, Y)      # thigh vs shin, shin vs foot
tor = np.where(pack, 1.0, ss(1.00, 1.10, Y))
body = (1 - arm)
Wt[:, 2] = body * head
rest = body * (1 - head)
Wt[:, 1] = rest * (1 - leg) * tor
Wt[:, 0] = rest * (1 - leg) * (1 - tor)
L = rest * leg
for side, base_a, base_l in ((-1, 3, 9), (1, 6, 12)):
  m = sd == side
  Wt[m, base_a] = arm[m] * up[m]; Wt[m, base_a + 1] = arm[m] * fo[m]; Wt[m, base_a + 2] = arm[m] * ha[m]
  Wt[m, base_l] = L[m] * th[m]; Wt[m, base_l + 1] = L[m] * (1 - th[m]) * kn[m]; Wt[m, base_l + 2] = L[m] * (1 - th[m]) * (1 - kn[m])
# two strongest bones per vertex
o = np.argsort(-Wt, 1)[:, :2]; w2 = np.take_along_axis(Wt, o, 1); tot = w2.sum(1); tot[tot == 0] = 1; w2 /= tot[:, None]
print('verts', nv, 'tris', nt, '  max lost weight %.3f' % (1 - (np.take_along_axis(Wt, o, 1).sum(1) / Wt.sum(1))).max())
print('bone use', np.bincount(o[:, 0], minlength=15))
# ---- the rig: offsets along each bone's -Y in its own frame, plus the bind rotation that lines it up with the T-pose
def unit(v): return v / np.linalg.norm(v)
def eul_xz(d):   # Euler XYZ with y = 0: (0,-1,0) -> d.  Good for bones that hang down (legs)
  return np.array([np.arctan2(-d[2], -d[1]), 0.0, np.arcsin(np.clip(d[0], -1, 1))])
def eul_yz(d):   # Euler XYZ with x = 0: no twist about a bone held out sideways (arms in the T-pose)
  return np.array([0.0, np.arctan2(-d[2], d[0]) if abs(d[0]) > 1e-9 else 0.0, np.arccos(np.clip(-d[1], -1, 1))])
def R_of(e):
  a, b, c = e
  Rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
  Ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
  Rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
  return Rx @ Ry @ Rz
rig = {'hipY': float(JG['hip'][1]), 'torsoY': float(JG['waist'][1] - JG['hip'][1]), 'headY': float(JG['neck'][1] - JG['waist'][1]),
       'hipX': float(JG['hip'][0]), 'sh': g(JG['sh'] - JG['waist'])}
dU = JG['el'] - JG['sh']; dF = JG['wr'] - JG['el']
eS = eul_yz(unit(dU)); RS = R_of(eS); eE = eul_xz(RS.T @ unit(dF))
assert np.allclose(R_of(eS) @ [0, -1, 0], unit(dU), atol=1e-6)
rig['upper'] = float(np.linalg.norm(dU)); rig['fore'] = float(np.linalg.norm(dF)); rig['bindSh'] = g(eS); rig['bindEl'] = g(eE)
dT = JG['knee'] - JG['hip']; dS = JG['ankle'] - JG['knee']
eH = eul_xz(unit(dT)); RH = R_of(eH); eK = eul_xz(RH.T @ unit(dS))
assert np.allclose(R_of(eH) @ [0, -1, 0], unit(dT), atol=1e-6)
rig['thigh'] = float(np.linalg.norm(dT)); rig['shin'] = float(np.linalg.norm(dS)); rig['ankleY'] = float(JG['ankle'][1])
rig['bindHip'] = g(eH); rig['bindKnee'] = g(eK)
print(json.dumps(rig, indent=1))
json.dump(rig, open(work + '/rig.json', 'w'))
# per-vertex: bone a, bone b, weight of a (0..255)
SK = np.zeros((nv, 3), 'u1'); SK[:, 0] = o[:, 0]; SK[:, 1] = o[:, 1]; SK[:, 2] = np.round(w2[:, 0] * 255)
open(work + '/skin.bin', 'wb').write(SK.tobytes())
# a debug colour per vertex: a hue per bone, blended
pal = np.array([[0.9,0.2,0.2],[0.95,0.6,0.1],[0.95,0.95,0.2],[0.2,0.8,0.3],[0.2,0.6,0.9],[0.6,0.3,0.9],[0.2,0.8,0.3],[0.2,0.6,0.9],[0.6,0.3,0.9],[0.1,0.9,0.9],[0.9,0.3,0.7],[0.5,0.5,0.5],[0.1,0.9,0.9],[0.9,0.3,0.7],[0.5,0.5,0.5]])
C = (pal[o[:, 0]] * w2[:, :1] + pal[o[:, 1]] * w2[:, 1:2])
open(work + '/skincol.bin', 'wb').write(np.round(C * 255).astype('u1').tobytes())
