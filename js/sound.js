// Four small sounds, synthesised so there is nothing to download.
let ctx, on = localStorage.getItem('landfall.sound') !== 'off';
const note = (f, t, d, type = 'sine', v = .09, to) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, ctx.currentTime + t); if (to) o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + t + d); g.gain.setValueAtTime(0, ctx.currentTime + t); g.gain.linearRampToValueAtTime(v, ctx.currentTime + t + .012); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + t + d); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + d + .05); };
const S = {
  right: n => { const b = 523 * 2 ** (Math.min(n, 7) / 12); note(b, 0, .28, 'triangle'); note(b * 1.5, .08, .4, 'triangle'); },
  wrong: () => note(196, 0, .22, 'triangle', .11, 130), out: () => { note(262, 0, .25, 'triangle'); note(196, .14, .45, 'triangle'); },
  end: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .5, 'triangle', .07))
};
export const sound = {
  get on() { return on; }, set on(v) { on = v; localStorage.setItem('landfall.sound', v ? 'on' : 'off'); },
  play(k, n = 0) { if (!on) return; try { ctx ||= new AudioContext(); ctx.resume(); S[k](n); } catch { /* no audio device */ } }
};
