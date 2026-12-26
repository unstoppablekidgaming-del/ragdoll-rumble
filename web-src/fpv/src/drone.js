// Detailed 5" freestyle quad model: carbon X frame, standoffs, stack, 2207 motors, tri-blade props with motion-blur discs,
// 6S LiPo with strap, TPU camera mount, VTX antenna, ELRS whip, LEDs. Body frame: +Y up, -Z forward.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getTex } from './textures.js';

function geoBox(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; }
function geoCyl(r1, r2, h, x, y, z, seg = 16, rx = 0, rz = 0) { const g = new THREE.CylinderGeometry(r1, r2, h, seg); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g; }
function label(text, bg, fg, spec = '6S 1300mAh 120C') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 256, 128);
  x.fillStyle = fg; x.font = 'bold 44px Arial'; x.textAlign = 'center'; x.fillText(text, 128, 58);
  x.font = 'bold 22px Arial'; x.fillText(spec, 128, 96);
  x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(0, 0, 256, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; return t;
}

export function propBlade() {
  // tri-blade 5.1" prop: curved, twisted blades
  const geos = [];
  for (let b = 0; b < 3; b++) {
    const shape = new THREE.Shape();
    shape.moveTo(0, -.006); shape.quadraticCurveTo(.03, -.016, .062, -.011); shape.quadraticCurveTo(.066, 0, .06, .008); shape.quadraticCurveTo(.03, .012, 0, .006);
    const g = new THREE.ExtrudeGeometry(shape, { depth: .0018, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.rotateX(.12); g.rotateY(b * Math.PI * 2 / 3);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    geos.push(g.index ? g.toNonIndexed() : g);
  }
  const hub = geoCyl(.009, .009, .008, 0, 0, 0, 12); hub.deleteAttribute('uv'); geos.push(hub.toNonIndexed());
  return mergeGeometries(geos);
}

export function buildDrone(renderer, accent = 0xff3355, opts = {}) {
  const root = new THREE.Group(), sk = opts.skin || { frame: 0x777777, accent, prop: opts.propColor ?? accent, led: accent }, T = opts.type || {};
  accent = sk.accent;
  const carbon = getTex('carbon', renderer, 256);
  const cMat = new THREE.MeshStandardMaterial({ map: carbon.map, normalMap: carbon.nrm, roughness: .35, metalness: .3, color: sk.frame });
  const alu = new THREE.MeshStandardMaterial({ color: accent, roughness: .3, metalness: .85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: .5, metalness: .6 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: .35, metalness: 1 });
  const tpu = new THREE.MeshStandardMaterial({ color: accent, roughness: .7, metalness: 0 });
  const pcb = new THREE.MeshStandardMaterial({ color: 0x14361f, roughness: .6, metalness: .2 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: .8 });
  // frame: one-piece carbon bottom plate cut like a real true-X frame (rounded arm tips, lightening slots), plus top plate
  const arms = [], wb = .225 / 2;
  const motorPos = [];
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; motorPos.push(new THREE.Vector3(Math.sin(a) * wb, 0, Math.cos(a) * wb)); }
  const armShape = (len, w0, w1, rTip) => { // arm along +Y in shape space, root at 0
    const sh = new THREE.Shape(); sh.moveTo(-w0 / 2, 0); sh.lineTo(-w1 / 2, len); sh.absarc(0, len, rTip, Math.PI, 0, true); sh.lineTo(w1 / 2, len); sh.lineTo(w0 / 2, 0); sh.lineTo(-w0 / 2, 0);
    const hole = new THREE.Path(); hole.moveTo(-.0035, len * .3); hole.lineTo(-.0035, len * .72); hole.absarc(0, len * .72, .0035, Math.PI, 0, true); hole.lineTo(.0035, len * .3); hole.absarc(0, len * .3, .0035, 0, Math.PI, true); sh.holes.push(hole);
    const mh = new THREE.Path(); mh.absarc(0, len, .004, 0, Math.PI * 2, false); sh.holes.push(mh); return sh;
  };
  const ext = { depth: .0055, bevelEnabled: true, bevelThickness: .0006, bevelSize: .0006, bevelSegments: 1, curveSegments: 14 };
  motorPos.forEach(p => { const a = Math.atan2(p.x, p.z); const g = new THREE.ExtrudeGeometry(armShape(wb, .03, .022, .0145), ext); g.rotateX(Math.PI / 2); g.translate(0, .003, 0); g.rotateY(a); arms.push(g); });
  // centre body plate + top plate with rounded corners
  const rr = (w, d, r) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2 + r, -d / 2); sh.lineTo(w / 2 - r, -d / 2); sh.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r); sh.lineTo(w / 2, d / 2 - r); sh.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); sh.lineTo(-w / 2 + r, d / 2); sh.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); sh.lineTo(-w / 2, -d / 2 + r); sh.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2); return sh; };
  { const g = new THREE.ExtrudeGeometry(rr(.046, .14, .01), ext); g.rotateX(Math.PI / 2); g.translate(0, .003, 0); arms.push(g); }
  { const g = new THREE.ExtrudeGeometry(rr(.038, .12, .008), { ...ext, depth: .0022 }); g.rotateX(Math.PI / 2); g.translate(0, .037, -.004); arms.push(g); }
  const frameG = mergeGeometries(arms.map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
  // world-ish uv for carbon
  const pos = frameG.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 6 + pos.getY(i) * 6; uv[i * 2 + 1] = pos.getZ(i) * 6; }
  frameG.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const frame = new THREE.Mesh(frameG, cMat); root.add(frame);
  // standoffs
  for (const [x, z] of [[.016, .045], [-.016, .045], [.016, -.05], [-.016, -.05]]) root.add(Object.assign(new THREE.Mesh(geoCyl(.003, .003, .036, x, .018, z, 8), alu)));
  // FC/ESC stack
  root.add(new THREE.Mesh(geoBox(.03, .004, .03, 0, .01, .0), pcb));
  root.add(new THREE.Mesh(geoBox(.03, .004, .03, 0, .02, .0), pcb));
  root.add(new THREE.Mesh(geoBox(.014, .003, .01, 0, .0235, .004), black));
  // capacitor
  root.add(new THREE.Mesh(geoCyl(.005, .005, .022, .0, .012, .06, 10, Math.PI / 2), black));
  // camera cage + camera (tilted)
  const camG = new THREE.Group(); camG.position.set(0, .02, -.052); camG.rotation.x = (opts.tilt ?? 25) * Math.PI / 180;
  camG.add(new THREE.Mesh(geoBox(.019, .019, .02, 0, 0, 0), black));
  camG.add(new THREE.Mesh(geoCyl(.0075, .0085, .012, 0, 0, -.015, 16, Math.PI / 2), dark));
  const lens = new THREE.Mesh(geoCyl(.006, .006, .002, 0, 0, -.022, 16, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x223355, roughness: .02, metalness: 1 }));
  camG.add(lens);
  for (const s of [-1, 1]) root.add(new THREE.Mesh(geoBox(.003, .03, .03, s * .0125, .018, -.05), cMat));
  root.add(camG); root.userData.cam = camG;
  // battery on top + strap
  const bat = new THREE.Mesh(new RoundedBoxGeometry(.036, .034, .076, 3, .005), [
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: .6 }), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: .6 }),
    new THREE.MeshStandardMaterial({ map: label(T.label || opts.batteryLabel || 'VOLTCORE', '#111', '#ffcf2e', T.cells ? `${T.cells}S ${T.cap}mAh` : undefined), roughness: .4 }), new THREE.MeshStandardMaterial({ color: 0x222222 }),
    new THREE.MeshStandardMaterial({ color: 0x222222 }), new THREE.MeshStandardMaterial({ color: 0x222222 })]);
  bat.position.set(0, .055, .006); root.add(bat);
  root.add(new THREE.Mesh(geoBox(.04, .036, .014, 0, .055, .0), new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: .8 })));
  root.add(new THREE.Mesh(geoCyl(.0025, .0025, .07, .01, .04, .06, 6, Math.PI / 2 - .3), new THREE.MeshStandardMaterial({ color: 0xaa1111 }))); // XT60 lead
  root.add(new THREE.Mesh(new RoundedBoxGeometry(.016, .008, .012, 2, .002).translate(.01, .05, .09), new THREE.MeshStandardMaterial({ color: 0xd8c020, roughness: .5 })));
  // VTX antenna (rear, angled up) + receiver whip
  const ant = new THREE.Group(); ant.position.set(0, .03, .066); ant.rotation.x = -.6;
  ant.add(new THREE.Mesh(geoCyl(.002, .002, .05, 0, .025, 0, 6), black));
  ant.add(new THREE.Mesh(geoCyl(.009, .009, .014, 0, .055, 0, 12), tpu));
  root.add(ant);
  for (const s of [-1, 1]) root.add(new THREE.Mesh(geoCyl(.0006, .0006, .04, s * .014, .03, .075, 4, -1.0, s * .5), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })));
  // action camera on a TPU mount (freestyle, long range, X-class)
  if (!T.duct && T.id !== 'racer') {
    const ac = new THREE.Group(); ac.position.set(0, .085, -.03); ac.rotation.x = .35;
    const body = new THREE.Mesh(new RoundedBoxGeometry(.042, .03, .022, 3, .004), new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: .55, metalness: .2 }));
    ac.add(body);
    ac.add(new THREE.Mesh(geoBox(.016, .016, .003, -.008, .0, -.0115), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .3 })));
    ac.add(new THREE.Mesh(geoCyl(.0055, .0055, .003, -.008, 0, -.0135, 18, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: .02, metalness: 1 })));
    ac.add(new THREE.Mesh(geoBox(.006, .003, .006, .014, .016, 0), new THREE.MeshStandardMaterial({ color: 0xd02020, roughness: .4 })));
    root.add(ac); root.add(new THREE.Mesh(geoBox(.03, .02, .03, 0, .066, -.024, .2), tpu));
  }
  // motor wires along each arm + frame screws
  const wireMat = [0xd02020, 0x111111, 0xe0c020].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 }));
  motorPos.forEach(p => { const a = Math.atan2(p.x, p.z), L = wb * .78; for (let k = -1; k <= 1; k++) { const g = geoCyl(.0011, .0011, L, 0, 0, 0, 5, Math.PI / 2); g.translate(k * .0026, .0042, L / 2 + .012); g.rotateY(a); root.add(new THREE.Mesh(g, wireMat[k + 1])); } });
  const screwMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: .3, metalness: 1 });
  for (const [x, z] of [[.016, .045], [-.016, .045], [.016, -.05], [-.016, -.05], [.016, 0], [-.016, 0]]) root.add(new THREE.Mesh(geoCyl(.0022, .0022, .0015, x, .0385, z - .004, 8), screwMat));
  // TPU arm guards/bumpers on the rear arms
  // motors + props
  const props = [], discs = [];
  const bladeG = propBlade();
  const propMat = new THREE.MeshStandardMaterial({ color: sk.prop, roughness: .35, metalness: 0, transparent: true, opacity: .92, side: THREE.DoubleSide });
  const discMat = new THREE.MeshBasicMaterial({ color: sk.prop, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const discG = new THREE.RingGeometry(.01, .064, 40); discG.rotateX(-Math.PI / 2);
  motorPos.forEach((p, i) => {
    const m = new THREE.Group(); m.position.copy(p);
    m.add(new THREE.Mesh(geoCyl(.0135, .0135, .006, 0, .006, 0, 20), dark)); // stator base
    m.add(new THREE.Mesh(geoCyl(.0128, .0128, .006, 0, .011, 0, 20), copper)); // windings visible
    m.add(new THREE.Mesh(geoCyl(.014, .0135, .012, 0, .019, 0, 20), alu)); // bell
    for (let v = 0; v < 6; v++) { const va = v / 6 * Math.PI * 2; m.add(new THREE.Mesh(geoBox(.004, .006, .0012, Math.sin(va) * .0137, .02, Math.cos(va) * .0137, 0, va), dark)); }
    m.add(new THREE.Mesh(geoCyl(.0095, .0095, .0012, 0, .0254, 0, 18), dark));
    m.add(new THREE.Mesh(geoCyl(.0025, .0025, .012, 0, .03, 0, 8), dark)); // shaft
    m.add(new THREE.Mesh(geoCyl(.005, .004, .006, 0, .034, 0, 6), dark)); // nut
    root.add(m);
    const pr = new THREE.Mesh(bladeG, propMat); pr.position.set(p.x, .029, p.z); pr.userData.dir = (i % 2 ? 1 : -1); root.add(pr); props.push(pr);
    const d = new THREE.Mesh(discG, discMat.clone()); d.position.set(p.x, .03, p.z); root.add(d); discs.push(d);
  });
  // LEDs under arms
  if (T.duct) { // prop guards / ducts for whoops and cinewhoops
    const ductG = new THREE.CylinderGeometry(.074, .074, .03, 32, 1, true);
    for (const p of motorPos) { const d = new THREE.Mesh(ductG, new THREE.MeshStandardMaterial({ color: accent, roughness: .6, side: THREE.DoubleSide })); d.position.set(p.x, .026, p.z); root.add(d);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.074, .004, 6, 32), tpu); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, .041, p.z); root.add(rim); }
  }
  const ledMat = new THREE.MeshBasicMaterial({ color: sk.led });
  for (const p of motorPos) { const l = new THREE.Mesh(geoBox(.008, .003, .03, p.x * .6, -.005, p.z * .6, 0, Math.atan2(p.x, p.z)), ledMat); root.add(l); }
  const led = new THREE.PointLight(sk.led, .35, 1.2, 2); led.position.set(0, -.03, 0); root.add(led);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  discs.forEach(d => d.castShadow = false);
  root.userData.props = props; root.userData.discs = discs; root.userData.motorPos = motorPos;
  if (T.scale && T.scale !== 1) root.scale.setScalar(T.scale);
  return root;
}

// spin props: rpm from motor command 0..1
export function animateDrone(d, motor, dt) {
  const rps = 30 + motor * 470; // up to ~28k rpm
  const props = d.userData.props, discs = d.userData.discs, blur = Math.min(1, Math.max(0, (motor - .02) * 3));
  for (let i = 0; i < props.length; i++) {
    props[i].rotation.y += props[i].userData.dir * rps * dt * .35 + props[i].userData.dir * Math.random() * 2;
    props[i].material.opacity = .92 - blur * .75;
    discs[i].material.opacity = blur * .28;
  }
}
