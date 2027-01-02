// Name them all, explore, and your progress.
import { $, $$, app, body, esc, store, phone, tap, Tap, pagePad, playPad, flag, row, radios, say, tip, untip, clock, plural, where, suggest } from './ui.js';
import { sound } from './sound.js';
import { end, practise } from './quiz.js';
import { CONTINENTS, SKILLS, pool, judge, recall, status, due, dayOf } from './logic.js';

const { byId } = app; let memory = null, shown = null;
export const atlas = { stop() { memory = null; } };

/* ------------------------------------------------ name them all */
let rregion = store.get('recall', 'world');
export function drawRecall() {
  radios($('#r-region'), 'rregion', Object.entries(CONTINENTS), { value: rregion }); const n = pool(app.all, { region: rregion, partial: app.settings.partial }).length, b = store.get('best', {})['recall/' + rregion];
  $('#r-go').textContent = `Start: ${n} countries`; $('#r-best').textContent = b != null ? `Your best: ${b}` : '';
}
$('#recall').addEventListener('change', e => { rregion = e.target.value; store.set('recall', rregion); drawRecall(); $(`[name=rregion][value=${rregion}]`).focus({ preventScroll: true }); app.world.view(rregion, pagePad(), 1300); });
$('#recall').addEventListener('submit', e => { e.preventDefault(); playMemory(); });
export const recallRegion = () => rregion;
function playMemory() {
  const list = pool(app.all, { region: rregion, partial: app.settings.partial }), m = memory = { all: list, found: new Set(), t0: Date.now(), region: rregion }, { world } = app; world.clear(); app.show('play'); body.dataset.tray = '';
  $('#ask').innerHTML = `<div class="meter"><span><b id="m-n">0</b> of ${list.length}</span><span id="m-t">0:00</span><span class="grow"></span><button type="button" class="quiet" id="stop">Finish</button></div><div class="track"><i style="width:0"></i></div>`;
  $('#tray').innerHTML = `<button type="button" class="press" hidden></button><form autocomplete="off"><input aria-label="Country name" placeholder="Type a country${rregion === 'world' ? '' : ' in ' + CONTINENTS[rregion]}" autocorrect="off" spellcheck="false" enterkeyhint="go"><button class="primary">Add</button></form>`;
  const inp = $('#tray input'), press = $('#tray .press'); inp.focus({ preventScroll: true });
  const take = c => { m.found.add(c.id); world.mark(c.id, 'right'); world.tell([...m.found]); inp.value = ''; press.hidden = true; sound.play('right', m.found.size % 8); $('#m-n').textContent = m.found.size; $('#ask .track i').style.width = m.found.size / list.length * 100 + '%'; if (!world.front(c.an) || world.map.getZoom() > 3) world.fly({ center: c.an, zoom: Math.min(world.map.getZoom(), 3) }, 700); if (m.found.size === list.length) endMemory(); };
  const look = enter => {
    const { hit, wait } = recall(inp.value, app.all, m.found); press.hidden = true;
    if (!hit) { if (enter && inp.value.trim()) { const near = list.filter(c => !m.found.has(c.id) && judge(inp.value, c, app.all).ok); near.length === 1 ? take(near[0]) : say('No country by that name', { bad: true }); } return; }
    if (!list.includes(hit)) return enter && say(`${hit.n} isn’t in this set`, { bad: true }); if (m.found.has(hit.id)) return enter && (say(`You already have ${hit.n}`), inp.select());
    if (wait && !enter) { press.textContent = `Add ${hit.n}`; press.hidden = false; press.onclick = () => { take(hit); inp.focus(); }; return; } take(hit);
  };
  inp.oninput = () => { untip(); look(false); }; $('#tray form').onsubmit = e => { e.preventDefault(); look(true); }; $('#stop').onclick = () => m.found.size ? endMemory() : app.back();
  const tick = setInterval(() => { if (memory !== m) return clearInterval(tick); const t = $('#m-t'); if (t) t.textContent = clock((Date.now() - m.t0) / 1000); }, 500);
  requestAnimationFrame(() => world.view(rregion, playPad(), 1200)); tip('recall', 'Type a name and it fills in on the map by itself. Small spelling slips are fine if you press <b>Add</b>.');
}
function endMemory() {
  const m = memory, { world } = app, s = Math.floor((Date.now() - m.t0) / 1000), miss = m.all.filter(c => !m.found.has(c.id)); memory = null; sound.play('end'); app.show('end'); world.tell([]); miss.forEach(c => world.mark(c.id, 'missed')); world.view(m.region, pagePad(), 1500);
  const k = 'recall/' + m.region, best = store.get('best', {}), old = best[k]; if (old == null || m.found.size > old) { best[k] = m.found.size; store.set('best', best); } store.set('played', store.get('played', 0) + 1);
  end(`<h1>${m.found.size} of ${m.all.length}</h1><p class="sum">in ${s < 60 ? plural(s, 'second') : `${Math.floor(s / 60)} min ${s % 60} s`}.${old != null ? m.found.size > old ? ` Up from your best of ${old}.` : ` Your best is ${old}.` : ''}</p>`, [['Try again', playMemory], ['Change area', () => app.go('recall')]], miss.length ? `<h2>${plural(miss.length, 'country', 'countries')} you left out</h2><p class="small">${Tap} one to see it on the map.</p><ul>${miss.map(row).join('')}</ul>` : '');
}

