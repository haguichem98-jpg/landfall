// The quiz: choosing one, playing it, and how it went. Practice sessions use the same screen with a plan of questions.
import { $, $$, app, body, esc, store, phone, short, tap, Tap, column, pagePad, playPad, flag, shape, icon, row, wireRows, radios, say, toast, ping, tip, untip, share, home, clock, plural, where } from './ui.js';
import { sound } from './sound.js';
import { CONTINENTS, PROMPTS, ANSWERS, MODES, TRIES, SKILLS, Round, pool, hasLevels, judge, twin, mulberry, plan, status, due, dayOf, bearing, compass, roughly, toLink } from './logic.js';

const { byId } = app, INKS = { right: '#1a8250', late: '#a85f00', missed: '#c43d30' }, SAFE = { right: '#005f96', late: '#7a6500', missed: '#b34a00' };
export const ink = r => (app.settings.safe ? SAFE : INKS)[r];
const fills = () => app.settings.safe ? ['#0072b2', '#d9bf2f', '#d55e00'] : ['#1f9d5c', '#f39a2d', '#d9483b'];
let round = null, wait, left = 0, ticking; // left: milliseconds on the clock
export const quiz = { get round() { return round; }, stop() { round = null; clearTimeout(wait); clearInterval(ticking); } };
export const setup = Object.assign({ prompt: 'name', answer: 'place', style: 'choose', region: 'world', count: 10, level: 'easy', mode: 'calm' }, store.get('quiz', {}));

/* ------------------------------------------------ choosing a quiz */
const full = s => ({ ...s, partial: app.settings.partial });
const key = s => [s.prompt, s.answer, s.answer === 'place' || s.answer === 'flag' ? '' : s.style, s.region, s.mode === 'calm' ? s.count : 0, s.level, s.mode].join('/');
const SEE = { name: 'the name of a country', flag: 'a flag', capital: 'a capital city', shape: 'the outline of a country', place: 'a country lit up in yellow on the map' };
const how = s => {
  const typed = s.style === 'type', act = { place: `${tap} ${s.prompt === 'name' ? 'it' : 'the country'} on the map`, name: typed ? 'type the country’s name' : 'pick the country’s name from four', flag: 'pick its flag from four', capital: typed ? 'type its capital' : 'pick its capital from four' }[s.answer];
  const rule = { calm: s.answer === 'place' || typed && s.answer !== 'flag' ? 'You get three tries.' : 'You get two tries.', clock: 'Answer as many as you can in 60 seconds. One try each.', lives: 'Keep going until you make three mistakes.' }[s.mode];
  return `You see <b>${SEE[s.prompt]}</b>. You <b>${act}</b>. ${rule}`;
};
const ART = { name: '<i class="eg">Peru</i>', flag: '<i class="eg"><img src="flags/pe.svg" alt=""></i>', capital: '<i class="eg">Lima</i>', place: '<i class="eg"><svg viewBox="0 0 36 36"><path d="M5 9l8-3 10 3 8-3v21l-8 3-10-3-8 3zM13 6v21M23 9v21"/></svg></i>' };
const art = v => v === 'shape' ? `<i class="eg"><svg viewBox="0 0 100 100" class="solid"><path d="${app.world.outline('PE')}"/></svg></i>` : ART[v];

