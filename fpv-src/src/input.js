// Inputs: on-screen touch sticks (Mode 2, non-centering throttle), gamepad / USB RC transmitter with axis calibration, keyboard.
const LS = 'fpvdrone_input_v1';
export class Input {
  constructor(root) {
    this.root = root;
    this.out = { t: 0, r: 0, p: 0, y: 0 };
    this.keys = new Set(); this.kThr = 0;
    this.touch = { on: false, L: { x: 0, y: 0, id: null }, R: { x: 0, y: 0, id: null } };
    this.map = JSON.parse(localStorage.getItem(LS) || 'null') || { t: { a: 1, inv: true, c: 0 }, y: { a: 0, inv: false }, p: { a: 3, inv: true }, r: { a: 2, inv: false }, padType: 'gamepad', expo: 0 };
    this.onButton = null; this.lastPadButtons = [];
    this.source = 'keyboard';
    this.kb = e => {
      if (!root.isConnected || root.style.display === 'none') return;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const k = e.code;
      if (e.type === 'keydown') { this.keys.add(k); this.source = 'keyboard'; if (this.onKey) this.onKey(k, e); } else this.keys.delete(k);
      e.stopImmediatePropagation();
      if (/Arrow|Space/.test(k)) e.preventDefault();
    };
    window.addEventListener('keydown', this.kb, true); window.addEventListener('keyup', this.kb, true);
  }
  save() { localStorage.setItem(LS, JSON.stringify(this.map)); }
  destroy() { window.removeEventListener('keydown', this.kb, true); window.removeEventListener('keyup', this.kb, true); }
  pad() { const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of ps) if (p && p.connected && p.axes.length >= 4) return p; return null; }
  // touch: two simple button pads (up / down / left / right) instead of analog sticks
  buildTouch(layer) {
    const st = this.touch; this.touchEls = {};
    const labels = { L: ['UP', 'DOWN', 'TURN', 'TURN'], R: ['FWD', 'BACK', 'LEFT', 'RIGHT'] };
    for (const side of ['L', 'R']) {
      const pad = document.createElement('div'); pad.className = 'fpvPad ' + side; layer.appendChild(pad); this.touchEls[side] = pad;
      const s = st[side], held = new Map(); // pointerId -> [dx, dy]
      const apply = () => { let x = 0, y = 0; for (const [dx, dy] of held.values()) { x += dx; y += dy; } s.x = Math.max(-1, Math.min(1, x)); s.y = Math.max(-1, Math.min(1, y)); };
      [['u', 0, 1, '▲'], ['d', 0, -1, '▼'], ['l', -1, 0, '◀'], ['r', 1, 0, '▶']].forEach(([k, dx, dy, ch], n) => {
        const b = document.createElement('button'); b.className = 'pb ' + k; b.innerHTML = `${ch}<small>${labels[side][n]}</small>`; pad.appendChild(b);
        b.addEventListener('pointerdown', e => { held.set(e.pointerId, [dx, dy]); b.classList.add('on'); apply(); st.on = true; this.source = 'touch'; try { b.releasePointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); });
        const off = e => { if (!held.has(e.pointerId)) return; held.delete(e.pointerId); b.classList.remove('on'); apply(); };
        b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
        b.addEventListener('contextmenu', e => e.preventDefault());
      });
    }
  }
  setPadLabels(look) {
    if (!this.touchEls) return; const R = this.touchEls.R.querySelectorAll('small');
    (look ? ['LOOK UP', 'LOOK DOWN', 'LEFT', 'RIGHT'] : ['FWD', 'BACK', 'LEFT', 'RIGHT']).forEach((t, k) => R[k].textContent = t);
  }
  drawTouch() { }
  update(dt) {
    const o = this.out, K = this.keys;
    const p = this.pad();
    if (p) {
      const moved = p.axes.some(a => Math.abs(a) > .25) || p.buttons.some(b => b.pressed);
      if (moved && this.source !== 'touch') this.source = 'pad';
      // edge-triggered buttons
      p.buttons.forEach((b, i) => { if (b.pressed && !this.lastPadButtons[i] && this.onButton) this.onButton(i); this.lastPadButtons[i] = b.pressed; });
    }
    if (this.source === 'pad' && p) {
      const m = this.map, ax = (c) => { let v = p.axes[c.a] ?? 0; if (c.inv) v = -v; return v; };
      const dz = v => Math.abs(v) < .03 ? 0 : v;
      if (m.padType === 'gamepad') {
        // spring-centred left stick: full travel maps to 0..100% (centre = 50%)
        o.t = (ax(m.t) + 1) / 2;
      } else o.t = (ax(m.t) + 1) / 2;
      o.y = dz(ax(m.y)); o.p = dz(ax(m.p)); o.r = dz(ax(m.r));
    } else if (this.source === 'touch') {
      const s = this.touch, ease = (cur, target, k) => cur + (target - cur) * Math.min(1, dt * k); o.t = ease(o.t, (s.L.y + 1) / 2, 7); o.y = ease(o.y, s.L.x * .85, 7); o.r = ease(o.r, s.R.x * .85, 7); o.p = ease(o.p, s.R.y * .85, 7);
      this.drawTouch();
    } else {
      // keyboard: W/S throttle (sticky), arrows pitch/roll, A/D yaw, shift = boost
      const ease = (cur, target, k) => cur + (target - cur) * Math.min(1, dt * k);
      if (this.easy) o.t = ease(o.t, .5 + ((K.has('KeyW') || K.has('Space')) ? .5 : 0) - ((K.has('KeyS') || K.has('ShiftLeft')) ? .5 : 0), 6);
      else {
        if (K.has('KeyW')) this.kThr = Math.min(1, this.kThr + dt * .7);
        if (K.has('KeyS')) this.kThr = Math.max(0, this.kThr - dt * .9);
        o.t = Math.min(1, this.kThr + (K.has('ShiftLeft') ? .35 : 0));
      }
      o.r = ease(o.r, (K.has('ArrowRight') ? 1 : 0) - (K.has('ArrowLeft') ? 1 : 0), 7) * .85;
      o.p = ease(o.p, (K.has('ArrowUp') ? 1 : 0) - (K.has('ArrowDown') ? 1 : 0), 7) * .85;
      o.y = ease(o.y, (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), 8) * .8;
    }
    return o;
  }
  // calibration wizard: resolve which axis moved most since the baseline
  snapshot() { const p = this.pad(); return p ? [...p.axes] : null; }
  detect(base) {
    const p = this.pad(); if (!p || !base) return null; let best = -1, bv = 0, sign = 1;
    p.axes.forEach((v, i) => { const d = v - (base[i] ?? 0); if (Math.abs(d) > Math.abs(bv)) { bv = d; best = i; sign = Math.sign(d); } });
    return Math.abs(bv) > .4 ? { a: best, sign } : null;
  }
}
