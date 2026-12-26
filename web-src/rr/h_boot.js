// ---------------- boot ----------------
SET.slots.forEach((s, i) => { if (i === 0) s.mode = 'kb'; else if (s.mode !== 'off' && s.mode !== 'cpu') s.mode = 'cpu'; });
$('hostBtn').onclick = $('hostBtn2').onclick = () => { Snd.ui(); netHost(); };
$('joinBtn').onclick = () => { Snd.ui(); SET.netName = $('joinName').value.trim(); saveSet(); netJoin($('joinCode').value, SET.netName); };
$('copyLink').onclick = () => { const i = $('netLink'); i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand('copy'); } $('copyLink').querySelector('span').textContent = 'COPIED!'; setTimeout(() => $('copyLink').querySelector('span').textContent = 'COPY LINK', 1400); };
$('joinName').value = SET.netName || '';
startAttract(); showScreen('scrMain');
{ const m = /room=(\d+)/.exec(location.hash); if (m && +m[1] >= 1 && +m[1] <= ROOM_N) roomJoin(+m[1]); }
{ const m = /join=([A-Za-z0-9]+)/.exec(location.hash); if (m) { $('joinCode').value = m[1].toUpperCase(); showScreen('scrJoin'); netSetStatus('Type your name and press JOIN.'); } }
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
window.__RR = { NET, netHost, netJoin, G, SET, startMatch, MAPS, WEAPONS, resetWorld, step, Player, spawnBomb, spawnCore, becomeTitan, startRound, afterRound };

$('fsBtn').onclick = () => { Snd.ui(); if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); };
document.addEventListener('fullscreenchange', () => { $('fsBtn').firstChild.textContent = document.fullscreenElement ? 'WINDOWED' : 'FULLSCREEN'; });
