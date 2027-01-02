import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { norm, judge, recall, options, Round, pool, mulberry, twin, distance, plan, grade, status, due, skillsOf, makeDistance, heat, HEAT, bearing, compass, mysteryOf, toLink, fromLink, hasLevels, EASY } from '../js/logic.js';
const all = JSON.parse(fs.readFileSync(new URL('../data/countries.json', import.meta.url))), C = id => all.find(c => c.id === id);
const ok = (t, id, k) => judge(t, C(id), all, k).ok;

test('data: 197 countries, each with flag, capital, position and outline', () => {
  assert.equal(all.length, 197); assert.equal(pool(all, { partial: false }).length, 195);
  const topo = JSON.parse(fs.readFileSync(new URL('../data/countries.topo.json', import.meta.url)));
  const ids = new Set(topo.objects.countries.geometries.map(g => g.properties.id));
  for (const c of all) { assert.ok(fs.existsSync(new URL(`../flags/${c.id.toLowerCase()}.svg`, import.meta.url)), c.id); assert.ok(c.cap.length && c.cap[0], c.n); assert.ok(ids.has(c.id), c.n); assert.equal(c.cl.length, 2); assert.ok(c.pop > 0 && c.km2 > 0, c.n); }
});
test('names and capitals are unambiguous', () => {
  for (const kind of ['n', 'cap']) { const seen = new Map(); for (const c of all) for (const x of new Set((kind === 'n' ? [c.n, ...c.al] : c.cap).map(norm))) { const s = seen.get(x); if (s && !(kind === 'cap' && x === 'jerusalem')) assert.fail(`${x}: ${s} / ${c.n}`); seen.set(x, c.n); } }
});
test('every country accepts its own name, aliases and capitals', () => { for (const c of all) { for (const x of [c.n, ...c.al]) assert.ok(judge(x, c, all).ok, x); for (const x of c.cap) assert.ok(judge(x, c, all, 'capital').ok, x); } });
test('forgives accents, case, articles and small typos', () => {
  assert.ok(ok('cote divoire', 'CI')); assert.ok(ok('IVORY COAST', 'CI')); assert.ok(ok('the gambia', 'GM')); assert.ok(ok('St. Lucia', 'LC')); assert.ok(ok('trinidad & tobago', 'TT'));
  assert.ok(ok('Kyrgistan', 'KG')); assert.ok(ok('Philipines', 'PH')); assert.ok(ok('sao tome and principe', 'ST')); assert.ok(ok('Untied States', 'US'));
  assert.ok(ok('brasilia', 'BR', 'capital')); assert.ok(ok('washington dc', 'US', 'capital')); assert.ok(ok('la paz', 'BO', 'capital')); assert.ok(ok('Malabo', 'GQ', 'capital'));
});
test('never confuses one country with another', () => {
  for (const [t, id] of [['Niger', 'NG'], ['Nigeria', 'NE'], ['Austria', 'AU'], ['Iran', 'IQ'], ['Slovakia', 'SI'], ['Dominica', 'DO'], ['Guinea', 'GW'], ['Mali', 'MW'], ['Congo', 'CD'], ['Zambia', 'GM']]) assert.ok(!ok(t, id), `${t} → ${id}`);
  for (const a of all) for (const b of all) if (a !== b) assert.ok(!judge(a.n, b, all).ok, `${a.n} counted as ${b.n}`);
  assert.equal(judge('Nigeria', C('NE'), all).other.id, 'NG'); assert.ok(!ok('', 'FR'));
});
test('recall waits when a longer name is still possible', () => {
  assert.equal(recall('niger', all, new Set()).wait, true); assert.equal(recall('niger', all, new Set(['NG'])).wait, false); assert.equal(recall('france', all, new Set()).hit.id, 'FR'); assert.equal(recall('franc', all, new Set()).hit, undefined);
});
test('options: four different countries, answer included, no twin flags', () => {
  const r = mulberry(4); for (const c of all) for (const k of ['flag', 'name', 'capital']) { const o = options(c, all, k, r); assert.equal(new Set(o.map(x => x.id)).size, 4); assert.ok(o.includes(c)); for (const x of o) assert.ok(!o.some(y => y.id === twin(x.id)), c.n); }
});
test('scoring: 3, 2, 1, then out; hints cost one', () => {
  const r = new Round(all, { prompt: 'name', answer: 'place', region: 'af', count: 4 }, mulberry(1)); assert.equal(r.total, 4); assert.ok(r.queue.every(({ c }) => c.ct === 'af'));
  assert.equal(r.answer(true), 'right'); assert.equal(r.points, 3); assert.equal(r.answer(true), null); assert.ok(r.next());
  r.answer(false); assert.equal(r.answer(true), 'right'); assert.equal(r.points, 5); r.next();
  r.hint(); assert.ok(!r.hint()); r.answer(false); r.answer(false); assert.equal(r.answer(true), 'right'); assert.equal(r.points, 6); r.next();
  assert.equal(r.answer(false), 'again'); assert.equal(r.answer(false), 'again'); assert.equal(r.answer(false), 'out'); assert.ok(!r.next()); assert.deepEqual(r.tally(), { right: 1, late: 2, missed: 1 });
});
test('edit distance counts a swap as one', () => { assert.equal(distance('brazli', 'brazil'), 1); assert.equal(distance('abc', 'abc'), 0); });

