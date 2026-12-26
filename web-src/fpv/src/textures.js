// Procedural, seamlessly tiling PBR-ish textures (colour + normal map) built on canvases at load time.
import * as THREE from 'three';
import { PHOTOS } from './photos.js';
import { ROUGH } from './rough.js';

let SEED = 1337;
function hash2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// tileable value noise: lattice wraps with period p
function vnoise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(x0, y0, s), b = hash2(x1, y0, s), c = hash2(x0, y1, s), d = hash2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm over unit square [0,1)^2, base frequency f (integer so it tiles)
function fbm(u, v, f, oct = 5, s = 0, gain = .5) {
  let sum = 0, amp = .5, norm = 0;
  for (let o = 0; o < oct; o++) { sum += amp * vnoise(u * f, v * f, f, s + o * 17); norm += amp; amp *= gain; f *= 2; }
  return sum / norm;
}
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// build colour + height via per-pixel function, then optional 2D canvas decoration pass
function make(N, pix, deco) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(N, N); const H = new Float32Array(N * N);
  const out = [0, 0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    pix(x / N, y / N, out);
    const i = (y * N + x) * 4;
    img.data[i] = clamp01(out[0]) * 255; img.data[i + 1] = clamp01(out[1]) * 255; img.data[i + 2] = clamp01(out[2]) * 255; img.data[i + 3] = 255;
    H[y * N + x] = out[3];
  }
  ctx.putImageData(img, 0, 0);
  if (deco) deco(ctx, N, H);
  return { cv, H, N };
}
// height field -> tangent-space normal map
function normalMap(H, N, str) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = H[y * N + (x + N - 1) % N], r = H[y * N + (x + 1) % N], u = H[((y + N - 1) % N) * N + x], d = H[((y + 1) % N) * N + x];
    let nx = (l - r) * str, ny = (d - u) * str, nz = 1; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    const i = (y * N + x) * 4; img.data[i] = (nx * .5 + .5) * 255; img.data[i + 1] = (ny * .5 + .5) * 255; img.data[i + 2] = (nz * .5 + .5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return cv;
}
// stamp a canvas stroke into the height field too (cracks, mortar etc.)
function heightFromCanvasDark(ctx, N, H, k) {
  const d = ctx.getImageData(0, 0, N, N).data;
  return d;
}

