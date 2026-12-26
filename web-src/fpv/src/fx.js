// Camera / video-link effects: fisheye lens, chromatic aberration, vignette, analog noise & breakup, digital HD blocking,
// prop jello, crash static. Also sky dome.
import * as THREE from 'three';
import { AirPass } from './shade.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const FRAG = `
precision highp float;
uniform sampler2D tSrc, tBloom, tAir; uniform float uAir; uniform vec3 uMistC, uMistS; uniform float uExp, uBloom; uniform float uTime, uSig, uVib, uMode, uLens, uStatic, uAspect, uChroma, uGrain, uSat, uSpeed; uniform vec2 uRes;
varying vec2 vUv;
float h1(float n){ return fract(sin(n)*43758.5453123); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 aces(vec3 x){ x *= uExp; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
vec3 sat(vec3 c, float s){ float l = dot(c, vec3(.299,.587,.114)); return mix(vec3(l), c, s); }
vec2 lens(vec2 uv){
  vec2 p = (uv - .5) * vec2(uAspect, 1.);
  float r2 = dot(p, p);
  float k = uLens; // barrel distortion
  vec2 q = p * (1. + k * r2 + k * .45 * r2 * r2);
  q /= (1. + k * .25 + k * .45 * .0625 * .5); // keep corners roughly in frame
  return q / vec2(uAspect, 1.) + .5;
}
void main(){
  vec2 uv = vUv;
  float t = uTime;
  float bad = clamp(1. - uSig, 0., 1.);
  bool analog = uMode < .5, hd = uMode > .5 && uMode < 1.5;
  // prop vibration "jello" (rolling shutter wobble)
  uv.x += sin(uv.y * 55. + t * 260.) * .0016 * uVib + sin(uv.y * 13. - t * 90.) * .0008 * uVib;
  if (analog) {
    // line jitter on weak signal
    float line = floor(uv.y * 240.);
    float j = step(1. - bad * bad * .9, h1(line + floor(t * 30.) * 7.13));
    uv.x += (h1(line * 3.1 + t) - .5) * .06 * bad * j;
    // vertical roll when very weak
    uv.y = fract(uv.y + step(.85, bad) * (t * .7 - floor(t * .7)) * (bad - .85) * 6.);
  }
  if (hd && bad > .15) { // macroblocking
    float bs = mix(1., 28., smoothstep(.15, .9, bad)); vec2 blk = floor(uv * uRes / bs) * bs / uRes; uv = mix(uv, blk + bs * .5 / uRes, step(.4, h2(blk + floor(t * 6.))));
  }
  vec2 luv = lens(uv);
  vec2 dir = (luv - .5);
  float ca = uChroma * (1. + bad * 4.);
  vec3 col;
  col.r = texture2D(tSrc, luv + dir * ca).r;
  col.g = texture2D(tSrc, luv).g;
  col.b = texture2D(tSrc, luv - dir * ca).b;
  // speed: the edges of the picture smear outward, the middle (where you are looking) stays sharp
  if (uSpeed > .02) {
    float e = smoothstep(.16, .62, length(dir * vec2(uAspect, 1.) / max(1., uAspect * .62))) * uSpeed;
    vec2 st = dir * e * .026; float j = h2(vUv * uRes) - .5; vec3 sm = col; // j: per-pixel offset, so it reads as blur, not ghost copies
    sm += texture2D(tSrc, luv - st * (1. + j)).rgb + texture2D(tSrc, luv - st * (2. + j)).rgb + texture2D(tSrc, luv - st * (3. + j)).rgb;
    col = mix(col, sm * .25, min(1., e * 3.));
  }
  if (uAir > .5) { // contact shading in corners and creases, then mist and sun shafts
    vec4 a = texture2D(tAir, luv); float l = dot(col, vec3(.3, .6, .1)), ao = mix(a.r, 1., smoothstep(.6, 2.2, l) * .7);
    col *= mix(vec3(ao * ao * .35 + ao * .65), vec3(1.), .12); col = mix(col, uMistC, a.g * .9) + uMistS * a.b;
  }
  col += texture2D(tBloom, luv).rgb * uBloom; // bloom glow around bright sky, sun and lights
  col = pow(aces(col), vec3(1./2.2));
  // filmic grade: cool shadows, warm highlights, gentle S-curve
  float lum = dot(col, vec3(.299,.587,.114));
  col += mix(vec3(-.012, .0, .02), vec3(.025, .012, -.015), smoothstep(.15, .85, lum));
  col = mix(col, col * col * (3. - 2. * col), .18);
  // outside of lens circle -> black
  float edge = max(abs(luv.x - .5), abs(luv.y - .5));
  if (uLens > .001) col *= 1. - smoothstep(.49, .505, edge);
  if (analog) {
    col = sat(col, uSat);
    col = mix(col, col * col * (3. - 2. * col), .35); // punchy analog contrast
    col += vec3(.015, .008, 0.);
    // colour bleed
    col.r = mix(col.r, pow(aces(texture2D(tSrc, luv + vec2(.004, 0.)).rgb), vec3(1./2.2)).r, .25);
    float sl = sin(vUv.y * uRes.y * 1.5) * .5 + .5; col *= .94 + .06 * sl;
    float g = (h2(vUv * uRes + fract(t * 61.) * 100.) - .5);
    col += g * (uGrain + bad * .55);
    // white noise breakup bands
    float band = step(1. - bad * bad * .6, h1(floor(vUv.y * 80.) + floor(t * 25.) * 3.7));
    col = mix(col, vec3(h2(vUv * 400. + t)), band * bad);
    col = mix(col, vec3(h2(vUv * uRes + t * 13.)), smoothstep(.75, 1., bad));
  } else if (hd) {
    col = sat(col, 1.08);
    col += (h2(vUv * uRes + fract(t * 31.) * 50.) - .5) * .018;
    col = mix(col, vec3(dot(col, vec3(.33))), smoothstep(.85, 1., bad) * .8);
    col *= 1. - smoothstep(.9, 1., bad) * .9;
  } else {
    col = sat(col, 1.04);
  }
  // vignette
  vec2 vp = (vUv - .5) * vec2(uAspect, 1.);
  col *= mix(1., smoothstep(1.15, .25, length(vp)), .55);
  // crash static flash
  col = mix(col, vec3(h2(vUv * uRes + t * 97.)), uStatic);
  gl_FragColor = vec4(col, 1.);
}`;

export class FPVFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.air = new AirPass();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: this.rt.texture }, uTime: { value: 0 }, uSig: { value: 1 }, uVib: { value: 0 }, uMode: { value: 0 }, uLens: { value: .35 }, uStatic: { value: 0 }, uAspect: { value: 1 }, uChroma: { value: .006 }, uGrain: { value: .05 }, uSat: { value: 1.1 }, uSpeed: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uExp: { value: 1 }, tAir: { value: null }, uAir: { value: 0 }, uMistC: { value: new THREE.Color() }, uMistS: { value: new THREE.Color() } },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    // bloom chain: bright-pass + separable blur at quarter resolution
    this.bA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); this.bB = this.bA.clone();
    this.bmat = new THREE.ShaderMaterial({ vertexShader: VERT, depthTest: false, depthWrite: false,
      uniforms: { tIn: { value: null }, uDir: { value: new THREE.Vector2() }, uPass: { value: 0 } },
      fragmentShader: `precision highp float; uniform sampler2D tIn; uniform vec2 uDir; uniform float uPass; varying vec2 vUv;
        void main(){
          if (uPass < .5) { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = (vec2(float(i - i / 2 * 2), float(i / 2)) - .5) * uDir; c += texture2D(tIn, vUv + o).rgb; } c *= .25;
            float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.1, 2.6, l) , 1.); return; }
          vec3 c = texture2D(tIn, vUv).rgb * .227;
          c += (texture2D(tIn, vUv + uDir * 1.38).rgb + texture2D(tIn, vUv - uDir * 1.38).rgb) * .316;
          c += (texture2D(tIn, vUv + uDir * 3.23).rgb + texture2D(tIn, vUv - uDir * 3.23).rgb) * .07;
          gl_FragColor = vec4(c, 1.); }` });
    this.bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bmat); this.bscene = new THREE.Scene(); this.bscene.add(this.bq);
    this.mat.uniforms.tBloom = { value: this.bA.texture }; this.mat.uniforms.uBloom = { value: .5 };
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.frozen = 0;
  }
  setSize(w, h, scale = 1) {
    const ar = w / h; this.rt.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
    const bw = Math.max(2, Math.round(w * scale / 4)), bh = Math.max(2, Math.round(h * scale / 4)); this.air.setSize(Math.max(2, Math.round(w * scale / 2)), Math.max(2, Math.round(h * scale / 2))); this.bA.setSize(bw, bh); this.bB.setSize(bw, bh); this.bsz = [bw, bh];
    this.mat.uniforms.uAspect.value = ar; this.mat.uniforms.uRes.value.set(w, h);
  }
  render(scene, camera, opts) {
    const u = this.mat.uniforms; const r = this.renderer;
    u.uTime.value = opts.time; u.uSig.value = opts.signal; u.uVib.value = opts.vib; u.uMode.value = opts.mode; u.uLens.value = opts.lens; u.uStatic.value = opts.stat; u.uExp.value = opts.exposure || 1; u.uSpeed.value = opts.speed || 0;
    if (this.rt.samples !== (opts.aa || 0)) { this.rt.dispose(); this.rt.samples = opts.aa || 0; }
    u.uChroma.value = opts.lens === 0 ? 0 : opts.mode === 2 ? .0015 : opts.mode === 1 ? .003 : .006;
    // digital link drops frames when weak: freeze the last frame
    const skip = opts.mode === 1 && opts.signal < .55 && Math.random() > opts.signal * 1.4;
    if (!skip) {
      r.setRenderTarget(this.rt); r.render(scene, camera);
      u.uAir.value = opts.air ? 1 : 0;
      if (opts.air) { u.tAir.value = this.air.render(r, this.rt.depthTexture, camera, opts.air.sun, opts.air.mist, opts.air.q); u.uMistC.value.copy(opts.air.col); u.uMistS.value.copy(opts.air.sunCol); }
      if (opts.bloom !== 0) {
        const b = this.bmat.uniforms, [bw, bh] = this.bsz || [2, 2];
        b.uPass.value = 0; b.tIn.value = this.rt.texture; b.uDir.value.set(2 / bw, 2 / bh); r.setRenderTarget(this.bA); r.render(this.bscene, this.cam);
        b.uPass.value = 1; b.tIn.value = this.bA.texture; b.uDir.value.set(1 / bw, 0); r.setRenderTarget(this.bB); r.render(this.bscene, this.cam);
        b.tIn.value = this.bB.texture; b.uDir.value.set(0, 1 / bh); r.setRenderTarget(this.bA); r.render(this.bscene, this.cam);
      }
      u.uBloom.value = opts.bloom ?? .5;
    }
    r.setRenderTarget(null); r.render(this.scene, this.cam);
  }
}

// Wind streaks: thin lines hanging in the air that stretch as you fly through them. One draw call.
export class WindStreaks {
  constructor(n = 90) {
    this.n = n; this.p = new Float32Array(n * 3).fill(1e6); this.a = new Float32Array(n * 6); this.c = new Float32Array(n * 8);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.f = new THREE.Vector3();
  }
  update(cam, vel, k) { // k 0..1 = how strong
    this.mesh.visible = k > .02; if (!this.mesh.visible) return;
    const f = this.f.copy(vel), sp = f.length(); if (sp < .1) { this.mesh.visible = false; return; } f.divideScalar(sp);
    const { p, a, c, n } = this, L = Math.min(2.6, sp * .035), R = 14, X = cam.position;
    for (let i = 0; i < n; i++) {
      const j = i * 3; let dx = p[j] - X.x, dy = p[j + 1] - X.y, dz = p[j + 2] - X.z; const along = dx * f.x + dy * f.y + dz * f.z;
      if (along < -2 || dx * dx + dy * dy + dz * dz > 40 * 40) { // passed: put it ahead again, in a tube around the flight path
        const fresh = Math.abs(dx) > 1e4, d = fresh ? Math.random() * 34 : 20 + Math.random() * 14, r = 1.6 + Math.random() * R * .5, t = Math.random() * 6.283;
        const len = Math.hypot(f.x, f.z) || 1, ux = len > .05 ? -f.z / len : 1, uz = len > .05 ? f.x / len : 0; // side; up = side x f
        const vx = -uz * f.y, vy = uz * f.x - ux * f.z, vz = ux * f.y, cs = Math.cos(t) * r, sn = Math.sin(t) * r;
        dx = f.x * d + ux * cs + vx * sn; dy = f.y * d + vy * sn; dz = f.z * d + uz * cs + vz * sn;
        p[j] = X.x + dx; p[j + 1] = X.y + dy; p[j + 2] = X.z + dz;
      }
      const al = dx * f.x + dy * f.y + dz * f.z, o = k * .5 * Math.max(0, Math.min(1, (34 - al) / 10)) * Math.max(0, Math.min(1, al / 2)), q = i * 6, w = i * 8;
      a[q] = p[j]; a[q + 1] = p[j + 1]; a[q + 2] = p[j + 2]; a[q + 3] = p[j] + f.x * L; a[q + 4] = p[j + 1] + f.y * L; a[q + 5] = p[j + 2] + f.z * L;
      c[w] = c[w + 1] = c[w + 2] = c[w + 4] = c[w + 5] = c[w + 6] = 1; c[w + 3] = o; c[w + 7] = 0;
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export function makeSky(def) {
  const g = new THREE.SphereGeometry(4000, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(def.top) }, hor: { value: new THREE.Color(def.hor) }, sunDir: { value: new THREE.Vector3(...def.sun).normalize() }, sunCol: { value: new THREE.Color(def.sunCol) } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.);
        vec3 c = mix(hor, top, pow(y, .55));
        if (d.y < 0.) c = mix(hor, hor * .7, min(1., -d.y * 4.));
        float s = max(dot(d, sunDir), 0.);
        c += sunCol * (pow(s, 900.) * 6. + pow(s, 24.) * .35 + pow(s, 4.) * .12);
        if (d.y > 0.) { vec2 uv = d.xz / (d.y + .12) * 1.6; float cl = smoothstep(.5, .78, fbm(uv + vec2(0., 0.))); c = mix(c, mix(vec3(1.), hor * .92, .3) + sunCol * pow(s, 8.) * .3, cl * smoothstep(0., .25, d.y) * .85); }
        gl_FragColor = vec4(c, 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1; return mesh;
}
