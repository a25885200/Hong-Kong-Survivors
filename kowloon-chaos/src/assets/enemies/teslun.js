/* ============================================================
   TESLUN — 特斯倫 · PEARL WHITE EV SEDAN  (r 34)

   Top-down sleek pearl-white futuristic electric sedan: dark
   panoramic glass roof, aerodynamic side mirrors, rubber tires and
   a full-width red rear tail-light bar. The nose carries an
   ORIGINAL generic horizontal cyber-grille LED bar — strictly no
   real-world badge or T-emblem. Rev-up strobes the high beams over
   the 700×30 CHARGE_TELE lane; the ram throws cyan wheel-arch
   sparks and trailing speed lines.

   Geometry contract: move → tele (0.85s, lane len 700 w 30 from
   e.r*0.6) → run (740 px/s, slight steer) → rec (0.7s). Shadow
   (0, r*0.7+8, r*1.1); body rotates to e.aim while committing.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'teslun', name: '特斯倫', en: 'TESLUN EV SEDAN', col: '#9ff4ff' };

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;                                    // 34
  const tele = e.phase === 'tele', run = e.phase === 'run';

  /* ---- charge lane telegraph (painted under the car) ---- */
  if (tele) h.drawChargeLane(ctx, e, 700, 30, t);

  h.contactShadow(ctx, 0, R * 0.7 + 8, R * 1.1);

  ctx.save();
  // body faces the locked charge aim while committing, idle facing otherwise
  ctx.rotate(tele || run ? e.aim : e.facing);

  /* ---- rubber tires ---- */
  ctx.fillStyle = '#15121f';
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.beginPath(); ctx.roundRect(sx * R * 0.62 - 5, sy * R * 0.86 - 6, 10, 12, 3); ctx.fill();
  }

  /* ---- pearl chassis ---- */
  const pg = ctx.createLinearGradient(-R * 0.78, 0, R * 0.78, 0);
  pg.addColorStop(0, flash ? '#eee' : '#c9d1e0');
  pg.addColorStop(0.45, flash ? '#fff' : '#eef1f7');
  pg.addColorStop(1, flash ? '#fff' : '#dfe4ee');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.roundRect(-R * 0.78, -R * 0.92, R * 1.56, R * 1.84, 12); ctx.fill();
  h.inkStroke(ctx, 3.4);
  // hood + trunk panel creases
  ctx.strokeStyle = 'rgba(120,132,158,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(R * 0.42, -R * 0.7); ctx.lineTo(R * 0.42, R * 0.7);
  ctx.moveTo(-R * 0.55, -R * 0.62); ctx.lineTo(-R * 0.55, R * 0.62);
  ctx.stroke();
  h.celSheen(ctx, -R * 0.6, -R * 0.84, R * 1.2, R * 0.14, 0.4, 4);

  /* ---- dark panoramic glass roof ---- */
  ctx.fillStyle = flash ? '#eee' : '#1c2338';
  ctx.beginPath(); ctx.roundRect(-R * 0.55, -R * 0.6, R * 1.1, R * 1.25, 9); ctx.fill();
  h.inkStroke(ctx, 2.4);
  ctx.fillStyle = 'rgba(159,244,255,0.22)';
  ctx.beginPath(); ctx.roundRect(-R * 0.42, -R * 0.48, R * 0.84, R * 0.4, 5); ctx.fill();
  // glass divider
  ctx.strokeStyle = 'rgba(159,244,255,0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-R * 0.5, R * 0.12); ctx.lineTo(R * 0.5, R * 0.12); ctx.stroke();

  /* ---- aerodynamic side mirrors ---- */
  ctx.fillStyle = flash ? '#eee' : '#aeb7c9';
  ctx.beginPath();
  ctx.roundRect(R * 0.76, -R * 0.52, R * 0.18, R * 0.12, 2);
  ctx.roundRect(-R * 0.94, -R * 0.52, R * 0.18, R * 0.12, 2);
  ctx.fill(); h.inkStroke(ctx, 1.8);

  /* ---- front cyber-grille LED bar (original — no badge) ---- */
  const grill = 0.55 + 0.45 * Math.sin(t * 10 + e.seed);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(0,229,255,${(0.35 + 0.5 * grill).toFixed(3)})`;
    ctx.beginPath(); ctx.roundRect(R * 0.66, -R * 0.34 + i * R * 0.17, R * 0.1, R * 0.1, 1.5); ctx.fill();
  }

  /* ---- headlights — strobe during rev-up, solid while running ---- */
  const lit = tele ? 0.55 + 0.45 * Math.sin(t * 22) : run ? 1 : 0.35;
  ctx.fillStyle = `rgba(255,244,180,${lit.toFixed(3)})`;
  ctx.beginPath(); ctx.roundRect(R * 0.6, -R * 0.62, 6, 10, 2); ctx.roundRect(R * 0.6, R * 0.62 - 10, 6, 10, 2); ctx.fill();
  if (tele) {
    // high-beam cones sweeping the lane
    ctx.fillStyle = `rgba(255,244,180,${(0.26 * lit).toFixed(3)})`;
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(R * 0.66, sy * R * 0.55);
      ctx.lineTo(R * 0.66 + 95, sy * R * 0.55 - 34);
      ctx.lineTo(R * 0.66 + 95, sy * R * 0.55 + 12);
      ctx.closePath(); ctx.fill();
    }
  }

  /* ---- full-width rear tail-light bar ---- */
  ctx.fillStyle = tele || run ? '#ff1744' : '#a02040';
  ctx.beginPath(); ctx.roundRect(-R * 0.8, -R * 0.5, 5, R, 2); ctx.fill();
  if (tele || run) h.radialGlow(ctx, -R * 0.78, 0, 14, '255,23,68', 0.4);

  /* ---- ram FX: charge-port glow, wheel-arch sparks, speed lines ---- */
  if (run) {
    ctx.fillStyle = `rgba(159,244,255,${(0.5 + 0.3 * Math.sin(t * 30)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(-R * 0.3, 0, 4, 0, TAU); ctx.fill();
    // cyan wheel-arch sparks skittering off the tires
    ctx.strokeStyle = 'rgba(159,244,255,0.85)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const wx = (i % 2 ? 1 : -1) * R * 0.62;
      const wy = (i < 2 ? -1 : i < 4 ? 0 : 1) * R * 0.86;
      const ph = (t * 26 + i * 2.7 + e.seed) % 1;
      const sx2 = wx - 6 - ph * 10, sy2 = wy + Math.sin(i * 5.1 + t * 20) * 4;
      ctx.globalAlpha = 1 - ph;
      ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 - 7, sy2 + 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // speed lines trailing the chassis
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ly = -R * 0.5 + i * R * 0.5;
      ctx.beginPath(); ctx.moveTo(-R * 0.95 - i * 6, ly); ctx.lineTo(-R * 0.95 - i * 6 - 22, ly); ctx.stroke();
    }
  }
  ctx.restore();
}

export default { meta, draw };
