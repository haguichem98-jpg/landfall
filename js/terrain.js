// The painted world. A MapLibre custom layer that draws our own tiles:
//   c/ = land colour, d/ = greyscale data (coast distance, depth, sea floor, trees, towns, fields, warmth)
// Colour comes from the tiles; everything that must stay crisp or move is worked out here, per pixel.
import { createTileMesh } from '../vendor/maplibre-gl.mjs';

export const EXTENT = 8192, MAXZ = 6;
const UNI = ['u_projection_matrix', 'u_projection_fallback_matrix', 'u_projection_clipping_plane', 'u_projection_tile_origin',
  'u_projection_tile_origin_position', 'u_projection_transition', 'u_projection_tile_mercator_coords'];

export function setProjection(gl, loc, d) {
  gl.uniformMatrix4fv(loc.u_projection_matrix, false, d.mainMatrix);
  if (loc.u_projection_fallback_matrix) gl.uniformMatrix4fv(loc.u_projection_fallback_matrix, false, d.fallbackMatrix);
  if (loc.u_projection_tile_mercator_coords) gl.uniform4f(loc.u_projection_tile_mercator_coords, ...d.tileMercatorCoords);
  if (loc.u_projection_clipping_plane) gl.uniform4f(loc.u_projection_clipping_plane, ...d.clippingPlane);
  if (loc.u_projection_transition) gl.uniform1f(loc.u_projection_transition, d.projectionTransition);
  if (loc.u_projection_tile_origin && d.tileOrigin) gl.uniform4f(loc.u_projection_tile_origin, ...d.tileOrigin);
  if (loc.u_projection_tile_origin_position && d.tileOriginPosition) gl.uniform2f(loc.u_projection_tile_origin_position, ...d.tileOriginPosition);
}

export function program(gl, vs, fs, names = []) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const loc = {};
  for (const n of [...UNI, ...names]) loc[n] = gl.getUniformLocation(p, n);
  return { p, loc };
}

