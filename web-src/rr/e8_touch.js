
// ================================================================
//  TOUCH CONTROLS (iPhone / iPad / Android): a floating joystick on the left half,
//  action buttons on the right, pause in the corner. Feeds player 1's input.
// ================================================================
const TOUCH = { on: false, st: { left: 0, right: 0, up: 0, down: 0, jump: 0, attack: 0, block: 0, throw: 0, kick: 0, upper: 0 }, jx: 0, jy: 0, stickId: null, ox: 0, oy: 0, btn: new Map() };
TOUCH.on = /[?&]touch=1/.test(location.search) || (('ontouchstart' in window || navigator.maxTouchPoints > 0) && (!window.matchMedia || matchMedia('(pointer: coarse)').matches));
(function touchSetup() {
  if (!TOUCH.on) return;
  document.documentElement.classList.add('touch');
  // no pinch-zoom, double-tap zoom or rubber-banding while playing
  const vp = document.querySelector('meta[name=viewport]'); if (vp) vp.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  for (const [n, c] of [['apple-mobile-web-app-capable', 'yes'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-status-bar-style', 'black-translucent']]) { const m = document.createElement('meta'); m.name = n; m.content = c; document.head.appendChild(m); }
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
  const css = document.createElement('style'); css.textContent = `
  html.touch,html.touch body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
  #touchUI{position:fixed;inset:0;z-index:40;display:none;touch-action:none;-webkit-tap-highlight-color:transparent}
  #touchUI.show{display:block}
  #tStickZone{position:absolute;left:0;top:0;bottom:0;width:46%}
  #tStick{position:absolute;width:130px;height:130px;margin:-65px 0 0 -65px;border-radius:50%;border:2px solid rgba(255,255,255,.28);background:radial-gradient(circle,rgba(255,255,255,.08),rgba(255,255,255,.02));display:none;pointer-events:none}
  #tKnob{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.6);box-shadow:0 2px 10px rgba(0,0,0,.4)}
  #tStickHint{position:absolute;left:calc(6vw + env(safe-area-inset-left));bottom:calc(8vh + env(safe-area-inset-bottom));width:110px;height:110px;border-radius:50%;border:2px dashed rgba(255,255,255,.18);pointer-events:none}
  .tBtn{position:absolute;border-radius:50%;display:flex;align-items:center;justify-content:center;font:800 12px/1 system-ui,-apple-system,sans-serif;letter-spacing:.04em;color:#fff;background:rgba(20,22,40,.42);border:2px solid rgba(255,255,255,.35);box-shadow:0 3px 10px rgba(0,0,0,.35);text-shadow:0 1px 2px #000;pointer-events:auto}
  .tBtn.on{background:rgba(255,210,58,.55);border-color:#ffd23a;transform:scale(.94)}
  #tAtk{width:84px;height:84px;right:calc(104px + env(safe-area-inset-right));bottom:calc(18px + env(safe-area-inset-bottom));font-size:14px;border-color:rgba(255,120,90,.85)}
  #tJmp{width:74px;height:74px;right:calc(16px + env(safe-area-inset-right));bottom:calc(96px + env(safe-area-inset-bottom));border-color:rgba(120,220,255,.85)}
  #tBlk{width:60px;height:60px;right:calc(200px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom))}
  #tKck{width:58px;height:58px;right:calc(196px + env(safe-area-inset-right));bottom:calc(90px + env(safe-area-inset-bottom))}
  #tUpr{width:58px;height:58px;right:calc(112px + env(safe-area-inset-right));bottom:calc(116px + env(safe-area-inset-bottom))}
  #tThr{width:48px;height:48px;right:calc(24px + env(safe-area-inset-right));bottom:calc(186px + env(safe-area-inset-bottom));font-size:10px}
  #touchUI{pointer-events:none}
  #tStickZone{pointer-events:auto}
  #tSbx{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(116px + env(safe-area-inset-right));width:44px;height:44px;border-radius:12px;font-size:18px;display:none}
  html.touch #sbxBar{top:calc(4px + env(safe-area-inset-top));bottom:auto;transform:translateX(-50%) scale(.7);transform-origin:top center;z-index:45;max-width:136vw;width:max-content}
  html.touch:not(.sbxOpen) #sbxBar{display:none!important}
  #tPause{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));width:44px;height:44px;border-radius:12px;font-size:16px}
  #tChat{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(64px + env(safe-area-inset-right));width:44px;height:44px;border-radius:12px;font-size:16px;display:none}
  #rotHint{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;background:rgba(8,9,18,.94);color:#fff;font:800 20px system-ui,-apple-system,sans-serif;text-align:center;padding:30px}
  #rotHint .ph{width:46px;height:78px;border:4px solid #ffd23a;border-radius:10px;animation:rotPh 1.6s ease-in-out infinite}
  @keyframes rotPh{0%,30%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
  @media (orientation:portrait){html.touch.playing #rotHint{display:flex}}
  @media (max-height:520px){.screen{align-items:flex-start;overflow:auto;-webkit-overflow-scrolling:touch}.panel{padding:12px 16px;max-height:none;margin:8px auto}}
  html.touch .screen{overflow:auto;-webkit-overflow-scrolling:touch}
  html.touch canvas#c{cursor:default}
  @media (max-height:600px){html.touch #scrMain .foot{display:none}}`;
  document.head.appendChild(css);
  const ui = document.createElement('div'); ui.id = 'touchUI';
  ui.innerHTML = `<div id="tStickZone"></div><div id="tStickHint"></div><div id="tStick"><div id="tKnob"></div></div>
    <div class="tBtn" id="tAtk" data-k="attack">ATTACK</div><div class="tBtn" id="tJmp" data-k="jump">JUMP</div><div class="tBtn" id="tBlk" data-k="block">BLOCK</div>
    <div class="tBtn" id="tKck" data-k="kick">KICK</div><div class="tBtn" id="tUpr" data-k="upper">UPPER</div><div class="tBtn" id="tThr" data-k="throw">THROW</div>
    <div class="tBtn" id="tPause" data-act="pause">❚❚</div><div class="tBtn" id="tChat" data-act="chat">💬</div><div class="tBtn" id="tSbx" data-act="sbx">⚙</div>`;
  document.body.appendChild(ui);
  const rot = document.createElement('div'); rot.id = 'rotHint'; rot.innerHTML = '<div class="ph"></div><div>Turn your phone sideways to play</div>'; document.body.appendChild(rot);
  const stick = ui.querySelector('#tStick'), knob = ui.querySelector('#tKnob'), R = 52;
  const setStick = (x, y) => {
    let dx = x - TOUCH.ox, dy = y - TOUCH.oy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; TOUCH.jx = dx / R; TOUCH.jy = dy / R;
  };
  const unlock = () => { try { Snd.unlock(); } catch (e) { } };
  ui.addEventListener('touchstart', e => { e.preventDefault(); unlock(); }, { passive: false });
  ui.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  ui.addEventListener('pointerdown', e => {
    e.preventDefault(); unlock();
    const b = e.target.closest && e.target.closest('.tBtn');
    if (b) {
      if (b.dataset.act === 'pause') { onGlobalKey({ code: 'Escape' }); return; }
      if (b.dataset.act === 'sbx') { document.documentElement.classList.toggle('sbxOpen'); return; }
      if (b.dataset.act === 'chat') { if (typeof chatOpen === 'function') chatOpen(); return; }
      TOUCH.btn.set(e.pointerId, b); b.classList.add('on'); TOUCH.st[b.dataset.k] = 1; try { b.setPointerCapture(e.pointerId); } catch (er) { }
      if (navigator.vibrate) navigator.vibrate(8);
      return;
    }
    if (TOUCH.stickId === null && e.target.id === 'tStickZone') {
      TOUCH.stickId = e.pointerId; TOUCH.ox = e.clientX; TOUCH.oy = e.clientY; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.style.display = 'block'; setStick(e.clientX, e.clientY);
      try { e.target.setPointerCapture(e.pointerId); } catch (er) { }
    }
  });
  ui.addEventListener('pointermove', e => {
    if (e.pointerId === TOUCH.stickId) { setStick(e.clientX, e.clientY); return; }
    // slide between buttons without lifting the finger
    const cur = TOUCH.btn.get(e.pointerId); if (!cur) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), b = el && el.closest && el.closest('.tBtn[data-k]');
    if (b && b !== cur) { cur.classList.remove('on'); TOUCH.st[cur.dataset.k] = 0; TOUCH.btn.set(e.pointerId, b); b.classList.add('on'); TOUCH.st[b.dataset.k] = 1; }
  });
  const end = e => {
    if (e.pointerId === TOUCH.stickId) { TOUCH.stickId = null; TOUCH.jx = TOUCH.jy = 0; stick.style.display = 'none'; knob.style.transform = ''; }
    const b = TOUCH.btn.get(e.pointerId); if (b) { b.classList.remove('on'); TOUCH.st[b.dataset.k] = 0; TOUCH.btn.delete(e.pointerId); }
  };
  ui.addEventListener('pointerup', end); ui.addEventListener('pointercancel', end); ui.addEventListener('lostpointercapture', end);
  document.addEventListener('touchstart', unlock, { passive: true });
  // show the pad only while actually playing
  const vis = () => {
    const chatOpenNow = typeof $ === 'function' && $('chatIn') && document.activeElement === $('chatIn');
    const play = typeof G !== 'undefined' && G.map && !G.attract && !curScreen && !chatOpenNow;
    ui.classList.toggle('show', !!play); document.documentElement.classList.toggle('playing', !!play);
    ui.querySelector('#tSbx').style.display = G.mode === 'sandbox' ? 'flex' : 'none';
    const ch = ui.querySelector('#tChat'); ch.style.display = (typeof NET !== 'undefined' && NET.role) ? 'flex' : 'none';
    if (!play) { for (const k in TOUCH.st) TOUCH.st[k] = 0; for (const b of TOUCH.btn.values()) b.classList.remove('on'); TOUCH.btn.clear(); if (TOUCH.stickId !== null) { TOUCH.stickId = null; TOUCH.jx = TOUCH.jy = 0; stick.style.display = 'none'; } }
    requestAnimationFrame(vis);
  };
  requestAnimationFrame(vis);
  const fit = () => { const w = document.querySelector('#scrMain .mainWrap'); if (!w) return; w.style.zoom = 1; const h = w.scrollHeight + 40; w.style.zoom = Math.max(.4, Math.min(1, innerHeight / h)); };
  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); setTimeout(fit, 50); setInterval(fit, 1500);
  const ft = document.querySelector('#scrMain .foot'); if (ft) ft.textContent = 'TURN SIDEWAYS · LEFT THUMB MOVES · RIGHT THUMB FIGHTS';
})();
// merge the touch pad into player 1's input; aim with the stick, or lock on to the nearest enemy
const _readInputT = readInput;
readInput = function (mode) {
  const s = _readInputT(mode);
  if (!TOUCH.on || !(mode === 'kb' || mode === 'k1')) return s;
  const T = TOUCH.st, jx = TOUCH.jx, jy = TOUCH.jy;
  if (jx < -.32) s.left = 1; if (jx > .32) s.right = 1; if (jy < -.55) s.up = 1; if (jy > .6) s.down = 1;
  for (const k of ['jump', 'attack', 'block', 'throw', 'kick', 'upper']) if (T[k]) s[k] = 1;
  const p = myPlayer();
  if (p && p.alive && p.weapon && p.weapon.kind !== 'melee') {
    const m = Math.hypot(jx, jy);
    if (m > .5 && (Math.abs(jy) > .45 || T.attack)) { s.aim = true; s.ax = jx / m; s.ay = jy / m; }
    else if (T.attack) {   // auto-aim: nearest living enemy in front-ish, aimed at the chest
      let best = null, bd = 900; for (const q of G.players) { if (q === p || !q.alive || (q.team && q.team === p.team)) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
      if (best) { const dx = best.x - p.x, dy = (best.y - 40) - (p.y - 50), d = Math.hypot(dx, dy) || 1; s.aim = true; s.ax = dx / d; s.ay = dy / d; }
    }
  }
  return s;
};