export function drawSetup(changed) {
  const s = setup; if (s.prompt === s.answer) s.answer = s.prompt === 'place' ? 'name' : 'place'; if (!MODES[s.mode]) s.mode = 'calm';
  const levels = hasLevels(app.all, full(s)), n = pool(app.all, full(s)).length; if (s.count && s.count >= n) s.count = 0;
  radios($('#p-prompt'), 'prompt', Object.entries(PROMPTS), { art, value: s.prompt });
  radios($('#p-answer'), 'answer', Object.entries(ANSWERS), { art, value: s.answer, disabled: s.prompt });
  const typed = s.answer === 'name' || s.answer === 'capital'; $('#f-style').hidden = !typed;
  radios($('#p-style'), 'style', [['choose', 'Pick from four'], ['type', 'Type it']], { value: s.style });
  radios($('#p-region'), 'region', Object.entries(CONTINENTS), { value: s.region });
  $('#f-level').hidden = !levels; radios($('#p-level'), 'level', [['easy', 'Well-known countries'], ['all', 'Every country']], { value: s.level });
  radios($('#p-mode'), 'mode', Object.entries(MODES), { value: s.mode });
  $('#f-count').hidden = s.mode !== 'calm'; radios($('#p-count'), 'count', [10, 20, 50].filter(c => c < n).concat(0).map(c => [c, c || `All ${n}`]), { value: s.count });
  $('#how').innerHTML = how(s); $('#go').textContent = s.mode === 'calm' ? `Start: ${s.count || n} countries` : `Start: ${MODES[s.mode].toLowerCase()}`;
  const b = store.get('best', {})[key(s)]; $('#best').textContent = b != null ? `Your best: ${s.mode === 'calm' ? b + '%' : b}` : '';
  store.set('quiz', s); if (changed === 'region') app.world.view(s.region, pagePad(), 1300);
}
$('#setup').addEventListener('change', e => { const { name, value } = e.target; if (!name) return; setup[name] = name === 'count' ? +value : value; drawSetup(name); $(`[name=${name}][value="${value}"]`)?.focus({ preventScroll: true }); });
$('#setup').addEventListener('submit', e => { e.preventDefault(); play(full(setup)); });

/* ------------------------------------------------ playing */
export function play(s) {
  app.world.clear(); const seed = s.seed ?? Math.floor(Math.random() * 2 ** 31); round = new Round(app.all, { region: 'world', level: 'all', ...s, seed }, mulberry(seed));
  app.show('play'); $('#tray').innerHTML = ''; clearInterval(ticking); if (round.mode === 'clock') { left = 60000; let t = performance.now(); ticking = setInterval(() => { const n = performance.now(), d = n - t; t = n; if (!round || app.screen !== 'play') return clearInterval(ticking); if (round.done || document.hidden || $('#dialog').open) return; left -= Math.min(d, 1000); const e = $('#clock'); if (e) { e.textContent = clock(Math.ceil(Math.max(0, left) / 1000)); e.classList.toggle('low', left < 10000); } if (left <= 0) finish(); }, 100); }
  ask(true);
}
export function practise(skill, region) {
  const p = plan(app.all, app.know, { skill, region, partial: app.settings.partial }, dayOf()); play({ mode: 'learn', plan: p, skill, region, prompt: p[0]?.prompt, answer: p[0]?.answer });
}
const needMap = () => round.q.answer === 'place' && !round.q.meet;
const PICK = { name: 'of this country', capital: 'of the country with this capital', shape: 'of the country with this outline', place: 'of the yellow country' };
const task = ({ prompt, answer }) => ({
  place: { name: `${Tap} this country on the map`, flag: `Whose flag is this? ${Tap} the country on the map`, capital: `This is a capital city. ${Tap} its country on the map`, shape: `Which country has this shape? ${Tap} it on the map` },
  name: { flag: 'Which country has this flag?', capital: 'Which country has this capital?', shape: 'Which country has this shape?', place: 'Which country is yellow on the map?' },
  flag: { name: 'Pick the flag ' + PICK.name, capital: 'Pick the flag ' + PICK.capital, shape: 'Pick the flag ' + PICK.shape, place: 'Pick the flag ' + PICK.place },
  capital: { name: 'What is its capital?', flag: 'This is a country’s flag. What is its capital?', shape: 'What is the capital of this country?', place: 'What is the capital of the yellow country?' }
})[answer][prompt];

