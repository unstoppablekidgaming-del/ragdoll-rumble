
// ================================================================
//  v13: finishers are the six cutscenes only (the same six as the
//  Roblox version). The old effect-only finishers are gone; anything
//  bought or equipped before is moved to the cutscene it already played.
// ================================================================
(function () {
  const MAP = [0];
  const keep = FINISHERS.filter(F => F.cine);
  for (let id = 1; id <= FINISHERS.length; id++) { const mv = cineMoveFor(id); MAP[id] = keep.findIndex(F => F.cine === mv) + 1 || 1; }
  FINISHERS.length = 0;
  for (const F of keep) { F.d = () => { }; FINISHERS.push(F); }
  if (!PROF.finV13) {
    PROF.finV13 = 1;
    try { const own = PROF.own.fin || []; PROF.own.fin = [...new Set(own.map(id => MAP[id] || 1))]; } catch (e) { }
    try { for (const s of SET.slots) if (s.cos && s.cos[3] > 0) s.cos[3] = MAP[s.cos[3]] || 1; saveSet(); } catch (e) { }
    saveProf();
  }
})();
// the cutscene shows its own name; no extra particle show afterwards
finisherFx = function () { };
