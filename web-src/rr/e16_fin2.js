
// ================================================================
//  v14: six more finisher cutscenes (the Roblox version has the same six, timed the same):
//  Decapitated, Executed, Impaled, Disarmed, Neck Snap, Eviscerated.
// ================================================================
function stumpAt(g, x, y, s = 1) { g.fillStyle = '#8a0d18'; g.beginPath(); g.arc(x, y, 4.6 * s, 0, TAU); g.fill(); g.fillStyle = '#3a0308'; g.beginPath(); g.arc(x, y, 2.4 * s, 0, TAU); g.fill(); g.fillStyle = '#eadfcf'; g.beginPath(); g.arc(x, y, 1.4 * s, 0, TAU); g.fill(); }
function holeAt(g, h) { g.fillStyle = '#5e0710'; g.beginPath(); g.arc(h.x, h.y, 4.6, 0, TAU); g.fill(); g.fillStyle = '#9c101c'; for (let j = 0; j < 6; j++) { const an = j * 1.05; g.beginPath(); g.arc(h.x + Math.cos(an) * 4.2, h.y + Math.sin(an) * 4.2, 1.5, 0, TAU); g.fill(); } g.fillStyle = '#1a0204'; g.beginPath(); g.arc(h.x, h.y, 2.4, 0, TAU); g.fill(); }
function limbSeg(g, ax, ay, bx, by, col) { g.lineCap = 'round'; g.strokeStyle = 'rgba(8,8,16,.92)'; g.lineWidth = 8; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.strokeStyle = col; g.lineWidth = 5.8; g.stroke(); }
const onSpine = (V, k) => ({ x: V[1].x + (V[2].x - V[1].x) * k, y: V[1].y + (V[2].y - V[1].y) * k });
// a sagging rope of points from A to B (guts), never below the floor
function ropePts(A, B, len, n, floor) {
  const d = Math.hypot(B.x - A.x, B.y - A.y), sag = Math.max(3, (len - d) * .5), out = [];
  for (let i = 0; i <= n; i++) { const u = i / n; out.push({ x: lrp(A.x, B.x, u), y: Math.min(floor, lrp(A.y, B.y, u) + Math.sin(u * Math.PI) * sag) }); }
  return out;
}
// eased keyframes: [[t, value], ...]
function keyAt(K, t) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i], s = ez((t - a[0]) / (b[0] - a[0])); return Array.isArray(a[1]) ? [lrp(a[1][0], b[1][0], s), lrp(a[1][1], b[1][1], s)] : lrp(a[1], b[1], s); }
  return K[K.length - 1][1];
}
function bladeSwoosh(g, K, f, a0) { const n = { x: K.J[1].x, y: K.J[1].y + 3 }, A0 = aW(f, a0), A1 = K.a; g.save(); g.strokeStyle = 'rgba(230,236,244,.5)'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.arc(n.x, n.y, 60, Math.min(A0, A1), Math.max(A0, A1)); g.stroke(); g.restore(); }