function meter() {
  const r = round, parts = [];
  if (r.mode === 'clock') parts.push(`<b id="clock" role="timer" aria-live="off" class="clock ${left < 10000 ? 'low' : ''}">${clock(Math.ceil(Math.max(0, left) / 1000))}</b>`, `<span><b>${r.points}</b> right</span>`);
  else if (r.mode === 'lives') parts.push(`<span class="hearts" role="img" aria-label="${plural(r.lives, 'life', 'lives')} left">${[0, 1, 2].map(i => `<i class="${i < r.lives ? '' : 'gone'}"></i>`).join('')}</span>`, `<span><b>${r.points}</b> right</span>`);
  else { parts.push(`<span><b>${Math.max(1, r.number)}</b> of ${r.total}</span>`); if (r.mode === 'calm') parts.push(`<span><b>${r.points}</b> ${r.points === 1 ? 'point' : 'points'}</span>`); }
  if (r.streak > 1) parts.push(`<span><b>${r.streak}</b> in a row</span>`);
  const done = r.mode === 'clock' ? 0 : r.mode === 'lives' ? 0 : r.results.length / r.total * 100;
  return `<div class="meter">${parts.join('')}<span class="grow"></span><button type="button" class="quiet" id="stop">${r.results.length ? 'Finish' : 'Quit'}</button></div>${r.quick ? '' : `<div class="track"><i style="width:${done}%"></i></div>`}`;
}
const wireStop = () => { $('#stop').onclick = () => round.results.length ? finish() : app.back(); };

function ask(first) {
  const { q } = round, c = q.c, { world } = app; toast(); untip(); for (const r of round.results.slice(-1)) world.mark(r.id, r.result);
  body.toggleAttribute('data-find', needMap()); body.toggleAttribute('data-tray', !needMap());
  if (q.meet) return meet(c);
  const pic = { name: `<div class="big">${esc(c.n)}</div>`, capital: `<div class="big">${esc(c.cap[0])}</div>`, flag: flag(c.id, 'q', 'The flag to identify'), shape: shape(c.id), place: '' }[q.prompt], side = q.prompt === 'flag' || q.prompt === 'shape';
  $('#ask').innerHTML = meter() + `<div class="body ${side ? 'side' : ''}">${side ? pic : ''}<div class="say"><p class="do">${task(q)}</p>${side ? '' : pic}</div><div class="clue" hidden></div>${round.quick ? '' : `<div class="row"><span class="tries"></span><button type="button" class="quiet" id="hint">Hint</button><button type="button" class="quiet" id="skip">Skip</button></div>`}</div>`;
  wireStop(); if (!round.quick) { tries(); $('#hint').onclick = hint; $('#skip').onclick = () => { round.skip(); reveal(null); }; }
  tray(); const before = round.queue[round.i - 1]; if (round.results.some(r => r.id === c.id)) world.mark(c.id, ''); // asked again: don't leave it coloured in
  if (q.prompt === 'place') { world.mark(c.id, 'target'); requestAnimationFrame(() => world.frame(c, { pad: playPad(), max: 5 })); }
  else if (first || !needMap() || before?.meet || world.map.getZoom() > 5.2) requestAnimationFrame(() => round && world.view(round.setup.ids ? 'world' : round.setup.region, playPad(), 1100));
  if (needMap()) tip('find', phone() || tap === 'tap' ? 'Drag to turn the globe and pinch to zoom in. Then <b>tap the country</b> to answer.' : 'Drag to turn the globe and scroll to zoom in. Then <b>click the country</b> to answer.') || c.sz < .4 && tip('small', `Small countries have a <b>white circle</b> on the map. ${Tap} the circle.`);
}
/** Practice shows a new country before asking about it. */
function meet(c) {
  const s = round.setup.skill; $('#tray').innerHTML = ''; app.world.mark(c.id, 'target'); app.world.tell([c.id]);
  $('#ask').innerHTML = meter() + `<div class="body side meet">${flag(c.id, 'q')}<div class="say"><p class="do">New country. Take a good look.</p><div class="big">${esc(c.n)}</div><p class="sub">Capital: ${s === 'c' ? `<b>${esc(c.cap[0])}</b>` : esc(c.cap[0])}</p></div><div class="row"><button type="button" class="primary" id="next">Got it</button></div></div>`;
  wireStop(); $('#next').onclick = next; $('#next').focus({ preventScroll: true }); requestAnimationFrame(() => app.world.frame(c, { pad: playPad(), max: 4.4 }));
}
function tries() { const n = round.left, t = round.tries, e = $('.tries'); if (e) e.innerHTML = `<span class="dots" aria-hidden="true">${Array.from({ length: t }, (_, i) => `<i class="${i < n ? '' : 'gone'}"></i>`).join('')}</span>${plural(n, 'try', 'tries')} left`; }

