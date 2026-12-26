// ================================================================
//  PUNCHIER COMBAT: micro-hitstop, swing trails, parry / guard-break feedback,
//  bigger hit distortion, smoother recovery, smarter bots, end-screen rewards
// ================================================================

// ---------- parry + guard break effects (sent to online friends via netWrap) ----------
function parryFx(x, y, f) {
  ring(x, y, 70, '#ffffff', .28, 7); ring(x, y, 36, '#9fe8ff', .18, 4);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + rand(-.1, .1); part(x, y, Math.cos(a) * 520, Math.sin(a) * 520, .18, rand(2.4, 3.6), '#ffffff', 'spark', { add: true }); }
  sparks(x, y, f > 0 ? 0 : Math.PI, 1.6, 18, 300, 900, '#ffffff');
  light(x, y, 240, '#cfefff', .22, 1.2); addShake(7);
  G.flash = Math.max(G.flash || 0, .22); G.flashCol = '#e8f6ff';
  PFX.push({ k: 'parry', x, y, t: 0, life: .38, f });
}
function guardBreakFx(x, y, col) {
  debris(x, y, 16, '#bfe9ff', 5, 480); sparks(x, y, -Math.PI / 2, 3, 14, 200, 700, '#ff8a8a');
  ring(x, y, 80, '#ff4040', .35, 8); light(x, y, 260, '#ff5050', .3, 1.3); addShake(12);
  PFX.push({ k: 'gb', x, y, t: 0, life: .55, col: col || '#ff4040' });
}
const PFX = [];
function drawPunchFx(g) {
  for (let i = PFX.length - 1; i >= 0; i--) {
    const e = PFX[i]; if (e.t > e.life) { PFX.splice(i, 1); continue; }
    const k = e.t / e.life, a = 1 - k;
    g.save(); g.translate(e.x, e.y); g.globalCompositeOperation = 'lighter';
    if (e.k === 'parry') {   // a bright cross-flash star
      g.rotate(k * .6); g.fillStyle = 'rgba(255,255,255,' + a + ')';
      for (let j = 0; j < 4; j++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -3 * a - 1); g.lineTo(18 + 46 * Math.sqrt(k), 0); g.lineTo(0, 3 * a + 1); g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(160,230,255,' + a * .8 + ')'; g.lineWidth = 3 * a + .5; g.beginPath(); g.arc(0, 0, 14 + 60 * k, 0, TAU); g.stroke();
    } else {   // a cracked shield bursting
      g.strokeStyle = 'rgba(255,90,90,' + a + ')'; g.lineWidth = 3;
      const r = 24 + 30 * k;
      for (let j = 0; j < 7; j++) { const a0 = j / 7 * TAU + .3, a1 = a0 + TAU / 7 - .25; g.beginPath(); g.arc(Math.cos(a0 + .4) * 18 * k, Math.sin(a0 + .4) * 18 * k, r, a0, a1); g.stroke(); }
    }
    g.restore();
  }
}
function tickPunchFx(rdt) { for (const e of PFX) e.t += rdt; }

