// V54: Sunfall Town is a real place you can fly back to
//   STAY   the town is there behind you, with or without the opening film
//   SIGN   a tag on the screen shows where the town is while you fly home to it
//   RETURN flying home by hand from where the opening film leaves you
//   CAST   the astronaut is in both films, and nowhere between them
//   FAULT  a glider that breaks on the way can put down here
//   WALK   on foot in town: the boardwalks, the doors, the rooms behind them, and nothing you can walk through
//   LAND   its runway: land, roll, brake, get out, get back in, take off again; and what happens if you hit a building
// The rest is in the parts further down. Each part starts from the menu. FAST=1 runs it a great deal faster.
module.exports = async (page, { gwait, part, info }) => {
  const { ev, tag, shot, check, pops, see, until, play, walk, stand, at, done, failed } = await require('../town.js')(page, { gwait });
  // back over the canyon a little way past the town, heading home to it
  const flyBack = async (z = -760) => { await ev((z) => { const t = window.__t; H.fly(t.pathX(z) + 90, t.TOWN.H(-400) + 34, z, Math.PI + t.pathHeading(z) + 0.12, 60, { stick: 0 }); }, z); };

  if (part === 'STAY') {
    // every card the game shows is noted down; forget: as if you had never been told about the town
    const forget = () => ev(() => { localStorage.removeItem('sunfall-town-told'); window.__bn = []; if (window.__bo) return; const b = document.getElementById('banner'); window.__bo = new MutationObserver(() => { if (!b.hidden) window.__bn.push(b.querySelector('.b-title').textContent + ' · ' + b.querySelector('.b-sub').textContent); }); window.__bo.observe(b, { attributes: true, attributeFilter: ['hidden'] }); });
    const word = async (sec = 8) => { await until(() => window.__bn.some((t) => /^Sunfall Town/.test(t)), 0, sec); return ev(() => window.__bn.find((t) => /^Sunfall Town/.test(t)) || ''); };
    await forget(); await play();
    check('at the start there is nothing else going on', await ev(() => window.__t.state === 'playing' && window.__t.pilot.mode === 'air'));
    // (nobody is steering for these few, so nothing can wreck the glider; without the film you start beside the town, and it has to be behind you first)
    await ev(() => { window.__t.admin.god = true; });
    let w = await word(25); check('no film to show it: your first flight still tells you the town is behind you', /still there|back/.test(w), w);
    await ev(() => { const t = window.__t; window.__bn = []; H.fly(t.pathX(-5200), 60, -5200, 0, 60); t.state = 'title'; }); await gwait(0.3); await ev(() => { window.__t.state = 'playing'; }); check('and says it only once', await word(7) === '');
    await forget(); await ev(() => { window.__t.state = 'title'; }); await gwait(0.3); await ev(() => { window.__t.state = 'playing'; }); w = await word();
    check('from farther down the canyon it says how far back it is', /[\d.]+ km back/.test(w), w);
    // far off, the line at the top points the way home as soon as you turn round, once there is no landing beacon to follow
    await ev(() => { const M = window.__t.MS; if (!M.done.includes('earth')) M.done.push('earth'); const t = window.__t; H.fly(t.pathX(-6200), 90, -6200, Math.PI + t.pathHeading(-6200), 60, { stick: 0 }); }); await gwait(0.4); w = (await see(0)).ob;
    check('six kilometres off, turning round brings up the way to the town', /Sunfall Town is [\d.]+ km ahead/.test(w), w);
    await ev(() => { const t = window.__t; H.fly(t.pathX(-6200), 90, -6200, t.pathHeading(-6200), 60, { stick: 0 }); }); await gwait(0.4); w = (await see(0)).ob; check('and flying on down the canyon does not', !/Sunfall Town/.test(w), w);
    await ev(() => { const M = window.__t.MS; M.done.splice(M.done.indexOf('earth'), 1); window.__t.admin.god = false; });
    await flyBack(); await gwait(2.5); await shot('01-fly-back');
    check('no film watched, flying back: all ten buildings of the town are there', await ev(() => H.houses()) === 10, await ev(() => H.houses()));
    check('and the hangar at the airfield', await ev(() => H.top(44, -292)) > 5, await ev(() => H.top(44, -292)));
    // now the opening film, skipped to the moment it hands you the glider
    await forget();
    await ev(() => window.__t.CUT.play()); await gwait(1.2); await ev(() => window.__t.CUT.skip()); await gwait(0.6);
    const z = await ev(() => Math.round(window.__t.P.pos.z));
    check('after the film you have the glider, down the canyon from town', await ev(() => window.__t.state === 'playing') && z < -820, z);
    w = await word(); check('and a word that the town is still there behind you', /still there/.test(w), await ev(() => window.__bn));
    // paused just when it was due: it comes when you fly on
    await forget(); await ev(() => window.__t.CUT.play()); await gwait(1.2); await ev(() => window.__t.CUT.skip()); await gwait(0.6);
    await ev(() => window.__t.togglePause()); await page.waitForTimeout(7000); w = await ev(() => window.__bn.join()); await ev(() => window.__t.togglePause());
    check('pausing just then does not lose it', !/Sunfall Town/.test(w) && /still there/.test(await word()), await ev(() => window.__bn));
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
    const stands = () => ev(() => window.__t.CUT.place.walkers.map((w) => [w.p.root.position.x, w.p.root.position.z]));
    let r = await film('play', [0.5]); const now = await door(), first = await stands();
    check('a film starts with every door shut and the rooms dark, wherever you were', was.open === 1 && was.rooms > 0 && now.open === 0 && now.rooms === 0 && now.glass === 0, { was, now });
    await ev(() => window.__t.CUT.skip()); await gwait(1); await ev(() => H.park(16, -300, 0)); await gwait(25);
    const strolled = await stands(); r = await film('play', [0.5]); const again = await stands(), off = (a, b) => Math.max(...a.map((w, i) => Math.hypot(w[0] - b[i][0], w[1] - b[i][1])));
    check('and everybody in the street is where the film has them, however long they have wandered', off(strolled, first) > 5 && off(again, first) < 0.4, { wandered: off(strolled, first), out: off(again, first) });
    r = await film('play', [2, 9, 12, 15.5, 20.5, 22, 24.5, 28, 30]);
    check('the opening film shows the astronaut in town and out at the glider', r.slice(1).every(Boolean), r);
    await ev(() => window.__t.CUT.skip()); await gwait(3);
    check('and once it is over he is out of the picture: you are him', !(await ev(() => window.__t.CUT.astro.root.visible)));
    r = await film('playEnd', [28, 33, 38, 42, 47, 60]);
    check('the ending shows him walking home through town', r.every(Boolean), r);
  }

  if (part === 'WALK') {
    // on foot in town: every place is given in a house's own frame, x along its front, z out towards the street
    await play();
    await ev(() => { for (const c of window.__t.CAST.cast) { const s = c.day[0]; Object.assign(c, { i: 0, x: s.x, z: s.z, go: false, t: 1e9 }); } });   // everybody stays at their first post: this is about the walls and doors (v55 POSTS has people in your way)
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

  if (part === 'SIGN') {
    // the town stands up on the rim, out of sight from down in the canyon: a tag over its airfield shows you where, until you are nearly there
    await play(); await ev(() => { window.__t.admin.god = true; });
    const go = (z, y, back = true) => ev(([z, y, back]) => { const t = window.__t; H.fly(t.pathX(z), y, z, (back ? Math.PI : 0) + t.pathHeading(z), 60, { stick: 0 }); }, [z, y, back]);
    // what the tag says, whether it rides the edge of the screen, and how far it is from the airfield there: to the side, and above it
    const sign = async (w = 0.3) => { await gwait(w); return ev(() => {
      const t = window.__t, e = document.getElementById('failMark'), b = e.getBoundingClientRect(), c = t.renderer.domElement.getBoundingClientRect(), seen = (el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden';
      const v = H.at(16, -351); t.camera.updateMatrixWorld(true); v.project(t.camera);
      // what of the rest of the screen the tag lies over
      const over = [...document.querySelectorAll('#hud *, #cockpit *, #objective, #sndBtn, #menuBtn, #stick')].filter((el) => { const a = el.getBoundingClientRect(); return (el.id === 'objective' || !el.children.length) && a.width && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }).map((el) => el.id || el.className || el.tagName);
      return { over: over.join(), tag: seen(e) ? document.getElementById('fmTxt').textContent : '', edge: e.classList.contains('off'), arrow: Math.round(parseFloat(e.style.getPropertyValue('--rot')) || 0), whole: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, side: Math.round(b.left + b.width / 2 - c.left - (v.x + 1) / 2 * c.width), above: Math.round(c.top + (1 - v.y) / 2 * c.height - b.bottom), line: seen(document.getElementById('objective')) ? H.txt('objective', 'obS') : '' };
    }); };
    let v = await sign(); check('setting off down the canyon there is none, though the town is right there on the rim', v.tag === '', v);
    await ev(() => { window.__t.run.elapsed = 60; });
    await go(-900, 38); v = await sign();
    check('turned round down in the canyon, a tag says where the town is and how far', /^Sunfall Town · \d+ m$/.test(v.tag), v);
    check('and the line at the top says to climb out first, not to put the wheels down', /climb/i.test(v.line) && /Sunfall Town/.test(v.line) && !/gear/i.test(v.line), v.line);
    await go(-1900, 60); v = await sign(); const far = /([\d.]+ km)/.exec(v.tag);
    if (process.argv[4] > 700) check('it stands just above the airfield', !v.edge && Math.abs(v.side) < 8 && v.above >= 0 && v.above < 40, v);
    check('it and the line at the top give the same distance', !!far && v.line.includes(far[1]), v);
    await ev(() => { const t = window.__t; H.fly(t.pathX(-900), t.TOWN.H(-430) + 40, -900, Math.PI + 0.9, 60, { stick: 0 }); }); v = await sign();
    check('with the town off to one side it rides the edge of the screen, all of it in view', v.edge && v.whole && /Sunfall Town/.test(v.tag), v);
    check('and you are told to come round before you are told to land', /come round/i.test(v.line) && !/gear/i.test(v.line), v.line);
    // flying back along the bottom of the canyon takes you right past the town: it must not go quiet there
    await go(-351, 40); v = await sign(); check('beside the town, down in the canyon: up there, to your left', /^Sunfall Town/.test(v.tag) && v.whole && v.arrow > -85 && v.arrow < -5 && /climb/i.test(v.line) && /to your left/.test(v.line), v);
    // all the way round, the tag never lies over the score, the speeds, the buttons or the line at the top
    const hid = []; for (const y of [30, 100, 215]) for (const z of [-1200, -700, -480, -351, -240, 60]) for (const off of [-0.8, -0.4, 0, 0.4, 0.8]) {
      await ev(([z, y, off]) => { const t = window.__t; H.fly(t.pathX(z), y, z, Math.PI + t.pathHeading(z) + off, 60, { stick: 0 }); }, [z, y, off]); const q = await sign(0.1); if (q.tag && (q.over || !q.whole)) hid.push(`${z} ${y} ${off}: ${q.over || 'cut off'}`);
    }
    if (process.argv[5] > 380) check('the tag never covers anything else on the screen, and is never cut off', !hid.length, hid);
    await go(60, 40); v = await sign(); check('gone past it: it is behind you, and the tag says which way to turn', /Sunfall Town is \d+ m behind you/.test(v.line) && v.edge && v.arrow === 270 && /^Sunfall Town/.test(v.tag), v);
    await go(200, 40, false); v = await sign(); check('and coming back down the canyon from there, the tag shows it again', /^Sunfall Town/.test(v.tag) && v.whole, v);
    await ev(() => { const a = H.at(60, -200, 45); H.fly(a.x, a.y, a.z, Math.PI, 55, { stick: 0 }); }); v = await sign(0.1); check('over the main street: come round and land', /come round/i.test(v.line), v);
    await go(-900, 38, false); v = await sign(); check('flying on down the canyon there is none', v.tag === '', v);
    for (const [z, up] of [[-540, 20], [-460, 7]]) {
      await ev(([z, up]) => { const a = H.at(16, z, up), b = H.at(16, -272); H.fly(a.x, a.y, a.z, Math.atan2(b.x - a.x, -(b.z - a.z)), 50, { stick: 0, gear: true, flaps: true }); }, [z, up]); v = await sign(0.1);
      check(`coming in to land, ${up} m up, it is out of the way`, v.tag === '' && /land on the town/.test(v.line), v);
    }
    // what matters more comes first: the landing strip of the mission you are on, when that lies between you and the town, and an emergency
    await ev(() => { const t = window.__t, z = t.SITE.z - 380; H.fly(t.pathX(z), 60, z, Math.PI + t.pathHeading(z), 60, { stick: 0 }); }); v = await sign();
    check('past the landing strip you are looking for, turning round is about the strip, not the town', /beacon/i.test(v.line) && v.tag === '', v);
    await go(-900, 60); await ev(() => window.__t.FAIL.force('fuel')); v = await sign(); check('in an emergency it shows the way to the station instead', /^Fuel/.test(v.tag), v); await ev(() => window.__t.FAIL.reset(true));
    await go(-900, 60); await ev(() => document.body.classList.add('photo')); v = await sign(); check('photo mode hides it, and the line at the top', v.tag === '' && v.line === '', v); await ev(() => document.body.classList.remove('photo'));
    await ev(() => { H.park(16, -300, 0); window.__t.getOut(); }); v = await sign(); check('and on foot there is none', v.tag === '', v);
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
    if (failed()) console.log('      flown (leg, s, height over town, z, speed): ' + (await ev(() => window.__log)).join(' | '));
    await shot('20-home');
  }

  done();
};
