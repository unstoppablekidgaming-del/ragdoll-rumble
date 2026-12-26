
// ================================================================
//  MORE BLOOD: arterial spurts that pump from deep hits, heavier sprays and
//  floor splatter, bigger pools, wounded fighters bleeding harder the lower
//  they get, and a separate "Body chunks" switch for eyes / brain / bone bits.
// ================================================================
if (SET.chunks === undefined) SET.chunks = true;
const JETS = [];
const gx = () => SET.gore === 'extreme';
// a pumping jet anchored to a point on a fighter's bone (bone idx into BONES, t along it)
function bleedJet(pi, bone, t, ax, ay, life) {
  if (!gx()) return; const p = G.players[pi]; if (!p) return;
  JETS.push({ p, bone, t, ax, ay, life, age: 0, ph: Math.random(), rate: rand(.85, 1.25) });
  if (JETS.length > 24) JETS.shift();
}
function jetTick(dt) {
  if (!dt) return; const fx = SET.fx ? 1 : .5;
  for (let i = JETS.length - 1; i >= 0; i--) {
    const j = JETS[i]; j.age += dt; const p = j.p;
    if (j.age > j.life || !p || !p.joints || (!p.alive && j.age > .3)) { JETS.splice(i, 1); continue; }
    const J = p.joints, [a, b] = BONES[j.bone] || BONES[1], A = J[a], B = J[b]; if (!A || !B) continue;
    const x = j.bone === 0 ? J[0].x + (p.face || 1) * 5 : A.x + (B.x - A.x) * j.t, y = j.bone === 0 ? J[0].y + 4 : A.y + (B.y - A.y) * j.t;
    // heartbeat: strong squirt, then a weak dribble, fading as the pressure drops
    const beat = Math.pow(.5 + .5 * Math.sin((j.age * 2.3 * j.rate + j.ph) * TAU), 4), fade = 1 - j.age / j.life;
    let n = (10 + 110 * beat) * fade * fx * dt * 1.8;
    while (n > 0) {
      if (n >= 1 || Math.random() < n) {
        const s = (140 + 420 * beat) * (.4 + fade * .6), sp = rand(-.12, .12), ca = Math.cos(sp), sa = Math.sin(sp);
        const ux = j.ax * ca - j.ay * sa, uy = j.ax * sa + j.ay * ca;
        bloodDrop(x, y, ux * s + p.vx * .8, uy * s - 30 + p.vy * .5, rand(1.3, 2.6) * (.6 + beat * .6));
      }
      n -= 1;
    }
  }
}
// heavier hits: more spray, fine mist, floor splatter, and an artery when it's deep
const _bloodHitX = bloodHit;
bloodHit = function (p, dmg, kx, ky, hit) {
  _bloodHitX(p, dmg, kx, ky, hit);
  if (!gx() || !p || dmg < 3 || p.titan) return;
  const fx = SET.fx ? 1 : .5, x = hit ? hit.x : p.x, y = hit ? hit.y : p.y - 48, kl = Math.hypot(kx, ky), ux = kl ? kx / kl : -(p.face || 1), uy = kl ? ky / kl : 0;
  paint(x, y, ux * .8, uy * .8 - .4, '#8e0e1a', Math.round(clamp(dmg / 2.2, 3, 18) * fx));
  if (dmg >= 8) { const gb = groundBelow(x, y, 260); if (gb) { const k = 1 + Math.floor(dmg / 18); for (let i = 0; i < k; i++) addDecal(x + ux * rand(4, 60) + rand(-10, 10), gb.y + 1, rand(3, 7) + dmg * .06, Math.random() < .35 ? '#7a0c16' : BLOOD, .9, 0, 1); } }
  if (hit && (dmg >= 16 || Math.random() < dmg / 30)) {
    const pi = G.players.indexOf(p); if (pi >= 0) bleedJet(pi, hit.bone, hit.t, ux * .7 + rand(-.3, .3), uy * .5 - .5, clamp(.5 + dmg / 40, .6, 2.2));
  }
};
// pools under bodies spread wider
const _addPoolX = addPool;
addPool = function (x, y) { const d = _addPoolX(x, y); if (d && gx()) d.pool *= 1.7; return d; };
// the lower a fighter's health, the harder they bleed from their wounds
function bleedTick(dt) {
  if (!gx() || !dt || !G.map) return; const fx = SET.fx ? 1 : .5;
  for (const p of G.players) {
    if (!p.alive || p.titan || !p.wounds || !p.wounds.length || !p.joints) continue;
    const lost = 1 - p.hp / (p.maxhp || 100); if (lost < .2) continue;
    const J = p.joints, rate = (lost - .2) * 14 * fx;
    if (Math.random() < rate * dt) {
      const w = p.wounds[(Math.random() * p.wounds.length) | 0], A = J[w.a], B = J[w.b]; if (!A || !B) continue;
      bloodDrop(A.x + (B.x - A.x) * w.t + rand(-1.5, 1.5), A.y + (B.y - A.y) * w.t, p.vx * .3 + rand(-15, 15), rand(-10, 30), rand(1.4, 2.6));
    }
    // a trail of drips left behind while running
    if (p.grounded && Math.abs(p.vx) > 60 && Math.random() < lost * 3 * dt * fx) localOnly(() => addDecal(p.x + rand(-6, 6), p.y + 1, rand(1.5, 3.5), Math.random() < .5 ? '#7a0c16' : BLOOD, .85, 0, 1));
  }
}
// "Body chunks" setting: eyes, brains, bone and teeth flying out can be switched off on their own
const _eyesRawC = eyesRaw, _goreRawC = goreRaw;
eyesRaw = function () { if (SET.chunks === false) return; return _eyesRawC.apply(this, arguments); };
goreRaw = function () { if (SET.chunks === false) return; return _goreRawC.apply(this, arguments); };
