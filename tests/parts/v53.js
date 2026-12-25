// V53: two messages that sent you the wrong way, both checked on the Moon
//   JUMP: beside a ship with nothing wrong with it, a jump must not tell you to weld the damage
//   DUST: once the incubator is full, the game must send you to a station, not back down to the landing strip
//   ALL: both in one go
module.exports = async (page, { gwait, part }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-r-${tag}-${n}.png` });
  let fails = 0;
  const check = (name, ok, got) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${got === undefined ? '' : `  ·  ${typeof got === 'string' ? got : JSON.stringify(got)}`}`); };
  // every popup shown, kept (they leave the page after 1.3 s of real time)
  await ev(() => { window.__pops = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => window.__pops.push(n.textContent)))).observe(document.getElementById('popups'), { childList: true }); });
  const newPops = () => ev(() => window.__pops.splice(0));
  // what the player can read on the screen right now
  const see = async (settle = 0.35) => {
    await gwait(settle);
    return ev(() => {
      const el = (id) => document.getElementById(id), read = (box, id) => (el(box).hidden ? '' : el(id).textContent);
      return { prompt: read('prompt', 'promptText'), button: read('actBtn', 'actTxt'), objective: read('objective', 'obS'), rec: read('recommend', 'recText') };
    });
  };
  const WELD = /weld|damage/i, STATION = /station/i, LANDING = /beacon|strip|\bland\b|gear down|brake|leave (the )?ship/i;

  // the ship standing on the strip with you in it, and nothing wrong with it
  const park = () => ev(() => {
    const t = window.__t, S = t.SITE, z = S.z - 20, x = t.pathX(z) + S.side * S.off;
    t.hullDmg.forEach((d) => { d.fixed = true; });
    t.P.pos.set(x, S.padY + t.GEAR_H, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.bank = 0; t.P.speed = 0; t.vel.set(0, 0, 0);
    t.pilot.mode = 'ground'; t.pilot.throttle = 0; t.pilot.gear = true; t.pilot.gearT = 1; t.prevShipPos.copy(t.P.pos);
    t.camera.position.set(x, t.P.pos.y + 6, z + 16); t.lookSmooth.copy(t.P.pos);
  });
  // flying level along the canyon, well above the rims; off: metres before the strip (minus: past it)
  const fly = (off, y = 1500) => ev(([off, y]) => {
    const t = window.__t, z = t.SITE.z + off;
    t.P.pos.set(t.pathX(z), y, z); t.P.h = 0; t.P.p = 0; t.P.bank = 0; t.P.sx = 0; t.P.sy = 0; t.P.speed = 60; t.vc.x = 0; t.vc.y = 0;
    t.pilot.mode = 'air'; t.pilot.throttle = 0.5; t.pilot.gear = false; t.pilot.gearT = 0; t.prevShipPos.copy(t.P.pos);
    t.camera.position.set(t.P.pos.x, y + 6, z + 16); t.lookSmooth.copy(t.P.pos);
  }, [off, y]);
  const dust = (n) => ev((n) => { window.__t.MS.dust = n; }, n);

  await ev(() => window.__t.playFromMenu()); await gwait(1.5);
  await ev(() => {
    const t = window.__t;
    t.admin.god = false; t.MS.done = ['earth']; t.MS.got = {}; t.MS.dust = 0;
    t.enterSpace(); t.setRegion('sol'); t.landOn(t.BODY.moon);
  });
  await gwait(0.6);
  check('on the Moon, with its errand to do', await ev(() => window.__t.world.body === 'moon' && !!window.__t.SITE && window.__t.SITE.m.id === 'moon'));

  if (part === 'JUMP' || part === 'ALL') {
    // a real jump, with the Space bar; what the prompt says is noted on every frame you are off the ground
    const jump = async () => {
      await ev(() => {
        const t = window.__t, o = window.__jump = { frames: 0, top: 0, said: {}, done: false }, y0 = t.foot.pos.y;
        const tick = () => {
          if (!t.foot.grounded) {
            const s = document.getElementById('prompt').hidden ? '(nothing)' : document.getElementById('promptText').textContent;
            o.frames++; o.top = Math.max(o.top, +(t.foot.pos.y - y0).toFixed(1)); o.said[s] = (o.said[s] || 0) + 1;
          } else if (o.frames) { o.done = true; return; }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.keyboard.down('Space');
      await page.waitForFunction(() => window.__jump.frames > 0, null, { polling: 50 });
      await page.keyboard.up('Space');
      await page.waitForFunction(() => window.__jump.frames > 6, null, { polling: 50 });
      return async () => { await page.waitForFunction(() => window.__jump.done, null, { polling: 100 }); return ev(() => window.__jump); };
    };
    const said = (j) => Object.keys(j.said).join(' | ');

    await park(); await ev(() => window.__t.getOut());
    let s = await see();
    check('sound ship, standing beside it: you can get in', /enter the ship/i.test(s.prompt), s.prompt);
    let land = await jump(); await shot('01-jump-sound-ship');
    let j = await land();
    check('you did leave the ground', j.top > 0.5, `${j.top} m, ${j.frames} frames`);
    check('sound ship, jumping beside it: no word about damage', !WELD.test(said(j)), said(j));
    s = await see();
    check('sound ship, back on the ground: you can get in again', /enter the ship/i.test(s.prompt), s.prompt);

    // one real hole in the hull, and you beside the ship but out of the welder's reach of it: now it is true
    const at = await ev(() => {
      const t = window.__t, f = t.foot, v = new t.THREE.Vector3();
      t.addHullDamage(1); t.ship.root.updateMatrixWorld(true);
      const d = t.hullDmg.find((q) => !q.fixed); t.ship.body.localToWorld(v.copy(d.p));
      let best = null;
      for (let a = 0; a < 6.28; a += 0.2) { const x = t.P.pos.x + Math.cos(a) * 5, z = t.P.pos.z + Math.sin(a) * 5, k = Math.hypot(x - v.x, z - v.z); if (!best || k > best.k) best = { x, z, k }; }
      f.pos.set(best.x, t.footGround(best.x, best.z) + 1.65, best.z); f.vy = 0; f.grounded = true;
      return +best.k.toFixed(1);
    });
    s = await see();
    check('damaged ship, beside it: weld it first', /weld the damage/i.test(s.prompt), `${s.prompt} (hole ${at} m away)`);
    land = await jump(); j = await land();
    check('damaged ship, jumping beside it: still weld it first', Object.keys(j.said).every((q) => /weld the damage/i.test(q)), said(j));
  }

  if (part === 'DUST' || part === 'ALL') {
    let s;
    // with the dust still to collect, landing is the right thing to say
    await dust(0); await fly(2000); s = await see();
    check('empty, in the air: go and land', /beacon/i.test(s.objective), s.objective);

    await dust(3.5); s = await see();
    check('full, in the air: go to a station', STATION.test(s.objective), s.objective);
    check('full, in the air: nothing about landing', !LANDING.test(s.objective), s.objective);
    await shot('02-full-in-the-air');
    await fly(200); s = await see();
    check('full, right over the strip: go to a station', STATION.test(s.objective), s.objective);
    check('full, right over the strip: nothing about landing', !LANDING.test(s.objective), s.objective);

    // the strip left far behind: a new one ahead only while there is a reason to land
    const past = async () => { await newPops(); const z0 = await ev(() => window.__t.SITE.z); await fly(-1900, 2500); await gwait(0.4); return { moved: await ev((z0) => Math.round(Math.abs(window.__t.SITE.z - z0)), z0), pops: await newPops() }; };
    let p = await past();
    check('full, strip far behind: no new strip ahead', p.moved === 0, `moved ${p.moved} m`);
    check('full, strip far behind: no popup about one', !p.pops.some((q) => /strip/i.test(q)), p.pops);
    await dust(1); p = await past();
    check('not full, strip far behind: a new strip ahead, as before', p.moved > 1000 && p.pops.some((q) => /strip/i.test(q)), { moved: p.moved, pops: p.pops });
    await dust(3.5);

    // back in the ship on the strip
    await park(); s = await see();
    check('full, in the parked ship: go to a station', STATION.test(s.objective), s.objective);
    check('full, in the parked ship: not told to get out again', !LANDING.test(s.objective), s.objective);
    await ev(() => { const t = window.__t; t.P.speed = 15; t.pilot.throttle = 1; });
    s = await see(0.3);
    check('full, rolling for take-off: not told to brake', STATION.test(s.objective) && !LANDING.test(s.objective), s.objective);
    // damage comes first: you can't take off with it
    await park(); await ev(() => window.__t.addHullDamage(1)); s = await see();
    check('full but damaged, in the ship: weld it first', WELD.test(s.objective), s.objective);
    await park(); await ev(() => window.__t.getOut()); s = await see();
    check('full, on foot: back to the ship and on to a station', /ship/i.test(s.objective) && STATION.test(s.objective), s.objective);

    // finishing another errand with the dust still aboard: the station is next, not the Moon again
    await newPops();
    await ev(() => { const t = window.__t; t.completeMission(t.MISSIONS.find((m) => m.id === 'mars')); });
    await page.waitForFunction(() => window.__pops.some((q) => /^Recommended/.test(q)), null, { polling: 100 });
    const r = (await newPops()).find((q) => /^Recommended/.test(q));
    check('full, after another mission: a station is recommended, not the Moon', STATION.test(r) && !/moon$/i.test(r), r);

    // up into space, and the delivery itself
    await fly(0, 7100);
    await page.waitForFunction(() => window.__t.world.mode === 'space', null, { polling: 100 });
    s = await see();
    check('full, in space: a station is the target', await ev(() => window.__t.world.target) === 'station' && STATION.test(s.objective), s.objective);
    await ev(() => { const t = window.__t; t.DOCK = t.STATION; t.dock(); });
    check('docked: the dust is delivered and the mission done', await ev(() => window.__t.MS.done.includes('moon') && window.__t.MS.dust === 0));
  }
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
};
