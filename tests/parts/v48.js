// V48: footprints and step dust. WALK: walk, sprint and jump on each world, then look back along the trail.
// FADE: the same trail with the clock pushed on. SAVE: prints kept per world across a world switch, expired ones dropped.
// RELOAD: kept across a reload. FILM: prints and dust in the opening film's street. PERF: cost with a full world of prints.
const fs = require('fs');
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-h-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  const fps = (ms = 4000) => ev((n) => new Promise((res) => { let k = 0; const t0 = performance.now(); const f = () => { k++; if (performance.now() - t0 < n) requestAnimationFrame(f); else res(+(k * 1000 / (performance.now() - t0)).toFixed(2)); }; requestAnimationFrame(f); }), ms);
  // the real clock, pushed on by window.__off seconds
  await ev(() => { if (window.__offSet) return; window.__offSet = true; window.__off = 0; const rn = Date.now.bind(Date); Date.now = () => rn() + window.__off * 1000; });
  const landOn = (id) => ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
  // a dry, fairly flat patch of canyon floor ahead; get out there, facing down the canyon
  const getOutFlat = () => ev(() => { const getOutFlatAgain = () => {
    const t = window.__t, P = t.P, dry = t.TH.liquid === 'none' ? -99 : 1.2;
    const z0 = P.pos.z - 90;
    let pick = null;
    for (let dz = 0; dz < 1500 && !pick; dz += 15) {
      const z = z0 - dz, cx = t.pathX(z);
      for (const s of [1, -1]) {
        for (let d = 0; d < 150; d += 2) {
          const x = cx + s * d, h = t.heightAt(x, z), E = t.EMG;
          if (h < dry) continue;
          if (E && Math.abs(z - E.z) < E.len * 0.5 + 40 && Math.abs(x - (t.pathX(z) + E.side * E.off)) < E.w * 0.5 + 20) continue;   // off the emergency strip's tarmac
          let ok = true;
          const loose = window.__loose || 0;
          for (let a = 0; a <= (window.__span || 40) && ok; a += 4) { const hh = t.heightAt(x, z - a); if (hh < dry || Math.abs(hh - h) > a * (0.08 + 0.06 * loose) + 0.15 + 0.3 * loose || Math.abs(t.heightAt(x + 2, z - a) - hh) > 0.25 + 0.2 * loose) ok = false; }
          if (ok) { pick = { x, z, h }; break; }
        }
        if (pick) break;
      }
    }
    if (!pick && !window.__loose) { window.__loose = 1; return getOutFlatAgain(); }
    if (!pick) return 'no spot';
    P.pos.set(pick.x + 6, pick.h + t.GEAR_H, pick.z + 14); P.h = t.pathHeading(pick.z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
    t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
    t.getOut();
    const f = t.foot; f.pos.set(pick.x, t.footGround(pick.x, pick.z) + 1.65, pick.z); f.yaw = 0; f.pitch = -0.5; f.vy = 0;
    return JSON.stringify({ th: t.TH.id, body: t.world.body, at: [pick.x, pick.h, pick.z].map((v) => +v.toFixed(1)), loose: window.__loose || 0 });
  }; window.__loose = 0; return getOutFlatAgain(); });
  const stat = () => ev(() => {
    const t = window.__t, S = t.STEPS, D = S._dbg;
    let n = 0, sum = 0, mn = 9, mx = 0, built = 0;
    for (let s = 0; s < D.KEEP; s++) if (D.pSt[s]) { n++; sum += D.pStr[s]; mn = Math.min(mn, D.pStr[s]); mx = Math.max(mx, D.pStr[s]); if (D.pSt[s] === 2) built++; }
    let dust = 0; const g = D.dPts.geometry.attributes.aSize.array; for (let i = 0; i < g.length; i++) if (g[i] > 0) dust++;
    return JSON.stringify({ kept: S.count, film: S.filmCount, n, built, str: n ? [+mn.toFixed(2), +(sum / n).toFixed(2), +mx.toFixed(2)] : null, dust, queue: D.queue, origin: D.origin, vis: D.mesh.visible });
  });
  const walk = async (sec, sprint) => { await ev((s) => { const k = window.__t.keys; k.add('KeyW'); if (s) k.add('ShiftLeft'); }, sprint); await gwait(sec); await ev(() => { const k = window.__t.keys; k.delete('KeyW'); k.delete('ShiftLeft'); }); };
  const look = (yaw, pitch) => ev(([y, p]) => { const f = window.__t.foot; if (y != null) f.yaw = y; f.pitch = p; }, [yaw, pitch]);

  if (part === 'WALK') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    for (const id of (process.env.WORLDS || 'moon,mars,earth').split(',')) {
      if (id !== 'earth' || process.env.LAND_EARTH || id !== (process.env.WORLDS || 'moon').split(',')[0]) { await landOn(id); await gwait(1.2); }
      console.log(id, await getOutFlat());
      if (process.env.YAW) await look(+process.env.YAW, -0.5);
      await gwait(1.0);
      console.log('  before', await stat());
      // walking: the dust off each step, seen ahead and down
      await ev(() => { const k = window.__t.keys; k.add('KeyW'); });
      await gwait(1.3); await look(null, -0.75); await gwait(0.25); await shot(`${id}-walk`);
      await gwait(1.2); await ev(() => window.__t.keys.add('ShiftLeft'));
      await gwait(1.1); await shot(`${id}-sprint`);
      await gwait(0.9); await ev(() => { const k = window.__t.keys; k.delete('KeyW'); k.delete('ShiftLeft'); });
      console.log('  walked', await stat());
      // a jump: both boots together
      await ev(() => window.__t.keys.add('Space')); await gwait(0.15); await ev(() => window.__t.keys.delete('Space'));
      await page.waitForFunction(() => window.__t.foot.grounded, null, { polling: 100 }); await gwait(0.6);
      console.log('  jumped', await stat());
      await shot(`${id}-landed`);
      // back along the trail
      await gwait(1.2);
      const yaw = await ev(() => window.__t.foot.yaw);
      await look(yaw + Math.PI, -0.55); await gwait(0.4); await shot(`${id}-trail`);
      await look(yaw + Math.PI, -1.0); await gwait(0.4); await shot(`${id}-trail-down`);
      await look(yaw + Math.PI + 0.5, -1.3); await gwait(0.4); await shot(`${id}-close`);
      console.log('  errs', errs());
      await ev(() => { const t = window.__t; t.board(); t.pilot.mode = 'air'; });
      await gwait(0.5);
    }
  }

  if (part === 'TOP') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const id = process.env.WORLD || 'moon';
    if (id !== 'earth') { await landOn(id); await gwait(1.2); }
    console.log(id, await getOutFlat());
    await look(+(process.env.YAW || 1.57), -0.5); await gwait(0.5);
    await walk(+(process.env.SEC || 3), false); await gwait(1.0);
    const info = await ev(() => {
      const t = window.__t, D = t.STEPS._dbg, f = t.foot, out = [];
      for (let s = 0; s < D.KEEP; s++) if (D.pSt[s]) out.push([+D.pX[s].toFixed(2), +D.pZ[s].toFixed(2), +D.meshYc(D.pX[s], D.pZ[s]).toFixed(2), D.pFl[s]]);
      return JSON.stringify({ foot: [f.pos.x, f.pos.y, f.pos.z].map((v) => +v.toFixed(2)), sun: [t.SUN.x, t.SUN.y, t.SUN.z].map((v) => +v.toFixed(2)), prints: out.slice(0, 8), n: out.length });
    });
    console.log('  ', info);
    // each print: its laid height against the drawn ground (a ray down onto the terrain), and the data the card holds
    console.log('  check', await ev(() => {
      const t = window.__t, D = t.STEPS._dbg, THREE = t.THREE, rc = new THREE.Raycaster(), out = [];
      const meshes = t.chunks.map((c) => c.mesh).filter((m) => m.visible);
      const g = D.mesh.geometry, pos = g.attributes.position.array, aA = g.attributes.aA.array, uv = g.attributes.aUv.array;
      for (let s = 0; s < D.KEEP; s++) {
        if (!D.pSt[s]) continue;
        rc.set(new THREE.Vector3(D.pX[s], 500, D.pZ[s]), new THREE.Vector3(0, -1, 0));
        const hit = rc.intersectObjects(meshes, false)[0];
        const v = s * 12 + 4;   // a middle vertex
        out.push({ s, ray: hit ? +hit.point.y.toFixed(3) : null, laid: +pos[v * 3 + 1].toFixed(3), mc: +D.meshYc(D.pX[s], D.pZ[s]).toFixed(3), str: +aA[v * 4 + 2].toFixed(2), born: +aA[v * 4].toFixed(1), life: aA[v * 4 + 1], dep: aA[v * 4 + 3], uv: [+uv[v * 2].toFixed(2), +uv[v * 2 + 1].toFixed(2)] });
      }
      return JSON.stringify({ origin: D.origin, meshPos: D.mesh.position.toArray(), drawRange: g.drawRange, vis: D.mesh.visible, parentVis: D.mesh.parent.visible, out });
    }));
    // a camera of our own, over the middle of the trail
    await ev(() => {
      const t = window.__t, S = t.STEPS, D = S._dbg, orig = S.update;
      let cx = 0, cz = 0, n = 0; for (let s = 0; s < D.KEEP; s++) if (D.pSt[s]) { cx += D.pX[s]; cz += D.pZ[s]; n++; }
      cx /= n; cz /= n; const cy = D.meshYc(cx, cz);
      window.__cam = { cx, cy, cz, h: 3.2, back: 1.2 };
      S.update = (dt) => { const K = window.__cam, cam = t.camera; cam.position.set(K.cx + K.back, K.cy + K.h, K.cz + K.back * 0.5); cam.up.set(0, 1, 0); cam.lookAt(K.cx, K.cy, K.cz); orig(dt); };
    });
    await gwait(0.4); await shot(`top-${id}`);
    if (process.env.BASIC) {
      console.log('  basic', await ev(() => {
        const t = window.__t, D = t.STEPS._dbg, m = D.mesh;
        m.__mat = m.material; m.material = new t.THREE.MeshBasicMaterial({ color: 0xff0000, depthTest: false, side: t.THREE.DoubleSide });
        const info = t.renderer.info;
        return JSON.stringify({ calls: info.render.calls, tris: info.render.triangles, progs: info.programs.length });
      }));
      await gwait(0.4); await shot(`top-${id}-basic`);
      console.log('  drawn?', await ev(async () => {
        const t = window.__t, D = t.STEPS._dbg, m = D.mesh; window.__drawn = 0;
        m.onBeforeRender = () => { window.__drawn++; };
        await new Promise((r) => setTimeout(r, 1500));
        const g = m.geometry, chain = []; let o = m; while (o) { chain.push(`${o.type}:${o.visible}`); o = o.parent; }
        return JSON.stringify({ drawn: window.__drawn, layers: m.layers.mask, camLayers: t.camera.layers.mask, chain, count: g.attributes.position.count, idx: g.index.count, dr: g.drawRange, wm: m.matrixWorld.elements.slice(12, 15), mat: m.material.type, p0: Array.from(g.attributes.position.array.slice(0, 6)).map((v) => +v.toFixed(2)) });
      }));
      await ev(() => { const m = window.__t.STEPS._dbg.mesh; m.material = m.__mat; });
    }
    if (process.env.PROBE) {
      // A: plain red, in the see-through list (after the ground), not depth tested: is the geometry there at all?
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mesh; m.__mat = m.material; m.material = new t.THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, depthTest: false, depthWrite: false, side: t.THREE.DoubleSide }); });
      await gwait(0.4); await shot(`top-${id}-probeA`);
      // B: the real material with every attribute sent whole again
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mesh; m.material = m.__mat; const g = m.geometry; for (const k in g.attributes) { const a = g.attributes[k]; a.clearUpdateRanges(); a.needsUpdate = true; } });
      await gwait(0.4); await shot(`top-${id}-probeB`);
      // C: red again, depth tested like the real one (polygon offset), in the see-through list
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mesh; m.material = new t.THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); });
      await gwait(0.4); await shot(`top-${id}-probeC`);
      await ev(() => { const m = window.__t.STEPS._dbg.mesh; m.material = m.__mat; });
    }
    if (process.env.PROBE2) {
      console.log('  props', await ev(() => {
        const t = window.__t, D = t.STEPS._dbg, P = t.renderer.properties.get(D.mat), U = P.uniforms || {}, g = D.mesh.geometry;
        let s0 = -1; for (let s = 0; s < D.KEEP; s++) if (D.pSt[s]) { s0 = s; break; }
        const v = s0 * 12 + 4, A = (n, k) => Array.from(g.attributes[n].array.slice(v * k, v * k + k)).map((x) => +x.toFixed(3));
        const prog = P.currentProgram;
        return JSON.stringify({ hasProg: !!prog, diag: prog && prog.diagnostics ? prog.diagnostics : null, uNow: U.uNow && U.uNow.value, uFar: U.uFar && U.uFar.value, uCamL: U.uCamL && U.uCamL.value.toArray().map((x) => +x.toFixed(2)), cam: t.camera.position.toArray().map((x) => +x.toFixed(2)), aA: A('aA', 4), aT: A('aT', 4), aK: A('aK', 2), aUv: A('aUv', 2), nrm: A('normal', 3), keys: Object.keys(g.attributes), blend: [D.mat.blending, D.mat.blendSrc, D.mat.blendDst], vis: D.mat.visible, side: D.mat.side, colorWrite: D.mat.colorWrite, opacity: D.mat.opacity });
      }));
      const variants = { nocollapse: 1, collapse: 2, nocollapseNormal: 3 };
      for (const [name, md] of Object.entries(variants)) {
        await ev((md) => {
          const t = window.__t, m = t.STEPS._dbg.mat;
          if (!m.__ob) m.__ob = m.onBeforeCompile;
          const ob = m.__ob;
          m.onBeforeCompile = (sh) => {
            ob(sh);
            let f = sh.fragmentShader, vs = sh.vertexShader;
            f = f.replace('if (kk < 0.004 && msk * vP.w * (1.0 - vP.z) < 0.003) discard;', '').replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', 'gl_FragColor = vec4(0.25, 0.25, 0.25, 1.0);');
            if (md !== 2) vs = vs.replace('if (aA.z <= 0.0 || a >= 1.0 || dc > uFar) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);', '');
            if (!/0\.25, 0\.25/.test(f)) console.error('PROBE2 frag replace failed');
            sh.fragmentShader = f; sh.vertexShader = vs;
          };
          if (md === 3) { m.__bl = m.__bl || [m.blending]; m.blending = t.THREE.NormalBlending; }
          m.customProgramCacheKey = () => 'probe2-' + md; m.needsUpdate = true;
        }, md);
        await gwait(0.5); await shot(`top-${id}-p2-${name}`);
        console.log('  ', name, await ev(() => { const t = window.__t, P = t.renderer.properties.get(t.STEPS._dbg.mat); return JSON.stringify({ key: P.currentProgram && P.currentProgram.cacheKey.slice(-12), prog: !!P.currentProgram }); }));
      }
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mat; m.onBeforeCompile = m.__ob; if (m.__bl) m.blending = m.__bl[0]; m.customProgramCacheKey = () => 'x'; m.needsUpdate = true; });
    }
    if (process.env.PROBE3) {
      await ev(() => { window.__t.STEPS._dbg.mesh.layers.set(5); }); await gwait(0.5); await shot(`top-${id}-p3-ref`);
      await ev(() => { window.__t.STEPS._dbg.mesh.layers.set(0); }); await gwait(0.5); await shot(`top-${id}-p3-real`);
      const V = [['grey', 'N', 0.25], ['b1', [208, 202], 0.25], ['b2', [200, 202], 0.25], ['b3', [208, 200], 0.25], ['b4', [208, 202], 1.0], ['b5', [208, 202], 0.5]];
      for (const [name, bl, out] of V) {
        await ev(([bl, out, name]) => {
          const t = window.__t, m = t.STEPS._dbg.mat, T = t.THREE;
          if (!m.__ob) { m.__ob = m.onBeforeCompile; m.__bl = [m.blending, m.blendSrc, m.blendDst]; }
          const ob = m.__ob;
          m.onBeforeCompile = (sh) => {
            ob(sh);
            sh.fragmentShader = sh.fragmentShader.replace('if (kk < 0.004 && msk * vP.w * (1.0 - vP.z) < 0.003) discard;', '').replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', `gl_FragColor = vec4(vec3(${out.toFixed(3)}), 1.0);`);
            sh.vertexShader = sh.vertexShader.replace('if (aA.z <= 0.0 || a >= 1.0 || dc > uFar) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);', '');
          };
          if (bl === 'N') m.blending = T.NormalBlending; else { m.blending = T.CustomBlending; m.blendSrc = bl[0]; m.blendDst = bl[1]; }
          m.customProgramCacheKey = () => 'probe3-' + name; m.needsUpdate = true;
        }, [bl, out, name]);
        await gwait(0.5); await shot(`top-${id}-p3-${name}`);
      }
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mat; m.onBeforeCompile = m.__ob; [m.blending, m.blendSrc, m.blendDst] = m.__bl; m.customProgramCacheKey = () => 'x'; m.needsUpdate = true; });
    }
    if (process.env.PROBE4) {
      // up close over one print, looking straight down
      await ev(() => { const D = window.__t.STEPS._dbg; let n = 0, s0 = 0; for (let s = 0; s < D.KEEP; s++) if (D.pSt[s] && n++ === 2) { s0 = s; break; } const K = window.__cam; K.cx = D.pX[s0]; K.cz = D.pZ[s0]; K.cy = D.meshYc(K.cx, K.cz); K.h = 0.75; K.back = 0.12; });
      await gwait(0.4); await ev(() => { window.__t.STEPS._dbg.mesh.layers.set(5); }); await gwait(0.4); await shot(`top-${id}-p4-ref`);
      await ev(() => { window.__t.STEPS._dbg.mesh.layers.set(0); }); await gwait(0.4); await shot(`top-${id}-p4-real`);
      const V = { mask: 'vec3(msk)', grad: 'vec3(0.5 + 0.5 * clamp(gr / 150.0, -1.0, 1.0), 0.5)', hgt: 'vec3(0.5 + 0.33 * h0)', nrm: 'normal * 0.5 + 0.5', ratio: 'clamp(ratio, 0.0, 2.0) * 0.5', lit: 'vec3(litRel.g / max(litFlat.g, 1e-4) * 0.5, litFlat.g * 4.0, pSh * 0.5)' };
      for (const [name, expr] of Object.entries(V)) {
        await ev(([name, expr]) => {
          const t = window.__t, m = t.STEPS._dbg.mat, T = t.THREE;
          if (!m.__ob) { m.__ob = m.onBeforeCompile; m.__bl = [m.blending, m.blendSrc, m.blendDst]; }
          const ob = m.__ob;
          m.onBeforeCompile = (sh) => {
            ob(sh);
            let f = sh.fragmentShader.replace('if (kk < 0.004 && msk * vP.w * (1.0 - vP.z) < 0.003) discard;', '');
            f = f.replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', `gl_FragColor = vec4(${expr}, 1.0);`);
            if (!f.includes(expr)) console.error('PROBE4 replace failed');
            sh.fragmentShader = f;
          };
          m.blending = T.NormalBlending;
          m.customProgramCacheKey = () => 'probe4-' + name; m.needsUpdate = true;
        }, [name, expr]);
        await gwait(0.5); await shot(`top-${id}-p4-${name}`);
      }
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mat; m.onBeforeCompile = m.__ob; [m.blending, m.blendSrc, m.blendDst] = m.__bl; m.customProgramCacheKey = () => 'x'; m.needsUpdate = true; });
    }
    for (const md of (process.env.DBGV || '').split(',').filter(Boolean).map(Number)) {
      await ev((md) => {
        const t = window.__t, m = t.STEPS._dbg.mat;
        if (!m.__ob) m.__ob = m.onBeforeCompile;
        const ob = m.__ob;
        m.onBeforeCompile = (sh) => {
          ob(sh);
          let f = sh.fragmentShader;
          if (md === 1) f = f.replace('if (kk < 0.004 && msk * vP.w * (1.0 - vP.z) < 0.003) discard;', '').replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', 'gl_FragColor = vec4(0.25, 0.25, 0.25, 1.0);');
          if (md === 2) f = f.replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', 'gl_FragColor = vec4(vec3(0.5 - 0.4 * msk), 1.0);');
          if (md === 3) f = f.replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', 'gl_FragColor = vec4(clamp(vec3(0.5) + 0.5 * vec3(vP.x - 1.0, vP.w - 1.0, vP.z - 1.0) * 5.0, 0.0, 1.0), 1.0);');
          if (md === 4) f = f.replace('if (kk < 0.004 && msk * vP.w * (1.0 - vP.z) < 0.003) discard;', '').replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', 'gl_FragColor = vec4(vec3(tx.a * 0.5 + 0.25), 1.0);');
          sh.fragmentShader = f;
        };
        m.customProgramCacheKey = () => 'dbg' + md; m.needsUpdate = true;
      }, md);
      await gwait(0.4); await shot(`top-${id}-dbg${md}`);
    }
    await ev(() => { window.__cam.h = 1.4; window.__cam.back = 1.6; }); await gwait(0.4); await shot(`top-${id}-low`);
    if (process.env.FADE) for (const h of process.env.FADE.split(',').map(Number)) { await ev((h) => { window.__off = h * 3600; }, h); await gwait(0.3); await shot(`top-${id}-${h}h`); }
    console.log('  errs', errs());
  }

  if (part === 'DIAG') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await landOn(process.env.WORLD || 'earth'); await gwait(1.2);
    console.log(await ev(() => {
      const t = window.__t, P = t.P, z0 = P.pos.z - 90, out = [];
      for (const dz of [0, 200, 400, 800]) { const z = z0 - dz, cx = t.pathX(z), row = []; for (let d = -150; d <= 150; d += 15) row.push(+t.heightAt(cx + d, z).toFixed(1)); out.push(`z${Math.round(z)} cx${Math.round(cx)}: ${row.join(' ')}`); }
      return JSON.stringify({ th: t.TH.id, body: t.world.body, mode: t.world.mode, pos: P.pos.toArray().map((v) => +v.toFixed(1)), liquid: t.TH.liquid, cut: !!t.CUT.playing, pilot: t.pilot.mode }) + '\n' + out.join('\n');
    }));
  }

  if (part === 'BACK47') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await ev((n) => { window.__span = n; }, +(process.env.SPAN || 40));
    const id = process.env.WORLD || 'moon';
    await landOn(id); await gwait(1.2);
    console.log(id, await getOutFlat());
    const yaw0 = +(process.env.YAW || 1.57);
    await look(yaw0, -0.3); await gwait(0.5);
    await walk(+(process.env.SEC || 5), false); await gwait(1.2);
    await look(yaw0 + Math.PI, -0.6); await gwait(0.8); await shot(`back47-${id}`);
    console.log('  errs', errs());
  }

  // the dust off each step, seen from beside the astronaut's boots while walking
  if (part === 'DUST') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await ev((n) => { window.__span = n; }, +(process.env.SPAN || 40));
    const id = process.env.WORLD || 'moon';
    await landOn(id); await gwait(1.2);
    console.log(id, await getOutFlat());
    if (!process.env.GOD) await ev(() => { window.__t.admin.god = false; });
    // the clearest way on: the walk ahead that rises and falls least, rocks included
    const yaw0 = process.env.YAW ? +process.env.YAW : await ev(() => {
      const t = window.__t, f = t.foot; let best = 0, bs = 1e9;
      for (let k = 0; k < 16; k++) {
        const y = k * Math.PI / 8, fx = -Math.sin(y), fz = -Math.cos(y); let mx = 0, prev = t.footGround(f.pos.x, f.pos.z);
        for (let d = 0.5; d <= 22; d += 0.5) { const h = t.footGround(f.pos.x + fx * d, f.pos.z + fz * d); mx = Math.max(mx, Math.abs(h - prev)); prev = h; }
        if (mx < bs) { bs = mx; best = y; }
      }
      return [best, bs];
    }).then(([y, bs]) => { console.log('  clearest yaw', y.toFixed(2), 'max step', bs.toFixed(3)); return y; });
    await look(yaw0, -0.3); await gwait(0.5);
    await ev(() => { window.__t.keys.add('KeyW'); if (window.__sprint) window.__t.keys.add('ShiftLeft'); });
    await gwait(1.4);
    await ev(([side, back, hgt]) => {
      const t = window.__t, S = t.STEPS, orig = S.update, f = t.foot;
      S.__o = orig;
      S.update = (dt) => {
        const fw = new t.THREE.Vector3(-Math.sin(f.yaw), 0, -Math.cos(f.yaw)), rt = new t.THREE.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
        const g = t.footGround(f.pos.x, f.pos.z), cam = t.camera, cx = f.pos.x + rt.x * side + fw.x * back, cz = f.pos.z + rt.z * side + fw.z * back;
        cam.position.set(cx, Math.max(g, t.footGround(cx, cz)) + hgt, cz);
        cam.up.set(0, 1, 0); cam.lookAt(f.pos.x + fw.x * 0.5, g + 0.25, f.pos.z + fw.z * 0.5);
        if (window.__fov && cam.fov !== window.__fov) { cam.fov = window.__fov; cam.updateProjectionMatrix(); }
        orig(dt);
      };
    }, [+(process.env.SIDE || 2.4), +(process.env.BACKOFF || 0.6), +(process.env.HGT || 0.55)]);
    await ev((v) => { window.__fov = v; }, +(process.env.FOV || 0));
    if (process.env.DRED) await ev(() => {
      const t = window.__t, m = t.STEPS._dbg.dPts.material;
      m.__fs = m.fragmentShader; m.__vs = m.vertexShader;
      m.fragmentShader = 'varying vec4 vC; void main(){ gl_FragColor = vec4(4.0, 0.0, 0.0, 1.0); }';
      m.vertexShader = m.vertexShader.replace('gl_PointSize = clamp(ps, 1.5, 256.0);', 'gl_PointSize = clamp(ps * 3.0, 4.0, 256.0);');
      m.needsUpdate = true;
    });
    const dstats = () => ev(() => {
      const t = window.__t, D = t.STEPS._dbg, P = D.dPts, g = P.geometry, pos = g.attributes.position.array, sz = g.attributes.aSize.array, col = g.attributes.aCol.array, L = g.attributes.aL.array;
      const cam = t.camera, f = t.foot, u = P.material.uniforms, v = new t.THREE.Vector3(), fw = [-Math.sin(f.yaw), -Math.cos(f.yaw)];
      cam.updateMatrixWorld();
      const S = { grain: [], fine: [], cloud: [] };
      for (let i = 0; i < sz.length; i++) {
        if (sz[i] <= 0) continue;
        const kind = L[i * 3 + 1] < 0.3 ? 'grain' : L[i * 3 + 1] < 0.6 ? 'fine' : 'cloud';
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        v.set(x, y, z); const d = v.distanceTo(cam.position); v.project(cam);
        const on = Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1;
        S[kind].push([y - t.footGround(x, z), (x - f.pos.x) * fw[0] + (z - f.pos.z) * fw[1], sz[i] * u.uScale.value / d, col[i * 4 + 3], on ? 1 : 0, L[i * 3]]);
      }
      const out = {};
      for (const k in S) { const a = S[k]; if (!a.length) continue; const m = (j) => +(a.reduce((s, r) => s + r[j], 0) / a.length).toFixed(2); out[k] = { n: a.length, on: a.reduce((s, r) => s + r[4], 0), lit: m(5), hgt: m(0), ahead: m(1), px: m(2), alpha: m(3), maxH: +Math.max(...a.map((r) => r[0])).toFixed(2) }; }
      return JSON.stringify(out);
    });
    const dprobe = () => ev(() => {
      const t = window.__t, D = t.STEPS._dbg, P = D.dPts, g = P.geometry, pos = g.attributes.position.array, sz = g.attributes.aSize.array, col = g.attributes.aCol.array, L = g.attributes.aL.array;
      const cam = t.camera, u = P.material.uniforms, v = new t.THREE.Vector3(), out = [];
      cam.updateMatrixWorld();
      const W = t.renderer.domElement.width, H = t.renderer.domElement.height;
      let n = 0, onScr = 0;
      for (let i = 0; i < sz.length; i++) {
        if (sz[i] <= 0) continue; n++;
        v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); const d = v.distanceTo(cam.position); v.project(cam);
        const ps = sz[i] * u.uScale.value / d, on = Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; if (on) onScr++;
        if (out.length < 10) out.push([Math.round((v.x + 1) * 640), Math.round((1 - v.y) * 360), +ps.toFixed(1), +col[i * 4 + 3].toFixed(2), +d.toFixed(2), +L[i * 3].toFixed(1), +L[i * 3 + 1].toFixed(1), +(pos[i * 3 + 1] - t.footGround(pos[i * 3], pos[i * 3 + 2])).toFixed(3)]);
      }
      return JSON.stringify({ n, onScr, W, H, uScale: +u.uScale.value.toFixed(1), fov: cam.fov, sunC: u.uSunC.value.toArray().map((x) => +x.toFixed(3)), amb: u.uAmb.value.toArray().map((x) => +x.toFixed(3)), rgb: [col[0], col[1], col[2]].map((x) => +x.toFixed(3)), vis: P.visible, layers: P.layers.mask, parentVis: P.parent.visible, inScene: (() => { let o = P; while (o.parent) o = o.parent; return o === t.scene; })(), out });
    });
    const p0 = await ev(() => window.__t.foot.pos.toArray());
    for (let k = 0; k < 4; k++) { await gwait(0.28); if (process.env.DPROBE) console.log('  dprobe', k, await dprobe()); console.log('  dstats', k, await dstats()); await shot(`dust-${id}-${k}`); }
    console.log('  moved', await ev((p0) => +window.__t.foot.pos.distanceTo(new window.__t.THREE.Vector3(...p0)).toFixed(2), p0), 'm in 1.12 s of game time');
    console.log('  walking', await stat());
    console.log('  speed', await ev(() => new Promise((res) => { const f = window.__t.foot, a = f.pos.clone(), t0 = performance.now(); setTimeout(() => res(JSON.stringify({ v: +(f.pos.distanceTo(a) / ((performance.now() - t0) / 1000)).toFixed(2), grounded: f.grounded, sun: [window.__t.SUN.x, window.__t.SUN.y, window.__t.SUN.z].map((x) => +x.toFixed(2)), camDir: window.__t.camera.getWorldDirection(new window.__t.THREE.Vector3()).toArray().map((x) => +x.toFixed(2)) })), 500); })));
    if (process.env.FP) {   // first person, looking down at the boots while still walking
      await ev(() => { const t = window.__t, S = t.STEPS; if (S.__o) S.update = S.__o; });
      let k = 0;
      for (const pp of (process.env.FPP || '-1.05').split(',').map(Number)) { await look(null, pp); for (let j = 0; j < 2; j++, k++) { await gwait(0.3); console.log('  fp dstats', k, await dstats()); await shot(`dust-${id}-fp${k}`); } }
    }
    await ev(() => { const k = window.__t.keys; k.delete('KeyW'); k.delete('ShiftLeft'); });
    await gwait(0.5); await shot(`dust-${id}-stop`);
    await gwait(1.5); await shot(`dust-${id}-settled`);
    console.log('  after', await stat());
    console.log('  errs', errs());
  }

  // one step's dust in front of a still camera: a shot before, then shots through its flight, each against the before
  if (part === 'PUFF') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await ev((n) => { window.__span = n; }, +(process.env.SPAN || 40));
    const id = process.env.WORLD || 'moon';
    if (id !== 'earth' || process.env.LAND_EARTH) { await landOn(id); await gwait(1.2); }
    console.log(id, await getOutFlat());
    await ev(() => { window.__t.admin.god = false; });
    const yaw0 = +(process.env.YAW || 0), pitch = +(process.env.PITCH || -0.75);
    await look(yaw0, pitch); await gwait(1.0);
    const kick = (k, sp) => ev(([k, sp]) => {
      const t = window.__t, f = t.foot, fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
      const x = f.pos.x + fx * (+window.__pd || 1.3), z = f.pos.z + fz * (+window.__pd || 1.3);
      const gr = t.STEPS._dbg.groundAt(x, z, false);
      t.STEPS._dbg.kick(x, z, fx * sp, fz * sp, k);
      return JSON.stringify({ ground: +gr.toFixed(3), emg: t.EMG ? Object.keys(t.EMG).slice(0, 6) : null, sun: [t.SUN.x, t.SUN.y, t.SUN.z].map((v) => +v.toFixed(2)), fwd: [fx, fz].map((v) => +v.toFixed(2)) });
    }, [k, sp]);
    await ev((d) => { window.__pd = d; }, +(process.env.PD || 1.3));
    if (process.env.DMAG) await ev(() => {
      const t = window.__t, m = t.STEPS._dbg.dPts.material;
      m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4(col, ', 'gl_FragColor = vec4(vec3(3.0, 0.0, 3.0), ');
      m.needsUpdate = true;
    });
    const scr = () => ev(() => {
      const t = window.__t, D = t.STEPS._dbg, g = D.dPts.geometry, pos = g.attributes.position.array, sz = g.attributes.aSize.array, L = g.attributes.aL.array, col = g.attributes.aCol.array, cam = t.camera, v = new t.THREE.Vector3(), out = [];
      cam.updateMatrixWorld();
      for (let i = 0; i < sz.length; i++) { if (sz[i] <= 0) continue; v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); const d = v.distanceTo(cam.position); v.project(cam); out.push([L[i * 3 + 1] > 0.3 ? 'f' : 'g', Math.round((v.x + 1) * 640), Math.round((1 - v.y) * 360), +(sz[i] * D.dPts.material.uniforms.uScale.value / d * 1280 / t.renderer.domElement.width).toFixed(1), +col[i * 4 + 3].toFixed(2)]); }
      return out;
    });
    if (process.env.CAM === 'side') await ev(() => {
      const t = window.__t, S = t.STEPS, orig = S.update, f = t.foot, fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw), d = +window.__pd || 1.3;
      const px = f.pos.x + fx * d, pz = f.pos.z + fz * d, rx = Math.cos(f.yaw), rz = -Math.sin(f.yaw), g = t.footGround(px, pz);
      S.__o = orig;
      S.update = (dt) => { const cam = t.camera; cam.position.set(px + rx * 2.0 - fx * 0.4, Math.max(g, t.footGround(px + rx * 2, pz + rz * 2)) + 0.5, pz + rz * 2.0 - fz * 0.4); cam.up.set(0, 1, 0); cam.lookAt(px + fx * 0.4, g + 0.15, pz + fz * 0.4); orig(dt); };
    });
    if (process.env.SLOW) await ev(() => { window.__t.admin.slow = true; });
    const T = (process.env.TIMES || '0.05,0.12,0.2,0.3,0.45,0.65').split(',').map(Number);
    for (const [n, k, sp] of [['walk', 1, +(process.env.SP || 0)], ['jump', 2.5, 0]]) {
      await gwait(0.3); await shot(`puff-${id}-${n}-base`);
      const t0 = await ev(() => window.__t.time);
      console.log('  kick', n, await kick(k, sp));
      if (process.env.SHADE) console.log('  shade', await ev(() => {
        const t = window.__t, D = t.STEPS._dbg, P = D.dPts, g = P.geometry, u = P.material.uniforms, cam = t.camera, T = t.THREE;
        const pos = g.attributes.position.array, sz = g.attributes.aSize.array, col = g.attributes.aCol.array, L = g.attributes.aL.array;
        cam.updateMatrixWorld();
        let i = -1; for (let j = 0; j < sz.length; j++) if (sz[j] > 0 && L[j * 3 + 1] > 0.3 && L[j * 3 + 1] < 0.6) { i = j; break; }
        if (i < 0) return 'no fine';
        const mv = new T.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(cam.matrixWorldInverse), dir = mv.clone().normalize();
        const sv = u.uSunV.value, ct = dir.dot(sv), ph = 0.85 + 0.7 * Math.pow(Math.max(0, -ct), 3) + 1.8 * Math.pow(Math.max(0, ct), 4);
        const lam = (0.8 + 0.2 * sv.z) * ph, c = [0, 1, 2].map((k) => col[i * 4 + k] * (u.uSunC.value.toArray()[k] * L[i * 3] * lam + u.uAmb.value.toArray()[k]));
        const glAttr = t.renderer.attributes ? null : null;
        return JSON.stringify({ aCol: [col[i * 4], col[i * 4 + 1], col[i * 4 + 2], col[i * 4 + 3]].map((v) => +v.toFixed(3)), aL: [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]].map((v) => +v.toFixed(2)), sunC: u.uSunC.value.toArray().map((v) => +v.toFixed(2)), amb: u.uAmb.value.toArray().map((v) => +v.toFixed(3)), sunV: sv.toArray().map((v) => +v.toFixed(2)), ct: +ct.toFixed(2), ph: +ph.toFixed(2), lam: +lam.toFixed(2), col: c.map((v) => +v.toFixed(3)), exposure: t.renderer.toneMappingExposure, tm: t.renderer.toneMapping, aLver: g.attributes.aL.version, sunI: t.sunLight.intensity, sunCol: t.sunLight.color.toArray().map((v) => +v.toFixed(2)) });
      }));
      for (const dt of T) { await page.waitForFunction((t) => window.__t.time >= t, t0 + dt, { polling: 50 }); const sc = await scr(); fs.writeFileSync(`puff-${tag}-${n}-${dt}.json`, JSON.stringify(sc)); await shot(`puff-${id}-${n}-${dt}`); }
      console.log('  stats', n, await (async () => { const r = await ev(() => { const t = window.__t, D = t.STEPS._dbg, g = D.dPts.geometry, sz = g.attributes.aSize.array; let n = 0; for (let i = 0; i < sz.length; i++) if (sz[i] > 0) n++; return n; }); return r; })());
      await gwait(2.0);
    }
    console.log('  errs', errs());
  }

  // walk a trail, then turn round and look back along it as a player would
  if (part === 'BACK') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await ev((n) => { window.__span = n; }, +(process.env.SPAN || 40));
    const id = process.env.WORLD || 'moon';
    await landOn(id); await gwait(1.2);
    console.log(id, await getOutFlat());
    const yaw0 = +(process.env.YAW || 1.57);
    await look(yaw0, -0.3); await gwait(0.5);
    await walk(+(process.env.SEC || 5), false); await gwait(1.2);
    if (process.env.RETRACE) {
      // back along the same line, the new prints landing on the old ones, then out along it again to look back over both
      await look(yaw0 + Math.PI, -0.3); await gwait(0.3);
      await walk(+(process.env.SEC || 5) * 0.8, false); await gwait(0.5);
      await look(yaw0, -0.3); await gwait(0.3);
      await walk(+(process.env.SEC || 5) * 0.4, false); await gwait(1.2);
    }
    console.log('  prints', await ev(() => window.__t.STEPS.count));
    if (process.env.TRDBG) console.log('  trmap', await ev(() => {
      const t = window.__t, D = t.STEPS._dbg, rt = D.trRT, W = rt.width, buf = new Uint8Array(W * W * 4);
      let err = null; try { t.renderer.readRenderTargetPixels(rt, 0, 0, W, W, buf); } catch (e) { err = String(e); }
      let nz = 0, mx = 0, sum = 0; for (let i = 0; i < W * W; i++) { const v = buf[i * 4]; if (v > 8) nz++; if (v > mx) mx = v; sum += v; }
      const P = D.TU.uTrP.value, gl = t.renderer.getContext();
      return JSON.stringify({ err, W, nz, mx, sum, uTrP: P.toArray().map((x) => +x.toFixed(3)), cam: t.camera.position.toArray().map((x) => +x.toFixed(1)), mapTex: D.TU.uTrMap.value === rt.texture, glErr: gl.getError() });
    }));
    if (process.env.SHOWRED) {
      await look(yaw0 + Math.PI, -0.35);
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mesh; m.__mat = m.material; m.material = new t.THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); });
      await gwait(0.8); await shot(`back-${id}-red`);
      await ev(() => { const m = window.__t.STEPS._dbg.mesh; m.material = m.__mat; });
    }
    if (process.env.DBGX) {
      await look(yaw0 + Math.PI, -0.35);
      for (const [k, expr] of process.env.DBGX.split(';').entries()) {
        await ev(([k, expr]) => {
          const t = window.__t, m = t.STEPS._dbg.mat, T = t.THREE;
          if (!m.__ob) { m.__ob = m.onBeforeCompile; m.__bl = [m.blending, m.blendSrc, m.blendDst]; }
          const ob = m.__ob;
          m.onBeforeCompile = (sh) => {
            ob(sh);
            let f = sh.fragmentShader.replace('if (kk < 0.004 && msk * vP.w * (1.0 - vP.z) < 0.003) discard;', '');
            f = f.replace('gl_FragColor = vec4(clamp(ratio, 0.0, 2.0) * 0.5, 1.0);', `gl_FragColor = vec4(${expr}, 1.0);`);
            f = f.replace('float pSh = 1.0, pAO = 1.0;', 'float pSh = 1.0, pAO = 1.0; vec3 dbgA = vec3(0.5);')
              .replace('pSh = 1.0 - 0.92 * mix(smoothstep(0.0, 0.2, occ), shF, smoothstep(2.0, 4.5, pLod));', 'pSh = 1.0 - 0.92 * mix(smoothstep(0.0, 0.2, occ), shF, smoothstep(2.0, 4.5, pLod)); dbgA = vec3(shF, smoothstep(0.0, 0.2, occ), smoothstep(2.0, 4.5, pLod));');
            if (!f.includes(expr)) console.error('DBGX replace failed');
            sh.fragmentShader = f;
          };
          m.blending = T.NormalBlending; m.customProgramCacheKey = () => 'dbgx-' + k; m.needsUpdate = true;
        }, [k, expr]);
        await gwait(0.8); await shot(`back-${id}-dbgx${k}`);
      }
      await ev(() => { const t = window.__t, m = t.STEPS._dbg.mat; m.onBeforeCompile = m.__ob; [m.blending, m.blendSrc, m.blendDst] = m.__bl; m.customProgramCacheKey = () => 'x'; m.needsUpdate = true; });
    }
    if (process.env.HIDECHK) {
      await look(yaw0 + Math.PI, -0.6);
      await ev(() => { window.__t.STEPS._dbg.tr = false; }); await gwait(0.8); await shot(`back-${id}-chk-troff`);
      await ev(() => { window.__t.STEPS._dbg.mesh.layers.set(5); }); await gwait(0.8); await shot(`back-${id}-chk-nomesh`);
      await ev(() => { const t = window.__t; t.STEPS._dbg.mesh.layers.set(0); t.STEPS._dbg.tr = true; });
      console.log('  near', await ev(() => { const t = window.__t, out = []; t.scene.traverse((o) => { if (!o.visible || !o.isMesh) return; const p = new t.THREE.Vector3(); o.getWorldPosition(p); const d = p.distanceTo(t.camera.position); if (d < 12) out.push(`${o.name || o.type}:${o.geometry.type}:${d.toFixed(1)}:${o.material.type}:${o.material.color ? o.material.color.getHexString() : ''}`); }); return out.slice(0, 30).join(' | '); }));
    }
    if (process.env.TROFF) { await look(yaw0 + Math.PI, -0.35); await ev(() => { window.__t.STEPS._dbg.tr = false; }); await gwait(0.8); await shot(`back-${id}-troff`); await ev(() => { window.__t.STEPS._dbg.tr = true; }); }
    for (const [k, p] of (process.env.PITCH || '-0.35,-0.6').split(',').map(Number).entries()) {
      await look(yaw0 + Math.PI, p); await gwait(0.8); await shot(`back-${id}-${k}`);
      if (k === 0) console.log('  onscreen', await ev(() => {
        const t = window.__t, D = t.STEPS._dbg, cam = t.camera, v = new t.THREE.Vector3(), out = [];
        const g = D.mesh.geometry, aA = g.attributes.aA.array;
        for (let s = 0; s < D.KEEP; s++) if (D.pSt[s]) { v.set(D.pX[s], D.meshYc(D.pX[s], D.pZ[s]), D.pZ[s]); const d = v.distanceTo(cam.position); v.project(cam); out.push([s, D.pSt[s], +d.toFixed(1), Math.round((v.x + 1) * 640), Math.round((1 - v.y) * 360), +D.pStr[s].toFixed(2), +aA[(s * 12 + 4) * 4 + 2].toFixed(2)]); }
        return JSON.stringify(out);
      }));
    }
    console.log('  errs', errs());
  }

  // the clock pushed on: Earth's prints fading over a day, the Moon's staying
  if (part === 'FADE') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const id = process.env.WORLD || 'earth';
    if (id !== 'earth') { await landOn(id); await gwait(1.2); }
    console.log(id, await getOutFlat());
    await gwait(1.0);
    await walk(4.5, false);
    await gwait(1.5);
    const yaw = await ev(() => window.__t.foot.yaw);
    await look(yaw + Math.PI, -0.8);
    const HRS = (process.env.HOURS || '0,3,8,14,20,26').split(',').map(Number);
    for (const h of HRS) {
      await ev((h) => { window.__off = h * 3600; }, h);
      await gwait(0.4);
      await shot(`fade-${id}-${String(h).padStart(5, '0')}h`);
    }
    if (process.env.CHKEND) {
      // what is left at the last hour: the trodden-ground map's strongest texel, then the same view with the prints'
      // map off, and with the print patches hidden too
      console.log('  trmap at the end', await ev(() => {
        const t = window.__t, D = t.STEPS._dbg, rt = D.trRT, W = rt.width, buf = new Uint8Array(W * W * 4);
        try { t.renderer.readRenderTargetPixels(rt, 0, 0, W, W, buf); } catch (e) { return String(e); }
        let nz = 0, mx = 0; for (let i = 0; i < W * W; i++) { const v = buf[i * 4]; if (v > 8) nz++; if (v > mx) mx = v; }
        return JSON.stringify({ nz, mx, now: +D.nowS().toFixed(0), T0: D.T0 });
      }));
      await ev(() => { window.__t.STEPS._dbg.tr = false; }); await gwait(0.4); await shot(`fade-${id}-end-troff`);
      await ev(() => { window.__t.STEPS._dbg.mesh.layers.set(5); }); await gwait(0.4); await shot(`fade-${id}-end-none`);
      await ev(() => { const D = window.__t.STEPS._dbg; D.mesh.layers.set(0); D.tr = true; });
    }
    await ev(() => { window.__off = 0; });
    console.log('  ', await stat(), 'errs', errs());
  }

  // kept per world: away to Mars and back; on Earth, gone once their day is up
  if (part === 'SAVE') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    if (!process.env.SKIPMOON) {
    await landOn('moon'); await gwait(1.2);
    console.log('moon', await getOutFlat()); await gwait(1.0);
    await walk(4, false); await gwait(0.5);
    const before = JSON.parse(await stat());
    await ev(() => window.__t.STEPS.save());
    const keyInfo = await ev(() => { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/prints/.test(k)) ks.push(`${k}:${localStorage.getItem(k).length}`); } return ks.join(' '); });
    console.log('  walked', JSON.stringify(before), 'saved', keyInfo);
    await ev(() => { const t = window.__t; t.board(); t.pilot.mode = 'air'; });
    await landOn('mars'); await gwait(1.5);
    console.log('  on mars', await stat());
    await landOn('moon'); await gwait(2.0);
    const after = JSON.parse(await stat());
    console.log('  back on the moon', JSON.stringify(after), after.kept === before.kept ? 'SAME COUNT' : 'COUNT DIFFERS');
    // a year later the Moon's are still there
    await ev(() => { window.__off = 365 * 86400; });
    await landOn('mars'); await gwait(1.2); await landOn('moon'); await gwait(1.5);
    console.log('  a year on, the moon', await stat());
    await ev(() => { window.__off = 0; });
    }
    // Earth: walk, save, then two days on: none left
    if (process.env.ONLYEARTH !== '0') {
    if (!process.env.SKIPMOON) { await landOn('earth'); await gwait(1.5); }
    await ev(() => { window.__span = 16; });
    console.log('earth', await getOutFlat(), await ev(() => JSON.stringify(window.__t.P.pos.toArray().map((v) => +v.toFixed(1)))), 'water', await ev(() => window.__t.TH.liquid)); await gwait(1.0);
    await ev(() => { window.__span = 0; });
    await walk(3, false); await gwait(0.5);
    console.log('  walked', await stat());
    await ev(() => { const t = window.__t; t.board(); t.pilot.mode = 'air'; });
    await landOn('mars'); await gwait(1.2);
    await ev(() => { window.__off = 3 * 3600; });
    await landOn('earth'); await gwait(1.5);
    console.log('  three hours on, earth', await stat());
    await landOn('mars'); await gwait(1.2);
    await ev(() => { window.__off = 2 * 86400; });
    await landOn('earth'); await gwait(1.5);
    console.log('  two days on, earth', await stat());
    await ev(() => { window.__off = 0; });
    }
    console.log('  index', await ev(() => localStorage.getItem('sunfall-prints')), 'errs', errs());
  }

  // each game mode keeps its own prints: Normal's must not show up in Free (or be saved under Free's keys)
  if (part === 'MODES') {
    const keys = () => ev(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/prints/.test(k)) o[k] = /\/[a-z]+$/.test(k) && !/sunfall-prints$/.test(k) ? localStorage.getItem(k).length / 4 * 3 / 16 : localStorage.getItem(k); } return JSON.stringify(o); });
    const count = () => ev(() => `${window.__t.MODE}: ${window.__t.STEPS.count}`);
    const reboot = async () => { await page.reload(); await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled); await page.waitForTimeout(2500); };
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('normal, earth', await getOutFlat()); await gwait(1.0);
    await walk(3, false); await gwait(0.5);
    await ev(() => window.__t.STEPS.save());
    console.log('  walked', await count(), 'keys', await keys());
    await reboot();
    console.log('  title after reload', await count());
    await ev(() => window.__t.switchMode('free')); await page.waitForTimeout(1500);
    console.log('  switched at the title', await count(), 'keys', await keys());
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('free, earth', await getOutFlat()); await gwait(1.0);
    await walk(2, false); await gwait(0.5);
    await ev(() => window.__t.STEPS.save());
    console.log('  walked', await count(), 'keys', await keys());
    await reboot();
    console.log('  title after reload', await count());
    await ev(() => window.__t.switchMode('normal')); await page.waitForTimeout(1500);
    console.log('  back to normal at the title', await count(), 'keys', await keys(), 'errs', errs());
  }

  // the same, quicker: prints laid straight onto the canyon floor at the title, then the modes switched back and forth
  if (part === 'GDBG') {
    await page.waitForTimeout(1500);
    console.log(await ev(() => {
      const t = window.__t, D = t.STEPS._dbg, cp = t.camera.position, out = [];
      out.push(`body ${t.world.body} th ${t.TH.id} mode ${t.world.mode} state ${t.state} MODE ${t.MODE} liquid ${t.TH.liquid} cam ${cp.x.toFixed(1)},${cp.y.toFixed(1)},${cp.z.toFixed(1)}`);
      out.push('WORLD keys ' + Object.keys(D.WORLD).join(',') + ' soft(earth) ' + (D.WORLD[t.TH.id] || D.WORLD.earth).soft);
      for (const dz of [-30, -60]) for (const dx of [-40, -20, -8, 0, 8, 20, 40]) {
        const z = cp.z + dz, x = t.pathX(z) + dx;
        out.push(`dz ${dz} dx ${dx}: g ${D.groundAt(x, z, false).toFixed(3)} y ${t.heightAt ? (+t.heightAt(x, z)).toFixed(2) : '?'} meshYc ${D.meshYc(x, z).toFixed(2)}`);
      }
      const before = t.STEPS.count; t.STEPS.land(t.pathX(cp.z - 30) + 20, cp.z - 30, 0, 2.5); out.push(`land +20: ${before} -> ${t.STEPS.count}`);
      return out.join('\n');
    }));
  }

  if (part === 'MODES2') {
    const count = () => ev(() => `${window.__t.MODE}: ${window.__t.STEPS.count}`);
    // (off the river in the middle: no prints in water) out to either side until the ground takes them
    const lay = (n) => ev((n) => { const t = window.__t, G = t.STEPS._dbg.groundAt, z0 = t.camera.position.z; let k = 0; for (let dz = 30; dz < 3000 && k < n; dz += 7) for (let dx = -160; dx <= 160 && k < n; dx += 4) { const z = z0 - dz, x = t.pathX(z) + dx; if (!(G(x, z, false) >= 0.2)) continue; const before = t.STEPS.count; t.STEPS.land(x, z, 0, 2.5); if (t.STEPS.count > before) { k++; dx += 12; } } return k; }, n);
    const keys = () => ev(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/prints\//.test(k)) o[k] = Math.round(localStorage.getItem(k).length / 4 * 3 / 16); } return JSON.stringify(o); });
    await page.waitForTimeout(1500);
    console.log('title', await count(), 'state', await ev(() => window.__t.state), 'mode', await ev(() => window.__t.world.mode));
    console.log('  laid', await lay(6)); await ev(() => window.__t.STEPS.save());
    console.log('  normal', await count(), await keys());
    for (const m of ['free', 'normal', 'free', 'hardcore', 'normal']) {
      await ev((m) => window.__t.switchMode(m), m); await page.waitForTimeout(1200);
      console.log('  switched to', await count(), await keys());
      if (m === 'free' && !(await ev(() => window.__laidFree))) { console.log('    laid', await lay(4)); await ev(() => { window.__laidFree = 1; window.__t.STEPS.save(); }); console.log('   ', await count(), await keys()); }
    }
    console.log('  errs', errs());
  }

  if (part === 'RELOAD') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await landOn('moon'); await gwait(1.2);
    console.log('moon', await getOutFlat()); await gwait(1.0);
    await walk(3, false); await gwait(6.0);   // past the 5 s save
    const before = await stat();
    console.log('  before reload', before);
    await page.reload();
    await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await landOn('moon'); await gwait(2.0);
    console.log('  after reload', await stat(), 'errs', errs());
  }

  // the opening film: prints and dust in the street, gone once it ends
  if (part === 'FILM') {
    await ev(() => window.__t.CUT.play());
    const T = (process.env.TIMES || '12,20,30').split(',').map(Number);
    let t0 = await ev(() => window.__t.CUT.t);
    for (const tt of T) {
      await page.waitForFunction((x) => window.__t.CUT.t >= x || !window.__t.CUT.playing, tt, { polling: 100, timeout: 300000 });
      console.log('  t', tt, await stat());
      await shot(`film-${tt}`);
    }
    // a look down at the street from above, as a fixed camera
    if (process.env.OVER) {
      await ev(() => {
        const t = window.__t, C = t.CUT, orig = C.update;
        C.update = (dt) => { orig(dt); const cam = t.camera, z = -200, x = t.pathX(z) + t.TOWN.D0 + 60; cam.position.set(x - 6, t.TOWN.H(z) + 5, z + 6); cam.up.set(0, 1, 0); cam.lookAt(x, t.TOWN.H(z), z - 2); };
      });
      await gwait(0.5); await shot('film-over');
    }
    await ev(() => window.__t.CUT.skip());
    await gwait(1.0);
    console.log('  after the film', await stat(), 'errs', errs());
  }

  if (part === 'FILM47') {
    await ev(() => window.__t.CUT.play());
    for (const tt of (process.env.TIMES || '8,10').split(',').map(Number)) {
      await page.waitForFunction((x) => window.__t.CUT.t >= x || !window.__t.CUT.playing, tt, { polling: 100, timeout: 300000 });
      await shot(`film47-${tt}`);
    }
    console.log('  errs', errs());
  }

  if (part === 'PERF') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const id = process.env.WORLD || 'moon';
    if (id !== 'earth') { await landOn(id); await gwait(1.2); }
    console.log(id, await getOutFlat()); await gwait(1.0);
    await look(null, -0.7); await gwait(0.5);
    const none = await fps();
    // a full world of prints, most of them in view
    const t0 = Date.now();
    await ev(() => { const t = window.__t, f = t.foot; for (let i = 0; i < 1300; i++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 28; t.STEPS.land(f.pos.x + Math.sin(a) * r * 0.6, f.pos.z - Math.abs(Math.cos(a)) * r, Math.random() * 6.28, 2.5); } });
    console.log('  laid', await stat(), 'in', Date.now() - t0, 'ms');
    await gwait(2.5);
    const full = await fps();
    await shot(`perf-${id}`);
    if (process.env.DUSTCHK) {
      console.log('  dust at the shot', await ev(() => {
        const t = window.__t, D = t.STEPS._dbg, g = D.dPts.geometry, sz = g.attributes.aSize.array, L = g.attributes.aL.array;
        let n = 0, soft = 0; for (let i = 0; i < sz.length; i++) if (sz[i] > 0) { n++; if (L[i * 3 + 1] > 0.3) soft++; }
        return JSON.stringify({ alive: n, soft, visible: D.dPts.visible, time: +t.time.toFixed(2) });
      }));
      await ev(() => { window.__t.STEPS._dbg.dPts.layers.set(5); }); await gwait(0.2); await shot(`perf-${id}-nodust`);
      await ev(() => { window.__t.STEPS._dbg.dPts.layers.set(0); });
    }
    const cpu = await ev(() => { const S = window.__t.STEPS, t0 = performance.now(); for (let i = 0; i < 200; i++) S.update(1 / 60); return +((performance.now() - t0) / 200).toFixed(3); });
    console.log('  fps no prints', none, '| with', full, '| STEPS.update ms', cpu, 'errs', errs());
  }
};
