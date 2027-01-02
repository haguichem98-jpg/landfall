// Pure game rules. No DOM, no map: tested by test/logic.test.mjs.

export const CONTINENTS = { world: 'World', af: 'Africa', as: 'Asia', eu: 'Europe', na: 'North America', sa: 'South America', oc: 'Oceania' };
export const PROMPTS = { name: 'Name', flag: 'Flag', capital: 'Capital', shape: 'Shape', place: 'Map' };
export const ANSWERS = { place: 'Find it on the map', name: 'Name the country', flag: 'Pick its flag', capital: 'Name its capital' };
export const MODES = { calm: 'Relaxed', clock: '60 seconds', lives: 'Three lives' };
export const TRIES = 3;
// Flags so alike that nobody could fairly be asked to tell them apart.
const TWINS = [['TD', 'RO'], ['ID', 'MC']];
const LOOKALIKE = ['TD RO MD AD', 'ID MC PL SG', 'IE CI IT HU', 'NL LU HR PY RS', 'AU NZ FJ TV', 'NO IS DK SE FI', 'SN ML GN CM GH', 'SY IQ EG YE SD', 'JO PS KW AE SD', 'SI SK RU RS HR', 'VE CO EC', 'HN SV NI GT AR', 'QA BH', 'LV AT', 'TR TN', 'IN NE CI', 'BE DE', 'TH CR', 'LT BO ET', 'BG HU TJ', 'SO FM', 'MY US LR', 'BD PW JP', 'CU BS', 'MR PK TM DZ', 'GA RW TZ', 'TG BJ GW', 'MU GM', 'CN VN MA AL'].map(s => s.split(' '));

export const twin = id => TWINS.find(t => t.includes(id))?.find(x => x !== id);

export function norm(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/ø/g, 'o').replace(/&/g, ' and ')
    .replace(/[’'ʻ`´.]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\bst\b/g, 'saint').replace(/\b(the|of|and)\b/g, ' ').replace(/\s+/g, '').trim();
}

export function distance(a, b, max = 3) { // edit distance, swaps of neighbours count as one
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    p2 = p; p = c;
  }
  return p[b.length];
}
const slack = n => n >= 9 ? 2 : n >= 5 ? 1 : 0;
const terms = (c, kind) => kind === 'capital' ? c.cap : [c.n, ...c.al];

/** Judge typed text. → {ok, exact} or {ok:false, other} when it names a different country or capital. */
export function judge(text, target, all, kind = 'name') {
  const t = norm(text); if (!t) return { ok: false, empty: true };
  if (terms(target, kind).some(x => norm(x) === t)) return { ok: true, exact: true };
  const other = all.find(c => c !== target && terms(c, kind).some(x => norm(x) === t));
  if (other) return { ok: false, other };
  let best = 9;
  for (const x of terms(target, kind)) { const n = norm(x), d = distance(t, n); if (d <= slack(n.length)) best = Math.min(best, d); }
  if (best === 9) return { ok: false };
  for (const c of all) if (c !== target) for (const x of terms(c, kind)) if (distance(t, norm(x)) < best) return { ok: false, other: c };
  return { ok: true, exact: false };
}

/** For "name them all": which country does this text name exactly, and could the player still be typing a longer one? */
export function recall(text, all, found) {
  const t = norm(text); if (!t) return {};
  const hit = all.find(c => terms(c).some(x => norm(x) === t)); if (!hit) return {};
  const longer = all.some(c => c !== hit && !found.has(c.id) && terms(c).some(x => norm(x).startsWith(t) && norm(x) !== t));
  return { hit, wait: longer };
}