function tray() {
  const t = $('#tray'), { answer } = round.q; if (needMap()) { t.innerHTML = ''; return; }
  if (round.opts) {
    const text = answer !== 'flag'; t.innerHTML = `<div class="opts ${text ? 'text' : ''}">${round.opts.map((o, i) => `<button type="button" class="opt" data-id="${o.id}" ${text ? '' : `aria-label="Flag ${i + 1}"`}><kbd>${i + 1}</kbd>${text ? esc(answer === 'name' ? o.n : o.cap[0]) : flag(o.id)}</button>`).join('')}</div>`;
    t.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(b)); return;
  }
  const typing = document.activeElement?.tagName === 'INPUT';
  t.innerHTML = `<form autocomplete="off"><input aria-label="Your answer" placeholder="${answer === 'name' ? 'Type the country' : 'Type the capital'}" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go"><button class="primary">Answer</button></form>`;
  const inp = t.querySelector('input'); if (!phone() && tap === 'click' || typing) inp.focus({ preventScroll: true });
  inp.oninput = untip; t.querySelector('form').onsubmit = e => {
    e.preventDefault(); if (round.done) return next(); const j = judge(inp.value, round.target, app.all, answer); if (j.empty) return;
    if (j.ok) return settle(true, j.exact ? '' : `“${inp.value.trim()}” is close enough.`);
    const what = j.other && (answer === 'name' ? `That’s a different country: ${j.other.n}` : `${inp.value.trim()} is the capital of ${j.other.n}`);
    if (settle(false) === 'again') { say(what || 'Not that one. Try again.', { bad: true }); inp.select(); }
  };
}
function choose(b) {
  if (round.done) return; const ok = b.dataset.id === round.target.id; b.classList.add(ok ? 'yes' : 'no'); b.disabled = true;
  const c = byId.get(b.dataset.id); if (settle(ok) === 'again') say(round.q.answer === 'flag' ? `That’s the flag of ${c.n}` : round.q.answer === 'capital' ? `That’s the capital of ${c.n}` : `It isn’t ${c.n}`, { bad: true });
}
function settle(ok, extra) {
  const was = round.streak, r = round.answer(ok); if (!r) return;
  if (r === 'again') {
    sound.play('wrong'); tries(); const a = $('#ask'); a.classList.remove('nudge'); void a.offsetWidth; a.classList.add('nudge'); if (was > 1) { a.querySelector('.meter').outerHTML = meter().split('<div class="track">')[0]; wireStop(); } return r;
  }
  toast(); sound.play(r, round.streak); reveal(r === 'right', extra); return r;
}
function hint() {
  if (!round.hint()) return; $('#hint').disabled = true; const c = round.target, { answer } = round.q, box = $('#ask .clue'); let t;
  if (round.opts) { const no = round.opts.filter(o => o !== c && !$(`.opt[data-id="${o.id}"]`).disabled).slice(0, 2); no.forEach(o => { const b = $(`.opt[data-id="${o.id}"]`); b.disabled = true; b.classList.add('gone'); }); t = 'Two wrong answers removed'; }
  else if (answer === 'place') {
    const near = app.all.filter(o => o.ct === c.ct).sort((a, b) => d2(a, c) - d2(b, c)).slice(0, 9); app.world.veil(near.map(o => o.id));
    t = `It’s in ${CONTINENTS[c.ct]}, somewhere in the bright area`; const lon = near.map(o => o.an[0] - c.an[0]).map(d => c.an[0] + ((d + 540) % 360 - 180)), la = near.map(o => o.an[1]);
    requestAnimationFrame(() => app.world.frame({ id: '', sz: 9, an: c.an, bb: [Math.min(...lon) - 4, Math.min(...la) - 4, Math.max(...lon) + 4, Math.max(...la) + 4] }, { pad: playPad(), max: 5 }));
  } else { const w = answer === 'name' ? c.n : c.cap[0]; t = `${[...w][0]}${[...w].slice(1).map(ch => /[\p{L}]/u.test(ch) ? ' _' : ch === ' ' ? '   ' : ' ' + ch).join('')}`; box.style.whiteSpace = 'pre-wrap'; }
  box.textContent = t; box.hidden = false; if (document.activeElement?.tagName === 'INPUT') $('#tray input')?.focus();
}
const d2 = (a, b) => { const x = ((a.an[0] - b.an[0] + 540) % 360 - 180) * Math.cos(b.an[1] / 57.3), y = a.an[1] - b.an[1]; return x * x + y * y; };

