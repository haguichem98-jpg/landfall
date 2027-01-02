// Shared by every screen: page helpers, saved data, messages, sharing, the country search box.
import { CONTINENTS, SKILLS, grade, norm, judge, dayOf } from './logic.js';

export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], body = document.body;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('landfall.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('landfall.' + k, JSON.stringify(v)); } catch { /* private window */ } }
};

/** Everything the screens share. app.js fills in world and the navigation. */
export const app = {
  all: [], byId: new Map(), km: null, world: null, screen: 'loading',
  settings: { partial: true, auto: true, safe: false, ...store.get('settings', {}) },
  know: store.get('know', {}),
  learn(id, skills, result) { if (!skills.length) return; grade(app.know, id, skills, result, dayOf()); store.set('know', app.know); }
};
export const setting = (k, v) => { app.settings[k] = v; store.set('settings', app.settings); };

/* Two layouts: a card beside the map (wide screens, and phones held sideways) or sheets above and below it. Keep in step with style.css. */
const WIDE = matchMedia('(min-width: 861px), (min-width: 601px) and (max-height: 520px)');
export const phone = () => !WIDE.matches, short = () => !phone() && innerHeight <= 520;
export const touch = matchMedia('(pointer: coarse)').matches, tap = touch ? 'tap' : 'click', Tap = touch ? 'Tap' : 'Click';
export const column = () => short() ? 262 : 344; // width of the card beside the map
export const pagePad = () => phone() ? { top: 0, left: 0, right: 0, bottom: innerHeight * .62 } : { left: Math.min(520, innerWidth * (short() ? .52 : .44)), top: 0, right: 0, bottom: 0 };
export const playPad = () => { const a = $('#ask').offsetHeight || 170, t = $('#tray').offsetHeight || 0; return phone() ? { top: a + 22, bottom: t + 30, left: 14, right: 14 } : { top: short() ? 10 : 24, bottom: t + (short() ? 18 : 34), left: column() + 32, right: 66 }; };

export const flag = (id, cls = '', alt = '') => `<img class="flag ${cls}" src="flags/${id.toLowerCase()}.svg" alt="${esc(alt)}">`;
export const shape = id => `<svg class="shape" viewBox="0 0 100 100" role="img" aria-label="The outline of a country"><path d="${app.world.outline(id)}"/></svg>`;
export const icon = {
  close: '<svg class="ic" viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15"/></svg>',
  go: '<svg class="ic" viewBox="0 0 20 20"><path d="M7.500 4l6 6-6 6"/></svg>',
  arrow: deg => `<svg class="ic dir" viewBox="0 0 20 20" style="rotate:${Math.round(deg)}deg"><path d="M10 16.500V4M5 8.500L10 3.500l5 5"/></svg>`
};
export const row = c => `<li><button type="button" data-go="${c.id}"><span class="fl">${flag(c.id)}</span><span><b>${esc(c.n)}</b><small>${esc(c.cap[0])}</small></span></button></li>`;
/** Rows that show their country on the map when pressed. */
export const wireRows = host => host.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const c = app.byId.get(b.dataset.go); app.world.tell([c.id]); app.world.frame(c, { pad: pagePad(), max: 5 }); if (phone()) host.scrollTo?.({ top: 0, behavior: 'smooth' }); });
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const where = region => region === 'world' ? 'the world' : CONTINENTS[region];

