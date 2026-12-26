// ================================================================
//  v16 shader lighting: a WebGL pass laid over the finished 2D stage.
//  The floors and the fighters are drawn again, small, into two mask
//  pictures; the shader works out light from those and gives back one
//  see-through layer. The art itself is not changed.
//  Procedural noise, normal mapping, roughness, ambient occlusion, soft
//  directional shadows, subsurface scattering, planar reflection, water
//  caustics, fresnel rim light and volumetric mist.
//  Part of Lighting: REALISTIC. Off in FLAT and in performance mode.
// ================================================================
const SHD = { ok: true, gl: null, cv: null, A: document.createElement('canvas'), B: document.createElement('canvas'), k: 1, slow: 0, lastN: 0 };
// how polished the floor is (reflections), how much water light plays over it, how thick the mist is
const SHD_TH = { city: [.75, 0, .5], foundry: [.25, 0, .55], ice: [.9, .35, .5], sky: [.12, 0, .3], saw: [.15, 0, .35], moon: [.1, 0, .3], temple: [.3, .25, .6], storm: [.8, 0, .7], factory: [.45, 0, .45], toy: [.5, 0, .15], lab: [.7, 0, .35], desert: [0, 0, .35], eclipse: [.45, 0, .55], dawn: [.25, 0, .55], swamp: [.4, .3, .8], yard: [.2, 0, .45], lim_pool: [.9, .8, .3], lim_back: [.05, 0, .3], lim_office: [.35, 0, .3], lim_stair: [.25, 0, .4] };
const SHD_FS = `
precision highp float;
uniform sampler2D tA, tB; uniform vec2 px, uSun; uniform vec3 uCam, uSunC, uFog, uSet; uniform vec2 uView; uniform float uT; uniform vec4 uL[4]; uniform vec3 uLC[4];
varying vec2 v;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return n(p) * .55 + n(p * 2.1 + 7.) * .3 + n(p * 4.3 + 3.) * .15; }
float caus(vec2 p, float t){ p += vec2(n(p * .7 + t * .3), n(p * .7 - t * .25 + 9.)) * 1.6; float a = 1. - abs(2. * n(p + t * .35) - 1.), b = 1. - abs(2. * n(p * 1.3 + 5. - t * .3) - 1.); float c = 1. - abs(2. * n(p * 1.9 - t * .4 + 2.) - 1.); return pow(a * b, 3.) * .9 + pow(b * c, 4.) * 1.1; }
float ht(vec2 u){ vec4 a = texture2D(tA, u); return a.a * .8 + dot(a.rgb, vec3(.3, .6, .1)) * .7; }
void main(){
  vec4 A = texture2D(tA, v), B = texture2D(tB, v);
  float fl = A.a * (1. - B.a), bd = B.a, z = uCam.z, wetK = uSet.x, wat = uSet.y;            // floor, body
  vec2 w = (v - .5) * uView / z + uCam.xy;                                                   // place in the stage
  float jt = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec2 S = vec2(uSun.x, uSun.y); float dark = 0.; vec3 add = vec3(0.);
  vec2 e = px * 1.2;
  if (fl > .02) {
    // procedural noise + roughness: worn and polished patches
    float nz = fbm(w * .021), fine = n(w * .33), rough = clamp(.35 + .75 * nz - wetK * .3, .05, 1.);
    dark += (.5 - nz) * .14 + (.5 - fine) * .05;
    // normal mapping: slopes read from the floor art, plus fine grain
    vec2 g = vec2(ht(v - vec2(e.x, 0.)) - ht(v + vec2(e.x, 0.)), ht(v - vec2(0., e.y)) - ht(v + vec2(0., e.y))) + (vec2(n(w * .33 + vec2(.8, 0.)), n(w * .33 + vec2(0., .8))) - fine) * -.12;
    vec3 N = normalize(vec3(g * 1.6, 1.)); float nl = dot(N.xy, S);
    add += uSunC * max(nl, 0.) * mix(.5, .22, rough); dark += max(-nl, 0.) * .34;
    for (int i = 0; i < 4; i++) { vec2 d = (uL[i].xy - v) * uView; float r = uL[i].z, l = length(d); if (r > 1. && l < r) { float k = 1. - l / r; vec3 L = normalize(vec3(d, r * .3)); add += uLC[i] * k * k * (max(dot(N, L) - L.z, 0.) * .9 + pow(max(dot(N, normalize(L + vec3(0., 0., 1.))), 0.), mix(60., 8., rough)) * .22 * (1. - rough * .6)); } }
    // ambient occlusion + soft shadow of the fighters
    float ao = 0., sh = 0.;
    for (int i = 0; i < 8; i++) { float t = (float(i) + jt) / 8., a = float(i) * 2.399 + jt * 6.28; ao += texture2D(tB, v + vec2(cos(a), sin(a)) * px * z * 11. * sqrt(t)).a; sh += texture2D(tB, v + (S + vec2(cos(a), sin(a)) * .22 * t) * px * z * 62. * t).a * (1. - t); }
    dark += ao / 8. * .34 + min(sh / 3.2, 1.) * .34;
    // planar reflection: the top of the floor mirrors who stands on it
    float D = 0., st = z * 2.2;
    for (int i = 1; i <= 15; i++) { if (texture2D(tA, v - vec2(0., px.y * st * float(i))).a < .5) { D = (float(i) - jt * .5) * st; break; } }
    if (D > 0. && wetK > 0.) { float t = D / (st * 15.), rp = (n(vec2(w.x * .12, w.y * .5 + uT * 1.2)) - .5) * 5. * z * (rough + .25) * t; vec4 r = texture2D(tB, v + vec2(rp, -2. * D) * px);
      float fr = (1. - t) * (1. - t) * wetK * (1.1 - rough); add += (r.rgb * .75 + uFog * .1 * (1. - r.a)) * fr; dark += r.a * fr * .35; }
    add += uSunC * (1. - smoothstep(0., 3.2 * z, D)) * step(.01, D) * (1. - rough) * (.1 + .25 * wetK);
  } else if (bd < .5) {
    float ao = 0.; for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + jt; ao += texture2D(tA, v + vec2(cos(a), sin(a)) * px * z * 13. * (.4 + .6 * jt)).a; } dark += ao / 6. * .16;
  }
  if (bd > .02) {
    float th = 0.; vec2 g = vec2(0.);
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 d = vec2(cos(a), sin(a)); float s = texture2D(tB, v + d * px * z * 4.2).a; th += s; g -= d * s; }
    th /= 8.; float edge = 1. - th, face = dot(g, S) / (length(g) + .001);
    add += (B.rgb * .8 + vec3(.35, .06, .03)) * edge * max(face, 0.) * .5 * bd;               // subsurface: light soaking through thin limbs
    add += (uSunC * .8 + .2) * pow(edge, 2.2) * (.18 + .82 * max(face, 0.)) * .75 * bd;       // fresnel rim
    dark += edge * max(-face, 0.) * .22 * bd;
  }
  if (wat > 0.) { float c = caus(w * .022, uT); add += mix(uFog, vec3(.75, 1., 1.), .6) * c * wat * (.16 * fl + .13 * bd + .06 * (1. - fl) * (1. - bd) * step(.75, wat)); }
  // mist: drifting noise, thicker low down, cut into shafts by the floors between it and the sun
  float m = fbm(w * vec2(.0021, .0042) + vec2(uT * .035, uT * .008)) * .75 + n(w * .011 - vec2(uT * .09, 0.)) * .25, sf = 0.;
  for (int i = 0; i < 8; i++) { float t = (float(i) + jt) / 8.; vec2 u = v + S * t * vec2(.30, .30 * uView.x / uView.y); sf += texture2D(tA, u).a * step(0., u.y) * step(u.x, 1.) * step(0., u.x); }
  float lit = 1. - sf / 8., f = smoothstep(.3, .85, m) * uSet.z * mix(.1, .34, smoothstep(.15, 1., v.y)) * mix(1., .3, max(fl, bd));
  vec3 fc = uFog * (.45 + .55 * lit) + uSunC * .22 * lit;
  dark = clamp(dark, -.0, .7);
  gl_FragColor = vec4(min(add * (1. - f) + fc * f, vec3(1.)), clamp(1. - (1. - dark) * (1. - f), 0., 1.));
}`;
function shdInit() {
  const c = SHD.cv = document.createElement('canvas'); c.width = c.height = 4;
  const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return false;
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const P = gl.createProgram(); gl.attachShader(P, mk(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, SHD_FS)); gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
  gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  SHD.u = {}; for (const k of ['tA', 'tB', 'px', 'uSun', 'uCam', 'uSunC', 'uFog', 'uSet', 'uView', 'uT', 'uL', 'uLC']) SHD.u[k] = gl.getUniformLocation(P, k);
  SHD.tex = [0, 1].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.uniform1i(SHD.u.tA, 0); gl.uniform1i(SHD.u.tB, 1);
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); SHD.gl = null; SHD.ok = false; });
  c.addEventListener('webglcontextrestored', () => { SHD.ok = true; });
  SHD.gl = gl; return true;
}
const shdOn = () => realOn() && SHD.ok && SET.fx;
function drawShade() {
  const m = G.map; if (!SHD.gl) { try { if (!shdInit()) { SHD.ok = false; return; } } catch (e) { SHD.ok = false; console.warn('shader lighting off', e); return; } }
  const gl = SHD.gl, M = ctx.getTransform(), W = Math.max(64, Math.round(Math.min(VW, 1280) * .62 * SHD.k)), s = W / VW, H = Math.max(36, Math.round(VH * s)), k = s / DPR;
  for (const c of [SHD.A, SHD.B]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  if (SHD.cv.width !== W || SHD.cv.height !== H) { SHD.cv.width = W; SHD.cv.height = H; gl.viewport(0, 0, W, H); }
  const a = SHD.A.getContext('2d'), b = SHD.B.getContext('2d');
  for (const g of [a, b]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.setTransform(M.a * k, M.b * k, M.c * k, M.d * k, M.e * k, M.f * k); }
  for (const q of m.plats) { if (!q.alive) continue; drawPlatform(a, q, m); a.globalAlpha = 1; }
  for (const p of G.props) if (p.alive) { drawProp(b, p); b.globalAlpha = 1; }
  if (!G.noFig) {
    for (const r of G.rags) { if (r.gib) drawGibs(b, r); else drawStick(b, r.pts, r.burnt ? '#2a2422' : r.col, { face: r.face || 1, cos: r.burnt ? null : r.pl && r.pl.cos }); b.globalAlpha = 1; }
    for (const p of G.players) if (p.alive && !p.reform && !p.titan && !cineHidesPlayer(p)) { drawStick(b, dentedJoints(p), p.cos && p.cos[4] ? paintCol(p.cos[4], G.t, p.idx) || p.color : p.color, { face: p.face, cos: p.cos }); b.globalAlpha = 1; }
  }
  const u = SHD.u, th = m.theme, c = G.cam, sun = th.sun, T = SHD_TH[m.def.theme] || [.25, 0, .4], rgb = q => hexRgb(q).map(x => x / 255);
  let sx = sun ? sun.x - .5 : -.35, sy = sun ? Math.min(-.35, sun.y - .75) : -.9; const sl = Math.hypot(sx, sy); sx /= sl; sy /= sl;
  [SHD.A, SHD.B].forEach((q, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, SHD.tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); });
  gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform2f(u.uSun, sx, sy); gl.uniform3f(u.uCam, c.x, c.y, c.z * s); gl.uniform2f(u.uView, W, H); gl.uniform3fv(u.uSunC, rgb(sun ? sun.glow : th.light)); gl.uniform3fv(u.uFog, rgb(mixHex(th.fog && th.fog.length === 7 ? th.fog : '#8899aa', '#ffffff', .15))); gl.uniform3fv(u.uSet, T); gl.uniform1f(u.uT, (performance.now() / 1000) % 600);
  // the four strongest lights on screen
  const Ls = realLights(m).filter(l => l[4] > .15 && !(l[3] === '#ffffff' && l[2] === 170)).map(l => ({ x: (l[0] * M.a + l[1] * M.c + M.e) * k, y: (l[0] * M.b + l[1] * M.d + M.f) * k, r: l[2] * M.a * k, c: l[3], a: l[4] })).filter(l => l.x > -l.r && l.x < W + l.r && l.y > -l.r && l.y < H + l.r).sort((p, q) => q.a * q.r - p.a * p.r).slice(0, 4);
  const pa = new Float32Array(16), pc = new Float32Array(12); Ls.forEach((l, i) => { pa.set([l.x / W, l.y / H, l.r, 0], i * 4); let q; try { q = rgb(l.c); } catch (e) { q = [1, .8, .5]; } pc.set(q.map(x => (x === x ? x : 1) * l.a), i * 3); }); gl.uniform4fv(u.uL, pa); gl.uniform3fv(u.uLC, pc);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.drawImage(SHD.cv, 0, 0, cv.width, cv.height); ctx.restore();
}
const _drawKillCamS = drawKillCam;
drawKillCam = function (g) { _drawKillCamS(g); if (shdOn()) drawShade(); };
// a slow phone first gets a smaller lighting picture, then none
const _perfAdaptS = perfAdapt;
perfAdapt = function () {
  _perfAdaptS();
  if (!shdOn() || document.hidden || G.paused || !PERF.fps || SHD.hold) return;
  SHD.slow = PERF.fps < 45 ? SHD.slow + .5 : Math.max(0, SHD.slow - .5);
  if (SHD.slow >= 4) { SHD.slow = 0; if (SHD.k > .6) SHD.k = .55; else { SHD.ok = false; try { coinToast('Shader lighting turned off to keep the game smooth'); } catch (e) { } } }
};
