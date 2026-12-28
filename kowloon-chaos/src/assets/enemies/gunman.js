/* ============================================================
   GUNMAN — 賊王手下 · GETAWAY GUNMAN  (r 20)

   White-ski-mask heist accomplice of the 賊王: dark tactical
   bomber jacket, cargo pants, duffel-bag strap and a gold-trimmed
   assault rifle aimed along e.aim. During the 0.5s 'aim' wind-up
   a thin red laser-dot sight line (len 560, w 8) paints the
   round's exact lane from the muzzle at (x, y-10) — the same
   origin/length updateGunman publishes as e.atkDbg.

   Geometry contract: strafe/keep-range at 380 → aim (0.5s,
   laser + akround at 720 px/s). Body art scales by e.bs.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'gunman', name: '賊王手下', en: 'GETAWAY GUNMAN', col: '#f2efe4' };

const JACKET = '#101319', TROUSER = '#181b26', MASK = '#f2efe4', GOLD = '#ffc400';

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const s = e.bs || 1;
  const aim = e.aim !== undefined ? e.aim : e.facing;
  const aiming = e.phase === 'aim';
  const k = aiming ? Math.min(1, Math.max(0, 1 - e.phT / 0.5)) : 0;

  /* ---- laser-dot sight line (painted under the body) ---- */
  if (aiming) {
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate(aim);
    const pk = 0.55 + 0.45 * Math.sin(t * 26);
    ctx.strokeStyle = `rgba(255,40,60,${(0.3 + 0.35 * k) * pk + 0.15})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(560, 0); ctx.stroke();
    ctx.strokeStyle = `rgba(255,140,140,${0.4 + 0.4 * k})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(560, 0); ctx.stroke();
    // laser dot at the far end + muzzle charge shimmer
    h.radialGlow(ctx, 560, 0, 9, '255,40,60', 0.4 + 0.3 * k);
    ctx.fillStyle = '#ff283c';
    ctx.beginPath(); ctx.arc(560, 0, 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(560, 0, 1, 0, TAU); ctx.fill();
    if (k > 0.55) h.starGlint(ctx, 26 * s, 0, 4 + k * 4, '255,213,74', (k - 0.55) * 2);
    ctx.restore();
  }

  /* ---- grounded contact shadow ---- */
  h.contactShadow(ctx, 0, 26 * s, 14 * s);

  /* ---- cargo-pant legs with a walking step ---- */
  const step = Math.sin(t * 9 + e.seed) * 3.4 * s;
  ctx.strokeStyle = INK; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6 * s, 10 * s); ctx.lineTo(-6 * s + step * 0.4, 26 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6 * s, 10 * s); ctx.lineTo(6 * s - step * 0.4, 26 * s); ctx.stroke();
  ctx.strokeStyle = flash ? '#fff' : TROUSER; ctx.lineWidth = 3.8 * s;
  ctx.beginPath(); ctx.moveTo(-6 * s, 10 * s); ctx.lineTo(-6 * s + step * 0.4, 26 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6 * s, 10 * s); ctx.lineTo(6 * s - step * 0.4, 26 * s); ctx.stroke();
  // cargo pocket flaps
  ctx.fillStyle = flash ? '#eee' : '#23283a';
  ctx.beginPath();
  ctx.roundRect(-9.5 * s, 13 * s, 5 * s, 4 * s, 1.5 * s);
  ctx.roundRect(4.5 * s, 13 * s, 5 * s, 4 * s, 1.5 * s);
  ctx.fill();

  /* ---- dark tactical bomber jacket ---- */
  ctx.beginPath();
  ctx.moveTo(-14 * s, 12 * s);
  ctx.quadraticCurveTo(-16 * s, -8 * s, -9 * s, -14 * s);
  ctx.lineTo(9 * s, -14 * s);
  ctx.quadraticCurveTo(16 * s, -8 * s, 14 * s, 12 * s);
  ctx.quadraticCurveTo(0, 17 * s, -14 * s, 12 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#fff' : JACKET;
  ctx.fill();
  h.inkStroke(ctx, 2.4 * s);
  // collar + zip line
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.moveTo(0, -13 * s); ctx.lineTo(0, 12 * s); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#1c2130';
  ctx.beginPath();
  ctx.moveTo(-9 * s, -14 * s); ctx.lineTo(-3 * s, -10 * s); ctx.lineTo(-9 * s, -8 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9 * s, -14 * s); ctx.lineTo(3 * s, -10 * s); ctx.lineTo(9 * s, -8 * s); ctx.closePath(); ctx.fill();

  /* ---- duffel-bag strap + bag bulge ---- */
  ctx.strokeStyle = flash ? '#ddd' : '#3a3245'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(-8 * s, -12 * s); ctx.lineTo(10 * s, 10 * s); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#4a4130';
  ctx.beginPath(); ctx.roundRect(9 * s, 4 * s, 9 * s, 11 * s, 3 * s); ctx.fill();
  h.inkStroke(ctx, 1.8 * s);
  ctx.fillStyle = flash ? '#ddd' : GOLD;
  ctx.beginPath(); ctx.arc(13.5 * s, 9.5 * s, 1.3 * s, 0, TAU); ctx.fill();

  /* ---- white ski mask ---- */
  ctx.fillStyle = flash ? '#fff' : MASK;
  ctx.beginPath(); ctx.arc(0, -21 * s, 8.6 * s, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 2.2 * s);
  // knit seam
  ctx.strokeStyle = 'rgba(18,13,29,0.25)'; ctx.lineWidth = 1 * s;
  ctx.beginPath(); ctx.moveTo(0, -29.4 * s); ctx.lineTo(0, -26 * s); ctx.stroke();
  // eye + mouth holes
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(-3.2 * s, -22 * s, 1.9 * s, 2.6 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3.2 * s, -22 * s, 1.9 * s, 2.6 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -17.4 * s, 2.2 * s, 1.3 * s, 0, 0, TAU); ctx.fill();
  // fierce brows above the eye holes
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5.4 * s, -25.4 * s); ctx.lineTo(-1.6 * s, -24.2 * s);
  ctx.moveTo(5.4 * s, -25.4 * s); ctx.lineTo(1.6 * s, -24.2 * s);
  ctx.stroke();

  /* ---- gold-trimmed assault rifle along e.aim ---- */
  ctx.save();
  ctx.translate(8 * s, -8 * s);
  ctx.rotate(aim);
  // stock + receiver + mag
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(-8 * s, -1.8 * s, 6 * s, 4 * s);
  ctx.fillRect(5 * s, 1.6 * s, 4 * s, 6.4 * s);
  ctx.fillStyle = INK;
  ctx.fillRect(-3 * s, -2.2 * s, 24 * s, 4.4 * s);
  // barrel + handguard
  ctx.fillRect(19 * s, -1.2 * s, 7 * s, 2.4 * s);
  // gold trim along the receiver top
  ctx.strokeStyle = flash ? '#fff' : GOLD; ctx.lineWidth = 1.1 * s;
  ctx.beginPath(); ctx.moveTo(-3 * s, -2.2 * s); ctx.lineTo(19 * s, -2.2 * s); ctx.stroke();
  // grip + front sight
  ctx.fillStyle = INK;
  ctx.fillRect(0, 2.2 * s, 3 * s, 4.5 * s);
  ctx.fillRect(23 * s, -3.4 * s, 1.6 * s, 2.4 * s);
  ctx.restore();
}

export default { meta, draw };
