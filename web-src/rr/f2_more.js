// ================================================================
//  SHOP v2 (hats, outfits, shoes, finishers, paints, trails), locker trail row, daily streak, trail hooks
// ================================================================
{
  const LIST = { hat: HATS, top: TOPS, shoe: SHOES, fin: FINISHERS, paint: PAINTS, trail: TRAILS };
  const SLOT = { hat: 0, top: 1, shoe: 2, fin: 3, paint: 4, trail: 5 };
  const TABS = [['hat', 'HATS'], ['top', 'OUTFITS'], ['shoe', 'SHOES'], ['paint', 'PAINTS'], ['trail', 'TRAILS'], ['fin', 'FINISHERS']];
  SHOP.tab = 'hat';
  itemPrice = function (kind, i) { return (LIST[kind][i - 1] || {}).p || 0; };
  buildShop = function () {
    coinUI(); const tabs = $('shopTabs'); tabs.innerHTML = '';
    for (const [k, n] of TABS) { const b = document.createElement('button'); b.textContent = n; if (k === SHOP.tab) b.className = 'on'; b.onclick = () => { SHOP.tab = k; Snd.ui(); buildShop(); }; tabs.appendChild(b); }
    const grid = $('shopGrid'); grid.innerHTML = ''; const base = COLORS[SET.slots[0].color].c, me = cosOk(SET.slots[0].cos), kind = SHOP.tab, k = SLOT[kind];
    const list = LIST[kind].map((t, i) => [t, i + 1]).filter(([t, i]) => (kind === 'hat' || kind === 'top' || kind === 'shoe') ? i > 20 : true);
    for (const [it, i] of list) {
      const own = owns(kind, i), d = document.createElement('div'); d.className = 'shopItem' + (own ? ' owned' : ''); const eq = me[k] === i;
      d.innerHTML = `<canvas width="192" height="192"></canvas><b>${esc(it.n.toUpperCase())}</b><button>${own ? (eq ? 'EQUIPPED' : 'EQUIP') : '<i class="coinI"></i>' + it.p}</button>`;
      const cv = d.querySelector('canvas'), arr = [0, 0, 0, 0, 0, 0];
      if (kind === 'fin') { const g = cv.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, 192, 192); F3.length = 0; try { it.d(96, 110, base); } catch (e) { } for (let t = 0; t < 14; t++) f3Tick(.04); f3Draw(g); F3.length = 0; }
      else if (kind === 'trail') { const g = cv.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, 192, 192); const c = it.c === 'body' ? base : it.c === 'rainbow' ? '#ff6bd0' : it.c; for (let j = 0; j < 9; j++) { glow(g, 30 + j * 16, 110 + Math.sin(j) * 12, 16 - j, c, .8 - j * .07); } g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = '900 15px sans-serif'; g.textAlign = 'center'; g.fillText(it.n.toUpperCase(), 96, 60); }
      else { arr[k] = i; drawShopPrev(cv, arr, kind === 'paint' ? paintCol(i, 1, 0) : base); }
      const btn = d.querySelector('button'); if (!own && PROF.coins < it.p) btn.disabled = true;
      btn.onclick = () => {
        if (!own) { if (PROF.coins < it.p) return; PROF.coins -= it.p; PROF.own[kind].push(i); Snd.win && Snd.win(); coinToast('UNLOCKED · ' + it.n.toUpperCase()); }
        const s = SET.slots[0]; s.cos = cosOk(s.cos); s.cos[k] = eq ? 0 : i; saveSet(); saveProf(); buildShop();
      };
      grid.appendChild(d);
    }
  };
  buildLocker = function () {
    const s = SET.slots[LK.slot], el = $('lockRows'); el.innerHTML = ''; s.cos = cosOk(s.cos); const bot = s.mode === 'cpu';
    [['HAT', HATS, 'hat'], ['OUTFIT', TOPS, 'top'], ['SHOES', SHOES, 'shoe'], ['FINISHER', FINISHERS, 'fin'], ['PAINT', PAINTS, 'paint'], ['TRAIL', TRAILS, 'trail']].forEach(([lab, list, kind], k) => {
      const d = document.createElement('div'), v = s.cos[k], have = list.map((_, i) => i + 1).filter(i => bot || owns(kind, i)), tot = list.length;
      d.innerHTML = `<small>${lab} <span style="opacity:.5">${have.length}/${tot} OWNED</span></small><div class="cyc"><button data-d="-1">◀</button><div>${v ? list[v - 1].n.toUpperCase() : 'NONE'}</div><button data-d="1">▶</button></div>`;
      d.querySelectorAll('button').forEach(b => b.onclick = () => { const opts = [0, ...have], i = Math.max(0, opts.indexOf(s.cos[k])); s.cos[k] = opts[(i + +b.dataset.d + opts.length) % opts.length]; Snd.ui(); saveSet(); buildLocker(); if (k === 3 && s.cos[3]) lockFinPreview(); });
      el.appendChild(d);
    });
    if (LK.p) LK.p.cos = s.cos;
  };
  $('lockRand').onclick = () => { const s0 = SET.slots[LK.slot]; s0.cos = cosRandom(); if (s0.mode !== 'cpu') Object.entries(SLOT).forEach(([kk, i]) => { if (!owns(kk, s0.cos[i])) s0.cos[i] = 0; }); Snd.ui(); saveSet(); buildLocker(); };
  $('lockClear').onclick = () => { SET.slots[LK.slot].cos = [0, 0, 0, 0, 0, 0]; Snd.ui(); saveSet(); buildLocker(); };
  // daily streak box on the challenge board
  const baseChal = buildChal;
  buildChal = function () {
    baseChal();
    let box = $('streakBox');
    if (!box) { box = document.createElement('div'); box.id = 'streakBox'; box.className = 'chal'; box.style.margin = '0 0 12px'; const col = document.querySelector('#scrChal .chalCol'); col.parentNode.insertBefore(box, col); }
    const day = Math.min(PROF.streak || 1, STREAK.length), done = PROF.claimedDay === streakDay();
    box.innerHTML = `<div class="row" style="justify-content:space-between;margin:0"><b>🔥 DAILY STREAK · DAY ${PROF.streak || 1}</b><small>Come back every day: the reward grows for 7 days</small></div><div class="row" style="gap:6px;margin:8px 0;flex-wrap:wrap">${STREAK.map((c, i) => `<span class="coinPill" style="opacity:${i + 1 < day ? .45 : 1};${i + 1 === day ? 'outline:2px solid #ffb21e' : ''}"><i></i>${c}</span>`).join('')}</div><button ${done ? 'disabled' : ''}>${done ? 'CLAIMED · COME BACK TOMORROW' : 'CLAIM ' + STREAK[day - 1] + ' COINS'}</button>`;
    box.querySelector('button').onclick = () => { if (streakClaim()) { Snd.win && Snd.win(); buildChal(); } };
  };
  // a red dot on CHALLENGES when today's streak reward is waiting
  { const b = $('chalBtn'); if (b && PROF.claimedDay !== streakDay()) b.style.boxShadow = '0 0 0 3px #ff3c3c'; const oc = b.onclick; b.onclick = (e) => { b.style.boxShadow = ''; oc && oc(e); }; }
  // trails follow fighters; finishers get the victim's colour (blood geyser)
  const baseDraw = drawPlayer;
  drawPlayer = function (g, p) { try { trailFx(p, p.cos && p.cos[4] ? paintCol(p.cos[4], G.t, p.idx) : p.color); } catch (e) { } return baseDraw(g, p); };
  const baseMaybe = maybeFinisher;
  maybeFinisher = function (victim, killer) { G._finVictim = victim && victim.color; return baseMaybe(victim, killer); };
  if (typeof cineStart === 'function') { const baseCine = cineStart; cineStart = function (v, killer, o) { G._finVictim = v && v.color; return baseCine(v, killer, o); }; }
}
