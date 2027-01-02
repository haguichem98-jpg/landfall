// The mystery country: guess any country and learn how far away the hidden one is. One a day for everybody, or as many as you like.
import { $, app, body, esc, store, phone, short, tap, Tap, pagePad, playPad, flag, icon, say, tip, untip, share, home, plural, suggest } from './ui.js';
import { sound } from './sound.js';
import { end } from './quiz.js';
import { CONTINENTS, HEAT, heat, bearing, compass, roughly, mysteryOf, dayOf, pool } from './logic.js';

let game = null; export const mystery = { get on() { return !!game; }, stop() { game = null; }, get answer() { return game?.c; } };
const today = () => dayOf(), saved = () => store.get('daily', {});
/** What the start screen says about today's country. */
export function dailyNote() {
  const s = saved(), t = today(), run = s.won >= t - 1 && s.run > 1 ? ` ${s.run} days in a row.` : '';
  return s.day === t && s.over ? { done: true, text: s.won === t ? `Found today’s in ${plural(s.g.length, 'guess', 'guesses')}.${run} A new one comes tomorrow.` : 'A new one comes tomorrow.' } : { done: false, text: s.day === t && s.g?.length ? `You’ve made ${plural(s.g.length, 'guess', 'guesses')}. Carry on.` : `Guess any country and see how far off you are.${run}` };
}
export function playMystery(daily = true) {
  const t = today(), s = saved(), again = daily && s.day === t, list = pool(app.all, { partial: false });
  const c = daily ? mysteryOf(app.all, t) : list[Math.floor(Math.random() * list.length)];
  game = { daily, day: t, c, g: again ? s.g.filter(i => app.byId.has(i)) : [], hints: again ? s.hints || 0 : 0, over: again && !!s.over, pick: null };
  app.world.clear(); app.show('play'); body.dataset.tray = ''; body.dataset.find = ''; for (const i of game.g) paint(i);
  if (game.over) return finish(true);
  $('#tray').innerHTML = `<button type="button" class="press" id="m-go" hidden></button><form><input id="m-in" aria-label="Guess a country" placeholder="Guess any country"><button class="primary">Guess</button></form>`;
  $('#m-go').onclick = () => game.pick && guess(game.pick);
  suggest($('#tray form'), { list: () => app.all, pick: guess, up: true }); $('#m-in').addEventListener('input', () => choose(null)); if (!phone() && tap === 'click') $('#m-in').focus({ preventScroll: true });
  draw(); requestAnimationFrame(() => app.world.view('world', playPad(), 1200));
  tip('mystery', `Start with any country: type it, or ${tap} it on the map. <b>Red is close, blue is far.</b>`);
}
const far = id => app.km(id, game.c.id), paint = id => app.world.mark(id, id === game.c.id ? 'right' : 'h' + heat(far(id)));
function choose(c) { // picked on the map, not yet guessed: a slip of the finger should not cost a guess
  if (game.pick) game.g.includes(game.pick.id) ? paint(game.pick.id) : app.world.mark(game.pick.id, ''); game.pick = c; const b = $('#m-go'); b.hidden = !c; if (c) { b.textContent = `Guess ${c.n}`; app.world.mark(c.id, 'target'); }
}
export function pickOnMap(p, id) {
  if (!game || game.over) return; const i = id && app.world.info(id), c = i && app.byId.get(i.play ? id : i.sov); if (!c) return choose(null);
  if (game.g.includes(c.id)) { choose(null); return say(`You’ve tried ${c.n}`, { at: p }); } $('#m-in').value = ''; choose(c);
}
function guess(c) {
  const G = game, inp = $('#m-in'); if (!G || G.over) return; choose(null); inp.value = '';
  if (G.g.includes(c.id)) return say(`You’ve already tried ${c.n}`);
  G.g.push(c.id); paint(c.id); app.world.tell(G.g); untip(); const won = c === G.c;
  if (won) { G.over = true; sound.play('end'); } else { const d = far(c.id), h = heat(d); sound.play(h < 2 ? 'right' : 'wrong', h === 0 ? 5 : 1); }
  save(won); if (won) { app.learn(c.id, ['p'], G.g.length <= 6 ? 'right' : 'late'); return finish(); }
  draw(); requestAnimationFrame(() => game === G && app.world.fly({ center: c.an, zoom: Math.min(Math.max(app.world.map.getZoom(), phone() ? 1.1 : 1.6), 3), padding: playPad() }, 900));
}
function save(won) {
  const G = game; if (!G.daily) return; const s = saved(), out = { ...s, day: G.day, g: G.g, hints: G.hints, over: G.over };
  if (won && s.won !== G.day) { out.run = s.won === G.day - 1 ? (s.run || 0) + 1 : 1; out.won = G.day; out.best = Math.max(s.best || 0, out.run); } store.set('daily', out);
}
const line = (id, last) => { const c = app.byId.get(id), d = far(id), h = HEAT[heat(d)], b = bearing(c.an, game.c.an); return `<li class="${last ? 'last' : ''}" style="--h:${h.color}"><i class="heat"></i><span class="who">${flag(id)}<b>${esc(c.n)}</b></span><span class="far">${d ? roughly(d) : 'Next door'}</span><span class="way" title="Look ${compass(b)}" aria-label="Look ${compass(b)}">${icon.arrow(b)}</span></li>`; };
const clues = () => { const { c, hints } = game; return [`It’s in ${CONTINENTS[c.ct]}.`, `It starts with ${[...c.n][0]}.`, `Its capital is ${c.cap[0]}.`].slice(0, hints); };
function draw() {
  const { g, hints, daily } = game, last = g.at(-1), rest = g.slice(0, -1).sort((a, b) => far(a) - far(b));
  $('#ask').innerHTML = `<div class="meter"><span>${daily ? 'Today’s mystery country' : 'Mystery country'}</span><span class="grow"></span><button type="button" class="quiet" id="stop">${daily ? 'Close' : 'Quit'}</button></div>
  <div class="body mystery">${g.length ? `<ol class="guesses" aria-live="polite" tabindex="0" aria-label="Your guesses, latest first, then closest first">${line(last, true)}${rest.map(i => line(i)).join('')}</ol>` : `<p class="do">Which country is hiding?</p><p class="sub">Guess any country. You’ll see how far away the hidden one is, and which way to look.</p><div class="scale" aria-hidden="true">${HEAT.slice().reverse().map(h => `<i style="background:${h.color}"></i>`).join('')}</div><p class="ends"><span>far</span><span>close</span></p>`}
  ${hints ? `<div class="clue">${esc(clues().join(' '))}</div>` : ''}<div class="row"><span class="tries">${g.length ? plural(g.length, 'guess', 'guesses') : 'As many guesses as you like'}</span>${g.length > 2 && hints < 3 ? '<button type="button" class="quiet" id="hint">Hint</button>' : ''}${g.length > 2 ? '<button type="button" class="quiet" id="give">Give up</button>' : ''}</div></div>`;
  $('#stop').onclick = () => app.back(); const h = $('#hint'), v = $('#give'); if (h) h.onclick = () => { game.hints++; save(); draw(); };
  if (v) v.onclick = () => { if (v.dataset.sure) { game.over = true; save(); sound.play('out'); return finish(); } v.dataset.sure = 1; v.textContent = 'Sure?'; setTimeout(() => { if (v.isConnected) { delete v.dataset.sure; v.textContent = 'Give up'; } }, 3000); };
}
function finish(revisit) {
  const G = game, { c, g, daily, hints } = G, won = g.includes(c.id), s = saved(); app.show('end'); game = null;
  for (const i of g) app.world.mark(i, i === c.id ? 'right' : 'h' + heat(app.km(i, c.id))); app.world.mark(c.id, won ? 'right' : 'missed'); app.world.tell([c.id]); app.world.frame(c, { pad: pagePad(), max: 3.6 });
  const trail = `<div class="trail" role="img" aria-label="How close each guess was">${g.map(i => `<i style="background:${i === c.id ? '#1f9d5c' : HEAT[heat(app.km(i, c.id))].color}" title="${esc(app.byId.get(i).n)}"></i>`).join('')}</div>`;
  const text = () => `Landfall mystery country, ${new Date(G.day * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}: ${won ? `found in ${plural(g.length, 'guess', 'guesses')}` : 'it got away'}${hints ? `, ${plural(hints, 'hint')}` : ''}\n${g.map(i => i === c.id ? '✅' : HEAT[heat(app.km(i, c.id))].dot).join('')}`;
  end(`<div class="found">${flag(c.id)}<div><p class="sub">${won ? 'You found it' : 'It was'}</p><h1>${esc(c.n)}</h1></div></div><p class="sum">${won ? `in ${plural(g.length, 'guess', 'guesses')}${hints ? ` and ${plural(hints, 'hint')}` : ''}.` : ''} Capital: ${esc(c.cap[0])}, in ${CONTINENTS[c.ct]}.${daily && s.run > 1 && s.won === G.day ? ` That’s <b>${s.run} days in a row</b>.` : ''}${daily ? ' A new country comes tomorrow.' : ''}</p>${trail}`,
    [[daily ? 'Play another' : 'Play again', () => playMystery(false)], daily ? ['Share result', () => share(text(), home())] : null]);
}
