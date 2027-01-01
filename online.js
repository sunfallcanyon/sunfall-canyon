// The online side of the game, on the public site only. The game itself knows nothing about it.
// The first part asks the server things; the front page (index.html) and the owner's panel (admin.html) use it too. When the
// game is unlocked, the front page adds this file to it with data-game, and the second part starts: the Early Beta label, the
// suggestion box, messages from the owner, and being sent out.
(() => {
  const SERVER = 'https://game.sunfallcanyon.workers.dev';   // the address of the server: see server/README.md
  const here = document.currentScript.dataset;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, keep = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* no storage: it lasts until the page is closed */ } };

  // one question to the server. The answer has .error if it is a no: 'net' if the server cannot be reached
  async function ask(what, q = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try { return await (await fetch(`${SERVER}/${what}`, { method: 'POST', body: JSON.stringify(q), signal: stop.signal })).json(); } catch (e) { return { error: 'net' }; } finally { clearTimeout(t); }
  }
  // who this device is: the owner, if signed in to the panel here (door-admin), or else a player the server knows (door-me)
  const token = () => (read('door-admin') || read('door-me') || {}).token || '';
  async function hello(q) {
    const t = token(); if (!t) return { error: 'who' }; const a = await ask('hello', { ...q, token: t }); if (a.error !== 'who') return a;
    keep(t[0] === 'a' ? 'door-admin' : 'door-me', null); return hello(q);   // the server does not know this one any more
  }
  const device = (() => {
    const u = navigator.userAgent, is = (r) => r.test(u);
    return is(/iPad/) || (is(/Macintosh/) && navigator.maxTouchPoints > 1) ? 'iPad' : is(/iPhone/) ? 'iPhone' : is(/Android/) ? (is(/Mobile/) ? 'Android phone' : 'Android tablet') : is(/CrOS/) ? 'Chromebook' : is(/Windows/) ? 'Windows PC' : is(/Macintosh/) ? 'Mac' : is(/Linux/) ? 'Linux PC' : 'Computer';
  })();
  const minutes = (s) => (s > 90 ? `${Math.ceil(s / 60)} minutes` : 'a minute');
  window.Online = { ask, hello, token, read, keep, device, minutes };
  if (here.game === undefined) return;

  // ================================================================ in the game
  const $ = (id) => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  // the game listens to the whole window: what happens on these parts stays here
  const own = (e) => { for (const ev of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu']) e.addEventListener(ev, (x) => x.stopPropagation(), { passive: true }); return e; };
  document.head.append(...[{ rel: 'icon', href: 'favicon.ico', sizes: '32x32' }, { rel: 'icon', href: 'icon.svg', type: 'image/svg+xml' }, { rel: 'apple-touch-icon', href: 'apple-touch-icon.png' }].map((l) => make('link', l)));   // (as on the front page, which is gone now)
  document.head.append(make('style', { textContent: `
    .on-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
    .on-beta { padding: 5px 7px 4px 8px; background: var(--teal); color: var(--night); font: 700 10px/1 var(--f-mono); letter-spacing: 0.16em; text-transform: uppercase; }
    a.ghost-b { box-sizing: border-box; text-decoration: none; }
    .on-who b { color: var(--on-role, var(--ink)); font-weight: 700; }
    #onNews { position: fixed; z-index: 44; top: calc(env(safe-area-inset-top, 0px) + 14px); left: var(--cx, 50%); box-sizing: border-box; width: min(480px, calc(var(--sw, 100vw) - 32px)); transform: translateX(-50%); display: flex; align-items: flex-end; gap: 16px; padding: 14px 16px 15px 18px; background: #21121a; border: 1px solid rgba(255, 180, 71, 0.6); box-shadow: 0 18px 60px rgba(8, 2, 6, 0.55); animation: onDrop 0.4s cubic-bezier(.2, .8, .2, 1); }
    #onNews[hidden] { display: none; }
    body.cine #onNews { visibility: hidden; }
    @keyframes onDrop { from { opacity: 0; transform: translate(-50%, -18px); } }
    #onNews > div { flex: 1; min-width: 0; }
    #onNews .on-text { margin: 7px 0 0; max-height: 40vh; overflow-y: auto; font: 600 16px/1.45 var(--f-body); }
    #onNews button, #onNews a { flex: none; min-height: 40px; }
    .on-text { white-space: pre-line; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    dialog.on { box-sizing: border-box; left: env(safe-area-inset-left, 0px); right: env(safe-area-inset-right, 0px); width: min(580px, calc(100vw - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))); max-width: none; max-height: calc(100dvh - 32px); margin: auto; padding: 26px 28px 28px; overflow-y: auto; overscroll-behavior: contain; border: 1px solid var(--faint); background: #21121a; color: var(--ink); font: 500 16px/1.5 var(--f-body); }
    dialog.on::backdrop { background: rgba(12, 5, 10, 0.74); }
    @media (pointer: coarse) { #onBox { margin-top: calc(env(safe-area-inset-top, 0px) + 16px); } }
    dialog.on h2 { margin: 0 44px 0 0; font: 800 26px/1.05 var(--f-display); letter-spacing: -0.02em; }
    dialog.on p { margin: 10px 0 0; }
    dialog.on [hidden] { display: none; }
    .on-x { position: absolute; top: 14px; right: 14px; width: 44px; height: 44px; border: 0; background: none; color: var(--dim); font: 400 28px/1 var(--f-body); }
    .on-x:hover { color: var(--ink); }
    #onBox label { display: block; margin: 20px 0 8px; font-weight: 700; }
    #onBox textarea { box-sizing: border-box; display: block; width: 100%; height: 132px; padding: 12px 14px; resize: vertical; border: 1px solid var(--faint); border-radius: 0; background: rgba(12, 5, 10, 0.6); color: var(--ink); font: 500 16px/1.5 var(--f-body); user-select: text; -webkit-user-select: text; }
    #onBox textarea:focus { outline: 2px solid var(--teal); outline-offset: -1px; }
    #onBox .row { margin-top: 14px; }
    #onBox .on-err { color: #ff9a76; font-weight: 700; }
    #onOld { margin-top: 26px; padding-top: 18px; border-top: 1px solid var(--faint); }
    #onOld .on-text { margin-top: 12px; }
    #onOld time { display: block; font: 500 12px/1.4 var(--f-mono); color: var(--dim); }
    @media (prefers-reduced-motion: reduce) { #onNews { animation: none; } }` }));

  // Free and Developer mode are for some roles only. A new role that has them shows them at once; one that lost them, the next time the game is opened
  const hidden = make('style', { textContent: '#modes .m-free, #modes .m-dev { display: none; }' }); if (here.cheats !== '1') document.head.append(hidden);

  // ---------------------------------------------------------------- the menus
  const button = (id, text, f) => { const b = own(make('button', { type: 'button', className: 'ghost-b', textContent: text })); if (id) b.id = id; b.addEventListener('click', f); return b; };
  const eye = $('menuEye'); if (eye) { const top = make('div', { className: 'on-top' }); eye.before(top); top.append(make('span', { className: 'on-beta', textContent: 'Early Beta' }), eye); }
  $('setBtn')?.after(button('onBoxBtn', 'Suggestion box', openBox)); $('pzSet')?.after(button('onBoxPz', 'Suggestion box', openBox));
  const who = make('p', { className: 'note on-who' }), panel = own(make('a', { className: 'ghost-b', href: 'admin.html', target: '_blank', rel: 'noopener', textContent: 'Admin panel' })); $('walletLine')?.after(who); if (here.owner === '1') $('onBoxBtn')?.after(panel);
  const iAm = (me) => { if (me.cheats) hidden.remove(); who.style.setProperty('--on-role', me.color); who.replaceChildren(me.owner ? '' : `${me.name} · `, make('b', { textContent: me.role })); };

  // ---------------------------------------------------------------- the suggestion box, with the last messages to read again
  const MODES = { free: 'Free', hardcore: 'Hardcore', dev: 'Developer' }, about = () => `V${here.v}, ${MODES[read('sunfall-mode')] || 'Normal'} mode, ${device}`;
  const box = own(make('dialog', { id: 'onBox', className: 'on' })); box.setAttribute('aria-labelledby', 'onBoxT');
  box.innerHTML = `<button type="button" class="on-x" aria-label="Close">&times;</button><h2 id="onBoxT">Suggestion box</h2><p>Sunfall Canyon is in early beta, so your ideas can still change it. They go straight to the owner.</p>
    <form><label for="onText">What should we add, change or fix?</label><textarea id="onText" maxlength="1000" aria-describedby="onSay"></textarea><p id="onSay" class="on-err" role="status" hidden></p><div class="row"><button id="onSend" type="submit" class="cta">Send</button></div></form>
    <div class="on-ok" hidden><p><b>Thank you! Your suggestion is on its way.</b></p><div class="row"><button type="button" class="ghost-b">Write another</button></div></div><section id="onOld" hidden><p class="eyebrow">Messages from the owner</p></section>`;
  document.body.append(box); const form = box.querySelector('form'), field = $('onText'), say = $('onSay'), ok = box.querySelector('.on-ok'), sent = (yes) => { form.hidden = yes; ok.hidden = !yes; };
  function openBox() {
    sent(false); say.hidden = true; const old = $('onOld'), list = (read('door-msgs') || []).slice(-5).reverse(); old.hidden = !list.length; old.replaceChildren(old.firstElementChild, ...list.map((m) => make('p', { className: 'on-text' }, make('time', { textContent: new Date(m.made * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) }), m.text)));
    box.showModal(); if (!matchMedia('(pointer: coarse)').matches) field.focus();
  }
  box.querySelector('.on-x').addEventListener('click', () => box.close()); ok.querySelector('button').addEventListener('click', () => { sent(false); field.focus(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if ($('onSend').disabled) return; $('onSend').disabled = true; say.hidden = true; const a = await ask('suggest', { token: token(), text: field.value, about: about() }); $('onSend').disabled = false; if (!a.error) { field.value = ''; sent(true); return; }
    say.textContent = { short: 'Write a few words first.', wait: `That’s a lot of ideas at once. Try again in ${minutes(a.seconds)}.` }[a.error] || 'It didn’t send. Check your internet and try again.'; say.hidden = false;
  });
  // while one of these is open the keyboard is its own (this file runs before the game, so it hears the keys first)
  addEventListener('keydown', (e) => { if (box.open || out.open) e.stopImmediatePropagation(); }, true);

  // ---------------------------------------------------------------- messages: one at a time, on top of the game, which goes on
  const news = own(make('div', { id: 'onNews', hidden: true })), queue = []; let left = 0, got = 0, told = 0, shown = 0;   // got: the last one shown here. told: the last one the server knows was shown
  news.setAttribute('role', 'status'); document.body.append(news);
  function next() {
    const m = queue.shift(); news.hidden = !m; if (!m) return; left = Math.min(40, 12 + m.text.length / 12); const yes = button(null, 'OK', next);
    news.replaceChildren(make('div', {}, make('p', { className: 'eyebrow', textContent: m.title || (m.kind === 'player' ? 'A message for you' : 'Message from the owner') }), make('p', { className: 'on-text', textContent: m.text })), ...(m.panel ? [panel.cloneNode(true)] : []), yes);
    if (m.id) { got = Math.max(got, m.id); keep('door-msgs', [...(read('door-msgs') || []).filter((x) => x.id !== m.id), { id: m.id, text: m.text, made: m.made }].slice(-10)); }
  }
  const add = (m) => { if (m.id) { if (m.id <= shown) return; shown = m.id; } queue.push(m); if (news.hidden) next(); };

  // ---------------------------------------------------------------- "here I am", now and then, and what the server says to it
  const out = own(make('dialog', { id: 'onOut', className: 'on' }, make('h2'), make('p', { className: 'on-text' }), make('p', { textContent: 'Your progress is saved. You’re going back to the front page.' }))); out.addEventListener('cancel', (e) => e.preventDefault()); document.body.append(out);
  function sendOut(a) {
    if (out.open) return; const [t, why] = { banned: ['You’ve been banned', a.why], no: ['You can’t play any more', ''], closed: ['The game is closing', a.note] }[a.state] || ['You’ve been sent out', ''];
    dispatchEvent(new Event('blur')); try { document.exitPointerLock?.(); } catch (e) { /* it was free */ } box.close(); out.children[0].textContent = t; out.children[1].textContent = why || ''; out.showModal(); setTimeout(() => location.reload(), 7000);   // (blur: the game pauses)
  }
  let last = 0, every = 25, busy = false, waiting = 0;
  async function beat() {
    if (busy || out.open) return; busy = true; last = Date.now(); const now = got, a = await hello({ playing: document.body.classList.contains('flying'), ...(now > told ? { got: now } : {}) }); busy = false; if (!a.error) told = now;
    if (a.error) { if (a.error === 'who') sendOut({}); return; } if (a.state !== 'in') { sendOut(a); return; } every = a.every || 25; iAm(a.me); a.msgs.forEach(add);
    if (a.me.owner) { panel.textContent = a.waiting ? `Admin panel · ${a.waiting} waiting` : 'Admin panel'; if (a.waiting > waiting) add({ title: 'At the door', text: a.waiting === 1 ? 'Somebody is waiting to get in.' : `${a.waiting} people are waiting to get in.`, panel: true }); waiting = a.waiting; }
  }
  const look = () => { if (document.visibilityState === 'visible' && Date.now() - last > 5000) beat(); };
  setInterval(() => { if (document.visibilityState !== 'visible') return; if (!news.hidden && !document.body.classList.contains('cine') && (left -= 1) <= 0) next(); if (Date.now() - last > every * 1000) beat(); }, 1000);
  document.addEventListener('visibilitychange', look); beat();
})();
