// V45: entering the orbital station on a desktop sent a player back to the main menu. Fly in and watch for it.
module.exports = async (page, { gwait, part }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const shot = (n) => page.screenshot({ path: `shot-x-${n}.png` });
  const hs = () => ev(() => {
    const t = window.__t, h = t.HAB, gl = t.renderer.getContext();
    return JSON.stringify({ st: t.state, on: h.on, ph: h.phase, ht: +h.t.toFixed(2), mode: t.world.mode, OQ: t.OQ, pr: +t.pixelRatio.toFixed(2),
      buf: [gl.drawingBufferWidth, gl.drawingBufferHeight], title: !document.getElementById('title').hidden, reloads: window.__reloads || 0, lost: gl.isContextLost(),
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, tex: t.renderer.info.memory.textures, geo: t.renderer.info.memory.geometries, progs: (t.renderer.info.programs || []).length });
  });
  const toSpace = () => ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); });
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

  // a reload the game didn't ask for (a new version going live) brings back the menu with Continue, which puts you back
  if (part === 'RESUME') {
    let fails = 0;
    const check = (name, ok, extra = '') => { console.log(ok ? 'PASS' : 'FAIL', name, extra); if (!ok) fails++; };
    const ready = async () => { await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); await page.waitForTimeout(300); };
    const menu = () => ev(() => {
      const b = document.getElementById('resumeBtn'), n = document.getElementById('resumeNote'), p = document.getElementById('play');
      let spot = null; try { spot = JSON.parse(localStorage.getItem('sunfall-spot') || 'null'); } catch (e) { spot = null; }
      return { btn: !!b && !b.hidden, note: n && !n.hidden ? n.textContent : '', playCls: p.className, spot, title: !document.getElementById('title').hidden, st: window.__t.state };
    });
    const reload = async () => { await page.reload(); await ready(); };
    const cont = async () => { await page.click('#resumeBtn'); await page.waitForFunction(() => window.__t.state !== 'title', null, { timeout: 60000 }); await gwait(0.5); };

    // A: docked, walking about the hangar
    if (process.env.FROM === 'F') { await page.click('#play'); await page.waitForFunction(() => window.__t.state === 'playing', null, { timeout: 300000 }); }
    else {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8, null, { timeout: 300000 });
    await toSpace(); await gwait(0.4);
    await ev(() => { const t = window.__t; t.DOCK = t.STATION; t.dock(); });
    await page.waitForFunction(() => window.__t.HAB.on, null, { timeout: 60000 });
    await ev(() => window.__t.HAB.skip()); await gwait(2.6);
    console.log('A before', JSON.stringify(await menu()));
    await reload();
    let m = await menu();
    console.log('A after reload', JSON.stringify(m));
    check('A menu shows Continue after a reload in the hangar', m.title && m.btn, m.note);
    check('A note names the station', /Orbital Station/.test(m.note), m.note);
    check('A Play steps back while Continue leads', !/\bcta\b/.test(m.playCls), m.playCls);
    if (m.btn) {
      await cont();
      const a = await ev(() => { const t = window.__t; return { st: t.state, on: t.HAB.on, ph: t.HAB.phase, dock: t.DOCK.id, mode: t.world.mode }; });
      console.log('A resumed', JSON.stringify(a));
      check('A Continue puts you back on the hangar deck', a.st === 'station' && a.on && a.ph === 'walk' && a.dock === 'station');
    }

    // B: out in space near Mars
    await ev(() => window.__t.undock()); await gwait(0.4);
    await ev(() => { const t = window.__t, mars = t.BODY.mars; t.world.origin.copy(mars.pos).add(new t.THREE.Vector3(0, mars.R + 40e3, 0)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); t.world.target = 'mars'; });
    await gwait(2.6);
    await reload();
    m = await menu();
    console.log('B after reload', JSON.stringify(m));
    check('B menu shows Continue after a reload in space', m.btn, m.note);
    check('B note says where in space', /Mars/.test(m.note), m.note);
    if (m.btn) {
      const sp = m.spot;
      await cont();
      const b = await ev((p) => { const t = window.__t, ss = t.shipSolar(new t.THREE.Vector3()); return { st: t.state, mode: t.world.mode, region: t.world.region, d: ss.distanceTo(new t.THREE.Vector3(p[0], p[1], p[2])), tgt: t.world.target }; }, sp.p);
      console.log('B resumed', JSON.stringify(b));
      check('B Continue puts the ship back where it was in space', b.st === 'playing' && b.mode === 'space' && b.region === 'sol' && b.d < 5000, `${Math.round(b.d)} m off`);
      check('B keeps the target', b.tgt === 'mars', b.tgt);
    }

    // C: flying the canyon on Mars
    await ev(() => { const t = window.__t; t.landOn(t.BODY.mars); });
    await gwait(3.0);
    await reload();
    m = await menu();
    console.log('C after reload', JSON.stringify(m));
    check('C menu shows Continue after a reload in a canyon', m.btn, m.note);
    check('C note names the world', /Mars/.test(m.note), m.note);
    if (m.btn) {
      const z = m.spot.z;
      await cont();
      const c = await ev(() => { const t = window.__t; return { st: t.state, mode: t.world.mode, body: t.world.body, z: t.P.pos.z, th: t.TH.id }; });
      console.log('C resumed', JSON.stringify(c), 'saved z', z);
      check('C Continue puts you back in the same canyon', c.st === 'playing' && c.mode === 'atmo' && c.body === 'mars' && Math.abs(c.z - z) < 80, `z ${Math.round(c.z)} vs ${Math.round(z)}`);
    }

    // D: choosing Main menu yourself leaves nothing to continue
    await gwait(2.2);
    await ev(() => window.__t.togglePause());
    await Promise.all([page.waitForNavigation({ timeout: 120000 }), page.click('#pzMenu')]);
    await ready();
    m = await menu();
    console.log('D after Main menu', JSON.stringify(m));
    check('D Main menu clears Continue', !m.btn && !m.spot);
    check('D Play is the main button again', /\bcta\b/.test(m.playCls), m.playCls);

    // E: a place saved by the version before says the game was updated; Play starts fresh and forgets it
    await ev(() => localStorage.setItem('sunfall-spot', JSON.stringify({ t: Date.now() - 5000, build: 44, kind: 'dock', st: 'station', body: 'earth', region: 'sol' })));
    await reload();
    m = await menu();
    console.log('E after update', JSON.stringify(m));
    check('E note says the game was updated', m.btn && /updated/i.test(m.note), m.note);
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing', null, { timeout: 60000 });
    const gone = await ev(() => localStorage.getItem('sunfall-spot'));
    check('E Play forgets the old place', gone === null || JSON.parse(gone).kind === 'atmo', String(gone).slice(0, 80));
    }

    // F: a place naming a world this version doesn't have is not offered; an old one from an earlier version still is
    // (planted from the menu: a game still running would rightly save its own place over it as the page unloads)
    await ev(() => { window.__t.togglePause(); });
    await Promise.all([page.waitForNavigation({ timeout: 120000 }), page.click('#pzMenu')]);
    await ready();
    await ev(() => localStorage.setItem('sunfall-spot', JSON.stringify({ t: Date.now() - 5000, build: 45, kind: 'atmo', body: 'nowhere', z: -500, region: 'sol' })));
    await reload();
    m = await menu();
    check('F a place in an unknown world is not offered', !m.btn && /\bcta\b/.test(m.playCls), JSON.stringify(m).slice(0, 160));
    await ev(() => localStorage.setItem('sunfall-spot', JSON.stringify({ t: Date.now() - 3 * 86400e3, build: 44, kind: 'space', p: [0, 0, 0], q: [0, 0, 0, 1], body: 'earth', region: 'sol', target: 'mars' })));
    await reload();
    m = await menu();
    console.log('F2 old place', JSON.stringify(m.note));
    check('F2 a days-old place is still offered, saying the game changed since', m.btn && /updated since/i.test(m.note), m.note);
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing', null, { timeout: 60000 });
    await ev(() => { window.__t.togglePause(); });
    await Promise.all([page.waitForNavigation({ timeout: 120000 }), page.click('#pzMenu')]);
    await ready();

    // G: a crash ends the run: nothing to continue
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.5, null, { timeout: 60000 });
    await gwait(2.4);
    await ev(() => window.__t.crash('test crash'));
    const tc = Date.now();
    console.log('G after crash', await ev(() => window.__t.state));
    await page.waitForFunction(() => window.__t.state === 'over', null, { timeout: 400000, polling: 500 });
    console.log('G over after', ((Date.now() - tc) / 1000).toFixed(1), 's');
    await gwait(2.4);
    await reload();
    m = await menu();
    check('G no Continue after a crash', !m.btn && !m.spot, JSON.stringify(m).slice(0, 120));
    console.log('RESUME', fails ? `FAILED ${fails}` : 'ALL PASS');
  }

  // the version fingerprint: a reload of the same game says nothing about updates; a place from another version does
  if (part === 'BUILDCHK') {
    let fails = 0;
    const check = (name, ok, extra = '') => { console.log(ok ? 'PASS' : 'FAIL', name, extra); if (!ok) fails++; };
    const ready = async () => { await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); await page.waitForTimeout(300); };
    const menu = () => ev(() => { const n = document.getElementById('resumeNote'); let spot = null; try { spot = JSON.parse(localStorage.getItem('sunfall-spot') || 'null'); } catch (e) { spot = null; } return { btn: !document.getElementById('resumeBtn').hidden, note: n.hidden ? '' : n.innerText, spot }; });
    await ready();
    const t0 = performance.now();
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8, null, { timeout: 300000 });
    await gwait(2.3);
    const b1 = (await menu()).spot?.build;
    console.log('build', JSON.stringify(b1));
    check('a fingerprint is saved with the place', typeof b1 === 'string' && b1.length >= 4, String(b1));
    await page.reload(); await ready();
    let m = await menu();
    check('same version: Continue, and no word of an update', m.btn && !/updated/i.test(m.note), JSON.stringify(m.note));
    check('same version keeps the same fingerprint', m.spot && m.spot.build === b1, `${m.spot && m.spot.build} vs ${b1}`);
    await ev(() => { const s = JSON.parse(localStorage.getItem('sunfall-spot')); s.build = 'v44'; localStorage.setItem('sunfall-spot', JSON.stringify(s)); });
    await page.reload(); await ready();
    m = await menu();
    check('another version: the note says the game was updated', m.btn && /updated/i.test(m.note), JSON.stringify(m.note));
    console.log('BUILDCHK', fails ? `FAILED ${fails}` : 'ALL PASS', Math.round(performance.now() - t0));
  }

  // what the menu looks like with Continue on offer, after an update reloaded the page
  if (part === 'MENUSHOT') {
    const ready = async () => { await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); };
    await ready();
    await ev(() => localStorage.setItem('sunfall-spot', JSON.stringify({ t: Date.now() - 5000, build: 44, kind: 'dock', st: 'station', body: 'earth', region: 'sol' })));
    await page.reload(); await ready(); await page.waitForTimeout(2500);
    console.log('note', await ev(() => document.getElementById('resumeNote').innerText));
    const box = await ev(() => { const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }; return { note: r('resumeNote'), cont: r('resumeBtn'), play: r('play'), quiz: r('quizBtn'), set: r('setBtn'), playSvg: (() => { const b = document.querySelector('#play svg').getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; })(), sw: document.documentElement.scrollWidth, vw: innerWidth }; });
    console.log('boxes', JSON.stringify(box));
    await page.screenshot({ path: `shot-menu-continue-${process.argv[3]}.png` });
  }

  if (part === 'STN') {
    console.log('boot', await hs());
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8, null, { timeout: 300000 });
    await toSpace(); await gwait(0.6);
    console.log('space', await hs());
    await place(0, 'yaw', 400, 'out'); await gwait(1.0);
    await place(0, 'yaw', 140, 'in');
    const got = await page.waitForFunction(() => window.__t.state === 'docking', null, { timeout: 60000, polling: 50 }).then(() => true, () => false);
    console.log('captured', got, await hs());
    const t0 = Date.now();
    let last = '';
    for (let i = 0; i < 400; i++) {
      await page.waitForTimeout(250);
      const s = await hs(), o = JSON.parse(s), key = `${o.st}/${o.ph}`;
      if (key !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', s); last = key; if (o.st === 'station' && o.ph === 'arrive') await shot('arrive'); }
      if (o.ph === 'walk' || o.title || o.reloads || o.lost) break;
    }
    await gwait(1.0);
    console.log('end', await hs());
    await shot('end');
  }
};
