// V51: the detector's own screen shows the signal % and is where you choose the mode.
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-v-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  const landOn = (id) => ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
  const getOutFlat = () => ev(() => {
    const t = window.__t, P = t.P, dry = t.TH.liquid === 'none' ? -99 : 1.2;
    let pick = null;
    for (let dz = 30; dz < 3000 && !pick; dz += 7) {
      const z = P.pos.z - dz, cx = t.pathX(z);
      for (let dx = -160; dx <= 160 && !pick; dx += 4) {
        const x = cx + dx, h = t.heightAt(x, z);
        if (h < dry) continue;
        let ok = true;
        for (let a = 0; a <= 24 && ok; a += 4) { const hh = t.heightAt(x, z - a); if (hh < dry || Math.abs(hh - h) > a * 0.12 + 0.3) ok = false; }
        if (ok) pick = { x, z, h };
      }
    }
    if (!pick) return 'no spot';
    P.pos.set(pick.x + 6, pick.h + t.GEAR_H, pick.z + 14); P.h = t.pathHeading(pick.z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
    t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
    t.getOut();
    const f = t.foot; f.pos.set(pick.x, t.footGround(pick.x, pick.z) + 1.65, pick.z); f.yaw = 0; f.pitch = -0.12; f.vy = 0;
    return JSON.stringify({ th: t.TH.id, at: [pick.x, pick.h, pick.z].map((v) => +v.toFixed(1)) });
  });
  const look = (yaw, pitch) => ev(([y, p]) => { const f = window.__t.foot; if (y != null) f.yaw = y; f.pitch = p; }, [yaw, pitch]);
  const hud = () => ev(() => JSON.stringify({ val: document.getElementById('detVal').textContent, mode: document.getElementById('detMode').textContent, sig: +window.__t.foot.sig.toFixed(4), dm: window.__t.foot.detMode, lcd: window.__t.RIG.lcdState ? window.__t.RIG.lcdState() : null }));
  // crop the detector's screen out of the page: project its corners
  const lcdShot = async (n) => {
    const r = await ev(() => { const R = window.__t.RIG; if (!R.lcdPoint) return null; const c = [[0, 0], [512, 0], [0, 368], [512, 368]].map(([u, v]) => R.lcdPoint(u, v)); const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]); return JSON.stringify({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }); });
    if (!r) return;
    const b = JSON.parse(r); if (!b || b.w < 4) return;
    const pad = 10, x = Math.max(0, Math.floor(b.x - pad)), y = Math.max(0, Math.floor(b.y - pad));
    await page.screenshot({ path: `shot-v-${tag}-${n}.png`, clip: { x, y, width: Math.ceil(b.w + pad * 2), height: Math.ceil(b.h + pad * 2) } });
    console.log('lcd box', n, JSON.stringify(b));
  };
  const open = () => ev(() => document.body.classList.contains('det-open'));
  const st = () => ev(() => { const t = window.__t; return JSON.stringify({ open: document.body.classList.contains('det-open'), hud: document.getElementById('detVal').textContent, hudMode: document.getElementById('detMode').textContent, dm: t.foot.detMode, pct: t.foot.pct, key: t.RIG.lcdState().key, insp: t.RIG.lcdState().insp, fov: +t.camera.fov.toFixed(1) }); });
  // where a place in the screen's list shows on the page
  const cellAt = (i) => ev((i) => { const R = window.__t.RIG, [x, y, w, h] = R.cellRect(i); return R.lcdPoint(x + w / 2, y + h / 2); }, i);
  // the % on the HUD against the % drawn on the detector's screen, many times over
  const agree = async (n) => {
    let bad = 0, seen = new Set();
    for (let k = 0; k < n; k++) {
      const r = JSON.parse(await ev(() => { const t = window.__t; return JSON.stringify({ hud: document.getElementById('detVal').textContent, inv: [...document.querySelectorAll('#invList li')].map((l) => l.textContent).find((s) => s.startsWith('Metal detector')) || '', key: t.RIG.lcdState().key }); }));
      const lcdP = r.key.startsWith('r|') ? r.key.split('|')[1] + '%' : null;
      seen.add(r.hud);
      if (lcdP !== r.hud) { bad++; console.log('MISMATCH', JSON.stringify(r)); }
      await page.waitForTimeout(37 + (k * 13) % 50);
    }
    console.log('agree', n, 'bad', bad, 'values', [...seen].join(' '));
  };

  await ev(() => window.__t.playFromMenu()); await gwait(1.5);
  const id = process.env.WORLD || 'earth';
  if (id !== 'earth') { await landOn(id); await gwait(1.2); }
  console.log(id, await getOutFlat());
  await gwait(1.0);

  if (part === 'DET') {
    await look(null, -0.55); await gwait(0.8); console.log('down0', await st()); await shot('det-down0'); await lcdShot('lcd-read0');
    // something buried 15 m ahead: the signal climbs; the HUD and the screen must agree all the way
    await ev(() => { const t = window.__t, f = t.foot; t.site.buried.push({ p: new t.THREE.Vector3(f.pos.x - Math.sin(f.yaw) * 15, f.pos.y - 1.65, f.pos.z - Math.cos(f.yaw) * 15), done: false, __test: true }); });
    await agree(30);
    await gwait(1.0); console.log('near', await st()); await shot('det-down1'); await lcdShot('lcd-read1');
    // R: the detector comes up and its screen lists the modes
    await page.keyboard.press('KeyR'); await gwait(1.0); console.log('menu', await st()); await shot('det-menu'); await lcdShot('lcd-menu');
    // you stand still while it is up: W does not walk, it moves along the list
    const p0 = await ev(() => window.__t.foot.pos.toArray().map((v) => +v.toFixed(3)).join());
    await page.keyboard.down('KeyW'); await gwait(0.5); await page.keyboard.up('KeyW');
    const p1 = await ev(() => window.__t.foot.pos.toArray().map((v) => +v.toFixed(3)).join());
    console.log('walk while open', p0 === p1 ? 'STILL' : `MOVED ${p0} -> ${p1}`);
    // keys: right, down -> Energy (4th), E chooses it
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await gwait(0.2); console.log('moved', await st()); await lcdShot('lcd-menu-cur');
    await page.keyboard.press('KeyE'); await gwait(0.15); console.log('picked', await st()); await lcdShot('lcd-pick');
    await gwait(0.8); console.log('after pick', await st());
    await gwait(0.6); await agree(20); await lcdShot('lcd-read-energy'); await shot('det-read-energy');
    // the mouse: R, then click Ice on the screen
    await page.keyboard.press('KeyR'); await gwait(1.0);
    let c = await cellAt(2); console.log('ice cell at', JSON.stringify(c));
    await page.mouse.move(c[0], c[1]); await gwait(0.1); console.log('hover', await st());
    await page.mouse.click(c[0], c[1]); await gwait(0.9); console.log('clicked ice', await st());
    // a click off the screen puts it down and changes nothing
    await page.keyboard.press('KeyR'); await gwait(1.0); await page.mouse.click(60, 300); await gwait(0.5); console.log('click off', await st());
    // 5 brings it up on Mineral; 5 again chooses it
    await page.keyboard.press('Digit5'); await gwait(1.0); console.log('digit5 open', await st());
    await page.keyboard.press('Digit5'); await gwait(0.9); console.log('digit5 pick', await st());
    // Back: down to the last place and E; the mode stays
    await page.keyboard.press('KeyR'); await gwait(1.0);
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(k);
    await gwait(0.1); console.log('on back', await st()); await page.keyboard.press('KeyE'); await gwait(0.6); console.log('back', await st());
    // Escape puts it down too; and the wheel runs down the list
    await page.keyboard.press('KeyR'); await gwait(0.8); await page.mouse.move(640, 360); await page.mouse.wheel(0, 120); await gwait(0.2); console.log('wheel', await st());
    await page.keyboard.press('Escape'); await gwait(0.6); console.log('esc', await st());
    await ev(() => { const b = window.__t.site.buried; for (let i = b.length - 1; i >= 0; i--) if (b[i].__test) b.splice(i, 1); });
  }
  if (part === 'DETT') {
    // touch: tap the detector panel, then tap a mode on the screen
    await look(null, -0.55); await gwait(0.8);
    const pb = await ev(() => { const r = document.getElementById('detector').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.touchscreen.tap(pb[0], pb[1]); await gwait(1.0); console.log('touch open', await st()); await shot('dett-menu'); await lcdShot('lcd-touch-menu');
    let c = await cellAt(5); await page.touchscreen.tap(c[0], c[1]); await gwait(0.9); console.log('tapped organic', await st());
    await page.touchscreen.tap(pb[0], pb[1]); await gwait(1.0); c = await cellAt(7); await page.touchscreen.tap(c[0], c[1]); await gwait(0.6); console.log('tapped back', await st());
    await page.touchscreen.tap(pb[0], pb[1]); await gwait(1.0); await page.touchscreen.tap(40, 200); await gwait(0.6); console.log('tapped off', await st());
    // looking round by touch still works once it is down
    const y0 = await ev(() => window.__t.foot.yaw);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 900, y: 300 }] });
    for (let k = 1; k <= 5; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 900 + k * 20, y: 300 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const y1 = await ev(() => window.__t.foot.yaw);
    console.log('touch look turns', (y1 - y0).toFixed(3));
  }
  if (part === 'LCDR') {
    // the screen's own picture, straight from its canvas, at full size
    const raw = async (n) => {
      const url = await ev(() => { let img = null; window.__t.RIG.root.traverse((o) => { const m = o.material && o.material.map; if (!img && m && m.image && m.image.width === 512 && m.image.height === 368) img = m.image; }); return img ? img.toDataURL('image/png') : null; });
      if (!url) { console.log('no lcd canvas'); return; }
      require('fs').writeFileSync(`shot-v-${tag}-${n}.png`, Buffer.from(url.split(',')[1], 'base64'));
      console.log('raw', n, await st());
    };
    await look(null, -0.55); await gwait(0.8); await raw('raw-read0');
    await ev(() => { const t = window.__t, f = t.foot; t.site.buried.push({ p: new t.THREE.Vector3(f.pos.x - Math.sin(f.yaw) * 9, f.pos.y - 1.65, f.pos.z - Math.cos(f.yaw) * 9), done: false, __test: true }); });
    await gwait(1.2); await raw('raw-read-mid');
    await ev(() => { const t = window.__t, f = t.foot, b = t.site.buried[t.site.buried.length - 1]; b.p.set(f.pos.x - Math.sin(f.yaw) * 1.5, f.pos.y - 1.65, f.pos.z - Math.cos(f.yaw) * 1.5); });
    await gwait(1.2); await raw('raw-read-hot');
    await page.keyboard.press('Digit4'); await gwait(1.0); await raw('raw-menu4'); await shot('lcdr-menu4');
    await page.keyboard.press('Digit4'); await gwait(0.12); await raw('raw-pick');
    await gwait(1.2); await raw('raw-read-energy');
    await ev(() => { const b = window.__t.site.buried; for (let i = b.length - 1; i >= 0; i--) if (b[i].__test) b.splice(i, 1); });
  }
  if (part === 'HOLDE') {
    // next to something to dig up: the prompt hides while the detector is raised, and the E that chooses a mode does not dig
    const ps = () => ev(() => { const t = window.__t, b = t.site.buried.find((x) => x.__test); return JSON.stringify({ open: document.body.classList.contains('det-open'), prompt: document.getElementById('prompt').hidden ? '' : document.getElementById('promptText').textContent, hold: +t.foot.hold.toFixed(2), holdKey: t.foot.holdKey, dug: b ? b.done : null, y: +t.foot.pos.y.toFixed(3), vy: +t.foot.vy.toFixed(2), dm: t.foot.detMode }); });
    await look(null, -0.55); await gwait(0.6);
    await ev(() => { const t = window.__t, f = t.foot; t.site.buried.push({ i: 990, amt: 0.1, p: new t.THREE.Vector3(f.pos.x - Math.sin(f.yaw) * 1.2, f.pos.y - 1.65, f.pos.z - Math.cos(f.yaw) * 1.2), done: false, __test: true }); });
    await gwait(0.4); console.log('near', await ps());
    await page.keyboard.press('KeyR'); await gwait(0.9); console.log('raised', await ps()); await shot('holde-raised');
    await page.keyboard.press('ArrowRight'); await page.keyboard.down('KeyE'); await gwait(0.25); console.log('E down (picked)', await ps());
    await gwait(1.6); console.log('E still held 1.85 s', await ps());
    await page.keyboard.up('KeyE'); await gwait(0.2);
    await page.keyboard.down('KeyE'); await gwait(0.6); console.log('fresh E held 0.6 s', await ps()); await page.keyboard.up('KeyE'); await gwait(0.2); console.log('let go', await ps());
    // Space chooses too, and does not jump once the detector goes down
    await page.keyboard.press('KeyR'); await gwait(0.9);
    const y0 = await ev(() => window.__t.foot.pos.y);
    await page.keyboard.down('Space'); await gwait(1.2); const r = JSON.parse(await ps()); await page.keyboard.up('Space');
    console.log('Space held through the pick', JSON.stringify(r), 'rise', (r.y - y0).toFixed(3));
    await gwait(0.3); await page.keyboard.down('Space'); await gwait(0.25); const y2 = await ev(() => window.__t.foot.pos.y); await page.keyboard.up('Space'); console.log('fresh Space jumps', (y2 - y0).toFixed(3));
    await ev(() => { const b = window.__t.site.buried; for (let i = b.length - 1; i >= 0; i--) if (b[i].__test) b.splice(i, 1); });
  }
  if (part === 'DETB') {
    await look(null, -0.55); await gwait(0.8); await shot('det-down'); console.log('down', await hud());
    await page.keyboard.press('KeyR'); await gwait(0.9); await shot('det-menu'); console.log('menu', await hud());
    await page.keyboard.press('Escape'); await gwait(0.5);
  }
  console.log('errs', errs());
};
