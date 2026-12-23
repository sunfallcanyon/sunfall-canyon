# pack the rigged astronaut for the game: 13-bit positions (zigzag deltas), high-watermark index codes, skin, paint;
# byte planes, zlib, base64. The game inflates it with fflate and undoes each step.
import sys, json, zlib, base64, numpy as np
work = sys.argv[1]; BITS = 13
buf = open(work + '/dec.bin', 'rb').read()
nv, nt = [int(v) for v in np.frombuffer(buf, '<u4', 2)]
P = np.frombuffer(buf, '<f4', nv * 3, 8).reshape(-1, 3).astype(np.float64)
T = np.frombuffer(buf, '<u4', nt * 3, 8 + nv * 12).astype(np.int64)
SK = np.frombuffer(open(work + '/skin.bin', 'rb').read(), 'u1').reshape(-1, 3)
PA = np.frombuffer(open(work + '/paint2.bin', 'rb').read(), 'u1')
vis = json.load(open(work + '/vis.json')); rig = json.load(open(work + '/rig.json')); pal = json.load(open(work + '/pal.json'))
zig = lambda d: (d << 1) ^ (d >> 63)
planes = lambda a: np.concatenate([(a & 255).astype('u1'), ((a >> 8) & 255).astype('u1')]).tobytes()
lo = P.min(0); ext = P.max(0) - lo; Q = (1 << BITS) - 1
q = np.round((P - lo) / ext * Q).astype(np.int64)
pos_b = b''.join(planes(zig(np.diff(np.concatenate([[0], q[:, k]])))) for k in range(3))
mx = -1; codes = np.zeros(len(T), np.int64)
for i, v in enumerate(T):
  codes[i] = mx + 1 - v
  if v > mx: mx = v
idx_b = planes(zig(codes))
skin_b = np.concatenate([SK[:, 0], SK[:, 1], SK[:, 2]]).tobytes()
body = pos_b + idx_b + skin_b + PA.tobytes()
z = zlib.compress(body, 9); b64 = base64.b64encode(z).decode()
print('raw %d  zlib %d  base64 %d' % (len(body), len(z), len(b64)))
hdr = {'nv': nv, 'nt': nt, 'bits': BITS, 'lo': [round(float(v), 6) for v in lo], 'ext': [round(float(v), 6) for v in ext], 'visor': vis['visorStart'],
       'pal': [pal[str(i)] for i in range(8)], 'rig': {k: (round(v, 5) if isinstance(v, float) else v) for k, v in rig.items()}}
json.dump(hdr, open(work + '/pack.json', 'w')); open(work + '/pack.b64', 'w').write(b64)
# round trip, as the game decodes it
raw = zlib.decompress(base64.b64decode(b64)); o = 0
def take(n):
  global o; r = np.frombuffer(raw, 'u1', n, o).astype(np.int64); o += n; return r
unz = lambda u: (u >> 1) ^ -(u & 1)
qq = np.stack([np.cumsum(unz(take(nv) | (take(nv) << 8))) for _ in range(3)], 1)
P2 = lo + qq / Q * ext
c = unz(take(nt * 3) | (take(nt * 3) << 8)); T2 = np.zeros_like(c); mx = -1
for i in range(len(c)):
  v = mx + 1 - c[i]; T2[i] = v
  if v > mx: mx = v
print('max position error %.5f m, indices equal %s' % (np.abs(P2 - P).max(), np.array_equal(T2, T)))
