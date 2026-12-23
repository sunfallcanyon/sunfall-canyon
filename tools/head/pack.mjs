// the low head -> the game's packed format: metres, facing -Z, the point between the eyes at the origin
//   node tools/head/pack.mjs build/head 1024 512 78      (after simplify.mjs)
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import zlib from 'zlib';
import fs from 'fs';
const [, , dir, texArg, nTexArg, qArg] = process.argv;
const TEX = +(texArg || 1024), NTEX = +(nTexArg || 512), TQ = +(qArg || 80);
await MeshoptEncoder.ready;
const L = JSON.parse(fs.readFileSync(dir + '/low.json', 'utf8'));
const S = 0.164, EYE = [0, 0.23, 0.45];
const nv0 = L.nv, pos = [], uv = [];
for (let i = 0; i < nv0; i++) {
  const x = L.pos[i * 3], y = L.pos[i * 3 + 1], z = L.pos[i * 3 + 2];
  pos.push([-(x - EYE[0]) * S, (y - EYE[1]) * S, -(z - EYE[2]) * S]); uv.push([L.uv[i * 2], L.uv[i * 2 + 1]]);
}
let idx = Uint32Array.from(L.idx);
const [remap, nv] = MeshoptEncoder.reorderMesh(idx, true, false);
const order = new Uint32Array(nv); for (let i = 0; i < nv0; i++) if (remap[i] !== 0xffffffff) order[remap[i]] = i;
const ni = idx.length, nt = ni / 3, BITS = 13, Q = (1 << BITS) - 1, UVQ = 4095;
const zz = (v) => ((v << 1) ^ (v >> 31)) >>> 0;
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < nv; i++) { const p = pos[order[i]]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
const ext = [0, 1, 2].map((k) => hi[k] - lo[k]);
const parts = [];
const split = (vals) => { const A = new Uint8Array(vals.length), B = new Uint8Array(vals.length); vals.forEach((v, i) => { A[i] = v & 255; B[i] = (v >> 8) & 255; if (v > 65535) throw new Error('overflow'); }); parts.push(A, B); };
for (let k = 0; k < 3; k++) { let prev = 0; const d = []; for (let i = 0; i < nv; i++) { const q = Math.round(((pos[order[i]][k] - lo[k]) / ext[k]) * Q); d.push(zz(q - prev)); prev = q; } split(d); }
for (let k = 0; k < 2; k++) { let prev = 0; const d = []; for (let i = 0; i < nv; i++) { const q = Math.max(0, Math.min(UVQ, Math.round(uv[order[i]][k] * UVQ))); d.push(zz(q - prev)); prev = q; } split(d); }
{ let mx = -1; const d = []; for (let t = 0; t < ni; t++) { const v = idx[t]; d.push(zz(mx + 1 - v)); if (v > mx) mx = v; } split(d); }
const bin = Buffer.concat(parts.map((p) => Buffer.from(p))), z = zlib.deflateSync(bin, { level: 9 });
const H = { v: 1, bits: BITS, uvq: UVQ, nv, nt, lo: lo.map((v) => +v.toFixed(5)), ext: ext.map((v) => +v.toFixed(5)) };
const base = await sharp(dir + '/base-1024.png').resize(TEX, TEX, { kernel: 'lanczos3' }).webp({ quality: TQ, effort: 6, smartSubsample: true }).toBuffer();
const nrm = await sharp(dir + '/normal-1024.png').resize(NTEX, NTEX, { kernel: 'lanczos3' }).webp({ quality: 88, effort: 6 }).toBuffer();
fs.writeFileSync(dir + '/face-head.json', JSON.stringify(H));
fs.writeFileSync(dir + '/face-data.b64', z.toString('base64'));
fs.writeFileSync(dir + '/face-tex.json', JSON.stringify(['data:image/webp;base64,' + base.toString('base64'), 'data:image/webp;base64,' + nrm.toString('base64')]));
console.log('nv', nv, 'nt', nt, 'box lo', H.lo, 'ext', H.ext, 'mesh', bin.length, 'B raw', z.length, 'B zlib; base', base.length, 'B; normal', nrm.length, 'B');