// 7. DECAPITATED --------------------------------------------------
CMOVES.decap = {
  off: 44, dur: 4.0, conv: 2.6, remains: 1,
  vPose(c, t) {
    let J = pz(vDazed(c, Math.min(t, 1.0)));
    if (t > 1.0) J = rotJ(J, c.x, c.y, c.f * 1.45 * ez(sg(t, 1.9, 2.6)));   // stands a moment, then topples away
    return J;
  },
  headAt(c, t) {   // the head flies off, lands and rolls a little
    const V = pz(vDazed(c, 1.0)), x0 = V[0].x, y0 = V[0].y, T = Math.max(0, t - 1.0);
    if (c.hgy === undefined) { const gb = groundBelow(x0 + c.f * 95, y0, 700); c.hgy = gb ? gb.y : c.y + 600; }
    const gy = c.hgy - 10, vx = c.f * 70, vy = -300, gr = 1100;
    const tl = (-vy + Math.sqrt(vy * vy + 2 * gr * Math.max(0, gy - y0))) / gr;
    if (T < tl) return { x: x0 + vx * T, y: y0 + vy * T + .5 * gr * T * T, a: c.f * T * 13, landed: false };
    const r = Math.min(T - tl, .5), roll = c.f * 70 * (r - r * r);
    return { x: x0 + vx * tl + roll, y: gy, a: c.f * (tl * 13 + Math.abs(roll) / 10.6), landed: true };
  },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), n = neckOf(o);
    const wind = ez(sg(t, .45, .9)), sl = ez(sg(t, .9, 1.0)), rec = ez(sg(t, 1.6, 2.3));
    let hand = [lrp(n.x + 4 * f, n.x - 14 * f, wind), lrp(n.y + 22, n.y - 16, wind)], a = lrp(.9, -2.9, wind);
    if (sl > 0) { hand = [lrp(n.x - 14 * f, n.x + 24 * f, sl), lrp(n.y - 16, n.y - 2, sl)]; a = lrp(-2.9, -.05, sl); o.lean = 3 * sl; }
    if (rec > 0) { hand = [lrp(n.x + 24 * f, n.x + 6 * f, rec), lrp(n.y - 2, n.y + 20, rec)]; a = lrp(-.05, 1.0, rec); o.lean = 3 * (1 - rec); }
    o.hF = hand; o.hB = [n.x - 4 * f, n.y + 22]; return { J: pz(o), a: aW(f, a) };
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f;
    if (t < this.conv) { const V = this.vPose(c, t); drawFig(g, V, v.color, vf, v.cos, v, t >= 1.0); if (t >= 1.0) stumpAt(g, V[1].x, V[1].y - 3); }
    if (t >= 1.0) { const h = this.headAt(c, t); drawCHead(g, h.x, h.y, h.a, v.color, v.cos, vf, 'full'); }
    const K = this.kPose(c, t); drawFig(g, K.J, k.color, c.f, k.cos, null); drawBlade(g, c, K.J[6].x, K.J[6].y, K.a);
    if (t > .9 && t < 1.06) bladeSwoosh(g, K, c.f, -2.9);
  },
  remains(g, c) { const v = G.players[c.v], h = this.headAt(c, 9); drawCHead(g, h.x, h.y, h.a, v.color, v.cos, -c.f, 'full'); },
  fx(c, t, dt) {
    if (t > 1.0 && t < this.conv) { const V = this.vPose(c, t), a = Math.atan2(V[1].y - V[2].y, V[1].x - V[2].x), p = Math.pow(.5 + .5 * Math.sin(t * 12), 2); stream(V[1].x, V[1].y - 3, a, .3, 150 * p * (1 - sg(t, 1.0, 2.6)) + 12, 250, 650, dt); }
    if (t > 1.0 && t < 3.2) { const h = this.headAt(c, t); stream(h.x, h.y + 8, Math.PI / 2, .6, 25, 20, 90, dt); }
  },
  ev: [
    [.95, (c, H) => { const V = pz(vDazed(c, .95)); gush(V[1].x, V[1].y - 4, c.f > 0 ? 0 : Math.PI, .3, 26, 300, 800, 2.2); if (H) { snd('slash'); addShake(16); G.flash = .25; G.flashCol = '#ffffff'; } }],
    [1.05, (c, H) => { const V = pz(vDazed(c, 1.0)); gush(V[1].x, V[1].y - 4, -Math.PI / 2, .8, 40, 250, 700); mistAt(V[1].x, V[1].y - 6, 3, 8); if (H) { snd('die'); G.finBanner = { text: 'DECAPITATED', col: '#ff3b3b', t: 0 }; } }],
    [2.06, (c, H) => { const h = CMOVES.decap.headAt(c, 2.06); if (H) { snd('hurt'); addShake(6); addDecal(h.x, c.hgy + 1, 12, BLOOD, .92, 0, 1.2); } }],
    [2.6, (c, H) => { if (!H) return; cineRag(c, CMOVES.decap.vPose(c, 2.6), 0, r => { r.noHead = 1; }); }],
  ],
};

