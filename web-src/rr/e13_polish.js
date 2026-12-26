
// ================================================================
//  v12 polish: a soft bloom pass so lights, muzzle flashes, neon and
//  blood glow like a console game. Quarter-resolution, only on HIGH
//  effects and when the browser supports canvas filters.
// ================================================================
const BLOOM = { a: document.createElement('canvas'), b: document.createElement('canvas'), ok: true, slowT: 0 };
function drawBloom(rdt) {
  if (!IFILTER || !BLOOM.ok || PLAIN) return;
  const t0 = performance.now();
  const w = Math.max(2, (cv.width / 4) | 0), h = Math.max(2, (cv.height / 4) | 0), A = BLOOM.a, B = BLOOM.b;
  if (A.width !== w || A.height !== h) { A.width = B.width = w; A.height = B.height = h; }
  const ga = A.getContext('2d'), gb = B.getContext('2d');
  // keep only the bright parts
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.globalCompositeOperation = 'source-over'; ga.filter = 'brightness(.75) contrast(3.2) saturate(1.4)';
  ga.drawImage(cv, 0, 0, w, h); ga.filter = 'none';
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.clearRect(0, 0, w, h); gb.filter = 'blur(' + Math.max(2, (w / 160) | 0) + 'px)'; gb.drawImage(A, 0, 0); gb.filter = 'none';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .38;
  ctx.drawImage(B, 0, 0, cv.width, cv.height); ctx.restore();
  // a slow machine turns it off by itself rather than dropping frames
  const ms = performance.now() - t0;
  BLOOM.slowT = ms > 6 ? BLOOM.slowT + rdt : Math.max(0, BLOOM.slowT - rdt);
  if (BLOOM.slowT > 3) BLOOM.ok = false;
}
