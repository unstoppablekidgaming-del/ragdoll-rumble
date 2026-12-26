// 5" freestyle quad flight model: Betaflight-style rates, motor lag, battery sag, drag, prop wash, ground effect, collisions.
import * as THREE from 'three';

const G = 9.81;
export const RATE_PRESETS = {
  beginner: { center: 120, max: 420, expo: .35 },
  freestyle: { center: 200, max: 670, expo: .54 },
  racing: { center: 250, max: 800, expo: .4 },
};
export function rateCurve(x, r) {
  const a = Math.abs(x);
  const v = r.center * a + (r.max - r.center) * (r.expo * a ** 6 + (1 - r.expo) * a ** 3);
  return Math.sign(x) * Math.min(r.max, v) * Math.PI / 180;
}

const a0n = v => Math.max(0, Math.min(1, v));
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3(), _e = new THREE.Euler();

export class Quad {
  constructor(world) {
    this.world = world;
    this.mass = .68; this.twr = 9; this.radius = .16; this.dragMul = 1; this.rateMul = 1; this.ampMul = 1; this.crashV = 6.5; this.tiltMax = 32;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.q = new THREE.Quaternion(); this.w = new THREE.Vector3(); // body rates rad/s
    this.motor = 0; this.armed = false; this.crashed = false; this.crashT = 0;
    this.autoArm = true; this.mode = 'arcade'; this.rates = RATE_PRESETS.freestyle; this.angleMax = 55 * Math.PI / 180;
    this.cells = 6; this.capacity = 1300; this.used = 0; this.infiniteBattery = false;
    this.volt = 25.2; this.amps = 0; this.flightTime = 0; this.maxSpeed = 0;
    this.wind = new THREE.Vector3(); this.windAmt = .4; this.gust = new THREE.Vector3();
    this.washShake = 0; this.vib = 0; this.lastImpact = 0; this.onGround = true; this.groundT = 0;
    this.input = { t: 0, r: 0, p: 0, y: 0 };
    this.noise = [0, 0, 0];
    this.events = [];
  }
  setType(T) { // drone class: mass, thrust, drag, agility, size, battery
    Object.assign(this, { topMs: T.top / 3.6, scale: T.scale, mass: T.mass, twr: T.twr, dragMul: T.drag, rateMul: T.rate, radius: T.radius, cells: T.cells, capacity: T.cap, ampMul: T.amp, crashV: T.crashV || 6.5, tiltMax: T.tilt || 32 });
  }
  reset(p, yaw = 0) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.w.set(0, 0, 0);
    this.q.setFromEuler(_e.set(0, yaw, 0)); this.yaw = yaw; this.lookP = 0; this.started = false; this.cruise = 0; this.bank = this.bankV = 0; this.aimY = yaw; this.aimP = 0; this.nose = 0; this.yawRate = 0; this.tiltF = this.tiltR = 0; this.motor = 0; this.armed = false; this.crashed = false; this.crashT = 0;
    this.used = 0; this.flightTime = 0; this.maxSpeed = 0; this.washShake = 0;
  }
  restV() { // resting cell voltage from state of charge
    const soc = Math.max(0, 1 - this.used / this.capacity);
    const c = 3.3 + .55 * soc + .35 * soc ** 6 - .25 * (1 - soc) ** 8;
    return c * this.cells;
  }
  arm(on) {
    if (on && (this.input.t > .06 || this.crashed)) { this.events.push(on ? 'armfail' : ''); return false; }
    this.armed = on; if (!on) this.motor = Math.min(this.motor, .0); return true;
  }
  arcadeStep(dt) {
    // arcade flight: stick = where you want to go. No balancing, no tilting physics to fight.
    const inp = this.input, sc = this.scale || 1;
    if (this.autoArm && !this.armed && !this.crashed) this.armed = true;
    if (this.crashed) { // fall and tumble until reset
      this.vel.y -= G * dt; this.vel.multiplyScalar(Math.exp(-dt * .8)); this.pos.addScaledVector(this.vel, dt);
      this.w.multiplyScalar(Math.exp(-dt * 2)); const ang = this.w.length() * dt; if (ang > 0) { _q.setFromAxisAngle(_v.copy(this.w).normalize(), ang); this.q.multiply(_q).normalize(); }
      this.motor += (0 - this.motor) * Math.min(1, dt * 6); this.onGround = false; if (this.world) this.collide(dt); this.crashT += dt; return;
    }
    const dz = v => Math.abs(v) < .06 ? 0 : (v - Math.sign(v) * .06) / .94;
    const look = this.mode === 'look', turn = .55 + .45 * this.rateMul;
    let sy = dz(inp.y), sp = dz(inp.p), sr = dz(inp.r), st = dz((inp.t - .5) * 2);
    const vmax = (this.topMs || 40) * .85, vUp = Math.min(14, 5 + vmax * .12), vDn = vUp * .8;
    let tx, ty, tz;
    if (look) {
      // look-to-fly (real FPV feel): the view IS the flight path. Swipe / mouse aims, drone cruises toward the crosshair.
      // Input moves an aim point; the view glides after it (about 1/22 s behind), so swipes and mouse steps never jerk.
      const py = this.yaw ?? 0, pp = this.lookP || 0;
      this.aimY = (this.aimY ?? py) - sr * Math.abs(sr) ** .4 * 2.2 * turn * dt - (this.mouseDX || 0);
      this.aimP = Math.max(-1.45, Math.min(1.45, (this.aimP ?? pp) + sp * Math.abs(sp) ** .4 * 1.6 * dt - (this.mouseDY || 0)));
      const glide = 1 - Math.exp(-dt * 22);
      this.yaw = py + (this.aimY - py) * glide; this.lookP = pp + (this.aimP - pp) * glide;
      if (this.mouseDX || this.mouseDY || sp || sr || st > 0) this.started = true;
      this.mouseDX = this.mouseDY = 0;
      const yr = (this.yaw - py) / Math.max(dt, 1e-4); this.yawRate = (this.yawRate || 0) + (yr - (this.yawRate || 0)) * Math.min(1, dt * 14);
      const cp = Math.cos(this.lookP), spp = Math.sin(this.lookP), cyy = Math.cos(this.yaw), syy = Math.sin(this.yaw);
      const cruise = vmax * .55, spd = this.started ? Math.max(0, Math.min(vmax, cruise * (1 + .85 * st))) : 0;
      // dives gain speed and climbs cost a little, like real momentum
      const want = Math.min(vmax * 1.12, spd * (1 - .22 * spp));
      this.cruise = (this.cruise || 0) + (want - (this.cruise || 0)) * Math.min(1, dt * (want > (this.cruise || 0) ? (st > .3 ? 2.6 : 1.6) : 2.4));
      const tgt = _v.set(-syy * cp, spp, -cyy * cp).multiplyScalar(this.cruise);
      tgt.x += cyy * sy * vmax * .35; tgt.z -= syy * sy * vmax * .35; // A/D slide
      const k = Math.min(1, dt * (2.2 + this.twr * .25));
      this.vel.lerp(tgt, k);
      if (!this.started) this.vel.y += (0 - this.vel.y) * Math.min(1, dt * 4);
      // bank into turns like a real quad (camera rolls with it)
      // A spring with no overshoot: eases in, eases out, and leans further the faster you go.
      const lean = .2 + .3 * Math.min(1, this.vel.length() / vmax);
      const bank = .8 * Math.tanh((this.yawRate * lean - sy * .28) / .8), wB = 8;
      this.bankV = (this.bankV || 0) + ((bank - (this.bank || 0)) * wB * wB - 2 * wB * (this.bankV || 0)) * dt;
      this.bank = (this.bank || 0) + this.bankV * dt;
      // the drone's own nose dips when it speeds up and lifts when it brakes (seen in 3rd person)
      const push = Math.max(-1, Math.min(1, (want - this.cruise) / (vmax * .5)));
      this.nose = (this.nose || 0) + (-.12 * a0n(this.cruise / vmax) - .4 * push - (this.nose || 0)) * Math.min(1, dt * 5);
      this.q.setFromEuler(_e.set(this.lookP, this.yaw, this.bank, 'YXZ')); this.w.set(0, 0, 0);
      const a2 = this.vel.length(), effort = Math.min(1, Math.sqrt(1 / this.twr) + a2 / vmax * .45 + Math.abs(this.yawRate) * .05);
      this.motor += (effort - this.motor) * Math.min(1, dt * 10);
      const restV = this.infiniteBattery ? this.cells * 4.2 : this.restV();
      this.amps = (1.5 + 118 * this.motor ** 2.6) * this.ampMul; this.volt = Math.max(this.cells * 2.5, restV - this.amps * .032 / this.ampMul * this.cells / 6);
      if (!this.infiniteBattery) this.used += this.amps * dt / 3.6;
      this.washShake = 0; this.vib = this.motor * .6;
      this.pos.addScaledVector(this.vel, dt); this.flightTime += dt;
      if (a2 > this.maxSpeed) this.maxSpeed = a2;
      this.onGround = false; if (this.world) this.collide(dt);
      if (this.crashed) this.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8);
      return;
    } else {
      this.yaw = (this.yaw ?? 0) - sy * Math.abs(sy) ** .4 * 2.4 * turn * dt;
      const cy = Math.cos(this.yaw), syw = Math.sin(this.yaw);
      tx = (-syw * sp + cy * sr * .8) * vmax; tz = (-cy * sp - syw * sr * .8) * vmax; ty = st * (st > 0 ? vUp : vDn);
    }
    const cy = Math.cos(this.yaw), syw = Math.sin(this.yaw);
    const acc = 9 + this.twr * 1.6, bk = acc * 1.6, prev = _v2.copy(this.vel);
    const ah = (cur, tgt, stick) => { const d = tgt - cur, lim = (Math.abs(tgt) > Math.abs(cur) && stick ? acc : bk) * dt; return cur + Math.max(-lim, Math.min(lim, d)); };
    const moving = sp !== 0 || sr !== 0;
    this.vel.x = ah(this.vel.x, tx, moving); this.vel.z = ah(this.vel.z, tz, moving); this.vel.y = ah(this.vel.y, ty, st !== 0);
    const a = _v.copy(this.vel).sub(prev).divideScalar(Math.max(dt, 1e-4));
    // looks: lean into the move like a real quad
    const fF = -syw * this.vel.x * 0 + (-syw * this.vel.x - cy * this.vel.z), fR = cy * this.vel.x - syw * this.vel.z;
    const aF = -syw * a.x - cy * a.z, aR = cy * a.x - syw * a.z;
    const tF = Math.max(-.75, Math.min(.75, fF / vmax * .55 + aF * .025)), tR = Math.max(-.6, Math.min(.6, fR / vmax * .5 + aR * .025));
    this.tiltF = (this.tiltF || 0) + (tF - (this.tiltF || 0)) * Math.min(1, dt * 8); this.tiltR = (this.tiltR || 0) + (tR - (this.tiltR || 0)) * Math.min(1, dt * 8);
    this.q.setFromEuler(_e.set(look ? this.lookP - this.tiltF * .3 : -this.tiltF, this.yaw, -this.tiltR, 'YXZ')); this.w.set(0, 0, 0);
    // motor sound/battery: hover + effort
    const effort = Math.min(1, Math.sqrt(1 / this.twr) + Math.hypot(a.x, a.y + G, a.z) / (G * this.twr) * .5 + Math.hypot(this.vel.x, this.vel.z) / vmax * .25);
    this.motor += (effort - this.motor) * Math.min(1, dt * 12);
    const restV = this.infiniteBattery ? this.cells * 4.2 : this.restV();
    this.amps = (1.5 + 118 * this.motor ** 2.6) * this.ampMul; this.volt = Math.max(this.cells * 2.5, restV - this.amps * .032 / this.ampMul * this.cells / 6);
    if (!this.infiniteBattery) this.used += this.amps * dt / 3.6;
    this.washShake = 0; this.vib = this.motor * .6;
    this.pos.addScaledVector(this.vel, dt); this.flightTime += dt;
    const spd = this.vel.length(); if (spd > this.maxSpeed) this.maxSpeed = spd;
    this.onGround = false; if (this.world) this.collide(dt);
    if (this.crashed) { this.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8); }
  }
  step(dt) {
    if (this.mode === 'arcade' || this.mode === 'look') return this.arcadeStep(dt);
    const inp = this.input, up = _up.set(0, 1, 0).applyQuaternion(this.q);
    // --- motors
    if (this.autoArm && !this.armed && !this.crashed) this.armed = true; // no arming step: always ready
    let cmd = this.armed && !this.crashed ? .045 + .955 * Math.max(0, Math.min(1, inp.t)) : 0;
    if (this.mode === 'easy' && this.armed && !this.crashed) {
      // altitude hold: stick centre = hover, up = climb, down = descend (up to 7 m/s)
      let st = (inp.t - .5) * 2; st = Math.abs(st) < .08 ? 0 : (st - Math.sign(st) * .08) / .92;
      const tgtVz = st * (st > 0 ? 7 : 5), vf0 = Math.min(1.05, (this.volt / (this.cells * 4.1)) ** 2), tilt = Math.max(.35, up.y);
      const hover = Math.sqrt(1 / (this.twr * vf0 * tilt));
      const err = tgtVz - this.vel.y; this.altI = Math.max(-.3, Math.min(.3, (this.altI || 0) + err * dt * .06));
      const landed = this.onGround || (this.world && this.world.heightBelow(this.pos, 3) < .25);
      cmd = landed && st <= 0 ? .045 : Math.max(.045, Math.min(1, hover + err * .07 + this.altI));
      if (landed && st <= 0) this.altI = 0;
    }
    const tau = cmd > this.motor ? .03 : .055;
    this.motor += (cmd - this.motor) * (1 - Math.exp(-dt / tau));
    // --- battery
    const restV = this.infiniteBattery ? this.cells * 4.2 : this.restV();
    this.amps = this.armed ? (1.5 + 118 * this.motor ** 2.6) * this.ampMul : .4 * this.ampMul;
    this.volt = Math.max(this.cells * 2.5, restV - this.amps * .032 / this.ampMul * this.cells / 6);
    if (!this.infiniteBattery) this.used += this.amps * dt / 3.6;
    const vf = Math.min(1.05, (this.volt / (this.cells * 4.1)) ** 2);
    // --- thrust & environment
    let thrust = this.mass * G * this.twr * this.motor * this.motor * vf;
    const h = this.world ? this.world.heightBelow(this.pos, 3) : this.pos.y;
    if (h < .7) thrust *= 1 + .22 * (1 - h / .7);
    // body-frame velocity relative to air (wind + gusts)
    const t = performance.now() / 1000;
    this.gust.set(Math.sin(t * .37) + Math.sin(t * 1.3) * .5, Math.sin(t * .9) * .3, Math.cos(t * .43) + Math.sin(t * 1.7) * .4).multiplyScalar(this.windAmt * 2.2);
    const air = _v.copy(this.vel).sub(this.wind).sub(this.gust);
    const qi = _q.copy(this.q).invert();
    const vb = air.applyQuaternion(qi);
    // prop wash: descending into own disturbed air
    const desc = -vb.y;
    let wash = 0;
    if (this.armed && desc > 1.8) { wash = Math.min(1, (desc - 1.8) / 5) * (.4 + this.motor); thrust *= 1 - .18 * Math.min(1, wash); }
    this.washShake += (wash - this.washShake) * Math.min(1, dt * 8);
    // drag (anisotropic, quadratic + linear), in body frame
    const dm = this.dragMul, kx = .017 * dm, ky = .055 * dm, kz = .019 * dm, lin = .045 * dm;
    const db = _v2.set(-(kx * Math.abs(vb.x) + lin) * vb.x, -(ky * Math.abs(vb.y) + lin) * vb.y, -(kz * Math.abs(vb.z) + lin) * vb.z);
    db.y += thrust;
    db.applyQuaternion(this.q);
    const acc = db.multiplyScalar(1 / this.mass); acc.y -= G;
    // --- attitude
    let wx, wy, wz;
    if (this.mode === 'easy') {
      // auto-stabiliser: sticks tilt the drone (max 32°), let go = level out and brake to a stop
      const fwd = _v.set(0, 0, -1).applyQuaternion(this.q), right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.q);
      const pitchA = Math.asin(Math.max(-1, Math.min(1, fwd.y))), rollA = Math.asin(Math.max(-1, Math.min(1, -right.y)));
      const fh = new THREE.Vector3(fwd.x, 0, fwd.z).normalize(), rh = new THREE.Vector3(-fh.z, 0, fh.x);
      const vF = this.vel.dot(fh), vR = this.vel.dot(rh), mx = this.tiltMax * Math.PI / 180;
      const brkP = Math.abs(inp.p) < .05 ? Math.max(-.4, Math.min(.4, vF * .09)) : 0, brkR = Math.abs(inp.r) < .05 ? Math.max(-.4, Math.min(.4, -vR * .09)) : 0;
      const tp = -inp.p * mx + brkP, tr = inp.r * mx + brkR;
      wx = (tp - pitchA) * 7 * Math.min(1.2, this.rateMul + .2); wz = -(tr - rollA) * 7 * Math.min(1.2, this.rateMul + .2);
      wy = -rateCurve(inp.y, RATE_PRESETS.beginner) * .8 * this.rateMul;
    } else if (this.mode === 'angle') {
      // self-levelling: stick = target angle, yaw = rate
      const fwd = _v.set(0, 0, -1).applyQuaternion(this.q), right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.q);
      const pitchA = Math.asin(Math.max(-1, Math.min(1, fwd.y))), rollA = Math.asin(Math.max(-1, Math.min(1, -right.y)));
      const tp = -inp.p * this.angleMax, tr = inp.r * this.angleMax;
      wx = (tp - pitchA) * 8;
      wz = -(tr - rollA) * 8;
      wy = -rateCurve(inp.y, RATE_PRESETS.beginner) * this.rateMul;
    } else {
      const rm = this.rateMul; wx = -rateCurve(inp.p, this.rates) * rm; wy = -rateCurve(inp.y, this.rates) * rm; wz = -rateCurve(inp.r, this.rates) * rm;
    }
    if (!this.armed || this.crashed) {
      // tumbling freely, damped by air
      this.w.multiplyScalar(Math.exp(-dt * (this.onGround ? 6 : .6)));
    } else {
      const auth = 1 - Math.exp(-dt / (.018 + .02 * (1 - Math.min(1, this.motor * 3))));
      this.w.x += (wx - this.w.x) * auth; this.w.y += (wy - this.w.y) * auth * .7; this.w.z += (wz - this.w.z) * auth;
      // noise: prop wash wobble + motor vibration
      const n = this.noise; for (let i = 0; i < 3; i++) n[i] += ((Math.random() - .5) * 2 - n[i]) * Math.min(1, dt * 30);
      const sh = this.washShake * 9 + .15 * this.windAmt;
      this.w.x += n[0] * sh * dt * 40; this.w.z += n[1] * sh * dt * 40; this.w.y += n[2] * sh * dt * 10;
    }
    this.vib = this.motor * (this.armed ? 1 : 0) + this.washShake * 2;
    const ang = this.w.length() * dt;
    if (ang > 0) { _q.setFromAxisAngle(_v.copy(this.w).normalize(), ang); this.q.multiply(_q).normalize(); }
    // --- integrate
    this.vel.addScaledVector(acc, dt);
    this.pos.addScaledVector(this.vel, dt);
    if (this.armed && !this.crashed) this.flightTime += dt;
    const sp = this.vel.length(); if (sp > this.maxSpeed) this.maxSpeed = sp;
    // --- collisions
    this.onGround = false;
    if (this.world) this.collide(dt);
    if (this.crashed) this.crashT += dt;
  }
  collide(dt) {
    const hits = this.world.sphereContacts(this.pos, this.radius);
    let worst = 0;
    for (const c of hits) {
      const n = c.n; const vn = this.vel.dot(n);
      this.pos.addScaledVector(n, c.depth + .001);
      if (n.y > .6) this.onGround = true;
      if (vn < 0) {
        const imp = -vn; worst = Math.max(worst, imp);
        this.vel.addScaledVector(n, -vn * (1 + (imp > 2 ? .3 : 0)));
        // friction on tangent
        const tan = _v.copy(this.vel).addScaledVector(n, -this.vel.dot(n));
        this.vel.addScaledVector(tan, -Math.min(1, (n.y > .6 && (!this.armed || this.motor < .2) ? 14 : 3) * dt));
        if (imp > 2.5) { // knock the attitude around
          const k = Math.min(30, imp * 1.6);
          this.w.x += (Math.random() - .5) * k; this.w.z += (Math.random() - .5) * k; this.w.y += (Math.random() - .5) * k * .5;
        }
      }
    }
    if (worst > 0) {
      this.lastImpact = worst;
      if (worst > 1.2) this.events.push({ hit: worst });
      // crash if hard hit while flying, or props strike something hard
      if (!this.crashed && this.armed && worst > this.crashV) { this.crashed = true; this.crashT = 0; this.events.push('crash'); }
    }
    // landed upside down while disarmed? keep it there (no turtle)
    if (this.onGround && !this.armed) { this.w.multiplyScalar(.85); }
  }
  speedKmh() { return this.vel.length() * 3.6; }
  attitude() { // pitch, roll in radians for OSD horizon
    const fwd = _v.set(0, 0, -1).applyQuaternion(this.q), right = _v2.set(1, 0, 0).applyQuaternion(this.q), upv = new THREE.Vector3(0, 1, 0).applyQuaternion(this.q);
    return { pitch: Math.atan2(fwd.y, Math.hypot(fwd.x, fwd.z)), roll: Math.atan2(-right.y, upv.y), heading: Math.atan2(-fwd.x, -fwd.z) };
  }
}