// ---------- per-hit hitstop + more body distortion ----------
const _hurtBase = Player.prototype.hurt;
Player.prototype.hurt = function (dmg, kx, ky, src, wname, o = {}) {
  const hp0 = this.hp, blk = this.blocking, guard0 = this.guard, at = o.attacker, atStun0 = at ? at.stun : 0, parryWin = this.blockT < .2;
  _hurtBase.call(this, dmg, kx, ky, src, wname, o);
  if (NET.role === 'client') return;
  // parried a melee hit
  if (blk && o.melee && at && parryWin && at.stun > atStun0 + .3) { at._parriedT = G.t; this._parryT = G.t; parryFx(this.x + this.face * 22, this.y - 50, this.face); slowmo(.35, .22); }
  const dealt = hp0 - this.hp;
  if (dealt > 1.5 && !o.burn && !this.titan) {
    const auto = src && src.weapon && src.weapon.auto && !o.melee;
    hitStop(auto ? .006 : clamp(.016 + dealt * .0011, .016, .075));
    // distortion: kick the struck body part and its neighbours hard, then let the body go floppy for a moment
    if (this.alive && this.pts) {
      const h = this._hit, bi = h ? h.bone : 2, P = this.pts, kl = Math.hypot(kx, ky) || 1, ux = kx / kl, uy = ky / kl;
      const pow = clamp(dealt * 9 + kl * .5, 90, 900) * (o.melee ? 1.35 : 1) * (SET.fx === false ? .6 : 1);
      const near = { 0: [0, 1], 1: [1, 0, 2], 2: [2, 1], 3: [3, 4, 1], 4: [4, 3], 5: [5, 6, 1], 6: [6, 5], 7: [7, 8, 2], 8: [8, 7], 9: [9, 10, 2], 10: [10, 9] }[bi] || [2];
      near.forEach((j, n) => { const q = P[j]; if (!q) return; const s = pow * (n === 0 ? 1 : .55) * STEP * 2.2; q.px -= ux * s + rand(-.35, .35) * s; q.py -= uy * s + rand(-.35, .35) * s; });
      // the rest of the body whips the other way a little (stretch and recoil)
      for (let j = 0; j < 11; j++) if (!near.includes(j) && P[j]) { const s = pow * .18 * STEP; P[j].px += ux * s; P[j].py += uy * s; }
      this.muscle = Math.min(this.muscle, clamp(.42 - dealt / 120, .08, .42));
      this.wobble = Math.min(1, (this.wobble || 0) + dealt / 40 + .25); this.wobDir = Math.sign(kx) || 1;
    }
  }
  // guard just broke from this hit
  if (blk && guard0 > 0 && this.guard <= 0 && this.alive) {
    this.guard = 0; if (!(this.guardBroken > 0)) { this.guardBroken = 1.1; Snd.shatter(); popText(this.x, this.y - 100, 'GUARD BREAK', '#ff6a6a', 18); }
    this.blocking = false; this.stun = Math.max(this.stun || 0, .45); guardBreakFx(this.x, this.y - 50, this.color); hitStop(.09);
  }
};
// guard break from holding block too long
const _updBase = Player.prototype.update;
Player.prototype.update = function (dt) {
  const gb0 = this.guardBroken, lim0 = this.limp, wasLedge = !!this.ledge;
  _updBase.call(this, dt);
  if (!this.alive) return;
  if (gb0 <= 0 && this.guardBroken > 1 && NET.role !== 'client') guardBreakFx(this.x, this.y - 50, this.color);
  // smoother recovery: muscles come back on a curve (fast at first when grounded), with a little get-up hop
  if (lim0 > 0 && this.limp <= 0) { this.muscle = Math.max(this.muscle, .18); if (this.grounded) { this.vy = Math.min(this.vy, -260); this.grounded = false; this.ground = null; this.landSquash = .7; dust(this.x, this.y, 4); } this.recT = .45; }
  if (this.recT > 0) { this.recT -= dt; this.muscle = Math.min(1, this.muscle + dt * (1.2 + this.muscle * 2.2)); }
  this.wobble = Math.max(0, (this.wobble || 0) - dt * 2.4);
  // smoother ledge grabs: ease into the hang spot instead of snapping
  if (this.ledge && !wasLedge) { this.ledge.sx = this._lgx; this.ledge.sy = this._lgy; }
  if (this.ledge && this.ledge.sx !== undefined && this.ledge.t < .1) { const k = 1 - Math.pow(1 - this.ledge.t / .1, 3); this._ledgeEase = { x: lerp(this.ledge.sx, this.x, k), y: lerp(this.ledge.sy, this.y, k) }; } else this._ledgeEase = null;
  this._lgx = this.x; this._lgy = this.y;
  // smoother mantle: after climbing up, briefly carry momentum forward instead of a hard pop
  if (wasLedge && !this.ledge && this.vy <= -300) { this.mantle = .14; }
  if (this.mantle > 0) { this.mantle -= dt; this.vx += this.face * 900 * dt; this.landSquash = Math.max(this.landSquash, .35); }
};
// draw the eased ledge position (only visual)
const _drawPlayerBase = drawPlayer;
drawPlayer = function (g, p) {
  swingTrail(g, p);
  const e = p._ledgeEase;
  if (e && p.alive) { const ox = p.x, oy = p.y; g.save(); g.translate(e.x - ox, e.y - oy); _drawPlayerBase(g, p); g.restore(); return; }
  _drawPlayerBase(g, p); drawGuardFx(g, p);
};