function reveal(ok, extra) { // ok: true, false (out of tries) or null (skipped)
  const c = round.target, r = round.results.at(-1), { world } = app, { last } = round, alike = twin(c.id) && round.q.prompt === 'flag'; app.learn(c.id, r.skills, r.result);
  world.veil(null); world.mark(c.id, r.result); world.tell([c.id]); delete body.dataset.find; untip();
  const verdict = ok ? round.mode === 'calm' ? ['', 'Right! One point', 'Right! Two points', 'Right! Three points'][r.pts] : 'Right!' : ok === null ? 'Skipped. It was' : round.quick ? 'No, it was' : 'Out of tries. It was';
  const note = [extra, c.note, alike ? `${byId.get(twin(c.id)).n} has almost the same flag, so either one counts.` : '', round.mode === 'learn' && r.result === 'missed' && !r.again ? 'You’ll see this one again before the end.' : ''].filter(Boolean).join(' ');
  $('#ask').innerHTML = meter() + `<div class="told" style="--c:${ink(r.result)}">${flag(c.id)}<div><p class="verdict">${verdict}</p><h2>${esc(c.n)}</h2><p>Capital: ${esc(c.cap[0])}</p></div><button type="button" class="primary" id="next">${last ? 'See results' : 'Next'}</button></div>${note && !round.quick ? `<p class="note">${esc(note)}</p>` : ''}`;
  wireStop(); $('#next').onclick = next; $$('.opt').forEach(b => { b.disabled = true; if (b.dataset.id === c.id) b.classList.add('yes'); });
  const f = $('#tray input'), typing = f && document.activeElement === f; if (f) { f.value = ''; f.placeholder = round.q.answer === 'capital' ? c.cap[0] : c.n; if (!typing) f.closest('form').hidden = true; } // on a phone, keep the keyboard open between questions
  if (!typing) $('#next').focus({ preventScroll: true });
  if (!ok) requestAnimationFrame(() => world.frame(c, { pad: playPad(), max: 4.8 }));
  clearTimeout(wait); const ms = round.mode === 'clock' ? (ok ? 650 : 1700) : ok && (round.mode === 'lives' || app.settings.auto && !note) ? 1700 : 0; if (ms && !last) wait = setTimeout(next, ms);
}
export function next() { clearTimeout(wait); if (!round || !(round.done || round.q.meet)) return; app.world.tell([]); if (round.q.meet) app.world.mark(round.target.id, ''); if (round.next()) ask(); else finish(); }

