// Synthesised audio engine: 4-motor drone voice (blade-pass buzz + ESC whine + prop noise), wind, prop wash,
// per-map ambience beds, 3D positional sound for other pilots, impacts/crashes, ESC/arming tones, buzzer, reverb indoors.
export class Sound {
  constructor(vol = .7) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const c = this.ctx = new AC();
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 4; this.out.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = vol; this.master.connect(this.out);
    // reverb send (generated impulse response)
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(2.4, 2.8); this.wet = c.createGain(); this.wet.gain.value = .0;
    this.verbIn = c.createGain(); this.verbIn.connect(this.verb); this.verb.connect(this.wet); this.wet.connect(this.master);
    this.bus = c.createGain(); this.bus.connect(this.master); this.bus.connect(this.verbIn); // dry drone + sfx bus
    const sr = c.sampleRate;
    this.white = c.createBuffer(1, sr * 3, sr); { const d = this.white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    this.brown = c.createBuffer(1, sr * 4, sr); { const d = this.brown.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } }
    this.drone = this.makeDrone(this.bus, null);
    // wind rush + prop wash + video static
    this.wind = this.noise(this.white, 'lowpass', 400, .5, this.bus);
    this.wash = this.noise(this.brown, 'bandpass', 140, 1.2, this.bus);
    this.hiss = this.noise(this.white, 'highpass', 2500, .7, this.master);
    this.amb = []; this.timers = []; this.remote = new Map(); this.beepT = 0;
  }
  impulse(sec, decay) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < c.sampleRate * .01 ? i / (c.sampleRate * .01) : 1); }
    return b;
  }
  noise(buf, type, f, q, dest) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2);
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q; const g = c.createGain(); g.gain.value = 0;
    s.connect(flt); flt.connect(g); g.connect(dest); return { s, f: flt, g };
  }
  // one drone = 4 motor voices. Each: blade-pass sawtooth + 2nd harmonic + ESC whine + band-passed prop noise
  makeDrone(dest, panner) {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0;
    const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3000; tone.Q.value = .5;
    out.connect(tone); if (panner) { tone.connect(panner); panner.connect(dest); } else tone.connect(dest);
    const motors = [];
    for (let i = 0; i < 4; i++) {
      const bp = c.createOscillator(); bp.type = 'sawtooth'; const h2 = c.createOscillator(); h2.type = 'triangle'; const wh = c.createOscillator(); wh.type = 'sine';
      const gb = c.createGain(), g2 = c.createGain(), gw = c.createGain(); gb.gain.value = .22; g2.gain.value = .1; gw.gain.value = .015;
      bp.connect(gb); h2.connect(g2); wh.connect(gw); gb.connect(out); g2.connect(out); gw.connect(out);
      const ns = c.createBufferSource(); ns.buffer = this.white; ns.loop = true; ns.start(0, Math.random() * 2);
      const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 2.5; const ng = c.createGain(); ng.gain.value = .12; ns.connect(nf); nf.connect(ng); ng.connect(out);
      bp.start(); h2.start(); wh.start();
      motors.push({ bp, h2, wh, nf, jit: 1 + (i - 1.5) * .012 });
    }
    return { out, tone, motors, panner };
  }
  setDrone(d, m, diff, vol) { // m 0..1 motor output, diff: per-motor differential (-1..1)[4]
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const mi = Math.max(0, Math.min(1, m + (diff ? diff[i] * .12 : 0)));
      const rps = (25 + mi * 440) * (d.pitch || this.pitch || 1), M = d.motors[i], f = rps * 3 * M.jit; // 3-blade props
      M.bp.frequency.setTargetAtTime(f, t, .015); M.h2.frequency.setTargetAtTime(f * 2.02, t, .015); M.wh.frequency.setTargetAtTime(rps * 7 * 1.003, t, .02); M.nf.frequency.setTargetAtTime(f * 1.5 + 300, t, .03);
    }
    d.out.gain.setTargetAtTime(m > .005 ? (.18 + m * .55) * vol : 0, t, .03);
    d.tone.frequency.setTargetAtTime(1200 + m * 5000, t, .05);
  }
  // ---------- per-frame update for the local drone ----------
  update(st) {
    const t = this.ctx.currentTime;
    this.setDrone(this.drone, st.motor, st.diff, st.near);
    const sp = st.speed;
    this.wind.g.gain.setTargetAtTime(Math.min(.55, (sp / 40) ** 1.6 * .55) * st.near, t, .08); this.wind.f.frequency.setTargetAtTime(300 + sp * 45, t, .1);
    this.wash.g.gain.setTargetAtTime(st.wash * .5 * st.near, t, .05); this.wash.f.frequency.setTargetAtTime(90 + Math.random() * 120, t, .03);
    this.hiss.g.gain.setTargetAtTime(st.hiss, t, .05);
    this.wet.gain.setTargetAtTime(st.indoor ? .55 : .06, t, .3);
    // low battery buzzer
    if (st.crit && st.armed) { this.beepT -= st.dt; if (this.beepT <= 0) { this.beepT = .9; this.tone(2700, .18, .06, 'square'); this.tone(2700, .18, .06, 'square', .3); } }
    // listener for 3D sounds
    const L = this.ctx.listener, p = st.camPos, f = st.camFwd, u = st.camUp;
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; }
    else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  // other pilots: positional voices
  remoteVoice(id, pos, m) {
    let r = this.remote.get(id);
    if (!r) {
      const pn = this.ctx.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 2; pn.rolloffFactor = 1.2; pn.maxDistance = 400;
      r = this.makeDrone(this.master, pn); this.remote.set(id, r);
    }
    const P = r.panner; if (P.positionX) { P.positionX.value = pos.x; P.positionY.value = pos.y; P.positionZ.value = pos.z; } else P.setPosition(pos.x, pos.y, pos.z);
    this.setDrone(r, m, null, .8);
  }
  dropRemote(keep) { for (const [k, r] of this.remote) if (!keep.has(k)) { r.out.gain.value = 0; r.out.disconnect(); this.remote.delete(k); } }
  // ---------- one-shots ----------
  tone(f, dur, vol = .1, type = 'sine', delay = 0, f2) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + .05);
  }
  burst(type, f, q, dur, vol, delay = 0, buf) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = buf || this.white;
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q; const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(flt); flt.connect(g); g.connect(this.bus); s.start(t, Math.random() * 2); s.stop(t + dur + .05);
  }
  hit(k) { // k = impact speed m/s
    const v = Math.min(1, k / 8);
    this.tone(140, .18, .25 * v, 'sine', 0, 45); // body thud
    this.burst('lowpass', 900, .7, .12, .35 * v);
    this.burst('highpass', 3500, .5, .05, .25 * v); // carbon / plastic crack
    for (let i = 0; i < 3; i++) this.burst('bandpass', 2400 + Math.random() * 1500, 8, .02, .12 * v, .012 * i); // prop ticks
  }
  crash() {
    this.hit(10);
    this.burst('bandpass', 600, 1, .5, .3, .02, this.brown); // scrape
    this.tone(1400, .35, .07, 'sawtooth', .01, 3800); // ESC desync screech
    this.burst('highpass', 2000, .8, .25, .15, .06);
  }
  splash() { this.burst('lowpass', 1500, .5, .7, .5); this.burst('bandpass', 400, 1, .9, .4, .05, this.brown); for (let i = 0; i < 6; i++) this.tone(900 + Math.random() * 1500, .06, .04, 'sine', .1 + i * .07, 300); }
  escStartup() { [523, 659, 784].forEach((f, i) => this.tone(f, .14, .05, 'square', i * .16)); this.tone(1046, .25, .05, 'square', .6); }
  arm() { this.tone(880, .09, .06, 'square'); this.tone(1320, .12, .06, 'square', .1); }
  disarm() { this.tone(1100, .09, .05, 'square'); this.tone(660, .14, .05, 'square', .1); }
  gate() { this.tone(1568, .1, .06, 'triangle'); this.tone(2093, .14, .05, 'triangle', .07); }
  lap(best) { [1047, 1319, 1568, best ? 2093 : 1568].forEach((f, i) => this.tone(f, .16, .06, 'triangle', i * .09)); }
  click() { const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 1800; g.gain.setValueAtTime(.03, t); g.gain.exponentialRampToValueAtTime(.0005, t + .04); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .05); }
  // ---------- ambience ----------
  stopAmbience() { for (const n of this.amb) { try { n.g.gain.setTargetAtTime(0, this.ctx.currentTime, .3); setTimeout(() => n.s.stop(), 1500); } catch (e) { } } this.amb = []; for (const t of this.timers) clearTimeout(t); this.timers = []; }
  bed(buf, type, f, q, vol, lfo = 0) { const n = this.noise(buf, type, f, q, this.master); n.g.gain.setTargetAtTime(vol, this.ctx.currentTime, 1); n.vol = vol; n.lfo = lfo; this.amb.push(n); return n; }
  every(minS, maxS, fn) { const loop = () => { if (!this.ambOn) return; fn(); this.timers.push(setTimeout(loop, (minS + Math.random() * (maxS - minS)) * 1000)); }; this.timers.push(setTimeout(loop, Math.random() * maxS * 1000)); }
  amb3(fn) { const c = this.ctx, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; g.connect(p || this.master); if (p) { p.pan.value = Math.random() * 1.6 - .8; p.connect(this.master); } fn(g); setTimeout(() => { g.disconnect(); }, 6000); }
  chirp(g) { const c = this.ctx, t = c.currentTime, n = 2 + Math.floor(Math.random() * 5), base = 2500 + Math.random() * 2500; for (let i = 0; i < n; i++) { const o = c.createOscillator(), e = c.createGain(), s = t + i * (.08 + Math.random() * .06); o.frequency.setValueAtTime(base * (1 + Math.random() * .3), s); o.frequency.exponentialRampToValueAtTime(base * (.6 + Math.random() * .8), s + .06); e.gain.setValueAtTime(0, s); e.gain.linearRampToValueAtTime(.025, s + .01); e.gain.exponentialRampToValueAtTime(.0005, s + .07); o.connect(e); e.connect(g); o.start(s); o.stop(s + .1); } }
  gull(g) { const c = this.ctx, t = c.currentTime; for (let i = 0; i < 3; i++) { const s = t + i * .32, o = c.createOscillator(), e = c.createGain(), v = c.createOscillator(), vg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(1300, s); o.frequency.linearRampToValueAtTime(1700, s + .08); o.frequency.exponentialRampToValueAtTime(800, s + .28); v.frequency.value = 28; vg.gain.value = 60; v.connect(vg); vg.connect(o.frequency); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 2; e.gain.setValueAtTime(0, s); e.gain.linearRampToValueAtTime(.03, s + .03); e.gain.exponentialRampToValueAtTime(.0005, s + .3); o.connect(f); f.connect(e); e.connect(g); o.start(s); v.start(s); o.stop(s + .32); v.stop(s + .32); } }
  clank(g) { const c = this.ctx, t = c.currentTime; for (const fr of [420, 1130, 1870, 2650]) { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = fr * (1 + Math.random() * .05); e.gain.setValueAtTime(.02, t); e.gain.exponentialRampToValueAtTime(.0003, t + 1.2 + Math.random()); o.connect(e); e.connect(g); o.start(t); o.stop(t + 2.4); } }
  creak(g) { const c = this.ctx, t = c.currentTime, o = c.createOscillator(), e = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90 + Math.random() * 60, t); o.frequency.linearRampToValueAtTime(140 + Math.random() * 160, t + 1.4); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 6; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.02, t + .4); e.gain.linearRampToValueAtTime(0, t + 1.6); o.connect(f); f.connect(e); e.connect(g); o.start(t); o.stop(t + 1.7); }
  drip(g) { const c = this.ctx, t = c.currentTime, o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(1400 + Math.random() * 1200, t); o.frequency.exponentialRampToValueAtTime(2600, t + .05); e.gain.setValueAtTime(.03, t); e.gain.exponentialRampToValueAtTime(.0005, t + .12); o.connect(e); e.connect(g); o.start(t); o.stop(t + .15); }
  carPass(g) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.brown; const f = c.createBiquadFilter(), e = c.createGain(), d = 3 + Math.random() * 2; f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + d / 2); f.frequency.linearRampToValueAtTime(250, t + d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.12, t + d / 2); e.gain.linearRampToValueAtTime(0, t + d); s.connect(f); f.connect(e); e.connect(g); s.start(t, Math.random()); s.stop(t + d); }
  horn(g, f = 70, d = 2.8) { const c = this.ctx, t = c.currentTime; for (const k of [1, 1.5, 2]) { const o = c.createOscillator(), e = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * k; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.025 / k, t + .3); e.gain.setValueAtTime(.025 / k, t + d - .4); e.gain.linearRampToValueAtTime(0, t + d); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; o.connect(lp); lp.connect(e); e.connect(g); o.start(t); o.stop(t + d); } }
  beeper(g) { for (let i = 0; i < 6; i++) { const c = this.ctx, t = c.currentTime + i * .6, o = c.createOscillator(), e = c.createGain(); o.type = 'square'; o.frequency.value = 1050; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.012, t + .01); e.gain.setValueAtTime(.012, t + .3); e.gain.linearRampToValueAtTime(0, t + .31); o.connect(e); e.connect(g); o.start(t); o.stop(t + .35); } }
  knock(g) { for (let i = 0; i < 8; i++) { const c = this.ctx, t = c.currentTime + i * .055, o = c.createOscillator(), e = c.createGain(); o.frequency.value = 900; e.gain.setValueAtTime(.03, t); e.gain.exponentialRampToValueAtTime(.0005, t + .03); o.connect(e); e.connect(g); o.start(t); o.stop(t + .04); } }
  startAmbience(id) {
    this.stopAmbience(); this.ambOn = true;
    const W = this.white, B = this.brown, A = fn => () => this.amb3(fn);
    const wind = (v = .05) => { const n = this.bed(B, 'lowpass', 380, .3, v, 1); this.every(4, 9, () => n.g.gain.setTargetAtTime(v * (.4 + Math.random() * 1.4), this.ctx.currentTime, 2)); };
    const birds = r => this.every(r[0], r[1], A(g => this.chirp(g)));
    const traffic = v => { this.bed(B, 'lowpass', 220, .4, v); this.every(3, 8, A(g => this.carPass(g))); };
    const waves = () => { const n = this.bed(W, 'lowpass', 520, .3, .03); this.every(5, 8, () => { const t = this.ctx.currentTime; n.g.gain.setTargetAtTime(.09, t, 1.2); n.g.gain.setTargetAtTime(.02, t + 2.5, 1.5); }); };
    const R = {
      factory: () => { wind(.06); this.every(5, 12, A(g => this.creak(g))); this.every(2, 6, A(g => this.drip(g))); this.every(9, 20, A(g => this.clank(g))); birds([6, 14]); },
      construction: () => { wind(.04); this.bed(B, 'lowpass', 90, .7, .035); this.every(5, 11, A(g => this.clank(g))); this.every(12, 25, A(g => this.beeper(g))); birds([4, 9]); },
      garage: () => { traffic(.05); this.every(3, 7, A(g => this.drip(g))); this.every(15, 35, A(g => this.horn(g, 380, .5))); wind(.02); },
      port: () => { waves(); this.every(3, 8, A(g => this.gull(g))); this.every(20, 45, A(g => this.horn(g, 62, 3.2))); this.every(7, 15, A(g => this.clank(g))); wind(.05); },
      race: () => { wind(.03); birds([1.5, 4]); this.bed(W, 'bandpass', 700, .4, .006); },
      quarry: () => { wind(.07); this.bed(B, 'lowpass', 60, .7, .04); this.every(10, 25, A(g => this.clank(g))); birds([8, 18]); },
      hospital: () => { wind(.05); this.bed(W, 'bandpass', 720, 14, .02); this.every(1.5, 4, A(g => this.drip(g))); this.every(6, 14, A(g => this.creak(g))); },
      stadium: () => { wind(.06); this.bed(W, 'bandpass', 600, .5, .008); birds([6, 15]); this.every(18, 40, A(g => this.horn(g, 440, .6))); },
      bridge: () => { waves(); traffic(.03); wind(.06); this.every(8, 18, A(g => this.gull(g))); this.every(30, 60, A(g => this.horn(g, 55, 3))); },
      refinery: () => { wind(.05); this.bed(B, 'lowpass', 70, .8, .05); this.bed(W, 'bandpass', 1800, 2, .006); this.every(6, 14, A(g => this.clank(g))); this.every(14, 30, A(g => this.horn(g, 160, 1.4))); },
      downtown: () => { traffic(.07); wind(.04); this.every(8, 20, A(g => this.horn(g, 420, .4))); birds([5, 12]); this.every(25, 50, A(g => this.horn(g, 90, 2))); },
      airfield: () => { wind(.08); birds([3, 8]); this.every(10, 22, A(g => this.creak(g))); this.every(20, 40, A(g => this.clank(g))); },
      dam: () => { this.bed(W, 'lowpass', 900, .3, .05); this.bed(B, 'lowpass', 110, .6, .04); wind(.06); birds([4, 10]); this.every(15, 30, A(g => this.gull(g))); },
      mall: () => { wind(.03); this.bed(W, 'bandpass', 1200, 12, .006); this.every(1.5, 4, A(g => this.drip(g))); this.every(6, 14, A(g => this.creak(g))); this.every(20, 40, A(g => this.clank(g))); },
      ghosttown: () => { wind(.1); this.every(4, 10, A(g => this.creak(g))); this.every(15, 30, A(g => this.clank(g))); birds([10, 25]); },
      ski: () => { wind(.09); this.bed(W, 'highpass', 2500, .4, .006); this.every(12, 28, A(g => this.clank(g))); birds([12, 30]); },
      island: () => { waves(); wind(.05); this.every(3, 7, A(g => this.gull(g))); birds([1.5, 4]); },
      prison: () => { wind(.06); this.every(1.5, 4, A(g => this.drip(g))); this.every(5, 12, A(g => this.creak(g))); this.every(8, 18, A(g => this.clank(g))); this.bed(W, 'bandpass', 900, 10, .008); },
      forest: () => { wind(.03); this.bed(W, 'highpass', 3000, .5, .012); birds([.8, 2.5]); this.every(12, 30, A(g => this.knock(g))); },
    };
    (R[id] || R.race)();
  }
  suspend() { this.ambOn = false; this.ctx.suspend(); }
  resume() { this.ctx.resume(); }
}
