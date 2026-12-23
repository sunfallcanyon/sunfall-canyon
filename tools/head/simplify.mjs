// Meshy's high-poly head -> a few thousand triangles for the game, plus a preview GLB and shrunk textures.
//   node --max-old-space-size=8000 tools/head/simplify.mjs models/astronaut-head/head.glb build/head 7000
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';

const [, , inFile, outDir, triArg] = process.argv;
const TRIS = +(triArg || 7000);
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inFile);
const root = doc.getRoot();
const prim = root.listMeshes()[0].listPrimitives()[0];
const P = prim.getAttribute('POSITION').getArray(), U = prim.getAttribute('TEXCOORD_0').getArray();
let I = prim.getIndices().getArray(); if (!(I instanceof Uint32Array)) I = Uint32Array.from(I);
console.time('simplify');
const [I1, e1] = MeshoptSimplifier.simplify(I, P, 3, 240000, 0.004, []);
console.log('pass 1', I1.length / 3, 'tris, error', e1.toFixed(5));
const [I2, e2] = MeshoptSimplifier.simplifyWithAttributes(I1, P, 3, Float32Array.from(U), 2, [1, 1], null, TRIS * 3, 0.05, []);
console.log('pass 2', I2.length / 3, 'tris, error', e2.toFixed(5));
console.timeEnd('simplify');
// compact
const map = new Map(), pos = [], uv = [];
const idx = new Uint32Array(I2.length);
for (let t = 0; t < I2.length; t++) {
  const v = I2[t]; let j = map.get(v);
  if (j === undefined) { j = map.size; map.set(v, j); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); uv.push(U[v * 2], U[v * 2 + 1]); }
  idx[t] = j;
}
const nv = map.size;
console.log('verts', nv);
// width profile along y, to find the head's breadth and the chin
let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]); }
console.log('box', lo.map((v) => v.toFixed(3)), hi.map((v) => v.toFixed(3)));
const S = 24;
for (let s = 0; s < S; s++) {
  const y0 = lo[1] + (hi[1] - lo[1]) * s / S, y1 = lo[1] + (hi[1] - lo[1]) * (s + 1) / S;
  let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity, n = 0;
  for (let i = 0; i < nv; i++) { const y = pos[i * 3 + 1]; if (y < y0 || y >= y1) continue; n++; xa = Math.min(xa, pos[i * 3]); xb = Math.max(xb, pos[i * 3]); za = Math.min(za, pos[i * 3 + 2]); zb = Math.max(zb, pos[i * 3 + 2]); }
  console.log(`y ${y0.toFixed(3)}..${y1.toFixed(3)} n ${n} x ${xa.toFixed(3)}..${xb.toFixed(3)} (w ${(xb - xa).toFixed(3)}) z ${za.toFixed(3)}..${zb.toFixed(3)} (d ${(zb - za).toFixed(3)})`);
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outDir + '/low.json', JSON.stringify({ nv, pos, uv, idx: Array.from(idx) }));
// textures
const mat = prim.getMaterial();
const base = Buffer.from(mat.getBaseColorTexture().getImage()), nrm = Buffer.from(mat.getNormalTexture().getImage()), mr = Buffer.from(mat.getMetallicRoughnessTexture().getImage());
for (const [name, buf] of [['base', base], ['normal', nrm], ['mr', mr]]) await sharp(buf).resize(1024, 1024, { kernel: 'lanczos3' }).png().toFile(`${outDir}/${name}-1024.png`);
// preview glb
const d2 = new Document(); const b2 = d2.createBuffer();
const pa = d2.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(b2);
const ua = d2.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(b2);
const ia = d2.createAccessor().setType('SCALAR').setArray(idx).setBuffer(b2);
const tx = d2.createTexture('base').setImage(await sharp(base).resize(1024, 1024).jpeg({ quality: 85 }).toBuffer()).setMimeType('image/jpeg');
const tn = d2.createTexture('normal').setImage(await sharp(nrm).resize(1024, 1024).png().toBuffer()).setMimeType('image/png');
const m2 = d2.createMaterial('skin').setBaseColorTexture(tx).setNormalTexture(tn).setRoughnessFactor(0.6).setMetallicFactor(0);
const pr = d2.createPrimitive().setAttribute('POSITION', pa).setAttribute('TEXCOORD_0', ua).setIndices(ia).setMaterial(m2);
const me = d2.createMesh('head').addPrimitive(pr);
d2.createScene().addChild(d2.createNode('head').setMesh(me));
await io.write(outDir + '/low.glb', d2);
console.log('wrote', outDir);
