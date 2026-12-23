# extract the mesh (positions, polygon indices, normals, UVs) and the scene settings from a binary FBX into an .npz
import struct, sys, zlib, numpy as np
src, dst = sys.argv[1], sys.argv[2]
data = open(src, 'rb').read()
ver = struct.unpack_from('<I', data, 23)[0]
big = ver >= 7500
HDR = 25 if big else 13
def props(off, n):
    out = []
    for _ in range(n):
        t = chr(data[off]); off += 1
        if t in 'YCIFDL':
            sz = {'Y': 2, 'C': 1, 'I': 4, 'F': 4, 'D': 8, 'L': 8}[t]; fmt = {'Y': '<h', 'C': '<?', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}[t]
            out.append(struct.unpack_from(fmt, data, off)[0]); off += sz
        elif t in 'fdlib':
            alen, enc, clen = struct.unpack_from('<III', data, off); off += 12
            raw = data[off:off + clen]; off += clen
            if enc == 1: raw = zlib.decompress(raw)
            dt = {'f': '<f4', 'd': '<f8', 'l': '<i8', 'i': '<i4', 'b': 'u1'}[t]
            out.append(np.frombuffer(raw, dtype=dt, count=alen))
        elif t in 'SR':
            ln = struct.unpack_from('<I', data, off)[0]; off += 4
            out.append(data[off:off + ln]); off += ln
    return out
class Node:
    def __init__(s, name, pr): s.name, s.props, s.kids = name, pr, []
    def find(s, name): return [k for k in s.kids if k.name == name]
    def first(s, name):
        f = s.find(name); return f[0] if f else None
def walk(off, parent):
    while True:
        if big: end, nprop, plen = struct.unpack_from('<QQQ', data, off); nl = data[off + 24]; base = off + 25
        else: end, nprop, plen = struct.unpack_from('<III', data, off); nl = data[off + 12]; base = off + 13
        if end == 0: return
        name = data[base:base + nl].decode('latin1'); p0 = base + nl
        n = Node(name, props(p0, nprop)); parent.kids.append(n)
        if p0 + plen < end: walk(p0 + plen, n)
        off = end
root = Node('root', [])
walk(27, root)
def p70(node):
    out = {}
    pn = node.first('Properties70') if node else None
    if pn:
        for p in pn.find('P'):
            key = p.props[0].decode('latin1'); out[key] = [x.decode('latin1') if isinstance(x, bytes) else x for x in p.props[4:]]
    return out
gs = p70(root.first('GlobalSettings'))
print('GlobalSettings', {k: gs[k] for k in gs if 'Axis' in k or 'Unit' in k})
objs = root.first('Objects')
geo = objs.first('Geometry'); model = objs.first('Model')
print('Model props', {k: v for k, v in p70(model).items() if 'Lcl' in k or 'Rot' in k or 'Scal' in k or 'Pivot' in k})
V = geo.first('Vertices').props[0].reshape(-1, 3)
PVI = geo.first('PolygonVertexIndex').props[0]
out = {'V': V, 'PVI': PVI}
for le in ('LayerElementNormal', 'LayerElementUV'):
    n = geo.first(le)
    if not n: continue
    info = {k.name: (k.props[0].decode('latin1') if k.props and isinstance(k.props[0], bytes) else None) for k in n.kids}
    print(le, {k: info[k] for k in ('MappingInformationType', 'ReferenceInformationType', 'Name') if k in info})
    for k in n.kids:
        if k.props and isinstance(k.props[0], np.ndarray): out[le + '_' + k.name] = k.props[0]; print('  ', k.name, k.props[0].shape, k.props[0].dtype)
np.savez(dst, **out)
print('V', V.shape, 'bbox min', V.min(0).round(3), 'max', V.max(0).round(3))
neg = (PVI < 0).sum(); print('polygons', neg, 'corners', len(PVI), 'all triangles' if len(PVI) == 3 * neg else 'MIXED POLYGONS')
