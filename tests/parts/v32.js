// V32: a studio for looking at every model on its own
module.exports = async (page, { info, gwait, part, W, H, logs, approach }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const setup = () => ev(() => {
    const t = window.__t, THREE = t.THREE, R = t.renderer;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2c3036); sc.environment = t.scene.environment || null;
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4036, 1.1));
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.8); sun.position.set(3, 6, 4); sc.add(sun);
    const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 5000);
    t.composer.render = () => {};
    let cur = null, holder = new THREE.Group(); sc.add(holder);
    window.__studio = {
      show(obj, az = 0.7, el = 0.22, pad = 1.08, keepParent = false) {
        holder.clear(); if (obj.parent && !keepParent) obj.parent.remove(obj);
        holder.add(obj); obj.visible = true; obj.position.set(0, 0, 0); obj.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
        const r = Math.max(s.length() * 0.5, 0.05) * pad, d = r / Math.sin((cam.fov * Math.PI) / 360);
        cam.position.set(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d);
        cam.near = d / 200; cam.far = d * 20; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.lookAt(c);
        R.setRenderTarget(null); R.render(sc, cam);
        return s.toArray().map((v) => +v.toFixed(2));
      },
    };
  });
  const snap = async (name, code, views = [[0.7, 0.22]]) => {
    let i = 0;
    for (const [az, el, pad] of views) {
      const r = await ev(([c, a, e, p]) => { try { const obj = (0, eval)(c); return window.__studio.show(obj, a, e, p || 1.08); } catch (err) { return 'ERR ' + err.message; } }, [code, az, el, pad]);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `shot-z-${name}${views.length > 1 ? '-' + i : ''}.png` }); i++;
      console.log(name, JSON.stringify(r));
    }
  };

  const freeze = () => ev(() => { window.requestAnimationFrame = () => 0; const cv = document.querySelector('canvas'); for (const e of document.body.querySelectorAll('*')) if (e !== cv && !e.contains(cv)) e.style.display = 'none'; });
  const setup2 = () => ev(() => {
    const t = window.__t, THREE = t.THREE, R = t.renderer;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x30353c); sc.environment = t.scene.environment || null;
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4036, 1.2));
    const sun = new THREE.DirectionalLight(0xfff4e6, 3.0); sun.position.set(3, 6, 4); sc.add(sun);
    const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 5000);
    let holder = new THREE.Group(); sc.add(holder);
    window.__studio = {
      sc, cam,
      show(obj, az = 0.7, el = 0.22, pad = 1.08, maxR = 1e9) {
        holder.clear(); if (obj.parent) obj.parent.remove(obj);
        holder.add(obj); obj.visible = true; obj.position.set(0, 0, 0); obj.updateMatrixWorld(true);
        const box = new THREE.Box3(), tmp = new THREE.Box3();
        obj.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > maxR) { o.visible = false; return; } if (!g.boundingBox) g.computeBoundingBox(); tmp.copy(g.boundingBox).applyMatrix4(o.matrixWorld); box.union(tmp); } });
        const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
        const r = Math.max(s.length() * 0.5, 0.05) * pad, d = r / Math.sin((cam.fov * Math.PI) / 360);
        cam.position.set(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d);
        cam.near = d / 300; cam.far = d * 20; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.lookAt(c);
        R.setRenderTarget(null); R.render(sc, cam);
        return s.toArray().map((v) => +v.toFixed(2));
      },
      // camera at a point in the object's own frame, looking at another
      look(obj, cp, tp, fov = 40) {
        holder.clear(); if (obj.parent) obj.parent.remove(obj);
        holder.add(obj); obj.visible = true; obj.position.set(0, 0, 0); obj.quaternion.identity(); obj.scale.setScalar(1); obj.updateMatrixWorld(true);
        cam.fov = fov; cam.position.set(...cp); cam.near = 0.1; cam.far = 5000; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.lookAt(...tp);
        R.setRenderTarget(null); R.render(sc, cam); cam.fov = 30;
        return 'ok';
      },
    };
  });
  const look = async (name, code, cp, tp, fov) => {
    const r = await ev(([c, cp, tp, fov]) => { try { const obj = (0, eval)(c); return window.__studio.look(obj, cp, tp, fov); } catch (err) { return 'ERR ' + err.message; } }, [code, cp, tp, fov || 40]);
    await page.waitForTimeout(300); await page.screenshot({ path: `shot-y-${name}.png` }); console.log(name, r);
  };
  const snap2 = async (name, code, views = [[0.7, 0.22]], maxR = 1e9) => {
    let i = 0;
    for (const [az, el, pad] of views) {
      const r = await ev(([c, a, e, p, m]) => { try { const obj = (0, eval)(c); return window.__studio.show(obj, a, e, p || 1.08, m); } catch (err) { return 'ERR ' + err.message; } }, [code, az, el, pad, maxR]);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `shot-y-${name}${views.length > 1 ? '-' + i : ''}.png` }); i++;
      console.log(name, JSON.stringify(r));
    }
  };
  if (part === 'FP') {
    const shot = (n) => page.screenshot({ path: `shot-y-fp-${n}.png` });
    const fps = () => ev(() => { const t = window.__t, f = t.foot; return JSON.stringify({ pm: t.pilot.mode, y: +f.pos.y.toFixed(2), pitch: +f.pitch.toFixed(2), mv: +f.mv.toFixed(2), swimK: +f.swimK.toFixed(2), vis: t.FPBODY.root.visible }); });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await ev(() => {
      const t = window.__t, P = t.P, z = P.pos.z - 60, x = t.pathX(z);
      P.pos.set(x, t.heightAt(x, z) + t.GEAR_H, z); P.h = t.pathHeading(z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
      t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
    });
    await gwait(0.5);
    await ev(() => window.__t.interact());
    await page.waitForFunction(() => window.__t.pilot.mode === 'foot' && window.__t.state === 'playing', null, { polling: 100 });
    // step away from the glider and face open ground
    await ev(() => { const t = window.__t, P = t.P, f = t.foot; const rt = new t.THREE.Vector3(Math.cos(P.h), 0, Math.sin(P.h)); f.pos.copy(P.pos).addScaledVector(rt, 7); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.yaw = -P.h + 1.2; f.pitch = -0.2; });
    await gwait(0.8);
    for (const [pt, n] of [[-0.2, 'a-ahead'], [-0.75, 'b-down'], [-1.1, 'c-down2'], [-1.35, 'd-down3']]) {
      await ev((v) => { window.__t.foot.pitch = v; }, pt); await gwait(0.5); console.log(n, await fps()); await shot(n);
    }
    await ev(() => { window.__t.foot.pitch = -1.0; });
    await page.keyboard.down('w'); await gwait(0.55); await shot('e-walk1'); console.log('walk', await fps()); await gwait(0.22); await shot('e-walk2');
    await ev(() => { window.__t.foot.pitch = -1.3; }); await gwait(0.3); await shot('e-walk3'); await gwait(0.2); await shot('e-walk4');
    console.log('feet', await ev(() => {
      const t = window.__t, THREE = t.THREE, cam = t.camera, out = [];
      const fig = t.FPBODY.root.children[0].children.find((o) => o.isGroup && o.children.some((c) => c.isSkinnedMesh)) || null;
      const sk = (() => { let m = null; t.FPBODY.root.traverse((o) => { if (o.isSkinnedMesh) m = o; }); return m; })();
      if (!sk) return 'no skinned mesh';
      const bones = sk.skeleton.bones, v = new THREE.Vector3(), rc = new THREE.Raycaster(); rc.camera = cam;
      const meshes = []; t.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) meshes.push(o); });
      out.push('cam ' + cam.position.toArray().map((x) => x.toFixed(2)).join(',') + ' rootPos ' + t.FPBODY.root.position.toArray().map((x) => x.toFixed(2)).join(',') + ' ground ' + t.footGround(cam.position.x, cam.position.z).toFixed(2));
      for (const bi of [9, 11, 12, 14, 0, 1]) {
        bones[bi].getWorldPosition(v); const w = v.clone(); v.project(cam);
        rc.set(cam.position, w.clone().sub(cam.position).normalize()); rc.far = w.distanceTo(cam.position);
        const hits = rc.intersectObjects(meshes, false).slice(0, 3).map((h) => (h.object.name || h.object.type) + '@' + h.distance.toFixed(2));
        const loc = t.FPBODY.root.worldToLocal(bones[bi].getWorldPosition(new THREE.Vector3()));
        out.push(`  local ${loc.toArray().map((x) => x.toFixed(3)).join(',')} rotx ${bones[bi].rotation.x.toFixed(2)} ph ${t.foot.ph.toFixed(2)} mv ${t.foot.mv.toFixed(2)}`);
        out.push(`bone ${bi} world ${w.toArray().map((x) => x.toFixed(2)).join(',')} ndc ${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(3)} hits ${hits.join(' ')}`);
      }
      return out.join('\n');
    }));
    await page.keyboard.up('w'); await gwait(0.4);
    // turn the view quickly: the body follows a little behind
    await ev(() => { window.__t.foot.yaw += 0.5; window.__t.foot.pitch = -1.0; }); await gwait(0.12); await shot('f-turn');
    // the body from outside: standing, mid-stride and swimming
    await freeze(); await setup2();
    const T = 'window.__t';
    const pose = (o) => ev((o) => { const t = window.__t, f = t.foot; Object.assign(f, o, { yaw: 0 }); const r = t.FPBODY.root; for (let i = 0; i < 150; i++) t.FPBODY.update(1 / 60); r.position.set(0, 0, 0); r.updateMatrixWorld(true); }, o);
    const lk = (n, cp, tp) => look(n, `${T}.FPBODY.root`, cp, tp, 34);
    await pose({ swimK: 0, mv: 0, sp: 0, wade: 0, under: false, swim: false, pitch: -1.2 });
    await lk('fp-stand-front', [1.5, -0.45, -3.0], [0, -0.8, 0.3]);
    await lk('fp-stand-back', [-1.3, -0.3, 3.4], [0, -0.8, 0.3]);
    await lk('fp-stand-side', [3.2, -0.6, 0.3], [0, -0.8, 0.3]);
    await lk('fp-chest', [0.35, -0.15, -0.9], [0, -0.4, 0.05]);
    await pose({ swimK: 0, mv: 1, sp: 0.6, ph: 0.9, wade: 0, pitch: -1.0 });
    await lk('fp-stride', [3.2, -0.6, 0.3], [0, -0.8, 0.3]);
    await pose({ swimK: 1, mv: 0.6, sp: 0, under: true, swim: true, pitch: -0.3 });
    await lk('fp-swim', [3.4, -0.3, 0.8], [0, -0.5, 0.8]);
  }
  if (part === 'DRONE') {
    const shot = (n) => page.screenshot({ path: `shot-y-drone-${n}.png` });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await ev(() => { const t = window.__t, P = t.P; P.pos.y = 40; P.p = 0; P.sy = 0; t.vc.x = 0; t.vc.y = 0; t.prevShipPos.copy(P.pos); });
    await ev(() => window.__t.FAIL.force('fuel'));
    await gwait(1.2);
    const toStation = (back) => ev((back) => {
      const t = window.__t, g = t.FAIL.dbg().STN.g, P = t.P, h = t.pathHeading(g.position.z), dir = -Math.cos(P.h) <= 0 ? -1 : 1;
      P.pos.set(g.position.x, g.position.y, g.position.z - dir * back);
      P.pos.x = t.pathX(P.pos.z); P.h = dir < 0 ? h : h + Math.PI; P.p = 0; P.sy = 0; P.bank = 0; P.sx = 0; t.vc.x = 0; t.vc.y = 0;
      t.prevShipPos.copy(P.pos); t.camera.position.set(P.pos.x - Math.sin(P.h) * 16, P.pos.y + 5, P.pos.z + Math.cos(P.h) * 16); t.lookSmooth.copy(P.pos);
      return JSON.stringify({ st: t.FAIL.dbg().STN.on, spd: Math.round(P.speed), d: Math.round(P.pos.distanceTo(g.position)) });
    }, back);
    console.log('placed', await toStation(260)); await gwait(0.15); await shot('a-far');
    console.log('placed', await toStation(150)); await gwait(0.15); await shot('b-mid');
    console.log('placed', await toStation(80)); await gwait(0.15); await shot('c-near');
    await gwait(1.5); await shot('d-after');
    console.log('state', await ev(() => { const t = window.__t, d = t.FAIL.dbg(); return JSON.stringify({ kind: d.S.kind, fuel: +d.S.fuel.toFixed(2), on: d.STN.on, leaving: +d.STN.leaving.toFixed(2) }); }));
    // the studio: the drone on its own, fuel livery then oxygen livery
    await freeze(); await setup2();
    const T = 'window.__t';
    await ev(() => { const S = window.__t.FAIL.dbg().STN; S.leaving = 0; S.glowMat.color.setRGB(3, 1.6, 0.4); S.lamp.visible = true; });
    const D = `(() => { const g = ${T}.FAIL.dbg().STN.g; g.rotation.set(0, 0, 0); return g; })()`;
    await snap2('drone', D, [[0.6, 0.18, 1.0], [2.3, 0.3, 1.0], [0.0, 0.03, 1.0], [1.57, 0.02, 1.0], [0.9, -0.45, 1.0], [0.5, 1.2, 1.0]], 200);
    await look('drone-fan', D, [18, 26, 14], [10.9, 19.1, 5.3], 36);
    await look('drone-hoop', D, [6, 2, 26], [0, -2, 0], 50);
    await look('drone-tank', D, [9, 18, 16], [0, 15.2, 0], 45);
    await look('drone-under', D, [5, -16, 12], [0, -9, 0], 45);
    await ev(() => { const S = window.__t.FAIL.dbg().STN; S.tankMat.color.set(0xe6ecef); S.glowMat.color.setRGB(0.5, 2.4, 3); });
    await snap2('drone-o2', D, [[0.6, 0.18, 1.0]], 200);
  }
  if (part === 'LIGHTS') {
    const shot = (n) => page.screenshot({ path: `shot-y-lights-${n}.png` });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    console.log('site lights', await ev(() => { const t = window.__t; return JSON.stringify(t.siteGroup.children.map((o) => o.type + (o.count ? ':' + o.count : ''))); }));
    // short final over the mission strip
    await approach({ h: 9, p: -0.05, spd: 40, gear: true });
    await gwait(0.25); await shot('a-final');
    await page.waitForFunction(() => window.__t.pilot.mode !== 'air' || window.__t.state !== 'playing', null, { polling: 100 });
    await ev(() => { window.__t.vc.y = 0; });
    await page.waitForFunction(() => window.__t.P.speed < 0.8, null, { polling: 200 });
    await gwait(0.4);
    await ev(() => window.__t.interact());
    await page.waitForFunction(() => window.__t.pilot.mode === 'foot' && window.__t.state === 'playing', null, { polling: 100 });
    // stand beside a light and look at it, then along the row
    const near = (k, dx, dz, pitch) => ev(([k, dx, dz, pitch]) => {
      const t = window.__t, THREE = t.THREE, bm = t.siteGroup.children.find((o) => o.isInstancedMesh && o.material.vertexColors), m = new THREE.Matrix4(), p = new THREE.Vector3();
      bm.getMatrixAt(k, m); p.setFromMatrixPosition(m);
      const f = t.foot; f.pos.set(p.x + dx, t.footGround(p.x + dx, p.z + dz) + 1.65, p.z + dz); f.yaw = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z)); f.pitch = pitch;
      return p.toArray().map((v) => +v.toFixed(2)).join(',') + ' ground ' + t.footGround(p.x, p.z).toFixed(2) + ' pad ' + t.SITE.padY.toFixed(2);
    }, [k, dx, dz, pitch]);
    console.log('light 4', await near(4, 1.2, 1.4, -0.75)); await gwait(0.5); await shot('b-close');
    console.log('light 6', await near(6, 0.6, 6, -0.25)); await gwait(0.5); await shot('c-row');
    // the emergency strip, laid down by a wing failure
    await ev(() => { const t = window.__t; t.foot.pos.copy(t.P.pos); });
    await ev(() => { const t = window.__t; t.board ? 0 : 0; });
    console.log('emg', await ev(() => { const t = window.__t; t.FAIL.force('wing'); return JSON.stringify({ emg: !!t.EMG, kids: t.emgGroup.children.map((o) => o.type + (o.count ? ':' + o.count : '')) }); }));
    await freeze(); await setup2();
    const T = 'window.__t';
    await ev(() => { const S = window.__studio; S.sc.add(new window.__t.THREE.Mesh(new window.__t.THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new window.__t.THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.9 }))); });
    const one = `(() => { const t = ${T}, g = new t.THREE.Group(); t.edgeLightsTest(g); return g; })()`;
    await ev(() => { window.__t.edgeLightsTest = (g) => { const T = window.__t; T.edgeLights(g, [{ x: 0, y: 0, z: 0, c: T.EDGE_TEAL }, { x: 1.2, y: 0, z: -0.6, c: T.EDGE_RED }, { x: -1.2, y: 0, z: -0.6, c: T.EDGE_GREEN }, { x: 0, y: 0, z: -1.6, c: T.EDGE_WHITE }]); }; });
    await look('lights-studio', one, [1.6, 1.2, 2.4], [0, 0.35, -0.5], 40);
    await look('lights-macro', one, [0.55, 0.9, 0.9], [0, 0.45, 0], 40);
    const emg = `(() => { const t = ${T}, g = new t.THREE.Group(); for (const o of [...t.emgGroup.children]) if (!o.isPoints) g.add(o.clone()); return g; })()`;
  }
  if (part === 'SPACE') {
    const shot = (n) => page.screenshot({ path: `shot-y-space-${n}.png` });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    const toSpace = () => ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); });
    await toSpace(); await gwait(0.6);
    console.log('mode', await ev(() => window.__t.world.mode));
    // one displayed frame: reset after the game's render in one frame, read after its render in the next
    const perf = () => ev(() => new Promise((res) => { const r = window.__t.renderer; requestAnimationFrame(() => { r.info.autoReset = false; r.info.reset(); requestAnimationFrame(() => { const i = r.info.render; const o = `calls ${i.calls} tris ${i.triangles}`; r.info.autoReset = true; res(o); }); }); }));
    const park = (dist, side = 0) => ev(([dist, side]) => {
      const t = window.__t, st = t.STATION, THREE = t.THREE, up = new THREE.Vector3(0, 1, 0);
      const pos = st.gate.clone().addScaledVector(st.out, dist * st.scale), aim = st.gate.clone();
      if (side) { const r = new THREE.Vector3().crossVectors(st.out, up).normalize(); pos.addScaledVector(r, side * st.scale); }
      t.world.origin.copy(pos).sub(t.P.pos); t.SP.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, aim, up));
      t.P.speed = 0; t.vel.set(0, 0, 0); t.camera.position.copy(t.P.pos).addScaledVector(st.out, 18).add(new THREE.Vector3(0, 5, 0)); t.lookSmooth.copy(t.P.pos); t.prevShipPos.copy(t.P.pos);
    }, [dist, side]);
    await park(1100, 300); await gwait(0.5); await shot('a-far'); console.log('far', await perf());
    await park(420); await gwait(0.5); await shot('b-mid'); console.log('mid', await perf());
    await park(160); await gwait(0.5); await shot('c-near'); console.log('near', await perf());
    await ev(() => { const t = window.__t; t.DOCK = t.STATION; t.beginDocking(); });
    for (const [tt, n] of [[0.7, 'd-beam1'], [1.5, 'e-beam2'], [2.05, 'f-beam3']]) { await page.waitForFunction((x) => window.__t.state !== 'docking' || window.__t.time >= 0, tt); await gwait(tt === 0.7 ? 0.7 : 0.75); await shot(n); console.log(n, await ev(() => window.__t.state)); }
    await page.waitForFunction(() => window.__t.HAB.on, null, { timeout: 20000 });
    await gwait(1.0); await shot('g-hangar'); console.log('docked', await ev(() => JSON.stringify({ st: window.__t.state, hab: window.__t.HAB.on, ph: window.__t.HAB.phase })));
    await ev(() => window.__t.undock()); await gwait(1.5); console.log('undocked', await ev(() => window.__t.state + ' ' + window.__t.world.mode));
    if (await ev(() => window.__t.world.mode !== 'space')) { await toSpace(); await gwait(0.6); }
    console.log('mode2', await ev(() => window.__t.world.mode));
    // the asteroid belt, then the Kuiper belt's ice
    const zone = (r) => ev((r) => { const t = window.__t, S = t.SOLAR, pos = S.sunPos.clone().addScaledVector(S.e1, r); t.world.origin.copy(pos).sub(t.P.pos); t.P.speed = 40; t.prevShipPos.copy(t.P.pos); t.lookSmooth.copy(t.P.pos); }, r);
    await zone(96e6); await gwait(1.2); await shot('h-belt'); console.log('belt', await perf(), await ev(() => window.__t.space.children.filter((o) => o.isInstancedMesh && o.material.vertexColors).map((m) => m.count).join(',')));
    await gwait(1.0); await shot('i-belt2');
    await zone(620e6); await gwait(1.2); await shot('j-kuiper'); console.log('kuiper', await perf());
  }
  if (part === 'UW') {
    const shot = (n) => page.screenshot({ path: `shot-y-uw-${n}.png` });
    await ev(() => { window.__t.bank.up.water = 3; });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await ev(() => { const t = window.__t; window.__steer = setInterval(() => { if (!t.UW.on) return; const z = t.P.pos.z; t.P.h = t.pathHeading(z - 30) + Math.max(-0.4, Math.min(0.4, (t.P.pos.x - t.pathX(z)) * 0.02)); }, 30); });
    await ev(() => { const t = window.__t; const z = t.P.pos.z; t.P.pos.set(t.pathX(z), 7, z); t.P.h = t.pathHeading(z); t.P.p = -0.45; t.prevShipPos.copy(t.P.pos); });
    await page.waitForFunction(() => window.__t.UW.on || window.__t.state !== 'playing', null, { timeout: 60000 });
    await ev(() => { window.__t.P.p = -0.25; }); await gwait(1.2);
    await ev(() => { const t = window.__t; t.admin.slow = true; t.FISH.spawn(true); }); await gwait(0.4); await shot('a-fish');
    await gwait(0.6); await shot('b-fish2');
    for (let k = 0; k < 3; k++) {
      await ev((k) => { const t = window.__t; const s = t.FISH.schools[k]; if (!s) return; t.state = 'paused'; document.getElementById('pauseNote').hidden = true;
        const c = new t.THREE.Vector3(s.cx, s.cy, s.cz); t.camera.position.set(s.cx + Math.cos(s.dir) * 6, s.cy + 1.0, s.cz + Math.sin(s.dir) * 6); t.camera.up.set(0, 1, 0); t.camera.lookAt(c); }, k);
      await page.waitForTimeout(700); await shot('c-close' + k);
      console.log('school', k, await ev((k) => { const s = window.__t.FISH.schools[k]; return s ? JSON.stringify({ kind: s.kind, n: s.n || s.count }) : 'none'; }, k));
    }
    await ev(() => { const t = window.__t; if (t.state === 'paused') t.state = 'playing'; t.admin.slow = false; });
  }
  if (part === 'EMG') {
    const shot = (n) => page.screenshot({ path: `shot-y-emg-${n}.png` });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await ev(() => { const t = window.__t, P = t.P; P.pos.y = 40; P.p = 0; P.sy = 0; t.vc.x = 0; t.vc.y = 0; t.prevShipPos.copy(P.pos); });
    await ev(() => window.__t.FAIL.force('wing')); await gwait(1.0);
    console.log('emg', await ev(() => { const t = window.__t; return JSON.stringify({ emg: !!t.EMG, kids: t.emgGroup.children.map((o) => o.type + (o.count ? ':' + o.count : '')) }); }));
    const over = (back, h) => ev(([back, h]) => {
      const t = window.__t, E = t.EMG, P = t.P, dir = -Math.cos(P.h) <= 0 ? -1 : 1, z = E.z - dir * (E.len * 0.5 + back), x = t.pathX(z) + E.side * E.off;
      P.pos.set(x, E.padY + h, z); P.h = t.pathHeading(z) + (dir < 0 ? 0 : Math.PI); P.p = -0.06; P.sy = 0; P.bank = 0; P.sx = 0; t.vc.x = 0; t.vc.y = 0; P.speed = 40;
      t.prevShipPos.copy(P.pos); t.camera.position.set(x, P.pos.y + 6, z - dir * 16); t.lookSmooth.copy(P.pos);
    }, [back, h]);
    await over(220, 22); await gwait(0.3); await shot('a-final');
    await over(40, 8); await gwait(0.3); await shot('b-short');
  }
  if (part === 'STN') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5);
    await freeze(); await setup2();
    const T = 'window.__t';
    if (process.env.SPACEENV) await ev(() => { window.__studio.sc.environment = null; });
    await snap2('stn-a', `(() => { const g = ${T}.STATION.model.g; g.quaternion.identity(); return g; })()`, [[0.55, 0.3, 1.0], [2.6, 0.35, 1.0], [3.14, 0.02, 0.95], [1.57, 0.0, 1.0]]);
    await look('stn-dock', `${T}.STATION.model.g`, [40, 22, -150], [0, 0, -30], 40);
    await look('stn-door', `${T}.STATION.model.g`, [14, 8, -80], [0, 0, -36], 40);
    await look('stn-hub', `${T}.STATION.model.g`, [60, 30, 10], [0, 0, 20], 50);
    await look('stn-ring', `${T}.STATION.model.g`, [150, 60, -60], [100, 0, 0], 45);
    await look('stn-wing', `${T}.STATION.model.g`, [120, 40, 0], [150, 0, 40], 50);
    await look('stn-aft', `${T}.STATION.model.g`, [-60, 40, 130], [0, 0, 70], 45);
    await snap2('stn-big', `(() => { const g = ${T}.STATIONS[1].model.g; g.quaternion.identity(); return g; })()`, [[0.55, 0.3, 1.0], [2.4, 0.3, 1.0]]);
    await look('stn-shuttle', `${T}.STATION.model.drones[0].d`, [12, 6, -16], [0, 0, 0], 40);
  }
  if (part === 'STUDIO4') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5);
    await freeze(); await setup2();
    const T = 'window.__t';
    const rockRow = (from, col) => `(() => { const t = ${T}, g = new t.THREE.Group(); const ms = t.space.children.filter((o) => o.isInstancedMesh && o.material.vertexColors); ms.slice(${from}, ${from} + 4).forEach((m, i) => { const r = new t.THREE.Mesh(m.geometry, new t.THREE.MeshStandardMaterial({ color: ${col}, roughness: 0.92, vertexColors: true })); r.position.x = i * 2.9; r.rotation.y = i; g.add(r); }); return g; })()`;
    await snap2('rocks-hi', rockRow(0, '0x8a8174'), [[0.3, 0.25, 0.85]]);
    await snap2('rocks-lo', rockRow(4, '0x8a8174'), [[0.3, 0.25, 0.85]]);
    await snap2('ice-hi', rockRow(0, '0xa9b9d0'), [[2.5, 0.4, 0.85]]);
    await look('rock-close', rockRow(0, '0x8a8174'), [1.2, 0.9, 2.4], [0.3, 0, 0], 40);
    const fishM = (k, col) => `new ${T}.THREE.Mesh(window.__fishGeo(${k}), new ${T}.THREE.MeshStandardMaterial({ color: ${col}, roughness: 0.4, metalness: ${k === 0 ? 0.3 : 0.1}, side: 2, vertexColors: true }))`;
    await snap2('fish0', fishM(0, '0x6f8fa0'), [[1.57, 0.05, 1.0], [0.9, 0.35, 1.0], [2.6, -0.4, 1.0]]);
    await snap2('fish1', fishM(1, '0x5f6a3a'), [[1.57, 0.1, 1.0], [0.7, 0.4, 1.0]]);
    await snap2('fish2', fishM(2, '0x7a6a58'), [[0.6, 0.6, 1.0], [2.8, -0.5, 1.0], [1.57, 0.08, 1.0]]);
    await snap2('fish3', fishM(3, '0xc9a0e8'), [[1.0, 0.25, 1.0], [1.0, -0.6, 1.0]]);
    await look('shuttle2', `${T}.STATION.model.drones[0].d`, [14, 7, -14], [0, 0, 0], 40);
    await look('shuttle3', `${T}.STATION.model.drones[1].d`, [-12, 8, 16], [0, 0, 0], 40);
  }
  if (part === 'STUDIO3') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5);
    await freeze(); await setup2();
    const T = 'window.__t';
    await snap2('rescue', `window.__stn().g`, [[0.6, 0.2], [2.2, 0.35], [0.0, 0.05]], 200);
    await snap2('station', `${T}.STATION.model.g`, [[0.7, 0.25], [2.4, 0.5], [0.2, 0.0]]);
    await snap2('rig', `${T}.RIG.root`, [[0.9, 0.3], [2.6, 0.2]], 0.6);
    await snap2('fpbody', `${T}.FPBODY.root`, [[0.6, 0.15], [3.0, 0.15]]);
    for (let k = 0; k < 4; k++) await snap2('fish' + k, `new ${T}.THREE.Mesh(window.__fishGeo(${k}), new ${T}.THREE.MeshStandardMaterial({ color: 0x8aa0b0, roughness: 0.5, side: 2 }))`, [[1.2, 0.3]]);
    await snap2('rocks', `(() => { const g = new ${T}.THREE.Group(); ${T}.space.children.filter((o) => o.isInstancedMesh && o.geometry.type === 'IcosahedronGeometry').forEach((m, i) => { const r = new ${T}.THREE.Mesh(m.geometry, new ${T}.THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 0.92, flatShading: true })); r.position.x = i * 2.6; g.add(r); }); return g; })()`, [[0.3, 0.2]]);
    const pAt = `(() => { const t = ${T}; const p = t.P.pos.clone(); p.y = t.meshY(p.x, p.z); return p; })()`;
    for (const k of ['glass shards', 'salt crystals', 'charged cells', 'ring ice samples', 'singing crystals', 'void pearls'])
      await snap2('node-' + k.replace(/ /g, '_'), `(() => { const p = ${pAt}; const g = ${T}.PROPS.node('${k}', ${T}.mulberry32(7), p); g.position.copy(p); return g; })()`, [[0.7, 0.45]]);
    await snap2('pit', `(() => { const p = ${pAt}; const g = ${T}.PROPS.pit(p); return g; })()`, [[0.7, 0.5]]);
  }
  if (part === 'STUDIO') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5);
    await setup();
    const T = 'window.__t';
    // mission items, one per mission
    for (const id of ['earth', 'moon', 'mars', 'venus', 'mercury', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'proxb', 'siriusb', 'trappist', 'betelgeuse', 'andromeda', 'triangulum', 'lmc'])
      await snap('item-' + id, `${T}.makeItem('${id}')`);
    // generic resource nodes
    for (const k of ['glass shards', 'salt crystals', 'charged cells', 'ring ice samples', 'singing crystals', 'void pearls'])
      await snap('node-' + k.replace(/ /g, '_'), `${T}.makeNode('${k}', ${T}.mulberry32(7))`);
    await snap('pit', `${T}.PROPS.pit ? ${T}.PROPS.pit() : new ${T}.THREE.Group()`);
    // the rescue station from in-flight failures
    await snap('rescue', `window.__stn().g`, [[0.6, 0.2], [2.2, 0.35]]);
    // first-person tools and body
    await snap('rig', `${T}.RIG.root`, [[0.9, 0.3], [2.6, 0.2]]);
    await snap('fpbody', `${T}.FPBODY.root`, [[0.6, 0.15], [3.0, 0.15]]);
  }
  if (part === 'STUDIO2') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5);
    await setup();
    const T = 'window.__t';
    await snap('glider', `${T}.ship.root`, [[0.7, 0.25], [2.5, 0.3], [3.14, 0.05], [1.57, 0.6]]);
    await snap('station', `${T}.STATION.model`, [[0.7, 0.25], [2.4, 0.5]]);
    await snap('station2', `${T}.STATIONS.find((s) => s !== ${T}.STATION).model`, [[0.7, 0.25]]);
    await snap('cruiser', `${T}.BIG.model(2).g`, [[0.7, 0.25], [2.6, 0.3]]);
    await snap('carrier', `${T}.BIG.model(3).g`, [[0.7, 0.25], [2.6, 0.3]]);
    await snap('folk', `(() => { const p = ${T}.CUT.person({ shirt: 0x7a2f22, vest: 0x3a2a1a, pants: 0x2c3448, hat: 'cowboy', hatC: 0x6a4428, cowboyBoots: true, boots: 0x5a3418, mustache: true, bandana: 0xb3361f, skin: 0xc8906a, hair: 0x2a1a10 }); ${T}.CUT.pose(p, { walk: 0 }); return p.root; })()`, [[0.5, 0.1], [3.4, 0.1]]);
    await snap('folk2', `(() => { const p = ${T}.CUT.person({ female: true, dress: 0x2f4a6b, apron: 0xece6d8, hair: 0x6a4a2a, bun: true, skin: 0xe0b090, boots: 0x2a1c14 }); ${T}.CUT.pose(p, { walk: 0 }); return p.root; })()`, [[0.5, 0.1]]);
  }
};
// second pass: the game loop frozen and the HUD hidden, so nothing paints over the studio