const GEN = {
  concrete(N) {
    const R = rng(11);
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 8, 6, 1), big = fbm(u, v, 2, 4, 2), fine = fbm(u, v, 64, 2, 3);
      let c = .56 + (n - .5) * .22 + (fine - .5) * .08;
      const stain = clamp01((big - .55) * 4); c *= 1 - stain * .28;
      const tint = (fbm(u, v, 4, 3, 9) - .5) * .05;
      o[0] = c + tint; o[1] = c + tint * .4; o[2] = c - tint * .3 + .01; o[3] = n * .6 + fine * .4;
      if (hash2((u * N) | 0, (v * N) | 0, 77) > .992) { o[0] *= .55; o[1] *= .55; o[2] *= .55; o[3] -= .5; }
    }, (ctx, N, H) => {
      // cracks
      ctx.strokeStyle = 'rgba(40,38,36,.55)'; ctx.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        let x = R() * N, y = R() * N, a = R() * 6.28; ctx.lineWidth = 1 + R() * 1.4; ctx.beginPath(); ctx.moveTo(x, y);
        for (let s = 0; s < 40; s++) { a += (R() - .5) * .9; x += Math.cos(a) * 4; y += Math.sin(a) * 4; ctx.lineTo(x, y); const xi = ((x | 0) % N + N) % N, yi = ((y | 0) % N + N) % N; H[yi * N + xi] -= .6; }
        ctx.stroke();
      }
      // formwork seams
      ctx.strokeStyle = 'rgba(70,68,64,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, N / 2); ctx.lineTo(N, N / 2); ctx.stroke();
      for (let x = 0; x < N; x++) { H[(N / 2) * N + x] -= .4; }
    });
  },
  asphalt(N) {
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 16, 4, 4), sp = hash2((u * N) | 0, (v * N) | 0, 5), big = fbm(u, v, 3, 3, 6);
      let c = .2 + (n - .5) * .08 + (sp > .93 ? .16 : 0) - (sp < .04 ? .05 : 0); c *= .9 + big * .2;
      o[0] = c; o[1] = c; o[2] = c * 1.03; o[3] = n * .5 + sp * .5;
    });
  },
  dirt(N) {
    const R = rng(3);
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 6, 6, 8), f = fbm(u, v, 48, 2, 9), w = fbm(u, v, 3, 3, 10);
      const k = .8 + (n - .5) * .5 + (f - .5) * .2;
      o[0] = (.43 + w * .08) * k; o[1] = (.34 + w * .05) * k; o[2] = .24 * k; o[3] = n * .7 + f * .3;
    }, (ctx, N, H) => {
      for (let i = 0; i < 900; i++) { const x = R() * N, y = R() * N, r = .8 + R() * 2.6, g = 90 + R() * 90; ctx.fillStyle = `rgb(${g + 10},${g},${g - 12})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .8, R() * 3, 0, 6.3); ctx.fill(); H[((y | 0) % N) * N + ((x | 0) % N)] += .8; }
    });
  },
  gravel(N) {
    const R = rng(4);
    return make(N, (u, v, o) => { const n = fbm(u, v, 8, 4, 12); const c = .36 + n * .1; o[0] = c; o[1] = c * .97; o[2] = c * .93; o[3] = 0; }, (ctx, N, H) => {
      for (let i = 0; i < 4200; i++) {
        const x = R() * N, y = R() * N, r = 1.2 + R() * 3.4, g = 70 + R() * 110; ctx.fillStyle = `rgb(${g},${g * .97 | 0},${g * .92 | 0})`;
        ctx.beginPath(); ctx.ellipse(x, y, r, r * (.6 + R() * .4), R() * 3, 0, 6.3); ctx.fill();
        for (let yy = -r | 0; yy <= r; yy++) for (let xx = -r | 0; xx <= r; xx++) if (xx * xx + yy * yy < r * r) { const xi = ((x + xx | 0) % N + N) % N, yi = ((y + yy | 0) % N + N) % N; H[yi * N + xi] = Math.max(H[yi * N + xi], (1 - (xx * xx + yy * yy) / (r * r)) * r * .25); }
      }
    });
  },
  grass(N) {
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 8, 5, 14), f = fbm(u * 1, v * 1, 128, 2, 15), w = fbm(u, v, 3, 3, 16), dry = clamp01((fbm(u, v, 4, 4, 17) - .55) * 3);
      const k = .75 + (n - .5) * .5 + (f - .5) * .35;
      o[0] = (.24 + dry * .2 + w * .04) * k; o[1] = (.38 + dry * .05 + w * .06) * k; o[2] = (.13 + dry * .04) * k; o[3] = f * .7 + n * .3;
    });
  },
  rust(N) {
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 8, 6, 20), m = fbm(u, v, 4, 5, 21), f = fbm(u, v, 64, 2, 22);
      const r = clamp01((m - .42) * 3.5);
      const mr = .42 + n * .12, rr = [.42 + n * .18, .2 + n * .08, .09];
      o[0] = mr * (1 - r) + rr[0] * r + (f - .5) * .05; o[1] = mr * (1 - r) + rr[1] * r + (f - .5) * .05; o[2] = (mr + .02) * (1 - r) + rr[2] * r; o[3] = r * .6 + f * .4;
    });
  },
  corrugated(N) {
    return make(N, (u, v, o) => {
      const rib = Math.sin(u * Math.PI * 2 * 12) * .5 + .5, n = fbm(u, v, 6, 5, 30);
      const streak = clamp01((fbm(u * 1, v * 1, 16, 3, 31) * .5 + fbm(u, v * .0001 + u, 2, 2, 32) * .5 - .45) * 2.5) * clamp01(1.2 - v * .3);
      const rust = clamp01((fbm(u, v, 4, 5, 33) - .55) * 4);
      let c = .62 + (n - .5) * .12 - rib * .06;
      o[0] = c * (1 - rust) + (.45 * (.8 + n * .4)) * rust - streak * .08; o[1] = c * (1 - rust) + .24 * rust - streak * .1; o[2] = (c + .03) * (1 - rust) + .12 * rust - streak * .1; o[3] = rib * .9 + n * .1;
    });
  },
  brick(N) {
    const rows = 16, cols = 8;
    return make(N, (u, v, o) => {
      const ry = v * rows, row = Math.floor(ry), off = (row % 2) * .5, rx = u * cols + off, col = Math.floor(rx);
      const fx = rx - col, fy = ry - row, mort = fx < .06 || fy < .1;
      const bv = hash2(col % cols, row, 40), n = fbm(u, v, 32, 3, 41), soot = fbm(u, v, 3, 4, 42);
      if (mort) { const c = .62 + n * .1; o[0] = c; o[1] = c * .97; o[2] = c * .92; o[3] = .1; }
      else { const k = .72 + bv * .4 + (n - .5) * .3, burnt = hash2(col % cols, row, 43) > .82 ? .6 : 1; o[0] = .46 * k * burnt; o[1] = .25 * k * burnt; o[2] = .19 * k * burnt; o[3] = .7 + n * .3; }
      const s = clamp01((soot - .5) * 2); o[0] *= 1 - s * .45; o[1] *= 1 - s * .45; o[2] *= 1 - s * .45;
    });
  },
  wood(N) {
    const planks = 6;
    return make(N, (u, v, o) => {
      const p = Math.floor(v * planks), fy = v * planks - p, seam = fy < .04;
      const g = fbm(u * 1, v, 4, 3, 50 + p), grain = Math.sin((u * 40 + g * 8 + p * 3) * 3.0) * .5 + .5, t = hash2(p, 0, 51);
      const k = (.75 + grain * .15 + t * .2) * (seam ? .5 : 1);
      o[0] = .55 * k; o[1] = .4 * k; o[2] = .26 * k; o[3] = seam ? 0 : .6 + grain * .2;
    });
  },
  paint(N) { // painted steel: tinted per vertex colour; chips, scratches and grime
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 8, 5, 60), chip = fbm(u, v, 24, 3, 61), grime = clamp01((fbm(u, v, 3, 4, 62) - .45) * 2);
      if (chip > .72) { o[0] = .35; o[1] = .22; o[2] = .14; o[3] = 0; return; }
      const c = .92 + (n - .5) * .1 - grime * .25; o[0] = c; o[1] = c; o[2] = c; o[3] = .6;
    });
  },
  container(N) { // corrugated container side, tinted by vertex colour
    return make(N, (u, v, o) => {
      const t = (u * 16) % 1, rib = t < .35 ? 1 : t < .5 ? 1 - (t - .35) / .15 : t < .85 ? 0 : (t - .85) / .15;
      const n = fbm(u, v, 8, 4, 70), rust = clamp01((fbm(u, v, 6, 5, 71) - .62) * 5), streak = clamp01((fbm(u * 20, v, 2, 3, 72) - .5) * 3) * .12;
      const c = .9 + (n - .5) * .12 - rib * .08 - streak;
      o[0] = c * (1 - rust) + .5 * rust; o[1] = c * (1 - rust) + .27 * rust; o[2] = c * (1 - rust) + .14 * rust; o[3] = rib;
    });
  },
  facade(N) { // office / apartment facade: ribbon windows with mullions, spandrel panels, some lit rooms
    return make(N, (u, v, o) => {
      const fy = (v * 4) % 1, fl = Math.floor(v * 4), bay = Math.floor(u * 8), fx = (u * 8) % 1;
      const glass = fy > .3 && fy < .92, mull = fx < .05, id = hash2(bay, fl, 80), n = fbm(u, v, 16, 3, 81), refl = fbm(u * .5, v, 2, 3, 82);
      if (glass && !mull) { const lit = id > .86, k = .1 + refl * .22 + (lit ? .45 : 0); o[0] = k * (lit ? 1 : .8); o[1] = k * (lit ? .92 : .9); o[2] = k * (lit ? .7 : 1.15); o[3] = 0; }
      else if (glass) { o[0] = o[1] = o[2] = .32; o[3] = .5; }
      else { const c = .66 + (n - .5) * .1 - (fy < .06 ? .12 : 0); o[0] = c; o[1] = c * .98; o[2] = c * .95; o[3] = .8; }
    });
  },
  rock(N) { // layered sedimentary rock with cracks
    return make(N, (u, v, o) => {
      const w = fbm(u, v, 4, 4, 300), strata = Math.sin((v * 9 + w * 1.6) * Math.PI * 2) * .5 + .5, n = fbm(u, v, 16, 5, 301), f = fbm(u, v, 64, 2, 302);
      const crack = Math.abs(fbm(u, v, 6, 3, 303) - .5) < .012 ? .55 : 1;
      const k = (.62 + strata * .18 + (n - .5) * .35 + (f - .5) * .15) * crack;
      o[0] = .62 * k + .04; o[1] = .55 * k + .03; o[2] = .47 * k; o[3] = strata * .4 + n * .5 + f * .3 - (crack < 1 ? .8 : 0);
    });
  },
  carbon(N) {
    return make(N, (u, v, o) => {
      const a = Math.floor(u * 32), b = Math.floor(v * 32), w = (a + b) % 2, f = w ? (u * 32) % 1 : (v * 32) % 1;
      const c = .07 + Math.sin(f * Math.PI) * .07; o[0] = c; o[1] = c; o[2] = c * 1.05; o[3] = Math.sin(f * Math.PI) * .5;
    });
  },
  tarmacLines(N) { // asphalt with parking bay lines (for garage floors)
    return make(N, (u, v, o) => {
      const n = fbm(u, v, 16, 4, 90), c0 = .42 + (n - .5) * .1;
      const line = (u % .5) < .012 || ((u % .5) > .488);
      const c = line ? .85 : c0; o[0] = c; o[1] = c * (line ? .95 : 1); o[2] = c * (line ? .6 : 1); o[3] = n;
    });
  },
};

const cache = {};
function photoTex(name, renderer) {
  const P = PHOTOS[name], mk = (src, srgb) => {
    const img = new Image(), tx = new THREE.Texture(img);
    img.onload = () => { tx.needsUpdate = true; }; img.src = src;
    if (srgb) tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
    return tx;
  };
  return { map: mk(P.c, true), nrm: mk(P.n, false), orm: ROUGH[name] && mk(ROUGH[name].t, false), rm: ROUGH[name] ? ROUGH[name].m : 1, avg: new THREE.Vector3(...P.avg), photo: true };
}
export function getTex(name, renderer, size = 512) {
  if (cache[name]) return cache[name];
  if (PHOTOS[name]) return (cache[name] = photoTex(name, renderer));
  const t = GEN[name](size);
  const map = new THREE.CanvasTexture(t.cv); map.colorSpace = THREE.SRGBColorSpace;
  const nrm = new THREE.CanvasTexture(normalMap(t.H, t.N, name === 'corrugated' || name === 'container' ? 6 : name === 'carbon' ? 3 : 10));
  for (const x of [map, nrm]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1; x.generateMipmaps = true; }
  // average linear colour, used to normalise the large-scale variation in the shader
  const d = t.cv.getContext('2d').getImageData(0, 0, t.N, t.N).data; let r = 0, g = 0, bl = 0, c = 0;
  for (let i = 0; i < d.length; i += 64) { r += (d[i] / 255) ** 2.2; g += (d[i + 1] / 255) ** 2.2; bl += (d[i + 2] / 255) ** 2.2; c++; }
  return (cache[name] = { map, nrm, avg: new THREE.Vector3(r / c, g / c, bl / c) });
}
export const TEX_NAMES = Object.keys(GEN);