// 8. EXECUTED -----------------------------------------------------
CMOVES.exec = {
  off: 34, dur: 4.2, conv: 3.0,
  vPose(c, t) {
    const o = vKneel(c, t, ez(sg(t, .4, .85))), bow = ez(sg(t, 1.0, 1.5));
    o.head = [3 * bow, -12.6 + bow]; o.lean = (o.lean || 0) + 2 * bow;
    if (t > 2.2) o.lean -= 6 * (1 - sg(t, 2.2, 2.32));   // snapped back by the shot
    let J = pz(o);
    if (t > 2.25) J = rotJ(J, J[9].x, c.y - 1, c.f * 1.35 * ez(sg(t, 2.3, 2.95)));
    return J;
  },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), n = neckOf(o), rest = [n.x + 6 * f, n.y + 20];
    const V0 = this.vPose(c, Math.min(t, 2.19)), tgt = [V0[0].x - f * 15, V0[0].y + 1];
    const up = ez(sg(t, .9, 1.5));
    let hand = [lrp(rest[0], tgt[0], up), lrp(rest[1], tgt[1], up)];
    let a = lrp(.5, Math.atan2(V0[0].y - hand[1], (V0[0].x - hand[0]) * f), up);
    if (t > 1.5 && t < 2.2) hand[1] += Math.sin(t * 23) * .6;
    if (t > 2.2) {
      const kick = Math.max(0, 1 - (t - 2.2) * 6), away = ez(sg(t, 2.8, 3.4));
      a -= kick * .7; hand = [hand[0] - f * kick * 3, hand[1] - kick * 4];
      hand = [lrp(hand[0], rest[0], away), lrp(hand[1], rest[1], away)]; a = lrp(a, .5, away);
    }
    o.hF = hand; o.hB = [n.x - 4 * f, n.y + 22]; return { J: pz(o), a: aW(f, a) };
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f, V = this.vPose(c, t);
    if (t < this.conv) { drawFig(g, V, v.color, vf, v.cos, v, t >= 2.2); if (t >= 2.2) drawCHead(g, V[0].x, V[0].y, headFrame(V[0].x, V[0].y, V[1].x, V[1].y), v.color, null, vf, 'top'); }
    const K = this.kPose(c, t); drawFig(g, K.J, k.color, c.f, k.cos, null); drawGun(g, c, K.J[6].x, K.J[6].y, K.a);
    if (t > 2.2 && t < 2.27) { const mx = K.J[6].x + Math.cos(K.a) * 22, my = K.J[6].y + Math.sin(K.a) * 22; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,220,140,.9)'; g.beginPath(); g.arc(mx, my, 9, 0, TAU); g.fill(); g.restore(); }
  },
  fx(c, t, dt) {
    if (t > 2.2 && t < this.conv) { const V = this.vPose(c, t), a = Math.atan2(V[0].y - V[1].y, V[0].x - V[1].x); stream(V[0].x, V[0].y, a, .4, 90 * (1 - sg(t, 2.2, 3.0)) + 10, 120, 420, dt); }
  },
  ev: [
    [1.55, (c, H) => { if (H) snd('ui'); }],
    [2.2, (c, H) => { const V = CMOVES.exec.vPose(c, 2.19), x = V[0].x, y = V[0].y, back = c.f > 0 ? 0 : Math.PI; gush(x, y, back, .45, 60, 300, 900); chunks(x, y, 18, back, .8, BRAIN); mistAt(x + c.f * 10, y, 4, 9); if (H) { snd('shot', 1.4); snd('boom', .5); addShake(28); G.flash = .5; G.flashCol = '#ffe0b0'; G.finBanner = { text: 'EXECUTED', col: '#ff3b3b', t: 0 }; addDecal(c.x + c.f * 40, c.y + 1, 18, BLOOD, .92, 0, 1.4); } }],
    [3.0, (c, H) => { if (!H) return; cineRag(c, CMOVES.exec.vPose(c, 3.0), 0, r => { r.noHead = 1; }); }],
  ],
};