// ---------- melee + punch trails (render side, so they show online too) ----------
function swingTrail(g, p) {
  if (!SET.fx && SET.fx !== undefined) return;
  const T = p._trl || (p._trl = { pts: [], last: 0 });
  const J = p.joints; if (!J || !p.alive) { T.pts.length = 0; return; }
  const w = p.weapon, sw = w && w.kind === 'melee' && p.swingT > 0, pn = !w && (p.punchT > 0 || p.mv);
  let a = null, b = null, col = p.color, wide = 4;
  if (sw && p.bladeSeg) { const s = p.bladeSeg(); a = { x: s.tx, y: s.ty }; b = { x: s.hx + (s.tx - s.hx) * .35, y: s.hy + (s.ty - s.hy) * .35 }; col = w.glow || '#ffffff'; wide = 0; }
  else if (pn) {
    const k = p.mv && p.mv.k, feet = k === 'sweep' || k === 'dive' || k === 'fly' || k === 'wallkick';
    const i = feet ? (p.face > 0 ? 8 : 10) : (p.punchHand ? 6 : 4), q = J[i]; if (q) { a = { x: q.x, y: q.y }; b = null; }
  }
  const now = G.t;
  if (a) T.pts.push({ ax: a.x, ay: a.y, bx: b ? b.x : a.x, by: b ? b.y : a.y, t: now, blade: !!b });
  while (T.pts.length && (now - T.pts[0].t > .15 || T.pts.length > 14)) T.pts.shift();
  if (!a && T.pts.length && now - T.pts[T.pts.length - 1].t > .15) T.pts.length = 0;
  const P = T.pts; if (P.length < 3) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  if (P[P.length - 1].blade) {   // a ribbon between blade tip and mid-blade
    for (let i = 1; i < P.length; i++) {
      const A = P[i - 1], B = P[i], al = i / P.length * .5;
      g.fillStyle = hexA(col, al); g.beginPath(); g.moveTo(A.ax, A.ay); g.lineTo(B.ax, B.ay); g.lineTo(B.bx, B.by); g.lineTo(A.bx, A.by); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(P[0].ax, P[0].ay); for (const q of P) g.lineTo(q.ax, q.ay); g.stroke();
  } else {   // a tapered streak behind the fist or foot
    for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i], k = i / P.length; g.strokeStyle = hexA(col, .55 * k); g.lineWidth = 1 + wide * k * 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(A.ax, A.ay); g.lineTo(B.ax, B.ay); g.stroke(); }
    const L = P[P.length - 1]; g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(L.ax, L.ay, 4.5, 0, TAU); g.fill();
  }
  g.restore();
}
// guard state above the head: a shield arc while blocking, dizzy stars while guard-broken
function drawGuardFx(g, p) {
  if (!p.alive || p.titan || (typeof cineHidesPlayer === 'function' && cineHidesPlayer(p))) return;
  const hx = p.joints[0].x, hy = p.joints[0].y;
  if (p.blocking) {
    const fresh = p.blockT < .2, cx = p.x + p.face * 20, cy = p.y - 50;
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = fresh ? 'rgba(255,255,255,.85)' : 'rgba(140,210,255,' + (.25 + .45 * p.guard) + ')'; g.lineWidth = fresh ? 3.5 : 2.4;
    const a0 = p.face > 0 ? -1 : Math.PI - 1; g.beginPath(); g.arc(p.x, cy, 30, a0, a0 + 2); g.stroke();
    if (fresh) { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, 22, 0, TAU); g.fill(); }
    g.restore();
  }
  if (p.guardBroken > 0 || (p._parriedT && G.t - p._parriedT < .8)) {
    g.save(); for (let i = 0; i < 3; i++) { const a = G.t * 6 + i * TAU / 3; star(g, hx + Math.cos(a) * 14, hy - 14 + Math.sin(a) * 4, 3.4, p.guardBroken > 0 ? '#ff6a6a' : '#ffe27a'); } g.restore();
  }
}
function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }

