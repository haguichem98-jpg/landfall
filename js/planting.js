// Trees, houses, towers, ships and the odd whale. Each one is a small painted sprite standing where the
// land-cover data says it should: forest density decides trees, built-up density decides houses and towers.
import { program, setProjection, EXTENT, MAXZ } from './terrain.js';

const CELL = 96, COLS = 8, ROWS = 4;
const KIND = { fir: 0, fir2: 1, oak: 2, oak2: 3, jungle: 4, jungle2: 5, acacia: 6, palm: 7, houseRed: 8, houseGrey: 9, houseFlat: 10, church: 11, block: 12, tower: 13, tower2: 14, spire: 15, sail: 16, cargo: 17, whale: 18, cactus: 19, camel: 20, rocks: 21, houseRed2: 22, houseFlat2: 23, birch: 24, bush: 25, mosque: 26, hut: 27 };

export function drawAtlas() {
  const c = document.createElement('canvas'); c.width = CELL * COLS; c.height = CELL * ROWS; const x = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const at = (k, fn) => { x.save(); x.translate((KIND[k] % COLS) * CELL + CELL / 2, Math.floor(KIND[k] / COLS) * CELL + CELL - 12); x.beginPath(); x.rect(-CELL / 2 + 1, -CELL + 13, CELL - 2, CELL - 2); x.clip(); x.lineJoin = x.lineCap = 'round'; fn(); x.restore(); };
  const el = (a, b, r, s, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(a, b, r, s, 0, 0, 7); x.fill(); };
  const poly = (f, ...p) => { x.fillStyle = f; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); };
  const shadow = (w, h = 6, dx = 9) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(24,42,58,.42)'); g.addColorStop(.6, 'rgba(24,42,58,.30)'); g.addColorStop(1, 'rgba(24,42,58,0)'); x.save(); x.translate(dx, 1); x.scale(w, h); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); };
  const canopy = (blobs, dark, mid, lit, hi) => {
    for (const [a, b, r] of blobs) el(a, b + 2, r + 2, r + 1.5, dark);
    for (const [a, b, r] of blobs) el(a - 1, b, r, r * .96, mid);
    for (const [a, b, r] of blobs) el(a - r * .26, b - r * .28, r * .66, r * .60, lit);
    for (const [a, b, r] of blobs) for (let i = 0; i < r * .55; i++) { const t = rnd() * 6.3, q = Math.sqrt(rnd()) * r * .55; el(a - r * .34 + Math.cos(t) * q, b - r * .36 + Math.sin(t) * q, 1.3 + rnd() * 1.5, 1.2 + rnd(), hi); }
  };
  const trunk = (h, w = 5, f = '#6b5138') => poly(f, [-w / 2, 0], [w / 2, 0], [w * .35, -h], [-w * .35, -h]);
  const fir = (H, W, d, m, l) => { shadow(22, 7); trunk(10); for (let i = 0; i < 4; i++) { const y = -8 - i * H * .2, w = W * (1 - i * .2), h = H * .40; poly(d, [-w, y], [w, y], [0, y - h]); poly(m, [-w, y], [w * .35, y + 2], [0, y - h]); poly(l, [-w * .9, y - 1], [-w * .25, y], [0, y - h]); } };
  at('fir', () => fir(70, 20, '#234d3d', '#33684c', '#4f8a5d')); at('fir2', () => fir(58, 17, '#28543f', '#3a7050', '#5d9666'));
  at('oak', () => { shadow(27, 9, 10); trunk(20, 6); canopy([[-11, -28, 14], [11, -28, 15], [0, -42, 17], [2, -26, 14]], '#2f5a31', '#477f3f', '#66a04c', '#8bbd62'); });
  at('oak2', () => { shadow(24, 8, 9); trunk(20, 5); canopy([[-8, -26, 13], [9, -30, 13], [-1, -42, 14]], '#36602f', '#548a3f', '#79ab4e', '#a0c768'); });
  at('jungle', () => { shadow(28, 9, 9); trunk(26, 5, '#7a6248'); canopy([[-16, -34, 13], [14, -36, 14], [0, -48, 17], [-2, -32, 14]], '#1d5535', '#2f7a42', '#4b9a4b', '#7fbd5c'); });
  at('jungle2', () => { shadow(22, 8, 8); trunk(38, 4, '#85705a'); canopy([[-10, -46, 12], [10, -48, 12], [0, -56, 13]], '#235b38', '#3b8646', '#62a84f', '#97cb64'); });
  at('acacia', () => { shadow(30, 7, 8); x.strokeStyle = '#6d5540'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(1, -16, -12, -32); x.moveTo(0, -12); x.lineTo(13, -32); x.stroke(); for (const [a, b, r, s, f] of [[0, -33, 33, 10, '#4d6a33'], [-2, -36, 31, 9, '#6d8d42'], [-8, -39, 22, 6, '#90ab55']]) el(a, b, r, s, f); });
  at('palm', () => { shadow(18, 6, 12); x.strokeStyle = '#8b6e4c'; x.lineWidth = 5; x.beginPath(); x.moveTo(-2, 0); x.quadraticCurveTo(-1, -26, 6, -48); x.stroke(); for (let p = 0; p < 2; p++) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .2 + p * .3, r = 25 - p * 4; x.strokeStyle = p ? '#6faa4d' : '#33703f'; x.lineWidth = p ? 4 : 6; x.beginPath(); x.moveTo(6, -48); x.quadraticCurveTo(6 + Math.cos(a) * r * .7, -58 + Math.sin(a) * r * .35, 6 + Math.cos(a) * r, -44 + Math.sin(a) * r * .6); x.stroke(); } });
  at('birch', () => { shadow(18, 6, 8); trunk(30, 4, '#d9d6c8'); canopy([[-5, -32, 11], [6, -38, 11], [0, -50, 11]], '#557239', '#7d9a45', '#a4ba57', '#c8d578'); });
  at('bush', () => { shadow(17, 5, 5); canopy([[-8, -8, 9], [8, -8, 9], [0, -13, 10]], '#56703a', '#7b9249', '#9cae5c', '#bcc878'); });
  // a little pitched-roof or flat house seen from the south-east
  const house = (cx, y, w, h, d, wall, side, r1, r2, roof = true) => {
    poly(wall, [cx - w, y], [cx, y + d * .5], [cx, y + d * .5 - h], [cx - w, y - h]); poly(side, [cx, y + d * .5], [cx + w * .8, y], [cx + w * .8, y - h], [cx, y + d * .5 - h]);
    if (roof) { const p = h * .9 + 5; poly(r1, [cx - w - 2, y - h + 1], [cx + 1, y + d * .5 - h + 2], [cx + w * .4, y - h - p * .55], [cx - w * .6, y - h - p * .8]); poly(r2, [cx + 1, y + d * .5 - h + 2], [cx + w * .8 + 2, y - h + 1], [cx + w * .4, y - h - p * .55]); }
    else poly(r1, [cx - w, y - h], [cx, y + d * .5 - h], [cx + w * .8, y - h], [cx - w * .2, y - h - d * .5]);
    x.fillStyle = 'rgba(40,52,66,.6)'; const n = w > 14 ? 3 : 2; for (let i = 0; i < n; i++) { const t = (i + .5) / n; x.fillRect(cx - w + w * t - 1.8, y - h * .62 + d * .5 * t, 3.4, 4.4); }
  };
  at('houseRed', () => { shadow(30, 9, 9); house(12, -12, 14, 13, 10, '#f3e7d2', '#cdb99c', '#c8623f', '#97432e'); house(-10, -4, 18, 15, 12, '#fbf1de', '#d9c6a8', '#d8734a', '#a64c33'); });
  at('houseRed2', () => { shadow(28, 9, 9); house(-12, -13, 13, 13, 10, '#f5dfc0', '#ccb08c', '#b9573b', '#8c3f2c'); house(10, -3, 17, 14, 12, '#fff6e6', '#dccbb0', '#cf6b45', '#9d4830'); });
  at('houseGrey', () => { shadow(28, 9, 9); house(12, -11, 13, 13, 10, '#e9ddd0', '#bfb0a2', '#6d7884', '#4c5763'); house(-10, -3, 17, 15, 12, '#e4c7ae', '#b8967c', '#7f8b96', '#57636f'); });
  at('houseFlat', () => { shadow(30, 9, 9); house(14, -13, 13, 17, 11, '#f6ead3', '#d2bd99', '#fff8e8', '#fff', false); house(-10, -4, 18, 14, 13, '#fdf4e2', '#dcc8a5', '#fffaf0', '#fff', false); });
  at('houseFlat2', () => { shadow(28, 9, 9); house(-13, -13, 12, 20, 10, '#eed9b6', '#c7ab80', '#f9ebd0', '#fff', false); house(9, -4, 17, 13, 12, '#fbefd9', '#d8c19a', '#fff7e6', '#fff', false); });
  at('hut', () => { shadow(24, 7, 7); for (const [a, b, s] of [[12, -9, .8], [-9, -1, 1]]) { x.save(); x.translate(a, b); x.scale(s, s); poly('#caa77a', [-12, -10], [12, -10], [11, 2], [-11, 2]); poly('#a98459', [2, -10], [12, -10], [11, 2], [2, 2]); poly('#8d7040', [-18, -9], [18, -9], [0, -31]); poly('#b7975a', [-18, -9], [3, -8], [0, -31]); x.fillStyle = '#4b3826'; x.fillRect(-5, -8, 6, 10); x.restore(); } });
  at('church', () => { shadow(28, 9, 10); house(9, -6, 18, 16, 12, '#f7efe0', '#d1c3ab', '#8b5a48', '#694335'); poly('#fbf5e9', [-20, 0], [-10, 4], [-10, -34], [-20, -37]); poly('#cfc0a6', [-10, 4], [-3, 0], [-3, -37], [-10, -34]); poly('#5e7480', [-22, -36], [-10, -32], [-11, -62]); poly('#43565f', [-10, -32], [-1, -36], [-11, -62]); });
  at('mosque', () => { shadow(28, 9, 10); house(5, -5, 20, 15, 14, '#fbf3e2', '#d8c6a5', '#fff9ec', '#fff', false); el(3, -24, 12, 11, '#3f9a97'); el(0, -27, 7, 6.5, '#7cc6bf'); poly('#fdf6e8', [-25, 0], [-19, 2], [-19, -50], [-25, -50]); poly('#d5c3a2', [-19, 2], [-16, 0], [-16, -50], [-19, -50]); poly('#3f9a97', [-26, -49], [-15, -49], [-20.5, -62]); });
  const tower = (cx, y, w, h, a, b, t, gl) => { poly(a, [cx - w, y], [cx, y + w * .4], [cx, y + w * .4 - h], [cx - w, y - h]); poly(b, [cx, y + w * .4], [cx + w * .8, y], [cx + w * .8, y - h], [cx, y + w * .4 - h]); poly(t, [cx - w, y - h], [cx, y + w * .4 - h], [cx + w * .8, y - h], [cx - w * .2, y - h - w * .4]); x.fillStyle = gl; for (let r = 5; r < h - 4; r += 6.5) for (let i = 0; i < 3; i++) { const u = (i + .3) / 3; x.fillRect(cx - w + w * u, y - h + r + w * .4 * u, w * .19, 3.3); } };
  at('block', () => { shadow(32, 10, 10); tower(13, -9, 14, 27, '#eee3d2', '#bfae98', '#f8f0e2', '#7d95a3'); tower(-11, -3, 15, 35, '#e2d3c0', '#b09c86', '#f0e5d4', '#6f8898'); });
  at('tower', () => { shadow(32, 9, 11); tower(15, -8, 11, 38, '#cfdde1', '#93a9b2', '#e8f1f2', '#5c7f90'); tower(-15, -7, 11, 32, '#e6d9c8', '#b5a28c', '#f3eadc', '#77909e'); tower(-1, -2, 12, 60, '#b8d3dd', '#7398a8', '#dcebef', '#4b7486'); });
  at('tower2', () => { shadow(32, 9, 11); tower(12, -8, 12, 52, '#d9d4c9', '#a39c8f', '#ece8df', '#69808d'); tower(-10, -2, 13, 42, '#a9cad2', '#668e9c', '#d3e6ea', '#42697b'); });
  at('spire', () => { shadow(28, 9, 13); tower(10, -7, 11, 34, '#e3d6c3', '#b19f88', '#f1e8d9', '#738b99'); tower(-7, -2, 11, 52, '#c4dbe2', '#7d9fad', '#e0edf0', '#4f7789'); poly('#8aa9b5', [-12, -54], [-1, -54], [-7, -78]); });
  at('sail', () => { el(2, 0, 26, 4, 'rgba(255,255,255,.55)'); el(6, 3, 22, 4, 'rgba(12,50,68,.25)'); poly('#fff', [1, -9], [1, -58], [26, -11]); poly('#e2ebee', [-3, -9], [-3, -50], [-19, -11]); poly('#7a4a32', [-22, -8], [24, -8], [16, 2], [-15, 2]); poly('#a5673f', [-22, -8], [24, -8], [22, -4], [-20, -4]); });
  at('cargo', () => { el(-2, 1, 40, 4, 'rgba(255,255,255,.5)'); poly('#b23f35', [-38, -5], [40, -5], [33, 4], [-33, 4]); poly('#2d4452', [-40, -14], [44, -16], [40, -4], [-38, -4]); const q = ['#e0a030', '#c9503e', '#3f8a9a', '#e8e2d4', '#5d9162']; for (let i = 0; i < 6; i++) for (let j = 0; j < 2 + (i % 2); j++) { x.fillStyle = q[(i * 2 + j) % 5]; x.fillRect(-16 + i * 9, -23 - j * 8, 8.3, 7.3); } poly('#f5f2ea', [-36, -14], [-20, -14], [-20, -38], [-33, -38]); x.fillStyle = '#3b5563'; x.fillRect(-32, -34, 11, 3.5); });
  at('whale', () => { el(0, 0, 25, 5, 'rgba(255,255,255,.45)'); x.fillStyle = '#23465a'; x.beginPath(); x.moveTo(-5, 1); x.quadraticCurveTo(-1, -18, -4, -26); x.quadraticCurveTo(-24, -26, -28, -42); x.quadraticCurveTo(-10, -44, 0, -31); x.quadraticCurveTo(10, -44, 28, -42); x.quadraticCurveTo(24, -26, 5, -26); x.quadraticCurveTo(3, -16, 7, 1); x.fill(); x.fillStyle = '#4a7187'; x.beginPath(); x.moveTo(-26, -40); x.quadraticCurveTo(-10, -40, -1, -28); x.quadraticCurveTo(-18, -29, -26, -40); x.fill(); });
  at('cactus', () => { shadow(16, 5, 8); x.strokeStyle = '#33633f'; x.lineWidth = 11; const d = () => { x.beginPath(); x.moveTo(0, -4); x.lineTo(0, -46); x.moveTo(0, -18); x.lineTo(-15, -20); x.lineTo(-15, -34); x.moveTo(0, -24); x.lineTo(14, -26); x.lineTo(14, -40); x.stroke(); }; d(); x.strokeStyle = '#5b9258'; x.lineWidth = 6; x.translate(-1.5, 0); d(); });
  at('camel', () => { shadow(28, 6, 8); x.strokeStyle = '#8f6a3e'; x.lineWidth = 4.5; for (const l of [-14, -8, 10, 15]) { x.beginPath(); x.moveTo(l, -18); x.lineTo(l + 1, 0); x.stroke(); } x.fillStyle = '#b98d56'; x.beginPath(); x.moveTo(-20, -18); x.quadraticCurveTo(-19, -31, -6, -30); x.quadraticCurveTo(1, -47, 8, -30); x.quadraticCurveTo(17, -30, 19, -22); x.quadraticCurveTo(27, -20, 29, -40); x.lineTo(40, -39); x.lineTo(41, -45); x.lineTo(30, -48); x.quadraticCurveTo(24, -46, 24, -34); x.quadraticCurveTo(21, -16, 14, -14); x.closePath(); x.fill(); x.fillStyle = '#d2a970'; x.beginPath(); x.ellipse(0, -28, 9, 4, -.4, 0, 7); x.fill(); });
  at('rocks', () => { shadow(20, 6, 6); poly('#a98b6b', [-18, 0], [-13, -13], [-3, -17], [6, -8], [9, 0]); poly('#d3b48e', [-18, 0], [-13, -13], [-3, -17], [-6, -2]); poly('#987a5d', [4, 1], [9, -9], [17, -7], [20, 1]); poly('#c6a57f', [4, 1], [9, -9], [12, 0]); });
  return c;
}

