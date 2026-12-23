// V30 checks: the station hangar, the consoles, suit upgrades, getting in and out, the cutscene poses
module.exports = async (page, { info, gwait, part, W, H, logs }) => {
  const shot = (n) => page.screenshot({ path: `shot-h-${n}.png` });
  const ev = (fn, a) => page.evaluate(fn, a);
  const hs = () => ev(() => {
    const t = window.__t, h = t.HAB, $ = (id) => document.getElementById(id);
    return JSON.stringify({ st: t.state, on: h.on, ph: h.phase, ht: +h.t.toFixed(2), mode: t.world.mode, pm: t.pilot.mode, scene: t.renderPass.scene === t.scene ? 'main' : t.renderPass.scene === h.scene ? 'hab' : '?',
      pos: h.H.pos.toArray().map((v) => +v.toFixed(2)), yaw: +t.foot.yaw.toFixed(2), spot: h.on ? h.spot() : null, prompt: $('prompt').hidden ? '' : $('promptText').textContent,
      hud: !$('habHud').hidden, skip: !$('habSkip').hidden, shipC: !$('station').hidden, suitC: !$('suitDock').hidden, pts: Math.round(t.bank.points), suit: JSON.stringify(t.bank.suit),
      gear: +t.pilot.gearT.toFixed(2), head: t.ship.head.visible, shipVis: t.ship.root.visible, parent: t.ship.root.parent === t.scene ? 'scene' : t.ship.root.parent === h.scene ? 'hab' : String(t.ship.root.parent && t.ship.root.parent.type), egr: t.EGR.on ? `${t.EGR.kind} ${t.EGR.t.toFixed(2)}` : '' });
  });
  const play = async () => {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
  };
  const toSpaceAndDock = async () => {
    await ev(() => { const t = window.__t; t.bank.points = 2e6; t.enterSpace(); t.DOCK = t.STATION; t.dock(); });
  };
  const at = async (phase, tt, label) => { await ev(([p, x]) => { const h = window.__t.HAB; if (h.phase === p) h.t = x; }, [phase, tt]); await gwait(0.06); console.log(label, await hs()); await shot(label); };

  if (part === 'HAB') {
    await play();
    await toSpaceAndDock();
    console.log('docked', await hs());
    await at('arrive', 0.9, 'a1-doors');
    await at('arrive', 2.6, 'a2-flyin');
    await at('arrive', 4.9, 'a3-turn');
    await at('arrive', 5.8, 'a4-stair');
    await ev(() => { const h = window.__t.HAB; if (h.phase === 'arrive') h.t = 6.39; });
    await page.waitForFunction(() => window.__t.HAB.phase === 'egress', null, { polling: 50 });
    await at('egress', 0.5, 'e1-canopy');
    await at('egress', 1.3, 'e2-standing');
    await at('egress', 2.1, 'e3-sill');
    await at('egress', 3.6, 'e4-stairs');
    await at('egress', 5.3, 'e5-blend');
    await page.waitForFunction(() => window.__t.HAB.phase === 'walk', null, { polling: 100 });
    await gwait(0.2);
    console.log('walking', await hs()); await shot('w1-view');
    // walk forward a bit with W
    await page.keyboard.down('KeyW'); await gwait(1.0); await page.keyboard.up('KeyW');
    console.log('walked', await hs()); await shot('w2-walked');
    // to the suit console
    await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(h.CONS.suit.x, 1.65, h.CONS.suit.z - 1.4); t.foot.yaw = Math.PI; t.foot.pitch = -0.25; });
    await gwait(0.1);
    console.log('at suit', await hs()); await shot('w3-suitconsole');
    await page.keyboard.press('KeyE'); await gwait(0.3);
    console.log('suit open', await hs()); await shot('c1-suit');
    await page.click('#suitShop .up:nth-child(3) .buy'); await page.waitForTimeout(200);
    await page.click('#suitShop .up:nth-child(1) .max'); await page.waitForTimeout(200);
    console.log('bought', await hs(), await ev(() => document.querySelector('#suitShop .up:nth-child(3) p').textContent));
    await page.keyboard.press('Escape'); await gwait(0.1);
    console.log('closed', await hs());
    // the ship console
    await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(h.CONS.ship.x, 1.65, h.CONS.ship.z - 1.4); t.foot.yaw = Math.PI; });
    await gwait(0.1);
    await page.keyboard.press('KeyE'); await gwait(0.3);
    console.log('ship open', await hs()); await shot('c2-ship');
    await page.click('#shipBack'); await gwait(0.1);
    console.log('ship closed', await hs());
    // look back at the glider from the consoles
    await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(3, 1.65, 9); t.foot.yaw = 0.25; t.foot.pitch = -0.08; });
    await gwait(0.1); await shot('w4-glider');
    // jetpack in the hangar
    await ev(() => { const t = window.__t; t.bank.suit.thrust = 3; t.HAB.H.jet = 99; });
    await page.keyboard.down('Space'); await gwait(1.2);
    const jy = await ev(() => window.__t.HAB.H.pos.y);
    await page.keyboard.up('Space'); console.log('jet height', jy.toFixed(2), 'gauge', await ev(() => !document.getElementById('jetGauge').hidden));
    await gwait(1.5);
    // board from the stair
    await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(h.STB.x + 1.2, 1.87, h.STB.z); t.foot.yaw = Math.PI / 2; });
    await gwait(0.1); console.log('at stair', await hs());
    await page.keyboard.press('KeyE'); await gwait(0.1);
    console.log('boarding', await hs());
    await at('board', 1.4, 'b1-upstairs');
    await at('board', 3.5, 'b2-sitting');
    await at('board', 4.6, 'b3-canopy');
    await ev(() => { const h = window.__t.HAB; if (h.phase === 'board') h.t = 5.49; });
    await page.waitForFunction(() => window.__t.HAB.phase === 'launch', null, { polling: 100 });
    await at('launch', 1.5, 'l1-spool');
    await at('launch', 3.1, 'l2-out');
    await ev(() => { const h = window.__t.HAB; if (h.phase === 'launch') h.t = 4.05; });
    await page.waitForFunction(() => window.__t.state === 'playing', null, { polling: 100 });
    await gwait(0.5);
    console.log('undocked', await hs()); await shot('l3-space');
  }
  if (part === 'HAB2') {
    await play();
    await toSpaceAndDock();
    console.log('docked', await hs());
    await gwait(0.3);
    await page.keyboard.press('Space');   // skip the arrival
    await page.waitForFunction(() => window.__t.HAB.phase === 'walk', null, { polling: 100 });
    await gwait(0.2);
    console.log('walk start (facing away from the stair)', await hs());
    await ev(() => { window.__t.foot.yaw = Math.PI / 2; }); await gwait(0.1);
    console.log('turned to the stair', await hs());
    // console: the hangar panel steps aside
    await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(h.CONS.suit.x, 1.65, h.CONS.suit.z - 1.4); t.foot.yaw = Math.PI; });
    await gwait(0.1); await page.keyboard.press('KeyE'); await gwait(0.3);
    console.log('suit console', await hs(), 'habHud hidden', await ev(() => document.getElementById('habHud').hidden));
    await shot('x1-suit');
    await page.keyboard.press('Escape'); await gwait(0.2);
    console.log('closed', await hs(), 'habHud hidden', await ev(() => document.getElementById('habHud').hidden));
    // board and launch, skipped
    await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(h.STB.x + 1.2, 1.87, h.STB.z); t.foot.yaw = Math.PI / 2; });
    await gwait(0.1); await page.keyboard.press('KeyE'); await gwait(0.2);
    console.log('boarding', await hs());
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__t.state === 'playing', null, { polling: 100 });
    await gwait(1.0);
    console.log('undocked', await hs(), await ev(() => JSON.stringify({ wm: window.__t.world.mode, spd: Math.round(window.__t.P.speed), fov: window.__t.camera.fov, near: window.__t.camera.near })));
    await shot('x2-space');
  }
  if (part === 'DIAG') {
    await play();
    await toSpaceAndDock();
    const t0 = Date.now();
    for (let i = 0; i < 8; i++) { const r = await ev(() => { const h = window.__t.HAB; return [h.phase, h.t.toFixed(2), window.__t.time.toFixed(2)]; }); console.log('A', ((Date.now() - t0) / 1000).toFixed(1), JSON.stringify(r)); await page.waitForTimeout(1500); }
    await ev(() => { window.__t.HAB.t = 6.39; });
    for (let i = 0; i < 25; i++) { const r = await ev(() => { const h = window.__t.HAB; return [h.phase, h.t.toFixed(2), window.__t.time.toFixed(2)]; }); console.log('B', ((Date.now() - t0) / 1000).toFixed(1), JSON.stringify(r)); await page.waitForTimeout(2000); }
  }
  if (part === 'DIAG2') {
    await play();
    await toSpaceAndDock();
    const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1);
    await at('arrive', 6.0, 'd-a4');
    console.log('a4 done', T());
    await ev(() => { window.__t.HAB.t = 6.39; });
    console.log('set', T());
    await page.waitForFunction(() => window.__t.HAB.phase === 'egress', null, { polling: 100, timeout: 60000 });
    console.log('egress', T());
    await at('egress', 0.5, 'd-e1'); console.log('e1', T());
    await at('egress', 1.3, 'd-e2'); console.log('e2', T());
  }
  if (part === 'SKIP') {
    await play();
    await toSpaceAndDock();
    await gwait(0.2);
    await page.keyboard.press('Space'); await gwait(0.2);
    console.log('skipped in', await hs());
    await page.keyboard.press('Enter'); await gwait(0.2);
    console.log('enter -> board', await hs());
    await page.keyboard.press('Space'); await gwait(0.3);
    console.log('skipped out', await hs());
    // dock again and undock from the ship console button; then admin travel undocks instantly
    await ev(() => { const t = window.__t; t.dock(); }); await gwait(0.1);
    await ev(() => window.__t.HAB.skip()); await gwait(0.1);
    await ev(() => { const t = window.__t, h = t.HAB; h.openConsole('ship'); });
    await page.click('#undock'); await gwait(0.1);
    console.log('undock btn', await hs());
    await ev(() => window.__t.undock()); await gwait(0.2);
    console.log('instant undock', await hs());
  }
  if (part === 'EGR') {
    await play();
    // park the glider on the canyon floor, stopped
    await ev(() => {
      const t = window.__t, P = t.P, z = P.pos.z - 60, x = t.pathX(z);
      P.pos.set(x, t.heightAt(x, z) + t.GEAR_H, z); P.h = t.pathHeading(z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
      t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
    });
    await gwait(0.5);
    await ev(() => window.__t.interact()); await gwait(0.05);
    console.log('egress start', await hs());
    for (const [tt, n] of [[0.5, 'g1-canopy'], [1.1, 'g2-stand'], [1.6, 'g3-sill'], [2.0, 'g4-wing'], [2.45, 'g5-hop'], [2.9, 'g6-blend']]) {
      await ev((x) => { const e = window.__t.EGR; if (e.on) { /* jump the clock */ } }, tt);
      await page.waitForFunction((x) => !window.__t.EGR.on || window.__t.EGR.t >= x, tt, { polling: 50 });
      console.log(n, await hs()); await shot(n);
    }
    await page.waitForFunction(() => window.__t.pilot.mode === 'foot' && window.__t.state === 'playing', null, { polling: 100 });
    console.log('on foot', await hs(), await info());
    // the jetpack and the suit outdoors
    await ev(() => { const t = window.__t; t.bank.suit.thrust = 4; t.bank.suit.jump = 3; t.foot.jet = 99; });
    const y0 = await ev(() => window.__t.foot.pos.y);
    await page.keyboard.down('Space'); await gwait(1.4);
    const y1 = await ev(() => window.__t.foot.pos.y);
    await shot('g7-jet');
    await page.keyboard.up('Space');
    console.log('jet rise', (y1 - y0).toFixed(2), 'gauge', await ev(() => !document.getElementById('jetGauge').hidden));
    await gwait(2.5);
    // walk back to the ship and board with the animation
    await ev(() => { const t = window.__t, P = t.P, r = new t.THREE.Vector3(Math.cos(P.h), 0, Math.sin(P.h)); t.foot.pos.copy(P.pos).addScaledVector(r, 3.4); t.foot.pos.y = t.footGround(t.foot.pos.x, t.foot.pos.z) + 1.65; });
    await gwait(0.3);
    console.log('by ship', await hs(), await info());
    await page.keyboard.press('KeyE'); await gwait(0.05);
    console.log('boarding', await hs());
    for (const [tt, n] of [[0.6, 'i1-hop'], [1.1, 'i2-wing'], [1.6, 'i3-sill'], [2.2, 'i4-sit'], [2.7, 'i5-canopy']]) {
      await page.waitForFunction((x) => !window.__t.EGR.on || window.__t.EGR.t >= x, tt, { polling: 50 });
      console.log(n, await hs()); await shot(n);
    }
    await page.waitForFunction(() => window.__t.pilot.mode === 'ground' && window.__t.state === 'playing', null, { polling: 100 });
    console.log('aboard', await hs(), await info());
  }
  if (part === 'PROBE') {
    await play();
    const r = await ev(() => {
      const t = window.__t, P = t.P, out = [];
      for (const dz of [60, 150, 300]) { const z = P.pos.z - dz, x0 = t.pathX(z); const row = []; for (let d = -40; d <= 40; d += 4) row.push(+t.heightAt(x0 + d, z).toFixed(1)); out.push(dz + ': ' + row.join(' ')); }
      return out;
    });
    console.log(r.join('\n'));
  }
  if (part === 'JET') {
    await play();
    // park on the landing strip, which is always dry
    const spot = await ev(() => {
      const t = window.__t, P = t.P, S = t.SITE, z = S.z + S.len * 0.5 - 30, x = t.pathX(z) + S.side * S.off;
      P.pos.set(x, S.padY + t.GEAR_H, z); P.h = t.pathHeading(z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
      t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
      return [+x.toFixed(1), +S.padY.toFixed(2), +t.footGround(x + 3, z).toFixed(2)];
    });
    console.log('dry spot', JSON.stringify(spot));
    await gwait(0.4);
    await ev(() => window.__t.interact()); await gwait(0.1);
    await page.keyboard.press('Space');   // skips the climb-out
    await page.waitForFunction(() => window.__t.pilot.mode === 'foot' && window.__t.state === 'playing', null, { polling: 100 });
    await gwait(0.3);
    console.log('on foot', JSON.stringify(await ev(() => { const f = window.__t.foot; return { wade: f.wade, swim: f.swim, g: f.grounded, jet: f.jet, y: +f.pos.y.toFixed(2) }; })));
    // no jetpack: a plain jump
    const j0 = await ev(() => window.__t.foot.pos.y);
    await page.keyboard.down('Space'); await gwait(0.3); const j1 = await ev(() => window.__t.foot.pos.y); await page.keyboard.up('Space');
    console.log('plain jump', (j1 - j0).toFixed(2), 'jet', await ev(() => window.__t.foot.jet));
    await gwait(1.5);
    // with a jetpack
    await ev(() => { const t = window.__t; t.bank.suit.thrust = 4; t.bank.suit.jump = 3; t.foot.jet = t.suitV('thrust'); });
    const y0 = await ev(() => window.__t.foot.pos.y);
    await page.keyboard.down('Space'); await gwait(1.6);
    const y1 = await ev(() => window.__t.foot.pos.y);
    await shot('j1-jet');
    console.log('jet rise', (y1 - y0).toFixed(2), 'fuel', (await ev(() => window.__t.foot.jet)).toFixed(2), 'gauge', await ev(() => !document.getElementById('jetGauge').hidden), await ev(() => document.getElementById('jetGauge').className));
    await page.keyboard.up('Space');
    await gwait(3);
    console.log('landed', JSON.stringify(await ev(() => { const f = window.__t.foot; return { g: f.grounded, jet: +f.jet.toFixed(2), y: +f.pos.y.toFixed(2) }; })));
  }
  if (part === 'SUIT') {
    await play();
    const r = await ev(() => {
      const t = window.__t, out = {};
      t.bank.suit.oxygen = 3; t.FAIL.force('oxygen'); out.o2 = t.FAIL.dbg().S.o2; t.FAIL.reset(true);
      t.bank.suit.control = 4; t.FAIL.force('control'); out.pz = t.FAIL.dbg().PZ.max; t.FAIL.reset(true);
      t.bank.suit.water = 0; t.bank.up.water = 2; t.bank.suit.oxygen = 3; out.air = t.UW.maxAir();
      return out;
    });
    console.log('suit fx', JSON.stringify(r));
    // buying through the shop logic
    const b = await ev(() => { const t = window.__t; t.bank.points = 50000; t.bank.suit.legs = 0; t.buySuit('legs', Infinity); return [t.bank.suit.legs, Math.round(t.bank.points), JSON.parse(t.store.get('sunfall-suit', '{}')).legs ?? t.store.get('sunfall-suit', {}).legs]; });
    console.log('bought legs', JSON.stringify(b));
  }
  if (part === 'CUTPOSE') {
    // the film: rising, walking, the airfield, the ladder, into the seat
    await page.waitForFunction(() => window.__t.state === 'cutscene' || window.__t.CUT.playing, null, { polling: 200 }).catch(() => {});
    if (!(await ev(() => window.__t.CUT.playing))) { await page.click('#play'); await page.waitForFunction(() => window.__t.CUT.playing, null, { polling: 200 }); }
    for (const [tt, n] of [[20.15, 'k1-rise'], [21.6, 'k2-walk'], [24.2, 'k3-arch'], [27.6, 'k4-field'], [30.9, 'k5-ladder'], [31.85, 'k6-sill'], [32.35, 'k7-seat'], [33.2, 'k8-shut']]) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.05);
      console.log(n, await ev(() => { const t = window.__t, A = t.CUT.astro; return JSON.stringify({ t: +t.CUT.t.toFixed(2), vis: A.root.visible, pos: A.root.position.toArray().map((v) => +v.toFixed(2)), head: t.ship.head.visible }); }));
      await shot(n);
    }
  }
  if (part === 'CUTPOSE2') {
    // the film: rising, walking, the airfield, the ladder, into the seat
    await page.waitForFunction(() => window.__t.state === 'cutscene' || window.__t.CUT.playing, null, { polling: 200 }).catch(() => {});
    if (!(await ev(() => window.__t.CUT.playing))) { await page.click('#play'); await page.waitForFunction(() => window.__t.CUT.playing, null, { polling: 200 }); }
    for (const [tt, n] of [[29.8, 'm1-reach'], [30.7, 'm2-ladder'], [31.4, 'm3-top'], [31.85, 'm4-sill'], [32.2, 'm5-turn'], [32.4, 'm6-sit'], [33.0, 'm7-shut'], [34.0, 'm8-roll']]) {
      await ev((x) => { window.__t.CUT.t = x; }, tt); await gwait(0.05);
      console.log(n, await ev(() => { const t = window.__t, A = t.CUT.astro; return JSON.stringify({ t: +t.CUT.t.toFixed(2), vis: A.root.visible, pos: A.root.position.toArray().map((v) => +v.toFixed(2)), head: t.ship.head.visible }); }));
      await shot(n);
    }
  }
  if (part === 'POSE') {
    // a close look at the figure: standing, mid-stride, a step over, a crouch, the ladder
    await play();
    await toSpaceAndDock(); await gwait(0.1);
    await ev(() => window.__t.HAB.skip()); await gwait(0.2);
    await ev(() => { window.__t.state = 'map'; });
    const poses = [['p1-stand', { walk: 0 }, 0], ['p2-stride', { walk: 1 }, 0.4], ['p3-stride2', { walk: 1 }, 2.0], ['p4-step', { step: 1 }, 0], ['p5-crouch', { crouch: 0.8 }, 0], ['p6-rise', { sit: 0.5, rise: 1 }, 0], ['p7-sit', { sit: 1 }, 0], ['p8-climb', { climb: 1.2 }, 0], ['p9-stairs', { walk: 1, stairs: 1 }, 1.2]];
    for (const [n, o, ph] of poses) {
      await ev(([oo, pp]) => {
        const t = window.__t, fig = t.PILOT.get(), c = t.camera; if (fig.root.parent !== t.HAB.scene) t.HAB.scene.add(fig.root);
        const x = -3, z = 8, y = 0;
        fig.root.visible = true; fig.root.position.set(x, y, z); fig.root.rotation.set(0, -Math.PI / 2, 0); fig.ph = pp; t.PILOT.pose(oo);
        c.position.set(x + 0.6, y + 1.1, z + 3.6); c.up.set(0, 1, 0); c.lookAt(x, y + 0.95, z); c.fov = 40; c.updateProjectionMatrix();
      }, [o, ph]);
      await page.waitForTimeout(1500); await shot(n);
    }
  }
};