// ---------- smarter bots: take cover, contest crates, react to shots and parries ----------
const _aiThinkBase = aiThink;
aiThink = function (p, dt) {
  _aiThinkBase(p, dt);
  const s = p.aiIn; if (!s || !p.alive || p.dummy || p.titan || G.mode === 'boss' || G.mode === 'tag' || (G.state === 'countdown' && !G.attract)) return;
  const A = p.ai, m = G.map, lvl = G.attract ? 1 : clamp(SET.cpu | 0, 0, 3), smart = [.1, .3, .6, 1][lvl];
  let tgt = null, td = 1e9; for (const q of G.players) { if (q === p || !q.alive) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < td) { td = d; tgt = q; } }
  if (!tgt) return;
  const setDir = d => { s.left = d < 0 ? 1 : 0; s.right = d > 0 ? 1 : 0; };
  const w = p.weapon, armed = w && (w.kind === 'melee' || p.ammo > 0), tw = tgt.weapon, tGun = tw && tw.kind !== 'melee' && tgt.ammo > 0;
  // 1) just got parried: back off for a moment instead of swinging into the guard again
  if (p._parriedT && G.t - p._parriedT < .9) { setDir(-Math.sign(tgt.x - p.x)); s.attack = 0; if (p.grounded && Math.random() < .04) s.jump = 1; return; }
  // 2) we parried them: punish while they're stunned
  if (p._parryT && G.t - p._parryT < .7 && tgt.stun > 0) { setDir(Math.sign(tgt.x - p.x)); s.block = 0; if (Math.abs(tgt.x - p.x) < (w && w.reach ? w.reach : 60)) s.attack = (A.t % .14) < .07 ? 1 : 0; return; }
  // 3) target is turtling behind a guard: charge a haymaker (breaks guards) or throw the weapon at them
  if (tgt.blocking && Math.abs(tgt.x - p.x) < 90 && Math.random() < smart * .5) {
    if (!w) { A.hay = Math.max(A.hay || 0, .8); s.attack = 1; } else if (w.kind === 'melee' && Math.random() < .02) s.throw = 1;
  }
  // 3b) unarmed close-range: kicks, uppercuts and the kick/uppercut combos
  if (!w && td < 70 && Math.abs(tgt.y - p.y) < 120 && !p.mv && p.cool <= 0 && Math.random() < smart * .6) {
    const hb = tgt._hitBy, mine = hb && hb.by === p && G.t - hb.t < .9, pulse = (A.t % .2) < .1 ? 1 : 0;
    setDir(Math.sign(tgt.x - p.x));
    if (mine && hb.k === 'kick' && Math.abs(tgt.x - p.x) < 50) { s.upper = pulse; s.attack = 0; }        // LAUNCHER
    else if (mine && hb.k === 'upper' && !tgt.grounded) { s.kick = pulse; s.attack = 0; }               // SKY KICK
    else if (!tgt.blocking && Math.random() < .08) { s.kick = 1; s.attack = 0; }
    else if (tgt.grounded && Math.random() < .04) { s.upper = 1; s.attack = 0; }
  }
  // 4) dodge incoming shots the guard won't catch: hop low shots, duck high ones
  if (!s.block && Math.random() < smart) for (const q of G.projs) {
    if (q.owner === p || q.dead) continue; const ddx = p.x - q.x, sp = Math.hypot(q.vx, q.vy) || 1;
    if (Math.sign(q.vx) !== Math.sign(ddx) || Math.abs(ddx) > 260) continue;
    const tt = Math.abs(ddx / (q.vx || 1)), yAt = q.y + q.vy * tt;
    if (tt > .35 || yAt < p.y - p.h - 10 || yAt > p.y + 5) continue;
    if (yAt > p.y - 34 && p.grounded) s.jump = 1; else if (p.grounded && yAt < p.y - 50) { s.down = 1; s.attack = 0; }
    else if (!p.grounded) s.down = 1;
    break;
  }
  // 5) contest crates: race the enemy to a crate (or a dropped weapon) when it's worth it
  if (!A.crateCd || A.crateCd < G.t) {
    A.crateCd = G.t + .3; A.crate = null;
    const weak = !armed || (w.kind !== 'melee' && p.ammo < (w.ammo || 10) * .3);
    for (const it of G.items) {
      if (it.dead || (it.kind !== 'crate' && it.kind !== 'gun') || it.thrown || (it.kind === 'gun' && it.ammo <= 0 && it.def.kind !== 'melee') || it.y > m.killY - 100) continue;
      const dMe = Math.hypot(it.x - p.x, (it.y - p.y) * 1.5), dThem = Math.hypot(it.x - tgt.x, (it.y - tgt.y) * 1.5);
      if (it.kind === 'crate' && (weak || (!tw && dThem < 400 && dMe < dThem * 1.4)) && dMe < 900) { if (!A.crate || dMe < A.crate.d) A.crate = { it, d: dMe }; }
    }
  }
  if (A.crate && !A.crate.it.dead && !p.weapon) { /* base AI already walks to it */ }
  else if (A.crate && !A.crate.it.dead && smart > .4) {
    const it = A.crate.it, dx = it.x - p.x;
    if (Math.abs(dx) > 10) setDir(Math.sign(dx));
    if (p.grounded && it.y < p.y - 60 && Math.abs(dx) < 220 && Math.random() < .2) s.jump = 1;
    // armed and the crate belongs to someone else: drop our weapon to grab the new one when close
    if (p.weapon && Math.abs(dx) < 40 && Math.abs(it.y - p.y) < 60 && (p.weapon.kind !== 'melee' && p.ammo < 5)) s.throw = 1;
    return;
  }
  // 6) take cover: unarmed (or hurt) against someone with a gun, hide behind a wall or crate until they reload / come close
  const hurt = p.hp < p.maxhp * .35;
  if (tGun && (!armed || (hurt && Math.random() < smart)) && td > 170 && smart > .3) {
    if (!A.cover || A.coverT < G.t || A.coverFor !== tgt) {
      A.coverT = G.t + 1.2; A.coverFor = tgt; A.cover = null; let best = 1e9;
      const ex = tgt.x, ey = tgt.y - 52;
      for (let dx = -440; dx <= 440; dx += 40) {
        const cx = p.x + dx, gb = groundBelow(cx, p.y - 60, 220); if (!gb || dangerAt(cx, gb.y)) continue;
        const cy = gb.y - 45; if (!rayWalls(ex, ey, cx, cy, true)) continue;   // still in their line of fire
        const sc = Math.abs(dx) + Math.abs(gb.y - p.y) * 1.5 - Math.min(300, Math.abs(cx - ex)) * .3; if (sc < best) { best = sc; A.cover = { x: cx, y: gb.y }; }
      }
    }
    if (A.cover) {
      const dx = A.cover.x - p.x;
      if (Math.abs(dx) > 14) setDir(Math.sign(dx)); else { s.left = s.right = 0; s.down = p.grounded ? 1 : 0; }
      if (p.grounded && A.cover.y < p.y - 40 && Math.abs(dx) < 200 && Math.random() < .15) s.jump = 1;
      if (!armed) s.attack = 0;
    }
  } else A.cover = null;
};

