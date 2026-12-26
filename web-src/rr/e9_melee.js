
// ================================================================
//  MELEE STYLES: every melee weapon has its own set of swings that land on
//  different parts of the body (overhead chops to the head, side slashes to the
//  torso, low sweeps to the legs, rising cuts, high/mid/low thrusts), and punches
//  alternate head and body shots. Each hit leaves a matching mark where it landed.
// ================================================================
// swing arcs in the fighter's facing frame: angle from -> to (0 = straight ahead, + = down)
const SW_ARC = { over: [-2.75, .95], side: [-.45, .8], low: [.5, 1.55], rise: [1.35, -1.7], back: [1.1, -1.05] };
// the swing pattern each weapon cycles through (up/down + attack picks over/low directly)
const SW_PAT = {
  sword: ['side', 'rise', 'over'], katana: ['side', 'rise', 'side', 'over'], blade: ['side', 'back', 'rise'],
  hammer: ['over', 'side'], bat: ['side', 'over', 'low'], axe: ['over', 'side', 'low'], scythe: ['low', 'side', 'over'],
  spear: ['mid', 'high', 'low']
};
const SW_NAME = { over: 'OVERHEAD', side: 'SLASH', low: 'LOW SWEEP', rise: 'RISING CUT', back: 'BACKHAND', high: 'HIGH THRUST', mid: 'THRUST', low_t: 'LOW THRUST' };
const _swingBase = Player.prototype.swing;
Player.prototype.swing = function () {
  const w = this.weapon; _swingBase.call(this); if (!w) return;
  const pat = SW_PAT[w.id] || (w.thrust ? SW_PAT.spear : ['side', 'over', 'rise']);
  const inp = this.in || {};
  this.swIdx = (this.swT && G.t - this.swT < 1.1) ? (this.swIdx || 0) + 1 : 0; this.swT = G.t;
  let st = pat[this.swIdx % pat.length];
  if (w.thrust) { if (inp.up) st = 'high'; else if (inp.down) st = 'low'; }
  else if (inp.up) st = 'over'; else if (inp.down && this.grounded) st = 'low';
  this.swStyle = st;
  // body follows the swing: overhead rises onto the toes, low sweeps drop into a crouch
  if (st === 'over' && this.grounded) this.vy = Math.min(this.vy, -120);
  if (st === 'low') this.vx *= .5;
  if (st === 'rise' && this.grounded) this.vy = Math.min(this.vy, -180);
};
const _bladeAngleBase = Player.prototype.bladeAngle;
Player.prototype.bladeAngle = function () {
  const w = this.weapon, f = this.face;
  if (w && this.swingT > 0 && this.swStyle) {
    const pr = 1 - this.swingT / this.swingDur;
    if (w.thrust) return (f > 0 ? 0 : Math.PI) + f * ({ high: -.32, mid: -.05, low: .5 }[this.swStyle] || 0);
    const A = SW_ARC[this.swStyle]; if (A) return this.aim + f * lerp(A[0], A[1], easeOut(pr));
  }
  return _bladeAngleBase.call(this);
};
// punches: alternate head and body shots; crosses go for the jaw
const _startMoveMel = Player.prototype.startMove;
Player.prototype.startMove = function (k) {
  _startMoveMel.call(this, k); const mv = this.mv; if (!mv || mv.k !== k) return;
  let dy = null;
  if (k === 'jab') dy = (this.combo % 2 === 0) ? .62 : -.2;
  else if (k === 'cross') dy = -.28;
  if (dy !== null) { mv.dy = dy; mv.dx = this.face; const n = Math.hypot(mv.dx, mv.dy); mv.dx /= n; mv.dy /= n; mv.tgt = dy > 0 ? 'body' : 'head'; }
};

