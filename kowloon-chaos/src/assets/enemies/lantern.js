/* ============================================================
   LANTERN — 燈籠鬼 · PAPER LANTERN GHOST  (r 14)

   Festive red-and-gold paper lantern possessed by a grudge: pleated
   bamboo ribs, brass end-caps, a swaying 中國結 silk tassel and a
   warm candle glow bleeding through the paper. Tattered ghost tails
   trail underneath while furrowed brows and glowing eye slits grin.
   High-frequency jitter sway; the tassel lags a beat behind.

   Geometry contract: pure swarm chaser — no telegraphed attack,
   shadow (0, r+8, r*0.8), body ellipse 15×13.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'lantern', name: '燈籠鬼', en: 'PAPER LANTERN GHOST', col: '#ff3d5e' };

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const seed = e.seed;
  // high-frequency jitter sway — the lantern swings on its ghost tail
  const jit = Math.sin(t * 15 + seed * 9) * 0.09;
  const jitLag = Math.sin(t * 15 + seed * 9 - 1.1) * 0.16; // tassel drags behind

  h.contactShadow(ctx, 0, e.r + 8, e.r * 0.8);
  ctx.rotate(jit);

  /* --- tattered ghost tails underneath (3 tapering wisps) --- */
  ctx.fillStyle = flash ? '#fff' : 'rgba(255,120,160,0.5)';
  for (let i = 0; i < 3; i++) {
    const ox = (i - 1) * 6;
    const wob = Math.sin(t * 9 + seed + i * 2.1) * 3;
    const wob2 = Math.cos(t * 8 + seed + i * 1.7) * 3;
    ctx.beginPath();
    ctx.moveTo(ox - 4, 8);
    ctx.quadraticCurveTo(ox - 2 + wob, 16, ox - 3 + wob, 23 + i * 2);
    ctx.quadraticCurveTo(ox + wob2, 19, ox + 4 + wob2, 23 + i * 2);
    ctx.quadraticCurveTo(ox + 3 + wob, 15, ox + 4, 8);
    ctx.closePath();
    ctx.fill();
  }

  /* --- red silk tassel with 中國結 knot (lags the body sway) --- */
  ctx.save();
  ctx.translate(0, 13);
  ctx.rotate(jitLag * 0.6);
  ctx.strokeStyle = flash ? '#eee' : '#c21f3d'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const strand = Math.sin(t * 7 + seed + i) * 1.6;
    ctx.beginPath();
    ctx.moveTo(i * 1.6, 6);
    ctx.quadraticCurveTo(i * 2.2 + strand, 11, i * 2.6 + strand * 1.4, 16);
    ctx.stroke();
  }
  ctx.fillStyle = flash ? '#fff' : '#e8344f';
  ctx.beginPath(); ctx.ellipse(0, 17.5, 3.4, 4.4, 0, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 1.8);
  // knot: crossed loops + gold bead
  ctx.strokeStyle = flash ? '#eee' : '#a01028'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(-2, 4.5, 2, 0.4, Math.PI * 1.6); ctx.arc(2, 4.5, 2, Math.PI * 1.4, TAU + 0.4); ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : '#ffc400';
  ctx.beginPath(); ctx.arc(0, 5.5, 1.5, 0, TAU); ctx.fill();
  ctx.restore();

  /* --- paper body --- */
  ctx.fillStyle = flash ? '#fff' : '#ff3d5e';
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 13, 0, 0, TAU); ctx.fill();
  // cel shadow on the lower-right paper
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 13, 0, 0, TAU); ctx.clip();
  ctx.fillStyle = flash ? '#eee' : 'rgba(160,20,50,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 4, 14, 11, 0.2, 0, TAU); ctx.fill();
  // candle glow bleeding through the paper (gradient, no blur)
  const glow = ctx.createRadialGradient(-1, -1, 1, -1, -1, 12);
  glow.addColorStop(0, 'rgba(255,224,130,0.55)');
  glow.addColorStop(0.65, 'rgba(255,200,90,0.22)');
  glow.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 13, 0, 0, TAU); ctx.fill();
  ctx.restore();
  h.inkStroke(ctx, 3);

  /* --- pleated horizontal bamboo ribs --- */
  for (let i = 0; i < 5; i++) {
    const yy = -7.5 + i * 3.75;
    const bow = 2.6 * Math.sqrt(Math.max(0.15, 1 - (yy / 13) * (yy / 13)));
    ctx.strokeStyle = flash ? '#ddd' : 'rgba(150,18,46,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-13.4, yy); ctx.quadraticCurveTo(0, yy + bow * 0.55, 13.4, yy); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,235,190,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-12.6, yy + 1.2); ctx.quadraticCurveTo(0, yy + 1.2 + bow * 0.55, 12.6, yy + 1.2); ctx.stroke();
  }
  // vertical gold meridian threads
  ctx.strokeStyle = flash ? '#eee' : 'rgba(255,196,0,0.5)'; ctx.lineWidth = 1.2;
  for (const vx of [-7, 7]) {
    ctx.beginPath(); ctx.moveTo(vx, -11.4); ctx.quadraticCurveTo(vx * 1.25, 0, vx, 11.4); ctx.stroke();
  }

  /* --- brass end-caps with rivets --- */
  const brass = ctx.createLinearGradient(0, -17, 0, -12);
  brass.addColorStop(0, flash ? '#fff' : '#ffd76a');
  brass.addColorStop(1, flash ? '#eee' : '#c98a1e');
  ctx.fillStyle = brass;
  ctx.beginPath(); ctx.roundRect(-7, -17, 14, 5, 2); ctx.fill(); h.inkStroke(ctx, 2.2);
  ctx.fillStyle = flash ? '#eee' : '#e8a33d';
  ctx.beginPath(); ctx.roundRect(-6, 11, 12, 4.5, 2); ctx.fill(); h.inkStroke(ctx, 2.2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(-4.5, -15.4, 0.9, 0, TAU); ctx.arc(4.5, -15.4, 0.9, 0, TAU); ctx.fill();

  /* --- face: furrowed brows, glowing eye slits, toothy grin --- */
  for (const sx of [-1, 1]) {
    // glow behind the slit
    h.radialGlow(ctx, sx * 4.5, -1.5, 5, '255,224,130', 0.5);
    // slit eye
    ctx.fillStyle = flash ? '#fff' : '#ffec9e';
    ctx.beginPath(); ctx.ellipse(sx * 4.5, -1.5, 2.4, 1.5, sx * -0.18, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(sx * 4.5, -1.5, 2.4, 1.5, sx * -0.18, 0, TAU); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(sx * 4.5, -1.4, 0.9, 1.3, 0, 0, TAU); ctx.fill();
    // furrowed ink brow
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx * 7.6, -5.6); ctx.lineTo(sx * 2.6, -4); ctx.stroke();
  }
  // toothy grin
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, 4.6, 3.4, 0.12, Math.PI - 0.12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = flash ? '#eee' : '#fff6dc';
  ctx.beginPath(); ctx.rect(-2.6, 4.7, 5.2, 1.5); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-0.9, 4.7); ctx.lineTo(-0.9, 6.2); ctx.moveTo(0.9, 4.7); ctx.lineTo(0.9, 6.2); ctx.stroke();

}

export default { meta, draw };
