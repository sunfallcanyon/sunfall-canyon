// V36: the 3D studio map, the hushed studio, admin in Developer
module.exports = async (page, { gwait, part, W, H }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-g-${tag}-${n}.png` });
  const raf = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const settle = async (n = 3) => { for (let i = 0; i < n; i++) await raf(); };
  const v3 = () => ev(() => { const v = window.__t.DEV.view3(); v.cam = Object.fromEntries(Object.entries(v.cam).map(([k, x]) => [k, +x.toFixed(3)])); v.zoom = +v.zoom.toFixed(2); if (v.handle) v.handle = { x: Math.round(v.handle.x), y: Math.round(v.handle.y) }; return JSON.stringify(v); });
  const body = (id) => ev((i) => {
    const t = window.__t, b = t.BODY[i], sun = t.BODY[i === 'proxb' ? 'proxima' : 'sun'], u = b.mat.uniforms;
    return JSON.stringify({ name: b.name, R: Math.round(b.R), dSun: Math.round(b.pos.distanceTo(sun.pos) / 1e3), kind: u.uKind && u.uKind.value, ring: b.ring ? (b.ring.visible ? 'on' : 'off') : 'none' });
  }, id);
  const cfgOf = (id) => ev((i) => JSON.stringify(window.__t.DEV.cfg.planets[i] || null), id);
  const field = (label) => ev((l) => { const r = [...document.querySelectorAll('#stBody .ed-prop')].find((x) => x.querySelector('.ed-pl') && x.querySelector('.ed-pl').textContent === l); return r ? r.querySelector('.ed-num, input, select').textContent || r.querySelector('input, select').value : null; }, label);
  const layout = () => ev(() => {
    const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
    return JSON.stringify({ vp: q('#stVp'), gl: q('#stGL'), map: q('#stMap'), glHidden: document.getElementById('stGL').hidden, statL: document.getElementById('stStatL').textContent, covers: window.__t.DEV.covers, st: window.__t.state, overflowX: document.documentElement.scrollWidth > innerWidth });
  });

  if (part === 'LOOK') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(10);
    console.log('view3', await v3());
    await shot('1-open');
    await ev(() => window.__t.DEV.pick('saturn')); await settle(8);
    await shot('2-saturn');
  }

  if (part === 'EDIT') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    await ev(() => window.__t.DEV.show()); await settle(8);
    console.log('open', await layout(), await v3());
    await shot('e1-open');
    // pick Mars and drag it across the 3D map with the mouse
    await ev(() => window.__t.DEV.pick('mars')); await settle(4);
    const m0 = await body('mars'), p = await ev(() => window.__t.DEV.where('mars'));
    console.log('mars before', m0, 'on screen', JSON.stringify(p));
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(p.x + i * 6, p.y - i * 9); await raf(); }
    await page.mouse.up(); await settle(4);
    const p2 = await ev(() => window.__t.DEV.where('mars'));
    console.log('mars after drag', await body('mars'), 'cfg', await cfgOf('mars'), 'now on screen', JSON.stringify(p2), 'off by', Math.round(Math.hypot(p2.x - (p.x + 72), p2.y - (p.y - 108))), 'px from the pointer');
    console.log('fields', await field('Distance'), await field('Angle'), 'status', await ev(() => document.getElementById('stStatL').textContent));
    await shot('e2-dragged');
    // rename it and give it rings: the map draws them at once
    const name = page.locator('#stBody .ed-text').first();
    await name.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('Ares Prime'); await page.keyboard.press('Enter'); await settle(3);
    await page.locator('#stBody .ed-sec', { hasText: 'Rings' }).locator('.ed-tog').first().click(); await settle(4);
    console.log('renamed + rings', await body('mars'));
    await shot('e3-rings');
    // undo it all, then redo it all
    const all = await cfgOf('mars'); let n = 0;
    while (n < 20 && await ev(() => !document.getElementById('stUndo').disabled)) { await page.keyboard.press('Control+Z'); n++; await raf(); }
    console.log('undid', n, await body('mars'), await cfgOf('mars'));
    for (let i = 0; i < n; i++) { await page.keyboard.press('Control+Shift+Z'); await raf(); }
    await settle(2); console.log('redid, same', (await cfgOf('mars')) === all);
    // a pinned body cannot move: dragging Earth turns the view instead
    await ev(() => window.__t.DEV.pick('earth')); await settle(3);
    const e0 = await body('earth'), c0 = await v3(), pe = await ev(() => window.__t.DEV.where('earth'));
    await page.mouse.move(pe.x, pe.y); await page.mouse.down(); for (let i = 1; i <= 6; i++) { await page.mouse.move(pe.x + i * 10, pe.y); await raf(); } await page.mouse.up(); await settle(2);
    console.log('earth stays', (await body('earth')) === e0, 'view turned', c0, '->', await v3());
    // the other workspaces, then the game view
    for (const [k, tb] of [['2', 'look'], ['3', 'rules'], ['4', 'values'], ['1', 'world']]) { await page.keyboard.press(k); await settle(3); console.log(tb, await ev(() => window.__t.DEV.tab), await layout()); }
    await page.locator('.ed-vt', { hasText: 'Game' }).click(); await settle(3);
    console.log('game view', await layout()); await shot('e4-gameview');
    await page.locator('.ed-vt', { hasText: 'Map' }).click(); await settle(3);
    console.log('map again', await layout());
    await page.keyboard.press('Escape'); await settle(2);
    console.log('closed', await ev(() => JSON.stringify({ open: window.__t.DEV.isOpen, st: window.__t.state, raf: window.__t.DEV.map.raf })));
    // in space the map shows you
    await ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); }); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(6);
    await shot('e5-space-map');
  }

  if (part === 'ORBIT') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(6);
    const vp = await page.locator('#stMap').boundingBox(), ex = vp.x + 30, ey = vp.y + 30;
    console.log('start', await v3());
    // drag empty space: the view turns, and a flick keeps it turning a moment
    await page.mouse.move(ex, ey); await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(ex + i * 12, ey + i * 4); await raf(); }
    await page.mouse.up(); const a1 = await v3(); await settle(10);
    console.log('turned', a1, 'then coasted to', await v3());
    await shot('o1-turned');
    // scroll toward a point: zoom in there
    const mx = vp.x + vp.width * 0.62, my = vp.y + vp.height * 0.5;
    await page.mouse.move(mx, my);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await raf(); }
    await settle(3); console.log('zoomed', await v3());
    // right-drag: pan
    await page.mouse.down({ button: 'right' });
    for (let i = 1; i <= 8; i++) { await page.mouse.move(mx - i * 10, my - i * 6); await raf(); }
    await page.mouse.up({ button: 'right' }); await settle(3);
    console.log('panned', await v3());
    await shot('o2-zoomed-panned');
    // double-click empty space: fit again
    await page.mouse.click(ex, ey); await page.waitForTimeout(60); await page.mouse.click(ex, ey);
    await page.waitForTimeout(700); console.log('fitted', await v3());
    // the lift handle: Mars up out of the plane
    await ev(() => window.__t.DEV.pick('mars')); await settle(4);
    const h0 = await ev(() => window.__t.DEV.view3().handle);
    console.log('handle', JSON.stringify(h0), 'mars cfg', await cfgOf('mars'));
    if (h0) { await page.mouse.move(h0.x, h0.y); await page.mouse.down(); for (let i = 1; i <= 10; i++) { await page.mouse.move(h0.x, h0.y - i * 5); await raf(); } await page.mouse.up(); await settle(3); }
    console.log('lifted', await cfgOf('mars'), 'tilt field', await field('Tilt'), 'handle now', await v3());
    await shot('o3-lifted');
    // and down below it
    const h1 = await ev(() => window.__t.DEV.view3().handle);
    if (h1) { await page.mouse.move(h1.x, h1.y); await page.mouse.down(); for (let i = 1; i <= 14; i++) { await page.mouse.move(h1.x, h1.y + i * 8); await raf(); } await page.mouse.up(); await settle(3); }
    console.log('lowered', await cfgOf('mars'));
    // T: straight down from above, where there is no handle; T again: tilted
    await ev(() => document.getElementById('stMap').focus()); await page.keyboard.press('t'); await page.waitForTimeout(650); await settle(2);
    console.log('top', await v3());
    await shot('o4-top');
    await page.keyboard.press('t'); await page.waitForTimeout(650); await settle(2);
    console.log('tilted again', await v3());
    // [ and ] turn it, the buttons zoom and fit, arrows still nudge the planet
    await page.keyboard.press(']'); await page.waitForTimeout(350); console.log('] turned', await v3());
    await page.locator('#stVTools button[aria-label="Zoom in"]').click(); await settle(2); console.log('zoom button', await v3());
    await page.locator('#stVTools button[aria-label="Fit the whole system"]').click(); await page.waitForTimeout(650); console.log('fit button', await v3());
    await page.locator('#stVTools button[aria-label^="Tilt the view"]').click(); await page.waitForTimeout(650); console.log('view button', await v3());
    const k0 = await cfgOf('mars');
    await ev(() => document.getElementById('stMap').focus()); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp'); await settle(2);
    console.log('arrows', k0, '->', await cfgOf('mars'));
    // hover a planet: its name and a ring
    const pj = await ev(() => window.__t.DEV.where('jupiter'));
    await page.mouse.move(pj.x, pj.y); await settle(3);
    console.log('hover', await ev(() => window.__t.DEV.map.hover), await ev(() => document.getElementById('stStatL').textContent), await ev(() => document.getElementById('stMap').style.cursor));
  }

  if (part === 'TOUCH') {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(8);
    console.log('touch layout', await layout(), await v3());
    await shot('t1-open');
    // a finger on Jupiter moves it
    await ev(() => window.__t.DEV.pick('jupiter')); await settle(3);
    const p = await ev(() => window.__t.DEV.where('jupiter')), j0 = await body('jupiter');
    await touch('touchStart', [[p.x, p.y]]);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [[p.x - i * 7, p.y + i * 6]]); await raf(); }
    await touch('touchEnd', []); await settle(3);
    console.log('jupiter', j0, '->', await body('jupiter'), await cfgOf('jupiter'));
    // a finger on empty space turns the view
    const vp = await page.locator('#stMap').boundingBox(), ex = vp.x + 24, ey = vp.y + 24;
    const y0 = await v3();
    await touch('touchStart', [[ex, ey]]);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [[ex + i * 14, ey + i * 5]]); await raf(); }
    await touch('touchEnd', []); await settle(8);
    console.log('one finger turns', y0, '->', await v3());
    // two fingers: pinch out to zoom, then twist to turn
    const cx = vp.x + vp.width / 2, cy = vp.y + vp.height / 2;
    const z0 = await ev(() => window.__t.DEV.view3().zoom);
    await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[cx - 30 - i * 12, cy], [cx + 30 + i * 12, cy]]); await raf(); }
    await touch('touchEnd', []); await settle(3);
    console.log('pinch zoom', +z0.toFixed(2), '->', await ev(() => +window.__t.DEV.view3().zoom.toFixed(2)));
    const t0 = await v3();
    await touch('touchStart', [[cx - 60, cy], [cx + 60, cy]]);
    for (let i = 1; i <= 8; i++) { const a = i * 0.06; await touch('touchMove', [[cx - 60 * Math.cos(a), cy - 60 * Math.sin(a)], [cx + 60 * Math.cos(a), cy + 60 * Math.sin(a)]]); await raf(); }
    await touch('touchEnd', []); await settle(3);
    console.log('twist', t0, '->', await v3());
    await shot('t2-pinched');
    // a double tap on empty space fits the system again
    await touch('touchStart', [[ex, ey]]); await touch('touchEnd', []); await page.waitForTimeout(90); await touch('touchStart', [[ex, ey]]); await touch('touchEnd', []);
    await page.waitForTimeout(700); console.log('double tap fits', await v3());
    // the lift handle with a finger
    await ev(() => window.__t.DEV.pick('mars')); await settle(4);
    const h = await ev(() => window.__t.DEV.view3().handle);
    console.log('handle', JSON.stringify(h));
    if (h) { await touch('touchStart', [[h.x, h.y]]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [[h.x + 2, h.y - i * 6]]); await raf(); } await touch('touchEnd', []); await settle(3); }
    console.log('lifted by finger', await cfgOf('mars'));
    await shot('t3-lifted');
    // a finger scrubbing a number field, and a finger scrolling the inspector past one
    const spin = page.locator('#stBody .ed-prop', { hasText: 'Spin' }).locator('.ed-num').first();
    await spin.scrollIntoViewIfNeeded(); const sb = await spin.boundingBox();
    const s0 = await ev(() => window.__t.BODY.mars.spin);
    await touch('touchStart', [[sb.x + 20, sb.y + sb.height / 2]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[sb.x + 20 + i * 9, sb.y + sb.height / 2]]); await raf(); }
    await touch('touchEnd', []); await settle(2);
    console.log('spin scrub', s0.toFixed(4), '->', (await ev(() => window.__t.BODY.mars.spin)).toFixed(4));
    for (const tb of ['look', 'rules', 'values']) { await ev((x) => { window.__t.DEV.tab = x; }, tb); await settle(3); await shot(`t4-${tb}`); }
  }

  if (part === 'SYSTEMS') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(4);
    const sys = await ev(() => [...document.querySelectorAll('.ed-sys option')].map((o) => o.value));
    console.log('systems', sys.join(','));
    for (const id of sys) {
      await page.locator('.ed-sys').selectOption(id); await settle(6);
      const r = await ev(() => { const t = window.__t, M = t.DEV.map; return JSON.stringify({ sys: M.sys, pick: document.querySelector('.ed-hn').textContent, nodes: document.querySelectorAll('#stTree .ed-node').length, zoom: +M.zoom.toFixed(2) }); });
      const onScreen = await ev(() => { const t = window.__t, vp = document.getElementById('stMap').getBoundingClientRect(); return [...document.querySelectorAll('#stTree .ed-node')].length && Object.values(t.BODY).filter((b) => (b.id === 'proxima' || b.id === 'proxb' ? 'prox' : b.region) === t.DEV.map.sys).map((b) => { const p = t.DEV.where(b.id); return p.x > vp.left && p.x < vp.right && p.y > vp.top && p.y < vp.bottom; }).every(Boolean); });
      console.log(id, r, 'all bodies in view', onScreen);
      await shot('sys-' + id);
    }
    // a moon dragged round its planet: zoom in on Earth first
    await page.locator('.ed-sys').selectOption('sol'); await settle(4);
    await ev(() => window.__t.DEV.pick('earth')); await settle(3);
    let pe = await ev(() => window.__t.DEV.where('earth'));
    await page.mouse.move(pe.x, pe.y);
    for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -100); await raf(); }
    await ev(() => window.__t.DEV.pick('moon')); await page.waitForTimeout(600); await settle(3);
    const m0 = await ev(() => { const t = window.__t; return Math.round(t.BODY.moon.pos.distanceTo(t.BODY.earth.pos) / 1e3); });
    const p = await ev(() => window.__t.DEV.where('moon')); pe = await ev(() => window.__t.DEV.where('earth'));
    console.log('zoom', await v3(), 'moon at', JSON.stringify(p), 'earth at', JSON.stringify(pe));
    await shot('moon-before');
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(p.x + (p.x - pe.x) * i * 0.08, p.y + (p.y - pe.y) * i * 0.08 + i * 3); await raf(); }
    await page.mouse.up(); await settle(3);
    console.log('moon dist', m0, '->', await ev(() => { const t = window.__t; return Math.round(t.BODY.moon.pos.distanceTo(t.BODY.earth.pos) / 1e3); }), await cfgOf('moon'));
    await shot('moon');
    await ev(() => window.__t.DEV.pick('proxb')); await settle(4);
    console.log('proxb', await body('proxb'), await ev(() => window.__t.DEV.map.sys), await v3());
  }

  if (part === 'SOUND') {
    await ev(() => { window.__t.Sound.init(); window.__t.playFromMenu(); }); await gwait(1.0);
    const snd = () => ev(() => { const S = window.__t.Sound; return JSON.stringify({ muted: S.muted, hushed: S.hushed, level: S.level(), ctx: !!S.ctx, state: S.ctx && S.ctx.state }); });
    console.log('playing', await snd());
    await page.keyboard.press('Backquote'); await settle(3);
    console.log('studio open', await ev(() => window.__t.DEV.isOpen), await snd());
    await page.keyboard.press('Escape'); await settle(3);
    console.log('studio closed', await ev(() => window.__t.DEV.isOpen), await snd());
    await ev(() => window.__t.Sound.setMuted(true)); await page.keyboard.press('Backquote'); await settle(2); await page.keyboard.press('Escape'); await settle(2);
    console.log('muted stays muted', await snd());
    await ev(() => window.__t.Sound.setMuted(false));
    console.log('unmuted', await snd());
  }

  if (part === 'ADMIN') {
    const st = () => ev(() => { const t = window.__t, q = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
      return JSON.stringify({ mode: t.MODE, adminOn: t.admin.on, adminOpen: t.admin.open, byPanel: t.admin.pausedByPanel, studio: t.DEV.isOpen, state: t.state, tools2: document.body.classList.contains('tools2'), adminBtn: document.getElementById('adminBtn').hidden ? 'hidden' : q('#adminBtn'), devBtn: document.getElementById('devBtn').hidden ? 'hidden' : q('#devBtn'), kbd: document.querySelector('#adminBtn kbd').textContent, stAdmin: document.getElementById('stAdmin').hidden ? 'hidden' : 'shown' }); });
    console.log('menu', await st());
    await shot('a0-menu');
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    console.log('playing', await st());
    await shot('a1-playing');
    await page.keyboard.press('Backquote'); await settle(3);
    console.log('` opens the studio', await st());
    await shot('a2-studio');
    await page.keyboard.press('Shift+Backquote'); await settle(3);
    console.log('shift+` goes to admin', await st());
    await shot('a3-admin');
    await page.keyboard.press('Escape'); await settle(3); await gwait(0.3);
    console.log('esc closes admin, game resumes', await st());
    await page.keyboard.press('Backquote'); await settle(3);
    await page.locator('#stAdmin').click(); await settle(3);
    console.log('studio Admin button', await st());
    await page.keyboard.press('Backquote'); await settle(3); await gwait(0.3);
    console.log('` closes admin', await st());
    await page.keyboard.press('Shift+Backquote'); await settle(3);
    console.log('shift+` while playing opens admin', await st());
    await page.locator('#devBtn').click(); await settle(3);
    console.log('studio button over admin', await st());
    await page.keyboard.press('Escape'); await settle(3); await gwait(0.3);
    console.log('esc: back to the game', await st());
    await ev(() => window.__t.togglePause()); await settle(2);
    await ev(() => window.__t.switchMode && 0);
  }

  if (part === 'FLICK') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(6);
    const vp = await page.locator('#stMap').boundingBox(), ex = vp.x + 30, ey = vp.y + 30;
    await page.mouse.move(ex, ey); await page.mouse.down();
    for (let i = 1; i <= 6; i++) { await page.mouse.move(ex + i * 25, ey); await page.waitForTimeout(16); }
    await page.mouse.up();
    const a = await v3(); await settle(12); console.log('flick', a, '->', await v3(), 'spin now', await ev(() => window.__t.DEV.map.spin));
  }

  if (part === 'HERO') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => { const t = window.__t; t.DEV.cfg.planets.mars = { name: 'Ares', dist: 9.5e7, ang: 150, inc: 14, style: 8, tint: '#3ddc84', tintAmt: 0.55, rings: true, ringCol: '#9fd8ff', size: 1.6 }; t.store.set('sunfall-devcfg', t.DEV.cfg); t.DEV.enable(true); });
    await ev(() => window.__t.DEV.show()); await settle(4);
    await ev(() => window.__t.DEV.pick('mars')); await settle(14);
    await shot('hero');
    const ps = await ev(() => window.__t.DEV.where('saturn'));
    await page.mouse.move(ps.x, ps.y);
    for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, -100); await raf(); }
    await ev(() => window.__t.DEV.pick('saturn')); await page.waitForTimeout(600); await settle(8);
    await shot('hero-saturn');
    await ev(() => document.getElementById('stMap').focus()); await page.keyboard.press('0'); await page.keyboard.press('t'); await page.waitForTimeout(800); await settle(6);
    await shot('hero-top');
  }
};