// each swing style knocks the body its own way
const _hurtMel = Player.prototype.hurt;
Player.prototype.hurt = function (dmg, kx, ky, src, wname, o = {}) {
  const at = o && o.melee && o.attacker, st = at && at.swingT > 0 && at.swStyle, w = at && at.weapon;
  if (st && w) {
    const f = at.face || 1, kb = w.kb || 600;
    if (st === 'over') { dmg *= 1.15; kx = f * kb * .3; ky = kb * .18; }
    else if (st === 'low') { kx = f * kb * .28; ky = -kb * .3; }
    else if (st === 'rise') { kx = f * kb * .25; ky = -kb * .7; }
    else if (st === 'back') { kx = f * kb * .7; ky = -kb * .3; }
    else if (st === 'high') { dmg *= 1.1; }
  }
  const r = _hurtMel.call(this, dmg, kx, ky, src, wname, o);
  if (st && this.alive && !this.titan) {
    if (st === 'low') { this.limp = Math.max(this.limp || 0, .55); }      // legs taken out
    if (st === 'over') { this.limp = Math.max(this.limp || 0, .35); this.stun = Math.max(this.stun || 0, .25); }
  }
  return r;
};

// ---------- matching marks ----------
SPURT.cut = .7; SPURT.chop = .9; SPURT.crush = .3; SPURT.bruise = .06;
const PUNCHY = /fist|punch|kick|upper|sweep|slam|hay|jab|cross/i;
const _woundTypeMel = woundType;
woundType = function (dmg, src, wname, o) {
  const t = _woundTypeMel(dmg, src, wname, o);
  if (o && (o.explosion || o.burn)) return t;
  const w = src && src.weapon;
  if (t === 'blunt' && (!w || PUNCHY.test(wname || ''))) return 'bruise';
  if (w && w.kind === 'melee' && o && o.melee) {
    const st = src.swStyle;
    if (w.id === 'bat' || w.id === 'hammer') return 'crush';
    if (w.id === 'axe' || (st === 'over' && w.id !== 'spear')) return 'chop';
    if (t === 'slash') return 'cut';
  }
  return t;
};
const BASE_OF = { cut: 'slash', chop: 'slash', crush: 'blunt', bruise: 'blunt' };
for (const k in BASE_OF) WOUND_NEW.add(k);
const _drawWoundsMel = drawWounds;
drawWounds = function (g, p, J) {
  if (!p.wounds || !p.wounds.length) return;
  const mine = p.wounds.filter(w => BASE_OF[w.type]);
  if (!mine.length) return _drawWoundsMel(g, p, J);
  if (SET.gore !== 'extreme') {   // simpler modes draw them as their plain cousins
    return _drawWoundsMel(g, { wounds: p.wounds.map(w => BASE_OF[w.type] ? Object.assign(Object.create(w), { type: BASE_OF[w.type] }) : w), face: p.face }, J);
  }
  const rest = p.wounds.filter(w => !BASE_OF[w.type]); if (rest.length) _drawWoundsMel(g, { wounds: rest, face: p.face }, J);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const face = p.face || 1, hr = 9;
  for (const w of mine) {
    const A = J[w.a], B = J[w.b]; if (!A || !B) continue;
    const head = w.a === 0 && w.b === 0, R = mulberry(w.sd), age = G.t - w.born, old2 = clamp(age / 30, 0, 1), s = w.sz;
    const ba = head ? 0 : Math.atan2(B.y - A.y, B.x - A.x);
    let x, y;
    if (head) {
      const v = ((w.sd % 3) + 3) % 3; w._hv = v;
      x = J[0].x + face * [hr * .38, hr * .82, hr * .55][v]; y = J[0].y + [-hr * .18, hr * .12, hr * .5][v];
    } else { x = A.x + (B.x - A.x) * w.t - Math.sin(ba) * w.side * 2; y = A.y + (B.y - A.y) * w.t + Math.cos(ba) * w.side * 2; }
    g.save(); g.translate(x, y);
    const dirA = Math.atan2(w.dy || 0, w.dx || face) || 0;
    switch (w.type) {
      case 'bruise': {
        const k = clamp(age / 18, 0, 1);
        if (head && w._hv === 0) {   // black eye: swollen, darkening lid with a bloodshot eye
          const r = 3.4 * Math.min(1.5, s) * (1 + Math.min(1, age * 2) * .25);
          const q = g.createRadialGradient(0, 0, .3, 0, 0, r); q.addColorStop(0, mixA('#2a0828', '#24183a', k, .9)); q.addColorStop(.7, mixA('#5a1446', '#3a3058', k, .55)); q.addColorStop(1, 'rgba(80,40,80,0)');
          g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, r, r * .8, 0, 0, TAU); g.fill();
          g.fillStyle = '#c21a2a'; g.beginPath(); g.ellipse(face * .3, 0, 1.1, .7, 0, 0, TAU); g.fill();
        } else if (head && w._hv === 1) {   // bloody nose: a red smear and two streams down the face
          g.fillStyle = mix('#b01020', '#5a0a12', old2); g.beginPath(); g.ellipse(0, 0, 1.6, 1.2, 0, 0, TAU); g.fill();
          trickle(g, w, 1.1, 1.2, x, y, age); trickle(g, { sd: w.sd + 7, born: w.born + .2 }, .8, .9, x, y, age, -face * 1.2);
        } else if (head) {   // split lip / cheek: a short open cut with a bead of blood
          g.rotate(.3 * face); g.fillStyle = '#d0304a'; g.beginPath(); g.ellipse(0, 0, 2.6, 1.1, 0, 0, TAU); g.fill(); g.fillStyle = '#1a0008'; g.beginPath(); g.ellipse(0, 0, 2, .45, 0, 0, TAU); g.fill(); g.rotate(-.3 * face);
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 4); q.addColorStop(0, 'rgba(110,20,60,.5)'); q.addColorStop(1, 'rgba(110,20,60,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();
          trickle(g, w, .8, 1, x, y, age);
        } else {   // body bruise with knuckle scrapes
          const r = 4.6 * s; const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, mixA('#6a1240', '#3c285a', k, .7)); q.addColorStop(.65, mixA('#8a2440', '#4e5a3c', k, .38)); q.addColorStop(1, 'rgba(120,110,40,0)');
          g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, r, r * .75, ba, 0, TAU); g.fill();
          g.fillStyle = 'rgba(170,20,30,.8)'; g.rotate(ba + Math.PI / 2); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-3 + i * 2, (R() - .5) * 1.2, .7, .45, 0, 0, TAU); g.fill(); }
        }
        break;
      }
      case 'crush': {   // a pulped crater; spiked bats leave a ring of punctures
        const r = 6 * Math.min(1.8, s);
        const q = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.4); q.addColorStop(0, 'rgba(40,0,20,.85)'); q.addColorStop(.5, 'rgba(90,10,50,.55)'); q.addColorStop(1, 'rgba(90,10,50,0)');
        g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * 1.4, 0, TAU); g.fill();
        g.fillStyle = mix('#a81a2c', '#4a0810', old2); jag(g, r * .55, R, 12, .8); g.fill();
        g.strokeStyle = 'rgba(30,0,6,.8)'; g.lineWidth = .7; for (let i = 0; i < 4; i++) { const a = R() * TAU; g.beginPath(); g.moveTo(Math.cos(a) * r * .5, Math.sin(a) * r * .5); g.lineTo(Math.cos(a + .2) * r * 1.1, Math.sin(a + .2) * r * 1.1); g.stroke(); }
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + R() * .4, d = r * (.7 + R() * .4); g.fillStyle = '#7a0812'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, .9, 0, TAU); g.fill(); g.fillStyle = '#120004'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, .45, 0, TAU); g.fill(); }
        trickle(g, w, 1.1, 1.4, x, y, age); trickle(g, { sd: w.sd + 4, born: w.born + .4 }, .8, 1, x, y, age, r * .4);
        break;
      }
      case 'cut': case 'chop': {   // a cut laid along the swing: long and gaping, chops open to the bone
        const ch = w.type === 'chop', l = (ch ? 5.2 : 7) * Math.min(1.5, s), open = Math.min(1, age * 4) * (ch ? 1.9 : 1.1) * Math.min(1.3, s);
        trickle(g, w, 1.4, ch ? 1.9 : 1.4, x, y, age);
        trickle(g, { sd: w.sd + 3, born: w.born + .25 }, 1.1, 1.2, x, y, age, Math.cos(dirA + Math.PI / 2) * l * .5);
        if (ch) trickle(g, { sd: w.sd + 9, born: w.born + .5 }, 1, 1.3, x, y, age, -Math.cos(dirA + Math.PI / 2) * l * .45);
        g.rotate(dirA + Math.PI / 2);
        const q = g.createRadialGradient(0, 0, 0, 0, 0, l * 1.3); q.addColorStop(0, 'rgba(110,10,40,.45)'); q.addColorStop(1, 'rgba(110,10,40,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, l * 1.3, l * .6, 0, 0, TAU); g.fill();
        g.fillStyle = mix('#d0304a', '#5e0a14', old2); g.beginPath(); g.moveTo(-l - 1.4, 0); g.quadraticCurveTo(0, -open - 1.6, l + 1.4, 0); g.quadraticCurveTo(0, open + 1.6, -l - 1.4, 0); g.fill();
        g.fillStyle = '#16000a'; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -open, l, 0); g.quadraticCurveTo(0, open, -l, 0); g.fill();
        // fat and muscle layers in the walls of the wound
        g.strokeStyle = 'rgba(255,220,150,.55)'; g.lineWidth = .5; g.beginPath(); g.moveTo(-l * .75, -open * .5); g.quadraticCurveTo(0, -open * .95, l * .75, -open * .5); g.stroke();
        g.strokeStyle = 'rgba(200,40,60,.8)'; g.lineWidth = .6; g.beginPath(); g.moveTo(-l * .6, open * .4); g.quadraticCurveTo(0, open * .8, l * .6, open * .4); g.stroke();
        if (ch) { g.strokeStyle = '#efe6d0'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l * .35, 0); g.lineTo(l * .35, (R() - .5) * .6); g.stroke(); g.fillStyle = '#efe6d0'; g.beginPath(); g.arc(l * .1, -.4, .6, 0, TAU); g.fill(); }
        // jagged skin flaps at the ends
        g.fillStyle = mix('#a82034', '#4a0810', old2); for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * l, 0); g.lineTo(sx * (l + 2.2), -1.2 + R()); g.lineTo(sx * (l + 1), 1.1); g.fill(); }
        break;
      }
    }
    g.restore();
  }
  g.restore();
};

// unarmed hits land where the move aims: jabs alternate face/gut, crosses and uppercuts find the jaw, kicks the gut, sweeps the legs
const _hitLocMel = hitLoc;
hitLoc = function (p, o) {
  const at = o && o.attacker, mv = at && !(at.weapon && at.weapon.kind === 'melee') && at.mv, J = p.joints;
  if (mv && J && !(o.path && o.path.length)) {
    const k = mv.k, on = (bi, t) => { const [a, b] = BONES[bi]; return { bone: bi, t, x: bi === 0 ? J[0].x : J[a].x + (J[b].x - J[a].x) * t, y: bi === 0 ? J[0].y : J[a].y + (J[b].y - J[a].y) * t }; };
    if (k === 'upper' || k === 'cross' || (k === 'jab' && mv.tgt === 'head')) return on(0, .5);
    if (k === 'jab' && mv.tgt === 'body') return on(1, .3 + Math.random() * .45);
    if (k === 'kick') return p.grounded ? on(1, .55 + Math.random() * .4) : on(Math.random() < .5 ? 1 : 0, .6);
    if (k === 'sweep') return on(Math.random() < .5 ? 7 : 9, .5 + Math.random() * .4);
  }
  return _hitLocMel(p, o);
};
