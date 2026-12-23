// V52: the Gear console and the Haptic Detector (2D map, 3D video, 4D arrow), outside, in the tunnel and in the cave
module.exports = async (page, { gwait, part, logs, W, H }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n, clip) => page.screenshot({ path: `shot-n-${tag}-${n}.png`, ...(clip ? { clip } : {}) });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  // every popup shown, kept (they leave the page after 1.3 s of real time, which is very little game time here)
  await ev(() => { window.__pops = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => window.__pops.push(n.textContent)))).observe(document.getElementById('popups'), { childList: true }); });
  const popups = () => ev(() => window.__pops.slice(-4));
  const hd = () => ev(() => { const d = window.__t.HAPTIC.dbg(); const r = d.route; delete r.pts; return JSON.stringify(d, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)); });
  const routePts = () => ev(() => window.__t.HAPTIC.dbg().route.pts);
  // the panel's box on the page, from the shader's own numbers
  const panelBox = () => ev(() => {
    const t = window.__t, q = t.finalPass.uniforms.uNavQ.value, V = t.VIEW;
    const x0 = V.x + q.x * V.w, x1 = V.x + q.y * V.w, top = V.y + (1 - (q.z + q.w / 2)) * V.h, bot = V.y + (1 - (q.z - q.w / 2)) * V.h;
    return { x: Math.round(x0), y: Math.round(top), w: Math.round(x1 - x0), h: Math.round(bot - top), vis: +t.finalPass.uniforms.uNav.value.x.toFixed(2) };
  });
  const panelShot = async (n) => { const b = await panelBox(); const p = 22; await shot(n, { x: Math.max(0, b.x - p), y: Math.max(0, b.y - p), width: Math.min(W - Math.max(0, b.x - p), b.w + 2 * p), height: b.h + 2 * p }); };
  const setMode = (m) => ev((m) => { window.__t.foot.navMode = m; }, m);
  const waitRoute = async (label, maxSec = 20) => {
    const t0 = Date.now();
    for (let i = 0; i < maxSec * 4; i++) { const d = JSON.parse(await hd()); if (d.route.n > 1 && !d.planning && d.route.off < 4) { console.log(label, 'route after', ((Date.now() - t0) / 1000).toFixed(1), 's wall', JSON.stringify(d)); return d; } await gwait(0.25); }
    console.log(label, 'NO ROUTE', await hd()); return null;
  };
  // how well the way keeps out of rock and water, and how steep it gets
  const routeCheck = (label) => ev(() => {
    const t = window.__t, pts = t.HAPTIC.dbg().route.pts, e = t.site.entry, liq = t.TH.liquid !== 'none';
    let rock = 0, wet = 0, maxStep = 0, len = 0;
    for (let i = 0; i < pts.length / 3; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
      if (e && !e.clear(x, y + 1.65, z) && !(t.foot.inCave)) rock++;
      if (liq && t.footGround(x, z) < 0.15 && !t.foot.inCave) wet++;
      if (i) { const d = Math.hypot(x - pts[i * 3 - 3], z - pts[i * 3 - 1]); len += d; maxStep = Math.max(maxStep, d); }
    }
    return JSON.stringify({ n: pts.length / 3, len: +len.toFixed(1), rock, wet, maxStep: +maxStep.toFixed(2), start: pts.slice(0, 3).map((v) => +v.toFixed(1)), end: pts.slice(-3).map((v) => +v.toFixed(1)) });
  }).then((r) => console.log(label, 'route check', r));

  await ev(() => window.__t.playFromMenu()); await gwait(1.5);
  const id = process.env.WORLD || 'earth';
  await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = false; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
  await gwait(1.2);
  // the ship on the strip, out on foot
  await ev(() => {
    const t = window.__t, S = t.SITE, z = S.z - 20, x = t.pathX(z) + S.side * S.off;
    t.P.pos.set(x, S.padY + 1.2, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.speed = 0; t.pilot.mode = 'ground'; t.prevShipPos.copy(t.P.pos); t.getOut();
  });
  await gwait(0.8);

  if (part === 'HAP') {
    console.log(id, 'mission', await ev(() => JSON.stringify({ m: window.__t.SITE.m.id, type: window.__t.SITE.m.type, mouth: window.__t.site.mouth && window.__t.site.mouth.toArray().map((v) => +v.toFixed(1)), liquid: window.__t.TH.liquid })));
    // not fitted: N says where to get one
    console.log('unfitted', await hd());
    await page.keyboard.press('KeyN'); await gwait(0.2);
    console.log('N unfitted popups', JSON.stringify(await popups()), 'navBtn hidden', await ev(() => document.getElementById('navBtn').hidden));
    // fit a Mk 3: it starts in its newest mode
    await ev(() => { const t = window.__t; t.bank.gear.haptic = 3; t.HAPTIC.fitted(); });
    console.log('fitted navMode', await ev(() => window.__t.foot.navMode), 'inv', await ev(() => [...document.querySelectorAll('#invList li')].map((l) => l.textContent).find((s) => /Haptic/.test(s)) || 'none'));
    // out in the canyon, a good way from the cave: a dry spot 120-200 m off
    const spot = await ev(() => {
      const t = window.__t, m = t.site.mouth, dry = t.TH.liquid === 'none' ? -99 : 0.6;
      for (const dz of [160, -160, 200, -200, 130, -130]) for (let dx = -60; dx <= 60; dx += 6) {
        const z = m.z + dz, x = t.pathX(z) + dx, h = t.footGround(x, z);
        if (h > dry && Math.abs(t.footGround(x + 2, z) - h) < 1 && Math.abs(t.footGround(x, z + 2) - h) < 1) { const f = t.foot; f.pos.set(x, h + 1.65, z); f.yaw = Math.atan2(-(m.x - x), -(m.z - z)); f.pitch = -0.08; f.vy = 0; return [x, h, z].map((v) => +v.toFixed(1)); }
      }
      return null;
    });
    console.log('player at', JSON.stringify(spot));
    await setMode(1); await gwait(0.3);
    let d = await waitRoute('2D outside');
    await routeCheck('2D outside');
    await gwait(1.2);
    await shot('01-2d-full'); await panelShot('01-2d-panel');
    console.log('panel box', JSON.stringify(await panelBox()));
    // 3D video
    await setMode(2); await gwait(2.5);
    await shot('02-3d-full'); await panelShot('02-3d-panel');
    await gwait(2.0); await panelShot('02-3d-panel-b');
    console.log('3D', await hd());
    // 4D: the arrow, and the screen still on the visor
    await setMode(3); await gwait(1.5);
    await shot('03-4d-helmet');
    console.log('4D helmet', await hd());
    // helmet off (Earth has air): no screen, but the arrow stays
    const air = await ev(() => window.__t.airHere());
    if (air) { await ev(() => window.__t.toggleHelmet()); await gwait(2.5); await shot('04-4d-nohelmet'); console.log('4D no helmet', await hd(), 'panel', JSON.stringify(await panelBox())); await ev(() => window.__t.toggleHelmet()); await gwait(2.5); }
    if (!process.env.QUICK) {
    // walk along the way for a while (W held, steered onto the way): the way and the arrow follow
    await setMode(1);
    for (let k = 0; k < 6; k++) {
      await ev(() => { const t = window.__t, f = t.foot, r = t.HAPTIC.dbg().route, p = t.HAPTIC.routeAt(r.along + 6, new t.THREE.Vector3()); f.yaw = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z)); });
      await page.keyboard.down('KeyW'); await gwait(0.8); await page.keyboard.up('KeyW');
    }
    console.log('walked', await hd());
    await shot('05-2d-walked');
    // the arrow's aim against the way, a few metres on
    await setMode(3); await gwait(1.0);
    console.log('arrow aim', await ev(() => { const t = window.__t, f = t.foot, r = t.HAPTIC.dbg().route, p = t.HAPTIC.routeAt(r.along + 4.5, new t.THREE.Vector3()), a = t.HAPTIC.arrow; const want = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z)); const yaw = a.children[0].rotation.y; const dd = Math.atan2(Math.sin(yaw - want), Math.cos(yaw - want)); return JSON.stringify({ vis: a.visible, yaw: +yaw.toFixed(2), want: +want.toFixed(2), err: +dd.toFixed(3) }); }));
    // in the entrance tunnel, facing in: straight on in
    await ev(() => { const t = window.__t, f = t.foot, e = t.site.entry, v = new t.THREE.Vector3(); e.at(1.5, 0.3, v); f.pos.set(v.x, t.footGround(v.x, v.z) + 1.65, v.z); f.yaw = e.yawIn(1.5); f.pitch = -0.05; });
    await setMode(1); await gwait(0.5);
    d = await waitRoute('tunnel');
    await routeCheck('tunnel');
    await gwait(1.0); await shot('06-tunnel-2d'); await panelShot('06-tunnel-panel');
    }
    // into the cave
    await ev(() => window.__t.caveEnter()); await gwait(1.0);
    d = await waitRoute('cave');
    await routeCheck('cave');
    await setMode(1); await gwait(1.2); await shot('07-cave-2d'); await panelShot('07-cave-panel');
    await setMode(2); await gwait(3.0); await shot('08-cave-3d'); await panelShot('08-cave-3d-panel');
    await setMode(3); await gwait(1.5); await shot('09-cave-4d');
    console.log('cave 4D', await hd());
    if (!process.env.QUICK) {
    // walk the cave route a bit
    await setMode(1);
    for (let k = 0; k < 5; k++) {
      await ev(() => { const t = window.__t, f = t.foot, r = t.HAPTIC.dbg().route, p = t.HAPTIC.routeAt(r.along + 3, new t.THREE.Vector3()); f.yaw = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z)); });
      await page.keyboard.down('KeyW'); await gwait(0.8); await page.keyboard.up('KeyW');
    }
    console.log('cave walked', await hd());
    }
    // carrying the find: the way out
    await ev(() => { const t = window.__t; t.foot.carrying = t.SITE.m.id; });
    await gwait(0.8);
    d = await waitRoute('cave carrying');
    await gwait(1.0); await panelShot('10-cave-exit-panel');
    await ev(() => window.__t.caveLeave()); await gwait(1.0);
    d = await waitRoute('out, carrying');
    await routeCheck('out, carrying');
    await gwait(1.0); await panelShot('11-out-ship-panel');
    await ev(() => { window.__t.foot.carrying = null; });
    // N cycles Off, 2D, 3D, 4D, Off
    await setMode(3);
    const seq = [];
    for (let i = 0; i < 5; i++) { await page.keyboard.press('KeyN'); await gwait(0.15); seq.push(await ev(() => window.__t.foot.navMode)); }
    console.log('N cycle from 3:', seq.join(' '), 'popups', JSON.stringify(await popups()));
    // a Mk 1 only has the map
    await ev(() => { const t = window.__t; t.bank.gear.haptic = 1; t.foot.navMode = 3; });
    await gwait(0.3);
    console.log('Mk1 with navMode 3 -> mode', JSON.parse(await hd()).mode, 'inv', await ev(() => [...document.querySelectorAll('#invList li')].map((l) => l.textContent).find((s) => /Haptic/.test(s)) || 'none'));
    const seq1 = [];
    for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyN'); await gwait(0.15); seq1.push(await ev(() => window.__t.foot.navMode)); }
    console.log('Mk1 N cycle:', seq1.join(' '));
    // back in the ship: nothing on show
    await ev(() => { const t = window.__t; t.bank.gear.haptic = 3; t.foot.navMode = 3; });
    await gwait(0.5);
    await ev(() => window.__t.board && window.__t.board()); await gwait(1.5);
    console.log('in ship', await hd(), 'pm', await ev(() => window.__t.pilot.mode));
  }

  if (part === 'RELIEF') {
    // the map's relief picture on its first showing: made for the zoom it is heading to, and quickly
    await ev(() => { const t = window.__t; t.bank.gear.haptic = 3; t.HAPTIC.fitted(); });
    await ev(() => {
      const t = window.__t, m = t.site.mouth, dry = t.TH.liquid === 'none' ? -99 : 0.6;
      for (const dz of [160, -160, 200, -200, 130, -130]) for (let dx = -60; dx <= 60; dx += 6) {
        const z = m.z + dz, x = t.pathX(z) + dx, h = t.footGround(x, z);
        if (h > dry && Math.abs(t.footGround(x + 2, z) - h) < 1 && Math.abs(t.footGround(x, z + 2) - h) < 1) { const f = t.foot; f.pos.set(x, h + 1.65, z); f.yaw = Math.atan2(-(m.x - x), -(m.z - z)); f.pitch = -0.08; f.vy = 0; return; }
      }
    });
    await setMode(1);
    for (let i = 0; i < 8; i++) { await gwait(0.25); const d = JSON.parse(await hd()); console.log('t', ((i + 1) * 0.25).toFixed(2), 'zoom', d.zoom, 'relR', d.relR, 'relRow', d.relRow, 'route', d.route.n, d.route.len); }
    await panelShot('r1-relief');
    await gwait(2.0); await panelShot('r2-relief-later');
    console.log('later', JSON.stringify((({ zoom, relR, relRow }) => ({ zoom, relR, relRow }))(JSON.parse(await hd()))));
  }

  if (part === 'TOUCH') {
    await ev(() => { const t = window.__t; t.bank.gear.haptic = 3; t.HAPTIC.fitted(); t.foot.navMode = 1; });
    await gwait(0.5);
    const btns = () => ev(() => Object.fromEntries(['navBtn', 'jumpBtn', 'helmBtn', 'sprintBtn', 'actBtn', 'detector', 'inv', 'objective', 'menuBtn'].map((id) => { const el = document.getElementById(id); if (!el || el.hidden || getComputedStyle(el).display === 'none') return [id, null]; const r = el.getBoundingClientRect(); return [id, [r.x, r.y, r.width, r.height].map(Math.round)]; })));
    const b = await btns();
    console.log('buttons', JSON.stringify(b), 'navTxt', await ev(() => document.getElementById('navTxt').textContent));
    await waitRoute('touch 2D');
    const pb = await panelBox();
    console.log('panel', JSON.stringify(pb));
    for (const [k, r] of Object.entries(b)) if (r && !(r[0] + r[2] <= pb.x || r[0] >= pb.x + pb.w || r[1] + r[3] <= pb.y || r[1] >= pb.y + pb.h)) console.log('OVERLAP panel with', k, JSON.stringify(r));
    await gwait(1.0); await shot('t1-touch-2d');
    // tap the Haptic button: 2D -> 3D -> 4D -> Off -> 2D
    const seq = [];
    for (let i = 0; i < 4; i++) { const r = b.navBtn; await page.touchscreen.tap(r[0] + r[2] / 2, r[1] + r[3] / 2); await gwait(0.2); seq.push(await ev(() => `${window.__t.foot.navMode}:${document.getElementById('navTxt').textContent}`)); }
    console.log('taps', seq.join(' '));
    await ev(() => { window.__t.foot.navMode = 2; }); await gwait(2.5); await shot('t2-touch-3d');
    console.log('yaw unchanged by taps?', await ev(() => window.__t.foot.yaw.toFixed(3)));
  }

  if (part === 'SHOP') {
    await ev(() => { const t = window.__t; t.bank.points = 1e5; t.enterSpace(); t.DOCK = t.STATION; t.dock(); });
    await gwait(0.1);
    await ev(() => window.__t.HAB.skip()); await gwait(0.3);
    await page.waitForFunction(() => window.__t.HAB.phase === 'walk', null, { polling: 100, timeout: 120000 });
    // walk up to the Gear console and press E
    await ev(() => { const t = window.__t, h = t.HAB, c = h.CONS.gear; h.H.pos.set(c.x, 1.65, c.z - 1.4); t.foot.yaw = Math.PI; t.foot.pitch = -0.2; });
    await gwait(0.4);
    await shot('s1-console');
    console.log('prompt', await ev(() => document.getElementById('prompt').hidden ? '' : document.getElementById('promptText').textContent));
    await page.keyboard.press('KeyE'); await gwait(0.4);
    const gs = () => ev(() => JSON.stringify({ open: !document.getElementById('gearDock').hidden, wallet: document.getElementById('gearWallet').textContent, gear: window.__t.bank.gear, rows: [...document.querySelectorAll('#gearShop .up')].map((r) => `${r.querySelector('.nm').textContent} | ${r.querySelector('.lvl').textContent} | ${r.querySelector('.buy').textContent}${r.querySelector('.buy').disabled ? ' (off)' : ''}`) }));
    console.log('gear open', await gs());
    await shot('s2-gear-open');
    await page.click('#gearShop .up:nth-child(1) .buy'); await page.waitForTimeout(300);
    console.log('bought Mk1', await gs(), JSON.stringify(await popups()), 'navMode', await ev(() => window.__t.foot.navMode));
    await page.click('#gearShop .up:nth-child(1) .buy'); await page.waitForTimeout(300);
    console.log('bought Mk2', await gs(), 'navMode', await ev(() => window.__t.foot.navMode));
    await shot('s3-gear-bought');
    await page.click('#gearBack'); await gwait(0.2);
    console.log('closed', await ev(() => document.getElementById('gearDock').hidden));
    console.log('saved', await ev(() => localStorage.getItem(Object.keys(localStorage).find((k) => /sunfall-gear/.test(k)))));
  }
  console.log('errors so far', errs());
};