/* ------------------------------------------------ explore */
export function explore() { app.world.clear(); app.show('explore'); app.world.view('world', { top: 0, bottom: 0, left: 0, right: 0 }, 1300); tip('explore', `${Tap} a country to read about it. Zoom in close to see cities, fields and waves.`); }
const people = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' million' : (n < 1000 ? n : Math.round(n / 100) * 100).toLocaleString('en');
export function card(id, go) {
  const i = id && app.world.info(id), el = $('#place'); untip(); app.world.clear(); shown = id; if (!i) { el.hidden = true; delete body.dataset.card; return; } const c = byId.get(i.play ? id : i.sov); app.world.mark(id, 'target'); body.dataset.card = '';
  const facts = () => [['Capital', c.cap[0]], ['People', people(c.pop)], ['Area', `${c.km2 < 10 ? c.km2 : Math.round(c.km2).toLocaleString('en')} km²`], [c.lang.length > 1 ? 'Languages' : 'Language', c.lang.join(', ')], ['Money', c.cur.join(', ')]];
  el.innerHTML = `<button type="button" class="x" aria-label="Close">×</button>` + (i.play ? `<div class="top">${flag(c.id)}<h2>${esc(c.n)}</h2></div><dl>${facts().map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}<div class="nb">${c.nb.length ? `<span>Borders</span>${c.nb.map(n => `<button type="button" data-nb="${n}">${esc(byId.get(n).n)}</button>`).join('')}` : '<span>No land borders</span>'}</div>` : `<div class="top">${c ? flag(c.id) : ''}<h2>${esc(i.name)}</h2></div><p class="note">${c ? `Belongs to ${esc(c.n)}. In the games it counts as ${esc(c.n)}.` : 'Not one of the countries in the games, so you won’t be asked for it.'}</p>`);
  el.hidden = false; el.scrollTop = 0; el.querySelector('.x').onclick = () => card(null); el.querySelectorAll('[data-nb]').forEach(b => b.onclick = () => card(b.dataset.nb, true));
  if (go && i.play) requestAnimationFrame(() => app.world.frame(c, { max: 6, pad: phone() ? { top: 80, bottom: el.offsetHeight + 24, left: 20, right: 20 } : { top: 30, bottom: 30, left: el.offsetWidth + 40, right: 70 } }));
}
export const cardOpen = () => !$('#place').hidden;
export function wireExplore() {
  const inp = $('#find-in'); suggest($('#find'), { list: () => app.all, pick: c => { inp.value = ''; inp.blur(); card(c.id, true); } });
  $('#lucky').onclick = () => { const list = app.all.filter(c => c.id !== shown); card(list[Math.floor(Math.random() * list.length)].id, true); };
}

/* ------------------------------------------------ progress and practice */
let view = { skill: 'p', region: 'world', ...store.get('progress', {}) };
export const known = (s, region = 'world') => { const l = pool(app.all, { region, partial: app.settings.partial }); return { n: l.filter(c => status(app.know, c.id, s) === 2).length, of: l.length }; };
export function drawProgress(move = true) {
  const { skill, region } = view, { world } = app, list = pool(app.all, { region, partial: app.settings.partial }), k = known(skill, region), wait = due(app.know, list, skill, dayOf()).length, learning = list.filter(c => status(app.know, c.id, skill) === 1).length, fresh = list.length - k.n - learning;
  radios($('#g-skill'), 'skill', Object.entries(SKILLS), { value: skill }); radios($('#g-region'), 'gregion', Object.entries(CONTINENTS), { value: region });
  $('#g-sum').innerHTML = `<div class="bar big"><i style="width:${k.n / k.of * 100}%"></i><i class="half" style="width:${learning / k.of * 100}%"></i></div><p class="legend"><span class="k"><b>${k.n}</b> known</span><span class="l"><b>${learning}</b> learning</span><span class="n"><b>${fresh}</b> not met yet</span></p>`;
  $('#g-say').textContent = wait ? `${plural(wait, 'country is', 'countries are')} ready to go over again.` : fresh ? 'We show you each new country first, then ask you about it.' : k.n === k.of ? 'You know them all. Keep them fresh.' : 'We start with the ones you find hardest.';
  $('#g-each').innerHTML = Object.entries(CONTINENTS).slice(1).map(([r, n]) => { const x = known(skill, r); return `<li><button type="button" data-r="${r}"><span>${n}</span><span class="bar"><i style="width:${x.n / x.of * 100}%"></i></span><small>${x.n} of ${x.of}</small></button></li>`; }).join('');
  $$('#g-each button').forEach(b => b.onclick = () => set('region', b.dataset.r)); $('#g-each').hidden = region !== 'world';
  world.clear(); for (const c of list) { const s = status(app.know, c.id, skill); if (s) world.mark(c.id, s === 2 ? 'right' : 'late'); } if (move) world.view(region, pagePad(), 1200);
}
function set(k, v) { view[k] = v; store.set('progress', view); drawProgress(k === 'region'); $(`[name=${k === 'skill' ? 'skill' : 'gregion'}][value=${v}]`)?.focus({ preventScroll: true }); }
$('#progress').addEventListener('change', e => { if (e.target.name === 'skill') set('skill', e.target.value); if (e.target.name === 'gregion') set('region', e.target.value); });
$('#g-go').onclick = () => practise(view.skill, view.region);
