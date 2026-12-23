// V46: the sculpted townsfolk. A line-up of all nine, standing and walking, then the two films
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-f-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  const info = () => ev(() => {
    const t = window.__t, C = t.CUT, ppl = C.people.slice(1);
    return {
      st: t.state, film: C.film, t: +C.t.toFixed(2), n: ppl.length,
      skinned: ppl.filter((p) => p.mesh && p.mesh.isSkinnedMesh).length,
      texReady: ppl.filter((p) => p.mesh && p.mesh.material.map && p.mesh.material.map.image && p.mesh.material.map.image.complete && p.mesh.material.map.image.naturalWidth > 0).length,
      tris: ppl.reduce((s, p) => s + (p.mesh ? p.mesh.geometry.index.count / 3 : 0), 0),
      draws: t.renderer.info.render.calls, frameTris: t.renderer.info.render.triangles,
      heights: ppl.map((p) => { p.root.updateMatrixWorld(true); const b = new t.THREE.Box3(); if (p.mesh) { const g = p.mesh.geometry, v = new t.THREE.Vector3(); for (let i = 0; i < g.attributes.position.count; i += 7) { p.mesh.getVertexPosition(i, v); v.applyMatrix4(p.mesh.matrixWorld); b.expandByPoint(v); } } return +(b.max.y - p.root.position.y).toFixed(2); }),
    };
  });
  // take over the camera after the film's own update, to stand the nine in a row in the street
  const hook = () => ev(() => {
    const t = window.__t, C = t.CUT, orig = C.update;
    if (C.__hooked) return; C.__hooked = true;
    C.update = (dt) => {
      orig(dt);
      const L = window.__lineup; if (!L) return;
      const A = C.astro.root.position, ppl = C.people.slice(1);
      const bx = A.x + 6, by = A.y, bz = A.z;
      ppl.forEach((p, i) => {
        const sel = L.only ? L.only.indexOf(i) : i; p.root.visible = sel >= 0; if (sel < 0) return;
        const n = L.only ? L.only.length : 9;
        p.root.position.set(bx + (sel - (n - 1) / 2) * (L.gap || 1.15), by, bz); p.root.rotation.set(0, L.yaw, 0);
        if (L.ph !== undefined) p.ph = L.ph; else p.ph += dt * 5.6 * (L.walk || 0);
        p.look = 0; C.pose(p, { walk: L.walk || 0, nod: L.nod || 0 });
      });
      t.camera.position.set(bx + L.cam[0], by + L.cam[1], bz + L.cam[2]); t.camera.up.set(0, 1, 0); t.camera.lookAt(bx + L.look[0], by + L.look[1], bz + L.look[2]);
      if (t.camera.fov !== L.fov) { t.camera.fov = L.fov; t.camera.updateProjectionMatrix(); }
    };
  });
  const lineup = (L) => ev((L) => { window.__lineup = L; }, L);

  if (part === 'LINEUP') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play());
    await gwait(0.6);
    await ev(() => { document.getElementById('cine').style.visibility = 'hidden'; });
    await hook();
    console.log('built', JSON.stringify(await info()), 'errs', errs());
    await ev(() => { window.__t.CUT.t = 2.0; });
    await lineup({ yaw: Math.PI, walk: 0, cam: [0, 1.05, 9.2], look: [0, 0.95, 0], fov: 40 }); await gwait(0.5);
    console.log('front', JSON.stringify(await info()));
    await shot('1-front');
    await lineup({ yaw: 0, walk: 0, cam: [0, 1.05, -9.2], look: [0, 0.95, 0], fov: 40 }); await gwait(0.3);
    await shot('2-back');
    for (const [k, ph] of [[0, 0.3], [1, 1.9], [2, 3.4], [3, 5.0]]) {
      await lineup({ yaw: -Math.PI / 2, walk: 1, ph, cam: [0, 1.05, 9.2], look: [0, 0.95, 0], fov: 40, gap: 1.2 }); await gwait(0.25);
      await shot(`3-walk-side-${k}`);
    }
    await lineup({ yaw: Math.PI * 0.82, walk: 1, cam: [0, 1.0, 9.2], look: [0, 0.95, 0], fov: 40 }); await gwait(0.6);
    await shot('4-walk-front');
    // close: three at a time, standing
    for (const [k, only] of [[0, [0, 1, 2]], [1, [3, 4, 5]], [2, [6, 7, 8]]]) {
      await lineup({ yaw: Math.PI * 0.94, walk: 0, only, gap: 0.95, cam: [0, 1.15, 3.6], look: [0, 0.98, 0], fov: 40 }); await gwait(0.3);
      await shot(`5-close-${k}`);
    }
    // faces
    for (const [k, only] of [[0, [0, 1, 2]], [1, [3, 4, 5]], [2, [6, 7, 8]]]) {
      await lineup({ yaw: Math.PI, walk: 0, only, gap: 0.62, cam: [0, 1.62, 1.6], look: [0, 1.55, 0], fov: 40 }); await gwait(0.3);
      await shot(`6-face-${k}`);
    }
    await lineup(null);
  }

  // draw calls and triangles over one whole frame, every pass counted
  const frameCost = () => ev(() => new Promise((res) => {
    const r = window.__t.renderer; r.info.autoReset = false;
    requestAnimationFrame(() => { r.info.reset(); requestAnimationFrame(() => { const o = { calls: r.info.render.calls, tris: r.info.render.triangles }; r.info.autoReset = true; res(o); }); });
  }));
  const films = async (which, times) => {
    for (const x of times) {
      await ev((x) => { window.__t.CUT.t = x - 0.05; }, x); await gwait(+(process.env.SETTLE || 0.4));
      const i = process.env.SRC ? {} : await info();
      console.log(which, 't', x, JSON.stringify({ t: i.t, film: i.film, skinned: i.skinned, texReady: i.texReady }), 'frame', JSON.stringify(await frameCost()), 'errs', errs());
      await shot(`${which}-${String(x).replace('.', '_')}`);
    }
  };
  // the films as they play: the street in the opening, then the walk home through town in the ending
  if (part === 'FILM') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play());
    await gwait(0.6);
    await films('o', (process.env.TIMES || '1.5,3.5,5.5,8,10,12,13.5,16,21').split(',').map(Number));
  }
  // the opening played straight through, no seeking: where the walkers and the passer-by are as the film reaches each moment
  if (part === 'PASSER') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.play());
    for (const x of (process.env.TIMES || '7.4,9.2,10.2,11,12.2,13.6').split(',').map(Number)) {
      await page.waitForFunction((x) => window.__t.CUT.t >= x, x, { polling: 50 });
      const pos = await ev(() => {
        const t = window.__t, C = t.CUT, cam = t.camera, fr = new t.THREE.Frustum(), m = new t.THREE.Matrix4();
        cam.updateMatrixWorld(); m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(m);
        const ppl = C.people.slice(1), v = new t.THREE.Vector3();
        return { t: +C.t.toFixed(2), bankZ: C.bankZ, who: ppl.map((p, i) => { p.root.getWorldPosition(v); v.y += 1; return (p === C.passer.p ? 'P' : '') + i + (fr.containsPoint(v) ? '*' : '') + '@' + v.x.toFixed(1) + ',' + v.z.toFixed(1); }).join(' ') };
      });
      console.log('t', x, JSON.stringify(pos));
      await shot(`p-${String(x).replace('.', '_')}`);
    }
  }
  if (part === 'END') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd());
    await gwait(0.6);
    await films('e', (process.env.TIMES || '31.5,33.5,36.5,38.5,41,43.5').split(',').map(Number));
  }
};
