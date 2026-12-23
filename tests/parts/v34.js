// V34: the begging can in the opening film
module.exports = async (page, { gwait, part }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-c-${tag}-${n}.png` });
  const startFilm = async () => {
    await ev(() => { if (!window.__t.CUT.playing) window.__t.CUT.play(); });
    await page.waitForFunction(() => window.__t.CUT.playing, null, { polling: 100 });
    await gwait(0.3);
  };
  // where the can is and which way its axis (local +y, the open end) points in the world
  const canInfo = () => ev(() => {
    const t = window.__t, THREE = t.THREE, c = t.CUT.can; c.updateMatrixWorld(true);
    const p = c.getWorldPosition(new THREE.Vector3()), q = c.getWorldQuaternion(new THREE.Quaternion());
    const tq = c.children[0] ? c.children[0].getWorldQuaternion(new THREE.Quaternion()) : q; const ax = new THREE.Vector3(0, 1, 0).applyQuaternion(tq), s = c.getWorldScale(new THREE.Vector3());
    const cam = t.camera.position;
    return JSON.stringify({ t: +t.CUT.t.toFixed(2), vis: c.visible, axis: ax.toArray().map((v) => +v.toFixed(2)), up: +ax.y.toFixed(2), dist: +p.distanceTo(cam).toFixed(2), scale: +s.x.toFixed(3), rotX: +c.rotation.x.toFixed(2) });
  });
  if (part === 'AXES') {
    await startFilm();
    for (const tt of [8, 12, 14.3, 15.8, 16.3]) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.06);
      console.log('t', tt, await ev(() => {
        const t = window.__t, THREE = t.THREE, h = t.CUT.can.parent; h.updateMatrixWorld(true);
        const q = h.getWorldQuaternion(new THREE.Quaternion()), f = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q).toArray().map((v) => +v.toFixed(2));
        const p = t.CUT.can.getWorldPosition(new THREE.Vector3()), cam = t.camera.position.clone().sub(p).normalize().toArray().map((v) => +v.toFixed(2));
        const head = t.CUT.astro.head.getWorldPosition(new THREE.Vector3()).sub(p).normalize().toArray().map((v) => +v.toFixed(2));
        // the camera's view of up and right, to judge what the can looks like on screen
        return JSON.stringify({ x: f(1, 0, 0), y: f(0, 1, 0), z: f(0, 0, 1), toCam: cam, toHead: head, rotX: +t.CUT.can.rotation.x.toFixed(2), canY: +p.y.toFixed(3) });
      }));
    }
  }
  if (part === 'CARRY') {
    // the hand's frame through the walk: which turn of the can in the grip keeps it most upright
    await startFilm();
    const rows = [];
    for (let tt = 21.0; tt < 25.9; tt += 0.13) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.04);
      rows.push(await ev(() => {
        const t = window.__t, THREE = t.THREE, h = t.CUT.can.parent; h.updateMatrixWorld(true);
        const q = h.getWorldQuaternion(new THREE.Quaternion());
        const Y = new THREE.Vector3(0, 1, 0).applyQuaternion(q), Z = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
        const c = t.CUT.can; const a = new THREE.Vector3(0, 1, 0).applyQuaternion(c.children[0].getWorldQuaternion(new THREE.Quaternion()));
        return [Y.y, Z.y, a.y, t.CUT.t];
      }));
    }
    let sy = 0, sz = 0; for (const [y, z] of rows) { sy += y; sz += z; }
    const beta = Math.atan2(sz, sy), carry = beta + 1.96;
    const up = rows.map(([y, z]) => Math.cos(beta) * y + Math.sin(beta) * z);
    console.log('best carry', carry.toFixed(3), 'upright min', Math.min(...up).toFixed(3), 'mean', (up.reduce((a, b) => a + b, 0) / up.length).toFixed(3));
    console.log('now (CAN_CARRY in file): can axis y min', Math.min(...rows.map((r) => r[2])).toFixed(3), 'mean', (rows.reduce((a, r) => a + r[2], 0) / rows.length).toFixed(3));
  }
  if (part === 'CANSTUDIO') {
    await startFilm();
    await ev(() => { window.requestAnimationFrame = () => 0; const cv = document.querySelector('canvas'); for (const e of document.body.querySelectorAll('*')) if (e !== cv && !e.contains(cv)) e.style.display = 'none'; });
    await page.waitForTimeout(300);
    const views = JSON.parse(process.env.VIEWS || '[[1.57,0.15,1.05,"front"],[1.0,0.12,0.75,"dent"],[-1.6,0.15,1.05,"gap"],[0.7,1.15,1.0,"inside"],[0.7,-1.0,1.0,"base"],[2.6,0.3,1.05,"back34"]]');
    for (const [az, el, pad, n] of views) {
      const r = await ev(([az, el, pad]) => {
        const t = window.__t, THREE = t.THREE, R = t.renderer, tin = window.__tin || (window.__tin = t.CUT.can.children[0].children[0]);
        if (!window.__sc) {
          const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a3f46); sc.environment = t.scene.environment || null;
          sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4036, 1.0));
          const sun = new THREE.DirectionalLight(0xfff0dc, 3.2); sun.position.set(2, 3, 4); sc.add(sun);
          const rim = new THREE.DirectionalLight(0xbfd4ff, 1.4); rim.position.set(-3, 1, -2); sc.add(rim);
          window.__sc = sc; window.__cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.005, 50);
        }
        const sc = window.__sc, cam = window.__cam;
        if (tin.parent !== sc) { sc.add(tin); }
        tin.position.set(0, 0, 0); tin.rotation.set(0, 0, 0); tin.updateMatrixWorld(true);
        const d = (0.09 * pad) / Math.sin((cam.fov * Math.PI) / 360);
        cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(0, 0, 0);
        cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
        R.setRenderTarget(null); R.render(sc, cam);
        let tris = 0; tin.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
        return tris;
      }, [az, el, pad]);
      await page.waitForTimeout(250); await page.screenshot({ path: `shot-c-${tag}-studio-${n}.png` }); console.log(n, 'tris', r);
    }
  }
  if (part === 'DENTCHK') {
    await startFilm();
    console.log(await ev(() => {
      const t = window.__t, tin = t.CUT.can.children[0].children[0], out = [];
      for (const mesh of tin.children) {
        const P = mesh.geometry.attributes.position; let mn = 1, at = null, mx = 0;
        for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), r = Math.hypot(x, z); if (Math.abs(y) < 0.04 && r > 0.045) { if (r < mn) { mn = r; at = [+Math.atan2(x, z).toFixed(2), +y.toFixed(3)]; } if (r > mx) mx = r; } }
        out.push({ name: mesh.material.alphaTest ? 'label' : 'tin', minR: +mn.toFixed(4), at, maxR: +mx.toFixed(4), verts: P.count });
      }
      return JSON.stringify(out);
    }));
  }
  if (part === 'FILM') {
    // the whole film, jumping ahead in steps, then into the game
    await startFilm();
    const end = await ev(() => window.__t.CUT.end);
    for (const tt of [5, 10, 15.5, 19, 21, 25.5, 26.5, 30, 33, 38, end - 3, end - 1]) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.3);
      console.log('t', tt.toFixed(1), await ev(() => { const t = window.__t, c = t.CUT; return JSON.stringify({ playing: c.playing, state: t.state, canVis: c.can.visible, wrist: +c.astro.arms[1].hand.rotation.x.toFixed(2), canRot: +c.can.rotation.x.toFixed(2) }); }));
    }
    await page.waitForFunction(() => !window.__t.CUT.playing, null, { timeout: 60000, polling: 200 }).catch(() => {});
    await gwait(1.0);
    console.log('after film', await ev(() => JSON.stringify({ playing: window.__t.CUT.playing, state: window.__t.state, mode: window.__t.pilot.mode, speed: Math.round(window.__t.P.speed) })));
    await page.screenshot({ path: `shot-c-${tag}-afterfilm.png` });
  }
  if (part === 'CANSHOT') {
    await startFilm();
    const times = (process.env.TIMES || '7,9,11,13.5,14.4,15.0,15.6,16.2,16.8,17.4,18.4').split(',').map(Number);
    for (const tt of times) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.06);
      console.log('t', tt, await canInfo());
      await shot('t' + String(tt).replace('.', '_'));
    }
  }
  if (part === 'CANCLOSE') {
    // freeze the film at a moment and look at the can from close by, in the film's own light
    await startFilm();
    const times = (process.env.TIMES || '12,15.0,15.8').split(',').map(Number);
    for (const tt of times) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.06);
      console.log('t', tt, await canInfo());
      const views = JSON.parse(process.env.VIEWS || '[[0.35, 0.3, 0.1], [0.35, 2.2, 0.3], [0.6, -0.9, 0.5]]');
      let i = 0;
      for (const [d, az, el] of views) {
        await ev(([d, az, el]) => {
          const t = window.__t, THREE = t.THREE, c = t.CUT.can; window.__prevState = t.state; t.state = 'paused';
          c.updateMatrixWorld(true);
          const p = c.getWorldPosition(new THREE.Vector3());
          t.camera.position.set(p.x + Math.sin(az) * Math.cos(el) * d, p.y + Math.sin(el) * d, p.z + Math.cos(az) * Math.cos(el) * d);
          t.camera.up.set(0, 1, 0); t.camera.lookAt(p); t.camera.fov = 40; t.camera.near = 0.02; t.camera.updateProjectionMatrix(); t.camera.updateMatrixWorld(true);
          window.__hold = true;
        }, [d, az, el]);
        await page.waitForTimeout(900);
        await shot(`close-t${String(tt).replace('.', '_')}-${i++}`);
        await ev(() => { window.__t.state = window.__prevState; });
      }
    }
  }
};