// 9. IMPALED ------------------------------------------------------
CMOVES.impale = {
  off: 40, dur: 4.4, conv: 3.1,
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), n = neckOf(o);
    const back = ez(sg(t, .45, .85)), th = ez(sg(t, .85, .95)), lift = ez(sg(t, 1.4, 2.3)), fl = ez(sg(t, 2.85, 3.1)), rec = ez(sg(t, 3.4, 4.0));
    let hand = [n.x + 4 * f, n.y + 22], a = .9;
    if (back > 0) { hand = [lrp(hand[0], n.x - 10 * f, back), lrp(hand[1], n.y + 16, back)]; a = lrp(.9, 0, back); }
    if (th > 0) { hand = [lrp(n.x - 10 * f, n.x + 18 * f, th), n.y + 16]; a = 0; o.lean = 5 * th; }
    if (lift > 0) { hand = [lrp(n.x + 18 * f, n.x + 12 * f, lift), lrp(n.y + 16, n.y - 8, lift)]; a = lrp(0, -.9, lift); o.lean = 5 - 8 * lift; }
    if (t > 2.3 && t < 2.85) hand[1] += Math.sin(t * 9) * 1.2;
    if (fl > 0) { hand = [lrp(n.x + 12 * f, n.x + 22 * f, fl), lrp(n.y - 8, n.y + 6, fl)]; a = lrp(-.9, .5, fl); o.lean = -3 + 6 * fl; }
    if (rec > 0) { hand = [lrp(n.x + 22 * f, n.x + 6 * f, rec), lrp(n.y + 6, n.y + 20, rec)]; a = lrp(.5, 1.0, rec); o.lean = 3 * (1 - rec); }
    o.hF = hand; o.hB = [n.x - 4 * f, n.y + 22]; return { J: pz(o), a: aW(f, a) };
  },
  vPose(c, t) {
    const o = vDazed(c, t), hit = sg(t, .9, 1.0);
    o.lean = (o.lean || 0) + 4 * hit; o.head = [2 * hit, -12.4 + hit];
    const S = pz(o); if (t < 1.4) return S;
    // carried on the blade: the body hangs from the chest, which sits on the blade
    const vf = o.f, hy = o.y - 37;
    const hang = Object.assign({}, o, { lean: 2, head: [4, -11], hB: [o.x - vf * 2, hy + 4], hF: [o.x + vf * 3, hy + 6], fB: [o.x - vf * 3, o.y + 2], fF: [o.x + vf * 4, o.y + 1] });
    const J = pz(hang), ch = onSpine(J, .33), K = this.kPose(c, t), P = { x: K.J[6].x + Math.cos(K.a) * 30, y: K.J[6].y + Math.sin(K.a) * 30 };
    const sway = Math.sin(t * 4) * .12 + c.f * .6 * ez(sg(t, 2.85, 3.1));
    const Hn = rotJ(J.map(q => ({ x: q.x - ch.x + P.x, y: q.y - ch.y + P.y })), P.x, P.y, sway);
    return lerpJ(S, Hn, ez(sg(t, 1.4, 1.7)));
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f, K = this.kPose(c, t);
    drawFig(g, K.J, k.color, c.f, k.cos, null);
    if (t < this.conv) { const V = this.vPose(c, t); drawFig(g, V, v.color, vf, v.cos, v); if (t > .93) holeAt(g, onSpine(V, .33)); }
    drawBlade(g, c, K.J[6].x, K.J[6].y, K.a);
  },
  fx(c, t, dt) {
    if (t > .95 && t < this.conv) {
      const V = this.vPose(c, t), h = onSpine(V, .33), K = this.kPose(c, t);
      stream(h.x, h.y, Math.PI / 2, .5, 45, 20, 90, dt);
      if (t > 1.5) stream(K.J[6].x + Math.cos(K.a) * 50, K.J[6].y + Math.sin(K.a) * 50, Math.PI / 2, .3, 20, 10, 50, dt);
    }
  },
  ev: [
    [.93, (c, H) => { const h = onSpine(CMOVES.impale.vPose(c, .93), .33); gush(h.x + c.f * 10, h.y, c.f > 0 ? 0 : Math.PI, .35, 40, 300, 800); mistAt(h.x + c.f * 14, h.y, 3, 8); if (H) { snd('slash'); snd('punch'); addShake(18); G.flash = .3; G.flashCol = '#a0101c'; } }],
    [1.5, (c, H) => { if (H) { snd('die'); G.finBanner = { text: 'IMPALED', col: '#ff3b3b', t: 0 }; } }],
    [2.3, (c, H) => { const h = onSpine(CMOVES.impale.vPose(c, 2.3), .33); if (H) { addShake(8); addDecal(h.x, c.y + 1, 14, BLOOD, .92, 0, 1.2); } }],
    [3.1, (c, H) => { if (!H) return; cineRag(c, CMOVES.impale.vPose(c, 3.1), 10, r => { r.hole = 1; for (const q of r.pts) { q.px = q.x - c.f * 320 * STEP; q.py = q.y + 160 * STEP; } }); }],
  ],
};