const D = makeDistance(all, JSON.parse(fs.readFileSync(new URL('../data/dist.json', import.meta.url))));
test('distances: complete, symmetric and sensible', () => {
  for (const a of all) for (const b of all) { const d = D(a.id, b.id); assert.ok(Number.isInteger(d) && d >= 0 && d < 20050, `${a.n} ${b.n} ${d}`); assert.equal(d, D(b.id, a.id)); if (a !== b) assert.equal(d === 0, a.nb.includes(b.id), `${a.n} ${b.n}`); }
  assert.ok(Math.abs(D('FR', 'GB') - 33) < 4); assert.ok(D('FR', 'BR') > 5000); assert.ok(D('IT', 'TN') < 90); assert.equal(D('CA', 'US'), 0);
  for (const c of all) assert.ok(c.cur.length, c.n);
});
test('heat and direction', () => {
  assert.equal(HEAT[heat(0)].name, 'Next door'); assert.equal(HEAT[heat(1)].name, 'Hot'); assert.equal(HEAT[heat(19000)].name, 'Freezing');
  const go = (a, b) => compass(bearing(C(a).an, C(b).an)); assert.equal(go('FR', 'DZ'), 'south'); assert.equal(go('EG', 'SA'), 'east'); assert.equal(go('AR', 'PE'), 'north-west'); assert.equal(go('NZ', 'AU'), 'north-west'); assert.equal(go('GE', 'AL'), 'west');
});
test('mystery country: same for everyone, no repeats in a cycle', () => {
  const start = 195 * 100, seen = new Set(); for (let d = start; d < start + 195; d++) { const c = mysteryOf(all, d); assert.equal(c, mysteryOf(all, d)); assert.ok(!c.opt); seen.add(c.id); } assert.equal(seen.size, 195);
});
test('well-known level: offered where it makes sense, and never empty', () => {
  for (const id of EASY) assert.ok(C(id), id);
  for (const region of ['world', 'af', 'as', 'eu', 'na', 'sa', 'oc']) { const e = pool(all, { region, level: 'easy' }).length, n = pool(all, { region }).length; assert.ok(e >= 8, region); assert.equal(e < n, hasLevels(all, { region })); }
});
test('against the clock: one try each, never runs out of countries', () => {
  const r = new Round(all, { prompt: 'name', answer: 'flag', region: 'sa', mode: 'clock' }, mulberry(3)); assert.equal(r.tries, 1); assert.ok(!r.hint());
  for (let i = 0; i < 40; i++) { const t = r.target; assert.ok(t && r.opts.length === 4); assert.equal(r.answer(i % 2 === 0), i % 2 ? 'out' : 'right'); assert.ok(r.next()); assert.notEqual(r.target, t); } assert.equal(r.points, 20);
});
test('three lives: the third mistake ends it', () => {
  const r = new Round(all, { prompt: 'flag', answer: 'place', region: 'world', mode: 'lives' }, mulberry(3)); r.answer(true); r.next(); r.answer(false); assert.equal(r.lives, 2); assert.ok(r.next()); r.skip(); assert.ok(!r.last); r.next(); r.answer(false); assert.ok(r.last); assert.ok(!r.next()); assert.equal(r.right, 1);
  const s = new Round(all, { prompt: 'flag', answer: 'place', region: 'sa', mode: 'lives' }); let n = 0; do { s.answer(true); n++; } while (s.next()); assert.equal(n, 12);
});
test('what you know: boxes climb on right answers, fall on a miss', () => {
  const k = {}; assert.deepEqual(skillsOf({ prompt: 'flag', answer: 'place' }), ['f', 'p']); assert.deepEqual(skillsOf({ prompt: 'name', answer: 'name' }), []);
  grade(k, 'FR', ['p'], 'right', 100); assert.equal(status(k, 'FR', 'p'), 1); assert.equal(status(k, 'FR', 'f'), 0); grade(k, 'FR', ['p'], 'right', 100); assert.equal(status(k, 'FR', 'p'), 2); assert.deepEqual(k.FR.p, [2, 103]);
  grade(k, 'FR', ['p'], 'right', 101); assert.deepEqual(k.FR.p, [2, 103]); grade(k, 'FR', ['p'], 'right', 103); assert.deepEqual(k.FR.p, [3, 110]);
  assert.equal(due(k, all, 'p', 109).length, 0); assert.equal(due(k, all, 'p', 110).length, 1); grade(k, 'FR', ['p'], 'missed', 110); assert.equal(status(k, 'FR', 'p'), 1); assert.equal(due(k, all, 'p', 110).length, 1);
});
test('practice: introduces new countries before asking, brings misses back once', () => {
  const k = {}, p = plan(all, k, { skill: 'f' }, 10, mulberry(2)); const met = new Set();
  for (const q of p) { if (q.meet) met.add(q.c.id); else assert.ok(met.has(q.c.id), q.c.n); } assert.equal(p.filter(q => !q.meet).length, 10); p.forEach((q, i) => i && !q.meet && !p[i - 1].meet && assert.notEqual(q.c, p[i - 1].c));
  const r = new Round(all, { mode: 'learn', plan: p }, mulberry(1)); let asked = 0, first = true; do { if (r.q.meet) { assert.equal(r.answer(true), null); continue; } asked++; if (first) { r.skip(); first = false; } else r.answer(true); } while (r.next()); assert.equal(asked, 11); assert.equal(r.results.at(-1).again, true);
  for (const c of all) for (const s of ['p', 'f', 'c']) grade(k, c.id, [s], 'right', 1); for (const s of ['p', 'f', 'c']) assert.equal(plan(all, k, { skill: s }, 1).length, 10); // all met, none due: still something to do
  for (const c of all.slice(0, 30)) grade(k, c.id, ['p'], 'missed', 5); assert.ok(plan(all, k, { skill: 'p' }, 5).every(q => !q.meet));
});
test('challenge links survive the trip and reject nonsense', () => {
  const s = { prompt: 'flag', answer: 'name', style: 'choose', region: 'af', count: 10, level: 'all', mode: 'calm', partial: false, seed: 12345, score: 80 };
  assert.deepEqual(fromLink(toLink(s)), s); const go = x => new Round(all, x, mulberry(x.seed)).queue.map(q => q.c.id).join(); assert.equal(go(s), go(fromLink(toLink(s))));
  for (const bad of ['', 'a.b', toLink({ ...s, prompt: 'x' }), toLink({ ...s, answer: 'flag' }), toLink({ ...s, region: 'constructor' }), toLink({ ...s, seed: -1 }), toLink({ ...s, count: '<b>' })]) assert.equal(fromLink(bad), null, bad);
});
test('shape quiz leaves out countries without a usable outline', () => {
  assert.equal(pool(all, { prompt: 'shape' }).length, 188); assert.equal(pool(all, { prompt: 'flag' }).length, 197); assert.ok(!new Round(all, { prompt: 'shape', answer: 'name', region: 'world', style: 'type' }).queue.some(q => q.c.id === 'VA'));
});