const NOISE = `
uint hsh(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x; }
float h21(vec2 i){ return float(hsh(uvec2(ivec2(i)&4095))&0xffffu)/65535.; }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 v_uv; in vec3 v_sph; out vec4 o;
uniform sampler2D u_c,u_d; uniform vec4 u_sub; uniform vec2 u_org; uniform float u_k,u_zoom,u_scale,u_dpr,u_time,u_alpha,u_land,u_hor,u_field; uniform vec2 u_forg; uniform float u_fk; uniform vec3 u_eye;
${NOISE}
const vec2 DS=vec2(520.,1296.);
float cub(vec2 uv){                       // smooth (B-spline) coast lookup, so magnified coasts curve instead of stepping
  vec2 p=2.+uv*512.-.5, i=floor(p), f=p-i, f2=f*f, f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
  vec2 g0=w0+w1, g1=w2+w3, a=clamp(i-1.+w1/g0+.5,vec2(.5),vec2(515.5)), b=clamp(i+1.+w3/g1+.5,vec2(.5),vec2(515.5));
  return g0.y*(g0.x*texture(u_d,vec2(a.x,a.y)/DS).r+g1.x*texture(u_d,vec2(b.x,a.y)/DS).r)
        +g1.y*(g0.x*texture(u_d,vec2(a.x,b.y)/DS).r+g1.x*texture(u_d,vec2(b.x,b.y)/DS).r);
}
float pl(int k, vec2 uv){ return texture(u_d,(vec2(float(k&1)*260.,516.+float(k>>1)*260.)+2.+uv*256.)/DS).r; }
vec3 sea(float d){ // d: 0 surf .. 1 abyss
  const vec3 c0=vec3(.560,.820,.800),c1=vec3(.330,.690,.735),c2=vec3(.180,.545,.660),c3=vec3(.125,.410,.560),c4=vec3(.085,.300,.450);
  return d<.09?mix(c0,c1,d/.09):d<.2?mix(c1,c2,(d-.09)/.11):d<.52?mix(c2,c3,(d-.2)/.32):mix(c3,c4,min((d-.52)/.33,1.));
}
// two crossing swells, bent by slow noise so the pattern never lines up with the tiles
float swell(vec2 q,float T){ vec2 b=vec2(vn(q*.21+9.),vn(q*.21+71.))*1.6; vec2 a=mat2(.89,.45,-.45,.89)*(q+b), c=mat2(.80,-.60,.60,.80)*(q-b.yx);
  float n=vn(a*vec2(.26,1.05)+vec2(T*.05,T*.22))*.62+vn(c*vec2(.3,1.2)+vec2(-T*.05,T*.17)+37.)*.38;
  return smoothstep(.60,.74,n)*(1.-smoothstep(.74,.80,n)*.75)*smoothstep(.40,.75,vn(q*.17+vec2(T*.03,19.))); }
void main(){
  vec2 t=vec2(v_uv.x,clamp(v_uv.y,0.,1.)), uv=u_sub.xy+t*u_sub.zw;
  float sd=(cub(uv)-.50196)*24.;          // texels, + inland
  float css=sd*u_scale;                    // css pixels
  float la=abs(asin(clamp(v_sph.z/max(length(v_sph),.001),-1.,1.)))*57.29578;
  float e=(pl(0,uv)-.50196)*2.008, warm=sd>0.&&u_land>.5?pl(5,uv):clamp((39.5-.0075*pow(la,1.95))/42.,0.,1.);
  vec2 q=u_org+t*u_k; float f=fract(u_zoom);
  float land=clamp(css*u_dpr*1.0+.5,0.,1.);
  if(u_scale<1.) land=smoothstep(-.7,.7,sd);
  // ---- water
  vec3 w=vec3(0);
  if(land<1.){
    // shallow water is smoothed: at high zoom the compressed depth data would otherwise show as faint squares
    float eb=e; if(u_scale>1.3&&e>-.34){ vec2 j=(vec2(vn(q*.4+11.),vn(q*.4+83.))-.5)*.02; vec2 k=min(vec2(1.),(.5-abs(uv-.5))/.034); eb=0.; // k: no reach at a tile's edge, so neighbours agree
      for(int i=0;i<8;i++){ float a=float(i)*.7854+.3; eb+=pl(0,clamp(uv+k*(j+vec2(cos(a),sin(a))*(i%2==0?.022:.011)),0.,1.)); } eb=(eb/8.-.50196)*2.008; eb=mix(eb,e,smoothstep(.2,.34,-e)); }
    float dep=clamp(-eb,0.,1.), lake=smoothstep(.008,.09,eb);
    float bed=(pl(1,uv)-.50196)*2.;
    w=sea(max(dep,.035)); w=mix(w,w*vec3(.80,.94,.99)+vec3(.03,.01,.01),smoothstep(.62,.40,warm)*smoothstep(.5,.0,dep));
    w=mix(w,mix(vec3(.42,.73,.765),vec3(.285,.62,.71),smoothstep(0.,30.,-css)),lake);
    w*=1.+bed*(.55-.2*dep);
    float near=u_zoom<3.?0.:smoothstep(3.,5.,u_zoom);
    float sh=exp(min(css,0.)/(7.+u_zoom*1.6))*smoothstep(-11.6,-5.,sd);
    vec3 reef=mix(vec3(.55,.76,.80),vec3(.55,.86,.80),smoothstep(.45,.8,warm));
    w=mix(w,reef,sh*.62*near);
    // swell: two drifting noise sheets, one octave handing over to the next as you zoom
    float T=u_time;
    float s1=swell(q,T), s2=swell(q*2.,T*1.4);
    float s=mix(s1,s2,f), amp=smoothstep(2.6,5.2,u_zoom);
    w*=1.+(vn(q*.12+T*.05)-.5)*.07*amp; w+=vec3(.75,.95,1.)*s*.13*amp;
    // surf rolling in along the shore
    float surf=smoothstep(4.2,5.8,u_zoom), n=vn(q*1.3+3.)*.6+vn(q*3.1)*.4;
    float ph=css*.34+T*.75+n*3.2; float line=pow(max(sin(ph),0.),9.)*exp(css/9.)*smoothstep(.0,-1.5,css);
    w=mix(w,vec3(.97,1.,.99),clamp(line*(.35+n*.9),0.,.85)*surf*(1.-.75*lake));
    w=mix(w,vec3(.96,.99,.98),smoothstep(-2.2,-.3,css)*(.35+.4*n)*surf*(.9-.6*lake));
    // sea ice toward the poles
    float ice=smoothstep(.13,.02,warm+ (vn(q*.35)-.5)*.10+(vn(q*1.4)-.5)*.05); w=mix(w,vec3(.90,.95,.97),ice*.8*(1.-lake));
  }
  // ---- land
  vec3 l=vec3(0);
  if(land>0.){
    l=u_land>.5?texture(u_c,(2.+uv*512.)/516.).rgb:vec3(.72,.76,.55);
    float dt=smoothstep(4.5,6.5,u_zoom);
    { float wood=pl(2,uv); l*=1.+(vn(q*.23+5.)+vn(q*.61+50.)-1.)*.16*wood*smoothstep(4.,5.5,u_zoom); }
    if(dt>0.){
      float g=mix(vn(q*2.)*.6+vn(q*4.3)*.4, vn(q*4.)*.6+vn(q*8.6)*.4, f)-.5;
      l*=1.+g*.10*dt;
      float crop=pl(4,uv)*u_field;
      if(crop>.05){ // farmland: a quilt of parcels, some of them ploughed
        vec2 fp=u_forg+t*u_fk; float wob=vn(fp*.23)*1.7; mat2 R=mat2(.93,-.37,.37,.93); vec2 r=R*fp+wob; r.x+=floor(r.y*.62)*.41;
        vec2 id=floor(r*vec2(.42,.62)), fr=fract(r*vec2(.42,.62));
        float a=h21(id+vec2(511.)),b=h21(id+vec2(97.,311.));
        vec3 tone=a<.3?vec3(.80,.77,.47):a<.55?vec3(.62,.73,.41):a<.75?vec3(.90,.84,.58):a<.9?vec3(.71,.63,.43):vec3(.52,.67,.40);
        float fur=sin((b<.5?fr.x:fr.y)*44.)*.5+.5; tone*=1.-fur*.09*step(.35,b)*smoothstep(7.3,8.2,u_zoom);
        float edge=min(min(fr.x,1.-fr.x)/.42,min(fr.y,1.-fr.y)/.62); tone=mix(vec3(.47,.58,.34),tone,smoothstep(.0,.10,edge));
        l=mix(l,l*.35+tone*.65,smoothstep(.25,.75,crop+(b-.5)*.3)*.8);
      }
    }
    float beach=smoothstep(4.6,6.4,u_zoom)*smoothstep(.34,.55,warm);
    float bw=2.6+vn(q*.7)*3.; l=mix(l,vec3(.955,.895,.72),(1.-smoothstep(bw*.4,bw,css))*beach*.9);
    l*=1.-.10*(1.-smoothstep(0.,1.6,css))*(1.-beach)*step(3.,u_zoom);
  }
  vec3 c=mix(w,l,land);
  if(la>83.){ float pole=smoothstep(83.6,84.9,la); c=mix(c,v_sph.z>0.?vec3(.785,.872,.918):vec3(.96,.978,.988),pole); }
  // globe: soft shading toward the limb
  if(u_hor<.999){ float m=dot(normalize(v_sph),u_eye); float k=clamp((m-u_hor)/(1.-u_hor),0.,1.);
    float rim=1.-pow(k,.42); c=mix(c,vec3(.80,.90,.94),rim*rim*.9); c*=1.03-.10*smoothstep(.5,0.,k)*(1.-rim); }
  o=vec4(c,1.)*u_alpha;
}`;