// 10. DISARMED ----------------------------------------------------
// keyframes after the rip: the arm's angle (facing frame) and the fist's offset from the killer's neck
const ARM_A = [[1.3, 0], [1.75, -2.4], [1.95, -.5], [2.2, .4], [2.4, -2.4], [2.55, .25], [2.9, 1.5]];
const ARM_H = [[1.3, [18, 10]], [1.75, [-8, -26]], [1.95, [14, -2]], [2.2, [10, 6]], [2.4, [-8, -26]], [2.55, [16, 10]], [2.9, [10, 18]]];
CMOVES.armrip = {
  off: 26, dur: 4.4, conv: 3.4,
  vPose(c, t) {
    const o = vDazed(c, t), vf = -c.f, n = neckOf(o);
    const reach = ez(sg(t, .55, .9)), pull = ez(sg(t, .9, 1.3)), h1 = sg(t, 1.9, 2.0) * (1 - sg(t, 2.0, 2.4)), kneel = ez(sg(t, 2.0, 2.4));
    if (t < 1.3) { o.hF = [lrp(n.x + vf * 4, n.x + vf * 20, reach) + vf * 4 * pull, lrp(n.y + 25, n.y + 10, reach)]; o.lean = (o.lean || 0) + 4 * pull; }
    if (kneel > 0) { const k = vKneel(c, t, kneel); o.crouch = k.crouch; o.fB = k.fB; o.fF = k.fF; }
    o.head = [-4 * h1, -12.6 + 2 * h1]; o.lean = (o.lean || 0) - 5 * h1;
    let J = pz(o);
    if (t >= 1.3) { J[5] = { x: J[1].x, y: J[1].y + 3 }; J[6] = { x: J[1].x + .5, y: J[1].y + 3.5 }; }
    if (t > 2.55) J = rotJ(J, J[9].x, c.y - 1, c.f * 1.4 * ez(sg(t, 2.55, 3.2)));
    return J;
  },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), n = neckOf(o);
    let hand;
    if (t < 1.3) { const V = this.vPose(c, t), r = ez(sg(t, .55, .9)); hand = [lrp(n.x + 4 * f, V[6].x, r), lrp(n.y + 22, V[6].y, r)]; o.lean = -5 * ez(sg(t, .9, 1.3)); }
    else if (t < 2.9) { const d = keyAt(ARM_H, t); hand = [n.x + d[0] * f, n.y + d[1]]; }
    else { const s = ez(sg(t, 2.9, 3.3)); hand = [n.x + lrp(10, 4, s) * f, n.y + lrp(18, 22, s)]; }
    o.hF = hand; o.hB = [n.x - 6 * f, n.y + 20]; return pz(o);
  },
  armAt(c, t) {   // the torn arm: wrist (in the fist until dropped), elbow, shoulder
    const f = c.f;
    if (t < 2.9) { const K = this.kPose(c, t), a = aW(f, keyAt(ARM_A, t)), w = { x: K[6].x, y: K[6].y }; return { w, e: { x: w.x + Math.cos(a) * 13, y: w.y + Math.sin(a) * 13 }, s: { x: w.x + Math.cos(a) * 26, y: w.y + Math.sin(a) * 26 } }; }
    const A0 = this.armAt(c, 2.899), s = ez(sg(t, 2.9, 3.25)), lie = { x: A0.w.x, y: c.y - 3 }, a = lrp(aW(f, 1.5), aW(f, .05), s);
    const w = { x: lie.x, y: lrp(A0.w.y, lie.y, s) };
    return { w, e: { x: w.x + Math.cos(a) * 13, y: Math.min(c.y - 3, w.y + Math.sin(a) * 13) }, s: { x: w.x + Math.cos(a) * 26, y: Math.min(c.y - 3, w.y + Math.sin(a) * 26) } };
  },
  drawArm(g, c, t, col) {
    if (t < 1.3) return; const A = this.armAt(c, t);
    limbSeg(g, A.w.x, A.w.y, A.e.x, A.e.y, col); limbSeg(g, A.e.x, A.e.y, A.s.x, A.s.y, col); stumpAt(g, A.s.x, A.s.y, .8);
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f;
    if (t < this.conv) { const V = this.vPose(c, t); drawFig(g, V, v.color, vf, v.cos, v); if (t >= 1.3) stumpAt(g, V[1].x, V[1].y + 3, .9); }
    if (t < this.conv) this.drawArm(g, c, t, v.color);
    drawFig(g, this.kPose(c, t), k.color, c.f, k.cos, null);
  },
  fx(c, t, dt) {
    if (t > 1.3 && t < this.conv) { const V = this.vPose(c, t); stream(V[1].x, V[1].y + 3, c.f > 0 ? Math.PI : 0, .6, 70 * (1 - sg(t, 1.3, 3.4)) + 8, 80, 300, dt); }
    if (t > 1.3 && t < 3.6) { const A = this.armAt(c, t); stream(A.s.x, A.s.y, Math.PI / 2, .5, 22, 20, 80, dt); }
  },
  ev: [
    [.9, (c, H) => { if (H) { snd('punch'); addShake(6); } }],
    [1.3, (c, H) => { const V = CMOVES.armrip.vPose(c, 1.3), x = V[1].x, y = V[1].y + 3; gush(x, y, c.f > 0 ? Math.PI : 0, .6, 40, 200, 700); mistAt(x, y, 3, 8); if (H) { snd('smash'); snd('die'); addShake(22); G.flash = .35; G.flashCol = '#a0101c'; G.finBanner = { text: 'DISARMED', col: '#ff3b3b', t: 0 }; addDecal(c.x - c.f * 10, c.y + 1, 14, BLOOD, .92, 0, 1.2); } }],
    [1.95, (c, H) => { const V = CMOVES.armrip.vPose(c, 1.95); gush(V[0].x, V[0].y, c.f > 0 ? 0 : Math.PI, .6, 20, 200, 500); if (H) { snd('punch'); addShake(14); } }],
    [2.55, (c, H) => { const V = CMOVES.armrip.vPose(c, 2.55); gush(V[0].x, V[0].y, -Math.PI / 2, .9, 26, 200, 600); chunks(V[0].x, V[0].y, 6, -Math.PI / 2, 1.2, ['#8a0d18', '#5e0a12', '#c8323e']); if (H) { snd('smash'); addShake(20); } }],
    [3.25, (c, H) => { if (H) snd('hurt'); }],
    [3.4, (c, H) => { if (!H) return; const A = CMOVES.armrip.armAt(c, 3.4); cineRag(c, CMOVES.armrip.vPose(c, 3.4), 4, r => { const P = r.pts, at = [A.s, A.e, A.e, A.w]; for (let i = 0; i < 4; i++) { const q = P[8 + i]; q.x = q.px = at[i].x; q.y = q.py = at[i].y; } }); }],
  ],
};

