// V26 checks: the Settings panel (object quality, resolution, aspect ratio)
module.exports = async (page, { info, gwait, part, W, H, logs, approach }) => {
  const shot = (n) => page.screenshot({ path: `shot-s-${n}.png` });
  const ev = (fn, a) => page.evaluate(fn, a);
  const boot = async () => { await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled); await gwait(0.3); };
  const st = () => ev(() => {
    const t = window.__t, c = document.getElementById('c'), r = c.getBoundingClientRect(), g = t.renderer.getContext();
    const sel = (id) => [...document.querySelectorAll(`#${id} .set-c`)].filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.querySelector('b').textContent + '/' + b.querySelector('small').textContent);
    return JSON.stringify({ st: t.state, OQ: t.OQ, NZ: t.NZ, set: localStorage.getItem('sunfall-settings'), try: localStorage.getItem('sunfall-settings-try'),
      canvas: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], buf: [g.drawingBufferWidth, g.drawingBufferHeight], pr: +t.renderPR.toFixed(3), aspect: +t.camera.aspect.toFixed(3),
      samples: t.composer.renderTarget1.samples, px: document.getElementById('c').classList.contains('px'), shadow: t.sunLight.castShadow,
      open: !document.getElementById('settings').hidden, q: sel('setQ'), r: sel('setR'), a: sel('setA'), counts: ['setQ', 'setR', 'setA'].map((id) => document.querySelectorAll(`#${id} .set-c`).length),
      qNote: document.getElementById('setQNote').hidden ? '' : document.getElementById('setQTxt').textContent, rNote: document.getElementById('setRNote').hidden ? '' : document.getElementById('setRNote').textContent,
      info: document.getElementById('setInfo').textContent, warn: document.getElementById('setWarn').hidden ? '' : document.getElementById('setWarn').textContent });
  });
  const clickCard = async (grid, name) => { await ev(([g, n]) => { const b = [...document.querySelectorAll(`#${g} .set-c`)].find((x) => x.querySelector('b').textContent === n); b.click(); }, [grid, name]); await page.waitForTimeout(250); if ((await ev(() => window.__t.state)) === 'paused') await page.waitForTimeout(900); else await gwait(0.2); };

  if (part === 'PANEL') {
    console.log('menu', await st());
    await shot(`menu-${W}`);
    await page.click('#setBtn'); await page.waitForTimeout(500);
    console.log('open', await st());
    await shot(`panel-${W}`);
    await ev(() => { document.querySelector('#settings .set-body').scrollTop = 9999; }); await page.waitForTimeout(200);
    await shot(`panel-bottom-${W}`);
    await ev(() => { document.querySelector('#settings .set-body').scrollTop = 0; });
    for (const r of ['240p', '144p', '720p', '1080p']) { await clickCard('setR', r); console.log(r, await st()); if (r === '240p' || r === '1080p') await shot(`res-${r}`); }
    await clickCard('setA', 'Landscape'); console.log('16:8', await st()); await shot('ar-16-8');
    await clickCard('setA', 'Portrait'); console.log('9:16', await st()); await shot('ar-9-16');
    await clickCard('setA', 'Cinema'); console.log('21:9', await st()); await shot('ar-21-9');
    await clickCard('setR', '4K'); console.log('4K', await st()); await shot('res-4k');
    await clickCard('setR', '5K'); console.log('5K', await st());
    await page.waitForFunction(() => !localStorage.getItem('sunfall-settings-try'), null, { timeout: 300000, polling: 500 });
    console.log('5K trial passed', await st());
    await clickCard('setR', 'Auto'); console.log('auto', await st());
    await page.click('#setClose'); await page.waitForTimeout(300);
    console.log('closed', await st());
    await shot('menu-after');
  }

  if (part === 'QUALITY') {
    await page.click('#setBtn'); await page.waitForTimeout(300);
    await clickCard('setQ', 'Ultra');
    console.log('picked ultra', await st());
    await shot('q-note');
    await Promise.all([page.waitForEvent('load'), ev(() => document.getElementById('setApply').click())]);
    await boot();
    console.log('ultra load', await st());
    await gwait(2); await shot('q-ultra');
    await page.waitForFunction(() => !localStorage.getItem('sunfall-settings-try'), null, { timeout: 120000, polling: 500 });
    console.log('ultra trial passed', await st());
    await page.click('#setBtn'); await page.waitForTimeout(300);
    await clickCard('setQ', 'Micro');
    await Promise.all([page.waitForEvent('load'), ev(() => document.getElementById('setApply').click())]);
    await boot();
    console.log('micro load', await st());
    await gwait(2); await shot('q-micro');
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 3);
    console.log('micro playing', await info());
    await shot('q-micro-play');
  }

  if (part === 'PHONE') {
    await shot(`menu-${W}`);
    await page.click('#setBtn'); await page.waitForTimeout(500);
    await shot(`phone-${W}`);
    await clickCard('setA', 'Widescreen');
    await ev(() => { document.querySelector('#settings .set-body').scrollTop = 9999; }); await page.waitForTimeout(200);
    await shot(`phone-bottom-${W}`);
    console.log('phone', await st(), await ev(() => JSON.stringify({ sw: document.documentElement.scrollWidth, pw: document.getElementById('settings').getBoundingClientRect().width })));
    await page.click('#setClose'); await page.waitForTimeout(400);
    await shot(`phone-closed-${W}`);
  }

  if (part === 'ACT') {
    const btns = () => ev(() => {
      const r = (id) => { const e = document.getElementById(id); if (!e || e.hidden || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
      const a = r('actBtn'), b = r('touchBoost');
      const overlap = a && b ? !(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]) : false;
      return JSON.stringify({ pm: window.__t.pilot.mode, act: a, actTxt: document.getElementById('actTxt').textContent, hold: !document.getElementById('actHold').hidden, boost: b, overlap, prompt: document.getElementById('prompt').hidden ? '' : document.getElementById('promptText').textContent, ob: document.getElementById('obS').textContent });
    });
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 0.2);
    await approach({ h: 3.2, p: -0.035, spd: 34, gear: true });
    await page.waitForFunction(() => window.__t.pilot.mode !== 'air' || window.__t.state !== 'playing', null, { polling: 100 });
    await ev(() => { window.__t.vc.y = 0; });
    await page.waitForFunction(() => window.__t.P.speed < 0.8, null, { polling: 200 });
    await gwait(0.6);
    console.log('stopped in ship', await btns());
    await shot('act-in-ship');
    await ev(() => document.getElementById('actBtn').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await page.waitForFunction(() => window.__t.pilot.mode === 'foot' && window.__t.state === 'playing', null, { polling: 100 });
    await gwait(0.3);
    console.log('got out', await btns());
    await shot('act-on-foot');
    // walk back next to the ship
    await ev(() => { const t = window.__t, P = t.P, f = t.foot; const rt = new t.THREE.Vector3(Math.cos(P.h), 0, Math.sin(P.h)); f.pos.copy(P.pos).addScaledVector(rt, 3); f.pos.y = t.heightAt(f.pos.x, f.pos.z) + 1.65; f.yaw = -P.h - 1.4; });
    await gwait(0.5);
    console.log('next to ship', await btns());
    await shot('act-enter');
    await ev(() => { const t = window.__t, f = t.foot, S = t.site; if (S.mouth) { f.pos.copy(S.mouth); f.pos.y = t.heightAt(f.pos.x, f.pos.z) + 1.65; } });
    await gwait(0.5);
    console.log('at cave', await btns());
    await shot('act-cave');
  }

  if (part === 'WATER') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 0.5);
    const dive = (o) => ev((o) => { const t = window.__t, P = t.P, z = P.pos.z - 30, x = t.pathX(z); P.pos.set(x, o.y, z); P.h = 0; P.p = o.p; P.sy = o.p / 0.55; P.speed = o.spd; t.vc.y = o.stick; t.vc.x = 0; t.prevShipPos.copy(P.pos); window.__log = []; }, o);
    const watch = async (label, secs) => {
      const rows = [];
      for (let i = 0; i < secs * 4; i++) {
        await page.waitForTimeout(50);
        try { await gwait(0.25); } catch (e) { break; }
        rows.push(await ev(() => { const t = window.__t; return `${t.state} y${t.P.pos.y.toFixed(1)} p${t.P.p.toFixed(2)} v${Math.round(t.P.speed)} ${document.getElementById('cause').textContent}`; }));
        if ((await ev(() => window.__t.state)) !== 'playing') break;
      }
      console.log(label, JSON.stringify(rows));
    };
    const row = () => ev(() => { const t = window.__t, c = document.getElementById('sinkChip'); const alive = (q) => { let n = 0, big = 0; for (let i = 0; i < q.life.length; i++) if (q.life[i] > 0) n++; return n; }; return `${t.state} smoke${alive(t.smoke)} sparks${alive(t.sparks)} cam${t.camera.position.y.toFixed(1)} y${t.P.pos.y.toFixed(1)} p${t.P.p.toFixed(2)} v${Math.round(t.P.speed)} chip[${c.hidden ? '' : c.textContent}] ${t.state !== 'playing' ? document.getElementById('cause').textContent : ''}`; });
    // 1: dive in and do nothing: it should float, sink and go under after 5 s
    await dive({ y: 14, p: -0.5, spd: 70, stick: 0.9 });
    await page.waitForFunction(() => window.__t.P.pos.y < 1 || window.__t.state !== 'playing', null, { polling: 50 });
    await ev(() => { window.__t.vc.y = 0; });
    const rows = [];
    for (let i = 0; i < 14; i++) { rows.push(await row()); if (i === 1) await shot('ditch-splash'); if (i === 6) await shot('ditch-sinking'); if ((await ev(() => window.__t.state)) !== 'playing') break; await gwait(0.5); }
    console.log('ditch and sink', JSON.stringify(rows, null, 0));
    await gwait(1.0); await shot('ditch-under');
    // 2: dive in, then boost and pull up: it should get back in the air
    await Promise.all([page.waitForEvent('load'), ev(() => location.reload())]);
    await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 0.5);
    await dive({ y: 14, p: -0.5, spd: 70, stick: 0.9 });
    await page.waitForFunction(() => window.__t.P.pos.y < 1 || window.__t.state !== 'playing', null, { polling: 50 });
    await ev(() => { window.__t.vc.y = 0; });
    await gwait(1.2); console.log('in water', await row());
    await page.keyboard.down('Space'); await ev(() => { window.__t.vc.y = -0.9; });
    const rows2 = [];
    for (let i = 0; i < 10; i++) { await gwait(0.4); rows2.push(await row()); if (i === 1) await shot('ditch-escape'); }
    await page.keyboard.up('Space'); await ev(() => { window.__t.vc.y = 0; });
    console.log('escape', JSON.stringify(rows2));
    await gwait(1); console.log('after escape', await row());
    await shot('ditch-escaped');
  }

  if (part === 'HAZE') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 0.5);
    await ev(() => { const t = window.__t, P = t.P, z = P.pos.z - 30, x = t.pathX(z); P.pos.set(x, 14, z); P.h = 0; P.p = -0.5; P.speed = 70; t.vc.y = 0.9; t.vc.x = 0; t.prevShipPos.copy(P.pos); });
    await page.waitForFunction(() => window.__t.DITCH.on, null, { polling: 50 });
    await ev(() => { window.__t.vc.y = 0; });
    await gwait(3.5);
    await ev(() => { window.__t.timeScaleHold = true; });
    const freeze = () => ev(() => { const t = window.__t; t.state = 'paused'; });
    await freeze(); await page.waitForTimeout(400);
    await shot('haze-all');
    const tog = async (name, fn) => { await ev(fn, true); await page.waitForTimeout(400); await shot('haze-no-' + name); await ev(fn, false); };
    await tog('sparks', (h) => { window.__t.sparks.pts.visible = !h; });
    await tog('smoke', (h) => { window.__t.smoke.pts.visible = !h; });
    await tog('dust', (h) => { window.__t.dust.visible = !h; });
    await tog('trails', (h) => { for (const tr of [window.__t.trailL, window.__t.trailR]) { for (const k in tr) if (tr[k] && tr[k].isObject3D) tr[k].visible = !h; } });
    await tog('ripples', (h) => { for (const r of window.__t.ripples) { (r.m || r.mesh || r).visible = !h; } });
    console.log('haze', await ev(() => JSON.stringify({ cam: window.__t.camera.position.toArray().map((v) => +v.toFixed(1)), y: +window.__t.P.pos.y.toFixed(2), ripples: window.__t.ripples.length, rk: Object.keys(window.__t.ripples[0] || {}) })));
  }

  if (part === 'REVERT') {
    console.log('after a dead trial', await st());
    await shot('revert-menu');
  }

  if (part === 'PAUSE') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 1);
    await ev(() => document.getElementById('menuBtn').click()); await page.waitForTimeout(300);
    console.log('paused', await ev(() => JSON.stringify({ st: window.__t.state, note: getComputedStyle(document.getElementById('pauseNote')).display })));
    await shot('pause');
    await ev(() => document.getElementById('pzSet').click()); await page.waitForTimeout(400);
    console.log('settings from pause', await st(), await ev(() => getComputedStyle(document.getElementById('pauseNote')).display));
    await clickCard('setA', 'Classic');
    await clickCard('setQ', 'High');
    console.log('in run', await st());
    await shot('pause-settings');
    // a tap on the picture must not un-pause while the panel is open
    await page.mouse.click(40, H / 2); await page.waitForTimeout(300);
    console.log('after canvas tap', await ev(() => JSON.stringify({ st: window.__t.state, open: !document.getElementById('settings').hidden, note: getComputedStyle(document.getElementById('pauseNote')).display })));
    if (!(await ev(() => document.getElementById('settings').hidden))) { await page.keyboard.press('KeyP'); await page.waitForTimeout(200); console.log('P ignored?', await ev(() => window.__t.state)); }
    else { await ev(() => document.getElementById('pzSet').click()); await page.waitForTimeout(300); await page.keyboard.press('KeyP'); await page.waitForTimeout(200); console.log('reopened; P ignored?', await ev(() => window.__t.state)); }
    if (!(await ev(() => document.getElementById('settings').hidden))) await ev(() => document.getElementById('setClose').click());
    await page.waitForTimeout(300);
    console.log('closed', await ev(() => JSON.stringify({ st: window.__t.state, note: getComputedStyle(document.getElementById('pauseNote')).display })));
    await ev(() => document.getElementById('pzResume').click());
    await gwait(2);
    console.log('resumed boxed', await info(), await st());
    await shot('play-classic');
  }
};
