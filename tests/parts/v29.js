// V29 checks: random in-flight failures
module.exports = async (page, { info, gwait, part, W, H, logs }) => {
  const shot = (n) => page.screenshot({ path: `shot-f-${n}.png` });
  const ev = (fn, a) => page.evaluate(fn, a);
  const st = () => ev(() => {
    const t = window.__t, d = t.FAIL.dbg(), S = d.S, PZ = d.PZ, E = t.EMG, $ = (id) => document.getElementById(id);
    return JSON.stringify({ st: t.state, pm: t.pilot.mode, kind: S.kind, doom: +S.doom.toFixed(1), eng: !S.engineOut, fuel: +S.fuel.toFixed(2), o2: +S.o2.toFixed(1), limit: +S.limit.toFixed(1),
      y: +t.P.pos.y.toFixed(1), spd: Math.round(t.P.speed), p: +t.P.p.toFixed(2), ts: 0,
      chip: $('failChip').hidden ? '' : $('failChip').textContent, mark: $('failMark').hidden ? '' : $('fmTxt').textContent + ($('failMark').classList.contains('off') ? ' (edge)' : ''),
      ob: $('objective').hidden ? '' : $('obT').textContent + ' | ' + $('obS').textContent, hyp: $('hypoxia').hidden ? 0 : +$('hypoxia').style.opacity,
      puzzle: PZ.open ? `${PZ.done}/${PZ.n} ${PZ.t.toFixed(1)}s` : '', panel: !$('wires').hidden,
      stn: d.STN.on ? `${d.STN.kind} d=${Math.round(d.STN.g.position.distanceTo(t.P.pos))}` : '', emg: E ? `z=${Math.round(E.z)} dz=${Math.round(E.z - t.P.pos.z)} padY=${E.padY.toFixed(1)}` : '',
      dmg: JSON.stringify(t.AF.dmg), cause: $('cause').textContent, score: t.run.score });
  });
  const play = async () => {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'playing' && window.__t.run.elapsed > 0.8);
  };
  // fly level along the canyon at a safe height, hands off
  const cruise = (y = 40) => ev((yy) => { const t = window.__t, P = t.P; P.pos.y = yy; P.p = 0; P.sy = 0; t.vc.x = 0; t.vc.y = 0; t.prevShipPos.copy(P.pos); }, y);
  const force = (k) => ev((kk) => window.__t.FAIL.force(kk), k);
  // put the glider a little way short of the station ring, aimed through it
  const toStation = () => ev(() => {
    const t = window.__t, g = t.FAIL.dbg().STN.g, P = t.P, h = t.pathHeading(g.position.z), dir = -Math.cos(P.h) <= 0 ? -1 : 1;
    const back = 40;
    P.pos.set(g.position.x - Math.sin(h) * back * -dir * -1, g.position.y, g.position.z - dir * back);
    P.pos.x = t.pathX(P.pos.z); P.h = dir < 0 ? h : h + Math.PI; P.p = 0; P.sy = 0; P.bank = 0; P.sx = 0; t.vc.x = 0; t.vc.y = 0;
    t.prevShipPos.copy(P.pos); t.camera.position.set(P.pos.x - Math.sin(P.h) * 16, P.pos.y + 5, P.pos.z + Math.cos(P.h) * 16); t.lookSmooth.copy(P.pos);
  });
  // drag wire i (left) to its matching plug (right)
  const wire = async (i, wrong = false) => {
    const pts = await ev(([ii, wr]) => {
      const t = window.__t, PZ = t.FAIL.dbg().PZ, svg = document.getElementById('wSvg'), m = svg.getScreenCTM();
      const l = PZ.left[ii], r = wr ? PZ.right.find((x) => x.i !== l.i && !x.done) : PZ.right.find((x) => x.i === l.i);
      const P = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(m); return [q.x, q.y]; };
      return [P(66, l.y), P(334, r.y)];
    }, [i, wrong]);
    await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
    for (let k = 1; k <= 6; k++) await page.mouse.move(pts[0][0] + (pts[1][0] - pts[0][0]) * k / 6, pts[0][1] + (pts[1][1] - pts[0][1]) * k / 6);
    await page.mouse.up();
  };

  if (part === 'FUEL') {
    await play(); await cruise();
    await force('fuel'); await page.waitForTimeout(300);
    console.log('leak', await st());
    await gwait(1.5); await shot('fuel-start');
    await gwait(2.0);
    console.log('leaking', await st());
    await shot('fuel-leaking');
    // run dry: the engine dies and it glides down
    await ev(() => { window.__t.FAIL.dbg().S.fuel = 0.002; });
    await gwait(0.4);
    const a = await st();
    await gwait(3);
    console.log('dry', a, await st());
    await shot('fuel-dry');
    // through the ring
    await toStation(); await page.waitForTimeout(100);
    await shot('fuel-approach');
    await gwait(1.2);
    console.log('refuelled', await st());
    await gwait(0.8); await shot('fuel-done');
  }

  if (part === 'OXYGEN') {
    await play(); await cruise();
    await force('oxygen'); await gwait(1);
    console.log('o2', await st());
    await shot('o2-start');
    await ev(() => { window.__t.FAIL.dbg().S.o2 = 12; }); await gwait(0.5);
    console.log('o2 low', await st()); await shot('o2-low');
    await ev(() => { window.__t.FAIL.dbg().S.o2 = 0.3; }); await gwait(1);
    console.log('passed out', await st()); await shot('o2-out');
    await page.waitForFunction(() => window.__t.state !== 'playing', null, { timeout: 120000, polling: 200 });
    await gwait(1);
    console.log('end', await st()); await shot('o2-end');
  }

  if (part === 'CONTROL') {
    await play(); await cruise();
    await force('control'); await ev(() => { const PZ = window.__t.FAIL.dbg().PZ; PZ.t = PZ.max = 9999; }); await page.waitForTimeout(600);
    console.log('control', await st());
    await shot('control-panel');
    await wire(0, true); await page.waitForTimeout(200);
    console.log('wrong', await st());
    const n = await ev(() => window.__t.FAIL.dbg().PZ.n);
    for (let i = 0; i < n; i++) { await wire(i); await page.waitForTimeout(150); if (i === 1) await shot('control-half'); }
    await page.waitForTimeout(200);
    console.log('solved', await st());
    await page.waitForTimeout(700); await shot('control-solved');
    // flaps: let the clock run out
    await cruise(60);
    await force('flaps'); await page.waitForTimeout(500);
    console.log('flaps', await st()); await shot('flaps-panel');
    await ev(() => { window.__t.FAIL.dbg().PZ.t = 3; });
    await page.waitForFunction(() => !window.__t.FAIL.dbg().PZ.open, null, { timeout: 40000, polling: 250 });
    console.log('timeout', await st());
    await gwait(0.6); await shot('flaps-doom');
    await page.waitForFunction(() => window.__t.state !== 'playing', null, { timeout: 120000, polling: 200 });
    console.log('end', await st());
  }

  if (part === 'WING') {
    await play(); await cruise(45);
    await force('wing');
    await ev(() => { const t = window.__t; t.vc.x = 0.05 + 0.95 * (-t.AF.aero.rollBias * 0.28); });   // a pilot holding against the roll
    await gwait(1.2);
    console.log('wing', await st());
    await shot('wing-start');
    console.log('aero', await ev(() => JSON.stringify(window.__t.AF.aero, (k, v) => (k === 'smoke' ? undefined : typeof v === 'number' ? +v.toFixed(3) : v))));
    await gwait(2); console.log('wing 3s', await st());
    await gwait(3); console.log('wing 6s', await st());
    // set up on short final to the emergency strip, gear and flaps down
    await ev(() => {
      const t = window.__t, E = t.EMG, P = t.P, dir = -Math.cos(P.h) <= 0 ? -1 : 1, z = E.z - dir * (E.len * 0.5 - 40), x = t.pathX(z) + E.side * E.off;
      P.pos.set(x, E.padY + 5, z); P.h = dir < 0 ? t.pathHeading(z) : t.pathHeading(z) + Math.PI; P.p = -0.05; P.sy = -0.05; P.speed = 50; P.bank = 0; P.sx = 0;
      t.vc.x = 0; t.vc.y = 0.05;
      t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.flaps = true; t.pilot.flapT = 1; t.pilot.throttle = 0;
      t.prevShipPos.copy(P.pos); t.camera.position.set(x - Math.sin(P.h) * 16, P.pos.y + 6, z + Math.cos(P.h) * 16); t.lookSmooth.copy(P.pos);
    });
    await page.waitForTimeout(150); await shot('wing-final');
    await page.waitForFunction(() => window.__t.pilot.mode !== 'air' || window.__t.state !== 'playing', null, { timeout: 60000, polling: 100 });
    console.log('touchdown', await st());
    await gwait(2.5);
    console.log('rolled', await st()); await shot('wing-landed');
    await ev(() => { window.__t.camera.position.y += 30; });
    await page.waitForTimeout(400); await shot('wing-strip');
  }

  if (part === 'TAIL') {
    await play(); await cruise(45);
    await force('tail'); await gwait(1.5);
    console.log('tail', await st()); await shot('tail-start');
    await ev(() => { window.__t.FAIL.dbg().S.limit = 0.3; }); await gwait(1);
    console.log('tail gone', await st());
    await page.waitForFunction(() => window.__t.state !== 'playing', null, { timeout: 120000, polling: 200 });
    console.log('end', await st());
  }

  if (part === 'PTOUCH') {
    // touch: tap a wire, then tap its plug
    await play(); await cruise();
    await force('control'); await ev(() => { const PZ = window.__t.FAIL.dbg().PZ; PZ.t = PZ.max = 9999; }); await page.waitForTimeout(500);
    await ev(() => { const PZ = window.__t.FAIL.dbg().PZ; PZ.t = 14.2; PZ.max = 20; });
    await page.waitForTimeout(300); await shot(`touch-panel-${W}`);
    const n = await ev(() => window.__t.FAIL.dbg().PZ.n);
    await ev(() => { const PZ = window.__t.FAIL.dbg().PZ; PZ.t = PZ.max = 9999; });
    for (let i = 0; i < n; i++) {
      const pts = await ev((ii) => {
        const PZ = window.__t.FAIL.dbg().PZ, svg = document.getElementById('wSvg'), m = svg.getScreenCTM(), l = PZ.left[ii], r = PZ.right.find((x) => x.i === l.i);
        const P = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(m); return [q.x, q.y]; };
        return [P(40, l.y + 8), P(360, r.y - 8)];
      }, i);
      await page.touchscreen.tap(pts[0][0], pts[0][1]); await page.waitForTimeout(120);
      await page.touchscreen.tap(pts[1][0], pts[1][1]); await page.waitForTimeout(120);
    }
    console.log('touch solved', await st());
  }

  if (part === 'ADMIN') {
    await play(); await cruise();
    await page.keyboard.press('Backquote'); await page.waitForTimeout(500);
    const has = await ev(() => [...document.querySelectorAll('#admFail button')].map((b) => b.textContent));
    console.log('admin buttons', JSON.stringify(has));
    await ev(() => document.getElementById('admFail').scrollIntoView()); await page.waitForTimeout(200);
    await shot('admin-fail');
    await ev(() => [...document.querySelectorAll('#admFail button')].find((b) => b.textContent === 'No oxygen').click());
    await page.waitForTimeout(800);
    console.log('after click', await st());
  }

  if (part === 'DICE') {
    // with the dice loaded, failures only come in the modes that should have them
    await play(); await cruise(); await gwait(2);
    await ev(() => { window.__t.run.elapsed = 20; });
    const roll = async (v) => {
      console.log('pre', await ev(() => { const t = window.__t, d = t.FAIL.dbg(); return JSON.stringify({ acc: d.S.acc, kind: d.S.kind, st: t.state, pm: t.pilot.mode, el: t.run.elapsed, uw: t.UW.on, di: t.DITCH.on, intact: t.ship.intact, mode: t.world.mode, y: t.P.pos.y }); }));
      await ev((vv) => { window.__realRandom = Math.random; Math.random = () => vv; }, v);
      await gwait(1.3);
      await ev(() => { Math.random = window.__realRandom; });
      const k = await ev(() => window.__t.FAIL.dbg().S.kind);
      await ev(() => window.__t.FAIL.reset(true));
      return k;
    };
    console.log('mode', await ev(() => window.__t.MODE), 'r=0.0004 ->', await roll(0.0004), '| r=0.0007 ->', await roll(0.0007), '| r=0.002 ->', await roll(0.002));
  }
};
