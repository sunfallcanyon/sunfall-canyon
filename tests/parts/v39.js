// V39: the ending. Home to Earth, the walk through town, and the sun going down from the rim
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-e-${tag}-${n}.png` });
  const st = () => ev(() => {
    const t = window.__t, C = t.CUT, r = (v, n = 1) => +v.toFixed(n), v3 = (v, n = 1) => [r(v.x, n), r(v.y, n), r(v.z, n)];
    const on = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && (e.classList.contains('on') || !e.classList.length); };
    return {
      st: t.state, film: C.film, t: r(C.t, 2), playing: C.playing, card: C.card, mode: t.world.mode, body: t.world.body,
      dusk: r(t.duskNow, 3), sunY: r(t.SUN.y, 3), sunI: r(t.sunLight.intensity, 2), hemi: r(t.hemi.intensity, 2), exp: r(t.renderer.toneMappingExposure, 2),
      fogB: r(t.scene.fog.color.b, 3), uDusk: r(t.skyMat.uniforms.uDusk.value, 3),
      P: v3(t.P.pos), cam: v3(t.camera.position), fov: t.camera.fov, pm: t.pilot.mode,
      astro: t.CUT.astro ? { vis: t.CUT.astro.root.visible, at: v3(t.CUT.astro.root.position, 2) } : null,
      cap: document.getElementById('cineCap').classList.contains('on') ? document.getElementById('cineCap').textContent : '',
      place: document.getElementById('cinePlace').classList.contains('on') ? document.getElementById('cinePlace').textContent : '',
      endCard: on('endCard'), skipBtn: !document.getElementById('cineSkip').hidden, hud: !document.getElementById('hud').hidden,
      chunks: t.chunks.map((c) => c.k).sort((a, b) => a - b).join(','), gen: t.chunks.filter((c) => c.gen).length, hold: t.chunkHold,
      reentry: r(t.reentryT, 2), headHidden: t.headHidden2,
    };
  });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;

  // every shot of the film, from the menu's "Watch the ending"
  if (part === 'SHOTS') {
    await gwait(0.4);
    await ev(() => window.__t.CUT.playEnd());
    await gwait(0.4);
    console.log('start', JSON.stringify(await st()));
    const H = await ev(() => { const h = window.__t.CUT.home, r = (v) => [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)]; return { len: +h.len.toFixed(1), seat: r(h.seat), fwd: r(h.fwd), out: r(h.out), outSZ: h.outSZ.map((v) => +v.toFixed(2)), dArch: +h.dArch.toFixed(1), dBank: +h.dBank.toFixed(1), from: r(h.space.from), to: r(h.space.to) }; });
    console.log('home', JSON.stringify(H));
    const times = (process.env.TIMES || '3,9,13,16.5,18.6,21,26.2,27.2,29.5,33,37.5,42.5,44,47,49.5,53,58,64,70,76,82,86').split(',').map(Number);
    for (const x of times) {
      await ev((x) => { window.__t.CUT.t = x - 0.06; }, x);
      await gwait(+(process.env.SETTLE || 0.35));
      console.log('t', x, JSON.stringify(await st()), 'errs', errs());
      await shot(String(x).replace('.', '_'));
    }
  }

  // the real way in: the last mission done, the film, Skip, the end card, then Keep flying
  if (part === 'FLOW') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('flying', JSON.stringify(await st()));
    await ev(() => { const t = window.__t; t.completeMission(t.MISSIONS.find((m) => m.id === 'lmc')); });
    console.log('lmc done at', Date.now());
    await page.waitForFunction(() => window.__t.CUT.film === 'end' && window.__t.CUT.playing, null, { polling: 250, timeout: 60000 });
    console.log('ending began at', Date.now(), JSON.stringify(await st()));
    await gwait(1.2);
    await shot('flow-1');
    // Skip: straight to the last shot and the card
    if (process.env.TOUCH) await page.tap('#cineSkip'); else await page.click('#cineSkip');
    await gwait(0.3);
    console.log('after skip', JSON.stringify(await st()));
    await page.waitForFunction(() => window.__t.CUT.card, null, { polling: 250, timeout: 120000 });
    await gwait(2.9);
    console.log('card', JSON.stringify(await st()));
    const card = await ev(() => { const e = document.getElementById('endCard'), b = e.getBoundingClientRect(), fly = document.getElementById('endFly').getBoundingClientRect(); return { op: getComputedStyle(e).opacity, w: b.width, h: b.height, fly: [fly.x, fly.y, fly.width, fly.height].map(Math.round), text: e.innerText.replace(/\s+/g, ' ').slice(0, 300), focus: document.activeElement && document.activeElement.id }; });
    console.log('card dom', JSON.stringify(card));
    await shot('flow-2-card');
    // Escape and other keys must not do anything on the card
    await page.keyboard.press('Escape'); await gwait(0.2);
    console.log('after Esc on card', JSON.stringify(await st()));
    if (process.env.TOUCH) await page.tap('#endFly'); else await page.click('#endFly');
    await gwait(0.4);
    console.log('keep flying', JSON.stringify(await st()));
    await gwait(2.5);
    console.log('flying again', JSON.stringify(await st()));
    await shot('flow-3-flying');
    const look = await ev(() => { const t = window.__t; return { sun: [t.SUN.x, t.SUN.y, t.SUN.z].map((v) => +v.toFixed(3)), sun0: [t.SUN0.x, t.SUN0.y, t.SUN0.z].map((v) => +v.toFixed(3)), env: t.scene.environment === t.atmoEnv, bodyCine: document.body.className, town: t.CUT.home.rock && t.CUT.home.rock.parent && t.CUT.home.rock.parent.visible, glow: null }; });
    console.log('restored', JSON.stringify(look));
    // and the menu offers it again after a reload
    await ev(() => window.__t.togglePause()); await page.waitForTimeout(700);   // game time stands still while paused
    console.log('paused', JSON.stringify(await ev(() => ({ st: window.__t.state, pz: !document.getElementById('pauseNote').hidden }))));
    await Promise.all([page.waitForNavigation(), ev(() => document.getElementById('pzMenu').click())]);
    await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
    const menu = await ev(() => { const b = document.getElementById('endWatch'), r = b.getBoundingClientRect(); return { hidden: b.hidden, r: [r.x, r.y, r.width, r.height].map(Math.round) }; });
    console.log('menu endWatch', JSON.stringify(menu));
    await shot('flow-4-menu');
    if (process.env.TOUCH) await page.tap('#endWatch'); else await page.click('#endWatch');
    await gwait(0.6);
    console.log('from the menu', JSON.stringify(await st()));
    // Main menu from the end card
    if (process.env.TOUCH) await page.tap('#cineSkip'); else await page.click('#cineSkip');
    await page.waitForFunction(() => window.__t.CUT.card, null, { polling: 250, timeout: 120000 });
    await gwait(2.9);
    await Promise.all([page.waitForNavigation(), process.env.TOUCH ? page.tap('#endMenu') : page.click('#endMenu')]);
    await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
    console.log('back at the menu', JSON.stringify(await ev(() => ({ st: window.__t.state, endWatch: !document.getElementById('endWatch').hidden }))));
  }
};
