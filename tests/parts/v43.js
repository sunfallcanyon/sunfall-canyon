// V43: the ring magnet slides rings toward the ship, never further than its reach
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-m-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  const start = async () => {
    await ev(() => window.__t.playFromMenu());
    await page.waitForFunction(() => window.__t.state === 'playing', null, { polling: 200 });
    await gwait(Number(process.env.SETTLE || 1.5));
  };

  // a straight-line pass, frame by frame with the game paused, at many offsets, speeds and magnet levels
  if (part === 'UNIT') {
    await start();
    const res = await ev(() => {
      const t = window.__t, M = t.MAG, P = t.P, vel = t.vel, V3 = t.THREE.Vector3;
      t.state = 'paused';
      const rings = [...t.activeRings].filter((r) => r.state === 'idle' && r.pos.z < P.pos.z - 50).sort((a, b) => b.pos.z - a.pos.z);
      const out = { pm: t.pilot.mode, uw: t.UW.on, rings: rings.length, cases: [], bad: [] };
      for (const r of rings.slice(0, 3)) {
        const n = r.n.clone(), ua = new V3(n.z, 0, -n.x), home = r.pos.clone();
        const room = Array.from(M.room(r)).map((v) => +v.toFixed(1));
        const info = { y: +home.y.toFixed(1), room, levels: {} };
        for (const L of [0, 1, 3, 6, 19]) {
          t.bank.up.magnet = L;
          const reach = t.upVal('magnet');
          const rows = [];
          for (const V of [80, 200, 320]) for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, -0.7071]]) for (const d of [0, 4, 8, 9.5, 11, 13, 16, 19, 22]) {
            r.state = 'idle'; r.ou = r.ov = r.vu = r.vv = r.tu = r.tv = 0; r.prevS = null; r.room = null; r.t = 0; r.g.visible = true; r.g.scale.setScalar(1);
            const du = dir[0] * d, dv = dir[1] * d;
            const cross = home.clone().addScaledVector(ua, du); cross.y += dv;
            vel.copy(n).multiplyScalar(-V); P.h = -r.th; P.p = 0;
            let maxOff = 0, vis = null, got = null, maxTilt = 0;
            const dt = 1 / 60;
            for (let k = 0; k < 3.6 * 60; k++) {
              const tr = 3 - k * dt;
              P.pos.copy(cross).addScaledVector(n, V * tr);
              t.time += dt;
              t.updateRings(dt);
              maxOff = Math.max(maxOff, Math.hypot(r.ou, r.ov));
              maxTilt = Math.max(maxTilt, Math.abs(r.sp || 0), Math.abs(r.sy || 0));
              if (got === null && r.state !== 'idle') { got = r.state; vis = Math.hypot(du - r.ou, dv - r.ov); }
            }
            const lim = Math.min(reach, M.roomAt(r, du || 1e-9, dv));
            const expect = d < t.RING_R - 0.4 + (L ? lim : 0) ? 'collected' : 'missed';
            const row = { L, V, d, dir: dir.join(','), got, expect, maxOff: +maxOff.toFixed(2), reach: +reach.toFixed(2), lim: +lim.toFixed(2), vis: vis === null ? null : +vis.toFixed(2), tilt: +maxTilt.toFixed(2), endOff: +Math.hypot(r.ou, r.ov).toFixed(2) };
            rows.push(row);
            if (row.got !== row.expect || row.maxOff > reach + 1e-6 || (L === 0 && row.maxOff > 0)) out.bad.push({ ring: home.z.toFixed(0), ...row });
          }
          const col = rows.filter((x) => x.got === 'collected');
          info.levels[L] = {
            reach: +reach.toFixed(2), runs: rows.length, collected: col.length,
            maxOff: Math.max(...rows.map((x) => x.maxOff)),
            // how often the ring was still short of the ship when it crossed, though it counted
            lagged: col.filter((x) => x.vis >= t.RING_R - 0.4).map((x) => `${x.V}m/s d${x.d} [${x.dir}] vis ${x.vis}`).slice(0, 6),
            worstVis: col.length ? Math.max(...col.map((x) => x.vis)) : null,
            maxTilt: Math.max(...rows.map((x) => x.tilt)),
          };
        }
        out.cases.push(info);
      }
      t.bank.up.magnet = 0;
      return out;
    });
    console.log('UNIT', JSON.stringify(res, null, 1).slice(0, 6000));
    console.log('BAD', res.bad.length, JSON.stringify(res.bad.slice(0, 12)));
  }

  // a real flight at a ring 14 m off to the side: shots on the way in, with and without the magnet
  if (part === 'FLY') {
    await start();
    const L = +(process.env.LV ?? 12), OFFU = +(process.env.OFFU ?? 14), OFFV = +(process.env.OFFV ?? -3), DIST = +(process.env.DIST ?? 260), SPD = +(process.env.SPD ?? 90);
    const pick = await ev((o) => {
      const t = window.__t, P = t.P;
      t.bank.up.magnet = o.L;
      const rings = [...t.activeRings].filter((r) => r.state === 'idle' && r.pos.z < P.pos.z - 400).sort((a, b) => b.pos.z - a.pos.z);
      const r = rings[0]; if (!r) return null;
      window.__ring = r;
      const n = r.n, ua = new t.THREE.Vector3(n.z, 0, -n.x);
      const cross = r.pos.clone().addScaledVector(ua, o.OFFU); cross.y += o.OFFV;
      P.pos.copy(cross).addScaledVector(n, o.DIST); P.h = -r.th; P.p = 0; P.sx = P.sy = 0; P.bank = 0; P.speed = o.SPD;
      t.vc.x = 0; t.vc.y = 0; t.keys.clear(); t.pilot.throttle = 0.25;
      t.prevShipPos.copy(P.pos); t.camera.position.copy(P.pos).addScaledVector(n, 16).add(new t.THREE.Vector3(0, 5, 0)); t.lookSmooth.copy(P.pos);
      return { z: +r.pos.z.toFixed(0), y: +r.pos.y.toFixed(1), reach: +t.upVal('magnet').toFixed(2), room: Array.from(t.MAG.room(r)).map((v) => +v.toFixed(1)), rings: t.run.rings };
    }, { L, OFFU, OFFV, DIST, SPD });
    console.log('PICK', JSON.stringify(pick));
    if (!pick) return;
    const at = (T) => page.waitForFunction((T) => {
      const t = window.__t, r = window.__ring, P = t.P;
      const s = (P.pos.x - r.pos.x) * r.n.x + (P.pos.z - r.pos.z) * r.n.z;
      return s / Math.max(P.speed, 1) <= T || r.state !== 'idle';
    }, T, { polling: 100 });
    const st = () => ev(() => { const t = window.__t, r = window.__ring, P = t.P; const s = (P.pos.x - r.pos.x) * r.n.x + (P.pos.z - r.pos.z) * r.n.z; const ua = [r.n.z, -r.n.x]; const pu = (P.pos.x - r.pos.x) * ua[0] + (P.pos.z - r.pos.z) * ua[1], pv = P.pos.y - r.pos.y; return { s: +s.toFixed(1), shipU: +pu.toFixed(1), shipV: +pv.toFixed(1), ou: +r.ou.toFixed(2), ov: +r.ov.toFixed(2), off: +Math.hypot(r.ou, r.ov).toFixed(2), tilt: [+(r.sp || 0).toFixed(2), +(r.sy || 0).toFixed(2)], state: r.state, on: +t.MAG.on.toFixed(2), rings: t.run.rings, gstate: t.state, spd: Math.round(P.speed) }; });
    for (const T of (process.env.TS || '2.2,1.4,0.8,0.35,0.1').split(',').map(Number)) {
      await at(T);
      console.log('T', T, JSON.stringify(await st()));
      await shot(`T${T}`);
    }
    await page.waitForFunction(() => window.__ring.state !== 'idle', null, { polling: 100 });
    console.log('CROSS', JSON.stringify(await st()));
    await gwait(0.12); await shot('after');
    await gwait(0.6);
    console.log('END', JSON.stringify(await st()));
  }

  // what measuring a ring's room costs, and the shop line for the magnet
  if (part === 'PERF') {
    await start();
    const r = await ev(() => {
      const t = window.__t, M = t.MAG;
      const rings = [...t.activeRings];
      const t0 = performance.now(); let n = 0;
      for (let k = 0; k < 20; k++) for (const r of rings) { M.room(r); n++; }
      const per = (performance.now() - t0) / n;
      const t1 = performance.now(); for (let i = 0; i < 20000; i++) t.heightAt(i * 0.37, -i * 0.91); const hp = (performance.now() - t1) / 20000;
      const U = t.UPGRADES.magnet;
      return { rings: rings.length, msPerRoom: +per.toFixed(3), usPerHeight: +(hp * 1000).toFixed(2), shop0: `${U.blurb}. Now ${U.fmt(U.val(0), 0)}, next ${U.fmt(U.val(1), 1)}.`, shop12: `${U.blurb}. Now ${U.fmt(U.val(12), 12)}, next ${U.fmt(U.val(13), 13)}.` };
    });
    console.log('PERF', JSON.stringify(r));
  }

  // the title screen's autopilot flies the rings too: with the magnet fitted it should just keep working
  if (part === 'TITLE') {
    const st0 = await ev(() => { const t = window.__t; t.bank.up.magnet = 10; return { st: t.state, pm: t.pilot.mode }; });
    console.log('TITLE0', JSON.stringify(st0));
    let maxOff = 0, pulled = 0, col = 0;
    for (let i = 0; i < 12; i++) {
      await gwait(1);
      const r = await ev(() => { const t = window.__t; let m = 0, c = 0, p = 0; for (const r of t.activeRings) { m = Math.max(m, Math.hypot(r.ou, r.ov)); if (r.state === 'collected') c++; if (Math.hypot(r.ou, r.ov) > 0.5) p++; } return { m, c, p, on: t.MAG.on, st: t.state, reach: t.upVal('magnet') }; });
      maxOff = Math.max(maxOff, r.m); pulled = Math.max(pulled, r.p); col = Math.max(col, r.c);
      if (i === 5) await shot('title');
    }
    console.log('TITLE', JSON.stringify({ maxOff: +maxOff.toFixed(2), pulled, col, reach: await ev(() => window.__t.upVal('magnet')) }));
  }
  console.log('ERRS', errs());
};
