// Version 59: you choose what you say to the townspeople, they answer that, and remember some of it.
//   SAY    everything you can say to everybody has an answer of its own, before you have been to space (SAYB: after that, SAYC: after the ending)
//   KEYS   the box's keys and buttons
//   MIND   what you said comes back in a later talk, once; also after the page was loaded again
//   PLAY   things you say that make something happen: a bet with Cole, new paint from Gus, pie, a rope
//   BOX    the box, their face and the buttons under your thumbs stay clear of each other in a window of any size
// TOUCH=1 does it all with taps instead of keys. FAST=1 NOPICS=1 is the quick way.
module.exports = async (page, { gwait, part }) => {
  const load = async () => { const T = await require('../town.js')(page, { gwait }); return { ...T, ...await T.folk() }; };
  let { ev, shot, check, play, until, pops, done, WHO, CAST, LINES, touch, box, use, choose, reply, off, said, visit, watch } = await load();
  await play();
  // how far you have got: before space, after it, or after the ending
  const chapter = (c) => ev((c) => { const t = window.__t, M = t.MS; if (c !== 'a' && !M.done.includes('earth')) M.done.push('earth'); if (c === 'c') for (const m of t.MISSIONS) if (!M.done.includes(m.id)) M.done.push(m.id); }, c);
  // what you can say to a line, and where it leads
  const says = (w, k) => ((LINES[w].replies || {})[k] || []).map((r, i) => { const [text, to] = Array.isArray(r) ? r : [r, `${k}-${i + 1}`]; return { id: `${k}-${i + 1}`, text, to }; });
  const key = async () => { const s = await said(); return s && s.key; }, shut = async (w) => { await page.keyboard.press('Escape'); if (touch) await off(w); await gwait(0.3); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // on to a certain line of theirs
  const until1 = async (k) => { for (let i = 0; i < 6 && await key() !== k; i++) await choose(1); return await key() === k; };

  if (/^SAY/.test(part)) {
    const ch = { SAY: 'a', SAYB: 'b', SAYC: 'c' }[part], bad = { list: [], you: [], hush: [], wrong: [], left: [], on: [], missed: [] }; let n = 0; await chapter(ch);
    for (const w of WHO) {
      const top = Object.keys(LINES[w].lines).filter((k) => new RegExp(`^${ch}\\d$`).test(k)), todo = new Set(), walk = (k) => { for (const r of says(w, k)) if (r.to[0] !== '!' && !todo.has(r.id)) { todo.add(r.id); walk(r.to); } }; top.forEach(walk); const more = (r) => todo.has(r.id) || (r.to[0] !== '!' && says(w, r.to).some((q) => todo.has(q.id)));
      await visit(w); await use(); let from = await key(), given = [], last = from;   // from: the line you are answering; given: what you have said to it; last: the last piece of news
      for (let i = 0; i < 60 && todo.size; i++) {
        const b = await box(); if (!b) { bad.on.push([w, 'the box is gone', from]); break; }
        const can = says(w, from).filter((r) => !given.includes(r.id) && r.to !== '!paint first'), r = can.find((r) => r.to[0] !== '!' && more(r));
        if (!same(b.say, can.map((r) => r.text))) { (given.length ? bad.left : bad.list).push([w, from, given, b.say]); break; }
        if (!r) { await choose(1); const k = await key(); if (k !== top[(top.indexOf(last) + 1) % top.length]) bad.on.push([w, last, k]); from = last = k; given = []; continue; }
        await reply(can.indexOf(r) + 1); const u = await box(); if (!u || u.you !== `You: ${r.text}`) bad.you.push([w, r.id, u && u.you]); if (!u || u.say.length || u.line) bad.hush.push([w, r.id, u && u.say, u && u.line]);
        await gwait(0.75); const v = await said(), a = await box(); n++; todo.delete(r.id);
        if (!v || v.who !== w || v.key !== r.to || !a || a.line !== LINES[w].lines[r.to] || a.you !== `You: ${r.text}`) bad.wrong.push([w, r.id, r.to, v && v.key, a && a.line]);
        if (says(w, r.to).length) { from = r.to; given = []; } else if (/^[abc]\d$/.test(from)) given.push(r.id); else { from = r.to; given = []; }
      }
      if (todo.size) bad.missed.push([w, ...todo]); if (w === 'nell') await shot(`say-${ch}`); await shut(w);
    }
    check('with every line come the things you can say to it', !bad.list.length, bad.list);
    check('your words show the moment you pick them', !bad.you.length, bad.you); check('and they listen first: for a moment nothing more is said', !bad.hush.length, bad.hush);
    check(`everything you can say has an answer of its own (${n} said)`, n > 30 && !bad.wrong.length, bad.wrong); check('what you have not said yet is still there afterwards', !bad.left.length, bad.left);
    check('and going on leads to the next thing they have to tell', !bad.on.length, bad.on); check('nothing is out of reach', !bad.missed.length, bad.missed);
  }

  if (part === 'KEYS') {
    await visit('boone'); await use(); const b = await box(), R = LINES.boone.replies.a1;
    check('the box has what you can say, and under it what you can do', b && b.say.length === R.length && same(b.keys.slice(0, -1).map((k) => k.replace(/^[E1-6] ?/, '')), [...b.say, 'Go on', 'Wave', 'Give a coin', 'Quick draw']), b && b.keys);
    if (!touch) check('each with the key it is on', b && same(b.keys.slice(0, -1).map((k) => k.slice(0, 1)), [...R.map((_, i) => String(i + 1)), 'E', '4', '5', '6']), b && b.keys);
    // twice in a row is once
    if (!touch) { await page.keyboard.press('Digit1'); await page.keyboard.press('Digit1'); await gwait(1); check('pressed twice in a hurry, it is said once', await key() === 'a1-1' && same((await box()).say, [R[1]]), [await key(), (await box()).say]); await page.keyboard.press('Digit3'); await gwait(0.8); check('a number with nothing beside it does nothing', await key() === 'a1-1' && !!(await box()), await key()); } else { await reply(1); await gwait(0.8); }
    await choose(2); const w = await watch('boone', 1.2); check('waving still works', await key() === 'wave0' && w.mine > 0.9, [await key(), w]); check('and there is nothing to answer to a wave', same((await box()).say, []) && !(await box()).you, await box());
    await ev(() => { window.__t.bank.points = 5; }); await choose(3); check('so does giving a coin', await key() === 'coin0' && await ev(() => window.__t.bank.points) === 4, [await key(), await ev(() => window.__t.bank.points)]); await gwait(1.2);
    await choose(4); check('and what is theirs alone', await key() === 'do0', await key()); await gwait(1); await choose(1); check('and going on', await key() === 'a2' && (await box()).say.length === LINES.boone.replies.a2.length, [await key(), (await box()).say]);
    // cut short: going on, waving or walking off before the answer has come
    await reply(1); await choose(1); await gwait(1); check('go on before they have answered, and it goes on', await key() === 'a3', await key());
    await reply(1); await choose(2); await gwait(1); check('wave before they have answered, and they wave', await key() === 'wave0', await key());
    await choose(1); await reply(1); await shut('boone'); await gwait(1.2); const v = await said(); check('leave before they have answered, and they do not talk to your back', !(await box()) && !(v.who === 'boone' && (/^hail/.test(v.key) || v.key === says('boone', 'a1')[0].to)), [v, await box()]);
    // talk to somebody before they have had time to call hello, and they do not call it after you when you go
    await visit('amos'); await ev(() => { const c = window.__t.CAST.cast.find((q) => q.who === 'amos'); c.away = true; c.hailed = -999; }); await use(); const met = await box(); await shut('amos'); await ev(() => H.meet('amos', 4.2)); let hello = false; for (let i = 0; i < 12; i++) { await gwait(0.5); const v = await said(); hello = hello || (v.who === 'amos' && /^hail/.test(v.key)); }
    check('whoever you have just talked to does not call hello after you', !!met && !hello, [met && met.name, hello]);
    await visit('boone'); await use(); await ev(() => { window.__t.bank.points = 0; }); const det = await ev(() => document.body.classList.contains('det-open')); check('the box never opens anything else', !det);
    // what they look like while they wait for you to say something
    await until1('a2'); await until(() => window.__t.VOICE.level('boone') < 0, 0, 12); await gwait(0.4); const wait = await ev(() => H.man('boone').live.mood); await gwait(5); const later = await ev(() => H.man('boone').live.mood); check('they look at you as if they wanted to know, and then just wait', wait === 'ask' && later === 'warm', [wait, later]);
    if (!touch) { await ev(() => window.__t.togglePause()); const st = await ev(() => window.__t.state); await page.keyboard.press('Digit1'); await ev(() => window.__t.togglePause()); await gwait(1); check('nothing is said while the game is paused', st === 'paused' && await key() !== 'a2-1', [st, await key()]); }
  }

  if (part === 'MIND') {
    const R = LINES.boone.recalls, first = async (w) => { await visit(w); await use(); const k = await key(), b = await box(); return [k, b && b.line, b && b.say]; };
    const again = async () => { await page.reload(); await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); await page.waitForTimeout(300); ({ ev, shot, check, play, until, pops, done, WHO, CAST, LINES, touch, box, use, choose, reply, off, said, visit, watch } = await load()); await play(); };
    check('(the first thing Boone remembers is what you say to a3, and he brings it up once you have been to space)', same(R.m1, ['a3-1', 'bc']), R);
    await visit('boone'); await use(); await until1('a3'); await reply(1); await gwait(1); await shut('boone'); let a = await first('boone'); check('he does not bring it up at once', a[0] !== 'm1', a); await shut('boone');
    await chapter('b'); await ev(() => { window.__t.saveMS ? window.__t.saveMS() : window.__t.store.set('sunfall-missions', { ...(window.__t.store.get('sunfall-missions', null) || {}), done: window.__t.MS.done }); }); await again(); await chapter('b');
    a = await first('boone'); check('but later he does, and the page has been loaded again since', a[0] === 'm1' && a[1] === LINES.boone.lines.m1, a); await choose(1); check('then it goes on as ever', /^b\d$/.test(await key()), await key()); await shut('boone');
    a = await first('boone'); check('he says it once', /^b\d$/.test(a[0]), a); await shut('boone'); await again(); await chapter('b'); a = await first('boone'); check('ever', /^b\d$/.test(a[0]), a); await shut('boone');
    a = await first('nell'); check('and nobody brings up what you never said', /^b\d$/.test(a[0]), a); await shut('nell');
    // what you said before is marked
    await visit('boone'); await use(); const seen = () => ev(() => [...document.querySelectorAll('#talk .tk-say')].filter((x) => x.getClientRects().length).map((x) => x.classList.contains('was'))); await until1('b2'); const s0 = await seen(); await reply(1); await gwait(1); await choose(1); await until1('b2'); const s1 = await seen(); check('what you have said before looks it', !s0.includes(true) && s1[0] === true && !s1.slice(1).includes(true), [s0, s1]); await shut('boone');
    // a riddle to answer. In the same visit it has to be a while ago
    await chapter('c'); await visit('amos'); await use(); await until1('c2'); await reply(3); await gwait(1); check('Amos has a riddle', await key() === 'c2-3' && (await box()).say.length === 3, [await key(), (await box()).say]); await shut('amos'); a = await first('amos'); check('and not another one straight away', a[0] !== 'm2', a); await shut('amos');
    await ev(() => { window.__t.time += 200; }); await gwait(0.3); a = await first('amos'); check('but some time later he has, and you can answer it', a[0] === 'm2' && same(a[2], LINES.amos.replies.m2.map((r) => r)), a); await reply(1); await gwait(1); check('that is the one', await key() === 'm2-1', await key()); await shut('amos');
    // each game has a memory of its own
    await ev(() => { window.__t.store.get('sunfall-town', null); }); const mem = await ev(() => { const t = window.__t; return [t.store.get('sunfall-town', null), t.MODE]; }); check('it is kept with the rest of your game', !!mem[0] && !!mem[0].said && mem[0].said.boone.includes('a3-1') && mem[0].told.boone.includes('m1'), mem);
  }

  if (part === 'PLAY') {
    await chapter('c'); const pts = () => ev(() => window.__t.bank.points), luck = (v) => ev((v) => { window.__luck ||= Math.random; Math.random = v === null ? window.__luck : () => v; }, v);
    // a bet with Cole: heads or tails
    await ev(() => { window.__t.bank.points = 10; }); await visit('cole'); await use(); await until1('c2'); let s = (await box()).say, i = s.findIndex((x) => /^Heads or tails/.test(x)); await reply(i + 1); await gwait(1); check('Cole will bet you a point', await key() === 'c2-2' && same((await box()).say, ['Heads.', 'Tails.']), [await key(), (await box()).say]);
    const bet = async (side, roll) => { const p0 = await pts(), say = (await box()).say, n = say.findIndex((x) => new RegExp(side, 'i').test(x)) + 1; await pops(); await luck(roll); await reply(n); await gwait(0.3); const mid = await pts(); let up = 0; for (let k = 0; k < 5; k++) { await gwait(0.12); up = Math.max(up, await ev(() => { const t = window.__t, c = t.CAST.cast.find((q) => q.who === 'cole'), o = c.has.coin, h = c.p.arms[1].hand, V = t.THREE.Vector3; return o && o.visible ? o.getWorldPosition(new V()).y - h.getWorldPosition(new V()).y : 0; })); } await gwait(2.4); await luck(null); return [await key(), await pts() - p0, mid - p0, +up.toFixed(2), (await pops()).join(' | '), (await box()).say]; };
    const h1 = await bet('heads', 0.2), t1 = await bet('tails', 0.2), h2 = await bet('heads', 0.8), t2 = await bet('tails', 0.8);
    check('it goes up in the air first', h1[2] === 0 && h1[3] > 0.2, h1); check('call it right and you win a point, call it wrong and you lose one', h1[0] === 'won' && h1[1] === 1 && t1[0] === 'lost' && t1[1] === -1 && h2[0] === 'lost' && h2[1] === -1 && t2[0] === 'won' && t2[1] === 1, [h1, t1, h2, t2]);
    check('the screen says which way it fell', /Heads/.test(h1[4]) && /Heads/.test(t1[4]) && /Tails/.test(h2[4]) && /Tails/.test(t2[4]), [h1[4], h2[4]]); check('and you can go again', same(h1[5], ['Again. Heads.', 'Again. Tails.']) && same(t1[5], h1[5]), h1[5]);
    await ev(() => { window.__t.bank.points = 0; }); const none = await bet('heads', 0.8); check('with nothing to lose, you lose nothing', none[0] === 'lost' && none[1] === 0, none);
    const near = [await bet('heads', 0.49), await bet('heads', 0.51)].map((b) => b[0]); check('and it is a fair coin', same(near, ['won', 'lost']), near); await shut('cole');
    // Gus paints the glider
    const paint = () => ev(() => { const t = window.__t, h = (m) => m.color.getHexString(); return { body: h(t.ship.mats.fuselage), tail: h(t.ship.mats.hull), kept: (t.store.get('sunfall-town', null) || {}).paint || 'first' }; }), p0 = await paint();
    await visit('gus'); await use(); await until1('c2'); s = (await box()).say; i = s.indexOf('Could you paint her?'); await reply(i + 1); await gwait(1); s = (await box()).say; check('Gus will paint her, in any color but the one she has', await key() === 'c2-3' && same(s, ['Red.', 'Blue.', 'Gold.']), [await key(), s]);
    await shot('paint-first'); await reply(1); await gwait(0.4); const soon = await paint(); await gwait(4); const red = await paint(); check('it takes him a moment, and then she is red', same(soon, p0) && red.body !== p0.body && red.tail !== p0.tail && red.kept === 'red', [p0, soon, red]); check('and he has something to say about it', await key() === 'paint', await key());
    s = (await box()).say; check('now you can have blue, gold, or the way she was', same(s, ['Blue.', 'Gold.', 'The way she was.']), s); await shot('paint-red'); await reply(1); await gwait(4.4); const blue = await paint(); await shot('paint-blue'); await reply(2); await gwait(4.4); const gold = await paint(); await shot('paint-gold'); check('blue, and gold', new Set([p0.body, red.body, blue.body, gold.body]).size === 4 && gold.kept === 'gold', [blue, gold]);
    const wreck = await ev(() => { const t = window.__t, seen = []; t.scene.traverse((m) => { if (m.isMesh && m.material && /broken-livery/.test(m.material.customProgramCacheKey ? m.material.customProgramCacheKey() : '')) seen.push(m.material.color.getHexString()); }); return [...new Set(seen)]; }); check('her pieces would be that color as well, if it came to that', same(wreck, [gold.body]), wreck);
    await shut('gus'); await page.reload(); await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); await page.waitForTimeout(300); check('she is still gold when you come back another day', same(await paint(), gold), await paint());
    await ev(() => window.__t.switchMode('free')); await page.waitForTimeout(200); check('and white in a game where nobody painted her', (await paint()).body === p0.body, await paint()); await ev(() => window.__t.switchMode('normal')); await page.waitForTimeout(200); check('and gold again in this one', (await paint()).body === gold.body, await paint());
    ({ ev, shot, check, play, until, pops, done, WHO, CAST, LINES, touch, box, use, choose, reply, off, said, visit, watch } = await load()); await play(); await chapter('c'); await visit('gus'); await use(); await until1('c2'); s = (await box()).say; await reply(s.indexOf('Could you paint her?') + 1); await gwait(1); s = (await box()).say; await reply(s.indexOf('The way she was.') + 1); await gwait(4.4); check('and the way she was, if you ask', (await paint()).body === p0.body && (await paint()).kept === 'first', await paint()); await shut('gus');
    // what they do for you anyway, asked for in words
    const does = async (w, line, words) => { await visit(w); await use(); await until1(line); const n = (await box()).say.indexOf(words) + 1; await reply(n); await gwait(0.9); const k = await key(), you = ((await box()) || {}).you; await gwait(4); await shut(w); return [w, k, you]; };
    await ev(() => { window.__t.bank.points = 0; }); const own = [await does('wade', 'c2', 'Rope me, then!'), await does('whitlock', 'c1', 'You can still give me one.'), await does('cole', 'c2', "Let's dance instead.")]; check('ask for the rope, a coin or a dance, and you get it', own.every((o) => o[1] === 'doH' && o[2]), own); check('(and that was a good deal more than a coin)', await pts() >= 1e6, await pts());
    await visit('nell'); await use(); await until1('c2'); await reply((await box()).say.indexOf("What's good today?") + 1); await gwait(1); await reply(1); await gwait(5); check('and pie, by its name', await key() === 'doH' && await ev(() => window.__t.CAST.spring) > 1, [await key(), await ev(() => window.__t.CAST.spring)]);
  }

  if (part === 'BOX') {
    await chapter('c'); const size = page.viewportSize();
    const look = (w) => ev((w) => {
      const t = window.__t, V = t.THREE.Vector3, el = document.getElementById('talk'), r = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; }, B = r(el), meet = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1, name = (e) => e.id || e.className || e.textContent.trim().slice(0, 14);
      const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05, btn = [...el.querySelectorAll('button')].filter(vis);
      const cut = btn.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || [...e.children].filter(vis).some((c) => { const q = r(c), o = r(e); return q.l < o.l - 1 || q.r > o.r + 1 || q.t < o.t - 1 || q.b > o.b + 1; })).map(name);
      const out = [...btn, ...['tkLine', 'tkYou', 'tkName'].map((i) => document.getElementById(i))].filter(vis).filter((e) => { const q = r(e); return q.l < B.l - 1 || q.r > B.r + 1 || q.t < B.t - 1 || q.b > B.b + 1; }).map(name);
      const over = [...document.querySelectorAll('body > button, #stick, #hud button')].filter((e) => vis(e) && !el.contains(e) && meet(r(e), B)).map(name);
      const small = btn.filter((e) => r(e).h < (t.CAST && el.classList.contains('touch') ? 41 : 33) || r(e).w < 41).map((e) => [name(e), Math.round(r(e).h), Math.round(r(e).w)]);
      t.camera.updateMatrixWorld(true); const p = H.man(w), c = r(document.querySelector('canvas')), h = p.skull.localToWorld(new V(0, 0.05, -0.08)), at = (v) => { const q = v.clone().project(t.camera); return [c.l + (q.x + 1) / 2 * c.w, c.t + (1 - q.y) / 2 * c.h]; }, up = at(h.clone().add(new V(0, 0.12, 0))), dn = at(h.clone().add(new V(0, -0.12, 0)));
      const fc = { l: up[0] - (dn[1] - up[1]) * 0.35, r: up[0] + (dn[1] - up[1]) * 0.35, t: up[1], b: dn[1] }, veil = ['objective', 'banner', 'hail', 'prompt'].map((i) => document.getElementById(i)).filter((e) => e && !e.hidden && vis(e) && meet(r(e), fc)).map(name);   // words lying across their face
      // your hands go down when you talk: none of your suit or your tools hangs in the picture with their face
      let mine = 0; const v = new V(); t.RIG.root.updateMatrixWorld(true); t.RIG.root.traverseVisible((o) => { const g = o.isMesh && !o.material.isShaderMaterial && o.geometry.attributes.position; if (!g) return; const st = Math.max(1, Math.floor(g.count / 500)); for (let i = 0; i < g.count; i += st) { v.fromBufferAttribute(g, i).applyMatrix4(o.matrixWorld).project(t.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) mine++; } });
      return { mine, veil, in: B.l >= 0 && B.t >= 0 && B.r <= innerWidth + 1 && B.b <= innerHeight + 1, cut, out, over, small, face: (dn[1] < B.t || up[1] > B.b) && up[1] > 0 && dn[1] < innerHeight, y: +(up[1] / innerHeight).toFixed(3), tall: +(B.h / innerHeight).toFixed(2), say: btn.filter((e) => e.classList.contains('tk-say')).length };
    }, w);
    const ok = (q) => q.in && !q.veil.length && !q.cut.length && !q.out.length && !q.over.length && !q.small.length && q.face, odd = [], bob = [], all = [], hands = [];
    for (const [W, Hh] of touch ? [[1180, 820], [1024, 768], [844, 390], [932, 430], [390, 844], [360, 740], [768, 1024], [667, 375]] : [[1920, 1080], [1280, 720], [960, 540], [640, 380], [560, 900], [2200, 700], [800, 600]]) {
      await page.setViewportSize({ width: W, height: Hh }); await page.waitForTimeout(150); await ev(() => { if (window.__t.state === "paused") window.__t.togglePause(); }); await gwait(0.4); await visit('whitlock'); await use(); await until1('c1'); await gwait(2.6);
      const a = await look('whitlock'); await shot(`box-${W}x${Hh}`); await reply(1); await gwait(0.25); const b = await look('whitlock'); await gwait(2); const c = await look('whitlock'); await shot(`box-${W}x${Hh}-b`); await choose(2); await gwait(1.5); const d = await look('whitlock');
      if (a.say !== 3 || ![a, b, c, d].every(ok)) odd.push([W, Hh, ...[a, b, c, d].filter((q) => !ok(q) || q === a)]); all.push([W, Hh, a.tall]); if (a.mine || c.mine) hands.push([W, Hh, a.mine, c.mine]); if (Math.abs(c.y - a.y) > 0.05) bob.push([W, Hh, a.y, c.y]); await shut('whitlock');
    }
    check('the box is all on the screen, nothing in it cut off or too small to tap, and clear of the buttons and of their face', !odd.length, odd.length ? odd : all);
    check('and your own hands are down, out of the picture', !hands.length, hands);
    check('and their face stays where it was when there is less to say', !bob.length, bob); await page.setViewportSize(size);
    // with a letter in the box there is nothing to answer
    await visit('ida'); await use(); await choose(4); await gwait(1); await choose(4); const l = await box(); await shot('letter'); check('a letter has no answers', !!l && !l.say.length && !l.you && /^From /.test(l.name), l); await choose(1); const n = await box(); check('and going on from it is talking to her again', n.name === CAST.ida[2] && n.say.length > 1, n);
  }
  done();
};