// 11. NECK SNAP ---------------------------------------------------
CMOVES.snap = {
  off: 22, dur: 3.6, conv: 2.5,
  vPose(c, t) {
    const o = vDazed(c, t), lift = ez(sg(t, .6, 1.0)), limp = ez(sg(t, 1.5, 2.1)) * (1 - ez(sg(t, 2.0, 2.4)));
    o.head = [1 - 2 * lift, -12.6 - 1.5 * lift]; o.lean = (o.lean || 0) + 2 * lift;
    if (t > 1.32) o.head = [-1, -12 + 2 * ez(sg(t, 1.32, 1.6))];
    if (limp > 0) { const k = vKneel(c, t, limp); o.crouch = k.crouch; o.fB = k.fB; o.fF = k.fF; const hy = o.y - 37 + k.crouch; o.hB = [o.x - o.f * 2, hy + 8]; o.hF = [o.x + o.f * 2, hy + 10]; }
    let J = pz(o);
    if (t > 2.0) J = rotJ(J, c.x, c.y - 1, c.f * 1.4 * ez(sg(t, 2.0, 2.5)));   // crumples away
    return J;
  },
  headAng(c, t, V) { return headFrame(V[0].x, V[0].y, V[1].x, V[1].y) + -c.f * ez(sg(t, 1.2, 1.32)) * .9; },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t); o.x -= f * 10 * ez(sg(t, 1.8, 2.3));
    const n = neckOf(o), V = this.vPose(c, Math.min(t, 1.7)), H = V[0];
    const grab = ez(sg(t, .5, .85)), tw = ez(sg(t, 1.2, 1.32)), let_ = ez(sg(t, 1.7, 2.2));
    let hB = [lrp(n.x - 4 * f, H.x - f * 9, grab), lrp(n.y + 22, H.y + 3, grab)], hF = [lrp(n.x + 4 * f, H.x + f * 2, grab), lrp(n.y + 22, H.y - 9, grab)];
    if (tw > 0) { hF[1] += 10 * tw; hB[1] -= 8 * tw; }
    if (let_ > 0) { hB = [lrp(hB[0], n.x - 4 * f, let_), lrp(hB[1], n.y + 22, let_)]; hF = [lrp(hF[0], n.x + 4 * f, let_), lrp(hF[1], n.y + 22, let_)]; }
    o.hB = hB; o.hF = hF; o.lean = 2 * grab - 2 * let_; return pz(o);
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k];
    if (t < this.conv) { const V = this.vPose(c, t); drawFig(g, V, v.color, -c.f, v.cos, v, true); drawCHead(g, V[0].x, V[0].y, this.headAng(c, t, V), v.color, v.cos, t >= 1.26 ? c.f : -c.f, 'full'); }
    drawFig(g, this.kPose(c, t), k.color, c.f, k.cos, null);
  },
  fx(c, t, dt) { if (t > 1.3 && t < this.conv) { const V = this.vPose(c, t); stream(V[0].x, V[0].y + 6, Math.PI / 2, .3, 10, 10, 40, dt); } },
  ev: [
    [.85, (c, H) => { if (H) snd('hurt'); }],
    [1.26, (c, H) => { const V = CMOVES.snap.vPose(c, 1.26); gush(V[0].x, V[0].y + 8, Math.PI / 2, .5, 6, 40, 120); if (H) { snd('crush'); snd('punch'); addShake(20); G.flash = .2; G.flashCol = '#ffffff'; G.finBanner = { text: 'NECK SNAP', col: '#ff3b3b', t: 0 }; } }],
    [2.5, (c, H) => { if (!H) return; cineRag(c, CMOVES.snap.vPose(c, 2.5), 10, null); }],
  ],
};