const HALO = `#version 300 es
precision highp float; out vec4 o; uniform vec4 u_g; uniform vec2 u_res; uniform float u_dpr;
void main(){ vec2 p=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_dpr; float r=u_g.z, d=length(p-u_g.xy);
  float a=exp(-max(d-r,0.)/(r*.10))*.75; vec2 sp=p-u_g.xy-vec2(r*.10,r*.16); float s=smoothstep(r*1.12,r*.90,length(sp))*.20;
  vec3 c=mix(vec3(.09,.28,.36),vec3(1.),a/(a+s*(1.-a)+1e-4)); float A=a+s*(1.-a); o=vec4(c*A,A)*smoothstep(-.6,.6,d-r+3.); }`;

export class Terrain {
  constructor({ url, land, maxTiles = 160 }) {
    this.id = 'terrain'; this.type = 'custom'; this.renderingMode = '2d';
    this.url = url; this.land = land; this.tiles = new Map(); this.max = maxTiles;
    this.progs = new Map(); this.meshes = new Map(); this.t0 = performance.now(); this.queue = []; this.busy = 0; this.time = 0;
  }
  onAdd(map, gl) { this.map = map; this.gl = gl; this.want({ z: 0, x: 0, y: 0 }); }
  key(z, x, y) { return `${z}/${x}/${y}`; }
  want(t, pri = 0) {
    const k = this.key(t.z, t.x, t.y); let e = this.tiles.get(k);
    if (!e) { e = { k, ...t, state: 'new', used: 0 }; this.tiles.set(k, e); this.queue.push(e); }
    e.used = this.frame || 0; e.pri = pri; return e;
  }
  pump() {
    if (!this.queue.length) return;
    this.queue = this.queue.filter(e => { const stale = this.frame - e.used > 20 && e.z > 0; if (stale) this.tiles.delete(e.k); return !stale; });
    this.queue.sort((a, b) => a.z - b.z || a.pri - b.pri);
    while (this.busy < 10 && this.queue.length) this.load(this.queue.shift());
  }
  async load(e) {
    this.busy++; e.state = 'loading';
    const img = async kind => {
      const r = await fetch(`${this.url}/${kind}/${e.k}.webp`); if (!r.ok) throw new Error(r.status);
      return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    };
    try {
      const [d, c] = await Promise.all([img('d'), this.land.has(e.k) ? img('c') : null]);
      e.d = this.tex(d, true); e.c = c && this.tex(c, false); e.hasLand = !!c;
      if (e.z >= 5 && c) { // keep the planes on the CPU too: the planting layer reads them
        const cv = new OffscreenCanvas(520, 780), x = cv.getContext('2d', { willReadFrequently: true });
        x.drawImage(d, 0, -516); const a = x.getImageData(0, 0, 520, 780).data, g = new Uint8Array(520 * 780);
        for (let i = 0; i < g.length; i++) g[i] = a[i * 4]; e.cpu = g;
        const cs = new OffscreenCanvas(260, 260), y = cs.getContext('2d', { willReadFrequently: true });
        y.drawImage(d, 0, 0, 516, 516, 0, 0, 258, 258); const s = y.getImageData(0, 0, 258, 258).data, h = new Uint8Array(258 * 258);
        for (let i = 0; i < h.length; i++) h[i] = s[i * 4]; e.coast = h;
      }
      d.close?.(); c?.close?.(); e.state = 'ready'; e.t = performance.now();
    } catch (err) { e.state = 'failed'; e.t = performance.now(); setTimeout(() => this.tiles.get(e.k) === e && this.tiles.delete(e.k), 4000); }
    this.busy--; this.map.triggerRepaint(); this.pump();
  }
  tex(bmp, grey) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (grey) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bmp);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  evict() {
    if (this.tiles.size <= this.max) return;
    const old = [...this.tiles.values()].filter(e => e.state === 'ready' && e.used < this.frame - 2 && e.z > 1).sort((a, b) => a.used - b.used);
    for (const e of old.slice(0, this.tiles.size - this.max)) { this.gl.deleteTexture(e.d); e.c && this.gl.deleteTexture(e.c); this.tiles.delete(e.k); }
  }
  best(z, x, y) { // nearest loaded tile at or above
    for (let i = 0; i <= z; i++) { const e = this.tiles.get(this.key(z - i, x >> i, y >> i)); if (e?.state === 'ready') { e.used = this.frame; return { e, i }; } }
  }
  mesh(gl, z, y) {
    const g = z < 2 ? 32 : z < 4 ? 16 : 8, n = y === 0, s = y === (1 << z) - 1, k = `${g}${n}${s}`;
    if (this.meshes.has(k)) return this.meshes.get(k);
    const m = createTileMesh({ granularity: g, generateBorders: false, extendToNorthPole: n, extendToSouthPole: s }, '16bit');
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.SHORT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null); const r = { vao, n: m.indices.byteLength / 2 }; this.meshes.set(k, r); return r;
  }
  prog(gl, sd) {
    if (this.progs.has(sd.variantName)) return this.progs.get(sd.variantName);
    const vs = `#version 300 es
${sd.vertexShaderPrelude}
${sd.define}
layout(location=0) in vec2 a_pos; out vec2 v_uv; out vec3 v_sph; uniform vec4 u_merc;
void main(){ gl_Position=projectTile(a_pos,a_pos); v_uv=a_pos/${EXTENT}.; vec2 m=u_merc.xy+v_uv*u_merc.zw;
  float lo=(m.x*2.-1.)*3.14159265, t=exp(3.14159265-m.y*6.2831853), c=2.*t/(t*t+1.), s=(t*t-1.)/(t*t+1.);
  v_sph=vec3(cos(lo)*c,sin(lo)*c,s); if(a_pos.y<-32767.5) v_sph=vec3(0,0,1); if(a_pos.y>32766.5) v_sph=vec3(0,0,-1); }`;
    const r = program(gl, vs, FRAG,
      ['u_c', 'u_d', 'u_sub', 'u_org', 'u_k', 'u_zoom', 'u_scale', 'u_dpr', 'u_time', 'u_alpha', 'u_land', 'u_hor', 'u_eye', 'u_merc', 'u_field', 'u_forg', 'u_fk']);
    this.progs.set(sd.variantName, r); return r;
  }
  globe() { // apparent disc of the globe in css pixels
    const m = this.map, c = m.getCenter(), h = m.getCanvas().clientHeight, D = 1.5 * h;
    const R = 512 * 2 ** m.getZoom() / (2 * Math.PI) / Math.cos(c.lat * Math.PI / 180), p = m.project(c);
    const hor = R / (R + D); return { x: p.x, y: p.y, r: D * hor / Math.sqrt(1 - hor * hor), hor, R };
  }
  visible(size) {
    return this.map.coveringTiles({ tileSize: size, minzoom: 0, maxzoom: MAXZ, roundZoom: false }).map(id => ({ id, ...pick(id.canonical), wrap: id.wrap }));
  }
  render(gl, args) {
    this.frame = (this.frame || 0) + 1;
    const map = this.map, zoom = map.getZoom(), dpr = map.getPixelRatio(), G = this.globe(), globe = args.shaderData.variantName === 'globe' || zoom < 10;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    if (globe && G.r < Math.hypot(W, H) / dpr) {
      this.halo ||= program(gl, `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }`, HALO, ['u_g', 'u_res', 'u_dpr']);
      this.empty ||= gl.createVertexArray();
      gl.useProgram(this.halo.p); gl.bindVertexArray(this.empty); gl.uniform4f(this.halo.loc.u_g, G.x, G.y, G.r, 0); gl.uniform2f(this.halo.loc.u_res, W, H); gl.uniform1f(this.halo.loc.u_dpr, dpr); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const { p, loc } = this.prog(gl, args.shaderData); gl.useProgram(p);
    const lod = Math.floor(zoom), c = map.getCenter(), la = c.lat * Math.PI / 180, lo = c.lng * Math.PI / 180;
    gl.uniform1i(loc.u_c, 0); gl.uniform1i(loc.u_d, 1); gl.uniform1f(loc.u_zoom, zoom); gl.uniform1f(loc.u_dpr, dpr); gl.uniform1f(loc.u_time, this.time);
    gl.uniform1f(loc.u_hor, globe ? G.hor : 1); gl.uniform3f(loc.u_eye, Math.cos(lo) * Math.cos(la), Math.sin(lo) * Math.cos(la), Math.sin(la));
    gl.uniform1f(loc.u_field, Math.min(1, Math.max(0, (zoom - 6.3) / 1.0)));
    const now = performance.now(), list = this.visible(dpr > 1.4 ? 362 : 512); let fading = false;
    const draw = (t, e, i, alpha) => {
      const n = 2 ** t.z, k = 64 * 2 ** (lod - t.z), fk = 64 * 2 ** (8 - t.z), s = 2 ** -i;
      gl.uniform4f(loc.u_sub, (t.x - ((t.x >> i) << i)) * s, (t.y - ((t.y >> i) << i)) * s, s, s);
      gl.uniform2f(loc.u_org, (t.x * k) % 4096, (t.y * k) % 4096); gl.uniform1f(loc.u_k, k);
      gl.uniform2f(loc.u_forg, (t.x * fk) % 4096, (t.y * fk) % 4096); gl.uniform1f(loc.u_fk, fk);
      gl.uniform1f(loc.u_scale, 2 ** (zoom - e.z)); gl.uniform1f(loc.u_alpha, alpha); gl.uniform1f(loc.u_land, e.c ? 1 : 0); gl.uniform4f(loc.u_merc, t.x / n, t.y / n, 1 / n, 1 / n);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.c || e.d); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.d);
      const m = this.mesh(gl, t.z, t.y); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    };
    list.forEach((t, idx) => {
      const own = this.want(t, idx);
      setProjection(gl, loc, args.getProjectionData({ tileID: { wrap: t.wrap, canonical: t.id.canonical }, applyGlobeMatrix: true }));
      const a = own.state === 'ready' ? Math.min(1, (now - own.t) / 260) : 0;
      if (a < 1) { const b = t.z > 0 && this.best(t.z - 1, t.x >> 1, t.y >> 1); if (b) draw(t, b.e, b.i + 1, 1); if (own.state === 'ready') fading = true; }
      if (a > 0) draw(t, own, 0, a);
    });
    this.shown = list; gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
    this.pump(); this.evict(); if (fading) map.triggerRepaint();
    this.idle = !this.busy && !this.queue.length && !fading;
  }
}
const pick = c => ({ z: c.z, x: c.x, y: c.y });
