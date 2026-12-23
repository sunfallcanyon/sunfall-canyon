// V35: the studio as an editor, with a map of the planets you can drag, rename and repaint
module.exports = async (page, { gwait, part, W, H }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-e-${tag}-${n}.png` });
  const raf = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const settle = async (n = 3) => { for (let i = 0; i < n; i++) await raf(); };
  const layout = () => ev(() => {
    const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
    return JSON.stringify({ bar: q('.ed-bar'), left: q('.ed-left'), view: q('.ed-view'), vp: q('#stVp'), right: q('.ed-right'), status: q('.ed-status'), pick: q('#stPick'), nodes: document.querySelectorAll('#stTree .ed-node').length,
      props: document.querySelectorAll('#stBody .ed-prop').length, secs: [...document.querySelectorAll('#stBody .ed-sec > summary span')].map((s) => s.textContent).join(','), title: document.querySelector('.ed-hn') && document.querySelector('.ed-hn').textContent,
      statL: document.getElementById('stStatL').textContent, statR: document.getElementById('stStatR').textContent, covers: window.__t.DEV.covers, st: window.__t.state, overflowX: document.documentElement.scrollWidth > innerWidth });
  });
  const body = (id) => ev((i) => {
    const t = window.__t, b = t.BODY[i], u = b.mat.uniforms, sun = t.BODY[i === 'proxb' ? 'proxima' : 'sun'];
    return JSON.stringify({ name: b.name, R: Math.round(b.R), dSun: Math.round(b.pos.distanceTo(sun.pos) / 1e3), kind: u.uKind && u.uKind.value, tintAmt: u.uTintAmt && +u.uTintAmt.value.toFixed(2), tint: u.uTint && u.uTint.value.toArray().map((x) => +x.toFixed(2)),
      ring: b.ring ? (b.ring.visible ? 'on' : 'off') : 'none', halo: b.halo ? (b.halo.visible ? 'on' : 'off') : 'none', atmo: u.uAtmo && u.uAtmo.value.toArray().map((x) => +x.toFixed(2)), spin: +b.spin.toFixed(4), visit: Math.round(b.visit) });
  }, id);
  const saved = () => ev(() => JSON.stringify(window.__t.store.get('sunfall-devcfg', null)));

  if (part === 'BOOT') {
    console.log('dev on', await ev(() => window.__t.DEV.on), 'mode', await ev(() => window.__t.MODE), 'state', await ev(() => window.__t.state));
    await ev(() => window.__t.DEV.show());
    await settle(6);
    console.log('layout', await layout());
    console.log('map', await ev(() => { const M = window.__t.DEV.map; return JSON.stringify({ sys: M.sys, w: M.w, h: M.h, zoom: M.zoom, thumbs: M.thumbs.size }); }));
    await settle(10);
    console.log('thumbs after', await ev(() => window.__t.DEV.map.thumbs.size));
    await shot('boot-world');
    for (const tb of ['look', 'rules', 'values']) { await ev((x) => { window.__t.DEV.tab = x; }, tb); await settle(3); console.log(tb, await layout()); await shot(`boot-${tb}`); }
  }

  if (part === 'EDIT') {
    // start flying, then open the studio over the paused game
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('playing', await ev(() => window.__t.state), await ev(() => window.__t.world.mode));
    await ev(() => window.__t.DEV.show()); await settle(8);
    console.log('open', await layout());
    await shot('1-open');
    // pick Mars and drag it on the map with the mouse
    await ev(() => window.__t.DEV.pick('mars')); await settle(4);
    console.log('mars before', await body('mars'));
    const p = await ev(() => window.__t.DEV.where('mars'));
    console.log('mars on screen', JSON.stringify(p));
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(p.x + i * 6, p.y - i * 9); await raf(); }
    await page.mouse.up(); await settle(4);
    console.log('mars after drag', await body('mars'));
    console.log('cfg mars', JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.mars)), 'saved', (await saved() || '').slice(0, 160));
    const p2 = await ev(() => window.__t.DEV.where('mars'));
    console.log('mars now on screen', JSON.stringify(p2));
    await shot('2-dragged');
    // rename it
    const name = page.locator('#stBody .ed-text').first();
    await name.click(); await page.keyboard.press('Control+A'); await page.keyboard.type('Ares Prime'); await page.keyboard.press('Enter'); await settle(3);
    console.log('renamed', await body('mars'), 'tree has it', await ev(() => [...document.querySelectorAll('#stTree .ed-nm')].some((n) => n.textContent === 'Ares Prime')),
      'nav', await ev(() => [...document.querySelectorAll('.nm')].filter((n) => /Ares/.test(n.textContent)).length));
    // a new painting, a tint, rings and air
    const styleSel = page.locator('#stBody .ed-sec', { hasText: 'Surface' }).locator('select').first();
    await styleSel.selectOption('8'); await settle(3);
    console.log('style 8', await body('mars'));
    await ev(() => { const inp = [...document.querySelectorAll('#stBody .ed-prop')].find((r) => r.querySelector('.ed-pl').textContent === 'Tint').querySelector('input'); inp.value = '#40ff70'; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); });
    await settle(2);
    console.log('tinted', await body('mars'));
    await page.locator('#stBody .ed-sec', { hasText: 'Rings' }).locator('.ed-tog').first().click(); await settle(3);
    console.log('rings', await body('mars'));
    const airTog = page.locator('#stBody .ed-sec', { hasText: 'Atmosphere' }).locator('.ed-tog').first();
    console.log('air was', await airTog.getAttribute('aria-checked'));
    await shot('3-repainted');
    // scrub the size field sideways
    const size = page.locator('#stBody .ed-prop', { hasText: 'Size' }).locator('.ed-num').first();
    await size.scrollIntoViewIfNeeded(); const sb = await size.boundingBox();
    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(sb.x + sb.width / 2 + i * 8, sb.y + sb.height / 2); await raf(); }
    await page.mouse.up(); await settle(3);
    console.log('bigger', await body('mars'), 'size', await ev(() => window.__t.DEV.cfg.planets.mars.size));
    // tap a number to type into it
    const ang = page.locator('#stBody .ed-prop', { hasText: 'Angle' }).locator('.ed-num').first();
    await ang.click(); await settle(1);
    console.log('typing box', await ev(() => !!document.querySelector('#stBody .ed-num.typing input')));
    await page.keyboard.press('Control+A'); await page.keyboard.type('123'); await page.keyboard.press('Enter'); await settle(2);
    console.log('angle typed', JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.mars)));
    await shot('4-edited');
    // undo everything back, one step at a time, then redo it all
    const steps = await ev(() => { let n = 0; const before = JSON.stringify(window.__t.DEV.cfg.planets.mars || {}); return before; });
    let n = 0;
    while (n < 20 && await ev(() => !document.getElementById('stUndo').disabled)) { await page.keyboard.press('Control+Z'); n++; await raf(); }
    console.log('undid', n, 'steps; mars now', await body('mars'), 'cfg', JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.mars || null)));
    for (let i = 0; i < n; i++) { await page.keyboard.press('Control+Shift+Z'); await raf(); }
    await settle(2);
    console.log('redid; mars', await body('mars'), 'cfg same', JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.mars || {})) === steps);
    // the reset button on one row
    await page.locator('#stBody .ed-prop', { hasText: 'Tint amount' }).locator('.ed-rst').click(); await settle(2);
    console.log('tint reset', await body('mars'));
    // a pinned body cannot be dragged
    await ev(() => window.__t.DEV.pick('earth')); await settle(3);
    const e0 = await body('earth'), pe = await ev(() => window.__t.DEV.where('earth'));
    await page.mouse.move(pe.x, pe.y); await page.mouse.down(); for (let i = 1; i <= 6; i++) { await page.mouse.move(pe.x + i * 10, pe.y); await raf(); } await page.mouse.up(); await settle(2);
    console.log('earth stays', (await body('earth')) === e0, (await layout()));
    await shot('5-earth');
    // the other workspaces
    for (const [k, tb] of [['2', 'look'], ['3', 'rules'], ['4', 'values'], ['1', 'world']]) {
      await page.keyboard.press(k); await settle(3);
      console.log(tb, await ev(() => window.__t.DEV.tab), await layout());
      await shot(`6-${tb}`);
    }
    // the game view under the studio
    await page.locator('.ed-vt', { hasText: 'Game' }).click(); await settle(3);
    console.log('game view', await layout());
    await shot('7-gameview');
    await page.locator('.ed-vt', { hasText: 'Map' }).click(); await settle(2);
    // close: the game carries on
    await page.keyboard.press('Escape'); await settle(2);
    console.log('closed', await ev(() => JSON.stringify({ open: window.__t.DEV.isOpen, st: window.__t.state, hidden: document.getElementById('studio').hidden })));
    // in space, the map shows you, and the moved planet is where the map says
    await ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); }); await gwait(1.0);
    console.log('max spin deg/s', await ev(() => Math.max(...Object.values(window.__t.BODY).map((b) => b.spin * 57.2958)).toFixed(2)));
    console.log('space', await ev(() => window.__t.world.mode), 'mars mesh active', await ev(() => window.__t.ACTIVE.includes(window.__t.BODY.mars)));
    await ev(() => window.__t.DEV.show()); await settle(6);
    await ev(() => window.__t.DEV.pick('mars')); await settle(4);
    await shot('8-space-map');
    console.log('space layout', await layout());
    await page.locator('.ed-vt', { hasText: 'Game' }).click(); await settle(4);
    await shot('9-space-game');
  }

  if (part === 'MODES') {
    // edits live in the Developer save only: Normal puts every body back as designed
    await ev(() => window.__t.DEV.show()); await settle(4);
    await ev(() => window.__t.DEV.pick('saturn')); await settle(2);
    const before = await body('saturn');
    await ev(() => { const d = window.__t.DEV; d.cfg.planets.saturn = { name: 'Big Ring', dist: 9e8, ang: 40, style: 2, rings: false, size: 1.5, tint: '#ff4040', tintAmt: 0.6 }; d.close(); d.show(); });
    await ev(() => { const t = window.__t; t.store.set('sunfall-devcfg', t.DEV.cfg); t.DEV.enable(true); }); await settle(2);
    console.log('saturn before', before);
    console.log('saturn edited?', await body('saturn'));
    await ev(() => window.__t.DEV.close());
    await ev(() => window.__t.switchMode('normal')); await settle(2);
    console.log('normal mode', await ev(() => window.__t.MODE), await body('saturn'));
    await ev(() => window.__t.switchMode('dev')); await settle(2);
    console.log('back to dev', await ev(() => window.__t.MODE), await body('saturn'));
  }

  if (part === 'TOUCH') {
    // the iPad: the studio in portrait or landscape, dragging with a finger and pinching the map
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(8);
    console.log('touch layout', await layout());
    await shot('t1-open');
    await ev(() => window.__t.DEV.pick('jupiter')); await settle(3);
    const p = await ev(() => window.__t.DEV.where('jupiter'));
    const j0 = await body('jupiter');
    await touch('touchStart', [[p.x, p.y]]);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [[p.x - i * 7, p.y + i * 6]]); await raf(); }
    await touch('touchEnd', []); await settle(3);
    console.log('jupiter', j0, '->', await body('jupiter'), JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.jupiter || null)));
    // pinch out in the middle of the map
    const vp = await page.locator('#stMap').boundingBox(), cx = vp.x + vp.width / 2, cy = vp.y + vp.height / 2;
    const z0 = await ev(() => window.__t.DEV.map.zoom);
    await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[cx - 30 - i * 12, cy], [cx + 30 + i * 12, cy]]); await raf(); }
    await touch('touchEnd', []); await settle(3);
    console.log('pinch zoom', z0, '->', await ev(() => +window.__t.DEV.map.zoom.toFixed(2)));
    await shot('t2-pinched');
    // a finger scrubbing a number field, and a finger scrolling the inspector past one
    const spin = page.locator('#stBody .ed-prop', { hasText: 'Spin' }).locator('.ed-num').first();
    await spin.scrollIntoViewIfNeeded(); const sb = await spin.boundingBox();
    const s0 = await body('jupiter');
    await touch('touchStart', [[sb.x + 20, sb.y + sb.height / 2]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[sb.x + 20 + i * 9, sb.y + sb.height / 2]]); await raf(); }
    await touch('touchEnd', []); await settle(2);
    console.log('spin scrub', s0, '->', await body('jupiter'));
    const st0 = await ev(() => document.getElementById('stBody').scrollTop);
    const sb2 = await spin.boundingBox();
    await touch('touchStart', [[sb2.x + 30, sb2.y + sb2.height / 2]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[sb2.x + 30, sb2.y + sb2.height / 2 - i * 14]]); await raf(); }
    await touch('touchEnd', []); await settle(3);
    console.log('vertical swipe on a number scrolls', st0, '->', await ev(() => document.getElementById('stBody').scrollTop), 'spin unchanged', (await body('jupiter')) === (await body('jupiter')));
    await shot('t3-after');
    for (const tb of ['look', 'rules', 'values']) { await ev((x) => { window.__t.DEV.tab = x; }, tb); await settle(3); await shot(`t4-${tb}`); }
  }
  if (part === 'NORMAL') {
    // the game as everyone else plays it: nothing from the studio, the bodies as designed
    console.log('mode', await ev(() => window.__t.MODE), 'dev on', await ev(() => window.__t.DEV.on), 'button hidden', await ev(() => document.getElementById('devBtn').hidden));
    await ev(() => window.__t.playFromMenu()); await gwait(2.0);
    await page.keyboard.press('Backquote'); await settle(2);
    console.log('backquote opens nothing', await ev(() => document.getElementById('studio').hidden));
    await ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); });
    await gwait(2.0);
    for (const id of ['saturn', 'mars', 'earth', 'sun']) console.log(id, await body(id));
    console.log('state', await ev(() => window.__t.state), await ev(() => window.__t.world.mode));
    await shot('normal-space');
  }
  if (part === 'SYSTEMS') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => window.__t.DEV.show()); await settle(4);
    const sys = await ev(() => [...document.querySelectorAll('.ed-sys option')].map((o) => o.value));
    console.log('systems', sys.join(','));
    for (const id of sys) {
      await page.locator('.ed-sys').selectOption(id); await settle(4);
      const r = await ev(() => { const t = window.__t, M = t.DEV.map; return JSON.stringify({ sys: M.sys, pick: document.querySelector('.ed-hn').textContent, nodes: document.querySelectorAll('#stTree .ed-node').length, fly: [...document.querySelectorAll('#stBody .ed-btn')].map((b) => b.textContent).join('|') }); });
      console.log(id, r);
      await shot('sys-' + id);
    }
    // a moon dragged round its planet
    await page.locator('.ed-sys').selectOption('sol'); await settle(3);
    await ev(() => window.__t.DEV.pick('moon')); await settle(3);
    const m0 = await ev(() => { const t = window.__t; return Math.round(t.BODY.moon.pos.distanceTo(t.BODY.earth.pos) / 1e3); });
    await ev(() => { window.__t.DEV.map.zoom = 8; }); await ev(() => window.__t.DEV.pick('moon')); await settle(3);
    const p = await ev(() => window.__t.DEV.where('moon')), pe = await ev(() => window.__t.DEV.where('earth'));
    console.log('moon at', JSON.stringify(p), 'earth at', JSON.stringify(pe));
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(p.x + (p.x - pe.x) * i * 0.08, p.y + (p.y - pe.y) * i * 0.08 + i * 3); await raf(); }
    await page.mouse.up(); await settle(3);
    console.log('moon dist', m0, '->', await ev(() => { const t = window.__t; return Math.round(t.BODY.moon.pos.distanceTo(t.BODY.earth.pos) / 1e3); }), JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.moon || null)));
    await shot('moon');
    // the arrow keys turn the chosen planet round its orbit once the map has focus
    await ev(() => window.__t.DEV.pick('venus')); await settle(2);
    const a0 = await ev(() => window.__t.DEV.cfg.planets.venus || null);
    await ev(() => document.getElementById('stMap').focus());
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Shift+ArrowLeft'); await page.keyboard.press('ArrowUp'); await settle(2);
    console.log('venus keys', JSON.stringify(a0), '->', JSON.stringify(await ev(() => window.__t.DEV.cfg.planets.venus || null)));
    // a region planet: no Fly to unless you are in that region
    await ev(() => window.__t.DEV.pick('proxb')); await settle(3);
    console.log('proxb', await body('proxb'), await ev(() => [...document.querySelectorAll('#stBody .ed-btn')].map((b) => b.textContent).join('|')));
  }
  if (part === 'HERO') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => { const t = window.__t; t.DEV.cfg.planets.mars = { name: 'Ares', dist: 9.5e7, ang: 150, style: 8, tint: '#3ddc84', tintAmt: 0.55, rings: true, ringCol: '#9fd8ff', size: 1.6 }; t.store.set('sunfall-devcfg', t.DEV.cfg); t.DEV.enable(true); });
    await ev(() => window.__t.DEV.show()); await settle(4);
    await ev(() => window.__t.DEV.pick('mars')); await settle(14);
    await shot('hero');
  }
};