/** A click or tap on the map while a country has to be found. */
export function place(p, id) {
  if (!round || round.done || !needMap()) return; const c = round.target, i = id && app.world.info(id); if (!i) return say('That’s open water', { at: p }); const as = i.play ? id : i.sov;
  if (!as) return say(`${i.name} isn’t part of the game`, { at: p });
  const ok = as === c.id || round.q.prompt === 'flag' && twin(c.id) === as;
  if (!ok && !round.quick && round.results.some(r => r.id === as) && round.mode === 'calm') return say(`You’ve already had ${byId.get(as).n}`, { at: p });
  ping(p, ink(ok ? 'right' : 'missed')); const g = byId.get(as), name = i.play ? g.n : `${i.name}, part of ${g.n}`, r = settle(ok, ok && !i.play ? `${i.name} belongs to ${c.n}, so it counts.` : ''); if (ok) return;
  if (r === 'again') {
    const d = app.km(as, c.id), dir = compass(bearing(g.an, c.an)); say(d ? `That’s ${name}. Go ${roughly(d)} ${dir}.` : `That’s ${name}. It’s right next door: look ${dir}.`, { bad: true, at: p });
    app.world.mark(as, 'wrong'); setTimeout(() => round && !round.results.some(x => x.id === as) && as !== round.target?.id && app.world.mark(as, ''), 1400);
  } else say(`That’s ${name}`, { bad: true, at: p });
}
export function keys(e, typing) {
  if (!round || app.screen !== 'play') return;
  if (e.key === 'Enter' && (round.done || round.q.meet) && !e.target.closest('button, dialog')) { e.preventDefault(); next(); }
  else if (!typing && /^[1-4]$/.test(e.key) && round.opts) $$('.opt')[e.key - 1]?.click(); else if (!typing && e.key.toLowerCase() === 'h') $('#hint')?.click();
}

