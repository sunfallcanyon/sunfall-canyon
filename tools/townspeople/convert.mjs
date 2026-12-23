// Meshy rigged townsfolk -> the game's packed format.
//   node tools/townspeople/convert.mjs models/townspeople build/townspeople 512 80
// Each body is re-skinned onto the 15 joints person() uses (pelvis, torso, head, two arms of shoulder/elbow/hand, two
// legs of hip/knee/ankle), placed where Meshy's rig put them, with the bind pose recorded so pose() can drive it.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import zlib from 'zlib';
import fs from 'fs';
import path from 'path';

const [, , modelDir, outDir, texSizeArg, texQArg] = process.argv;
const TEX = +(texSizeArg || 512), TEXQ = +(texQArg || 80);
const BODIES = fs.readdirSync(modelDir).filter((n) => /^[1-9]-/.test(n)).sort();   // 1-cowboy ... 9-cowboy-black-hat, the game's order
if (BODIES.length !== 9) throw new Error(`expected 9 people in ${modelDir}, found ${BODIES.length}`);
// per body: does it wear a long skirt (skirt follows the hips more than the legs), how far the arms hang out from the
// sides, how far the legs stand apart
const CFG = [
  { dress: false }, { dress: true }, { dress: false }, { dress: false }, { dress: true },
  { dress: false }, { dress: false }, { dress: true }, { dress: false },
];
const MAP = {
  Hips: 0, Spine02: 1, Spine01: 1, Spine: 1, LeftShoulder: 1, RightShoulder: 1, neck: 2, Head: 2, head_end: 2, headfront: 2,
  LeftArm: 3, LeftForeArm: 4, LeftHand: 5, RightArm: 6, RightForeArm: 7, RightHand: 8,
  LeftUpLeg: 9, LeftLeg: 10, LeftFoot: 11, LeftToeBase: 11, RightUpLeg: 12, RightLeg: 13, RightFoot: 14, RightToeBase: 14,
};
const BITS = 13, Q = (1 << BITS) - 1, UVQ = 4095;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptEncoder.ready;

