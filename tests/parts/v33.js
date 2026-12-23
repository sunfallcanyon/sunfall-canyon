// V33: the docking ring turns on its gimbal, and the tractor beam bends round past what the ring can reach
module.exports = async (page, { gwait, part }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const shot = (n) => page.screenshot({ path: `shot-v-${n}.png` });
  const toSpace = () => ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); });
  // put the ship dist out from the gate, ang degrees round from straight out of the ring, toward the station's +x (yaw) or +y (pitch)
  const place = (ang, axis, dist, facing) => ev(([ang, axis, dist, facing]) => {
    const t = window.__t, THREE = t.THREE, st = t.STATIONS.find((x) => x.id === (window.__st || 'station')), a = (ang * Math.PI) / 180;
    const side = new THREE.Vector3(axis === 'pitch' ? 0 : 1, axis === 'pitch' ? 1 : 0, 0).applyQuaternion(st.q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(st.q);
    const dir = st.out.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
    const pos = st.gate.clone().addScaledVector(dir, dist * st.scale);
    t.world.origin.copy(pos).sub(t.P.pos);
    const toGate = st.gate.clone().sub(pos).normalize(), nose = facing === 'in' ? toGate : toGate.clone().negate();
    t.SP.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), nose, Math.abs(nose.dot(up)) > 0.95 ? side : up));
    t.pilot.throttle = 0; t.P.speed = 1; t.vel.copy(nose);
    t.camera.position.copy(t.P.pos).addScaledVector(nose, -18).addScaledVector(up, 5); t.lookSmooth.copy(t.P.pos); t.prevShipPos.copy(t.P.pos);
    t.dockSeq.after = 0; t.DOCK = st;
  }, [ang, axis, dist, facing]);
  // freeze the frame and look at it from a spot in the station's own frame
  const extView = async (name, camL, tgtL) => {
    await ev(([camL, tgtL]) => {
      const t = window.__t, THREE = t.THREE, st = t.STATIONS.find((x) => x.id === (window.__st || 'station')), g = st.model.g; window.__prevState = t.state; t.state = 'paused';
      const pn = document.getElementById('pauseNote'); if (pn) pn.hidden = true;
      g.updateMatrixWorld(true);
      const c = g.localToWorld(new THREE.Vector3(...camL)), tg = g.localToWorld(new THREE.Vector3(...tgtL));
      t.camera.position.copy(c); t.camera.up.set(0, 1, 0).applyQuaternion(st.q); t.camera.lookAt(tg); t.camera.updateMatrixWorld(true);
    }, [camL, tgtL]);
    await page.waitForTimeout(1200); await shot(name);
    await ev(() => { const t = window.__t; t.state = window.__prevState; t.camera.up.set(0, 1, 0); });
  };
  const summary = () => ev(() => {
    const R = window.__rec, t = window.__t, pull = R.filter((r) => r.ph === 'pull'), sw = R.filter((r) => r.ph === 'swing');
    const tilt = (r) => +((Math.acos(Math.cos(r.y) * Math.cos(r.p)) * 180) / Math.PI).toFixed(1);
    const near = pull.filter((r) => r.lz > -4);   // at or past the ring's face
    const behind = pull.filter((r) => r.lz > 3 && Math.hypot(r.lx, r.ly) < 45);
    const last = pull[pull.length - 1] || {}, end = R[R.length - 1] || {};
    return JSON.stringify({
      frames: R.length, pullFrames: pull.length, swingFrames: sw.length,
      tiltStart: pull[0] ? tilt(pull[0]) : null, tiltEndPull: pull.length ? tilt(last) : null, tiltMax: R.length ? Math.max(...R.map(tilt)) : null, tiltEnd: R.length ? tilt(end) : null,
      lastPull: last.lz !== undefined ? [last.lx, last.ly, last.lz] : null,
      maxOffCentreAtFace: near.length ? +Math.max(...near.map((r) => Math.hypot(r.lx, r.ly))).toFixed(2) : null,
      framesBehindRing: behind.length, beamFrames: R.filter((r) => r.bv).length, reach: +((t.RING_REACH * 180) / Math.PI).toFixed(1),
    });
  });
  const scenario = async (name, ang, axis, dist, { pre = 1.6, expect = true, views = [] } = {}) => {
    await ev(() => { window.__rec = []; });
    if (pre) { await place(ang, axis, dist, 'out'); await gwait(pre); }   // facing away: the ring watches it but the beam leaves it alone
    const r0 = await ev(() => { const s = window.__t.STATIONS.find((x) => x.id === (window.__st || 'station')); return `ring before ${((Math.acos(Math.cos(s.ringY) * Math.cos(s.ringP)) * 180) / Math.PI).toFixed(1)}° state ${window.__t.state}`; });
    await place(ang, axis, dist, 'in');
    const got = await page.waitForFunction(() => window.__t.state === 'docking', null, { timeout: 6000, polling: 50 }).then(() => true, () => false);
    if (!expect) { await gwait(0.6); console.log(name, r0, 'captured:', got, 'state now', await ev(() => window.__t.state), got ? 'UNEXPECTED' : 'ok, left alone'); return; }
    if (!got) { console.log(name, r0, 'NOT CAPTURED'); return; }
    const info = await ev(() => { const d = window.__t.dockSeq; return `T ${d.T.toFixed(2)} big ${!!d.big} shuttle ${!!d.shuttle}`; });
    for (const [frac, cam, tgt, tag] of views) {
      await page.waitForFunction((f) => { const t = window.__t, d = t.dockSeq; return t.state !== 'docking' || d.phase !== 'pull' || d.t >= d.T * f; }, frac, { timeout: 30000, polling: 30 });
      if (await ev(() => window.__t.state === 'docking')) await extView(`${name}-${tag}`, cam, tgt);
    }
    await page.waitForFunction(() => window.__t.HAB.on, null, { timeout: 60000, polling: 100 }).catch(() => {});
    console.log(name, r0, info, await summary(), 'docked', await ev(() => window.__t.HAB.on));
    await ev(() => window.__t.undock()); await gwait(0.6);
  };

  if (part === 'GIMBAL') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5);
    await ev(() => { window.requestAnimationFrame = () => 0; const cv = document.querySelector('canvas'); for (const e of document.body.querySelectorAll('*')) if (e !== cv && !e.contains(cv)) e.style.display = 'none'; });
    await ev(() => {
      const t = window.__t, THREE = t.THREE, R = t.renderer;
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x30353c); sc.environment = t.scene.environment || null;
      sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4036, 1.2));
      const sun = new THREE.DirectionalLight(0xfff4e6, 3.0); sun.position.set(-3, 6, -4); sc.add(sun);
      const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 5000);
      const g = t.STATION.model.g; g.parent.remove(g); sc.add(g); g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1);
      window.__look = (y, p, cp, tp) => { const st = t.STATION; st.model.ring.yaw.rotation.y = y; st.model.ring.pitch.rotation.x = p; g.updateMatrixWorld(true); cam.position.set(...cp); cam.lookAt(...tp); R.setRenderTarget(null); R.render(sc, cam); };
    });
    const views = [
      ['g-rest-34', 0, 0, [-70, 40, -120], [0, 0, -40]],
      ['g-yaw35-34', 0.61, 0, [-70, 40, -120], [0, 0, -40]],
      ['g-yaw35-side', 0.61, 0, [-120, 8, -40], [0, 0, -40]],
      ['g-yaw-35-top', -0.61, 0, [0, 140, -45], [0, 0, -42]],
      ['g-pitch35-side', 0, 0.61, [-130, 10, -42], [0, 0, -40]],
      ['g-pitch-35-side', 0, -0.61, [-130, 10, -42], [0, 0, -40]],
      ['g-combo', 0.43, 0.43, [-80, 55, -125], [0, 0, -40]],
      ['g-yoke', 0.3, 0.2, [-35, 62, -70], [0, 30, -38]],
    ];
    for (const [n, y, p, cp, tp] of views) { await ev(([y, p, cp, tp]) => window.__look(y, p, cp, tp), [y, p, cp, tp]); await page.waitForTimeout(300); await shot(n); }
    console.log('gimbal views done');
  }
  if (part === 'SCALED') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await toSpace(); await gwait(0.6);
    await ev(() => {
      const t = window.__t; window.__rec = [];
      const tick = () => {
        if (t.state === 'docking') {
          const st = t.DOCK, pr = st.model.ring.pitch; pr.updateMatrixWorld(true);
          const lp = pr.worldToLocal(t.P.pos.clone());
          window.__rec.push({ t: +t.time.toFixed(3), ph: t.dockSeq.phase, y: st.ringY, p: st.ringP, lx: +lp.x.toFixed(2), ly: +lp.y.toFixed(2), lz: +lp.z.toFixed(2), bv: t.beam.visible });
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    for (const id of (process.env.ONLYCARRIER ? [] : ['belt-station', 'oort-station'])) {
      await ev((id) => { window.__st = id; }, id);
      await place(0, 'yaw', 1500, 'out'); await gwait(0.6);
      await scenario(id + '-yaw70', 70, 'yaw', 140, {});
      console.log(id, 'dock name', await ev(() => window.__t.DOCK.id));
    }
    await ev(() => { window.__st = 'oort-station'; window.__t.MS.ship = 3; }); await place(0, 'yaw', 1500, 'out'); await gwait(0.8);
    await scenario('oort-carrier50', 50, 'yaw', 140, { views: [[0.5, [-120, 160, -320], [40, 0, -90], 'mid']] });
  }
  if (part === 'CHASE') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await toSpace(); await gwait(0.6);
    await place(80, 'yaw', 140, 'out'); await gwait(1.6);
    await place(80, 'yaw', 140, 'in');
    await page.waitForFunction(() => window.__t.state === 'docking', null, { timeout: 6000, polling: 50 });
    for (const f of [0.12, 0.35, 0.6, 0.85]) {
      await page.waitForFunction((f) => { const d = window.__t.dockSeq; return d.phase !== 'pull' || d.t >= d.T * f; }, f, { polling: 30 });
      await shot(`chase-${Math.round(f * 100)}`);
    }
    await page.waitForFunction(() => window.__t.dockSeq.phase === 'swing' && window.__t.dockSeq.t > 0.5, null, { polling: 30 }).catch(() => {});
    await shot('chase-swing');
  }
  if (part === 'BIGDBG') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await toSpace(); await gwait(0.6);
    await ev(() => { window.__t.MS.ship = 2; }); await place(0, 'yaw', 600, 'out'); await gwait(0.8);
    await place(55, 'yaw', 140, 'out'); await gwait(1.2);
    await place(55, 'yaw', 140, 'in');
    await page.waitForFunction(() => window.__t.state === 'docking', null, { timeout: 6000, polling: 50 });
    await page.waitForFunction(() => { const d = window.__t.dockSeq; return d.t > d.T * 0.6; }, null, { polling: 30 });
    console.log('big', await ev(() => { const t = window.__t, THREE = t.THREE, m = t.BIG.models[2]; m.g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m.g); const c = b.getCenter(new THREE.Vector3()); return JSON.stringify({ mode: t.BIG.mode, vis: m.g.visible, inScene: !!m.g.parent, size: b.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(1)), centreToShip: +c.distanceTo(t.P.pos).toFixed(1), glider: t.ship.root.visible }); }));
    await extView('big-close', [-40, 30, -110], [20, 0, -70]);
  }
  if (part === 'DOCK') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
    await toSpace(); await gwait(0.6);
    console.log('mode', await ev(() => window.__t.world.mode));
    await ev(() => {
      const t = window.__t; window.__rec = [];
      const tick = () => {
        if (t.state === 'docking') {
          const st = t.DOCK, pr = st.model.ring.pitch; pr.updateMatrixWorld(true);
          const lp = pr.worldToLocal(t.P.pos.clone());
          window.__rec.push({ t: +t.time.toFixed(3), ph: t.dockSeq.phase, y: st.ringY, p: st.ringP, lx: +lp.x.toFixed(2), ly: +lp.y.toFixed(2), lz: +lp.z.toFixed(2), bv: t.beam.visible });
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    // the new gimbal at rest, close up
    await place(0, 'yaw', 400, 'out'); await gwait(1.2);
    await extView('a-rest', [-75, 42, -150], [0, 0, -44]);
    await extView('a-rest2', [62, -30, -110], [0, 0, -40]);
    // straight in from the front: the ring needn't turn
    await scenario('front', 0, 'yaw', 140, { views: [[0.5, [-110, 70, -250], [0, 0, -110], 'mid']] });
    // 25° round: the ring turns to face it and the beam runs straight
    await scenario('yaw25', 25, 'yaw', 140, { views: [[0.45, [-120, 95, -230], [25, 0, -110], 'mid']] });
    // 80° round: the ring turns as far as it can and the beam bends
    await scenario('yaw80', 80, 'yaw', 140, { views: [[0.15, [-70, 170, -260], [50, 0, -80], 'early'], [0.55, [-70, 170, -260], [50, 0, -80], 'mid'], [0.92, [-80, 48, -150], [0, 0, -50], 'gimbal']] });
    // from above, 70°: the ring tilts up inside its frame
    await scenario('pitch70', 70, 'pitch', 140, { views: [[0.5, [-210, 70, -200], [0, 50, -80], 'mid']] });
    // 97° (a little behind the ring's face, at the side): still caught, brought round the front
    await scenario('yaw97', 97, 'yaw', 140, { views: [[0.5, [-60, 180, -250], [60, 0, -60], 'mid']] });
    // caught without warning at 60°: the ring turns while it reels the ship in
    await scenario('cold60', -60, 'yaw', 120, { pre: 0 });
    // too far round behind: left alone
    await scenario('behind125', 125, 'yaw', 140, { expect: false });
    // flying past, not at the ring: left alone
    await ev(() => { const t = window.__t, THREE = t.THREE, st = t.STATION; const right = new THREE.Vector3(1, 0, 0).applyQuaternion(st.q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(st.q);
      const pos = st.gate.clone().addScaledVector(st.out, 100); t.world.origin.copy(pos).sub(t.P.pos); const nose = right.clone().multiplyScalar(Math.sin(1.4)).addScaledVector(st.out, -Math.cos(1.4)).normalize();   // mostly sideways, only 17% of it toward the ring
      t.SP.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), nose, up)); t.pilot.throttle = 0; t.P.speed = 1; t.vel.copy(nose); t.prevShipPos.copy(t.P.pos); t.dockSeq.after = 0; });
    await gwait(0.6); console.log('flyby state', await ev(() => window.__t.state));
    // the cruiser fits the ring: it stops with its nose through, swung round with the ring
    await ev(() => { window.__t.MS.ship = 2; }); await place(0, 'yaw', 600, 'out'); await gwait(0.8);
    await scenario('cruiser55', 55, 'yaw', 140, { views: [[0.5, [-90, 150, -300], [40, 0, -90], 'mid'], [0.97, [-110, 70, -170], [0, 0, -60], 'end']] });
    // the carrier doesn't fit: it parks and its glider flies in
    await ev(() => { window.__t.MS.ship = 3; }); await place(0, 'yaw', 900, 'out'); await gwait(0.8);
    await scenario('carrier30', 30, 'yaw', 145, { pre: 0.8 });
    await ev(() => { window.__t.MS.ship = 1; }); await gwait(0.5);
    console.log('final', await ev(() => JSON.stringify({ st: window.__t.state, mode: window.__t.world.mode })));
  }
};
