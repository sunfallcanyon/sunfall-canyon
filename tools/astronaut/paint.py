# a stand-in paint job for the untextured model: suit, visor, gloves, boots, neck ring, chest unit, pack,
# with ambient occlusion marched through a voxel copy of the surface. Writes paint.bin (RGB per vertex) and
# reorders the triangles so the visor's come last (vis.json holds where they start).
import sys, json, numpy as np
from collections import deque
work = sys.argv[1]
buf = open(work + '/dec.bin', 'rb').read()
nv, nt = [int(v) for v in np.frombuffer(buf, '<u4', 2)]
P = np.frombuffer(buf, '<f4', nv * 3, 8).reshape(-1, 3).astype(np.float64)
T = np.frombuffer(buf, '<u4', nt * 3, 8 + nv * 12).reshape(-1, 3).astype(np.int64)
SK = np.frombuffer(open(work + '/skin.bin', 'rb').read(), 'u1').reshape(-1, 3)
bone = SK[:, 0]; wA = SK[:, 2] / 255.0
x, y, z = P.T
# normals
fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
area = np.linalg.norm(fn, axis=1); fnu = fn / np.maximum(area, 1e-12)[:, None]
N = np.zeros_like(P)
for k in range(3): np.add.at(N, T[:, k], fn)
N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
# ---- the visor: grow across smooth edges from the front of the helmet
edges = {}
for f in range(nt):
  a, b, c = T[f]
  for u, v in ((a, b), (b, c), (c, a)):
    k = (u, v) if u < v else (v, u); edges.setdefault(k, []).append(f)
adj = [[] for _ in range(nt)]
for fs in edges.values():
  if len(fs) == 2: adj[fs[0]].append(fs[1]); adj[fs[1]].append(fs[0])
cen = P[T].mean(1)
headF = (bone[T] == 2).all(1)
seed = np.argmin(np.where(headF, np.linalg.norm(cen - [0, 1.70, -0.22], axis=1), 9))
print('visor seed', seed, cen[seed].round(3), fnu[seed].round(2))
cosT = np.cos(np.radians(float(sys.argv[2]) if len(sys.argv) > 2 else 16))
vis = np.zeros(nt, bool); vis[seed] = True; dq = deque([seed])
while dq:
  f = dq.popleft()
  for g in adj[f]:
    if vis[g] or not headF[g] or fnu[g, 2] > -0.05: continue
    if fnu[f] @ fnu[g] < cosT: continue
    vis[g] = True; dq.append(g)
print('visor triangles', vis.sum(), ' extent x %.3f..%.3f y %.3f..%.3f z %.3f..%.3f' % tuple(np.array([[cen[vis, i].min(), cen[vis, i].max()] for i in range(3)]).ravel()))
# ---- colours
C = np.tile(np.array([0xe4, 0xdf, 0xd4]) / 255.0, (nv, 1)); REG = np.zeros(nv, 'u1')
PAL = {0: 0xe4dfd4}
def setc(mask, hexc, rid):
  C[mask] = np.array([(hexc >> 16) & 255, (hexc >> 8) & 255, hexc & 255]) / 255.0; REG[mask] = rid; PAL[rid] = hexc
pack = (z > 0.165) & (y > 0.98) & (bone == 1)
setc(pack, 0xd6d0c4, 1)
setc((bone == 1) & (y > 1.485) & (y < 1.55) & (z < 0.13) & (np.abs(x) < 0.2), 0xa3a8ae, 2)         # the neck ring
setc((bone == 1) & (z < -0.175) & (y > 1.235) & (y < 1.37) & (np.abs(x) < 0.12), 0x34373c, 3)    # chest unit
setc(((bone == 5) | (bone == 8)) & (wA > 0.45) | (((SK[:, 1] == 5) | (SK[:, 1] == 8)) & (wA < 0.55)), 0x9a9da2, 4)   # gloves
setc((y < 0.205) & (bone >= 9), 0x5b5a57, 5)                                                      # boots
setc(y < 0.032, 0x1e1e1e, 6)                                                                      # soles
vv = np.zeros(nv, bool); vv[T[vis].ravel()] = True
setc(vv, 0x2a2418, 7)
# ---- ambient occlusion: march 48 directions over the normal's hemisphere through a 1 cm voxel shell
h = 0.01; lo = P.min(0) - 0.05; dims = np.ceil((P.max(0) + 0.05 - lo) / h).astype(int) + 1
occ = np.zeros(dims, bool)
rng = np.random.default_rng(1)
for _ in range(6):   # sample points on every triangle
  r1, r2 = rng.random(nt), rng.random(nt); s1 = np.sqrt(r1)
  pts = P[T[:, 0]] * (1 - s1)[:, None] + P[T[:, 1]] * (s1 * (1 - r2))[:, None] + P[T[:, 2]] * (s1 * r2)[:, None]
  ii = ((pts - lo) / h).astype(int); occ[ii[:, 0], ii[:, 1], ii[:, 2]] = True
ii = ((P - lo) / h).astype(int); occ[ii[:, 0], ii[:, 1], ii[:, 2]] = True
dirs = rng.normal(size=(48, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
vis_sum = np.zeros(nv); wsum = np.zeros(nv)
steps = np.arange(2.5, 14, 1.0) * h
for d in dirs:
  cosn = N @ d; m = cosn > 0.05
  hit = np.zeros(nv, bool)
  for st in steps:
    q = P + N * (1.6 * h) + d[None, :] * st
    qi = ((q - lo) / h).astype(int)
    inb = (qi >= 0).all(1) & (qi < dims).all(1)
    hh = np.zeros(nv, bool); hh[inb] = occ[qi[inb, 0], qi[inb, 1], qi[inb, 2]]
    hit |= hh
  vis_sum += np.where(m & ~hit, cosn, 0); wsum += np.where(m, cosn, 0)
ao = vis_sum / np.maximum(wsum, 1e-9)
# smooth the AO a little over the mesh
for _ in range(2):
  acc = np.zeros(nv); cnt = np.zeros(nv)
  for k in range(3):
    for j in range(3): np.add.at(acc, T[:, k], ao[T[:, j]]); np.add.at(cnt, T[:, k], 1)
  ao = acc / cnt
print('AO min %.2f mean %.2f' % (ao.min(), ao.mean()))
shade = 0.5 + 0.5 * np.clip(ao, 0, 1) ** 0.8
Cs = np.clip(C * shade[:, None], 0, 1)
Cs[vv] = C[vv]   # the visor stays as it is: its own material does the shine
open(work + '/paint.bin', 'wb').write(np.round(Cs * 255).astype('u1').tobytes())
aoq = np.round(np.clip(ao, 0, 1) * 31).astype('u1')
open(work + '/paint2.bin', 'wb').write(((REG << 5) | aoq).astype('u1').tobytes())
json.dump({str(k): v for k, v in PAL.items()}, open(work + '/pal.json', 'w'))
# visor triangles last
order = np.concatenate([np.where(~vis)[0], np.where(vis)[0]])
T2 = T[order].astype('<u4')
open(work + '/dec.bin', 'wb').write(np.array([nv, nt], '<u4').tobytes() + P.astype('<f4').tobytes() + T2.tobytes())
json.dump({'visorStart': int((~vis).sum()) * 3, 'visorCount': int(vis.sum()) * 3}, open(work + '/vis.json', 'w'))
