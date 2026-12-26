// Lighting model shared by every map: procedural noise, detail normals, roughness and cavity maps, soft sun shadows,
// light bleeding through leaves / snow / fabric, fresnel rim, water caustics and planar reflections.
import * as THREE from 'three';

export const U = { // shared by every material, updated once a frame
  uT: { value: 0 }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uRimC: { value: new THREE.Color(1, 1, 1) }, uWet: { value: .3 },
  uWat: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, -1e4)) }, // x, z, radius, height of water that throws caustics
  tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefY: { value: -1e4 },
};
export const NOISE = `
float hs3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hs3(i), hs3(i + vec3(1,0,0)), f.x), mix(hs3(i + vec3(0,1,0)), hs3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hs3(i + vec3(0,0,1)), hs3(i + vec3(1,0,1)), f.x), mix(hs3(i + vec3(0,1,1)), hs3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float caus(vec2 p, float t){ float a = 1. - abs(2. * vn3(vec3(p, t * .55)) - 1.), b = 1. - abs(2. * vn3(vec3(p.yx * 1.37 + 7.3, 9. - t * .45)) - 1.); return pow(a * b, 5.) * 3.2; }
`;

// ---- soft sun shadows: sharp where things touch, wider the further the thing casting it is (penumbra search + rotated disc) ----
export function installSoftShadows() {
  const C = THREE.ShaderChunk; if (C._soft) return; C._soft = true;
  const s = C.shadowmap_pars_fragment, a = s.indexOf('float getShadow('), i = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), j = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i);
  if (a < 0 || i < 0 || j < 0) throw new Error('three shadow chunk changed');
  C.shadowmap_pars_fragment = (s.slice(0, i) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      float ang = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
      vec2 tx = 1. / shadowMapSize; float zb = 0., nb = 0.;
      for (int i = 0; i < 5; i++) { float r = sqrt((float(i) + .5) / 5.) * 9., th = float(i) * 2.39996 + ang; float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + vec2(cos(th), sin(th)) * r * tx)); if (d < shadowCoord.z - .0006) { zb += d; nb += 1.; } }
      float rad = nb > 0. ? clamp((shadowCoord.z - zb / nb) * 330., 1.1, 9.) : 1.1;
      shadow = 0.;
      for (int i = 0; i < 11; i++) { float r = sqrt((float(i) + .5) / 11.) * rad, th = float(i) * 2.39996 + ang; vec2 o = vec2(cos(th), sin(th)) * r * tx; shadow += texture2DCompare(shadowMap, shadowCoord.xy + o, shadowCoord.z + clamp(dot(sGrad, o), -.004, 0.)); }
      shadow /= 11.;
      vec2 ef = 1. - smoothstep(vec2(.42), vec2(.5), abs(shadowCoord.xy - .5)); shadow = mix(1., shadow, ef.x * ef.y); // no hard line where the shadowed area ends
    ` + s.slice(j)).replace('shadowCoord.z += shadowBias;', `shadowCoord.z += shadowBias;
    vec2 sGrad = vec2(0.); { vec3 du = dFdx(shadowCoord.xyz), dv = dFdy(shadowCoord.xyz); float dt = du.x * dv.y - du.y * dv.x; if (abs(dt) > 1e-14) sGrad = vec2(dv.y * du.z - du.y * dv.z, du.x * dv.z - dv.x * du.z) / dt; }`);
}

const VARY = 'varying vec3 vWP; varying vec3 vWN;';
function vert(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VARY).replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
}
const f1 = x => (+x).toFixed(3);
// light through thin things: wrapped light plus a glow when the sun is behind them
const SSS = k => `
#if NUM_DIR_LIGHTS > 0
void RE_Direct_SSS( const in IncidentLight directLight, const in vec3 gP, const in vec3 gN, const in vec3 gV, const in vec3 gC, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, gP, gN, gV, gC, material, reflectedLight );
  vec3 lc = mix(directionalLights[0].color, directLight.color, .7); float nl = dot(gN, directLight.direction);
  float wrap = max(0., (nl + .5) / 1.5) - max(0., nl), back = pow(saturate(dot(gV, -normalize(directLight.direction + gN * .35))), 4.);
  reflectedLight.directDiffuse += lc * material.diffuseColor * RECIPROCAL_PI * (wrap * ${f1(k)} + back * ${f1(k * 2.4)});
}
#undef RE_Direct
#define RE_Direct RE_Direct_SSS
#endif
`;
// opts: avg (texture mean colour, turns on the anti-tiling pass), wet, sss, rim, q (0 low .. 2 high)
export function shadeWorld(m, o) {
  m.onBeforeCompile = sh => {
    for (const k of ['uT', 'uSunC', 'uSunD', 'uRimC', 'uWet', 'uWat']) sh.uniforms[k] = U[k];
    if (o.avg) sh.uniforms.uAvg = { value: o.avg };
    vert(sh);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VARY + ' uniform vec3 uAvg, uSunC, uSunD, uRimC; uniform float uT, uWet; uniform vec4 uWat[4]; float gN1, gN2, gDamp;' + NOISE);
    f = f.replace('#include <map_fragment>', `#include <map_fragment>
      ${o.avg ? `vec3 mA = texture2D(map, vWP.xz * .0137 + vWP.y * .006).rgb / max(uAvg, vec3(.02));
      vec3 mB = texture2D(map, vWP.zx * .0043 + vec2(.37, .71)).rgb / max(uAvg, vec3(.02));
      vec3 mac = clamp(sqrt(mA * mB), vec3(.45), vec3(1.6));
      diffuseColor.rgb *= mix(vec3(1.), vec3(dot(mac, vec3(.333))) * .5 + mac * .5, .6);
      float vert = 1. - abs(vWN.y), hy = vWP.y;
      float gAO = mix(.5, 1., smoothstep(0., 2.2, hy)) * mix(.82, 1., smoothstep(0., .5, hy));
      float stk = dot(texture2D(map, vec2((vWP.x + vWP.z) * .045, hy * .0035 + .21)).rgb / max(uAvg, vec3(.02)), vec3(.333));
      float streak = mix(1., clamp(.55 + .45 * stk, .62, 1.08), .7);
      diffuseColor.rgb *= mix(vec3(1.), vec3(gAO * streak) * mix(vec3(1.), vec3(1.02, .98, .9), 1. - gAO), vert);
      diffuseColor.rgb *= 1. - .25 * max(-vWN.y, 0.);` : ''}
      // procedural noise: broad patches (age, dirt), fine grain, and damp areas on hard ground
      float vD = length(vViewPosition); gN1 = vn3(vWP * .31) * .65 + vn3(vWP * .93 + 5.) * .35;
      gN2 = ${o.q > 0 ? 'vD < 45. ? vn3(vWP * 7.) * .6 + vn3(vWP * 17.) * .4 : .5' : '.5'};
      gDamp = ${o.wet ? 'smoothstep(.5, .72, vn3(vec3(vWP.xz * .11, 2.)) * .7 + gN1 * .3) * uWet * smoothstep(.7, .95, vWN.y)' : '0.'};
      diffuseColor.rgb *= (mix(.87, 1.13, gN1) + (gN2 - .5) * .16 * (1. - smoothstep(12., 45., vD))) * (1. - .34 * gDamp);`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor * mix(.82, 1.14, gN1), .16, gDamp * .85);`);
    if (o.q > 0) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float bk = (1. - smoothstep(6., 26., length(vViewPosition))) * (1. - gDamp); if (bk > 0.) { // fine bumps you see when you fly close
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
        vec2 dh = vec2(dFdx(gN2), dFdy(gN2)) * .02 * bk; vec3 g = sign(dt) * (dh.x * r1 + dh.y * r2) / max(abs(dt), 1e-9); normal = normalize(normal - g / max(1., length(g) * 1.6)); } }`);
    if (o.sss) f = f.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + SSS(o.sss));
    f = f.replace('#include <opaque_fragment>', `
      { float fr = pow(1. - saturate(dot(normal, geometryViewDir)), 4.); outgoingLight += uRimC * fr * ${f1(o.rim ?? .1)} * (1. - .85 * abs(vWN.y)) * (.35 + diffuseColor.rgb);
        for (int i = 0; i < 4; i++) { vec4 w = uWat[i]; float up = vWP.y - w.w, r = length(vWP.xz - w.xy); // light thrown up off the water onto walls and the undersides of bridges
          if (up > -6. && up < 14. && r < w.z + 3.) { float side = 1. - smoothstep(.1, .6, vWN.y), k = up < 0. ? step(r, w.z) : side * mix(exp(-up * .8), exp(-up * .16), step(vWN.y, -.5));
            if (k > .02) outgoingLight += uSunC * diffuseColor.rgb * caus((vWP.xz + vWP.y * vec2(.6, .8)) * .9, uT) * k * .55; } } }
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'W' + [!!o.avg, !!o.wet, o.sss || 0, o.rim ?? .1, o.q > 0].join();
  return m;
}
export function shadeWater(m, q) {
  m.onBeforeCompile = sh => {
    for (const k of ['uT', 'uSunC', 'uWat', 'tRef', 'uRefM', 'uRefY']) sh.uniforms[k] = U[k];
    vert(sh);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VARY + ` uniform float uT, uRefY; uniform vec3 uSunC; uniform sampler2D tRef; uniform mat4 uRefM; vec3 gWN; ${NOISE}
      float wv(vec2 p){ return vn3(vec3(p * .55, uT * .5)) * .62 + vn3(vec3(p.yx * 1.7 + 3., uT * .9)) * .26${q > 0 ? ' + vn3(vec3(p * 5.1, uT * 1.4)) * .12' : ''}; }`);
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float d = length(vViewPosition), e = .06 + d * .004, a = .34 / (1. + d * .035), h = wv(vWP.xz);
        gWN = vWN.y > .5 ? normalize(vec3((h - wv(vWP.xz + vec2(e, 0.))) / e * a, 1., (h - wv(vWP.xz + vec2(0., e))) / e * a)) : vWN;
        normal = normalize((viewMatrix * vec4(gWN, 0.)).xyz); }`);
    f = f.replace('#include <opaque_fragment>', `
      { float nv = saturate(dot(normal, geometryViewDir)), F = .025 + .975 * pow(1. - nv, 5.), d = length(vViewPosition);
        // shallow look near you: dancing light on the bottom
        outgoingLight += uSunC * vec3(.03, .07, .07) * caus(vWP.xz * .7 + gWN.xz * 2., uT) * (1. - F) * (1. - smoothstep(5., 45., d)) * step(.5, vWN.y);
        if (abs(vWP.y - uRefY) < .3 && vWN.y > .5) { vec4 r = uRefM * vec4(vWP, 1.); vec2 uv = r.xy / r.w + gWN.xz * vec2(.16, .3) * min(1., 14. / d + .25);
          vec3 rc = texture2D(tRef, clamp(uv, .002, .998)).rgb; outgoingLight += rc * F * 1.0 + rc * .06 - reflectedLight.indirectSpecular; } }
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'water' + (q > 0);
  return m;
}
// the drone (and other pilots): a rim of sky light so it stands out from the background
export function shadeDrone(root) {
  const seen = new Set();
  root.traverse(o => { for (const m of [].concat(o.material || [])) { if (!m.isMeshStandardMaterial || seen.has(m)) continue; seen.add(m);
    m.onBeforeCompile = sh => { sh.uniforms.uRimC = U.uRimC; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRimC;').replace('#include <opaque_fragment>', 'outgoingLight += uRimC * pow(1. - saturate(dot(normal, geometryViewDir)), 3.) * .55;\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'rim'; m.needsUpdate = true; } });
}

// ---- planar reflection: the world drawn again from below the water, clipped at the surface ----
export class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); this.cam = new THREE.PerspectiveCamera(); this.on = false; this.n = 0; this.pl = new THREE.Plane(); this.v = new THREE.Vector4(); this.q = new THREE.Vector4(); U.tRef.value = this.rt.texture; }
  // pick the water you are most likely looking at: big and close, and below the camera
  pick(waters, p) {
    const by = new Map(); let best = null, bs = .004;
    for (const w of waters) { const up = p.y - w.y; if (up < .02) continue; const d = Math.max(0, Math.hypot(p.x - w.x, p.z - w.z) - w.r), s = w.r * w.r / (d * d + up * up + 30); const k = Math.round(w.y * 20); const t = (by.get(k) || 0) + s; by.set(k, t); if (t > bs) { bs = t; best = w; } }
    return best;
  }
  update(r, scene, cam, waters, hide, scale, every) {
    const w = waters.length ? this.pick(waters, cam.position) : null; if (!w) { U.uRefY.value = -1e4; this.on = false; return; }
    if (this.on && U.uRefY.value === w.y && this.n++ % every) return; // the projection is kept with the picture, so an older one still lines up
    this.on = true; const y = w.y, c = this.cam, sz = r.getSize(this._s || (this._s = new THREE.Vector2()));
    const W = Math.max(64, Math.round(sz.x * scale)), H = Math.max(64, Math.round(sz.y * scale)); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    cam.updateMatrixWorld(); c.position.copy(cam.position); c.position.y = 2 * y - cam.position.y;
    const e = cam.matrixWorld.elements, up = this._u || (this._u = new THREE.Vector3()), t = this._t || (this._t = new THREE.Vector3());
    up.set(e[4], -e[5], e[6]); t.set(-e[8], e[9], -e[10]).add(c.position); c.up.copy(up); c.lookAt(t); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // near plane = the water surface, so nothing under it shows
    this.pl.setComponents(0, 1, 0, -y + .02).applyMatrix4(c.matrixWorldInverse); const pl = this.v.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), m = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(pl.x) + m[8]) / m[0], (Math.sign(pl.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); pl.multiplyScalar(2 / pl.dot(q)); m[2] = pl.x; m[6] = pl.y; m[10] = pl.z + 1; m[14] = pl.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o.visible); for (const o of hide) o.visible = false;
    const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const had = r.getRenderTarget(); r.setRenderTarget(this.rt); r.render(scene, c); r.setRenderTarget(had); r.shadowMap.autoUpdate = au;
    hide.forEach((o, i) => { o.visible = vis[i]; }); U.uRefY.value = y;
  }
}

