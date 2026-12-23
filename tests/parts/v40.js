// V40: the admin panel's Cutscenes buttons, tapped for real, from everywhere you can be in the game
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-a-${tag}-${n}.png` });
  const touch = !!process.env.TOUCH;
  const tap = (sel) => (touch ? page.tap(sel) : page.click(sel));
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  const st = () => ev(() => {
    const t = window.__t, C = t.CUT, r = (v, n = 1) => +v.toFixed(n);
    const vis = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return false; const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
    return {
      st: t.state, film: C.film, t: r(C.t, 2), playing: C.playing, card: C.card, mode: t.world.mode, body: t.world.body, region: t.world.region, th: t.TH.id,
      pm: t.pilot.mode, big: t.BIG.mode, camK: r(t.BIG.camK, 2), glider: t.ship.root.visible, cls: document.body.className,
      hud: vis('hud'), skip: vis('cineSkip'), station: vis('station'), pause: vis('pauseNote'), admin: vis('admin'), adminBtn: vis('adminBtn'), title: vis('title'), over: vis('over'), nav: vis('nav'),
      ladder: C.ladder ? { rx: r(C.ladder.rotation.x, 2), rz: r(C.ladder.rotation.z, 2), ord: C.ladder.rotation.order } : null, rock: C.home.rock ? C.home.rock.visible : null,
      snd: t.Sound.ctx ? t.Sound.ctx.state : 'none', lock: !!document.pointerLockElement, habOn: t.HAB.on,
    };
  });
  const openAdmin = async () => { await tap('#adminBtn'); await page.waitForFunction(() => !document.getElementById('admin').hidden, null, { timeout: 30000 }); };
  const film = async (which) => { await openAdmin(); await tap(`#admFilms button:nth-child(${which === 'end' ? 2 : 1})`); };
  const waitFilm = (f) => page.waitForFunction((f) => window.__t.CUT.playing && window.__t.CUT.film === f && window.__t.state === 'cutscene', f, { polling: 200, timeout: 180000 });
  const skipToPlay = async () => { await tap('#cineSkip'); await page.waitForFunction(() => window.__t.state === 'playing', null, { polling: 250, timeout: 120000 }); };
  const endToPlay = async () => {
    await tap('#cineSkip');
    await page.waitForFunction(() => window.__t.CUT.card, null, { polling: 250, timeout: 180000 });
    await gwait(2.9);   // the card's buttons fade in
    await tap('#endFly');
    await page.waitForFunction(() => window.__t.state === 'playing', null, { polling: 250, timeout: 60000 });
  };
  const log = async (label) => console.log(label, JSON.stringify(await st()), 'errs', errs());

  // the panel as it looks on an iPad, for showing where the buttons are
  if (part === 'PANEL') {
    await gwait(0.3);
    await openAdmin();
    await page.waitForTimeout(900);   // the panel slides in
    const r = await ev(() => { const s = document.getElementById('admFilms').closest('section').getBoundingClientRect(), p = document.getElementById('admin').getBoundingClientRect(); return { sec: [s.x, s.y, s.width, s.height].map(Math.round), panel: [p.x, p.y, p.width, p.height].map(Math.round) }; });
    console.log('cutscenes section', JSON.stringify(r));
    await shot('panel');
  }

  // in orbit by the admin buttons, flying the carrier: Up to orbit stays up, and both films start from there
  if (part === 'SPACE') {
    await gwait(0.5);
    await openAdmin();
    await tap('#admShips button:nth-child(3)');   // the carrier
    await page.waitForTimeout(300);
    await tap('#admTravel2 button:nth-child(1)');   // Up to orbit (from the menu: it starts a flight first)
    await gwait(0.5);
    await log('just up');
    await gwait(3.0);
    await log('still up after 3 s');
    await shot('s1-carrier');
    await film('end'); await waitFilm('end'); await gwait(1.0);
    await log('ending from the carrier');
    await shot('s2-end-carrier');
    await ev(() => { window.__t.CUT.t = 4.0; }); await gwait(0.4);
    await log('ending shot A later');
    await shot('s3-end-carrier-later');
    await endToPlay(); await gwait(0.6);
    await log('after the ending');
    // up again, low in the canyon: it has to stay up this time too
    await openAdmin(); await tap('#admTravel2 button:nth-child(1)');
    await gwait(3.0);
    await log('up again after 3 s');
    await film('open'); await waitFilm('open'); await gwait(1.0);
    await log('opening from orbit');
    await shot('s4-open-orbit');
    await ev(() => { window.__t.CUT.t = 26.6; }); await gwait(0.4);
    await shot('s5-open-orbit-airfield');
    await skipToPlay(); await gwait(1.0);
    await log('flying after');
    await shot('s6-after');
  }

  // the refusal while the wreck settles: the popup, caught as it appears
  if (part === 'DYING') {
    await gwait(0.4);
    await ev(() => window.__t.playFromMenu()); await gwait(1.0);
    await ev(() => {
      window.__pops = [];
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__pops.push(n.textContent); }).observe(document.getElementById('popups'), { childList: true });
      window.__t.crash('test');
    });
    await gwait(0.1);
    await film('end'); await page.waitForTimeout(400);
    console.log('while dying', JSON.stringify(await st()), 'popups', JSON.stringify(await ev(() => window.__pops)));
    await page.waitForFunction(() => window.__t.state === 'over', null, { polling: 250, timeout: 120000 });
    await film('end'); await waitFilm('end'); await gwait(0.6);
    await log('ending from game over');
    await endToPlay(); await gwait(0.5);
    await log('flying after');
  }

  if (part === 'ADMIN') {
    // 1. the panel at the menu, and where the two buttons sit
    await gwait(0.5);
    await openAdmin();
    const btns = await ev(() => [...document.querySelectorAll('#admFilms button')].map((b) => { const r = b.getBoundingClientRect(); return { txt: b.textContent, r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
    console.log('buttons', JSON.stringify(btns));
    await shot('1-panel');
    // 2. the opening, from the menu
    await tap('#admFilms button:nth-child(1)');
    await waitFilm('open'); await gwait(1.0);
    await log('opening from the menu');
    await shot('2-open-menu');
    await skipToPlay(); await gwait(0.8);
    await log('after the opening');
    // 3. the ending, in the middle of a flight (the panel pauses the game first)
    await film('end'); await waitFilm('end'); await gwait(1.0);
    await log('ending mid-flight');
    await shot('3-end-midflight');
    await endToPlay(); await gwait(0.8);
    await log('after the ending');
    // 4. the opening again after the ending: the ladder stands by the glider again, and the ending's rock is gone
    await film('open'); await waitFilm('open');
    await log('opening after the ending');
    await ev(() => { window.__t.CUT.t = 30.9; }); await gwait(0.4);
    await log('ladder shot');
    await shot('4-ladder');
    await skipToPlay(); await gwait(0.5);
    // 5. flying the carrier in space: the ending is still the glider's
    await ev(() => { const t = window.__t; t.BIG.setClass(3); t.enterSpace(); });
    await gwait(2.5);
    await log('carrier in space');
    await film('end'); await waitFilm('end'); await gwait(1.0);
    await log('ending from the carrier');
    await shot('5-end-carrier');
    await endToPlay(); await gwait(0.6);
    await log('after');
    // 6. the opening from space
    await ev(() => window.__t.enterSpace()); await gwait(1.5);
    await log('space again');
    await film('open'); await waitFilm('open'); await gwait(1.0);
    await log('opening from space');
    await shot('6-open-space');
    await skipToPlay(); await gwait(0.5);
    await log('after');
    // 7. from Mars, by the Travel buttons; with slow motion on, the film still runs at its own pace
    await openAdmin(); await tap('#admTravel button:nth-child(3)');
    await gwait(2.0);
    await log('on mars');
    await ev(() => { window.__t.admin.slow = true; });
    await film('open'); await waitFilm('open'); await gwait(0.6);
    await log('opening from mars');
    const pace = await ev(() => new Promise((res) => {
      const C = window.__t.CUT; let t0 = 0, acc = 0, last = 0, n = 0;
      const step = (now) => { acc += Math.min((now - last) / 1000, 1 / 20); last = now; if (++n < 30) requestAnimationFrame(step); else res({ film: +(C.t - t0).toFixed(3), clock: +acc.toFixed(3) }); };
      requestAnimationFrame((now) => { last = now; t0 = C.t; requestAnimationFrame(step); });
    }));
    console.log('pace with slow motion on', JSON.stringify(pace));
    await ev(() => { window.__t.CUT.t = 2.5; }); await gwait(0.4);
    await shot('7-open-mars');
    await ev(() => { window.__t.admin.slow = false; });
    await skipToPlay(); await gwait(0.5);
    // 8. docked: through the hangar, and a try in the middle of docking
    await openAdmin(); await tap('#admTravel2 button:nth-child(2)');
    await page.waitForFunction(() => window.__t.state === 'station', null, { polling: 250, timeout: 120000 });
    await gwait(1.0);
    await log('docked');
    await film('end'); await waitFilm('end'); await gwait(0.8);
    await log('ending from the hangar');
    await shot('8-end-station');
    await endToPlay(); await gwait(0.5);
    await log('after');
    // 9. a crash: while the wreck settles it asks you to wait; from the game-over screen it plays
    await ev(() => window.__t.crash('test'));
    await gwait(0.3);
    await film('open'); await gwait(0.4);
    const pops = await ev(() => [...document.querySelectorAll('#popups .pop')].map((p) => p.textContent));
    console.log('while dying', JSON.stringify(await st()), 'popups', JSON.stringify(pops));
    await page.waitForFunction(() => window.__t.state === 'over', null, { polling: 250, timeout: 120000 });
    await film('open'); await waitFilm('open'); await gwait(0.6);
    await log('opening from game over');
    await skipToPlay(); await gwait(0.6);
    await log('flying after');
    await shot('9-after');
  }
};