export function radios(host, name, entries, { art, value, disabled } = {}) {
  host.innerHTML = entries.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(value) === String(v) ? 'checked' : ''} ${disabled === v ? 'disabled' : ''}><span>${art ? art(v) : ''}${esc(t)}</span></label>`).join('');
}

/* ---- short messages near the thing they are about */
let tt;
export function toast() { clearTimeout(tt); $('#toast').className = ''; }
export function say(text, { bad, at } = {}) {
  const e = $('#toast'), a = $('#ask').getBoundingClientRect(), t = $('#tray').getBoundingClientRect(), open = $('#tray').childElementCount; e.textContent = text; e.className = 'on' + (bad ? ' bad' : '');
  const w = e.offsetWidth / 2 + 8, h = e.offsetHeight; let x = at ? at.x : innerWidth / 2, y = at ? at.y - 18 : a.height ? a.bottom + h + 10 : innerHeight / 2;
  if (!at && !phone() && a.height) { x = open ? t.left + t.width / 2 : (innerWidth + a.right) / 2; y = open ? t.top - 12 : h + 20; }
  if (at && phone() && a.height) y = Math.max(y, a.bottom + h + 8); // never on top of the question
  e.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; e.style.top = Math.max(h + 6, y) + 'px'; clearTimeout(tt); tt = setTimeout(toast, 1500 + text.length * 45);
}
export function ping(p, color) { const e = document.createElement('div'); e.className = 'ping'; e.style.cssText = `left:${p.x}px;top:${p.y}px;--c:${color}`; body.append(e); setTimeout(() => e.remove(), 900); }

/* ---- one-time tips, shown the first time they are useful */
export function tip(key, html) {
  const seen = store.get('tips', {}); if (seen[key] || !$('#tip').hidden) return false; seen[key] = 1; store.set('tips', seen);
  $('#tip').innerHTML = `<p>${html}</p><button type="button" class="quiet">Got it</button>`; $('#tip').hidden = false; $('#tip button').onclick = untip; return true;
}
export const untip = () => { $('#tip').hidden = true; };

/* ---- sharing */
export const home = () => location.origin + location.pathname;
export async function share(text, url) {
  const all = `${text}\n${url}`;
  if (touch && navigator.share) { try { await navigator.share({ text: all }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(all); say('Copied. Paste it anywhere to share.'); }
  catch { const d = $('#dialog'); openDialog('Share', `<p>Copy this text:</p><textarea readonly rows="5">${esc(all)}</textarea>`); d.querySelector('textarea').select(); }
}

/* ---- dialogs */
export function openDialog(title, html) {
  const d = $('#dialog'); d.innerHTML = `<div class="head"><h2 id="d-title">${title}</h2><button type="button" class="x" aria-label="Close">${icon.close}</button></div><div class="in">${html}</div>`;
  d.querySelector('.x').onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); }; if (!d.open) d.showModal(); d.querySelector('.in').scrollTop = 0; return d;
}

/* ---- a country search box with suggestions. pick(country) is called with the choice; quiet: no match message. */
export function suggest(form, { list, pick, text = 'No country by that name', up }) {
  const input = form.querySelector('input'), box = document.createElement('ul'); let at = -1, hits = []; const id = 'sg-' + input.id;
  box.className = 'suggest' + (up ? ' up' : ''); box.id = id; box.hidden = true; box.setAttribute('role', 'listbox'); form.append(box);
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-expanded': 'false', 'aria-controls': id, 'aria-autocomplete': 'list', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go' })) input.setAttribute(k, v);
  const close = () => { box.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const choose = c => { close(); pick(c); };
  const draw = () => {
    const t = norm(input.value); at = -1; if (!t) return close();
    const score = c => { let best = 9; [c.n, ...c.al].forEach((x, i) => { const n = norm(x), s = n.startsWith(t) ? (i ? 1 : 0) : x.split(/[\s-]+/).some(w => norm(w).startsWith(t)) ? 2 : 9; best = Math.min(best, s); }); return best; };
    hits = list().map(c => [score(c), c]).filter(h => h[0] < 9).sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n)).slice(0, innerHeight < 560 ? 3 : 6).map(h => h[1]);
    box.innerHTML = hits.map((c, i) => `<li role="option" id="${id}-${i}" aria-selected="false" data-i="${i}">${flag(c.id)}<span>${esc(c.n)}</span></li>`).join(''); box.hidden = !hits.length; input.setAttribute('aria-expanded', String(!box.hidden));
  };
  const move = d => { if (box.hidden) return; at = (at + d + hits.length + (at < 0 && d < 0 ? 1 : 0)) % hits.length; [...box.children].forEach((e, i) => e.setAttribute('aria-selected', String(i === at))); input.setAttribute('aria-activedescendant', `${id}-${at}`); };
  input.addEventListener('input', () => { untip(); draw(); });
  input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); } else if (e.key === 'Escape' && !box.hidden) { e.stopPropagation(); close(); } });
  box.addEventListener('pointerdown', e => e.preventDefault()); // keep the keyboard up
  box.addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose(hits[li.dataset.i]); });
  input.addEventListener('blur', close);
  form.addEventListener('submit', e => { e.preventDefault(); const v = input.value.trim(); if (!v) return; const c = hits[at] && !box.hidden ? hits[at] : app.all.find(c => judge(v, c, app.all).ok) || hits[0]; c ? choose(c) : say(text, { bad: true }); });
  return { close };
}
export const skillName = s => SKILLS[s];
