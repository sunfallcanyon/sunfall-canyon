"""Slices through a surface"""
import numpy as np
def slice_(P, T, n, d):
    """Loops where the plane p.n = d cuts the triangles: list of (points, [(edge a, edge b, share)], closed)"""
    h = P @ n - d; s = h[T] > 0; cr = np.nonzero(s.any(1) & ~s.all(1))[0]; nxt = {}; pt = {}
    for t in cr:
        a = [int(v) for v in T[t]]; e = []
        for k in range(3):
            u, v = a[k], a[(k + 1) % 3]
            if (h[u] > 0) != (h[v] > 0):
                key = (min(u, v), max(u, v)); w = h[key[0]] / (h[key[0]] - h[key[1]]); pt[key] = (P[key[0]] * (1 - w) + P[key[1]] * w, w); e.append((key, h[u] > 0))
        if len(e) == 2: (A, up), (B, _) = e; nxt.setdefault(A if up else B, []).append(B if up else A)   # walking so that the kept side is always on one hand
    loops = []; seen = set()
    for st in list(nxt):
        if st in seen: continue
        L = [st]; seen.add(st); cur = st
        while True:
            q = [x for x in nxt.get(cur, []) if x not in seen]
            if not q: break
            cur = q[0]; seen.add(cur); L.append(cur)
        loops.append((np.array([pt[k][0] for k in L]), L, [pt[k][1] for k in L], st in nxt.get(cur, [])))
    return loops
