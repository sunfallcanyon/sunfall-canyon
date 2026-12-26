// V54: Sunfall Town is a real place you can fly back to
//   STAY   the town is there behind you, with or without the opening film
//   RETURN flying home by hand from where the opening film leaves you
//   CAST   the astronaut is in both films, and nowhere between them
//   STROLL the townsfolk walk the street, stop for you, and are solid
//   FAULT  a glider that breaks on the way can put down here
//   WALK   on foot in town: the boardwalks, the doors, the rooms behind them, and nothing you can walk through
//   LAND   its runway: land, roll, brake, get out, get back in, take off again; and what happens if you hit a building
// The rest is in the parts further down. Each part starts from the menu. FAST=1 runs it a great deal faster.
module.exports = async (page, { gwait, part, info }) => {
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
  // back over the canyon a little way past the town, heading home to it
  const flyBack = async (z = -760) => { await ev((z) => { const t = window.__t; H.fly(t.pathX(z) + 90, t.TOWN.H(-400) + 34, z, Math.PI + t.pathHeading(z) + 0.12, 60, { stick: 0 }); }, z); };

  if (part === 'STAY') {
    await play();
    check('at the start there is nothing else going on', await ev(() => window.__t.state === 'playing' && window.__t.pilot.mode === 'air'));
    await flyBack(); await gwait(2.5); await shot('01-fly-back');
    check('no film watched, flying back: all ten buildings of the town are there', await ev(() => H.houses()) === 10, await ev(() => H.houses()));
    check('and the hangar at the airfield', await ev(() => H.top(44, -292)) > 5, await ev(() => H.top(44, -292)));
    // now the opening film, skipped to the moment it hands you the glider
    await ev(() => { localStorage.removeItem('sunfall-town-told'); const b = document.getElementById('banner'); window.__bn = []; new MutationObserver(() => { if (!b.hidden) window.__bn.push(b.querySelector('.b-title').textContent); }).observe(b, { attributes: true, attributeFilter: ['hidden'] }); });
    await ev(() => window.__t.CUT.play()); await gwait(1.2); await ev(() => window.__t.CUT.skip()); await gwait(0.6);
    const z = await ev(() => Math.round(window.__t.P.pos.z));
    check('after the film you have the glider, down the canyon from town', await ev(() => window.__t.state === 'playing') && z < -820, z);
    await until(() => window.__bn.includes('Sunfall Town'), 0, 7);
    check('and a word that the town is still there behind you', await ev(() => window.__bn.includes('Sunfall Town')), await ev(() => window.__bn));
    await flyBack(); await gwait(2.5); await shot('02-fly-back-after-film');
    check('after the opening film, flying back: all ten buildings are there', await ev(() => H.houses()) === 10, await ev(() => H.houses()));
    check('the film\'s own actor is not standing about in the street', await ev(() => { const a = window.__t.CUT.astro; if (!a) return true; let o = a.root; while (o) { if (!o.visible) return true; o = o.parent; } return false; }));
    // and it must not hang in the air when its ground is not loaded, nor follow you to another world
    await ev(() => { const t = window.__t; H.fly(t.pathX(-4200), 60, -4200, 0, 60); }); await gwait(3);
    check('far down the canyon it is out of the picture', await ev(() => H.houses()) === 0, await ev(() => H.houses()));
    await ev(() => { const t = window.__t; t.enterSpace(); t.setRegion('sol'); t.landOn(t.BODY.moon); }); await gwait(0.8);
    check('and there is no town on the Moon', await ev(() => H.houses()) === 0);
  }

  if (part === 'LAND') {
    await play();
    const cause = () => ev(() => document.getElementById('cause').textContent);
    // short of the far end of the runway and in line with it, low and slow, everything down and the nose a little low:
    // the sort of approach anybody would fly. (The runway bends with the canyon: in line means with its two ends.)
    const approach = (o) => ev((o) => {
      const a = H.at(16, -430), b = H.at(16, -272), l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
      H.fly(a.x - dx * 40, a.y + 12, a.z - dz * 40, Math.atan2(dx, -dz), o.spd, { gear: o.gear, flaps: true, thr: 0, p: -0.1, stick: 0.3 });
    }, o);
    await approach({ spd: 56, gear: true }); await pops();
    await until(() => window.__t.pilot.mode !== 'air' || window.__t.state !== 'playing', 0, 12);
    await ev(() => { window.__t.vc.y = 0; });
    let s = JSON.parse(await info());
    check('coming in on the town runway puts you down on your wheels', s.pm === 'ground' && s.st === 'playing', `${s.st} ${s.pm} ${s.cause}`);
    check('a good landing says so', (await pops()).some((p) => /smooth landing/i.test(p)));
    await ev(() => { window.__t.keys.add('KeyC'); }); await until(() => window.__t.P.speed < 0.1, 0, 15); await ev(() => { window.__t.keys.delete('KeyC'); }); await gwait(0.4);
    const spot = await ev(() => { const P = window.__t.P; return { s: +(P.pos.x - window.__t.pathX(P.pos.z) - window.__t.TOWN.D0).toFixed(1), z: +P.pos.z.toFixed(0), sp: P.speed }; });
    check('and you stop on the runway', Math.abs(spot.s - 16) < 9 && spot.z < -262 && spot.z > -432, spot);
    await shot('10-landed');
    let v = await see();
    check('you are told you can get out, not to go looking for a mission here', /leave the ship/i.test(v.prompt) && /town/i.test(v.ob), v);
    await ev(() => window.__t.interact()); await until(() => window.__t.state === 'playing' && window.__t.pilot.mode === 'foot', 0, 12); await gwait(0.4);
    s = JSON.parse(await info());
    check('and you can', s.pm === 'foot' && s.st === 'playing', `${s.st} ${s.pm}`);
    v = await see(); await shot('11-on-foot');
    check('on foot the game talks about the town', /town/i.test(v.ob), v.ob);
    await ev(() => window.__t.board()); await gwait(0.3);
    // off again, down the canyon
    await ev(() => { const t = window.__t; H.park(16, -290, t.pathHeading(-290)); t.pilot.throttle = 1; });
    await until(() => window.__t.pilot.mode === 'air' || window.__t.state !== 'playing', 0, 14);
    s = JSON.parse(await info());
    check('and take off again down the runway', s.pm === 'air' && s.st === 'playing', `${s.st} ${s.pm} ${s.cause}`);
    // rolling into the bank, gently: it stops you
    await ev(() => { const t = window.__t; H.park(60, -189, Math.PI * 1.5); t.P.speed = 7; t.pilot.throttle = 0.4; }); await gwait(2.4);
    let r = await ev(() => { const P = window.__t.P; return { s: +(P.pos.x - window.__t.pathX(P.pos.z) - window.__t.TOWN.D0).toFixed(1), st: window.__t.state }; });
    check('rolling gently up to the bank, the wall stops you', r.st === 'playing' && r.s > 52, r);
    // and then you can still turn away from it
    // flying into the hotel is a crash like any other wall
    await ev(() => { const a = H.at(60, -178.5); H.fly(a.x, a.y + 4, -178.5, Math.PI / 2, 60, { thr: 0.5 }); });
    await until(() => window.__t.state !== 'playing', 0, 4); await gwait(0.3);
    check('flying into the hotel is a crash', await ev(() => ['dying', 'over'].includes(window.__t.state)) && /building|town|hotel/i.test(await cause()), `${await ev(() => window.__t.state)} · ${await cause()}`);
  }

  if (part === 'CAST') {
    // who is in the picture during the two films: hidden away between them, the astronaut must be back for each
    const film = async (start, times) => {
      await ev((s) => window.__t.CUT[s](), start); const out = [];
      for (const T of times) {
        await ev((T) => { const t = window.__t; if (t.CUT.t < T - 1) t.CUT.t = T - 1; }, T); await page.waitForFunction((T) => window.__t.CUT.t >= T, T);
        out.push(await ev(() => { const t = window.__t, A = t.CUT.astro.root, v = new t.THREE.Vector3(), p = v.clone(); A.getWorldPosition(p); t.camera.updateMatrixWorld(); v.copy(p); v.y += 1; v.project(t.camera); let seen = t.CUT.place.town.visible; for (let o = A; o; o = o.parent) seen = seen && o.visible; return seen && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; }));
      }
      return out;
    };
    // from the admin panel a film can start while you are standing at an open door
    await play(); await ev(() => { const t = window.__t, h = t.CUT.place, b = h.HOUSES[2], v = new t.THREE.Vector3(); H.park(16, -300, 0); t.getOut(); h.outOf(b, 0, 1.4, 0.3, v); t.foot.pos.set(v.x, v.y + 1.65, v.z); t.foot.vy = 0; t.foot.grounded = true; });
    await gwait(1.5);
    const door = () => ev(() => { const h = window.__t.CUT.place; return { open: Math.max(...h.HOUSES.map((b) => b.open || 0)), rooms: h.HOUSES.filter((b) => b.group && b.group.visible).length, glass: Math.max(...h.OPEN.value) }; });
    const was = await door();
    const stands = () => ev(() => window.__t.CUT.place.walkers.map((w) => [w.s, w.z, w.dir]));
    let r = await film('play', [0.5]); const now = await door(), first = await stands();
    check('a film starts with every door shut and the rooms dark, wherever you were', was.open === 1 && was.rooms > 0 && now.open === 0 && now.rooms === 0 && now.glass === 0, { was, now });
    await ev(() => window.__t.CUT.skip()); await gwait(1); await ev(() => H.park(16, -300, 0)); await gwait(25);
    const strolled = await stands(); r = await film('play', [0.5]); const again = await stands(), off = (a, b) => Math.max(...a.map((w, i) => (w[2] === b[i][2] ? Math.hypot(w[0] - b[i][0], w[1] - b[i][1]) : 99)));
    check('and everybody in the street is where the film has them, however long they have wandered', off(strolled, first) > 5 && off(again, first) < 0.2, { wandered: off(strolled, first), out: off(again, first) });
    r = await film('play', [2, 9, 12, 15.5, 20.5, 22, 24.5, 28, 30]);
    check('the opening film shows the astronaut in town and out at the glider', r.slice(1).every(Boolean), r);
    await ev(() => window.__t.CUT.skip()); await gwait(3);
    check('and once it is over he is out of the picture: you are him', !(await ev(() => window.__t.CUT.astro.root.visible)));
    r = await film('playEnd', [28, 33, 38, 42, 47, 60]);
    check('the ending shows him walking home through town', r.every(Boolean), r);
  }

  if (part === 'STROLL') {
    // the townsfolk out in the street while you are there
    await play(); await ev(() => { H.park(16, -300, 0); window.__t.getOut(); });
    await ev(() => { const t = window.__t; H.folk = () => t.CUT.people.slice(1).map((p) => ({ x: +p.root.position.x.toFixed(2), y: +p.root.position.y.toFixed(2), z: +p.root.position.z.toFixed(2), yaw: p.root.rotation.y, on: t.CUT.place.town.visible && p.root.visible })); const f = t.foot, m = t.CUT.place.at(72, -196, 0); f.pos.set(m.x, 0, m.z); f.pos.y = t.footGround(m.x, m.z) + 1.65; });
    await gwait(0.5); const a = await ev(() => H.folk()); await gwait(3); const b = await ev(() => H.folk());
    const moved = a.map((p, i) => +Math.hypot(b[i].x - p.x, b[i].z - p.z).toFixed(2));
    check('nine townsfolk are out in the street, walking', b.length === 9 && b.every((p) => p.on) && moved.filter((d) => d > 1.5).length > 6 && moved.every((d) => d < 10), moved);   // (one may just have turned back at the end of the street)
    // a good minute of the street, with you standing about in it: how close do any two of them come?
    const pair = await ev(() => new Promise((done) => { const t = window.__t, t0 = t.time, F = t.CUT.people.slice(1); let best = [9]; const tick = () => { for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const d = F[i].root.position.distanceTo(F[j].root.position); if (d < best[0]) best = [+d.toFixed(2), i, j, +(t.time - t0).toFixed(0)]; } if (t.time - t0 > 90) done(best); else requestAnimationFrame(tick); }; tick(); }));
    check('they give each other room, and never walk through one another', pair[0] > 0.6, pair);
    // stand in the way of one in the middle of the street
    const w = await ev(() => { const t = window.__t, p = t.CUT.people.slice(1).sort((a, b) => Math.abs(a.root.position.z + 198) - Math.abs(b.root.position.z + 198))[0], f = t.foot, r = p.root, ya = r.rotation.y; window.__p = p; f.pos.set(r.position.x - Math.sin(ya) * 5, 0, r.position.z - Math.cos(ya) * 5); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.vy = 0; f.grounded = true; f.yaw = ya + Math.PI; f.pitch = 0; return [r.position.x, r.position.z]; });
    await gwait(5);
    const q = await ev(() => { const t = window.__t, r = window.__p.root, f = t.foot.pos, dx = f.x - r.position.x, dz = f.z - r.position.z, d = Math.hypot(dx, dz); return { d: +d.toFixed(2), facing: +((-Math.sin(r.rotation.y) * dx - Math.cos(r.rotation.y) * dz) / d).toFixed(2) }; });
    check('one you stand in front of stops, and turns to face you', q.d > 1.5 && q.d < 4.2 && q.facing > 0.95, q);
    await ev(() => new Promise((done) => { const t = window.__t, t0 = t.time; t.keys.add('KeyW'); let near = 99; const tick = () => { const r = window.__p.root.position, f = t.foot.pos; near = Math.min(near, Math.hypot(r.x - f.x, r.z - f.z)); const g = Math.atan2(-(r.x - f.x), -(r.z - f.z)); t.foot.yaw = g; if (t.time - t0 > 2.5) { t.keys.clear(); window.__near = near; done(); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
    const near = await ev(() => +window.__near.toFixed(2));
    check('you cannot walk through anybody', near > 0.5 && near < 0.8, near);
    await ev(() => { const t = window.__t; t.board(); t.P.pos.set(t.pathX(-2600), 60, -2600); t.pilot.mode = 'air'; t.P.speed = 60; t.pilot.throttle = 0.7; }); await gwait(0.6);
    check('and far off down the canyon nobody is drawn', (await ev(() => H.folk())).every((p) => !p.on));
    await ev(() => window.__t.CUT.play()); await gwait(0.6);
    check('they are all there again in the opening film', (await ev(() => H.folk())).every((p) => p.on));
  }

  if (part === 'WALK') {
    // on foot in town: every place is given in a house's own frame, x along its front, z out towards the street
    await play();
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

    await stand(1, 3.2, 6, 3.2, 0); await gwait(0.2); await walk(3);
    let q = await at(1);
    check('you can step up onto the boardwalk without jumping', Math.abs(q.feet - 0.3) < 0.03, q);
    check('and the wall of the bank stops you', q.z > 0.3 && q.z < 0.8, q);
    await stand(1, -1, 3, -4, 0); await gwait(0.2); await walk(1.35);
    q = await at(1);
    check('walking at a wall on the slant you slide along it', q.z > 0.3 && q.z < 0.8 && q.x < -4 && q.x > -5.6, q);
    const inn = [], out = [], names = await ev(() => window.__t.CUT.place.HOUSES.map((b) => b.name));
    for (let i = 0; i < 10; i++) {
      await stand(i, 0, 5, 0, 0); await gwait(0.2); await walk(1.7); q = await at(i);
      if (!(q.z < -1 && q.z > -3 && Math.abs(q.x) < 0.6 && Math.abs(q.feet - 0.3) < 0.03 && q.open === 1)) inn.push([names[i], q]);
      await stand(i, 0, -1.2, 0, 5); await gwait(0.2); await walk(1.8); q = await at(i);
      if (!(q.z > 3.2 && Math.abs(q.feet - q.ground) < 0.03)) out.push([names[i], q]);
    }
    check('you can walk in at the door of all ten buildings, and it opens for you', !inn.length, inn);
    check('and out again, down onto the street', !out.length, out);
    const leaks = [];
    for (let i = 0; i < 10; i++) for (const [tx, tz] of [[-20, -2], [20, -2], [0, -30], [-20, -20], [20, -20], [-9, 3], [9, 3]]) {
      await stand(i, 0, -1.4, tx, tz); await walk(2.2, 'ShiftLeft'); q = await at(i);
      if (!(Math.abs(q.x) < q.w / 2 - 0.4 && q.z > -8.6 && q.z < -0.2)) leaks.push([names[i], [tx, tz], q]);
    }
    check('running at the walls from inside, you never go through one', !leaks.length, leaks.slice(0, 4));
    // straight up with a jetpack: the ceiling is a ceiling
    await ev(() => { window.__t.bank.suit.thrust = 5; }); await stand(2, 0, -2.5, 0, -8); await gwait(2.5);   // (time for the tank to fill)
    const top = await ev(() => new Promise((done) => { const t = window.__t, t0 = t.time; let top = 0; t.keys.add('Space'); const tick = () => { top = Math.max(top, H.in(2).feet); if (t.time - t0 > 2.5) { t.keys.clear(); done(top); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
    check('a jetpack indoors stops at the ceiling', top > 1.4 && top + 1.65 < 3.4, top);
    await stand(5, 0.6, -3.0, 5, -3.0); await gwait(0.2); await walk(0.75); await ev(() => { const t = window.__t, c = t.CUT.place.outOf(H.b(5), 3.6, -6), f = t.foot; f.yaw = Math.atan2(-(c.x - f.pos.x), -(c.z - f.pos.z)); }); await walk(0.6);
    q = await at(5);
    check('in the hotel you can walk from the lobby through to Room 1', q.x > 2.6 && q.z < -3.6, q);
    // footprints are for dirt, not for boards
    const prints = () => ev(() => window.__t.STEPS.count);
    await stand(2, 0, -1.5, 0, -4); await gwait(0.5); const n0 = await prints(); await walk(0.7); const n1 = await prints();
    await stand(2, -3, 9, 3, 9); await gwait(0.3); const n2 = await prints(); await walk(1.4); const n3 = await prints();
    check('you leave footprints in the street but not on the floorboards', n1 === n0 && n3 > n2 + 2, [n0, n1, n2, n3]);
    // the hangar: in at its mouth, to the back
    await ev(() => { const t = window.__t, b = t.CUT.place.LOTS.find((l) => l.hangar), a = t.CUT.place.outOf(b, 0.4, 14), c = t.CUT.place.outOf(b, 0.4, -8), f = t.foot; f.pos.set(a.x, t.footGround(a.x, a.z) + 1.65, a.z); f.yaw = Math.atan2(-(c.x - a.x), -(c.z - a.z)); window.__h = b; }); await gwait(0.2); await walk(7);
    q = await ev(() => { const t = window.__t, b = window.__h, q = t.CUT.place.into(b, t.foot.pos.x, t.foot.pos.z, [0, 0]); return { x: +q[0].toFixed(1), z: +q[1].toFixed(1), feet: +(t.foot.pos.y - 1.65 - t.heightAt(t.foot.pos.x, t.foot.pos.z)).toFixed(2) }; });
    check('you can walk into the hangar, up to its back wall, on its concrete floor', q.z < -6 && q.z > -8.9 && q.feet > 0.12 && q.feet < 0.3, q);
    // parked with your right side against the bank: you must not climb out into the wall
    await ev(() => { const t = window.__t, b = H.b(1), pl = t.CUT.place, a = pl.outOf(b, 1, 3.5), c = pl.outOf(b, 0, 3.5); t.board(); H.park(60, -189, 0); t.P.pos.x = a.x; t.P.pos.z = a.z; t.P.h = Math.atan2(c.x - a.x, -(c.z - a.z)); }); await gwait(0.1);
    const side = await ev(() => { const t = window.__t, b = H.b(1), right = t.CUT.place.into(b, t.P.pos.x + Math.cos(t.P.h) * 3.4, t.P.pos.z + Math.sin(t.P.h) * 3.4, [0, 0]); return right.map((v) => +v.toFixed(1)); });
    await ev(() => window.__t.getOut()); await gwait(0.3); q = await at(1);
    check('climbing out beside a building, you never land inside its wall', q.z > 0.3 || q.z < -0.5, { side, q });
  }

  if (part === 'FAULT') {
    // the rim's rocks stand close beside the runway: brushing along them is a scrape, driving into them is a crash
    await play();
    const roll = async (off, v) => {
      await ev(([off, v]) => { const t = window.__t, a = H.at(10, -330), b = H.at(10, -390), h = Math.atan2(b.x - a.x, -(b.z - a.z)); H.fly(a.x, a.y + t.GEAR_H, a.z, h - off, v, { gear: true, thr: 0 }); t.pilot.mode = 'ground'; }, [off, v]);
      await gwait(2.5);
      return ev(() => { const t = window.__t; return { st: t.state, v: +t.P.speed.toFixed(1), s: +(t.P.pos.x - t.pathX(t.P.pos.z) - t.TOWN.D0).toFixed(1), why: t.state === 'playing' ? '' : document.getElementById('cause').textContent }; });
    };
    let k = await roll(0.12, 34);
    check('drifting off the runway against the rocks only scrapes along them', k.st === 'playing' && k.v < 30 && k.s > 3, k);
    // something breaks on the flight home: the town's runway is as good a place to put down as any emergency strip.
    // Whoever is flying keeps it in line, as anyone would
    await ev(() => { const t = window.__t, a = H.at(16, -430), b = H.at(16, -272), l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, h = Math.atan2(dx, -dz);
      H.line = () => H.fly(a.x - dx * 40, a.y + 12, a.z - dz * 40, h, 56, { gear: true, flaps: true, thr: 0, p: -0.1, stick: 0.3 }); H.keep = false;
      const tick = () => { if (H.keep) { const P = t.P, off = (P.pos.x - a.x) * Math.cos(h) + (P.pos.z - a.z) * Math.sin(h), want = h - Math.max(-0.3, Math.min(0.3, off * 0.03)); t.vc.x = Math.max(-1, Math.min(1, Math.atan2(Math.sin(want - P.h), Math.cos(want - P.h)) * 4)); } requestAnimationFrame(tick); }; tick(); });
    for (const kind of ['wing', 'tail', 'fuel', 'oxygen']) {
      await ev((kind) => { const t = window.__t; t.FAIL.reset(); H.fly(t.pathX(-1500), 70, -1500, Math.PI, 60); t.FAIL.force(kind); window.__had = t.FAIL.dbg().S.kind; }, kind);
      await ev(() => { H.line(); H.keep = true; });
      await until(() => window.__t.pilot.mode !== 'air' || window.__t.state !== 'playing', 0, 14); await ev(() => { const t = window.__t; t.vc.y = 0; t.keys.add('KeyC'); }); await until(() => window.__t.P.speed < 0.1, 0, 15); await ev(() => { window.__t.keys.delete('KeyC'); H.keep = false; window.__t.vc.x = 0; }); await gwait(0.6);
      const r = await ev(() => { const t = window.__t; return { why: t.state === 'playing' ? '' : document.getElementById('cause').textContent, at: [+(t.P.pos.x - t.pathX(t.P.pos.z) - t.TOWN.D0).toFixed(1), +t.P.pos.z.toFixed(0)], had: window.__had, now: t.FAIL.dbg().S.kind, pm: t.pilot.mode, st: t.state, ob: H.txt('objective', 'obS') }; });
      check(`a ${kind} failure is over once you have landed at the town`, r.had === kind && r.now === null && r.pm === 'ground' && r.st === 'playing' && Math.abs(r.at[0] - 16) < 9, r);
    }
    k = await roll(1.1, 34);
    check('driving straight into the rocks is still a crash', k.st !== 'playing' && /canyon wall/i.test(k.why), k);
  }

  if (part === 'RETURN') {
    // from the very place the opening film hands you the glider: turn round, climb out over the rim, and land in town.
    // The pilot only has the stick and the levers everybody has
    await play();
    await ev(() => window.__t.CUT.play()); await gwait(1); await ev(() => window.__t.CUT.skip()); await gwait(1.8);
    await ev(() => {
      const t = window.__t, P = t.P, p = t.pilot; t.admin.god = false;
      const a = H.at(16, -430), b = H.at(16, -272), l = Math.hypot(b.x - a.x, b.z - a.z), d = [(b.x - a.x) / l, (b.z - a.z) / l];
      const on = (m, y) => new t.THREE.Vector3(a.x + d[0] * m, a.y + y, a.z + d[1] * m);   // m metres past the end of the runway, along it
      const way = [on(-520, 70), on(-240, 46), on(-60, 18), on(60, 3), on(200, 0)]; let i = 0;
      window.__log = []; let n = 0, out = false;
      const tick = () => {
        if (t.state !== 'playing' || p.mode !== 'air') { t.vc.x = t.vc.y = 0; window.__down = true; return; }
        // first straight up out of the canyon, along the middle of it; only then round
        if (!out) { const z = P.pos.z - 70; out = P.pos.y > t.TOWN.H(P.pos.z) + 25; let e = Math.atan2(t.pathX(z) - P.pos.x, 70) - P.h; t.vc.x = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 2)); t.vc.y = -Math.max(-1, Math.min(1, (0.5 - P.p) * 3)); p.throttle = 0.8; requestAnimationFrame(tick); return; }
        const w = way[i], dx = w.x - P.pos.x, dz = w.z - P.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 45 && i < way.length - 1) i++;
        let e = Math.atan2(dx, -dz) - P.h; e = Math.atan2(Math.sin(e), Math.cos(e));
        t.vc.x = Math.max(-1, Math.min(1, e * 1.6));
        t.vc.y = -Math.max(-0.9, Math.min(1, (Math.atan2(w.y - P.pos.y, Math.max(30, dist)) - P.p) * 1.5 + Math.atan2(w.y - P.pos.y, Math.max(30, dist)) * 1.6));
        p.throttle = i === 0 ? 0.5 : i === 1 ? 0.2 : 0; p.gear = p.flaps = i >= 2; p.brake = i >= 2 && P.speed > 48;
        if (n++ % 12 === 0) window.__log.push([i, Math.round(P.pos.x - t.pathX(P.pos.z) - t.TOWN.D0), Math.round(P.pos.y - t.TOWN.H(-430)), Math.round(P.pos.z), Math.round(P.speed)].join(' '));
        requestAnimationFrame(tick);
      };
      tick();
    });
    await until(() => window.__down, 0, 70);
    const s = JSON.parse(await info());
    check('from where the film leaves you, you can turn round, fly home and land in town', s.pm === 'ground' && s.st === 'playing', `${s.st} ${s.pm} ${s.cause}`);
    if (fails) console.log('      flown (leg, s, height over town, z, speed): ' + (await ev(() => window.__log)).join(' | '));
    await shot('20-home');
  }

  console.log(fails ? `${fails} FAILED` : 'ALL GOOD');
};
