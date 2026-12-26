import * as THREE from 'three';
import { Quad } from '../src/physics.js';
import { TYPES } from '../src/drones.js';
globalThis.performance ??= { now: () => Date.now() };
// full throttle, attitude chosen so vertical speed stays ~0, report terminal horizontal speed
function top(T, drag) {
  const q = new Quad(null); q.setType({ ...T, drag }); q.mode = 'acro'; q.infiniteBattery = true; q.windAmt = 0; q.pos.set(0, 100, 0); q.armed = true; q.motor = 1;
  let th = .8; const dt = 1 / 400;
  for (let i = 0; i < 400 * 40; i++) {
    q.input.t = 1; q.input.p = 0; q.input.r = 0; q.input.y = 0;
    th += q.vel.y * dt * .25; th = Math.max(.05, Math.min(1.5, th)); // more pitch if climbing
    q.q.setFromEuler(new THREE.Euler(-th, 0, 0)); q.w.set(0, 0, 0);
    q.step(dt);
  }
  return Math.hypot(q.vel.x, q.vel.z) * 3.6;
}
for (const T of TYPES) { let d = T.drag; for (let k = 0; k < 6; k++) { const v = top(T, d); d *= (v / T.top) ** 2; } console.log(T.id, d.toFixed(4), top(T, d).toFixed(1)); }