// column-major 4x4 helpers
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const xf = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r4 = (v) => Math.round(v * 1e4) / 1e4;
// 3x3 rotations (row-major arrays of 9) for Euler 'XYZ' as three.js composes it: R = Rx * Ry * Rz
const Rx = (a) => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const Ry = (a) => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const Rz = (a) => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const m3 = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; };
const tr3 = (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const ap3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const eul = (e) => m3(m3(Rx(e[0]), Ry(e[1])), Rz(e[2]));
// the rotation (ex, 0, ez) that turns a limb hanging straight down (0,-1,0) to point along d
const aim = (d) => { d = nrm(d); return [Math.atan2(-d[2], -d[1]), 0, Math.asin(Math.max(-1, Math.min(1, d[0])))]; };
// Euler XYZ from a rotation matrix (three.js Euler.setFromRotationMatrix, order XYZ)
const toEul = (m) => { const m13 = m[2]; const y = Math.asin(Math.max(-1, Math.min(1, m13))); let x, z; if (Math.abs(m13) < 0.9999999) { x = Math.atan2(-m[5], m[8]); z = Math.atan2(-m[1], m[0]); } else { x = Math.atan2(m[7], m[4]); z = 0; } return [x, y, z]; };
const zz = (v) => ((v << 1) ^ (v >> 31)) >>> 0;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const header = [], chunks = [], texs = [];
for (let ci = 0; ci < 9; ci++) {
  const st = { name: BODIES[ci], dir: path.join(modelDir, BODIES[ci]) }, cfg = CFG[ci];
  const doc = await io.read(st.dir + '/rigged.glb');
  const root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints();
  const names = joints.map((j) => j.getName());
  for (const n of names) if (MAP[n] === undefined) throw new Error(`body ${ci}: no game joint for ${n}`);
  const ibmA = skin.getInverseBindMatrices().getArray();
  const M = joints.map((j, k) => mul(j.getWorldMatrix(), Array.from(ibmA.subarray(k * 16, k * 16 + 16))));
  const JW = Object.fromEntries(joints.map((j, k) => { const w = j.getWorldMatrix(); return [names[k], [w[12], w[13], w[14]]]; }));
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  if (prims.length !== 1) throw new Error(`body ${ci}: ${prims.length} primitives`);
  const prim = prims[0];
  const PA = prim.getAttribute('POSITION'), UA = prim.getAttribute('TEXCOORD_0'), JA = prim.getAttribute('JOINTS_0'), WA = prim.getAttribute('WEIGHTS_0');
  const nv0 = PA.getCount(), I0 = prim.getIndices().getArray();
  // game frame: turned to face -Z (Meshy's bodies face +Z), feet on y = 0, hips over the origin, legs' pivots at 0.95
  const G = (p) => [-p[0], p[1], -p[2]];
  const pos = [], uv = [], gw = [];
  const e = [], uvv = [], jj = [], ww = [];
  for (let i = 0; i < nv0; i++) {
    PA.getElement(i, e); JA.getElement(i, jj); WA.getElement(i, ww);
    let x = 0, y = 0, z = 0, ws = 0;
    for (let k = 0; k < 4; k++) { const w = ww[k]; if (!w) continue; const q = xf(M[jj[k]], e[0], e[1], e[2]); x += w * q[0]; y += w * q[1]; z += w * q[2]; ws += w; }
    pos.push(G([x / ws, y / ws, z / ws]));
    UA.getElement(i, uvv); uv.push([uvv[0], uvv[1]]);
    const g = new Float64Array(15); for (let k = 0; k < 4; k++) if (ww[k]) g[MAP[names[jj[k]]]] += ww[k] / ws;
    gw.push(g);
  }
  let J = Object.fromEntries(Object.entries(JW).map(([n, p]) => [n, G(p)]));
  let minY = Infinity; for (const p of pos) minY = Math.min(minY, p[1]);
  const legY = ((J.LeftUpLeg[1] + J.RightUpLeg[1]) / 2) - minY, sc = 0.95 / legY;
  const ox = J.Hips[0], oz = J.Hips[2];
  const T = (p) => [(p[0] - ox) * sc, (p[1] - minY) * sc, (p[2] - oz) * sc];
  for (let i = 0; i < pos.length; i++) pos[i] = T(pos[i]);
  J = Object.fromEntries(Object.entries(J).map(([n, p]) => [n, T(p)]));
  // a hat and the top of the head ride the head alone
  const hy = J.Head[1];
  // a long skirt swings with the hips and only partly with the legs, so it doesn't split between them
  const ank = Math.max(J.LeftFoot[1], J.RightFoot[1]);
  const distSeg = (p, a, b) => { const ab = sub(b, a), ap = sub(p, a); const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2))); return len(sub(ap, [ab[0] * t, ab[1] * t, ab[2] * t])); };
  let hatN = 0, skirtN = 0;
  for (let i = 0; i < pos.length; i++) {
    const p = pos[i], g = gw[i];
    if (p[1] >= hy && Math.hypot(p[0] - J.Head[0], p[2] - J.Head[2]) < 0.32 && g[2] < 0.999) { g.fill(0); g[2] = 1; hatN++; }
    if (cfg.dress && p[1] > ank + 0.04 && p[1] < J.Hips[1]) {
      const leg = g[9] + g[10] + g[11] + g[12] + g[13] + g[14];
      if (leg > 0.01) {
        const d = Math.min(distSeg(p, J.LeftUpLeg, J.LeftFoot), distSeg(p, J.RightUpLeg, J.RightFoot));
        const f = smooth(0.06, 0.16, d) * 0.72 * smooth(ank + 0.04, ank + 0.14, p[1]);
        if (f > 0) { for (const k of [9, 10, 11, 12, 13, 14]) { g[0] += g[k] * f; g[k] *= 1 - f; } skirtN++; }
      }
    }
  }
  // two strongest joints per vertex
  let err = 0; const lossN = [0, 0, 0, 0];
  const sk = gw.map((g) => {
    let a = 0, b = -1; for (let k = 1; k < 15; k++) if (g[k] > g[a]) a = k;
    for (let k = 0; k < 15; k++) if (k !== a && (b < 0 || g[k] > g[b])) b = k;
    const s = g[a] + g[b]; err = Math.max(err, 1 - s); if (1 - s > 0.05) lossN[0]++; if (1 - s > 0.1) lossN[1]++; if (1 - s > 0.2) lossN[2]++;
    const srt = Array.from(g).sort((x, y) => y - x); if (1 - srt[0] - srt[1] - srt[2] > 0.05) lossN[3]++;
    return { a, b, wa: s > 0 ? g[a] / s : 1 };
  });
  // weld what only differed by normal, then order for the vertex cache
  const key = new Map(), remap0 = new Uint32Array(nv0), uniq = [];
  for (let i = 0; i < nv0; i++) {
    const q = [0, 1, 2].map((k) => Math.round(pos[i][k] * 4000)), u = uv[i].map((v) => Math.round(v * UVQ));
    const kk = q.join(',') + '|' + u.join(',');
    let j = key.get(kk); if (j === undefined) { j = uniq.length; key.set(kk, j); uniq.push(i); }
    remap0[i] = j;
  }
  let idx = new Uint32Array(I0.length); for (let t = 0; t < I0.length; t++) idx[t] = remap0[I0[t]];
  // drop degenerate triangles the weld may have made
  { const keep = []; for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (a !== b && b !== c && a !== c) keep.push(a, b, c); } idx = Uint32Array.from(keep); }
  const [remap, nv] = MeshoptEncoder.reorderMesh(idx, true, false);
  const order = new Uint32Array(nv); for (let i = 0; i < uniq.length; i++) if (remap[i] !== 0xffffffff) order[remap[i]] = uniq[i];
  const ni = idx.length, nt = ni / 3;
  // quantise into the box
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) { const p = pos[order[i]]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
  const ext = [0, 1, 2].map((k) => hi[k] - lo[k]);
  const parts = [];
  const split = (vals) => { const L = new Uint8Array(vals.length), H = new Uint8Array(vals.length); vals.forEach((v, i) => { L[i] = v & 255; H[i] = (v >> 8) & 255; }); parts.push(L, H); };
  for (let k = 0; k < 3; k++) { let prev = 0; const d = []; for (let i = 0; i < nv; i++) { const q = Math.round(((pos[order[i]][k] - lo[k]) / ext[k]) * Q); d.push(zz(q - prev)); prev = q; } split(d); }
  for (let k = 0; k < 2; k++) { let prev = 0; const d = []; for (let i = 0; i < nv; i++) { const q = Math.max(0, Math.min(UVQ, Math.round(uv[order[i]][k] * UVQ))); d.push(zz(q - prev)); prev = q; } split(d); }
  { let mx = -1; const d = []; for (let t = 0; t < ni; t++) { const v = idx[t]; d.push(zz(mx + 1 - v)); if (v > mx) mx = v; } split(d); }
  // four joints per vertex: two bytes of joint numbers (4 bits each), three weights in 255ths (the fourth is the rest)
  {
    const B0 = new Uint8Array(nv), B1 = new Uint8Array(nv), W0 = new Uint8Array(nv), W1 = new Uint8Array(nv), W2 = new Uint8Array(nv);
    for (let i = 0; i < nv; i++) {
      const g = gw[order[i]], top4 = [...g.keys()].sort((x, y) => g[y] - g[x]).slice(0, 4);
      const s = top4.reduce((a, k) => a + g[k], 0) || 1;
      const q = top4.map((k) => Math.round((g[k] / s) * 255));
      const fix = 255 - q[0] - q[1] - q[2] - q[3]; q[0] += fix;   // exactly 255 in all
      B0[i] = top4[0] | (top4[1] << 4); B1[i] = top4[2] | (top4[3] << 4); W0[i] = q[0]; W1[i] = q[1]; W2[i] = q[2];
    }
    parts.push(B0, B1, W0, W1, W2);
  }
  for (const p of parts) for (const v of p) if (v > 255) throw new Error('overflow');
  const bin = Buffer.concat(parts.map((p) => Buffer.from(p)));
  chunks.push(bin);
  // the rig: where each joint sits, and the bind pose (the A pose the body was made in)
  const side = (L, R) => [L, R];   // index 0 is the body's left (-X once it faces -Z), 1 its right
  const arm = (pre) => {
    const sh = J[pre + 'Arm'], el = J[pre + 'ForeArm'], hd = J[pre + 'Hand'];
    const bSh = aim(sub(el, sh)), RS = eul(bSh);
    const bEl = aim(ap3(tr3(RS), sub(hd, el)));
    return { at: sub(sh, J.Spine02).map(r4), upper: r4(len(sub(el, sh))), fore: r4(len(sub(hd, el))), bindSh: bSh.map(r4), bindEl: bEl.map(r4) };
  };
  const leg = (pre) => {
    const hp = J[pre + 'UpLeg'], kn = J[pre + 'Leg'], an = J[pre + 'Foot'];
    const bHip = aim(sub(kn, hp)), RH = eul(bHip);
    const bKnee = aim(ap3(tr3(RH), sub(an, kn))), RK = eul(bKnee);
    const bAnk = toEul(tr3(m3(RH, RK)));   // the foot keeps its own angle to the ground when the leg comes straight
    return { at: sub(hp, J.Hips).map(r4), thigh: r4(len(sub(kn, hp))), shin: r4(len(sub(an, kn))), bindHip: bHip.map(r4), bindKnee: bKnee.map(r4), bindAnk: bAnk.map(r4) };
  };
  const R = {
    hipY: r4(J.Hips[1]), torso: [0, r4(J.Spine02[1] - J.Hips[1]), r4(J.Spine02[2] - J.Hips[2])],
    head: [0, r4(J.neck[1] - J.Spine02[1]), r4(J.neck[2] - J.Spine02[2])],
    arms: side(arm('Left'), arm('Right')), legs: side(leg('Left'), leg('Right')),
  };
  let top = 0; for (const p of pos) top = Math.max(top, p[1]);
  header.push({ nv, nt, lo: lo.map((v) => +v.toFixed(5)), ext: ext.map((v) => +v.toFixed(5)), R });
  // the texture, shrunk
  const mat = prim.getMaterial(), tex = mat.getBaseColorTexture();
  const img = await sharp(Buffer.from(tex.getImage())).resize(TEX, TEX, { kernel: 'lanczos3' }).webp({ quality: TEXQ, effort: 6, smartSubsample: true }).toBuffer();
  texs.push('data:image/webp;base64,' + img.toString('base64'));
  console.log(`body ${ci} ${st.name}: ${nv0} -> ${nv} verts, ${nt} tris, top ${top.toFixed(3)} m, hips ${R.hipY}, scale ${sc.toFixed(3)}, hat ${hatN}, skirt ${skirtN}, worst 2-joint loss ${err.toFixed(3)} (>5% ${lossN[0]}, >10% ${lossN[1]}, >20% ${lossN[2]}; 3-joint >5% ${lossN[3]}), mesh ${bin.length} B, tex ${img.length} B`);
}
const all = Buffer.concat(chunks), z = zlib.deflateSync(all, { level: 9 });
const H = { v: 1, bits: BITS, uvq: UVQ, inf: 4, bodies: header };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outDir + '/folk-head.json', JSON.stringify(H));
fs.writeFileSync(outDir + '/folk-data.b64', z.toString('base64'));
fs.writeFileSync(outDir + '/folk-tex.json', JSON.stringify(texs));
console.log(`all meshes ${all.length} B raw, ${z.length} B zlib, ${Math.ceil(z.length / 3) * 4} B base64; textures ${texs.reduce((s, t) => s + t.length, 0)} B as data URIs; header ${JSON.stringify(H).length} B`);
