// Kept as a function: the phone puts its text into each web app's page (never run here).
// HEADKNOCKA Phone (and Phone Lite): the little library every web app on the phone gets, before its own code.
// window.phone:
//   phone.send(name, data)          to the app's resource (its handler gets "message", name, data)
//   phone.ask(name, data) -> Promise the same, waiting for its answer (the resource answers with re = the number)
//   phone.on(fn)                    fn(msg) for what the resource pushes (sendApp), and the phone's own events
//   phone.back = fn                 Back pressed: return true when the app handled it (closed a sheet)
//   phone.close()                   back to the home screen
//   phone.notify(title, text)
//   phone.theme                     { dark, tint }
//   phone.key = fn(key, el)         in the hand: a key (up/down/left/right/enter/back) before the phone moves the highlight;
//                                   return true when the app handled it (jumped somewhere with phone.focus)
//   phone.focus(el)                 put the highlight on el (and scroll to it)
// In the hand the arrows, Enter and typing come from the game: this moves a highlight (.phone-kf) over what can be
// pressed, Enter presses it, and typing goes into the field the highlight is on.
window.APP_SDK = function () {
  const parentWin = window.parent;
  let seq = 0;
  const waiting = new Map();
  const listeners = [];
  const post = (m) => parentWin.postMessage(Object.assign({ phoneApp: true }, m), '*');
  const phone = {
    theme: { dark: false, tint: '#1a73ff' },
    send(name, data) { post({ t: 'send', name: String(name), data: data === undefined ? null : data }); },
    ask(name, data, ms) {
      const re = ++seq;
      post({ t: 'send', name: String(name), data: data === undefined ? null : data, re });
      return new Promise((resolve) => {
        const timer = setTimeout(() => { waiting.delete(re); resolve(null); }, ms || 15000);
        waiting.set(re, (v) => { clearTimeout(timer); resolve(v); });
      });
    },
    on(fn) { if (typeof fn === 'function') listeners.push(fn); },
    back: null,
    key: null,
    focus(el) { mark(el); },
    close() { post({ t: 'close' }); },
    notify(title, text) { post({ t: 'notify', title: String(title || ''), text: String(text || '') }); },
  };
  window.phone = phone;

  // ---- highlight and keys ----
  const style = document.createElement('style');
  style.textContent = '.phone-kf{outline:3px solid var(--phone-tint,#1a73ff)!important;outline-offset:2px;border-radius:10px}';
  document.documentElement.appendChild(style);
  const SEL = 'button:not([disabled]),a[href],input:not([type=hidden]):not([disabled]),select,textarea,[data-pick],[tabindex]:not([tabindex="-1"])';
  const shown = (el) => {
    if (!el.getClientRects().length) return false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      if (p.hidden || p.getAttribute('aria-hidden') === 'true') return false;
      const cs = getComputedStyle(p);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
    }
    return true;
  };
  // An open sheet or dialog holds the keys: only what's inside it counts.
  const scope = () => {
    const tops = [...document.querySelectorAll('[role=dialog],.sheet.open,.sheet[aria-hidden="false"],dialog[open]')].filter(shown);
    return tops.length ? tops[tops.length - 1] : document;
  };
  const targets = () => [...scope().querySelectorAll(SEL)].filter(shown);
  let cur = null;
  function mark(el) {
    if (cur) cur.classList.remove('phone-kf');
    cur = el || null;
    if (cur) {
      cur.classList.add('phone-kf');
      if (cur.tagName !== 'INPUT' && cur.tagName !== 'TEXTAREA') cur.focus({ preventScroll: true });
      cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  function move(key) {
    // moving off a field ends typing (or the game keeps every key, F1 included, for the field)
    if (field) { field = null; typing(false); }
    const list = targets();
    if (!cur || !list.includes(cur)) return mark(list[0]);
    const horizontal = key === 'left' || key === 'right';
    const sign = key === 'left' || key === 'up' ? -1 : 1;
    const [x, y] = center(cur);
    let best = null, score = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const [cx, cy] = center(el);
      const along = sign * (horizontal ? cx - x : cy - y);
      const across = Math.abs(horizontal ? cy - y : cx - x);
      if (along < 2 || (horizontal && across > 60)) continue;
      const cost = along + across * (horizontal ? 3 : 0.4);
      if (cost < score) { best = el; score = cost; }
    }
    if (best) mark(best);
    else if (!horizontal) {
      // nothing further: scroll what holds the highlight, so long lists still move
      let box = cur.parentElement;
      while (box && box !== document.body && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      (box && box !== document.body ? box : document.scrollingElement).scrollBy(0, sign * 160);
    }
  }
  const typing = (on) => post({ t: 'typing', on: !!on });
  let field = null;
  function press() {
    if (!cur) return mark(targets()[0]);
    if (cur.tagName === 'INPUT' || cur.tagName === 'TEXTAREA') {
      if (field === cur) { field = null; typing(false); cur.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return; }
      field = cur; cur.focus(); typing(true); return;
    }
    if (cur.tagName === 'SELECT') { const s = cur; s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const el = cur;
    el.click();
    setTimeout(() => { if (!cur || !targets().includes(cur)) mark(targets()[0]); }, 60);
  }
  function type(text) {
    const el = field || (cur && (cur.tagName === 'INPUT' || cur.tagName === 'TEXTAREA') ? cur : null);
    if (!el) return;
    for (const c of text) {
      if (c === '\x1b') { field = null; typing(false); return; }
      if (c === '\r' || c === '\n') { field = null; typing(false); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); continue; }
      if (c === '\b' && !el.value) { field = null; typing(false); return; }
      if (c === '\b') el.value = el.value.slice(0, -1);
      else if (c >= ' ' && !(el.maxLength > 0 && el.value.length >= el.maxLength)) el.value += c;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  function back() {
    if (field) { field = null; typing(false); return; }
    let handled = false;
    try { handled = typeof phone.back === 'function' && phone.back() === true; } catch (e) { handled = false; }
    if (!handled) post({ t: 'back' });
    else setTimeout(() => { if (!cur || !targets().includes(cur)) mark(targets()[0]); }, 60);
  }

  addEventListener('message', (ev) => {
    if (ev.source !== parentWin || !ev.data || !ev.data.phoneHost) return;
    const m = ev.data;
    if (m.t === 'key') {
      let mine = false;
      if (!field && typeof phone.key === 'function' && m.key !== 'focus') { try { mine = phone.key(m.key, cur) === true; } catch (e) { mine = false; } }
      if (mine) return;
      if (m.key === 'back') back();
      else if (m.key === 'enter') press();
      else if (m.key === 'focus') { if (!cur || !targets().includes(cur)) mark(targets()[0]); }
      else move(m.key);
    } else if (m.t === 'typed') {
      type(String(m.text || ''));
      const keys = Array.isArray(m.keys) ? m.keys : [];
      if (keys.includes('escape')) { if (field) { field = null; typing(false); } }
      else if (keys.includes('up')) move('up');
      else if (keys.includes('down')) move('down');
    }
    else if (m.t === 'theme') {
      phone.theme = { dark: !!m.dark, tint: m.tint || '#1a73ff' };
      document.documentElement.style.setProperty('--phone-tint', phone.theme.tint);
      document.documentElement.classList.toggle('phone-dark', phone.theme.dark);
    } else if (m.t === 'msg') {
      const msg = m.msg;
      if (msg && msg.re && waiting.has(msg.re)) { const f = waiting.get(msg.re); waiting.delete(msg.re); f(msg.data === undefined ? null : msg.data); return; }
      for (const fn of listeners) { try { fn(msg); } catch (e) { console.error(e); } }
    }
  });
  // With a mouse (the phone over the game), clicks and the real keyboard work as usual.
  addEventListener('mousedown', () => mark(null), true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); back(); } }, true);
  post({ t: 'ready' });
};