// 12. EVISCERATED -------------------------------------------------
CMOVES.gut = {
  off: 26, dur: 4.4, conv: 3.3, remains: 1,
  vPose(c, t) {
    const o = vDazed(c, t), hit = ez(sg(t, .85, 1.0)), knees = ez(sg(t, 2.0, 2.5)) * (1 - ez(sg(t, 2.6, 3.0)));
    o.lean = (o.lean || 0) + 7 * hit; o.head = [3 * hit, -12 + hit];
    if (knees > 0) { const k = vKneel(c, t, knees); o.crouch = k.crouch; o.fB = k.fB; o.fF = k.fF; }
    const n = neckOf(o), hy = o.y - 37 + (o.crouch || 0);
    o.hB = [lrp(n.x - 3 * o.f, o.x + o.f * 6, hit), lrp(n.y + 25, hy - 4, hit)]; o.hF = [lrp(n.x + 4 * o.f, o.x + o.f * 8, hit), lrp(n.y + 25, hy - 2, hit)];   // clutching the belly
    let J = pz(o);
    if (t > 2.6) J = rotJ(J, c.x, c.y - 1, c.f * 1.45 * ez(sg(t, 2.6, 3.25)));   // topples back
    return J;
  },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t); o.x -= f * 18 * ez(sg(t, 2.0, 2.6));
    const n = neckOf(o), B = onSpine(this.vPose(c, Math.min(t, 1.4)), .72);
    const back = ez(sg(t, .55, .85)), pun = ez(sg(t, .85, .95)), out = ez(sg(t, 1.4, 2.6)), drop = ez(sg(t, 2.9, 3.2));
    let hand = [n.x + 4 * f, n.y + 22];
    if (back > 0) hand = [lrp(hand[0], n.x - 10 * f, back), lrp(hand[1], n.y + 18, back)];
    if (pun > 0) { hand = [lrp(n.x - 10 * f, B.x + 2 * f, pun), lrp(n.y + 18, B.y, pun)]; o.lean = 4 * pun; }
    if (t > .95 && t < 1.4) hand = [B.x + 2 * f + Math.sin(t * 30) * 1.5, B.y];
    if (out > 0) { hand = [lrp(B.x, n.x + 6 * f, out), lrp(B.y, n.y + 6, out) - Math.sin(out * Math.PI) * 14]; o.lean = 4 - 9 * out; }
    if (drop > 0) hand = [lrp(hand[0], n.x + 4 * f, drop), lrp(hand[1], n.y + 22, drop)];
    o.hF = hand; o.hB = [n.x - 4 * f, n.y + 22]; return pz(o);
  },
  rope(c, t) {
    const A = onSpine(this.vPose(c, Math.min(t, this.conv)), .72); let B;
    if (t < 2.9) { const K = this.kPose(c, t); B = { x: K[6].x, y: K[6].y + 2 }; }
    else { const K0 = this.kPose(c, 2.9); B = { x: K0[6].x, y: lrp(K0[6].y + 2, c.y - 3, ez(sg(t, 2.9, 3.2))) }; }
    return ropePts(A, B, 80, 12, c.y - 3);
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k];
    if (t < this.conv) { const V = this.vPose(c, t); drawFig(g, V, v.color, -c.f, v.cos, v); if (t > .93) holeAt(g, onSpine(V, .72)); }
    drawFig(g, this.kPose(c, t), k.color, c.f, k.cos, null);
    if (t > 1.4) drawGutsChain(g, this.rope(c, t), 0);
  },
  remains(g, c) { drawGutsChain(g, this.rope(c, 9), 0); },
  fx(c, t, dt) {
    if (t > .95 && t < this.conv) { const b = onSpine(this.vPose(c, t), .72); stream(b.x, b.y, Math.PI / 2, .5, 50 * (1 - sg(t, .95, 3.3)) + 8, 30, 150, dt); }
    if (t > 1.4 && t < 3.6 && Math.random() < dt * 25) { const P = this.rope(c, t), q = pick(P); bloodDrop(q.x, q.y, rand(-15, 15), 0, rand(1.2, 2.2)); }
  },
  ev: [
    [.93, (c, H) => { const b = onSpine(CMOVES.gut.vPose(c, .93), .72); gush(b.x, b.y, c.f > 0 ? 0 : Math.PI, .5, 30, 200, 600); if (H) { snd('punch'); addShake(16); G.flash = .25; G.flashCol = '#a0101c'; } }],
    [1.45, (c, H) => { const b = onSpine(CMOVES.gut.vPose(c, 1.45), .72); gush(b.x, b.y, c.f > 0 ? Math.PI : 0, .6, 30, 150, 450); mistAt(b.x, b.y, 3, 8); if (H) { snd('die'); addShake(10); G.finBanner = { text: 'EVISCERATED', col: '#ff3b3b', t: 0 }; } }],
    [3.2, (c, H) => { const K0 = CMOVES.gut.kPose(c, 2.9); if (H) { snd('hurt'); addDecal(K0[6].x, c.y + 1, 14, BLOOD, .92, 0, 1.3); } }],
    [3.3, (c, H) => { if (!H) return; cineRag(c, CMOVES.gut.vPose(c, 3.3), 10, r => { r.hole = 1; }); }],
  ],
};

MOVE_IDS.push('decap', 'exec', 'impale', 'armrip', 'snap', 'gut');
FINISHERS.push(
  { n: 'Decapitate', p: 650, cine: 'decap', d: () => { } },
  { n: 'Execution', p: 700, cine: 'exec', d: () => { } },
  { n: 'Impale', p: 750, cine: 'impale', d: () => { } },
  { n: 'Arm Rip', p: 600, cine: 'armrip', d: () => { } },
  { n: 'Neck Snap', p: 300, cine: 'snap', d: () => { } },
  { n: 'Eviscerate', p: 800, cine: 'gut', d: () => { } },
);
