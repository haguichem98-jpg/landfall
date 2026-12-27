import { createWorld } from './map.js';
import { sound } from './sound.js';
import { CONTINENTS, PROMPTS, ANSWERS, TRIES, Round, pool, judge, recall, twin } from './logic.js';

const $ = s => document.querySelector(s), body = document.body, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('landfall.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('landfall.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const phone = () => innerWidth <= 860;
const flag = (id, cls = '') => `<img class="flag ${cls}" src="flags/${id.toLowerCase()}.svg" alt="">`;
const GREEN = '#1a8250', AMBER = '#b86a06', RED = '#c43d30';

const all = await fetch('data/countries.json').then(r => r.json()), byId = new Map(all.map(c => [c.id, c]));
let world, round, memory, screen, wait, setup = { prompt: 'flag', answer: 'place', style: 'type', region: 'world', count: 10, partial: true, ...store.get('setup', {}) };
const list = () => pool(all, { region: setup.region, partial: setup.partial });

/* ------------------------------------------------ start */
const PIN = '<svg viewBox="0 0 36 36"><path d="M18 31c-6-8-9-12-9-17a9 9 0 0 1 18 0c0 5-3 9-9 17z"/><circle cx="18" cy="14" r="3.200"/></svg>', MAP = '<svg viewBox="0 0 36 36"><path d="M5 9l8-3 10 3 8-3v21l-8 3-10-3-8 3zM13 6v21M23 9v21"/></svg>';
const eg = byId.get(['TN', 'PE', 'JP', 'KE', 'GR', 'CA'][new Date().getDate() % 6]);
const sample = { name: `<i class="eg">${esc(eg.n)}</i>`, flag: `<i class="eg"><img src="flags/${eg.id.toLowerCase()}.svg" alt=""></i>`, capital: `<i class="eg">${esc(eg.cap[0])}</i>`, place: `<i class="eg">${PIN}</i>` };
const radios = (host, name, entries, art) => { $(host).innerHTML = entries.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"><span>${art ? art(v) : ''}${esc(t)}</span></label>`).join(''); };
radios('#p-prompt', 'prompt', ['name', 'flag', 'capital', 'place'].map(k => [k, PROMPTS[k]]), v => sample[v]);
radios('#p-answer', 'answer', ['place', 'name', 'flag', 'capital'].map(k => [k, ANSWERS[k]]), v => v === 'place' ? `<i class="eg">${MAP}</i>` : sample[v]);
radios('#p-region', 'region', Object.entries(CONTINENTS));

function drawSetup(moved) {
  if (setup.prompt === setup.answer) setup.answer = setup.prompt === 'place' ? 'name' : 'place';
  const n = list().length; if (setup.count && setup.count >= n) setup.count = 0;
  radios('#p-count', 'count', [10, 20, 50].filter(c => c < n).concat(0).map(c => [c, c || `All ${n}`]));
  const typed = ['name', 'capital'].includes(setup.answer);
  $('#p-style').innerHTML = typed ? [['type', 'Type it'], ['choose', 'Choose from four']].map(([v, t]) => `<label><input type="radio" name="style" value="${v}">${t}</label>`).join('') : '';
  for (const k of ['prompt', 'answer', 'region', 'count', 'style']) document.querySelectorAll(`[name=${k}]`).forEach(i => { i.checked = i.value === String(setup[k]); if (k === 'answer') i.disabled = i.value === setup.prompt; });
  $('#partial').checked = setup.partial; $('#go').textContent = `Start with ${setup.count || n} countries`;
  const b = store.get('best', {})[bestKey(setup)]; $('#best').textContent = b != null ? `Your best at this: ${b}%` : '';
  store.set('setup', { ...setup, ids: undefined }); if (moved === 'region') { world.spin = setup.region === 'world'; world.view(setup.region, pagePad(), 1300); }
}
const bestKey = s => [s.prompt, s.answer, s.answer === 'place' || s.answer === 'flag' ? '' : s.style, s.region, s.count].join('/');
$('#setup').addEventListener('change', e => { const { name, value, id, checked } = e.target; if (id === 'partial') setup.partial = checked; else setup[name] = name === 'count' ? +value : value; const f = `[name=${name}][value="${value}"]`; drawSetup(name); if (name) $(f)?.focus({ preventScroll: true }); });
$('#setup').addEventListener('submit', e => { e.preventDefault(); play({ ...setup }); });
$('#go-recall').onclick = () => playMemory(); $('#go-explore').onclick = () => explore();

/* ------------------------------------------------ screens */
function pagePad() { return phone() ? { top: 0, left: 0, right: 0, bottom: innerHeight * .6 } : { left: Math.min(520, innerWidth * .44), top: 0, right: 0, bottom: 0 }; }
function playPad() { const a = $('#ask').offsetHeight || 170, t = $('#tray').offsetHeight || 0; return phone() ? { top: a + 22, bottom: t + 30, left: 14, right: 14 } : { top: 24, bottom: t + 34, left: 376, right: 66 }; }
function show(s) {
  screen = body.dataset.screen = s; for (const k of ['start', 'play', 'explore', 'end']) $('#' + k).hidden = k !== s;
  clearTimeout(wait); toast(); $('#place').hidden = true; delete body.dataset.card; delete body.dataset.find; delete body.dataset.tray; world.setHover(null);
  world.spin = s === 'start' && setup.region === 'world'; world.labels(s === 'explore'); world.rings(s !== 'start');
}
function home() { round = memory = null; world.clear(); show('start'); drawSetup(); world.view(setup.region, pagePad(), 1600); }

/* ------------------------------------------------ a round */
function play(s) {
  world.clear(); round = new Round(all, s); memory = null; show('play'); $('#tray').innerHTML = ''; ask(true);
}
const needMap = () => round.setup.answer === 'place';
const DO = { place: 'Find it on the map', name: 'Which country is this?', flag: 'Which flag is it?', capital: 'What is the capital?' };
function meter() {
  const r = round, n = r.i + 1; return `<div class="meter"><span><b>${n}</b> of ${r.total}</span><span><b>${r.points}</b> ${r.points === 1 ? 'point' : 'points'}</span>${r.streak > 1 ? `<span><b>${r.streak}</b> in a row</span>` : ''}<span class="grow"></span><button type="button" class="quiet" data-home>Quit</button></div><div class="track"><i style="width:${(r.i + (r.done ? 1 : 0)) / r.total * 100}%"></i></div>`;
}
function ask(first) {
  const c = round.target, { prompt, answer } = round.setup, lives = round.opts ? 2 : TRIES;
  body.toggleAttribute('data-find', needMap()); body.toggleAttribute('data-tray', !needMap()); toast();
  const q = { name: `<div class="big">${esc(c.n)}</div>`, capital: `<div class="big">${esc(c.cap[0])}</div>`, flag: `<img class="flag q" src="flags/${c.id.toLowerCase()}.svg" alt="The flag to identify">`, place: `<div class="big">The country in yellow</div>` }[prompt];
  const doit = prompt === 'capital' && answer === 'name' ? 'Which country has this capital?' : prompt === 'capital' && answer === 'place' ? 'Find its country on the map' : prompt === 'flag' && answer === 'place' ? 'Find this country on the map' : prompt === 'flag' && answer === 'capital' ? 'What is this country’s capital?' : DO[answer];
  $('#ask').innerHTML = meter() + `<div class="body">${q}<p class="do">${doit}</p><div class="clue" hidden></div><div class="row"><span class="lives" role="img" aria-label="${lives} tries">${'<i></i>'.repeat(lives)}</span><button type="button" class="quiet" id="hint">Hint</button><button type="button" class="quiet" id="skip">Skip</button></div></div>`;
  $('#hint').onclick = hint; $('#skip').onclick = () => { round.skip(); reveal(null); };
  tray(); for (const r of round.results) world.mark(r.id, r.result);
  if (prompt === 'place') { world.mark(c.id, 'target'); requestAnimationFrame(() => world.frame(c, { pad: playPad(), max: 5 })); }
  else if (first || !needMap() || world.map.getZoom() > 5.2) requestAnimationFrame(() => world.view(round.setup.ids ? 'world' : round.setup.region, playPad(), 1100));
}
function tray() {
  const t = $('#tray'), { answer } = round.setup; if (needMap()) { t.innerHTML = ''; return; }
  if (round.opts) {
    const text = answer !== 'flag'; t.innerHTML = `<div class="opts ${text ? 'text' : ''}">${round.opts.map((o, i) => `<button type="button" class="opt" data-id="${o.id}" ${text ? '' : `aria-label="Flag ${i + 1}"`}><kbd>${i + 1}</kbd>${text ? esc(answer === 'name' ? o.n : o.cap[0]) : flag(o.id)}</button>`).join('')}</div>`;
    t.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(b)); return;
  }
  t.innerHTML = `<form autocomplete="off"><input aria-label="Your answer" placeholder="${answer === 'name' ? 'Type the country' : 'Type the capital'}" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go"><button class="primary">Guess</button></form>`;
  const inp = t.querySelector('input'); if (!phone() || document.activeElement?.tagName === 'INPUT') inp.focus({ preventScroll: true });
  t.querySelector('form').onsubmit = e => {
    e.preventDefault(); if (round.done) return next(); const j = judge(inp.value, round.target, all, answer); if (j.empty) return;
    if (j.ok) return settle(true, j.exact ? '' : `“${inp.value.trim()}” is close enough.`);
    const what = j.other && (answer === 'name' ? `That’s a different country: ${j.other.n}` : `${inp.value.trim()} is the capital of ${j.other.n}`);
    if (settle(false) === 'again') { say(what || 'Not that one. Try again.', true); inp.select(); }
  };
}
function choose(b) {
  if (round.done) return; const ok = b.dataset.id === round.target.id; b.classList.add(ok ? 'yes' : 'no'); b.disabled = true;
  const c = byId.get(b.dataset.id); if (!ok && round.setup.answer !== 'name') say(round.setup.answer === 'flag' ? `That’s the flag of ${c.n}` : `That’s the capital of ${c.n}`, true); settle(ok);
}
function settle(ok, extra) {
  const was = round.streak, r = round.answer(ok); if (!r) return;
  if (r === 'right') { sound.play('right', round.streak); reveal(true, extra); }
  else if (r === 'out') { sound.play('out'); reveal(false); }
  else { sound.play('wrong'); lives(); const a = $('#ask'); a.classList.remove('nudge'); void a.offsetWidth; a.classList.add('nudge'); if (was > 1) a.querySelector('.meter').outerHTML = meter().split('<div class="track">')[0]; }
  return r;
}
function lives() { const i = document.querySelectorAll('.lives i'); i.forEach((e, k) => e.classList.toggle('gone', k >= i.length - round.misses)); $('.lives').ariaLabel = `${i.length - round.misses} tries left`; }
function hint() {
  if (!round.hint()) return; $('#hint').disabled = true; const c = round.target, { answer } = round.setup, box = $('#ask .clue'); let t;
  if (round.opts) { const no = round.opts.filter(o => o !== c && !$(`.opt[data-id="${o.id}"]`).disabled).slice(0, 2); no.forEach(o => { const b = $(`.opt[data-id="${o.id}"]`); b.disabled = true; b.classList.add('gone'); }); t = 'Two wrong answers removed'; }
  else if (answer === 'place') {
    const near = all.filter(o => o.ct === c.ct).sort((a, b) => d2(a, c) - d2(b, c)).slice(0, 9); world.veil(near.map(o => o.id));
    t = `It’s in ${CONTINENTS[c.ct]}, somewhere in the lit area`; const lon = near.map(o => o.an[0] - c.an[0]).map(d => c.an[0] + ((d + 540) % 360 - 180)), la = near.map(o => o.an[1]);
    world.frame({ id: '', sz: 9, an: c.an, bb: [Math.min(...lon) - 4, Math.min(...la) - 4, Math.max(...lon) + 4, Math.max(...la) + 4] }, { pad: playPad(), max: 5 });
  } else { const w = answer === 'name' ? c.n : c.cap[0]; t = `${[...w][0]}${[...w].slice(1).map(ch => /[\p{L}]/u.test(ch) ? ' _' : ch === ' ' ? '   ' : ' ' + ch).join('')}`; box.style.whiteSpace = 'pre-wrap'; }
  box.textContent = t; box.hidden = false; $('#tray input')?.focus();
}
const d2 = (a, b) => { const x = ((a.an[0] - b.an[0] + 540) % 360 - 180) * Math.cos(b.an[1] / 57.3), y = a.an[1] - b.an[1]; return x * x + y * y; };
function reveal(ok, extra) { // ok: true, false (out of tries) or null (skipped)
  const c = round.target, r = round.results.at(-1), col = { right: GREEN, late: AMBER, missed: RED }[r.result], last = round.i + 1 >= round.total;
  world.veil(null); world.mark(c.id, r.result); world.tell([c.id]); delete body.dataset.find;
  if (!ok) world.frame(c, { pad: phone() ? { top: 190, bottom: 60, left: 24, right: 24 } : { top: 30, bottom: 60, left: 376, right: 70 }, max: 4.8 });
  const say_ = ok ? `${['', 'One point', 'Two points', 'Three points'][r.pts]}` : ok === null ? 'Skipped' : 'Out of tries';
  $('#ask').innerHTML = meter() + `<div class="told" style="--c:${col}">${flag(c.id)}<div><p class="verdict">${say_}</p><h2>${esc(c.n)}</h2><p>${esc(c.cap[0])}</p></div><button type="button" class="primary" id="next">${last ? 'See results' : 'Next'}</button></div>${c.note || extra || twin(c.id) && round.setup.prompt === 'flag' ? `<p class="note">${esc([extra, c.note, twin(c.id) && round.setup.prompt === 'flag' ? `${byId.get(twin(c.id)).n} has almost the same flag, so either one counts.` : ''].filter(Boolean).join(' '))}</p>` : ''}`;
  $('#next').onclick = next; document.querySelectorAll('.opt').forEach(b => { b.disabled = true; if (b.dataset.id === c.id) b.classList.add('yes'); }); const f = $('#tray input'); if (f) { f.disabled = true; f.closest('form').hidden = true; }
  $('#next').focus({ preventScroll: true }); clearTimeout(wait); if (ok && !c.note && !last) wait = setTimeout(next, 1900);
}
function next() { clearTimeout(wait); if (!round?.done) return; world.tell([]); if (round.next()) ask(); else finish(); }

/* map clicks */
function place(p, id) {
  const i = world.info(id), c = round.target; if (!i) return; const as = i.play ? id : i.sov;
  if (!as) return say(`${i.name} isn’t part of the game`, false, p);
  if (round.results.some(r => r.id === as) && as !== c.id && !(round.setup.prompt === 'flag' && twin(c.id) === as)) return say(`You’ve already done ${byId.get(as).n}`, false, p);
  const ok = as === c.id || round.setup.prompt === 'flag' && twin(c.id) === as; ping(p, ok ? GREEN : RED);
  const via = !i.play ? `${i.name} belongs to ${byId.get(as).n}` : byId.get(as).n; const r = settle(ok, ok && !i.play ? `${i.name} belongs to ${c.n}, so it counts.` : '');
  if (!ok) { say(i.play ? `That’s ${via}` : via, true, p); if (r === 'again') { world.mark(as, 'wrong'); setTimeout(() => round && !round.results.some(x => x.id === as) && as !== round.target?.id && world.mark(as, ''), 1100); } }
}
let tt; function say(t, bad, p) { const e = $('#toast'), a = $('#ask').getBoundingClientRect(); e.textContent = t; e.className = 'on' + (bad ? ' bad' : ''); const w = e.offsetWidth / 2 + 8; let x = p ? p.x : innerWidth / 2, y = p ? p.y - 18 : a.bottom + 54; if (!p && !phone()) { const f = $('#tray').getBoundingClientRect(), up = $('#tray').childElementCount; x = up ? f.left + f.width / 2 : 188; y = up ? f.top - 12 : y; } e.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; e.style.top = Math.max(50, y) + 'px'; clearTimeout(tt); tt = setTimeout(toast, 2400); }
function toast() { $('#toast').className = ''; }
function ping(p, c) { const e = document.createElement('div'); e.className = 'ping'; e.style.cssText = `left:${p.x}px;top:${p.y}px;--c:${c}`; body.append(e); setTimeout(() => e.remove(), 900); }

/* ------------------------------------------------ result */
function finish() {
  const r = round, t = r.tally(), pct = Math.round(r.points / r.maxPoints * 100), k = bestKey(r.setup), best = store.get('best', {}), old = best[k], miss = r.results.filter(x => x.result !== 'right');
  if (!r.setup.ids && (old == null || pct > old)) { best[k] = pct; store.set('best', best); }
  sound.play('end'); show('end'); world.tell([]); world.view(r.setup.ids ? 'world' : r.setup.region, pagePad(), 1500);
  const head = pct === 100 ? 'Flawless' : pct >= 85 ? 'Well travelled' : pct >= 60 ? 'Good crossing' : pct >= 30 ? 'Finding your way' : 'First voyage';
  const seg = (n, c, l) => n ? { bar: `<i style="flex:${n};background:${c}"></i>`, key: `<span style="--c:${c}"><b>${n}</b> ${l}</span>` } : { bar: '', key: '' }, s = [seg(t.right, '#1f9d5c', 'first try'), seg(t.late, '#f39a2d', 'with help'), seg(t.missed, '#d9483b', 'missed')];
  $('#end').innerHTML = `<h1>${head}</h1><p class="sum">${r.points} of ${r.maxPoints} points, ${pct}%.${r.bestStreak > 2 ? ` Longest run: ${r.bestStreak} in a row.` : ''}${!r.setup.ids && old != null ? pct > old ? ` Up from your best of ${old}%.` : ` Your best is ${Math.max(old, pct)}%.` : ''}</p><div class="split">${s.map(x => x.bar).join('')}</div><div class="key">${s.map(x => x.key).join('')}</div>
  <div class="acts">${miss.length ? `<button type="button" class="primary" id="again-miss">Practise ${miss.length === 1 ? 'this one' : `these ${miss.length}`}</button>` : '<button type="button" class="primary" id="again">Play again</button>'}${miss.length ? '<button type="button" class="quiet" id="again">Play again</button>' : ''}<button type="button" class="quiet" data-home>Change game</button></div>
  ${miss.length ? `<h2>To remember</h2><ul>${miss.map(x => row(byId.get(x.id), x.result === 'late' ? 'with help' : 'missed')).join('')}</ul>` : ''}`;
  $('#again').onclick = () => play({ ...r.setup }); if (miss.length) $('#again-miss').onclick = () => play({ ...r.setup, count: 0, ids: miss.map(x => x.id) }); wireRows();
}
const row = (c) => `<li><button type="button" data-go="${c.id}"><span class="fl">${flag(c.id)}</span><span><b>${esc(c.n)}</b><small>${esc(c.cap[0])}</small></span></button></li>`;
function wireRows() { document.querySelectorAll('#end [data-go]').forEach(b => b.onclick = () => { const c = byId.get(b.dataset.go); world.tell([c.id]); world.frame(c, { pad: pagePad(), max: 5 }); }); }

/* ------------------------------------------------ name them all */
function playMemory() {
  world.clear(); round = null; memory = { all: list(), found: new Set(), t0: Date.now() }; show('play'); body.dataset.tray = ''; const m = memory;
  $('#ask').innerHTML = `<div class="meter"><span><b id="m-n">0</b> of ${m.all.length}</span><span id="m-t">0:00</span><span class="grow"></span><button type="button" class="quiet" id="m-end">Finish</button><button type="button" class="quiet" data-home>Quit</button></div><div class="track"><i style="width:0"></i></div>`;
  $('#tray').innerHTML = `<div class="press" hidden></div><form autocomplete="off"><input aria-label="Country name" placeholder="Type any country${setup.region === 'world' ? '' : ' in ' + CONTINENTS[setup.region]}" autocorrect="off" spellcheck="false"></form>`;
  const inp = $('#tray input'), press = $('#tray .press'); inp.focus({ preventScroll: true });
  const take = c => { m.found.add(c.id); world.mark(c.id, 'right'); world.tell([...m.found]); inp.value = ''; press.hidden = true; sound.play('right', m.found.size % 8); $('#m-n').textContent = m.found.size; $('#ask .track i').style.width = m.found.size / m.all.length * 100 + '%'; if (!world.front(c.an) || world.map.getZoom() > 3) world.fly({ center: c.an, zoom: Math.min(world.map.getZoom(), 3) }, 700); if (m.found.size === m.all.length) endMemory(); };
  const look = enter => { const { hit, wait: w } = recall(inp.value, all, m.found); press.hidden = true; if (!hit) { if (enter && inp.value.trim()) { const near = m.all.filter(c => !m.found.has(c.id) && judge(inp.value, c, all).ok); near.length === 1 ? take(near[0]) : say('No country by that name', true); } return; }
    if (!m.all.includes(hit)) return enter && say(`${hit.n} isn’t in this set`, true); if (m.found.has(hit.id)) return enter && (say(`You already have ${hit.n}`), inp.select()); if (w && !enter) { press.textContent = `Press Enter for ${hit.n}`; press.hidden = false; return; } take(hit); };
  inp.oninput = () => look(false); $('#tray form').onsubmit = e => { e.preventDefault(); look(true); }; $('#m-end').onclick = endMemory;
  const clock = setInterval(() => { if (memory !== m) return clearInterval(clock); const s = Math.floor((Date.now() - m.t0) / 1000); $('#m-t') && ($('#m-t').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }, 500);
  requestAnimationFrame(() => world.view(setup.region, phone() ? { top: 70, bottom: 90, left: 0, right: 0 } : { top: 20, bottom: 90, left: 376, right: 66 }, 1200));
}
function endMemory() {
  const m = memory, s = Math.floor((Date.now() - m.t0) / 1000), miss = m.all.filter(c => !m.found.has(c.id)); memory = null; show('end'); sound.play('end'); world.tell([]); miss.forEach(c => world.mark(c.id, 'missed')); world.view(setup.region, pagePad(), 1500);
  const k = 'recall/' + setup.region, best = store.get('best', {}), old = best[k]; if (old == null || m.found.size > old) { best[k] = m.found.size; store.set('best', best); }
  $('#end').innerHTML = `<h1>${m.found.size} of ${m.all.length}</h1><p class="sum">in ${s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min ${s % 60} s`}.${old != null ? ` Your best is ${Math.max(old, m.found.size)}.` : ''}</p><div class="acts"><button type="button" class="primary" id="again">Try again</button><button type="button" class="quiet" data-home>Change game</button></div>${miss.length ? `<h2>The ones that got away</h2><ul>${miss.map(row).join('')}</ul>` : ''}`; $('#again').onclick = playMemory; wireRows();
}

/* ------------------------------------------------ explore */
$('#all').innerHTML = all.map(c => `<option value="${esc(c.n)}">`).join('');
function explore() { world.clear(); round = memory = null; show('explore'); world.view(setup.region, { top: 0, bottom: 0, left: 0, right: 0 }, 1300); }
const people = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' million' : Math.round(n / (n < 1e5 ? 100 : 1000)) * (n < 1e5 ? 100 : 1000) >= 1000 ? (Math.round(n / 100) * 100).toLocaleString('en') : String(n);
function card(id, go) {
  const i = world.info(id); if (!i) { $('#place').hidden = true; delete body.dataset.card; world.clear(); return; } const c = byId.get(i.play ? id : i.sov); world.clear(); world.mark(id, 'target'); const el = $('#place'); body.dataset.card = '';
  el.innerHTML = `<button type="button" class="x" aria-label="Close">×</button>` + (i.play ? `${flag(c.id)}<h2>${esc(c.n)}</h2><dl><dt>Capital</dt><dd>${esc(c.cap[0])}</dd><dt>People</dt><dd>${people(c.pop)}</dd><dt>Area</dt><dd>${c.km2 < 10 ? c.km2 : Math.round(c.km2).toLocaleString('en')} km²</dd><dt>${c.lang.length > 1 ? 'Languages' : 'Language'}</dt><dd>${esc(c.lang.join(', '))}</dd></dl>${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}` : `${c ? flag(c.id) : ''}<h2>${esc(i.name)}</h2><p class="note">${c ? `Belongs to ${esc(c.n)}. In the game it counts as ${esc(c.n)}.` : 'Not a sovereign state in this game, so you won’t be asked for it.'}</p>`);
  el.hidden = false; el.querySelector('.x').onclick = () => card(null); if (go && i.play) world.frame(c, { max: 6 });
}
$('#find').onsubmit = e => { e.preventDefault(); const v = $('#find-in').value, c = all.find(c => judge(v, c, all).ok); c ? (card(c.id, true), $('#find-in').value = '', $('#find-in').blur()) : v && say('No country by that name', true); };
$('#find-in').oninput = e => { const c = all.find(c => c.n === e.target.value); if (c && e.inputType !== 'insertText') $('#find').requestSubmit(); };

/* ------------------------------------------------ boot */
try { world = await createWorld('map', all); } catch (e) { console.error(e); $('#loading').innerHTML = `<p>The map could not load.<br>Check your connection, and that WebGL is on in your browser, then reload.</p>`; throw e; }
const { map } = world; globalThis.landfall = { world, get round() { return round; } };
const canHover = matchMedia('(hover: hover)').matches; let hv = 0;
map.on('click', e => { const id = world.at(e.point); if (screen === 'explore') card(id); else if (screen === 'play' && round && !round.done && needMap() && id) place(e.point, id); });
map.on('mousemove', e => { if (!canHover || !(screen === 'explore' || screen === 'play' && round && !round.done && needMap())) return world.setHover(null); const n = performance.now(); if (n - hv < 40 || map.isMoving()) return; hv = n; world.setHover(world.at(e.point) || null); });
map.on('mouseout', () => world.setHover(null)); map.on('mousedown', () => world.spin = false); map.on('touchstart', () => world.spin = false);
$('#zin').onclick = () => map.zoomIn(); $('#zout').onclick = () => map.zoomOut();
$('#zfit').onclick = () => world.view(round?.setup.ids ? 'world' : setup.region, screen === 'play' ? playPad() : screen === 'explore' ? undefined : pagePad(), 1200);
$('#snd').ariaPressed = String(sound.on); $('#snd').onclick = e => { sound.on = !sound.on; e.currentTarget.ariaPressed = String(sound.on); };
world.motion = store.get('motion', world.motion); $('#mot').ariaPressed = String(world.motion); $('#mot').onclick = e => { world.motion = !world.motion; store.set('motion', world.motion); e.currentTarget.ariaPressed = String(world.motion); };
document.addEventListener('click', e => { if (e.target.closest('[data-home]')) home(); });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const typing = e.target.tagName === 'INPUT' && !['radio', 'checkbox'].includes(e.target.type);
  if (screen === 'play' && round) { if (e.key === 'Enter' && round.done && e.target.id !== 'next' && !e.target.closest('[data-home]')) { e.preventDefault(); next(); } else if (!typing && /^[1-4]$/.test(e.key) && round.opts) document.querySelectorAll('.opt')[e.key - 1]?.click(); else if (!typing && e.key === 'h') $('#hint')?.click(); }
  if (e.key === 'Escape') { if (screen === 'explore' && !$('#place').hidden) card(null); else if (screen === 'explore' || screen === 'end') home(); }
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (screen === 'start' || screen === 'end') world.view(setup.region, pagePad(), 300); }, 200); });
home(); world.view(setup.region, pagePad(), 0);
