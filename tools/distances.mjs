// data/dist.json: distance in km between the nearest points of every pair of countries (0 = they share a land border).
// Also adds each country's land neighbours ("nb") and currency ("cur", if a world-countries file is given) to data/countries.json.
// node tools/distances.mjs [path/to/world-countries/countries.json]
import fs from 'node:fs';
globalThis.self = globalThis; await import('../vendor/topojson-client.min.js');
const T = globalThis.topojson, at = f => new URL('../data/' + f, import.meta.url), read = f => JSON.parse(fs.readFileSync(at(f)));
const topo = read('countries.topo.json'), all = read('countries.json'), geoms = topo.objects.countries.geometries, idx = new Map(geoms.map((g, i) => [g.properties.id, i]));
const nb = T.neighbors(geoms), R = Math.PI / 180;
const xyz = ([x, y]) => [Math.cos(y * R) * Math.cos(x * R), Math.cos(y * R) * Math.sin(x * R), Math.sin(y * R)];
// Overseas parts that sit inside the country's outline but an ocean away: a guess near them should not read as 'next door'
const HOME = { FR: ([x, y]) => x > -6 && x < 10 && y > 41 && y < 52, NL: ([, y]) => y > 50 }, AWAY = { FR: ['BR', 'SR'], BR: ['FR'], SR: ['FR'] };
const CUR = { CU: ['Cuban peso'], FM: ['US dollar'], BG: ['Euro'], HR: ['Euro'], KH: ['Cambodian riel'], BS: ['Bahamian dollar'], BN: ['Brunei dollar'], PS: ['Israeli new shekel'], ZW: ['Zimbabwe Gold'], VE: ['Venezuelan bolívar'], GM: ['Gambian dalasi'], GE: ['Georgian lari'], MK: ['Macedonian denar'], BT: ['Bhutanese ngultrum'], KI: ['Australian dollar'], US: ['US dollar'] };
const pts = all.map(c => { const g = T.feature(topo, geoms[idx.get(c.id)]).geometry; return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flatMap(p => p[0]).filter(HOME[c.id] || (() => true)).map(xyz); });
const step = pts.map(p => Math.max(1, Math.ceil(p.length / 300))), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const best = (A, B, as, bs, a0 = 0, a1 = A.length, b0 = 0, b1 = B.length) => { let m = -2, I = 0, J = 0; for (let i = a0; i < a1; i += as) for (let j = b0; j < b1; j += bs) { const d = dot(A[i], B[j]); if (d > m) { m = d; I = i; J = j; } } return [m, I, J]; };
const dist = [];
all.forEach((a, i) => { const ns = nb[idx.get(a.id)].map(k => geoms[k].properties.id); a.nb = all.filter(c => ns.includes(c.id) && !AWAY[a.id]?.includes(c.id)).map(c => c.id);
  for (let j = 0; j < i; j++) { if (a.nb.includes(all[j].id)) { dist.push(0); continue; }
    const A = pts[i], B = pts[j]; let [m, I, J] = best(A, B, step[i], step[j]);
    for (let k = 0; k < 2; k++) { const w = step[i] * 3, v = step[j] * 3, r = best(A, B, 1, 1, Math.max(0, I - w), Math.min(A.length, I + w), Math.max(0, J - v), Math.min(B.length, J + v)); if (r[0] > m) [m, I, J] = r; }
    dist.push(Math.max(1, Math.round(Math.acos(Math.min(1, m)) * 6371))); } });
const wc = process.argv[2] && JSON.parse(fs.readFileSync(process.argv[2]));
if (wc) for (const c of all) { const x = wc.find(w => w.cca2 === c.id); c.cur = CUR[c.id] || Object.values(x.currencies || {}).map(v => v.name.replace('United States', 'US').replace('soʻm', 'som').replace('paʻanga', 'paanga')).slice(0, 2); }
fs.writeFileSync(at('dist.json'), JSON.stringify(dist)); fs.writeFileSync(at('countries.json'), JSON.stringify(all));
const D = (x, y) => { let i = all.findIndex(c => c.id === x), j = all.findIndex(c => c.id === y); if (i < j) [i, j] = [j, i]; return dist[i * (i - 1) / 2 + j]; };
console.log(dist.length, 'FR-BR', D('FR', 'BR'), 'NL-VE', D('NL', 'VE'), 'FR-GB', D('FR', 'GB'), 'ES-MA', D('ES', 'MA'), 'US-RU', D('US', 'RU'), 'AU-PG', D('AU', 'PG'), 'JP-PE', D('JP', 'PE'), 'IT-TN', D('IT', 'TN'));
for (const k of ['ES', 'GB', 'FR', 'BW', 'ZM', 'SG', 'MY', 'BH', 'EG', 'IL', 'UA', 'MA', 'PS', 'XK', 'DK', 'CA','CU','HT','AE']) console.log(k, all.find(c => c.id === k).nb.join(' '));
console.log(all.filter(c => !c.cur?.length).map(c => c.n), JSON.stringify(all.slice(0, 200).map(c => c.cur?.[0])).slice(0, 900));
