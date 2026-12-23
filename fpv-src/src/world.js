// World builder: merged, spatially chunked static geometry with world-space UVs + OBB/cylinder colliders on a grid.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTex } from './textures.js';

const MATS = {
  concrete: { tex: 'concrete', ts: 3, rough: .92, metal: 0 },
  concreteDark: { tex: 'concrete', ts: 3, rough: .95, metal: 0, tint: 0x9a9590 },
  asphalt: { tex: 'asphalt', ts: 4.5, rough: .95, metal: 0 },
  dirt: { tex: 'dirt', ts: 5, rough: 1, metal: 0 },
  gravel: { tex: 'gravel', ts: 3, rough: 1, metal: 0 },
  grass: { tex: 'grass', ts: 2.6, rough: 1, metal: 0 },
  rust: { tex: 'rust', ts: 2.5, rough: .8, metal: .55 },
  corrugated: { tex: 'corrugated', ts: 4, rough: .6, metal: .6 },
  brick: { tex: 'brick', ts: 2.1, rough: .95, metal: 0, tint: 0xf0c4b4 },
  plaster: { tex: 'plaster', ts: 3, rough: .95, metal: 0 },
  rock: { tex: 'rock', ts: 9, rough: .95, metal: 0 },
  sand: { tex: 'dirt', ts: 6, rough: 1, metal: 0, tint: 0xf4dcb0 },
  snow: { tex: 'plaster', ts: 6, rough: .85, metal: 0, tint: 0xffffff },
  wood: { tex: 'wood', ts: 2.4, rough: .85, metal: 0 },
  paint: { tex: 'paint', ts: 2.5, rough: .55, metal: .4 },
  container: { tex: 'container', ts: 2.6, rough: .6, metal: .5 },
  facade: { tex: 'facade', ts: 14, noMacro: true, rough: .7, metal: .1 },
  lines: { tex: 'tarmacLines', ts: 10, rough: .9, metal: 0 },
  glass: { color: 0x9fb8c8, rough: .08, metal: .9, opacity: .45 },
  plastic: { tex: 'paint', ts: 2, rough: .4, metal: 0 },
  light: { color: 0xffffff, emissive: 0xfff2cc, rough: 1, metal: 0 },
  water: { color: 0x2a4a58, rough: .05, metal: .6, water: true },
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
const _l = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
const CHUNK = 64, CELL = 8;

function colorAttr(g, col) {
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
function stripGeo(g) { // only keep attributes we merge
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (g.index) g = g.toNonIndexed();
  return g;
}

export class World {
  constructor(scene, renderer, quality = 1) {
    this.scene = scene; this.renderer = renderer; this.q = quality;
    this.parts = new Map(); // key -> [geo]
    this.cols = []; this.grid = new Map();
    this.root = new THREE.Group(); scene.add(this.root);
    this.mats = {}; this.spawns = []; this.gates = []; this.lights = [];
    this.bounds = 600; this.groundY = 0;
  }
  material(name) {
    if (this.mats[name]) return this.mats[name];
    const d = MATS[name]; let m;
    const o = { roughness: d.rough, metalness: d.metal, vertexColors: true };
    if (d.tex) { const t = getTex(d.tex, this.renderer, this.q >= 2 ? 1024 : 512); o.map = t.map; o.normalMap = t.nrm; o.normalScale = new THREE.Vector2(.9, .9); }
    else o.color = new THREE.Color(d.color);
    if (d.emissive) { o.emissive = new THREE.Color(d.emissive); o.emissiveIntensity = 2.2; }
    if (d.opacity) { o.transparent = true; o.opacity = d.opacity; o.depthWrite = false; }
    m = new THREE.MeshStandardMaterial(o);
    if (d.water) m.envMapIntensity = 1.4;
    m.userData.def = d;
    if (o.map && !d.noMacro) { // break up tiling: modulate by the same texture sampled at two large world scales
      const avg = getTex(d.tex, this.renderer, this.q >= 2 ? 1024 : 512).avg;
      m.onBeforeCompile = sh => {
        sh.uniforms.uAvg = { value: avg };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform vec3 uAvg;').replace('#include <map_fragment>', `#include <map_fragment>
          vec3 mA = texture2D(map, vWP.xz * .0137 + vWP.y * .006).rgb / max(uAvg, vec3(.02));
          vec3 mB = texture2D(map, vWP.zx * .0043 + vec2(.37, .71)).rgb / max(uAvg, vec3(.02));
          vec3 mac = clamp(sqrt(mA * mB), vec3(.45), vec3(1.6));
          diffuseColor.rgb *= mix(vec3(1.), vec3(dot(mac, vec3(.333))) * .5 + mac * .5, .6);
          // weathering on walls: ground-contact occlusion + splash grime, and vertical rain streaks
          float vert = 1. - abs(vWN.y), hy = vWP.y;
          float gAO = mix(.5, 1., smoothstep(0., 2.2, hy)) * mix(.82, 1., smoothstep(0., .5, hy));
          float stk = dot(texture2D(map, vec2((vWP.x + vWP.z) * .045, hy * .0035 + .21)).rgb / max(uAvg, vec3(.02)), vec3(.333));
          float streak = mix(1., clamp(.55 + .45 * stk, .62, 1.08), .7);
          diffuseColor.rgb *= mix(vec3(1.), vec3(gAO * streak) * mix(vec3(1.), vec3(1.02, .98, .9), 1. - gAO), vert);
          // underside faces a bit darker (bounce light is weaker than the sky)
          diffuseColor.rgb *= 1. - .25 * max(-vWN.y, 0.);`);
      };
      m.customProgramCacheKey = () => 'macro';
    }
    return (this.mats[name] = m);
  }
  _push(mat, geo, cx, cz) {
    const key = mat + '|' + Math.floor(cx / CHUNK) + ',' + Math.floor(cz / CHUNK);
    let arr = this.parts.get(key); if (!arr) this.parts.set(key, arr = []);
    arr.push(geo);
  }
  _mat4(x, y, z, o) {
    _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    return _m.compose(_p.set(x, y, z), _q, _s);
  }
  // axis aligned (optionally rotated) box centred at x,y,z
  box(x, y, z, sx, sy, sz, mat = 'concrete', o = {}) {
    const ts = o.ts || MATS[mat].ts || 4;
    let g = new THREE.BoxGeometry(sx, sy, sz);
    const ry = o.ry || 0, cs = Math.cos(ry), sn = Math.sin(ry), lx = x * cs - z * sn, lz = x * sn + z * cs; // centre in the box's own frame
    const uv = g.attributes.uv, dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    const offs = [[-lz - sz / 2, y - sy / 2], [lz - sz / 2, y - sy / 2], [lx - sx / 2, -lz - sz / 2], [lx - sx / 2, lz - sz / 2], [lx - sx / 2, y - sy / 2], [-lx - sx / 2, y - sy / 2]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, (uv.getX(k) * dims[f][0] + offs[f][0]) / ts, (uv.getY(k) * dims[f][1] + offs[f][1]) / ts); }
    colorAttr(g, o.col ?? MATS[mat].tint ?? 0xffffff);
    g = stripGeo(g); g.applyMatrix4(this._mat4(x, y, z, o));
    this._push(mat, g, x, z);
    if (o.collide !== false) this.addOBB(x, y, z, sx / 2, sy / 2, sz / 2, o);
    return this;
  }
  // box by min corner on ground: x,z = centre, y = bottom
  block(x, y0, z, sx, sy, sz, mat, o = {}) {
    const r = this.box(x, y0 + sy / 2, z, sx, sy, sz, mat, o);
    // buildings get real architecture: plinth, roof membrane, parapet + cornice, floor bands on glass
    if (!o.plain && !o.rx && !o.rz && (mat === 'facade' || mat === 'brick' || mat === 'plaster' || mat === 'glass') && sy >= 7 && sx >= 6 && sz >= 6) {
      const ry = o.ry || 0, top = y0 + sy, nc = { ry, collide: false };
      this.box(x, y0 + .55, z, sx + .24, 1.1, sz + .24, 'concreteDark', nc);
      this.box(x, top + .04, z, sx - .2, .12, sz - .2, 'concreteDark', { ry, col: 0x6a6866 });
      this.box(x, top - .35, z, sx + .3, .7, sz + .3, 'concrete', { ry, col: 0xc8c4bc, collide: false });
      const c = Math.cos(ry), sn = Math.sin(ry), pt = .3, ph = 1.1, py = top + ph / 2;
      for (const k of [-1, 1]) {
        this.box(x + c * k * (sx / 2 - pt / 2), py, z - sn * k * (sx / 2 - pt / 2), pt, ph, sz, 'concrete', { ry, col: 0xb8b4ac });
        this.box(x + sn * k * (sz / 2 - pt / 2), py, z + c * k * (sz / 2 - pt / 2), sx - 2 * pt, ph, pt, 'concrete', { ry, col: 0xb8b4ac });
      }
      if (mat === 'glass') for (let yy = y0 + 3.6, n = 0; yy < top - 1 && n < 40; yy += 3.6, n++) this.box(x, yy, z, sx + .14, .45, sz + .14, 'concrete', { ry, col: 0x9a9894, collide: false });
    }
    return r;
  }
  cyl(x, y, z, r, h, mat = 'paint', o = {}) { // centre; axis y unless rotated
    const ts = o.ts || MATS[mat].ts || 4, seg = o.seg || Math.max(8, Math.min(28, Math.round(r * 10)));
    let g = new THREE.CylinderGeometry(o.r2 ?? r, r, h, seg, 1, !!o.open);
    const uv = g.attributes.uv, circ = 2 * Math.PI * r;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * circ / ts, uv.getY(k) * h / ts);
    colorAttr(g, o.col ?? 0xffffff);
    g = stripGeo(g); g.applyMatrix4(this._mat4(x, y, z, o));
    this._push(mat, g, x, z);
    if (o.collide !== false) this.addCyl(x, y, z, Math.max(r, o.r2 ?? r), h / 2, o);
    return this;
  }
  // beam between two points (square section)
  beam(a, b, t, mat = 'rust', o = {}) {
    const d = _l.subVectors(b, a), L = d.length(), m = _c.addVectors(a, b).multiplyScalar(.5);
    const ry = Math.atan2(d.x, d.z), rx = -Math.atan2(d.y, Math.hypot(d.x, d.z));
    return this.box(m.x, m.y, m.z, t, t, L, mat, { ...o, rx, ry });
  }
  addOBB(x, y, z, hx, hy, hz, o = {}) {
    const rot = (o.rx || o.ry || o.rz) ? new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'))) : null;
    const c = { t: 0, x, y, z, hx, hy, hz, rot, rotT: rot ? rot.clone().transpose() : null, br: Math.hypot(hx, hy, hz) };
    this._insert(c);
  }
  addCyl(x, y, z, r, hh, o = {}) {
    const rot = (o.rx || o.ry || o.rz) ? new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'))) : null;
    this._insert({ t: 1, x, y, z, r, hh, rot, rotT: rot ? rot.clone().transpose() : null, br: Math.hypot(r, hh) });
  }
  _insert(c) {
    const i = this.cols.length; this.cols.push(c);
    const r = c.br, x0 = Math.floor((c.x - r) / CELL), x1 = Math.floor((c.x + r) / CELL), z0 = Math.floor((c.z - r) / CELL), z1 = Math.floor((c.z + r) / CELL);
    c.y0 = c.y - r; c.y1 = c.y + r;
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const k = gx * 73856 + gz; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(i);
    }
  }
  _near(x, z) { return this.grid.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL)); }
  // closest point on collider to p (world). returns distance info in out
  _closest(c, p, out) {
    _l.set(p.x - c.x, p.y - c.y, p.z - c.z); if (c.rotT) _l.applyMatrix3(c.rotT);
    let inside = false;
    if (c.t === 0) {
      const cx = Math.max(-c.hx, Math.min(c.hx, _l.x)), cy = Math.max(-c.hy, Math.min(c.hy, _l.y)), cz = Math.max(-c.hz, Math.min(c.hz, _l.z));
      if (cx === _l.x && cy === _l.y && cz === _l.z) { // inside: push out through nearest face
        inside = true; const dx = c.hx - Math.abs(_l.x), dy = c.hy - Math.abs(_l.y), dz = c.hz - Math.abs(_l.z);
        if (dx <= dy && dx <= dz) _c.set(Math.sign(_l.x) * c.hx, _l.y, _l.z); else if (dy <= dz) _c.set(_l.x, Math.sign(_l.y) * c.hy, _l.z); else _c.set(_l.x, _l.y, Math.sign(_l.z) * c.hz);
      } else _c.set(cx, cy, cz);
    } else {
      const rr = Math.hypot(_l.x, _l.z), cy = Math.max(-c.hh, Math.min(c.hh, _l.y));
      if (rr <= c.r && cy === _l.y) {
        inside = true; const dr = c.r - rr, dy = c.hh - Math.abs(_l.y);
        if (dr < dy) { const k = rr > 1e-6 ? c.r / rr : 0; _c.set(rr > 1e-6 ? _l.x * k : c.r, _l.y, _l.z * k); } else _c.set(_l.x, Math.sign(_l.y) * c.hh, _l.z);
      } else { const k = rr > c.r ? c.r / rr : 1; _c.set(_l.x * k, cy, _l.z * k); }
    }
    _n.subVectors(_l, _c); let d = _n.length();
    if (inside) { _n.negate(); d = -d; }
    if (Math.abs(d) > 1e-7) _n.divideScalar(Math.abs(d)); else _n.set(0, 1, 0);
    if (c.rot) _n.applyMatrix3(c.rot);
    out.d = d; out.n.copy(_n); return out;
  }
  sphereContacts(p, r) {
    const res = [];
    if (p.y - r < this.groundY) res.push({ n: new THREE.Vector3(0, 1, 0), depth: this.groundY - (p.y - r) });
    const seen = new Set();
    for (let ox = -1; ox <= 1; ox += 2) for (let oz = -1; oz <= 1; oz += 2) {
      const arr = this._near(p.x + ox * r, p.z + oz * r); if (!arr) continue;
      for (const i of arr) {
        if (seen.has(i)) continue; seen.add(i);
        const c = this.cols[i]; if (p.y + r < c.y0 || p.y - r > c.y1) continue;
        const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > (c.br + r) ** 2) continue;
        const o = this._closest(c, p, { d: 0, n: new THREE.Vector3() });
        if (o.d < r) res.push({ n: o.n, depth: r - o.d });
      }
    }
    return res;
  }
  // approximate height of nearest surface below p (within maxD)
  heightBelow(p, maxD) {
    let best = p.y - this.groundY;
    const arr = this._near(p.x, p.z); if (!arr) return best;
    const o = { d: 0, n: new THREE.Vector3() }, q = new THREE.Vector3();
    for (let s = 1; s <= 3; s++) { // probe points below
      q.set(p.x, p.y - s * maxD / 3, p.z);
      for (const i of arr) { const c = this.cols[i]; if (q.y > c.y1 || p.y < c.y0) continue; this._closest(c, q, o); if (o.d <= 0) return Math.max(0, (s - 1) * maxD / 3); }
    }
    return best;
  }
  // ray vs all colliders near the segment; returns hit distance or Infinity
  raycast(o, dir, maxD) {
    let best = Infinity; const steps = Math.ceil(maxD / CELL) + 1, seen = new Set();
    if (dir.y < 0) { const t = (this.groundY - o.y) / dir.y; if (t >= 0 && t < maxD) best = t; }
    for (let s = 0; s <= steps; s++) {
      const t = Math.min(maxD, s * CELL), px = o.x + dir.x * t, pz = o.z + dir.z * t;
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const arr = this._near(px + ox * CELL, pz + oz * CELL); if (!arr) continue;
        for (const i of arr) { if (seen.has(i)) continue; seen.add(i); const h = this._rayCol(this.cols[i], o, dir); if (h < best && h <= maxD) best = h; }
      }
      if (best < t) break;
    }
    return best;
  }
  _rayCol(c, o, dir) {
    const lo = _l.set(o.x - c.x, o.y - c.y, o.z - c.z), ld = _c.copy(dir);
    if (c.rotT) { lo.applyMatrix3(c.rotT); ld.applyMatrix3(c.rotT); }
    const h = c.t === 0 ? [c.hx, c.hy, c.hz] : [c.r, c.hh, c.r];
    let t0 = 0, t1 = Infinity; const O = [lo.x, lo.y, lo.z], D = [ld.x, ld.y, ld.z];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(D[a]) < 1e-9) { if (O[a] < -h[a] || O[a] > h[a]) return Infinity; continue; }
      let ta = (-h[a] - O[a]) / D[a], tb = (h[a] - O[a]) / D[a]; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return Infinity;
    }
    return t0;
  }
  finalize() {
    for (const [key, geos] of this.parts) {
      const mat = key.split('|')[0];
      const g = mergeGeometries(geos, false); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.material(mat));
      const d = MATS[mat];
      mesh.castShadow = !d.opacity && !d.water && !d.emissive; mesh.receiveShadow = !d.emissive;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      this.root.add(mesh);
      for (const x of geos) x.dispose();
    }
    this.parts.clear();
  }
  dispose() {
    this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.scene.remove(this.root);
  }
}
