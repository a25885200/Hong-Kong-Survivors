/* ============================================================
   誠哥李+x — SUPERMAN LI KA-SHING  (HK Super Boss)
   The property tycoon in a tailored dark navy business suit:
   peak lapels + shoulder pads, crisp white collar, crimson power
   tie with silk sheen, gold pocket square, luxury gold wristwatch
   kept raised in a "how time works for me" pose, iconic
   round-rimmed glasses with the white lens-glint crescent, and a
   confident billionaire smile (white teeth hint). Mixed ticker
   glyphs ($ 恒 % ▲) orbit him on the contract radii with a slight
   bob; a subtle gold aura shimmers during the 做大個市 / 大減價
   market phases.
   Scaled boss: design units inside e.bs (designR 42).
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'spcheung', name: '誠哥李+x', en: 'SUPERMAN LI KA-SHING', col: '#00e676', designR: 42 };

const SUIT = '#25355e', SHIRT = '#f2ecdb', TIE = '#b3261e', GOLD = '#ffc400', SKIN = '#e6b98c';
/* orbiting stock-ticker glyphs — mixed, same orbit radii as the $ trio */
const GLYPHS = ['$', '恒', '%', '▲'];

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, radialGlow, starGlint } = h;

  const s = e.bs || 1;
  const seed = e.seed || 0;
  const ph = e.phase;
  const mk = ph === 'market' || ph === 'marketTele';
  const sale = ph === 'sale' || ph === 'saleTele';
  const watchPose = ph === 'prop' || ph === 'propTele' || ph === 'rent' || ph === 'rentTele';

  /* ---- grounded contact shadow ---- */
  ctx.fillStyle = 'rgba(10,8,18,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.32, e.r * 0.95, e.r * 0.34, 0, 0, TAU);
  ctx.fill();

  /* ---- gold aura shimmer during the market/sale phases ---- */
  if (mk || sale) {
    radialGlow(ctx, 0, -8 * s, 48 * s, '255,196,0', 0.13 + 0.08 * Math.sin(t * 3 + seed));
    /* rising gold sparkles */
    ctx.fillStyle = 'rgba(255,213,74,0.7)';
    for (let i = 0; i < 3; i++) {
      const sp = (t * 0.7 + i * 0.33) % 1;
      const sx = Math.sin(i * 2.4 + seed) * 22 * s;
      ctx.globalAlpha = 0.7 * (1 - sp);
      ctx.beginPath(); ctx.arc(sx, 18 * s - sp * 44 * s, 1.3 * s, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---- floating gold tickers orbiting the suit (contract radii) ---- */
  ctx.save();
  ctx.font = '700 ' + Math.round(10 * s) + 'px Fredoka, "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const a = t * 1.3 + i * TAU / 3 + seed;
    ctx.fillStyle = 'rgba(255,196,0,' + (0.4 + 0.25 * Math.sin(t * 3 + i)).toFixed(3) + ')';
    const bob = Math.sin(t * 2.2 + i * 1.7) * 2.5 * s;
    ctx.fillText(GLYPHS[i % GLYPHS.length], Math.cos(a) * 30 * s, -14 * s + Math.sin(a) * 16 * s + bob);
  }
  ctx.restore();

  /* ---- navy suit torso ---- */
  ctx.beginPath();
  ctx.moveTo(-19 * s, 16 * s);
  ctx.quadraticCurveTo(-22 * s, -10 * s, -12 * s, -18 * s);
  ctx.lineTo(12 * s, -18 * s);
  ctx.quadraticCurveTo(22 * s, -10 * s, 19 * s, 16 * s);
  ctx.quadraticCurveTo(0, 23 * s, -19 * s, 16 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : SUIT;
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s; ctx.lineJoin = 'round'; ctx.stroke();

  /* ---- shoulder pads ---- */
  ctx.fillStyle = flash ? '#eee' : h.shade(SUIT, 0.1);
  ctx.beginPath(); ctx.roundRect(-20.5 * s, -17.5 * s, 9.5 * s, 4.5 * s, [3 * s, 3 * s, 1 * s, 1 * s]); ctx.fill(); inkStroke(ctx, 1.5 * s);
  ctx.beginPath(); ctx.roundRect(11 * s, -17.5 * s, 9.5 * s, 4.5 * s, [3 * s, 3 * s, 1 * s, 1 * s]); ctx.fill(); inkStroke(ctx, 1.5 * s);

  /* ---- shirt V + collar points ---- */
  ctx.fillStyle = flash ? '#fff' : SHIRT;
  ctx.beginPath(); ctx.moveTo(-7 * s, -16 * s); ctx.lineTo(0, 2 * s); ctx.lineTo(7 * s, -16 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6.5 * s, -16 * s); ctx.lineTo(0, -12.6 * s); ctx.lineTo(-3.6 * s, -9.6 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.1 * s);
  ctx.beginPath(); ctx.moveTo(6.5 * s, -16 * s); ctx.lineTo(0, -12.6 * s); ctx.lineTo(3.6 * s, -9.6 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.1 * s);

  /* ---- crimson power tie (silk sheen) ---- */
  ctx.fillStyle = flash ? '#fff' : TIE;
  ctx.beginPath();
  ctx.moveTo(-2.4 * s, -14 * s); ctx.lineTo(2.4 * s, -14 * s); ctx.lineTo(1.6 * s, 6 * s); ctx.lineTo(0, 9 * s); ctx.lineTo(-1.6 * s, 6 * s);
  ctx.closePath(); ctx.fill();
  /* knot + sheen */
  ctx.fillStyle = flash ? '#eee' : h.shade(TIE, -0.22);
  ctx.beginPath(); ctx.moveTo(-2.4 * s, -14 * s); ctx.lineTo(2.4 * s, -14 * s); ctx.lineTo(1.7 * s, -10.8 * s); ctx.lineTo(-1.7 * s, -10.8 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.9 * s;
  ctx.beginPath(); ctx.moveTo(-1 * s, -9.5 * s); ctx.lineTo(-0.5 * s, 5.5 * s); ctx.stroke();

  /* ---- peak lapels ---- */
  ctx.fillStyle = flash ? '#eee' : h.shade(SUIT, -0.3);
  ctx.beginPath(); ctx.moveTo(-10.5 * s, -16.5 * s); ctx.lineTo(-2.5 * s, -13 * s); ctx.lineTo(-6.5 * s, -2.5 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.3 * s);
  ctx.beginPath(); ctx.moveTo(10.5 * s, -16.5 * s); ctx.lineTo(2.5 * s, -13 * s); ctx.lineTo(6.5 * s, -2.5 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.3 * s);
  /* suit button */
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(3.4 * s, 6 * s, 1 * s, 0, TAU); ctx.fill();

  /* ---- gold pocket square (folded point) ---- */
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(-14 * s, -6 * s); ctx.lineTo(-12.6 * s, -8.6 * s); ctx.lineTo(-11.2 * s, -6.4 * s); ctx.lineTo(-9.8 * s, -8.2 * s); ctx.lineTo(-9 * s, -6 * s); ctx.closePath(); ctx.fill();
  ctx.fillRect(-14 * s, -6 * s, 5 * s, 3 * s);
  inkStroke(ctx, 1 * s);

  /* ---- luxury gold watch — raised for the "time" pose ---- */
  if (watchPose) {
    /* forearm bent across the chest, face presented */
    ctx.strokeStyle = flash ? '#fff' : SUIT; ctx.lineWidth = 4.2 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13 * s, 3 * s); ctx.lineTo(5.5 * s, -4.5 * s); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(4.6 * s, -5.6 * s, 2.3 * s, 0, TAU); ctx.fill(); inkStroke(ctx, 1.2 * s);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(7.4 * s, -2.8 * s, 3 * s, 0, TAU); ctx.fill(); inkStroke(ctx, 1.3 * s);
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath(); ctx.arc(7.4 * s, -2.8 * s, 1.9 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8 * s;
    ctx.beginPath(); ctx.moveTo(7.4 * s, -2.8 * s); ctx.lineTo(7.4 * s, -4.2 * s); ctx.moveTo(7.4 * s, -2.8 * s); ctx.lineTo(8.5 * s, -2.4 * s); ctx.stroke();
    starGlint(ctx, 9.4 * s, -4.8 * s, 2.6 * s, '255,255,255', 0.7 + 0.3 * Math.sin(t * 6));
  } else {
    /* cuff watch at the wrist */
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(15 * s, 6 * s, 2.6 * s, 0, TAU); ctx.fill(); inkStroke(ctx, 1.1 * s);
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath(); ctx.arc(15 * s, 6 * s, 1.5 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.8 * s;
    ctx.beginPath(); ctx.arc(14.4 * s, 5.4 * s, 1 * s, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
  }

  /* ---- head ---- */
  ctx.beginPath(); ctx.arc(0, -27 * s, 11 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : SKIN; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.stroke();
  /* hair sweep + part shine */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, -30 * s, 10.4 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.arc(0, -31 * s, 7.6 * s, Math.PI * 1.25, Math.PI * 1.5); ctx.stroke();

  /* ---- round-rim glasses + lens glint crescent ---- */
  for (const gx of [-4.4, 4.4]) {
    ctx.fillStyle = 'rgba(200,220,255,0.14)';
    ctx.beginPath(); ctx.arc(gx * s, -26.5 * s, 3.6 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.arc(gx * s, -26.5 * s, 3.6 * s, 0, TAU); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-0.8 * s, -26.5 * s); ctx.lineTo(0.8 * s, -26.5 * s); ctx.stroke();
  if (!flash) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.arc(-5.4 * s, -27.5 * s, 1.6 * s, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(3.6 * s, -27.8 * s, 1.1 * s, Math.PI * 1.15, Math.PI * 1.65); ctx.stroke();
  }

  /* ---- confident billionaire smile (white teeth hint) ---- */
  ctx.fillStyle = '#fdf6f0';
  ctx.beginPath(); ctx.arc(0, -22.4 * s, 3.3 * s, 0.3, Math.PI - 0.3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.arc(0, -22.5 * s, 4 * s, 0.25, Math.PI - 0.25); ctx.stroke();
  /* smile crease + chin dimple */
  ctx.lineWidth = 1 * s;
  ctx.beginPath(); ctx.moveTo(-4.6 * s, -23.4 * s); ctx.lineTo(-5.2 * s, -22.2 * s); ctx.moveTo(4.6 * s, -23.4 * s); ctx.lineTo(5.2 * s, -22.2 * s); ctx.stroke();
}

export default { meta, draw };
