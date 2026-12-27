// Pure game rules. No DOM, no map: tested by test/logic.test.mjs.

export const CONTINENTS = { world: 'The whole world', af: 'Africa', as: 'Asia', eu: 'Europe', na: 'North America', sa: 'South America', oc: 'Oceania' };
export const PROMPTS = { name: 'Name', flag: 'Flag', capital: 'Capital', place: 'Its place' };
export const ANSWERS = { place: 'Find it on the map', name: 'Name the country', flag: 'Pick its flag', capital: 'Name its capital' };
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

export function pool(all, { region = 'world', partial = true, ids } = {}) {
  return all.filter(c => ids ? ids.includes(c.id) : (region === 'world' || c.ct === region) && (partial || !c.opt));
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

export class Round {
  constructor(all, setup, rnd = Math.random) {
    this.all = all; this.setup = setup; this.rnd = rnd;
    const p = shuffle(pool(all, setup), rnd); this.queue = p.slice(0, setup.count || p.length);
    this.i = 0; this.points = 0; this.streak = 0; this.bestStreak = 0; this.results = []; this.fresh();
  }
  get target() { return this.queue[this.i]; }
  get total() { return this.queue.length; }
  get left() { return TRIES - this.misses; }
  get maxPoints() { return this.total * 3; }
  fresh() { this.misses = 0; this.hinted = false; this.done = false; this.opts = this.target && ['flag'].includes(this.setup.answer) || this.setup.style === 'choose' && this.setup.answer !== 'place' ? this.target && options(this.target, this.all, this.setup.answer, this.rnd) : null; }
  hint() { if (this.done || this.hinted) return false; this.hinted = true; return true; }
  /** → 'right' | 'again' | 'out' */
  answer(ok) {
    if (this.done) return null;
    if (ok) { const pts = Math.max(1, 3 - this.misses - (this.hinted ? 1 : 0)); this.points += pts; this.streak = this.misses || this.hinted ? 0 : this.streak + 1; this.bestStreak = Math.max(this.bestStreak, this.streak); this.close(this.misses || this.hinted ? 'late' : 'right', pts); return 'right'; }
    this.misses++; this.streak = 0; if (this.misses >= (this.opts ? 2 : TRIES)) { this.close('missed', 0); return 'out'; } return 'again';
  }
  skip() { if (!this.done) { this.streak = 0; this.close('missed', 0); } }
  close(result, pts) { this.done = true; this.results.push({ id: this.target.id, result, pts, misses: this.misses }); }
  next() { this.i++; if (this.i >= this.queue.length) return false; this.fresh(); return true; }
  tally() { const t = { right: 0, late: 0, missed: 0 }; this.results.forEach(r => t[r.result]++); return t; }
}
