// Start-up, moving between screens, settings and help.
import { createWorld } from './map.js';
import { sound } from './sound.js';
import { $, $$, app, body, store, setting, phone, touch, tap, Tap, pagePad, playPad, toast, untip, share, home as address, openDialog, plural, icon } from './ui.js';
import { SKILLS, CONTINENTS, MODES, PROMPTS, ANSWERS, pool, makeDistance, fromLink } from './logic.js';

const json = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
let world;
try {
  const [all, table] = await Promise.all([json('data/countries.json'), json('data/dist.json')]);
  app.all = all; all.forEach(c => app.byId.set(c.id, c)); app.km = makeDistance(all, table);
  world = app.world = await createWorld('map', all, { palette: app.settings.safe ? 'safe' : 'plain', progress: f => $('#loading').style.setProperty('--done', f) });
} catch (e) {
  console.error(e); const gl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  $('#loading').innerHTML = `<p>The map could not load.</p><p class="small">${gl ? 'Check your connection, then try again.' : 'This browser can’t draw the map because WebGL is off or missing. Try a recent Chrome, Safari, Firefox or Edge.'}</p><button type="button" class="primary">Try again</button>`; $('#loading button').onclick = () => location.reload(); throw e;
}
const { map } = world;
const { quiz, play, place, keys, drawSetup, setup } = await import('./quiz.js'), { mystery, playMystery, pickOnMap, dailyNote } = await import('./mystery.js'), { atlas, explore, card, cardOpen, wireExplore, drawRecall, recallRegion, drawProgress, known } = await import('./atlas.js');

/* ------------------------------------------------ screens */
const PAGES = ['start', 'setup', 'recall', 'progress', 'end'];
app.show = s => {
  app.screen = body.dataset.screen = s; for (const k of [...PAGES, 'play', 'explore']) $('#' + k).hidden = k !== s;
  toast(); untip(); $('#place').hidden = true; for (const k of ['card', 'find', 'tray']) delete body.dataset[k]; if (document.activeElement?.tagName === 'INPUT') document.activeElement.blur();
  world.setHover(null); world.spin = s === 'start'; world.labels(s === 'explore'); world.rings(['play', 'explore', 'progress'].includes(s)); if (PAGES.includes(s)) $('#' + s).scrollTop = 0;
  if (s !== 'start' && !history.state?.inside) history.pushState({ inside: 1 }, ''); // so the phone's Back button returns to the start, not to another site
};
const stop = () => { quiz.stop(); mystery.stop(); atlas.stop(); };
app.home = () => { stop(); world.clear(); app.show('start'); drawStart(); world.view('world', pagePad(), 1400); };
app.back = () => { if (history.state?.inside) history.back(); else app.home(); };
app.go = s => {
  stop(); world.clear(); app.show(s);
  if (s === 'setup') { drawSetup(); world.view(setup.region, pagePad(), 1200); } else if (s === 'recall') { drawRecall(); world.view(recallRegion(), pagePad(), 1200); } else if (s === 'progress') drawProgress();
};
addEventListener('popstate', () => { if ($('#dialog').open) { $('#dialog').close(); history.pushState({ inside: 1 }, ''); } else if (app.screen !== 'start') app.home(); });

/* ------------------------------------------------ start */
function drawStart() {
  const d = dailyNote(), k = known('p'), met = Object.keys(app.know).length, fresh = !store.get('played', 0) && !met; $('#s-daily').textContent = d.text; $('#go-daily').classList.toggle('done', d.done);
  $('#warm').hidden = !fresh; $('#s-know').hidden = fresh; $('#s-know').innerHTML = `<span class="bar"><i style="width:${k.n / k.of * 100}%"></i></span> You can place ${k.n} of ${k.of}`;
}
const WARM = ['US', 'BR', 'AU', 'IN', 'EG', 'CA', 'CN', 'FR', 'ZA', 'JP', 'IT', 'AR', 'MX', 'RU'];
$('#warm').onclick = () => play({ prompt: 'name', answer: 'place', style: 'type', region: 'world', count: 5, ids: [...WARM].sort(() => Math.random() - .5).slice(0, 5), warm: true, mode: 'calm' });
$('#go-daily').onclick = () => playMystery(true); $('#go-quiz').onclick = () => app.go('setup'); $('#go-learn').onclick = () => app.go('progress'); $('#go-recall').onclick = () => app.go('recall'); $('#go-explore').onclick = explore;