export function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffle(a, rnd = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const km = (a, b) => { const r = Math.PI / 180, s = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };

/** The countries most people have heard of: a gentler place to begin. */
export const EASY = new Set('US CA MX CU JM PA HT DO GT CR BR AR CL PE CO VE EC BO UY PY GB IE FR ES PT IT DE NL BE CH AT SE NO DK FI IS GR PL UA RU HU CZ RO TR EG MA DZ TN LY NG KE ZA ET GH CD MG SD SO SN ZW SA IR IQ IL AE QA SY LB AF IN PK BD NP LK CN JP KR KP MN TH VN ID MY PH SG AU NZ FJ PG'.split(' '));
/** Is "well-known only" worth offering here? Not where it would leave almost nothing out, or almost nothing in. */
export const hasLevels = (all, o) => { const p = pool(all, { ...o, level: 'all', ids: null }), e = p.filter(c => EASY.has(c.id)).length; return e >= 8 && p.length - e >= 4; };

const NO_SHAPE = new Set(['VA', 'MC', 'NR', 'TV', 'SM', 'MV', 'MH', 'KI', 'FM']); // too small for an outline anyone could recognise
export function pool(all, { region = 'world', partial = true, level = 'all', prompt, ids } = {}) {
  const p = all.filter(c => ids ? ids.includes(c.id) : (region === 'world' || c.ct === region) && (partial || !c.opt) && (prompt !== 'shape' || !NO_SHAPE.has(c.id)));
  return !ids && level === 'easy' && hasLevels(all, { region, partial, prompt }) ? p.filter(c => EASY.has(c.id)) : p;
}

/** Four options: the answer, a lookalike flag if there is one, close neighbours, the rest from the same continent. */
export function options(target, all, kind, rnd = Math.random) {
  const no = new Set([target.id, twin(target.id)]), out = [];
  const add = c => { if (c && !no.has(c.id) && out.length < 3) { no.add(c.id); if (twin(c.id)) no.add(twin(c.id)); out.push(c); } };
  if (kind === 'flag') { const like = shuffle(LOOKALIKE.filter(g => g.includes(target.id)).flat(), rnd); like.slice(0, 2).forEach(id => add(all.find(c => c.id === id))); }
  const near = all.filter(c => c.ct === target.ct && c !== target).sort((a, b) => km(a.an, target.an) - km(b.an, target.an));
  shuffle(near.slice(0, 7), rnd).slice(0, 2).forEach(add); shuffle(near, rnd).forEach(add); shuffle(all, rnd).forEach(add);
  return shuffle([target, ...out], rnd);
}

/**
 * One game. Modes:
 *  calm  a set number of countries, 3/2/1 points for the first/second/third try
 *  clock as many as you can before the time runs out, one try each
 *  lives until three mistakes, one try each
 *  learn a practice plan (see plan()): new countries are shown first, missed ones come back once at the end
 */
export class Round {
  constructor(all, setup, rnd = Math.random) {
    this.all = all; this.setup = setup; this.rnd = rnd; this.mode = setup.mode || 'calm';
    const { prompt, answer, style } = setup;
    this.queue = setup.plan || shuffle(pool(all, setup), rnd).slice(0, this.mode === 'calm' && setup.count || undefined).map(c => ({ c, prompt, answer, style }));
    this.i = 0; this.points = 0; this.streak = 0; this.bestStreak = 0; this.results = []; this.fresh();
  }
  get q() { return this.queue[this.i]; }
  get target() { return this.q?.c; }
  get quick() { return this.mode === 'clock' || this.mode === 'lives'; }
  get total() { return this.queue.filter(q => !q.meet).length; }
  /** Number of the current question, not counting introductions. */
  get number() { return this.queue.slice(0, this.i + 1).filter(q => !q.meet).length; }
  get tries() { return this.quick ? 1 : this.opts ? 2 : TRIES; }
  get left() { return this.tries - this.misses; }
  get lives() { return 3 - this.results.filter(r => r.result === 'missed').length; }
  get right() { return this.results.filter(r => r.result !== 'missed').length; }
  get maxPoints() { return this.total * 3; }
  get last() { return this.mode === 'lives' && this.lives <= 0 || this.mode !== 'clock' && this.i + 1 >= this.queue.length; }
  fresh() {
    this.misses = 0; this.hinted = false; this.done = false; const q = this.q;
    this.opts = q && !q.meet && (q.answer === 'flag' || q.style === 'choose' && q.answer !== 'place') ? options(q.c, this.all, q.answer, this.rnd) : null;
  }
  hint() { if (this.done || this.hinted || this.quick) return false; this.hinted = true; return true; }
  /** → 'right' | 'again' | 'out' */
  answer(ok) {
    if (this.done || this.q.meet) return null;
    if (ok) {
      const clean = !this.misses && !this.hinted, pts = this.quick ? 1 : Math.max(1, 3 - this.misses - (this.hinted ? 1 : 0));
      this.points += pts; this.streak = clean ? this.streak + 1 : 0; this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.close(clean ? 'right' : 'late', pts); return 'right';
    }
    this.misses++; this.streak = 0;
    if (this.misses >= this.tries) { this.close('missed', 0); return 'out'; }
    return 'again';
  }
  skip() { if (!this.done && !this.q.meet) { this.streak = 0; this.close('missed', 0); } }
  close(result, pts) {
    this.done = true; const q = this.q; this.results.push({ id: q.c.id, result, pts, misses: this.misses, skills: skillsOf(q), again: q.again });
    if (this.mode === 'learn' && result === 'missed' && !q.again) this.queue.push({ ...q, again: true, style: 'choose' });
  }
  next() {
    if (this.last) return false; this.i++;
    if (this.i >= this.queue.length) { if (this.mode !== 'clock') return false; const last = this.queue.at(-1).c, more = shuffle(this.queue, this.rnd); if (more[0].c === last) more.push(more.shift()); this.queue.push(...more); }
    this.fresh(); return true;
  }
  tally() { const t = { right: 0, late: 0, missed: 0 }; this.results.forEach(r => t[r.result]++); return t; }
}

/* ---- What the player knows. A right answer moves a country up a box, a miss sends it back to the first;
   the higher the box, the longer before it comes up for practice again. */
export const SKILLS = { p: 'On the map', f: 'Flags', c: 'Capitals' };
const WAIT = [0, 1, 3, 7, 16, 35]; // days until a box is due again
export const KNOWN = 2;
export const dayOf = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
export const skillsOf = q => [...new Set([q.prompt, q.answer].map(k => ({ place: 'p', shape: 'p', flag: 'f', capital: 'c' })[k]).filter(Boolean))];
export function grade(know, id, skills, result, day) {
  for (const s of skills) {
    const e = (know[id] ||= {}), [box, due] = e[s] || [0, day];
    const to = result === 'missed' ? 0 : result === 'late' ? 1 : box < KNOWN || due <= day ? Math.min(5, box + 1) : box;
    e[s] = [to, to === box && result === 'right' && due > day ? due : day + WAIT[to]];
  }
}
/** 0 not met yet, 1 learning, 2 known */
export const status = (know, id, s) => { const e = know[id]?.[s]; return !e ? 0 : e[0] >= KNOWN ? 2 : 1; };
export const due = (know, list, s, day) => list.filter(c => { const e = know[c.id]?.[s]; return e && e[1] <= day; });

/** A practice session: what is due first, then new countries (shown before they are asked), the best-known ones first. */
export function plan(all, know, { skill = 'p', region = 'world', partial = true, size = 10 } = {}, day = 0, rnd = Math.random) {
  const list = pool(all, { region, partial }), rank = c => (EASY.has(c.id) ? 0 : 1e6) - c.pop / 1e4;
  const old = shuffle(due(know, list, skill, day), rnd).sort((a, b) => know[a.id][skill][0] - know[b.id][skill][0]).slice(0, 7);
  const fresh = list.filter(c => !know[c.id]?.[skill]).sort((a, b) => rank(a) - rank(b)).slice(0, Math.min(6, size - old.length));
  const rest = list.filter(c => know[c.id]?.[skill] && !old.includes(c)).sort((a, b) => know[a.id][skill][0] - know[b.id][skill][0] || know[a.id][skill][1] - know[b.id][skill][1]);
  const more = rest.slice(0, Math.max(0, size - old.length - fresh.length)); // nothing new left: go over the weakest again
  const form = c => { const box = know[c.id]?.[skill]?.[0] ?? 0, style = box < KNOWN ? 'choose' : 'type'; return skill === 'p' ? { c, prompt: 'name', answer: 'place', style } : skill === 'f' ? { c, prompt: 'flag', answer: 'name', style } : { c, prompt: 'name', answer: 'capital', style }; };
  const out = [], review = shuffle([...old, ...more], rnd).map(form);
  for (let i = 0; i < fresh.length; i += 3) {
    const g = fresh.slice(i, i + 3).map(form); out.push(...g.map(q => ({ ...q, meet: true })), ...shuffle(g, rnd)); out.push(...review.splice(0, 2));
  }
  const short = size - out.filter(q => !q.meet).length - review.length; // room left: ask the new ones a second time, now that others have come between
  return [...out, ...review, ...fresh.slice(0, Math.max(0, short)).map(form)];
}

/* ---- Distances and the mystery country */
export function makeDistance(all, table) { const at = new Map(all.map((c, i) => [c.id, i])); return (a, b) => { let i = at.get(a), j = at.get(b); if (i === j) return 0; if (i < j) [i, j] = [j, i]; return table[i * (i - 1) / 2 + j]; }; }
export const HEAT = [{ max: 0, name: 'Next door', color: '#8f1527', dot: '🟥' }, { max: 1000, name: 'Hot', color: '#cf3a2a', dot: '🟥' }, { max: 2500, name: 'Warm', color: '#ee7d2d', dot: '🟧' }, { max: 5000, name: 'Mild', color: '#f6c453', dot: '🟨' }, { max: 8500, name: 'Cold', color: '#7db4e6', dot: '🟦' }, { max: 1e9, name: 'Freezing', color: '#4467c4', dot: '🟦' }];
export const heat = d => HEAT.findIndex(h => d <= h.max);
export function bearing(a, b) { const r = Math.PI / 180, y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r), x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r); return (Math.atan2(y, x) / r + 360) % 360; }
export const compass = deg => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
export const roughly = d => (d < 100 ? Math.max(10, Math.round(d / 10) * 10) : d < 1000 ? Math.round(d / 50) * 50 : Math.round(d / 100) * 100).toLocaleString('en') + ' km';
/** Everyone gets the same country on the same day, and none comes back until all have been used. */
export function mysteryOf(all, day) { const p = all.filter(c => !c.opt), turn = Math.floor(day / p.length); return shuffle(p, mulberry(7919 + turn))[((day % p.length) + p.length) % p.length]; }

/* ---- Challenge links: the same questions for a friend */
const PARTS = ['prompt', 'answer', 'style', 'region', 'count', 'level', 'mode', 'partial', 'seed', 'score'];
export const toLink = s => PARTS.map(k => k === 'partial' ? +!!s[k] : s[k]).join('.');
export function fromLink(text) {
  const v = String(text).split('.'); if (v.length !== PARTS.length) return null; const s = Object.fromEntries(PARTS.map((k, i) => [k, v[i]]));
  for (const k of ['count', 'partial', 'seed', 'score']) { s[k] = Number(s[k]); if (!Number.isInteger(s[k]) || s[k] < 0) return null; }
  const has = (o, k) => Object.hasOwn(o, k);
  if (!has(PROMPTS, s.prompt) || !has(ANSWERS, s.answer) || s.prompt === s.answer || !has(CONTINENTS, s.region) || !has(MODES, s.mode) || !['type', 'choose'].includes(s.style) || !['easy', 'all'].includes(s.level) || s.score > 1000 || s.mode !== 'lives' && s.mode !== 'clock' && s.score > 100) return null;
  return { ...s, partial: !!s.partial };
}
