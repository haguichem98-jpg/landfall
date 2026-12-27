import * as gl from '../vendor/maplibre-gl.mjs';
import '../vendor/topojson-client.min.js';
import { Terrain } from './terrain.js';
import { Planting } from './planting.js';

const topo = globalThis.topojson;
export const INK = '#12323d';
const PAINT = { target: '#ffc52e', right: '#1f9d5c', late: '#f39a2d', missed: '#d9483b', wrong: '#d9483b' };
const SMALL = 1.2; // square degrees: below this a country gets a ring so it can be seen and clicked
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

export async function createWorld(el, countries) {
  const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const [shapes, rivers, cities, names, land] = await Promise.all(['countries.topo', 'rivers.topo', 'cities', 'names', 'land'].map(n => json(`data/${n}.json`)));
  await Promise.all([...['500 16px "Signika Medium"', '600 16px "Signika SemiBold"', '700 16px "Signika Bold"'].flatMap(f => [[f, 'a'], [f, 'ā']]), ['italic 400 16px "Alegreya Italic"', 'a']].map(([f, t]) => document.fonts.load(f, t)));
  const geo = topo.feature(shapes, shapes.objects.countries), byId = new Map(countries.map(c => [c.id, c]));
  const terrain = new Terrain({ url: 'tiles', land: new Set(land) }), planting = new Planting(terrain);
  const pts = (list, p) => ({ type: 'FeatureCollection', features: list.map(x => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x[1], x[2]] }, properties: p(x) })) });
  const near = ['case', ['boolean', ['feature-state', 'far'], false], 0, 1];
  const src = (data, o = {}) => ({ type: 'geojson', data, ...o }), st = (k, a, b) => ['case', ['==', ['feature-state', 's'], k], a, b];
  const paintBy = d => ['match', ['coalesce', ['feature-state', 's'], ''], ...Object.entries(PAINT).flat(), d];
  const painted = o => ['case', ['!=', ['coalesce', ['feature-state', 's'], ''], ''], o, ['boolean', ['feature-state', 'h'], false], .24, 0];
  const empty = { type: 'FeatureCollection', features: [] };

  const map = new gl.Map({
    container: el, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, minZoom: 0.6, maxZoom: 8.6,
    zoom: 1.6, center: [14, 24], fadeDuration: 180, canvasContextAttributes: { antialias: true }, pixelRatio: Math.min(devicePixelRatio, 2),
    style: {
      version: 8, projection: { type: 'globe' },
      sources: {
        countries: src(geo, { promoteId: 'id', tolerance: .2 }), borders: src(topo.feature(shapes, shapes.objects.borders), { tolerance: .2 }),
        rivers: src(topo.feature(rivers, Object.values(rivers.objects)[0])),
        rings: src({ type: 'FeatureCollection', features: countries.filter(c => c.sz < SMALL).map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c.an }, properties: { id: c.id, sz: c.sz } })) }, { promoteId: 'id' }),
        cities: src(pts(cities, c => ({ n: c[0], r: c[3], p: c[4] }))),
        capitals: src({ type: 'FeatureCollection', features: countries.map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c.cl }, properties: { id: c.id, n: c.cap[0] } })) }, { promoteId: 'id' }),
        nations: src({ type: 'FeatureCollection', features: countries.map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c.an }, properties: { id: c.id, n: c.n, a: -c.sz } })) }, { promoteId: 'id' }),
        water: src(pts(names.water, w => ({ n: w[0], r: w[3] })), { generateId: true }), ranges: src(pts(names.land, w => ({ n: w[0], r: w[3] }))), peaks: src(pts(names.peaks, w => ({ n: w[0], e: w[3], r: w[4] }))),
        told: src(empty, { promoteId: 'id' })
      },
      layers: [
        { id: 'rivers', type: 'line', source: 'rivers', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#4f9db4', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0, 3.2, .75, 6, .95], 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 3, ['max', 0, ['-', .9, ['*', .16, ['get', 'r']]]], 6, ['max', .3, ['-', 2.6, ['*', .28, ['get', 'r']]]], 9, ['max', 1, ['-', 9, ['*', .95, ['get', 'r']]]]] } },
        { id: 'fill', type: 'fill', source: 'countries', paint: { 'fill-antialias': false, 'fill-color': paintBy('#fff'), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3, painted(.62), 7, painted(.34)] } },
        { id: 'veil', type: 'fill', source: 'countries', filter: ['==', 'id', ''], paint: { 'fill-antialias': false, 'fill-color': '#12323d', 'fill-opacity': .5 } },
        { id: 'borders-soft', type: 'line', source: 'borders', layout: { 'line-join': 'round' }, paint: { 'line-color': '#fffdf2', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 1.5, .35, 4, .6], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1, 4, 2.6, 8, 5.5], 'line-blur': ['interpolate', ['linear'], ['zoom'], 1, .6, 8, 2.5] } },
        { id: 'borders', type: 'line', source: 'borders', layout: { 'line-join': 'round' }, paint: { 'line-color': '#5b3f4e', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 1, .55, 4, .85], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 4, 1, 8, 2] } },
        { id: 'edge', type: 'line', source: 'countries', layout: { 'line-join': 'round' }, paint: { 'line-color': ['match', ['coalesce', ['feature-state', 's'], ''], 'target', '#fff7d6', 'right', '#e9fff2', 'late', '#fff2dd', 'missed', '#ffe9e5', 'wrong', '#ffe9e5', '#fff'], 'line-opacity': ['case', ['!=', ['coalesce', ['feature-state', 's'], ''], ''], .95, ['boolean', ['feature-state', 'h'], false], .95, 0], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, ['case', ['==', ['feature-state', 's'], 'target'], 1.8, 1], 6, ['case', ['==', ['feature-state', 's'], 'target'], 3.4, 2]] } },
        { id: 'rings', type: 'circle', source: 'rings', paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.6, 3, 6, 5, 11, 6.5, 24], 'circle-color': paintBy('#ffffff'),
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['!=', ['coalesce', ['feature-state', 's'], ''], ''], .75, ['boolean', ['feature-state', 'h'], false], .55, .16], 6.6, 0],
          'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.4, 'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 1, .75, 5, .95, 6.6, 0] } },
        { id: 'water', type: 'symbol', source: 'water', layout: { 'text-field': ['get', 'n'], 'text-font': ['Alegreya Italic', 'Georgia Italic'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, ['-', 15, ['*', 1.5, ['get', 'r']]], 5, ['-', 25, ['*', 1.6, ['get', 'r']]], 8, 24], 'text-letter-spacing': .08, 'text-max-width': 7, 'symbol-sort-key': ['get', 'r'], 'text-padding': 8 }, paint: { 'text-color': '#eafafa', 'text-opacity': near, 'text-halo-color': 'rgba(16,72,96,.55)', 'text-halo-width': 1.1, 'text-halo-blur': 1 } },
        { id: 'ranges', type: 'symbol', source: 'ranges', minzoom: 3, layout: { visibility: 'none', 'text-field': ['get', 'n'], 'text-font': ['Alegreya Italic', 'Georgia Italic'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 12, 7, 18], 'text-letter-spacing': .12, 'text-max-width': 7, 'symbol-sort-key': ['+', 20, ['get', 'r']], 'text-padding': 10 }, paint: { 'text-color': '#4b3a2a', 'text-halo-color': 'rgba(255,252,238,.7)', 'text-halo-width': 1.3 } },
        { id: 'peaks', type: 'symbol', source: 'peaks', minzoom: 5, layout: { visibility: 'none', 'text-field': ['concat', '▲\n', ['get', 'n'], '\n', ['to-string', ['get', 'e']], ' m'], 'text-font': ['Signika Medium', 'sans-serif'], 'text-size': 11.5, 'text-line-height': 1.05, 'symbol-sort-key': ['+', 40, ['get', 'r']] }, paint: { 'text-color': '#4b3a2a', 'text-halo-color': 'rgba(255,252,238,.85)', 'text-halo-width': 1.3 } },
        { id: 'cities', type: 'symbol', source: 'cities', minzoom: 4, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 2, 5, 3, 5.8, 5, 6.5, 6, 7.2, 8]], layout: { visibility: 'none', 'text-field': ['get', 'n'], 'text-font': ['Signika Medium', 'sans-serif'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, ['-', 13, ['*', .4, ['get', 'r']]], 8, ['-', 19, ['*', .75, ['get', 'r']]]], 'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': 1, 'symbol-sort-key': ['+', 10, ['get', 'r']], 'text-padding': 4 }, paint: { 'text-opacity': near, 'text-color': INK, 'text-halo-color': 'rgba(255,255,255,.92)', 'text-halo-width': 1.6 } },
        { id: 'capitals', type: 'symbol', source: 'capitals', minzoom: 3.2, layout: { visibility: 'none', 'text-field': ['concat', '★ ', ['get', 'n']], 'text-font': ['Signika SemiBold', 'sans-serif'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 12, 8, 18], 'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': .9, 'symbol-sort-key': 5 }, paint: { 'text-color': '#a02f25', 'text-opacity': near, 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 1.8 } },
        { id: 'nations', type: 'symbol', source: 'nations', maxzoom: 7, layout: { visibility: 'none', 'text-field': ['get', 'n'], 'text-font': ['Signika Bold', 'sans-serif'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 3, ['interpolate', ['linear'], ['get', 'a'], -900, 19, -20, 13, 0, 11.5], 6, 21], 'text-max-width': 7, 'symbol-sort-key': ['get', 'a'], 'text-padding': 3 }, paint: { 'text-opacity': near, 'text-color': INK, 'text-halo-color': 'rgba(255,255,255,.88)', 'text-halo-width': 1.7 } },
        { id: 'told', type: 'symbol', source: 'told', layout: { 'text-field': ['get', 'n'], 'text-font': ['Signika Bold', 'sans-serif'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 12, 5, 18], 'text-max-width': 8, 'text-allow-overlap': ['step', ['zoom'], false, 3.5, true], 'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': .6 }, paint: { 'text-opacity': near, 'text-color': INK, 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 2 } }
      ]
    }
  });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation?.();
  await new Promise(r => map.once('style.load', r));
  map.addLayer(terrain, 'rivers'); map.addLayer(planting, 'borders-soft');

  // the water moves at ~30 frames a second, and only while someone can see it
  let motion = !reduce.matches, last = 0, spin = false, tick = 0;
  const step = now => {
    requestAnimationFrame(step); if (document.hidden) { last = now; return; }
    const dt = Math.min(.1, (now - last) / 1000); if (dt < .03) return; last = now;
    if (spin && motion && !map.isMoving()) { const c = map.getCenter(); map.jumpTo({ center: [c.lng + dt * 2.2, c.lat] }); }
    if (motion && (map.getZoom() > 2.4 || spin)) { terrain.time += dt; map.triggerRepaint(); }
  };
  requestAnimationFrame(step);

  let hover = null, marked = new Set();
  const setHover = id => { if (hover === id) return; for (const [i, h] of [[hover, false], [id, true]]) if (i) for (const s of ['countries', 'rings']) map.setFeatureState({ source: s, id: i }, { h }); hover = id; };
  /** Which country is at this pixel? Small ones win when the pointer is near their ring. */
  const at = p => {
    const z = map.getZoom(); let near = null, bd = z > 6.4 ? 10 : 15;
    if (z < 6.8) for (const c of countries) if (c.sz < SMALL) { const w = Math.sqrt(c.sz) * 1.42 * 2 ** z; if (w > 34) continue; const q = map.project(c.an), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && front(c.an)) { bd = d; near = c.id; } }
    if (near) return near;
    let f = map.queryRenderedFeatures(p, { layers: ['fill'] })[0];
    if (!f) f = map.queryRenderedFeatures([[p.x - 7, p.y - 7], [p.x + 7, p.y + 7]], { layers: ['fill'] })[0];
    return f && f.properties.id;
  };
  const dot = ll => { const c = map.getCenter(), r = Math.PI / 180, d = Math.sin(c.lat * r) * Math.sin(ll[1] * r) + Math.cos(c.lat * r) * Math.cos(ll[1] * r) * Math.cos((ll[0] - c.lng) * r); return d; }, front = ll => dot(ll) > Math.max(.15, terrain.globe().hor);
  const info = id => { const f = geo.features.find(x => x.properties.id === id)?.properties; return f && { id, name: byId.get(id)?.n || f.name, sov: f.sov, play: byId.has(id) }; };

  // names fade out before they reach the rim of the globe, rather than hanging off it
  const far = new Map(), rim = [...names.water.map((w, i) => ['water', i, [w[1], w[2]]]), ...countries.flatMap(c => [['nations', c.id, c.an], ['capitals', c.id, c.cl], ['told', c.id, c.an]])]; let rt = 0;
  const checkRim = () => { const lim = map.getZoom() > 4.6 ? -2 : terrain.globe().hor + (1 - terrain.globe().hor) * .34; for (const [source, id, ll] of rim) { const v = dot(ll) < lim, k = source + id; if (far.get(k) !== v) { far.set(k, v); map.setFeatureState({ source, id }, { far: v }); } } };
  map.on('move', () => { const n = performance.now(); if (n - rt > 90) { rt = n; checkRim(); } }); map.on('moveend', checkRim);

  const world = {
    map, terrain, planting, at, info, setHover, front,
    get motion() { return motion; }, set motion(v) { motion = v; }, set spin(v) { spin = v; },
    mark(id, s) { for (const k of ['countries', 'rings']) map.setFeatureState({ source: k, id }, { s: s || '' }); s ? marked.add(id) : marked.delete(id); },
    clear() { for (const id of [...marked]) world.mark(id, ''); world.tell([]); world.veil(null); setHover(null); },
    tell(ids) { map.getSource('told').setData({ type: 'FeatureCollection', features: ids.map(i => byId.get(i)).map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c.an }, properties: { id: c.id, n: c.n } })) }); },
    /** Darken everything outside a set of countries (used by hints). */
    veil(ids) { map.setFilter('veil', ids ? ['!', ['in', ['coalesce', ['get', 'sov'], ['get', 'id']], ['literal', ids]]] : ['==', 'id', '']); },
    rings(on) { map.setLayoutProperty('rings', 'visibility', on ? 'visible' : 'none'); },
    labels(on) { for (const l of ['ranges', 'peaks', 'cities', 'capitals', 'nations']) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); map.setFilter('water', on ? null : ['==', ['get', 'r'], 0]); },
    fly(o, ms = 1500) { map.stop(); reduce.matches ? map.jumpTo(o) : map.easeTo({ ...o, duration: ms, easing: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2 }); },
    frame(c, { pad, max = 5.6, ms = 1400 } = {}) {
      const [w, s, e, n] = c.bb, mid = [(w + e) / 2, (s + n) / 2], cv = map.getCanvas(), p = pad || { top: 40, bottom: 40, left: 40, right: 40 };
      const W = Math.max(160, cv.clientWidth - p.left - p.right), H = Math.max(140, cv.clientHeight - p.top - p.bottom), my = v => Math.log(Math.tan(Math.PI / 4 + Math.max(-80, Math.min(80, v)) * Math.PI / 360)) / Math.PI / 2;
      const z = Math.log2(Math.min(W / (512 * Math.max(e - w, .01) / 360), H / (512 * Math.max(my(n) - my(s), .0001)))) - .55;
      const lat = Math.atan(Math.sinh((my(n) + my(s)) * Math.PI)) * 180 / Math.PI;
      world.fly({ center: c.sz < 3 && z > max ? c.an : [mid[0], c.id === 'RU' ? 62 : lat], zoom: Math.max(1.4, Math.min(max, z)), padding: p }, ms);
    },
    view(region, pad, ms) {
      const w = map.getCanvas().clientWidth - (pad?.left || 0) - (pad?.right || 0), h = map.getCanvas().clientHeight - (pad?.top || 0) - (pad?.bottom || 0), fit = Math.log2(Math.min(w, h) / 512);
      const V = { world: [14, 22, 1.42], af: [18, 2, 2.3], as: [88, 28, 2.05], eu: [17, 54, 3.0], na: [-92, 40, 2.1], sa: [-60, -22, 2.4], oc: [160, -17, 2.35] }[region];
      world.fly({ center: V.slice(0, 2), zoom: Math.max(.7, V[2] + fit + (region === 'world' ? .02 : .1)), padding: pad || { top: 0, bottom: 0, left: 0, right: 0 } }, ms);
    }
  };
  world.labels(false);
  return world;
}