// ---- ambient occlusion + drifting mist lit by the sun (with shafts where things block it), one half-size pass from the depth buffer ----
const VQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class AirPass {
  constructor() {
    this.a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.b = this.a.clone();
    const M = (frag, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VQ, fragmentShader: frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false });
    this.m = M(`#include <packing>
      uniform sampler2D tD, tSh; uniform mat4 uPI, uCW, uShM; uniform vec2 uRes; uniform vec4 uMist; uniform float uT, uAsp, uFoc, uShOn; uniform vec3 uSunD; varying vec2 vUv; ${NOISE}
      vec3 vp(vec2 uv){ vec4 p = uPI * vec4(uv * 2. - 1., texture2D(tD, uv).r * 2. - 1., 1.); return p.xyz / p.w; }
      void main(){
        float d0 = texture2D(tD, vUv).r; vec3 P = vp(vUv); float z = -P.z, ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), ao = 1.;
        if (d0 < .99999 && z < 160.) {
          vec2 px = 1. / uRes; vec3 l = vp(vUv - vec2(px.x, 0.)), r = vp(vUv + vec2(px.x, 0.)), b = vp(vUv - vec2(0., px.y)), t = vp(vUv + vec2(0., px.y));
          vec3 dx = abs(r.z - P.z) < abs(P.z - l.z) ? r - P : P - l, dy = abs(t.z - P.z) < abs(P.z - b.z) ? t - P : P - b; vec3 N = normalize(cross(dx, dy));
          float R = clamp(z * .06, .12, 1.8), rs = min(R / z * uFoc * .5, .16), occ = 0.;
          for (int i = 0; i < AOS; i++) { float q = (float(i) + ign) / float(AOS), th = float(i) * 2.39996 + ign * 6.2832; vec2 uv = vUv + vec2(cos(th) / uAsp, sin(th)) * rs * sqrt(q); vec3 v = vp(uv) - P; float dd = dot(v, v); occ += max(0., dot(N, v) / sqrt(dd + 1e-6) - .12) * (1. - smoothstep(R * R * .2, R * R * 2.2, dd)); }
          ao = mix(clamp(1. - occ * 2.1 / float(AOS), .25, 1.), 1., smoothstep(90., 160., z));
        }
        // mist: walk along the view ray through noise that hugs the ground
        vec3 cw = uCW[3].xyz, dir = normalize(mat3(uCW) * P); float far = min(d0 < .99999 ? length(P) : 1e4, 150.), T = 1., S = 0.; float st = far / float(FOGS), g = dot(dir, uSunD), ph = .16 + 1.2 * pow(max(g, 0.), 6.);
        for (int i = 0; i < FOGS; i++) { vec3 w = cw + dir * st * (float(i) + ign); float h = max(w.y - uMist.y, 0.), n = vn3(w * vec3(.045, .11, .045) + vec3(uT * .11, 0., uT * .05)) * .7 + vn3(w * .16 + vec3(uT * .2, uT * .03, 0.)) * .3;
          float den = .55 * uMist.x * exp(-h / uMist.z) * smoothstep(.28, .8, n) + uMist.w; float ex = exp(-den * st), lit = 1.;
          if (uShOn > .5) { vec4 sc = uShM * vec4(w, 1.); if (all(lessThan(abs(sc.xy - .5), vec2(.49)))) lit = step(sc.z - .0008, unpackRGBAToDepth(texture2D(tSh, sc.xy))); }
          S += T * (1. - ex) * lit * ph; T *= ex; }
        gl_FragColor = vec4(ao, 1. - T, S, min(z, 6e4)); }`,
      { tD: { value: null }, tSh: { value: null }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uShM: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uMist: { value: new THREE.Vector4() }, uT: U.uT, uAsp: { value: 1 }, uFoc: { value: 1 }, uShOn: { value: 0 }, uSunD: U.uSunD }, { AOS: 8, FOGS: 8 });
    this.bl = M(`uniform sampler2D tIn; uniform vec2 uDir; varying vec2 vUv; void main(){ vec4 c = texture2D(tIn, vUv); vec3 s = c.rgb; float w = 1.;
      for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture2D(tIn, vUv + uDir * float(i)); float k = exp(-float(i * i) * .12) * max(0., 1. - abs(q.a - c.a) / (.04 * c.a + .05)); s += q.rgb * k; w += k; } gl_FragColor = vec4(s / w, c.a); }`, { tIn: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h) { this.a.setSize(w, h); this.b.setSize(w, h); this.w = w; this.h = h; }
  render(r, depth, cam, sun, mist, q) {
    const u = this.m.uniforms, D = this.m.defines, n = q > 1 ? 12 : 7; if (D.AOS !== n) { D.AOS = n; D.FOGS = q > 1 ? 11 : 7; this.m.needsUpdate = true; }
    u.tD.value = depth; u.uPI.value.copy(cam.projectionMatrixInverse); u.uCW.value.copy(cam.matrixWorld); u.uRes.value.set(this.w, this.h); u.uAsp.value = cam.aspect; u.uFoc.value = cam.projectionMatrix.elements[5]; u.uMist.value.fromArray(mist);
    const sm = sun && sun.shadow.map; u.uShOn.value = sm ? 1 : 0; if (sm) { u.tSh.value = sm.texture; u.uShM.value.copy(sun.shadow.matrix); }
    const pass = (m, t) => { this.q.material = m; r.setRenderTarget(t); r.render(this.sc, this.oc); }, b = this.bl.uniforms;
    pass(this.m, this.a); b.tIn.value = this.a.texture; b.uDir.value.set(1 / this.w, 0); pass(this.bl, this.b); b.tIn.value = this.b.texture; b.uDir.value.set(0, 1 / this.h); pass(this.bl, this.a);
    return this.a.texture;
  }
}
// how much mist each place gets: [thickness near the ground, height it fades over (m), haze everywhere]; and how damp the ground is
export const AIR = { default: [.012, 5, .0004, .3], factory: [.018, 6, .0008, .55], construction: [.01, 4, .0003, .35], garage: [.012, 5, .0008, .45], port: [.022, 7, .0007, .7], quarry: [.012, 7, .0005, .2], hospital: [.02, 5, .0009, .5], stadium: [.008, 5, .0003, .25], bridge: [.026, 9, .0006, .5],
  forest: [.034, 7, .0009, .3], refinery: [.02, 7, .0008, .6], downtown: [.016, 6, .0005, .75], airfield: [.012, 4, .0002, .3], dam: [.024, 9, .0005, .5], mall: [.016, 5, .0008, .5], ghosttown: [.008, 5, .0004, 0], ski: [.016, 7, .0005, 0], island: [.01, 5, .0002, .2], prison: [.024, 6, .0009, .55], race: [.008, 4, .0002, .15] };