const VS = sd => `#version 300 es
${sd.vertexShaderPrelude}
${sd.define}
layout(location=0) in vec2 a_q; layout(location=1) in vec2 a_pos; layout(location=2) in vec4 a_i; // kind,size,tint,phase
out vec2 v_t; out float v_tint; out float v_a; uniform vec2 u_res; uniform float u_px,u_grow,u_time; uniform vec4 u_clip;
void main(){ vec4 c=projectTile(a_pos); float k=a_i.x*255.; float s=u_px*(.62+a_i.y*.9)*u_grow; v_a=min(1.,u_grow*1.6);
  vec2 q=a_q; float bob=0.; if(k>15.5&&k<18.5){ bob=sin(u_time*1.1+a_i.w*40.); s*=1.25; if(k>17.5) s*=smoothstep(-.35,.25,sin(u_time*.35+a_i.w*50.)); }
  vec2 off=vec2(q.x+(k>15.5&&k<17.5?bob*.03*(q.y):0.),q.y+bob*.015)*s; bool flip=a_i.w>.5&&k>15.5&&k<20.5;
  gl_Position=c; gl_Position.xy+=off*2./u_res*c.w; float col=mod(k,${COLS}.),row=floor(k/${COLS}.);
  vec2 t=vec2(a_q.x+.5,1.-(a_q.y+.125)); if(flip) t.x=1.-t.x; v_t=(vec2(col,row)+clamp(t,.012,.988))/vec2(${COLS}.,${ROWS}.); v_tint=a_i.z; }`;