/* ------------------------------------------------ how it went */
function finish() {
  const r = round, s = r.setup; quiz.stop(); if (!r.results.length) return app.home();
  sound.play('end'); const first = !store.get('played', 0); store.set('played', store.get('played', 0) + 1); body.toggleAttribute('data-first', false);
  app.show('end'); app.world.tell([]); r.results.forEach(x => app.world.mark(x.id, x.result)); app.world.view(s.ids ? 'world' : s.region, pagePad(), 1500);
  (r.mode === 'learn' ? learned : s.mode && r.quick ? scored : marked)(r, s, first);
}
const split = t => { const f = fills(), seg = [[t.right, f[0], 'first try'], [t.late, f[1], 'with help'], [t.missed, f[2], 'missed']].filter(x => x[0]); return `<div class="split">${seg.map(([n, c]) => `<i style="flex:${n};background:${c}"></i>`).join('')}</div><div class="key">${seg.map(([n, c, l]) => `<span style="--c:${c}"><b>${n}</b> ${l}</span>`).join('')}</div>`; };
const remember = ids => ids.length ? `<h2>To remember</h2><p class="small">${Tap} one to see it on the map.</p><ul>${ids.map(i => row(byId.get(i))).join('')}</ul>` : '';
const unique = a => [...new Set(a)];
function record(s, v) { const best = store.get('best', {}), k = key(s), old = best[k]; if (old == null || v > old) { best[k] = v; store.set('best', best); } return old; }
function marked(r, s, first) {
  const n = r.results.length, whole = n === r.total, pct = Math.round(r.points / (n * 3) * 100), miss = unique(r.results.filter(x => x.result !== 'right').map(x => x.id)), own = !s.ids && !s.warm && whole, old = own ? record(s, pct) : null;
  const head = pct === 100 ? 'Flawless' : pct >= 85 ? 'Well travelled' : pct >= 60 ? 'Good crossing' : pct >= 30 ? 'Finding your way' : 'First voyage';
  const rival = s.rival == null ? '' : pct > s.rival ? ` You beat your friend’s ${s.rival}%.` : pct === s.rival ? ` Level with your friend on ${s.rival}%.` : ` Your friend scored ${s.rival}%.`;
  end(`<h1>${head}</h1><p class="sum">${plural(r.points, 'point')} out of ${n * 3}, or ${pct}%.${whole ? '' : ` You played ${n} of ${r.total}.`}${r.bestStreak > 2 ? ` Longest run: ${r.bestStreak} in a row.` : ''}${old != null ? pct > old ? ` Up from your best of ${old}%.` : ` Your best is ${old}%.` : ''}${rival}</p>${split(r.tally())}`,
    [miss.length ? [`Practise ${miss.length === 1 ? 'this one' : `these ${miss.length}`}`, () => play({ ...s, seed: undefined, rival: undefined, count: 0, ids: miss })] : null, s.warm ? ['Choose your own quiz', () => app.go('setup')] : ['Play again', () => play({ ...s, seed: undefined, rival: undefined })], own ? ['Challenge a friend', () => dare(s, pct)] : null, s.warm ? null : ['Change quiz', () => app.go('setup')]], remember(miss));
}
function scored(r, s) {
  const old = s.rival == null ? record(s, r.points) : null, miss = unique(r.results.filter(x => x.result === 'missed').map(x => x.id)), rival = s.rival == null ? '' : r.points > s.rival ? ` You beat your friend’s ${s.rival}.` : r.points === s.rival ? ` Level with your friend on ${s.rival}.` : ` Your friend got ${s.rival}.`;
  end(`<h1>${r.points} right</h1><p class="sum">${r.mode === 'clock' ? `in ${Math.round(60 - Math.max(0, left) / 1000)} seconds` : 'before three mistakes'}.${old != null ? r.points > old ? ` A new best, up from ${old}.` : ` Your best is ${old}.` : ''}${r.bestStreak > 2 ? ` Longest run: ${r.bestStreak} in a row.` : ''}${rival}</p>${split(r.tally())}`,
    [['Play again', () => play({ ...s, seed: undefined, rival: undefined })], ['Challenge a friend', () => dare(s, r.points)], miss.length ? [`Practise ${miss.length === 1 ? 'the one' : `the ${miss.length}`} you missed`, () => play({ ...s, seed: undefined, rival: undefined, mode: 'calm', count: 0, ids: miss })] : null, ['Change quiz', () => app.go('setup')]], remember(miss));
}
function learned(r, s) {
  const firsts = r.results.filter(x => !x.again), good = firsts.filter(x => x.result === 'right').length, list = pool(app.all, { region: s.region, partial: app.settings.partial }), known = list.filter(c => status(app.know, c.id, s.skill) === 2).length, miss = unique(firsts.filter(x => x.result !== 'right').map(x => x.id));
  end(`<h1>${good === firsts.length ? 'All of them' : `${good} of ${firsts.length}`}</h1><p class="sum">right first time. ${s.skill === 'p' ? 'You can now place' : s.skill === 'f' ? 'You now know the flags of' : 'You now know the capitals of'} <b>${known} of ${list.length}</b> countries in ${where(s.region)}.</p><div class="bar big"><i style="width:${known / list.length * 100}%"></i></div><p class="small">A country counts as known once you get it right twice. It comes back later to make sure it stuck.</p>`,
    [['Practise more', () => practise(s.skill, s.region)], ['See my progress', () => app.go('progress')]], remember(miss));
}
/** buttons: [label, action], the first is the main one */
export function end(html, buttons, more = '') {
  const b = [...buttons.filter(Boolean), ['Home', () => app.back()]], e = $('#end'); e.innerHTML = `${html}<div class="acts">${b.map(([t], i) => `<button type="button" class="${i ? 'quiet' : 'primary'}">${esc(t)}</button>`).join('')}</div>${more}`;
  e.querySelectorAll('.acts button').forEach((x, i) => x.onclick = b[i][1]); wireRows(e); e.scrollTop = 0;
}
function dare(s, score) {
  const what = { place: 'find it on the map', name: 'name the country', flag: 'pick the flag', capital: 'name the capital' }[s.answer];
  share(`I scored ${s.mode === 'calm' ? score + '%' : score} on Landfall (${SEE[s.prompt].replace('a country lit up in yellow on the map', 'a place')}, ${what}, ${where(s.region)}). Same questions for you. Can you beat me?`, `${home()}#c=${toLink({ ...s, score })}`);
}
