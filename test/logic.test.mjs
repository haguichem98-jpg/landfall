import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { norm, judge, recall, options, Round, pool, mulberry, twin, distance } from '../js/logic.js';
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
  const r = new Round(all, { prompt: 'name', answer: 'place', region: 'af', count: 4 }, mulberry(1)); assert.equal(r.total, 4); assert.ok(r.queue.every(c => c.ct === 'af'));
  assert.equal(r.answer(true), 'right'); assert.equal(r.points, 3); assert.equal(r.answer(true), null); assert.ok(r.next());
  r.answer(false); assert.equal(r.answer(true), 'right'); assert.equal(r.points, 5); r.next();
  r.hint(); assert.ok(!r.hint()); r.answer(false); r.answer(false); assert.equal(r.answer(true), 'right'); assert.equal(r.points, 6); r.next();
  assert.equal(r.answer(false), 'again'); assert.equal(r.answer(false), 'again'); assert.equal(r.answer(false), 'out'); assert.ok(!r.next()); assert.deepEqual(r.tally(), { right: 1, late: 2, missed: 1 });
});
test('edit distance counts a swap as one', () => { assert.equal(distance('brazli', 'brazil'), 1); assert.equal(distance('abc', 'abc'), 0); });