const FS = `#version 300 es
precision mediump float; in vec2 v_t; in float v_tint; in float v_a; out vec4 o; uniform sampler2D u_a;
void main(){ vec4 c=texture(u_a,v_t); if(c.a<.01) discard; c.rgb*=.82+v_tint*.34; o=c*v_a; }`;

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const N = 32; // cells along one side of a planting patch (about 16px each)

export class Planting {
  constructor(terrain) { this.id = 'planting'; this.type = 'custom'; this.renderingMode = '2d'; this.t = terrain; this.patches = new Map(); this.progs = new Map(); }
  onAdd(map, gl) {
    this.map = map; this.gl = gl; this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.125, .5, -.125, -.5, .875, .5, .875]), gl.STATIC_DRAW);
  }
  patch(z, x, y) {
    const k = `${z}/${x}/${y}`, up = Math.max(0, z - MAXZ), hit = this.patches.get(k); if (hit) { hit.used = this.t.frame; return hit; }
    const src = this.t.tiles.get(`${z - up}/${x >> up}/${y >> up}`); if (!src || src.state !== 'ready') { this.t.want({ z: z - up, x: x >> up, y: y >> up }, 50); return; }
    src.used = this.t.frame;
    if (this.made > 5) { this.map.triggerRepaint(); return; } this.made++;
    const inst = src.cpu ? this.plant(z, x, y, src, up) : this.sea(z, x, y);
    const gl = this.gl, p = { n: inst.n, used: this.t.frame, vao: gl.createVertexArray(), b: gl.createBuffer() };
    gl.bindVertexArray(p.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.b); gl.bufferData(gl.ARRAY_BUFFER, inst.buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.SHORT, false, 8, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, 4); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null);
    this.patches.set(k, p); return p;
  }
  pack(list) {
    list.sort((a, b) => a[1] - b[1]); const buf = new ArrayBuffer(Math.max(8, list.length * 8)), s = new Int16Array(buf), u = new Uint8Array(buf);
    list.forEach(([x, y, k, sz, t, ph], i) => { s[i * 4] = x * EXTENT; s[i * 4 + 1] = y * EXTENT; u[i * 8 + 4] = k; u[i * 8 + 5] = sz * 255; u[i * 8 + 6] = t * 255; u[i * 8 + 7] = ph * 255; });
    return { n: list.length, buf };
  }
  sea(z, x, y) { const L = []; for (let i = 0; i < 40; i++) { const a = hash(x * 40 + i, y, z); if (a < .012) L.push([hash(x, y, i), hash(y, x, i + 9), a < .005 ? KIND.whale : a < .008 ? KIND.sail : KIND.cargo, .45, .5, hash(i, x, y)]); } return this.pack(L); }
  plant(z, x, y, src, up) {
    const g = src.cpu, co = src.coast, s = 2 ** -up, ox = (x - ((x >> up) << up)) * s, oy = (y - ((y >> up) << up)) * s, L = [];
    const plane = (k, u, v) => g[(((k >> 1) * 260 + 2 + v * 256) | 0) * 520 + (((k & 1) * 260 + 2 + u * 256) | 0)] / 255;
    const lon = x / 2 ** z * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 2 ** z))) * 57.3;
    const X = x * N, Y = y * N, americas = lon < -30, arabic = lon > -18 && lon < 62 && lat > 11 && lat < 41 && !(lat > 35.8 && lon < 26), tropicAfrica = lon > -18 && lon < 50 && lat < 14 && lat > -30;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let m = 0; m < 2; m++) {
      const r = hash(X + i, Y + j, z * 7 + m), px = (i + .08 + .84 * hash(X + i, Y + j, z * 7 + m + 20)) / N, py = (j + .08 + .84 * hash(X + i, Y + j, z * 7 + m + 40)) / N, h = hash(X + i, Y + j, z * 7 + m + 60), t = hash(X + i, Y + j, z * 7 + m + 80);
      const u = ox + px * s, v = oy + py * s, sd = (co[((1 + v * 256) | 0) * 258 + ((1 + u * 256) | 0)] - 128) / 255 * 24, e = plane(0, u, v) - .502;
      if (sd < .35 * s + .12) { // water: a few boats inshore, whales out deep
        if (m || sd > -1.5) continue; if (r < .0016 && sd < -11) L.push([px, py, r < .0006 && e < -.15 ? KIND.whale : r < .0011 ? KIND.cargo : KIND.sail, .45, .5, h]); else if (r < .006 && sd > -11 && e < .01) L.push([px, py, KIND.sail, .3, .5, h]); continue;
      }
      const tree = plane(2, u, v), built = plane(3, u, v), warm = plane(5, u, v), crop = plane(4, u, v), T = warm * 42 - 12;
      if (built > .16 && r < built * 1.5 + .12) {
        let k; const big = built > .62;
        if (big && h < .16 + (built - .62) * 1.1) k = [KIND.tower, KIND.tower2, KIND.spire, KIND.block][(t * 4) | 0];
        else if (big && h < .7) k = KIND.block;
        else if (h > .965) k = arabic ? KIND.mosque : lat > 72 || (lon > 60 && lat > -12) ? KIND.block : KIND.church;
        else if (tropicAfrica && built < .35) k = t < .6 ? KIND.hut : KIND.houseFlat;
        else if (arabic || (T > 23 && tree < .2 && lon > 20)) k = t < .5 ? KIND.houseFlat : KIND.houseFlat2;
        else if (T < 7 || (lon > 95 && t < .6)) k = KIND.houseGrey; else k = t < .42 ? KIND.houseRed : t < .8 ? KIND.houseRed2 : KIND.houseGrey;
        L.push([px, py, k, .42 + (k > 11 && k < 16 ? .3 : 0) + h * .15, t, 0]); continue;
      }
      const thin = z < 6 ? .62 : z < 7 ? .85 : 1;
      if (r < (tree * 1.15 - .1) * thin || (tree > .04 && r < tree * .35)) {
        let k;
        if (T < 3.5) k = h < .52 ? KIND.fir : h < .9 ? KIND.fir2 : KIND.birch;
        else if (T < 9) k = h < .30 ? KIND.fir2 : h < .62 ? KIND.oak : h < .92 ? KIND.oak2 : KIND.birch;
        else if (T < 19.5) k = h < .52 ? KIND.oak : h < .96 ? KIND.oak2 : KIND.fir2;
        else if (tree > .55) k = h < .66 ? KIND.jungle : h < .96 ? KIND.jungle2 : KIND.palm;
        else k = tropicAfrica ? (h < .75 ? KIND.acacia : KIND.bush) : h < .4 ? KIND.palm : h < .7 ? KIND.jungle : KIND.bush;
        L.push([px, py, k, .25 + t * .32 + tree * .1, h, 0]); continue;
      }
      if (m) continue;
      if (crop < .2 && tree < .05 && built < .05 && e < .42 && T > 13) {
        if (T > 19 && r > .9965) L.push([px, py, americas ? KIND.cactus : lat > 0 && lon < 75 ? KIND.camel : KIND.rocks, .55, t, h]);
        else if (r > .985) L.push([px, py, h < .5 ? KIND.rocks : KIND.bush, .12, t, h]);
      } else if (crop > .4 && r > .985) L.push([px, py, T > 23 ? KIND.palm : KIND.oak2, .2, t, h]);
    }
    return this.pack(L);
  }
  // MapLibre's own coveringTiles() mixes zoom levels toward the rim of the globe, which would leave bare patches
  cover(z) {
    const b = this.map.getBounds(), n = 2 ** z, X = l => Math.floor((l + 180) / 360 * n), Y = l => { const r = Math.max(-85, Math.min(85, l)) * Math.PI / 180; return Math.floor((.5 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / (2 * Math.PI)) * n); };
    const out = []; let w = b.getWest(), e = b.getEast(); if (e < w) e += 360; const x0 = X(w), x1 = Math.min(X(e), x0 + 24);
    for (let y = Math.max(0, Y(b.getNorth())); y <= Math.min(n - 1, Y(b.getSouth()) + 1); y++) for (let x = x0; x <= x1; x++) out.push({ z, x: ((x % n) + n) % n, y });
    return out;
  }
  render(gl, args) {
    const map = this.map, Z = map.getZoom(), T = this.t; if (Z < 4.45 || this.off || !T.shown) return; this.made = 0;
    let pr = this.progs.get(args.shaderData.variantName);
    if (!pr) { pr = program(gl, VS(args.shaderData), FS, ['u_res', 'u_px', 'u_grow', 'u_time', 'u_a']); this.progs.set(args.shaderData.variantName, pr); }
    gl.useProgram(pr.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE);
    const dpr = map.getPixelRatio(); gl.uniform2f(pr.loc.u_res, gl.drawingBufferWidth / dpr, gl.drawingBufferHeight / dpr); gl.uniform1f(pr.loc.u_time, T.time); gl.uniform1i(pr.loc.u_a, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    const k0 = Math.floor(Z), f = Z - k0, ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    // As you zoom, one planting hands over to a denser one: old trees shrink away while new ones grow in.
    for (const [z, grow] of [[k0, 1 - ss(.62, .98, f)], [k0 + 1, ss(.5, .92, f)]]) {
      if (grow < .02 || z < 5) continue;
      const px = 27 * 2 ** ((Z - z) * .55) * (.52 + .48 * ss(4.6, 7, Z)); gl.uniform1f(pr.loc.u_px, px); gl.uniform1f(pr.loc.u_grow, grow);
      for (const c of this.cover(z)) {
        const p = this.patch(z, c.x, c.y); if (!p?.n) continue;
        setProjection(gl, pr.loc, args.getProjectionData({ tileID: { wrap: 0, canonical: c }, applyGlobeMatrix: true }));
        gl.bindVertexArray(p.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.n);
      }
    }
    gl.bindVertexArray(null);
    if (this.patches.size > 260) for (const [k, p] of [...this.patches].sort((a, b) => a[1].used - b[1].used).slice(0, 80)) if (p.used < T.frame) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.b); this.patches.delete(k); }
  }
}
