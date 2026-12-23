// V47: the astronaut sitting on the bank's boardwalk, getting up and turning to walk off; and his seat on the rim
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-g-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  // the deck in his own frame while he faces the street: its front edge EDGE in front of his root, its top 0.3 up, back to the shopfront.
  // Counts his vertices inside it, and under the street in front of it
  const clip = (edge, back = 2.3) => ev(([edge, back]) => {
    const t = window.__t, A = t.CUT.astro, m = A.mesh, g = m.geometry, v = new t.THREE.Vector3(), inv = new t.THREE.Matrix4();
    A.root.updateMatrixWorld(true); inv.copy(A.root.matrixWorld).invert();
    let deck = 0, deepD = 0, ground = 0, deepG = 0, minY = 9, minZ = 9;
    const n = g.attributes.position.count;
    for (let i = 0; i < n; i++) {
      m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      if (v.z > -edge && v.z < back && v.y < 0.3 && v.y > -0.5) { deck++; deepD = Math.max(deepD, Math.min(0.3 - v.y, v.z + edge)); }
      else if (v.y < -0.005) { ground++; deepG = Math.max(deepG, -v.y); }
      minY = Math.min(minY, v.y); minZ = Math.min(minZ, v.z);
    }
    return { deck, deepD: +deepD.toFixed(3), ground, deepG: +deepG.toFixed(3), minY: +minY.toFixed(3), frontZ: +minZ.toFixed(3), pelvis: [+A.pelvis.position.y.toFixed(3), +A.pelvis.position.z.toFixed(3)] };
  }, [edge, back]);
  const state = () => ev(() => {
    const t = window.__t, C = t.CUT, A = C.astro, r = A.root, w = new t.THREE.Vector3(); r.getWorldPosition(w);
    return { t: +C.t.toFixed(2), x: +w.x.toFixed(2), y: +w.y.toFixed(2), z: +w.z.toFixed(2), yaw: +r.rotation.y.toFixed(2), pel: +A.pelvis.position.y.toFixed(2), hip: +A.legs[0].hip.rotation.x.toFixed(2), knee: +A.legs[0].knee.rotation.x.toFixed(2), lean: +A.torso.rotation.x.toFixed(2) };
  });
  // a camera of our own after the film's update: fixed in the world, or riding his root
  const hook = () => ev(() => {
    const t = window.__t, C = t.CUT, orig = C.update;
    if (C.__hooked) return; C.__hooked = true;
    C.update = (dt) => {
      orig(dt);
      const K = window.__cam; if (!K) return;
      const A = C.astro, cam = t.camera, V = t.THREE.Vector3;
      let p, l;
      if (K.local) { A.root.updateMatrixWorld(true); p = A.root.localToWorld(new V(...K.from)); l = A.root.localToWorld(new V(...K.at)); }
      else { p = new V(...K.from); l = new V(...K.at); }
      cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(l);
      if (cam.fov !== K.fov) { cam.fov = K.fov; cam.updateProjectionMatrix(); }
    };
  });
  const setCam = (K) => ev((K) => { window.__cam = K; }, K);
  // his frame now, as world points, for a camera that stays put while he moves
  const worldOf = (pts) => ev((pts) => { const t = window.__t, A = t.CUT.astro; A.root.updateMatrixWorld(true); return pts.map((q) => A.root.localToWorld(new t.THREE.Vector3(...q)).toArray()); }, pts);

  const inRock = () => ev(() => {
    const t = window.__t, A = t.CUT.astro, m = A.mesh, g = m.geometry, H = t.CUT.home, T = t.THREE;
    H.rock.updateMatrixWorld(true);
    const rock = new T.Mesh(H.rock.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); rock.matrixAutoUpdate = false; rock.matrixWorld.copy(H.rock.matrixWorld);
    A.root.updateMatrixWorld(true);
    const ray = new T.Raycaster(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    let inside = 0, deep = 0, under = 0, deepG = 0;
    for (let i = 0; i < g.attributes.position.count; i++) {
      m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
      ray.set(v, up); const hits = ray.intersectObject(rock, false);
      if (hits.length % 2 === 1) { inside++; deep = Math.max(deep, hits[0].distance); }
      const gy = t.heightAt(v.x, v.z); if (v.y < gy - 0.01) { under++; deepG = Math.max(deepG, gy - v.y); }
    }
    return { inside, deep: +deep.toFixed(3), under, deepG: +deepG.toFixed(3) };
  });

  // where the shin vertices go in the seated pose: per height band, how many and where (his own frame)
  if (part === 'SHIN') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play()); await gwait(0.5);
    await ev((x) => { window.__t.CUT.t = x; }, +(process.env.T0 || 10)); await gwait(0.6);
    const r = await ev(() => {
      const t = window.__t, A = t.CUT.astro, m = A.mesh, g = m.geometry, v = new t.THREE.Vector3(), inv = new t.THREE.Matrix4();
      A.root.updateMatrixWorld(true); inv.copy(A.root.matrixWorld).invert();
      const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = m.skeleton.bones;
      const L = A.legs[1], kneeI = bones.indexOf(L.knee), ankI = bones.indexOf(L.ankle), hipI = bones.indexOf(L.hip);
      const out = { kneeI, ankI, hipI, kneeScale: L.knee.scale.x, kneeVis: L.knee.visible, kneeRot: L.knee.rotation.x, bands: {} };
      for (let i = 0; i < g.attributes.position.count; i++) {
        let wk = 0; for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === kneeI) wk += sw.getComponent(i, c);
        if (wk < 0.6) continue;
        m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        if (v.x < 0) continue;
        const b = (Math.floor(v.y * 10) / 10).toFixed(1);
        const o = out.bands[b] || (out.bands[b] = { n: 0, zmin: 9, zmax: -9 });
        o.n++; o.zmin = Math.min(o.zmin, +v.z.toFixed(3)); o.zmax = Math.max(o.zmax, +v.z.toFixed(3));
      }
      // the material: does it cull, is anything transparent or clipped
      out.mats = m.material.map((x) => ({ side: x.side, transparent: x.transparent, opacity: x.opacity, clip: (x.clippingPlanes || []).length, visible: x.visible }));
      out.kneeWorld = L.knee.getWorldPosition(new t.THREE.Vector3()).applyMatrix4(inv).toArray().map((x) => +x.toFixed(3));
      out.ankleWorld = L.ankle.getWorldPosition(new t.THREE.Vector3()).applyMatrix4(inv).toArray().map((x) => +x.toFixed(3));
      return out;
    });
    console.log('shin', JSON.stringify(r));
    // the same pose with the town hidden, from his right side
    await hook();
    await ev(() => { document.getElementById('cine').style.visibility = 'hidden'; const t = window.__t; for (const o of t.CUT.town ? [] : []) o; });
    await setCam({ local: true, from: [2.6, 0.55, -0.2], at: [0, 0.45, -0.2], fov: 30 }); await gwait(0.3);
    await shot('shin-side');
  }

  // where the boardwalk's front face really is in front of him: rays along -s at a few heights, and what they hit
  if (part === 'DECK') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play()); await gwait(0.5);
    await ev((x) => { window.__t.CUT.t = x; }, 10); await gwait(0.4);
    const r = await ev(() => {
      const t = window.__t, T = t.THREE, C = t.CUT, A = C.astro, bz = C.bankZ;
      const town = A.root.parent, ray = new T.Raycaster(), out = [];
      const toS = (p) => p.x - (t.pathX(p.z) + t.TOWN.D0);
      A.root.visible = false;
      for (const dz of [-0.4, -2, 2]) for (const y of [0.05, 0.15, 0.28, 0.4]) {
        const o = new T.Vector3(t.pathX(bz + dz) + t.TOWN.D0 + 54, t.TOWN.H(bz + dz) + y, bz + dz);
        ray.set(o, new T.Vector3(-1, 0, 0)); ray.far = 6;
        const h = ray.intersectObject(town, true).find((q) => q.object.visible);
        out.push({ dz, y, s: h ? +toS(h.point).toFixed(3) : null, what: h ? (h.object.name || h.object.type) + ':' + (h.object.material && h.object.material.color ? h.object.material.color.getHexString() : '') : null });
      }
      A.root.visible = true;
      const root = new T.Vector3(); A.root.getWorldPosition(root);
      return { rootS: +toS(root).toFixed(3), phi: Math.atan(0), out };
    });
    console.log('deck', JSON.stringify(r));
  }

  // which of his bones the vertices inside the rock belong to, and where they are in his frame
  if (part === 'RIMWHERE') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd()); await gwait(0.5);
    const ET = await ev(() => window.__t.CUT.ET);
    for (const dx of (process.env.OFFS || '3.0,5.8').split(',').map(Number)) {
      await ev((x) => { window.__t.CUT.t = x - 0.05; }, ET.F1 + dx); await gwait(0.4);
      const r = await ev(() => {
        const t = window.__t, A = t.CUT.astro, m = A.mesh, g = m.geometry, H = t.CUT.home, T = t.THREE;
        H.rock.updateMatrixWorld(true);
        const rock = new T.Mesh(H.rock.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); rock.matrixAutoUpdate = false; rock.matrixWorld.copy(H.rock.matrixWorld);
        A.root.updateMatrixWorld(true);
        const inv = new T.Matrix4().copy(A.root.matrixWorld).invert();
        const names = ['pelvis', 'torso', 'head', 'shL', 'elL', 'handL', 'shR', 'elR', 'handR', 'hipL', 'kneeL', 'ankL', 'hipR', 'kneeR', 'ankR'];
        const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
        const ray = new T.Raycaster(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0), by = {};
        for (let i = 0; i < g.attributes.position.count; i++) {
          m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
          ray.set(v, up); const hits = ray.intersectObject(rock, false);
          if (hits.length % 2 !== 1) continue;
          let bi = 0, bw = -1; for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > bw) { bw = sw.getComponent(i, c); bi = si.getComponent(i, c); }
          const L = v.clone().applyMatrix4(inv), k = names[bi] || bi;
          const o = by[k] || (by[k] = { n: 0, ymin: 9, ymax: -9, zmin: 9, zmax: -9, deep: 0 });
          o.n++; o.ymin = Math.min(o.ymin, +L.y.toFixed(3)); o.ymax = Math.max(o.ymax, +L.y.toFixed(3)); o.zmin = Math.min(o.zmin, +L.z.toFixed(3)); o.zmax = Math.max(o.zmax, +L.z.toFixed(3)); o.deep = Math.max(o.deep, +hits[0].distance.toFixed(3));
        }
        return by;
      });
      console.log('t', dx, JSON.stringify(r));
    }
  }

  // the rock's front face and top, in the seat's frame (F forward toward the sun, R to his right), heights above the feet spot
  if (part === 'ROCKPROF') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd()); await gwait(0.5);
    const r = await ev(() => {
      const t = window.__t, H = t.CUT.home, T = t.THREE, F = H.fwd, R = H.right, s = H.seat, ft = H.feet;
      H.rock.updateMatrixWorld(true);
      const rock = new T.Mesh(H.rock.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); rock.matrixAutoUpdate = false; rock.matrixWorld.copy(H.rock.matrixWorld);
      const ray = new T.Raycaster(), o = new T.Vector3(), d = new T.Vector3(), out = { feetY: +(ft.y - s.y).toFixed(3), bench: H.bench, face: {}, top: {}, ground: {} };
      for (const l of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]) {
        const row = [];
        for (const h of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
          o.copy(s).addScaledVector(F, 2).addScaledVector(R, l); o.y = ft.y + h; d.copy(F).negate(); ray.set(o, d);
          const hit = ray.intersectObject(rock, false)[0]; row.push(hit ? +(2 - hit.distance).toFixed(3) : null);
        }
        out.face[l] = row;
        const trow = [], grow = [];
        for (const f of [-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
          o.copy(s).addScaledVector(F, f).addScaledVector(R, l); o.y = s.y + 3; ray.set(o, new T.Vector3(0, -1, 0));
          const hit = ray.intersectObject(rock, false)[0]; trow.push(hit ? +(hit.point.y - ft.y).toFixed(3) : null);
          grow.push(+(t.heightAt(o.x, o.z) - ft.y).toFixed(3));
        }
        out.top[l] = trow; out.ground[l] = grow;
      }
      return out;
    });
    console.log('feetY', r.feetY, 'bench', JSON.stringify(r.bench));
    console.log('face F at heights 0..0.5 above the feet spot, by lateral offset:');
    for (const k in r.face) console.log('  l', k, JSON.stringify(r.face[k]));
    console.log('top height above the feet spot at F -0.2..0.8:');
    for (const k in r.top) console.log('  l', k, JSON.stringify(r.top[k]));
    console.log('ground height above the feet spot at F -0.2..0.8:');
    for (const k in r.ground) console.log('  l', k, JSON.stringify(r.ground[k]));
  }

  // both films played straight through with no seeking, start to finish: how far each got and any errors on the way
  if (part === 'WHOLE') {
    const which = (process.env.WHICH || 'open,end').split(',');
    for (const w of which) {
      await gwait(0.4);
      await ev((w) => { const C = window.__t.CUT; if (w === 'end') C.playEnd(); else C.play(); }, w);
      const t0 = Date.now(); let last = -10, maxT = 0;
      while (Date.now() - t0 < +(process.env.MAXWALL || 260000)) {
        const s = await ev(() => { const C = window.__t.CUT; return { playing: C.playing, film: C.film, t: +C.t.toFixed(2), card: C.card, state: window.__t.state }; });
        maxT = Math.max(maxT, s.t);
        if (s.t - last >= 10) { console.log(w, JSON.stringify(s), 'errs', errs()); last = s.t; if (process.env.SHOTS) await shot(`whole-${w}-${Math.round(s.t)}`); }
        if (!s.playing) { console.log(w, 'finished', JSON.stringify(s), 'maxT', maxT, 'wall', ((Date.now() - t0) / 1000).toFixed(0) + 's', 'errs', errs()); break; }
        await new Promise((r) => setTimeout(r, 400));
      }
      await gwait(1.0);
      console.log(w, 'after', JSON.stringify(await ev(() => ({ state: window.__t.state, playing: window.__t.CUT.playing }))), 'errs', errs());
    }
  }

  if (part === 'MEASURE') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play()); await gwait(0.5);
    const m = await ev(() => {
      const t = window.__t, A = t.CUT.astro, L = A.legs[0];
      return { hipY: A.hipY, sitY: A.sitY, legK: A.legK, thigh: -L.knee.position.y, shin: -L.ankle.position.y, hipX: Math.abs(L.hip.position.x), scale: A.root.scale.x };
    });
    console.log('astro', JSON.stringify(m));
  }

  // his seat: how far the bottom of the suit hangs below the hip joint with the thighs level; the rock's shape round his seat
  if (part === 'MEASURE2') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play()); await gwait(0.5);
    const drop = await ev(() => {
      const t = window.__t, A = t.CUT.astro, m = A.mesh, g = m.geometry, v = new t.THREE.Vector3(), inv = new t.THREE.Matrix4();
      const out = {};
      for (const hip of [1.3, 1.45, 1.5708, 1.7]) {
        A.pelvis.position.set(0, 1.0, 0); A.pelvis.rotation.set(0, 0, 0); A.torso.rotation.set(0, 0, 0);
        for (const L of A.legs) { L.hip.rotation.set(hip, 0, 0); L.knee.rotation.set(-1.5708, 0, 0); L.ankle.rotation.set(0, 0, 0); L.knee.scale.setScalar(1); }
        for (const a of A.arms) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); }
        A.root.updateMatrixWorld(true); m.skeleton.update(); inv.copy(A.root.matrixWorld).invert();
        let minY = 9, kneeTop = -9, frontKnee = 9, backButt = -9;
        for (let i = 0; i < g.attributes.position.count; i++) {
          m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
          if (Math.abs(v.x) < 0.35 && v.z > -0.12 && v.z < 0.35 && v.y < 1.1) minY = Math.min(minY, v.y);
          if (Math.abs(v.x) < 0.35 && v.y < 1.25 && v.y > 0.5) { frontKnee = Math.min(frontKnee, v.z); backButt = Math.max(backButt, v.z); }
        }
        out[hip] = { drop: +(1.0 - minY).toFixed(3), kneeFront: +frontKnee.toFixed(3), buttBack: +backButt.toFixed(3) };
      }
      return out;
    });
    console.log('seat drop', JSON.stringify(drop));
  }
  if (part === 'MEASURE3') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd()); await gwait(0.5);
    const rock = await ev(() => {
      const t = window.__t, H = t.CUT.home, r = H.rock, g = r.geometry, v = new t.THREE.Vector3(), F = H.fwd, R = H.right, S = H.seat;
      r.updateMatrixWorld(true);
      const top = {}, front = {}, side = {};
      for (let i = 0; i < g.attributes.position.count; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(r.matrixWorld);
        const d = v.clone().sub(S), f = d.dot(F), l = d.dot(R), y = v.y - S.y;
        if (Math.abs(l) < 0.15) { const b = (Math.round(f * 10) / 10).toFixed(1); top[b] = Math.max(top[b] ?? -9, +y.toFixed(3)); }
        if (Math.abs(l) < 0.32) { const b = (Math.floor(y * 10) / 10).toFixed(1); front[b] = Math.max(front[b] ?? -9, +f.toFixed(3)); }
      }
      const ground = {}; for (let f = -0.4; f <= 1.21; f += 0.2) { const p = S.clone().addScaledVector(F, f); ground[f.toFixed(1)] = +(t.heightAt(p.x, p.z) - S.y).toFixed(3); }
      const lat = {}; for (let l = -1; l <= 1.01; l += 0.5) { const p = S.clone().addScaledVector(R, l); lat[l.toFixed(1)] = +(t.heightAt(p.x, p.z) - S.y).toFixed(3); }
      return { rockPos: +(r.position.y - S.y).toFixed(3), top, front, ground, lat };
    });
    console.log('rock', JSON.stringify(rock));
  }

  if (part === 'SIT') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play()); await gwait(0.5);
    await hook();
    await ev((x) => { window.__t.CUT.t = x; }, +(process.env.T0 || 3.0)); await gwait(0.6);
    console.log('sit', JSON.stringify(await state()), 'clip', JSON.stringify(await clip(+(process.env.EDGE || -0.18), 2.7)), 'errs', errs());
    await shot('1-film');
    await ev(() => { document.getElementById('cine').style.visibility = 'hidden'; });
    await setCam({ local: true, from: [2.6, 0.75, -0.3], at: [0, 0.42, -0.3], fov: 30 }); await gwait(0.3);
    await shot('2-side-right');
    await setCam({ local: true, from: [-2.6, 0.75, -0.3], at: [0, 0.42, -0.3], fov: 30 }); await gwait(0.3);
    await shot('3-side-left');
    await setCam({ local: true, from: [1.2, 0.35, -2.4], at: [0, 0.4, 0], fov: 34 }); await gwait(0.3);
    await shot('4-front-low');
  }

  // getting up and walking off, played straight through: through the film's camera, or a fixed camera at his front-left
  if (part === 'RISE') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play()); await gwait(0.5);
    await hook();
    await ev((x) => { window.__t.CUT.t = x; }, +(process.env.T0 || 18.9)); await gwait(0.4);
    if (process.env.CAM === 'fixed') {
      await ev(() => { document.getElementById('cine').style.visibility = 'hidden'; });
      const [from, at] = await worldOf([[-3.2, 1.25, -3.4], [0.3, 0.75, -1.0]]);
      await setCam({ from, at, fov: 42 });
    }
    for (const x of (process.env.TIMES || '19.4,19.8,20.1,20.4,20.7,21.0,21.3,21.6,22.0,22.5').split(',').map(Number)) {
      await page.waitForFunction((x) => window.__t.CUT.t >= x, x, { polling: 30 });
      console.log('t', x, JSON.stringify(await state()));
      await shot(`r-${process.env.CAM || 'film'}-${String(x).replace('.', '_')}`);
    }
    console.log('errs', errs());
  }

  // the ending: on the rock on the rim
  if (part === 'RIM') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd()); await gwait(0.5);
    await hook();
    const ET = await ev(() => window.__t.CUT.ET);
    console.log('bench', JSON.stringify(await ev(() => { const H = window.__t.CUT.home; return { ...H.bench, walkLen: H.walkLen, feetY: H.feet.y - H.seat.y }; })));
    const offs = (process.env.OFFS || '1.5,3.0,3.6,4.2,4.7,5.2,5.8').split(',').map(Number);
    for (const dx of offs) {
      const x = ET.F1 + dx;
      await ev((x) => { window.__t.CUT.t = x - 0.05; }, x); await gwait(0.4);
      console.log('t', dx, JSON.stringify(await state()), 'rock', JSON.stringify(await inRock()));
      await setCam(null); await gwait(0.15); await shot(`rim-film-${String(dx).replace('.', '_')}`);
      if (process.env.SIDE) { await setCam({ local: true, from: [2.6, 0.8, -0.2], at: [0, 0.45, -0.2], fov: 32 }); await gwait(0.3); await shot(`rim-side-${String(dx).replace('.', '_')}`); }
    }
    console.log('errs', errs());
  }
  // the seated shots after he sits: his face, over his shoulder, from out over the drop, the drift away
  if (part === 'RIMLATER') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd()); await gwait(0.5);
    const ET = await ev(() => window.__t.CUT.ET);
    for (const x of [ET.F2 + 1.5, ET.F3 + 3, ET.F4 + 2, ET.F5 + 4]) {
      await ev((x) => { window.__t.CUT.t = x - 0.05; }, x); await gwait(0.5);
      console.log('t', x.toFixed(1), JSON.stringify(await state()), 'rock', JSON.stringify(await inRock()));
      await shot(`rimlater-${x.toFixed(1).replace('.', '_')}`);
    }
    console.log('errs', errs());
  }
};
