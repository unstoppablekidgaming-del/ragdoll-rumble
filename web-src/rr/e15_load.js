// ---------------- loading screen: flashing-lights warning, impact frames + performance choice ----------------
(function () {
  const ov = document.createElement('div');
  ov.id = 'rrLoad';
  ov.innerHTML = `
<style>
#rrLoad{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:linear-gradient(#2a0a14,#06060c);font-family:system-ui,sans-serif;color:#eee}
#rrLoad .c{width:min(680px,92vw);text-align:center}
#rrLoad h1{font:900 clamp(34px,7vw,64px)/1 system-ui,sans-serif;color:#ffd646;-webkit-text-stroke:3px #78141e;text-shadow:4px 5px 0 #0a0408;margin:0 0 18px;letter-spacing:1px}
#rrLoad .w{background:#1e0a0e;border:3px solid #ff4650;border-radius:14px;padding:14px 20px;text-align:left}
#rrLoad .w b{display:block;color:#ff6e6e;font-size:22px;margin-bottom:6px}
#rrLoad .w p{margin:6px 0;font-size:15px;line-height:1.4;color:#ebe1e6}
#rrLoad .r{display:flex;align-items:center;gap:8px;margin:12px 0;flex-wrap:wrap;justify-content:center}
#rrLoad .r span{width:170px;text-align:left;font-weight:800}
#rrLoad .r button{font:800 16px system-ui;padding:8px 16px;border-radius:8px;border:0;background:#2c283c;color:#fff;cursor:pointer}
#rrLoad .r button.on{background:#ffc83c;color:#1e140a}
#rrLoad .bar{height:14px;background:#1e1c2c;border-radius:8px;overflow:hidden;margin:16px 0 6px}
#rrLoad .bar i{display:block;height:100%;width:0;background:#ff465a;transition:width .2s}
#rrLoad .st{font-size:14px;color:#c8c8d7;min-height:18px}
#rrLoad .go{margin-top:12px;font:900 24px system-ui;padding:12px 40px;border-radius:12px;border:0;background:#3c3850;color:#aaa}
#rrLoad .go.ready{background:#ffc83c;color:#1e140a;cursor:pointer}
</style>
<div class="c">
 <h1>RAGDOLL RUMBLE</h1>
 <div class="w"><b>⚠ PHOTOSENSITIVITY WARNING</b>
  <p>This game has <b style="display:inline;color:#fff;font-size:15px">IMPACT FRAMES</b>: quick black-and-white flashes on big hits and kills, plus screen shake. Some people can have seizures from flashing lights.</p>
  <p>You can turn impact frames <b style="display:inline;color:#fff;font-size:15px">OFF</b> right here, or any time in <b style="display:inline;color:#fff;font-size:15px">SETTINGS</b>. If you feel dizzy or unwell, stop playing.</p></div>
 <div class="r" data-k="impact"><span>Impact frames</span><button data-v="full">FULL</button><button data-v="soft">SOFT</button><button data-v="off">OFF</button></div>
 <div class="r" data-k="perf"><span>Performance mode</span><button data-v="0">OFF</button><button data-v="1">ON</button></div>
 <div class="bar"><i></i></div><div class="st">Loading...</div>
 <button class="go">LOADING...</button>
</div>`;
  document.body.appendChild(ov);
  const val = { impact: SET.impact === false ? 'off' : SET.impact === 'soft' ? 'soft' : 'full', perf: SET.perf ? '1' : '0' };
  const paint = () => ov.querySelectorAll('.r').forEach(r => r.querySelectorAll('button').forEach(b => b.classList.toggle('on', val[r.dataset.k] === b.dataset.v)));
  ov.querySelectorAll('.r button').forEach(b => b.onclick = () => {
    const k = b.parentNode.dataset.k; val[k] = b.dataset.v;
    if (k === 'impact') SET.impact = val.impact === 'off' ? false : val.impact === 'soft' ? 'soft' : true;
    else { SET.perf = val.perf === '1'; SET.autoPerf = false; try { perfApply(); } catch (e) { } }
    saveSet(); paint();
  });
  paint();
  // real steps: page loaded, fonts ready, then a few frames rendered (art is baked on the first frames)
  const bar = ov.querySelector('.bar i'), st = ov.querySelector('.st'), go = ov.querySelector('.go');
  const steps = [
    ['Loading the page...', () => document.readyState === 'complete'],
    ['Loading fonts...', () => !document.fonts || document.fonts.status === 'loaded'],
    ['Baking fighters, maps and blood...', () => true],
    ['Baking lights, shadows and depth of field...', () => { try { for (const c of ['#ffffff', '#ffc070', '#ff6a1a', '#ff3355', '#ffd080']) glowSprite(c); } catch (e) { } return true; }],
    ['Warming up the arena...', () => true],
  ];
  let i = 0, frames = 0;
  (function tick() {
    if (i < steps.length) {
      st.textContent = steps[i][0];
      if (steps[i][1]() && ++frames > 12) { i++; frames = 0; }
      bar.style.width = Math.round((i + frames / 13) / steps.length * 100) + '%';
      requestAnimationFrame(tick);
    } else {
      bar.style.width = '100%'; st.textContent = 'Ready!'; go.textContent = 'CONTINUE'; go.classList.add('ready');
      go.onclick = () => { try { Snd.ui(); } catch (e) { } ov.style.transition = 'opacity .4s'; ov.style.opacity = '0'; setTimeout(() => ov.remove(), 420); };
    }
  })();
})();