/* ------------------------------------------------ help and settings */
function help() {
  openDialog('How to play', `
  <h3>Moving the map</h3><p>${touch ? 'Drag with one finger to turn the globe. Pinch with two fingers to zoom. Double-tap to zoom in.' : 'Drag to turn the globe. Scroll, or use the + and − buttons, to zoom.'} Small countries have a <b>white circle</b>: ${tap} the circle.</p>
  <h3>The games</h3><dl>
  <dt>Mystery country</dt><dd>One country is hidden. Guess any country: the map turns <b>red when you are close</b> and blue when you are far, and an arrow shows which way to look. Everybody gets the same country each day.</dd>
  <dt>Quiz</dt><dd>You choose what you see (a flag, a name, a capital, an outline) and how you answer (on the map, or by name, flag or capital).</dd>
  <dt>Practise</dt><dd>We show you new countries, then ask about them. The ones you miss come back sooner, the ones you know come back later.</dd>
  <dt>Name them all</dt><dd>Type every country you can remember.</dd></dl>
  <h3>Points in a relaxed quiz</h3><table><tr><td>Right first time</td><td>3 points</td></tr><tr><td>Second try</td><td>2 points</td></tr><tr><td>Third try</td><td>1 point</td></tr><tr><td>Using a hint</td><td>1 point less</td></tr></table>
  <p>After a wrong answer on the map, we tell you how far to go and in which direction. In “60 seconds” and “Three lives” you get one try for each country and one point for each right answer.</p>
  ${touch ? '' : '<h3>Keys</h3><p><kbd>1</kbd> to <kbd>4</kbd> pick an answer, <kbd>Enter</kbd> goes on, <kbd>H</kbd> gives a hint.</p>'}
  <h3>Which countries?</h3><p>The 193 members of the United Nations, Vatican City and Palestine, plus Kosovo and Taiwan, which you can switch off in settings. Territories such as Greenland count as the country they belong to.</p>`);
}
let install = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
function settings() {
  const S = app.settings, sw = (id, on, t, d) => `<label class="switch"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
  const app_ = matchMedia('(display-mode: standalone)').matches, ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const d = openDialog('Settings', sw('x-snd', sound.on, 'Sound', 'A note for right and wrong answers') + sw('x-auto', S.auto, 'Go on by itself', 'Move to the next question after a right answer') + sw('x-mot', world.motion, 'Moving water', 'Turn off to save battery') + sw('x-safe', S.safe, 'Colour-blind colours', 'Blue, yellow and orange instead of green, orange and red') + sw('x-part', S.partial, 'Kosovo and Taiwan', 'Include these two, which are not UN members') +
    (app_ ? '' : install ? '<button type="button" class="quiet wide" id="x-app">Install Landfall as an app</button>' : ios ? '<p class="small">To add Landfall to your home screen, open your browser’s Share menu and choose “Add to Home Screen”.</p>' : '') + '<button type="button" class="quiet wide" id="x-share">Share Landfall with a friend</button><button type="button" class="quiet wide danger" id="x-wipe">Erase my progress and scores</button>');
  const on = (id, f) => d.querySelector(id).onchange = e => f(e.target.checked);
  on('#x-snd', v => { sound.on = v; if (v) sound.play('right'); }); on('#x-auto', v => setting('auto', v)); on('#x-mot', v => { world.motion = v; store.set('motion', v); });
  on('#x-safe', v => { setting('safe', v); body.toggleAttribute('data-safe', v); world.palette = v ? 'safe' : 'plain'; }); on('#x-part', v => { setting('partial', v); redraw(); });
  const a = d.querySelector('#x-app'); if (a) a.onclick = async () => { install.prompt(); await install.userChoice; install = null; d.close(); }; d.querySelector('#x-share').onclick = () => { d.close(); share('Landfall: learn every country in the world by playing.', address()); };
  const w = d.querySelector('#x-wipe'); w.onclick = () => { if (!w.dataset.sure) { w.dataset.sure = 1; w.textContent = 'Press again to erase everything'; return; } for (const k of ['know', 'best', 'daily', 'tips', 'played']) try { localStorage.removeItem('landfall.' + k); } catch { /* nothing saved */ } for (const k of Object.keys(app.know)) delete app.know[k]; d.close(); app.screen === 'start' ? redraw() : app.back(); };
}
const redraw = () => ({ start: drawStart, setup: drawSetup, recall: drawRecall, progress: () => drawProgress(false) })[app.screen]?.();
$$('[data-help]').forEach(b => b.onclick = help); $$('[data-settings]').forEach(b => b.onclick = settings); $$('[data-back]').forEach(b => b.onclick = () => app.back());

/* ------------------------------------------------ the map */
const canHover = matchMedia('(hover: hover)').matches; let hv = 0, held, lastTap = -1e9;
const press = e => { const id = world.at(e.point, quiz.round?.target?.id); if (app.screen === 'explore') card(id); else if (app.screen === 'play') mystery.on ? pickOnMap(e.point, id) : place(e.point, id); };
map.on('click', e => { // on a touch screen, wait a moment in case this is the first half of a double-tap to zoom: that must not count as an answer
  if (!touch || !(app.screen === 'play' && body.hasAttribute('data-find'))) return press(e);
  const t = e.originalEvent.timeStamp, twice = t - lastTap < 320; lastTap = twice ? -1e9 : t; clearTimeout(held); held = null; if (!twice) held = setTimeout(() => { held = null; press(e); }, 270);
});
map.on('movestart', () => { if (held && map.isZooming()) { clearTimeout(held); held = null; } });
map.on('mousemove', e => { if (!canHover || !(app.screen === 'explore' || app.screen === 'play' && body.hasAttribute('data-find') && !quiz.round?.done)) return world.setHover(null); const n = performance.now(); if (n - hv < 40 || map.isMoving()) return; hv = n; world.setHover(world.at(e.point) || null); });
map.on('mouseout', () => world.setHover(null)); map.on('mousedown', () => world.spin = false); map.on('touchstart', () => world.spin = false);
$('#zin').onclick = () => map.zoomIn(); $('#zout').onclick = () => map.zoomOut();
$('#zfit').onclick = () => { const s = quiz.round?.setup; world.view(s && !s.ids ? s.region : 'world', app.screen === 'play' ? playPad() : undefined, 1200); };
world.motion = store.get('motion', world.motion); body.toggleAttribute('data-safe', !!app.settings.safe);
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#dialog').open) return; keys(e, e.target.tagName === 'INPUT' && !['radio', 'checkbox'].includes(e.target.type));
  if (e.key === 'Escape') { if (app.screen === 'explore' && cardOpen()) card(null); else if (!['start', 'play'].includes(app.screen)) app.back(); }
});
/* Phone keyboards: some browsers shrink the page, others slide the keyboard over it. Keep the answer box above it either way. */
const vv = window.visualViewport; let base = 0;
const fit = () => { if (!vv) return; const under = Math.max(0, innerHeight - vv.height - vv.offsetTop), zoomed = vv.scale > 1.05; body.style.setProperty('--kb', (zoomed ? 0 : under) + 'px'); body.style.setProperty('--vt', (zoomed ? 0 : vv.offsetTop) + 'px'); base = Math.max(base, innerHeight); body.toggleAttribute('data-kb', !zoomed && (under > 120 || touch && phone() && base - innerHeight > 120)); };
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); addEventListener('orientationchange', () => { base = 0; }); fit();
let rz, width = innerWidth; addEventListener('resize', () => { fit(); clearTimeout(rz); rz = setTimeout(() => { if (width === innerWidth && touch) return; width = innerWidth; const s = app.screen; if (PAGES.includes(s) && s !== 'end') world.view(s === 'setup' ? setup.region : s === 'recall' ? recallRegion() : 'world', pagePad(), 300); else if (s === 'play') $('#zfit').click(); }, 200); });

/* ------------------------------------------------ begin */
wireExplore(); globalThis.landfall = { app, world, get round() { return quiz.round; }, get mystery() { return mystery.answer; } };
if (history.state?.inside) history.replaceState(null, ''); app.home(); world.view('world', pagePad(), 0);
function challenge() {
  const c = location.hash.startsWith('#c=') && fromLink(location.hash.slice(3)); if (!c) return;
  const used = () => { if (location.hash.startsWith('#c=')) history.replaceState(history.state, '', location.pathname + location.search); }; // the link stays until it is taken or closed, so a reload does not lose it
  const { seed, score, ...s } = c, n = pool(app.all, s).length, d = openDialog('You’ve been challenged', `<p>Your friend scored <b>${s.mode === 'calm' ? score + '%' : score}</b>. You get the same questions in the same order.</p><dl class="plain"><dt>You see</dt><dd>${PROMPTS[s.prompt]}</dd><dt>You</dt><dd>${ANSWERS[s.answer]}</dd><dt>Where</dt><dd>${CONTINENTS[s.region]}</dd><dt>Length</dt><dd>${s.mode === 'calm' ? plural(s.count && s.count < n ? s.count : n, 'country', 'countries') : MODES[s.mode]}</dd></dl><button type="button" class="primary wide" id="x-dare">Take the challenge</button>`);
  d.addEventListener('close', used, { once: true });
  d.querySelector('#x-dare').onclick = () => { used(); d.close(); play({ ...s, seed, rival: score }); };
}
challenge(); addEventListener('hashchange', challenge);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* works without */ });
