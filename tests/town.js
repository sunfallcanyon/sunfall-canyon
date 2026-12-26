// What the tests of Sunfall Town share: putting you, or the glider, somewhere in town, and reading what the game says there
module.exports = async (page, { gwait }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-t-${tag}-${n}.png` });
  let fails = 0;
  const check = (name, ok, got) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${got === undefined ? '' : `  ·  ${typeof got === 'string' ? got : JSON.stringify(got)}`}`); };
  await ev(() => {
    const t = window.__t, T = t.THREE;
    window.__pops = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => window.__pops.push(n.textContent)))).observe(document.getElementById('popups'), { childList: true });
    const H = window.H = {
      // a place in town: s metres out from the canyon rim, z along the canyon
      at: (s, z, y = 0) => new T.Vector3(t.pathX(z) + t.TOWN.D0 + s, t.TOWN.H(z) + y, z),
      // how high the thing you would see from straight above stands over the town's ground there (0: bare ground)
      top: (s, z) => {
        const o = H.at(s, z, 60), rc = new T.Raycaster(o, new T.Vector3(0, -1, 0), 0, 90), hits = [];
        t.scene.updateMatrixWorld(true);
        t.scene.traverseVisible((m) => { if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m.geometry && m.geometry.attributes.position) hits.push(...rc.intersectObject(m, false).filter((h) => h.object.material.opacity !== 0)); });
        const y = Math.max(-99, ...hits.map((h) => h.point.y)); return y === -99 ? null : +(y - t.TOWN.H(z)).toFixed(2);
      },
      // the ten buildings, by the middle of each
      houses: () => [[44.5, -176], [44.5, -189.1], [44.5, -201.2], [44.5, -212.3], [44.5, -223.9], [75.5, -178.5], [75.5, -191.7], [75.5, -202.4], [75.5, -214.1], [75.5, -226.8]].filter(([s, z]) => { const h = H.top(s, z); return h !== null && h > 3; }).length,
      // the glider in the air: where, which way (0: down the canyon, Math.PI: back towards the town), how fast. stick: 1 is right down
      fly: (x, y, z, h, spd, o = {}) => {
        const P = t.P, p = t.pilot;
        P.pos.set(x, y, z); P.h = h; P.p = o.p || 0; P.bank = 0; P.sx = 0; P.sy = 0; P.speed = spd; t.vc.x = 0; t.vc.y = o.stick || 0; t.vel.set(0, 0, 0);
        p.mode = 'air'; p.gear = !!o.gear; p.gearT = o.gear ? 1 : 0; p.flaps = !!o.flaps; p.flapT = o.flaps ? 1 : 0; p.throttle = o.thr ?? 0.5; p.brake = false; p.brakeT = 0; p.gearJam = false;
        t.prevShipPos.copy(P.pos); t.camera.position.set(x - Math.sin(h) * 16, y + 6, z + Math.cos(h) * 16); t.lookSmooth.copy(P.pos);
      },
      // the glider standing on its wheels at a place in town
      park: (s, z, h) => { const a = H.at(s, z); H.fly(a.x, a.y + t.GEAR_H, z, h, 0, { gear: true, thr: 0 }); t.pilot.mode = 'ground'; },
      txt: (box, id) => (document.getElementById(box).hidden ? '' : document.getElementById(id).textContent),
    };
  });
  const pops = () => ev(() => window.__pops.splice(0));
  const see = async (w = 0.3) => { await gwait(w); return ev(() => ({ prompt: H.txt('prompt', 'promptText'), btn: H.txt('actBtn', 'actTxt'), ob: H.txt('objective', 'obS') })); };
  const until = async (fn, a, sec = 60) => { const t0 = await ev(() => window.__t.time); try { await page.waitForFunction(([f, a, end]) => (0, eval)(`(${f})`)(a) || window.__t.time > end, [String(fn), a, t0 + sec], { polling: 150, timeout: 280000 }); } catch (e) { console.log('NOTE  waited too long for', String(fn).slice(0, 80)); } return ev(fn, a); };
  const play = async () => { await ev(() => window.__t.playFromMenu()); await gwait(0.6); await ev(() => { window.__t.admin.god = false; }); };
  // on foot in town: every place is given in a house's own frame, x along its front, z out towards the street
  await ev(() => {
    const t = window.__t, pl = t.CUT.place;
    H.b = (i) => pl.HOUSES[i];
    H.stand = (i, x, z, tx, tz, up = 0) => {   // in front of (or inside) house i, facing another point of its frame
      if (t.pilot.mode !== 'foot') { H.park(16, -300, 0); t.getOut(); }
      H.last = i; const b = H.b(i), a = pl.outOf(b, x, z), c = pl.outOf(b, tx, tz), f = t.foot;
      f.pos.set(a.x, t.footGround(a.x, a.z) + 1.65 + up, a.z); f.yaw = Math.atan2(-(c.x - a.x), -(c.z - a.z)); f.pitch = 0; f.vy = 0; f.grounded = true; t.keys.clear();
    };
    H.in = (i) => { const b = H.b(i), q = pl.into(b, t.foot.pos.x, t.foot.pos.z, [0, 0]); return { x: +q[0].toFixed(2), z: +q[1].toFixed(2), feet: +(t.foot.pos.y - 1.65 - b.py).toFixed(2), ground: +(t.heightAt(t.foot.pos.x, t.foot.pos.z) - b.py).toFixed(2), open: +(H.wide || 0).toFixed(2), w: b.w }; };
  });
  // walk for exactly so many seconds of the game, counted frame by frame in the page; keeps the widest the door of the house you started at got
  const walk = (sec, ...k) => ev(([sec, k]) => new Promise((done) => {
    const t = window.__t, t0 = t.time; H.wide = 0; k.forEach((c) => t.keys.add(c));
    const tick = () => { if (H.last !== undefined) H.wide = Math.max(H.wide, H.b(H.last).open); if (t.time - t0 >= sec) { t.keys.clear(); done(); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }), [sec, ['KeyW', ...k]]);
  const stand = (...a) => ev((a) => H.stand(...a), a), at = (i) => ev((i) => H.in(i), i);
  const done = () => console.log(fails ? `${fails} FAILED` : 'ALL GOOD');
  return { ev, tag, shot, check, pops, see, until, play, walk, stand, at, done, failed: () => fails };
};
