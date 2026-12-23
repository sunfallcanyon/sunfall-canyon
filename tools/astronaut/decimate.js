// node decimate.js <src.bin> <out.bin> <targetTris> : simplify (positions only), then optimise for the vertex cache and fetch
const fs = require('fs');
const { MeshoptSimplifier, MeshoptEncoder } = require('meshoptimizer');
(async () => {
  await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
  const buf = fs.readFileSync(process.argv[2]);
  const hd = new Uint32Array(buf.buffer, buf.byteOffset, 2), nv = hd[0], nt = hd[1];
  const pos = new Float32Array(buf.buffer.slice(buf.byteOffset + 8, buf.byteOffset + 8 + nv * 12));
  const idx = new Uint32Array(buf.buffer.slice(buf.byteOffset + 8 + nv * 12, buf.byteOffset + 8 + nv * 12 + nt * 12));
  const target = +process.argv[4] * 3;
  const [out, err] = MeshoptSimplifier.simplify(idx, pos, 3, target, 0.05, []);
  console.log('simplified', nt, '->', out.length / 3, 'tris, error', err.toFixed(5), 'scale', MeshoptSimplifier.getScale(pos, 3).toFixed(3));
  // compact the vertex ids, then let meshopt reorder for the vertex cache and first-use fetch order
  const map = new Int32Array(nv).fill(-1); let n = 0;
  for (let i = 0; i < out.length; i++) { const v = out[i]; if (map[v] < 0) map[v] = n++; out[i] = map[v]; }
  const P0 = new Float32Array(n * 3);
  for (let i = 0; i < nv; i++) if (map[i] >= 0) { const j = map[i]; P0[j * 3] = pos[i * 3]; P0[j * 3 + 1] = pos[i * 3 + 1]; P0[j * 3 + 2] = pos[i * 3 + 2]; }
  const ib = out.length / 3 >= n ? out : null;
  if (!ib) throw new Error('fewer triangles than vertices; reorderMesh would mis-size');
  const [rm, uniq] = MeshoptEncoder.reorderMesh(out, true, true);
  const P = new Float32Array(uniq * 3);
  for (let i = 0; i < n; i++) if (rm[i] !== 0xffffffff) { const j = rm[i]; P[j * 3] = P0[i * 3]; P[j * 3 + 1] = P0[i * 3 + 1]; P[j * 3 + 2] = P0[i * 3 + 2]; }
  console.log('vertices', n, '->', uniq);
  const o = Buffer.alloc(8 + uniq * 12 + out.length * 4);
  o.writeUInt32LE(uniq, 0); o.writeUInt32LE(out.length / 3, 4);
  Buffer.from(P.buffer).copy(o, 8); Buffer.from(out.buffer, out.byteOffset, out.byteLength).copy(o, 8 + uniq * 12);
  fs.writeFileSync(process.argv[3], o);
})();