// ---------- coins + challenge progress on the end screen and between rounds ----------
const RWD = { sess: 0, round: 0, lastRound: -1 };
const _addCoinsBase = addCoins;
addCoins = function (n, why) { const c0 = PROF.coins; _addCoinsBase(n, why); const d = PROF.coins - c0; if (d > 0) { RWD.sess += d; RWD.round += d; } };
function chList() { try { chEnsure(); } catch (e) { return []; } const out = []; for (const [b, tag] of [[PROF.ch.d, 'DAILY'], [PROF.ch.w, 'WEEKLY']]) if (b && b.list) for (const c of b.list) out.push({ tag, t: c.t, p: c.p, n: c.n, c: c.c, done: c.p >= c.n }); return out; }
function rewardHTML(coins, title) {
  const L = chList().sort((a, b) => (a.done - b.done) || (b.p / b.n - a.p / a.n)).slice(0, 4);
  return `<div class="rwd"><div class="rwdTop"><span class="rwdT">${title}</span><span class="rwdC"><b class="coinIco">●</b> +<span class="rwdN" data-to="${coins}">0</span></span><span class="rwdTot">TOTAL ${PROF.coins}</span></div>` +
    L.map(c => `<div class="rwdRow${c.done ? ' done' : ''}"><span class="rwdTag">${c.tag}</span><span class="rwdName">${esc(c.t)}</span><span class="rwdBar"><i style="--w:${Math.round(c.p / c.n * 100)}%"></i></span><span class="rwdP">${c.done ? '✓ +' + c.c : c.p + '/' + c.n}</span></div>`).join('') + '</div>';
}
function animRewards(root) {
  const n = root.querySelector('.rwdN'); if (!n) return; const to = +n.dataset.to, t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 900), v = Math.round(to * (1 - Math.pow(1 - k, 3))); n.textContent = v; if (k < 1) requestAnimationFrame(step); else if (to > 0) { n.parentNode.classList.add('pop'); } };
  requestAnimationFrame(step);
  setTimeout(() => root.querySelectorAll('.rwdBar i').forEach(i => i.style.width = i.style.getPropertyValue('--w')), 60);
}
// end screen: add the panel when it opens
const _showScreenBase = showScreen;
showScreen = function (id) {
  _showScreenBase(id);
  if (id === 'scrEnd' && !G.attract && G.mode !== 'sandbox') {
    let box = document.getElementById('endRwd'); const tab = document.getElementById('statTable');
    if (!box && tab) { box = document.createElement('div'); box.id = 'endRwd'; tab.after(box); }
    if (box) { box.innerHTML = rewardHTML(RWD.sess, 'COINS THIS SESSION'); animRewards(box); }
  }
};
// between rounds: a small card slides in with this round's coins and challenge progress
function roundRewardTick() {
  const el = document.getElementById('rndRwd'); if (!el) return;
  const on = G.state === 'roundEnd' && !G.attract && G.mode !== 'sandbox' && !curScreen;
  if (on && RWD.lastRound !== G.round) { RWD.lastRound = G.round; el.innerHTML = rewardHTML(RWD.round, 'ROUND ' + (G.round + 1)); animRewards(el); RWD.round = 0; }
  el.classList.toggle('on', on);
}
setInterval(roundRewardTick, 120);

// ---------- guns sized to the stickman (also used by the finisher cutscenes, which draw through drawWeapon) ----------
// muzzle distance from the hand; the sprite scales from this, so art, muzzle flash and bullet spawn stay lined up
const GUN_LEN = { pistol: 12, revolver: 12, burst: 14, smg: 13, ak: 19, minigun: 29, shotgun: 23, boom: 20, sniper: 35, rail: 34, gl: 23, rocket: 22, seeker: 15, laser: 19, flamer: 25, blackhole: 15, cryo: 25, tesla: 22, nova: 12, sunburst: 22, uzis: 8, lmg: 19, pulse: 19, nailer: 12, drum: 19, flak: 23, dmr: 32, mortar: 15, bouncer: 13 };
for (const w of WEAPONS) if (GUN_LEN[w.id]) w.len = GUN_LEN[w.id];
