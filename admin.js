// The owner's panel: who may play, roles, messages, suggestions, the code. The server does nothing here without the key it gives
// for the owner's password. This page shows what the server says, and sends back what the owner decides.
// Names and texts come from players: they only ever go into the page as text.
(() => {
  if (window.top !== window.self) { document.documentElement.replaceChildren(); return; }   // not inside another page
  const { ask, read, keep, minutes } = Online, $ = (id) => document.getElementById(id), OWNER = 1, PLAYER = 2, TABS = ['players', 'messages', 'suggestions', 'game'];
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null)); return e; };
  const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, token = () => (read('door-admin') || {}).token || '';
  let D = null, shift = 0, last = 0, touched = Date.now(), turn = 0, busy = false, done = 0, toastT = 0;   // D: the last thing the server said. shift: its clock against this one. turn: counts what was done, so that an older answer cannot undo it

  // ---------------------------------------------------------------- words
  const ago = (t) => {
    const s = Math.max(0, Date.now() / 1000 + shift - t); if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${many(Math.floor(s / 3600), 'hour')} ago`; if (s < 7 * 86400) return `${many(Math.floor(s / 86400), 'day')} ago`;
    return `on ${new Date(t * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`;
  };
  const time = (t, before = '') => { const e = el('span', { textContent: before + ago(t) }); e.dataset.t = t; e.dataset.before = before; return e; }, long = (s) => (s < 60 ? 'not played yet' : s < 3600 ? `${Math.floor(s / 60)} min played` : `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min played`);
  const meta = (...x) => { const p = el('p', { className: 'meta' }); x.filter(Boolean).forEach((k, i) => p.append(...(i ? [' · ', k] : [k]))); return p; };
  const ERR = { net: 'No connection. Check your internet and try again.', short: 'Write something first.', full: 'You have 20 roles already. Delete one first.', role: 'Give the role a name first.', password: 'That’s not your password.', key: 'That didn’t work. Try again.' }, wrong = (a) => (a.error === 'wait' ? `Too many tries. Wait ${minutes(a.seconds)}, then try again.` : ERR[a.error] || 'That didn’t work. Try again.');
  function toast(t, bad = false) { const e = $('toast'); e.textContent = t; e.classList.toggle('bad', bad); e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 5000); }

  // ---------------------------------------------------------------- the server
  async function poll() {
    if (busy || document.hidden || !token()) return; busy = true; last = Date.now(); const now = turn, a = await ask('admin/all', { token: token() }); busy = false; if (now !== turn) return;
    if (a.error === 'who') { leave(); return; } $('lost').hidden = !a.error; if (!a.error) take(a);
  }
  async function act(what, more = {}, said = '') {
    turn++; const a = await ask('admin/do', { token: token(), act: what, ...more }); turn++; last = Date.now(); if (a.error === 'who') { leave(); return a; }
    if (a.error) toast(wrong(a), true); else { $('lost').hidden = true; take(a); if (said) toast(said); } return a;
  }
  function take(a) { D = a; shift = a.now - Date.now() / 1000; $('enter').hidden = true; $('panel').hidden = false; draw(); }
  setInterval(() => { if (Date.now() - last > (Date.now() - touched < 180000 ? 8000 : 30000)) poll(); }, 1000);   // (less often when nobody touches the panel)
  document.addEventListener('visibilitychange', () => { if (Date.now() - last > 1000) poll(); });

  // ---------------------------------------------------------------- lists. Only what has changed is made anew, and never a row
  // with something open in it, nor while a finger is down
  let down = false, late = false; const up = () => setTimeout(() => { down = false; if (late) draw(); }, 80);
  addEventListener('pointerdown', () => { down = true; touched = Date.now(); }, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('keydown', () => { touched = Date.now(); }, true);
  function sync(box, rows) {
    const at = document.activeElement, held = box.contains(at) && at.matches('select, input, textarea') ? at.closest('[data-k]') : null, old = new Map([...box.children].map((e) => [e.dataset.k, e]));
    rows.forEach((r, i) => {
      const k = String(r.k), s = JSON.stringify(r.s); let e = old.get(k); old.delete(k);
      if (!e || (e.dataset.s !== s && e !== held)) { const n = r.f(), b = e && e.contains(document.activeElement) ? document.activeElement.dataset.b : ''; n.dataset.k = k; n.dataset.s = s; if (e) e.replaceWith(n); e = n; if (b) { if (!n.parentNode) box.append(n); n.querySelector(`[data-b="${b}"]`)?.focus(); } }
      if (box.children[i] !== e && (e !== held || !e.parentNode)) box.insertBefore(e, box.children[i] || null);
    });
    for (const e of old.values()) if (e !== held) e.remove();
  }
  const button = (b, text, f, cls = '') => { const e = el('button', { type: 'button', className: cls, textContent: text }); e.dataset.b = b; e.addEventListener('click', () => f(e)); return e; };
  // for what cannot be taken back: the first press asks, the second does it
  const twice = (e, f) => { if (e.classList.contains('sure')) { f(); return; } const was = e.textContent, wide = e.offsetWidth; e.style.minWidth = `${wide}px`; e.classList.add('sure'); e.textContent = 'Sure?'; setTimeout(() => { e.classList.remove('sure'); e.textContent = was; e.style.minWidth = ''; }, 4000); };
  const sure = (b, text, f, cls) => button(b, text, (e) => twice(e, f), cls), acts = (...b) => el('div', { className: 'acts' }, ...b), row = (what, ...b) => el('li', { className: 'row' }, el('div', {}, ...what), acts(...b));

  // ---------------------------------------------------------------- one question in a box: a message, or why somebody is banned
  let answer = null;
  function question({ title, text = '', go, bad = false, max, f }) { $('askT').textContent = title; $('askP').textContent = text; $('askText').value = ''; $('askText').maxLength = max; $('askGo').textContent = go; $('askSay').textContent = ''; $('askGo').className = bad ? 'sure' : 'go'; answer = f; $('ask').showModal(); $('askText').focus(); }
  $('askForm').addEventListener('submit', async (e) => { e.preventDefault(); if ($('askGo').disabled) return; $('askGo').disabled = true; const a = await answer($('askText').value); $('askGo').disabled = false; if (a.error) $('askSay').textContent = wrong(a); else $('ask').close(); }); $('askNo').addEventListener('click', () => $('ask').close());
  const write = (id, name, title = `Message to ${name}`) => question({ title, go: 'Send', max: 500, f: (text) => act('say', { kind: 'player', target: id, text }, `Sent to ${name}.`) });

  // ---------------------------------------------------------------- what the page says
  const here = (p) => D.now - p.seen < 100, roleOf = (id) => D.roles.find((r) => r.id === id) || { name: '?', color: '#cbb8ac' };
  const atDoor = (p) => ({ k: p.id, s: [p.name, p.device, p.twin], f: () => row([el('b', { textContent: p.name }), meta(p.device, time(p.made, 'asked ')), p.twin ? el('p', { className: 'warn', textContent: `Same internet connection as ${p.twin}, who is banned.` }) : null], button('let', 'Let in', () => act('let', { ids: [p.id] }, `${p.name} can play now.`), 'go'), button('no', 'Say no', () => act('no', { ids: [p.id] }, `${p.name} was not let in.`))) });
  const inside = (p) => ({
    k: p.id, s: [p.name, p.device, p.role, here(p), Math.floor(p.played / 60), D.roles.map((r) => [r.id, r.name, r.color])], f: () => {
      const s = el('select', { ariaLabel: `Role of ${p.name}` }, ...D.roles.filter((r) => r.id !== OWNER).map((r) => el('option', { value: r.id, textContent: r.name }))); s.value = p.role; s.dataset.b = 'role'; s.style.setProperty('--role', roleOf(p.role).color);
      s.addEventListener('change', () => { const r = roleOf(+s.value); s.blur(); act('role', { id: p.id, role: r.id }, `${p.name} is now ${r.name}.`); });
      return row([el('b', { textContent: p.name }), meta(here(p) ? el('span', { className: 'now', textContent: 'Online now' }) : time(p.seen), long(p.played), p.device)], s, button('msg', 'Message', () => write(p.id, p.name)), sure('kick', 'Kick', () => act('kick', { id: p.id }, `${p.name} is back at the door.`)),
        button('ban', 'Ban', () => question({ title: `Ban ${p.name}?`, text: 'They’re sent out within half a minute. If you give a reason, they see it.', go: 'Ban', bad: true, max: 200, f: (why) => act('ban', { id: p.id, why }, `${p.name} is banned.`) }), 'bad'));
    },
  });
  const outside = (p) => ({ k: p.id, s: [p.name, p.device, p.state, p.why], f: () => row([el('b', { textContent: p.name }), meta(p.state === 'banned' ? 'Banned' : 'Not let in', time(p.seen, 'last here '), p.device), p.why ? el('p', { textContent: `“${p.why}”` }) : null], button('let', p.state === 'banned' ? 'Let back in' : 'Let in', () => act('let', { ids: [p.id] }, `${p.name} can play now.`)), sure('drop', 'Forget', () => act('drop', { id: p.id }, `${p.name} is off the list.`))) });
  const sentTo = (m) => (m.kind === 'all' ? 'To everyone' : m.kind === 'role' ? `To the role ${roleOf(m.target).name}` : `To ${m.who || 'somebody who is gone'}`);
  const sent = (m) => ({ k: m.id, s: [m.text, m.seen, sentTo(m)], f: () => row([el('p', { className: 'text', textContent: m.text }), meta(sentTo(m), time(m.made), m.seen ? `seen by ${m.seen}` : 'not seen yet')], sure('unsay', 'Take back', () => act('unsay', { id: m.id }, 'Taken back. Whoever hasn’t seen it yet won’t.'))) });
  const idea = (s) => ({ k: s.id, s: [s.text, s.done, D.players.some((p) => p.id === s.player)], f: () => row([el('p', { className: 'text', textContent: s.text }), meta(s.name, time(s.made), s.about)], button('done', s.done ? 'Back to new' : 'Done', () => act('done', { id: s.id, on: !s.done })), ...(D.players.some((p) => p.id === s.player) ? [button('reply', 'Reply', () => write(s.player, s.name, `Reply to ${s.name}`))] : []), sure('bin', 'Delete', () => act('bin', { id: s.id }))) });
  const role = (r) => ({
    k: r.id || 'new', s: [r.name, r.color, r.cheats, r.always], f: () => {
      const boss = r.id === OWNER, name = el('input', { type: 'text', name: 'name', maxLength: 20, ariaLabel: 'Name of the role', placeholder: 'Name' }), color = el('input', { type: 'color', name: 'color', value: r.color, ariaLabel: 'Color' }), tick = (n, text) => el('label', { className: 'tick' }, el('input', { type: 'checkbox', name: n, checked: !!r[n], disabled: boss }), text); name.setAttribute('value', r.name); const cheats = tick('cheats', 'Free and Developer mode'), always = tick('always', 'Can play while the game is closed');
      const e = el('li', { className: 'row' }, color, name, el('div', { className: 'ticks' }, cheats, always), acts(button('save', 'Save', async () => { const a = await act('saveRole', { ...(r.id ? { id: r.id } : {}), name: name.value, color: color.value, cheats: cheats.firstChild.checked, always: always.firstChild.checked }, 'Saved.'); if (!a.error) { e.classList.remove('dirty'); if (!r.id) e.remove(); } }, 'go'), ...(r.id > PLAYER ? [sure('dropRole', 'Delete', () => act('dropRole', { id: r.id }, `The role ${r.name} is gone.`))] : []), ...(r.id ? [] : [button('no', 'Cancel', () => e.remove())])));
      e.addEventListener('input', () => e.classList.add('dirty')); return e;
    },
  });

  function draw() {
    if (!D) return; if (down) { late = true; return; } late = false;
    const c = D.counts, S = D.settings, by = (s) => D.players.filter((p) => s.includes(p.state)), find = $('find').value.trim().toLowerCase();
    $('big').textContent = S.closed ? 'The game is closed.' : c.waiting ? `${many(c.waiting, 'person wants', 'people want')} to get in.` : 'Nobody’s waiting at the door.'; $('sum').textContent = [...(S.closed && c.waiting ? [`${c.waiting} at the door`] : []), `${c.online} online now`, many(c.in, 'player'), ...(c.new ? [many(c.new, 'new suggestion')] : [])].join(' · ');
    document.title = `${c.waiting ? `(${c.waiting}) ` : ''}Admin panel`; $('t-players').lastElementChild.textContent = c.waiting || ''; $('t-suggestions').lastElementChild.textContent = c.new || '';
    // players
    const wait = by(['waiting']), all = by(['in']).sort((a, b) => here(b) - here(a) || (here(a) ? a.name.localeCompare(b.name) : b.seen - a.seen)), some = find ? all.filter((p) => p.name.toLowerCase().includes(find)) : all;
    sync($('door'), wait.map(atDoor)); $('letAll').hidden = wait.length < 2; $('doorNone').hidden = !!wait.length; $('doorNone').textContent = S.open ? 'New players come straight in with the code. You can change that under Game.' : `New players show up here when they type the code ${S.code}.`;
    sync($('inside'), some.map(inside)); $('insideNone').hidden = !!some.length; $('insideNone').textContent = find ? 'Nobody with that name.' : 'Nobody has been let in yet.'; $('find').hidden = all.length < 8 && !find; const out = by(['banned', 'no']); sync($('outside'), out.map(outside)); $('outBox').hidden = !out.length;
    // messages
    const to = $('to'), list = [['all', 'Everyone'], ...D.roles.filter((r) => r.id !== OWNER).map((r) => [`role:${r.id}`, `Everyone with the role ${r.name}`]), ...[...all].sort((a, b) => a.name.localeCompare(b.name)).map((p) => [`player:${p.id}`, p.name])], s = JSON.stringify(list);
    if (to.dataset.s !== s && document.activeElement !== to) { const v = to.value; to.replaceChildren(...list.map(([value, textContent]) => el('option', { value, textContent }))); to.dataset.s = s; to.value = list.some((x) => x[0] === v) ? v : 'all'; }
    sync($('sent'), D.messages.map(sent)); $('sentNone').hidden = !!D.messages.length;
    // suggestions
    const ideas = D.suggestions.filter((x) => x.done === done); sync($('ideas'), ideas.map(idea)); $('ideasNone').hidden = !!ideas.length; $('ideasNone').textContent = done ? 'Nothing here yet. When you’re done with a suggestion, it moves here.' : 'No new suggestions. Players find the suggestion box in the menu of the game.'; $('ideasT').textContent = done ? 'Done' : 'New suggestions'; $('ideasNew').setAttribute('aria-pressed', !done); $('ideasDone').setAttribute('aria-pressed', !!done);
    // the game
    $('codeNow').textContent = S.code; $('doorOpen').checked = S.open; $('doorAsk').checked = !S.open; $('closeT').textContent = S.closed ? 'The game is closed' : 'Close the game'; $('closeBox').hidden = S.closed; $('closeBtn').textContent = S.closed ? 'Open the game again' : 'Close the game'; $('closeBtn').className = S.closed ? 'go' : 'bad';
    const still = D.roles.filter((r) => r.always).map((r) => r.name), names = still.length > 1 ? `${still.slice(0, -1).join(', ')} and ${still[still.length - 1]}` : still[0]; $('closeP').textContent = S.closed ? `Only ${names} can play.${S.note ? ` The others read: “${S.note}”` : ''}` : `Everybody is sent out, except ${names}.`;
    const draft = $('roles').querySelector('[data-k=new]'); sync($('roles'), [...D.roles.map(role), ...(draft ? [{ k: 'new', s: JSON.parse(draft.dataset.s), f: () => draft }] : [])]); times();
  }
  const times = () => { for (const e of document.querySelectorAll('[data-t]')) { const t = e.dataset.before + ago(+e.dataset.t); if (e.textContent !== t) e.textContent = t; } }; setInterval(times, 20000);

  // ---------------------------------------------------------------- what can be pressed
  function tab(t, focus) { for (const x of TABS) { const on = x === t, b = $(`t-${x}`); $(x).hidden = !on; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); } history.replaceState(null, '', `#${t}`); }
  TABS.forEach((t, i) => { const b = $(`t-${t}`); b.type = 'button'; b.addEventListener('click', () => tab(t)); b.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); tab(TABS[(i + by + TABS.length) % TABS.length], true); } }); }); tab(TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'players');
  $('letAll').addEventListener('click', () => { const ids = D.players.filter((p) => p.state === 'waiting').map((p) => p.id); act('let', { ids }, `${many(ids.length, 'player')} let in.`); }); $('find').addEventListener('input', draw);
  $('write').addEventListener('submit', async (e) => { e.preventDefault(); if ($('send').disabled) return; $('send').disabled = true; const [kind, id] = $('to').value.split(':'), a = await act('say', { kind, ...(id ? { target: +id } : {}), text: $('text').value }, 'Sent.'); $('send').disabled = false; if (!a.error) $('text').value = ''; });
  $('ideasNew').addEventListener('click', () => { done = 0; draw(); }); $('ideasDone').addEventListener('click', () => { done = 1; draw(); });
  $('codeNew').addEventListener('click', (e) => twice(e.currentTarget, async () => { const a = await act('code'); if (!a.error) toast(`The new code is ${a.settings.code}.`); }));
  $('codeCopy').addEventListener('click', async () => { const t = `Play Sunfall Canyon: ${new URL('./', location.href).href.replace(/[?#].*/, '')}\nThe code is ${D.settings.code}`; try { await navigator.clipboard.writeText(t); toast('Copied. Paste it to whoever you want to invite.'); } catch (e) { toast(`Couldn’t copy it. The code is ${D.settings.code}.`, true); } });
  $('doorAsk').addEventListener('change', () => act('door', { open: false }, 'New players wait at the door now.')); $('doorOpen').addEventListener('change', () => act('door', { open: true }, 'New players come straight in now.'));
  $('closeBtn').addEventListener('click', (e) => { const on = !D.settings.closed, go = async () => { const a = await act('close', { on, note: $('closeNote').value }, on ? 'The game is closed.' : 'The game is open again.'); if (!a.error) $('closeNote').value = ''; }; go(); });
  $('roleNew').addEventListener('click', () => { const r = $('roles'); if (!r.querySelector('[data-k=new]')) { const x = { id: 0, name: '', color: '#8fd3ff', cheats: 0, always: 0 }, m = role(x), e = m.f(); e.dataset.k = 'new'; e.dataset.s = JSON.stringify(m.s); r.append(e); } r.lastElementChild.querySelector('[name=name]').focus(); });

  // ---------------------------------------------------------------- the password. It stays in this browser, which turns it into a
  // long key with a slow sum. The server only ever sees that key
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''), code = (s) => new TextEncoder().encode(s), salt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
  const slow = async (pass, s) => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: code(s), iterations: 1000000 }, await crypto.subtle.importKey('raw', code(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']), 256));
  let fresh = false; const SHORT = 'The password needs at least 8 characters.';
  function leave() { keep('door-admin', null); D = null; $('panel').hidden = true; $('ask').close(); $('lost').hidden = true; for (const id of ['door', 'inside', 'outside', 'sent', 'ideas', 'roles']) $(id).replaceChildren(); document.title = 'Admin panel'; $('sum').textContent = ''; $('big').textContent = 'One moment…'; way(); }
  function mode(first) { fresh = first; $('first').hidden = !first; $('big').textContent = first ? 'Set up your admin panel.' : 'Welcome back.'; $('passL').textContent = first ? 'Choose a password (8 characters or more)' : 'Password'; $('pass').autocomplete = first ? 'new-password' : 'current-password'; $('in').textContent = first ? 'Open my panel' : 'Sign in'; $('other').textContent = first ? 'I have a password already' : 'I forgot my password and got a new one-time code'; $('enterSay').textContent = ''; }
  async function way() { const a = await ask('admin/door'); if (a.error) { $('lost').hidden = false; $('big').textContent = 'No connection.'; setTimeout(way, 5000); return; } $('lost').hidden = true; mode(a.fresh); $('other').hidden = a.fresh; $('enter').hidden = false; $(a.fresh ? 'once' : 'pass').focus(); }
  $('other').addEventListener('click', () => { mode(!fresh); $(fresh ? 'once' : 'pass').focus(); }); $('see').addEventListener('change', () => { $('pass').type = $('see').checked ? 'text' : 'password'; });
  $('enter').addEventListener('submit', async (e) => {
    e.preventDefault(); if ($('in').disabled) return; const say = (t) => { $('enterSay').textContent = t; }, pass = $('pass').value; if (fresh && [...pass].length < 8) { say(SHORT); return; } if (!pass) { say('Type your password.'); return; }
    $('in').disabled = true; say(''); $('in').textContent = 'One moment…'; let a; if (fresh) { const s = salt(); a = await ask('admin/setup', { setup: $('once').value, salt: s, key: await slow(pass, s) }); } else { const d = await ask('admin/door'); a = d.error ? d : await ask('admin/login', { key: await slow(pass, d.salt) }); }
    $('in').disabled = false; $('in').textContent = fresh ? 'Open my panel' : 'Sign in'; if (a.error) { say(a.error === 'setup' ? 'That’s not the one-time code, or it has been used already.' : a.error === 'password' ? 'That’s not the password. Try again.' : wrong(a)); return; }
    keep('door-admin', { token: a.token }); $('pass').value = $('once').value = ''; $('see').checked = false; $('pass').type = 'password'; $('big').textContent = 'One moment…'; $('enter').hidden = true; poll();
  });
  $('pwForm').addEventListener('submit', async (e) => {
    e.preventDefault(); if ($('passGo').disabled) return; const say = (t, ok) => { $('passSay').textContent = t; $('passSay').classList.toggle('ok', !!ok); }, next = $('new').value; if ([...next].length < 8) { say(`${SHORT.replace('The', 'The new')}`); return; }
    $('passGo').disabled = true; say('One moment…', true); const d = await ask('admin/door'); let a = d; if (!d.error) { const s = salt(), [old, key] = await Promise.all([slow($('old').value, d.salt), slow(next, s)]); a = await ask('admin/do', { token: token(), act: 'password', old, salt: s, key }); } $('passGo').disabled = false;
    if (a.error === 'who') { leave(); return; } if (a.error) { say(wrong(a)); return; } $('old').value = $('new').value = ''; say('Your password is changed. Your other devices are signed out.', true);
  });
  $('out').addEventListener('click', async () => { turn++; await ask('admin/out', { token: token() }); leave(); });
  document.head.append(el('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;800&family=Manrope:wght@400;500;700&family=JetBrains+Mono:wght@500;700&display=swap' }));   // (from here, so that the page does not wait for the fonts)
  if (token()) poll(); else way();
})();
