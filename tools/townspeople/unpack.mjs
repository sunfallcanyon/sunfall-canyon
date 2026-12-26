// the original models as plain arrays for the scripts beside this one: node tools/townspeople/unpack.mjs
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import fs from 'fs'; import path from 'path';
const M = 'models/townspeople', out = 'build/townspeople/src'; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const n of fs.readdirSync(M).filter((q) => /^[1-9]-/.test(q)).sort()) {
  const d = await io.read(path.join(M, n, 'rigged.glb')), root = d.getRoot(), skin = root.listSkins()[0], js = skin.listJoints(), prim = root.listMeshes()[0].listPrimitives()[0];
  const f = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength); const A = (s) => prim.getAttribute(s);
  const P = A('POSITION'), U = A('TEXCOORD_0'), J = A('JOINTS_0'), W = A('WEIGHTS_0'), N = A('NORMAL'); const nv = P.getCount(); const el = [];
  const g = (a, k) => { const o = new Float32Array(nv * k); for (let i = 0; i < nv; i++) { a.getElement(i, el); for (let j = 0; j < k; j++) o[i * k + j] = el[j]; } return f(o); };
  const o = `${out}/${n}`; fs.mkdirSync(o, { recursive: true }); fs.writeFileSync(o + '/pos.f32', g(P, 3)); fs.writeFileSync(o + '/uv.f32', g(U, 2)); fs.writeFileSync(o + '/jnt.f32', g(J, 4)); fs.writeFileSync(o + '/wgt.f32', g(W, 4)); if (N) fs.writeFileSync(o + '/nrm.f32', g(N, 3));
  fs.writeFileSync(o + '/idx.u32', f(Uint32Array.from(prim.getIndices().getArray()))); const im = prim.getMaterial().getBaseColorTexture(); fs.writeFileSync(o + '/tex.' + im.getMimeType().split('/')[1], Buffer.from(im.getImage()));
  fs.writeFileSync(o + '/rig.json', JSON.stringify({ names: js.map((j) => j.getName()), world: js.map((j) => j.getWorldMatrix()), ibm: js.map((j, k) => Array.from(skin.getInverseBindMatrices().getArray().subarray(k * 16, k * 16 + 16))), parent: js.map((j) => { const p = js.findIndex((q) => q.listChildren().includes(j)); return p; }) }));
  console.log(n, nv, prim.getIndices().getCount() / 3, im.getMimeType(), im.getSize());
}
