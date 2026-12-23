# the source mesh in the game's frame: facing -Z, feet on y=0, scaled to the old figure's height, hip joints on z=0.
# writes work/src.bin = [nv u32][nt u32][pos f32*3*nv][idx u32*3*nt] (+ optional uv) for the simplifier
import sys, json, numpy as np
work = sys.argv[1]; H = float(sys.argv[2]) if len(sys.argv) > 2 else 1.846
m = np.load(work + '/mesh.npz')
V = m['V'].astype(np.float64); PVI = m['PVI'].copy(); PVI[PVI < 0] = ~PVI[PVI < 0]
W = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
W[:, 1] -= W[:, 1].min(); W[:, 0] -= (W[:, 0].min() + W[:, 0].max()) / 2; W[:, 2] -= (W[:, 2].min() + W[:, 2].max()) / 2
W[:, 0] *= -1; W[:, 2] *= -1                        # face -Z
s = H / W[:, 1].max(); W *= s
W[:, 2] += 0.04 * s                                  # the hip joints onto z = 0
# weld exactly coincident positions so the simplifier sees one surface
Wq = np.round(W * 1e5).astype(np.int64)
_, first, inv = np.unique(Wq, axis=0, return_index=True, return_inverse=True)
inv = inv.reshape(-1)
P = W[first].astype('<f4'); T = inv[PVI].reshape(-1, 3).astype('<u4')
# drop degenerate triangles
ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[ok]
print('scale %.4f  verts %d -> %d welded, tris %d' % (s, len(V), len(P), len(T)))
open(work + '/src.bin', 'wb').write(np.array([len(P), len(T)], '<u4').tobytes() + P.tobytes() + T.tobytes())
json.dump({'scale': s, 'height': H}, open(work + '/src.json', 'w'))
