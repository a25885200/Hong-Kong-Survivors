/* ============================================================
   紅VAN霸王 — TURBO RED MINIBUS  (milestone boss)
   Oversized iconic HK 16-seat 紅色小巴 red public light bus:
   cream-white roof, crimson body, yellow waist stripe, 旺角↔佐敦
   destination placard, 紅VAN roof sign, angry furrowed wiper-brow
   windshield eyes, dual glowing headlights (radial-gradient wash,
   never shadowBlur), chrome dual rear exhausts with heat shimmer,
   route badge 16, wheel arches, side mirrors and bumper detail.
   Sub-state via e.charge: drive | tele | run | rec — tele rev-shakes
   on sin(t*30) with exhaust puffs, run streaks white speed lines.
   Design units (designR null → e.bs = 1, plain design space).
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'bossvan', name: '紅VAN霸王', en: 'TURBO RED MINIBUS', col: '#ff1744', designR: null };

/* Body palette (flash swaps the main panels to white). */
const CRIMSON = '#e8232f', CREAM = '#f5efdd', STRIPE = '#ffc400', GLASS = '#9fd8e8';

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, contactShadow, radialGlow, celSheen, cnText } = h;

  const charge = e.charge || 'drive';
  const flip = Math.cos(e.facing || 0) < 0 ? -1 : 1;
  const rev = charge === 'tele' ? Math.sin(t * 30) * 2 : 0;   // violent rev shake
  const hg = charge === 'tele' || charge === 'run';            // headlight glow on
  const acc = (e.pal && e.pal.col) || STRIPE;                   // palette accent (badge ring)

  const F = (c) => (flash ? '#fff' : c);                        // flash panel helper

  /* ---- grounded contact shadow ---- */
  contactShadow(ctx, 0, 44, 62, 0.4);

  ctx.save();
  ctx.translate(rev, 0);
  ctx.scale(flip, 1);

  /* ---- dual chrome rear exhausts (behind the body) ---- */
  for (const ey of [17, 24]) {
    ctx.fillStyle = flash ? '#fff' : '#cfd6dd';
    ctx.beginPath(); ctx.ellipse(-56, ey, 4.4, 2.8, 0, 0, TAU); ctx.fill(); inkStroke(ctx, 1.8);
    ctx.fillStyle = '#241c2e';
    ctx.beginPath(); ctx.ellipse(-57, ey, 2.2, 1.4, 0, 0, TAU); ctx.fill();
  }
  /* heat shimmer wisps above the pipes (drive/tele only) */
  if (charge !== 'run') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const wy = 12 - i * 6 + Math.sin(t * 6 + i * 2) * 1.5;
      ctx.beginPath();
      ctx.moveTo(-57, wy + 5);
      ctx.quadraticCurveTo(-59 + Math.sin(t * 5 + i) * 2, wy, -56 + Math.sin(t * 4 + i) * 2.5, wy - 6);
      ctx.stroke();
    }
  }

  /* ---- wheel arches (fender lips over the tyres) ---- */
  ctx.fillStyle = flash ? '#eee' : '#9c1220';
  for (const wx of [-33, 33]) {
    ctx.beginPath(); ctx.arc(wx, 28, 12.5, Math.PI, TAU); ctx.closePath(); ctx.fill();
    inkStroke(ctx, 2.2);
  }

  /* ---- wheels: dark rubber + hub caps ---- */
  ctx.fillStyle = F('#191423');
  ctx.beginPath(); ctx.roundRect(-44, 26, 22, 16, 6); ctx.roundRect(22, 26, 22, 16, 6); ctx.fill(); inkStroke(ctx, 3);
  ctx.fillStyle = flash ? '#ddd' : '#3a3245';
  for (const wx of [-33, 33]) { ctx.beginPath(); ctx.arc(wx, 34, 3.6, 0, TAU); ctx.fill(); }

  /* ---- crimson body ---- */
  ctx.fillStyle = F(CRIMSON);
  ctx.beginPath(); ctx.roundRect(-52, -34, 104, 66, 14); ctx.fill(); inkStroke(ctx, 3.8);
  /* cel shade along the lower flank */
  ctx.fillStyle = flash ? '#eee' : h.shade(CRIMSON, -0.22);
  ctx.beginPath(); ctx.roundRect(-52, 14, 104, 18, [0, 0, 14, 14]); ctx.fill();
  /* door seams + handles */
  ctx.strokeStyle = 'rgba(18,13,29,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-16, -10); ctx.lineTo(-16, 22); ctx.moveTo(16, -10); ctx.lineTo(16, 22); ctx.stroke();
  ctx.fillStyle = 'rgba(18,13,29,0.5)';
  ctx.beginPath(); ctx.arc(-20, 0, 1.6, 0, TAU); ctx.arc(20, 0, 1.6, 0, TAU); ctx.fill();

  /* ---- cream roof band ---- */
  ctx.fillStyle = F(CREAM);
  ctx.beginPath(); ctx.roundRect(-52, -34, 104, 22, [14, 14, 0, 0]); ctx.fill(); inkStroke(ctx, 3);
  celSheen(ctx, -46, -31.5, 92, 3, 0.5, 1.5);

  /* ---- yellow waist stripe ---- */
  ctx.fillStyle = flash ? '#eee' : STRIPE;
  ctx.beginPath(); ctx.roundRect(-52, 4, 104, 8, 3); ctx.fill(); inkStroke(ctx, 2.2);
  celSheen(ctx, -49, 5.2, 98, 2.2, 0.4, 1);

  /* ---- windshield: glass, 旺角↔佐敦 placard, wiper brows, eyes ---- */
  ctx.fillStyle = flash ? '#eee' : GLASS;
  ctx.beginPath(); ctx.roundRect(-36, -30, 72, 20, 6); ctx.fill(); inkStroke(ctx, 2.8);
  /* diagonal glass sheen */
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.moveTo(-30, -12); ctx.lineTo(-16, -28); ctx.lineTo(-8, -28); ctx.lineTo(-22, -12); ctx.closePath(); ctx.fill();
  /* destination placard on the windshield header */
  ctx.fillStyle = '#2a2135';
  ctx.beginPath(); ctx.roundRect(-20, -30.5, 40, 7.5, 2); ctx.fill(); inkStroke(ctx, 1.6);
  cnText(ctx, '旺角↔佐敦', 0, -26.6, 5.6, '#ffd97a', { stroke: false });
  /* angry furrowed wiper-brow strokes */
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-30, -26); ctx.lineTo(-10, -21); ctx.moveTo(30, -26); ctx.lineTo(10, -21); ctx.stroke();
  /* windshield eyes with glints */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-16, -18, 3, 0, TAU); ctx.arc(16, -18, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-17, -19, 0.9, 0, TAU); ctx.arc(15, -19, 0.9, 0, TAU); ctx.fill();

  /* ---- headlight glow: layered radial gradients (no shadowBlur) ---- */
  if (hg) {
    radialGlow(ctx, 48, 12, 32, '255,224,130', 0.5);
    radialGlow(ctx, 48, 12, 14, '255,246,180', 0.75);
    radialGlow(ctx, -48, 12, 20, '255,213,74', 0.35);
  }
  ctx.fillStyle = hg ? '#fff59d' : '#ffd54a';
  ctx.beginPath(); ctx.ellipse(46, 12, 7, 9, 0, 0, TAU); ctx.ellipse(-46, 12, 5, 8, 0, 0, TAU); ctx.fill();
  inkStroke(ctx, 2.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(45, 10, 4, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();

  /* ---- side mirrors ---- */
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(51, -20); ctx.lineTo(57, -25); ctx.moveTo(-51, -20); ctx.lineTo(-57, -25); ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : '#2c2438';
  ctx.beginPath(); ctx.roundRect(54, -31, 6, 8, 2); ctx.roundRect(-60, -31, 6, 8, 2); ctx.fill(); inkStroke(ctx, 1.8);

  /* ---- front bumper ---- */
  ctx.fillStyle = flash ? '#eee' : h.shade(CRIMSON, -0.4);
  ctx.beginPath(); ctx.roundRect(-54, 27, 108, 7, 3); ctx.fill(); inkStroke(ctx, 2.4);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(-44, 30.5, 1.2, 0, TAU); ctx.arc(44, 30.5, 1.2, 0, TAU); ctx.fill();

  /* ---- route number badge 16 ---- */
  ctx.fillStyle = F(CREAM);
  ctx.beginPath(); ctx.arc(33, -6, 6.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = flash ? '#ddd' : acc; ctx.lineWidth = 1.6; ctx.stroke();
  inkStroke(ctx, 2);
  cnText(ctx, '16', 33, -5.6, 6.4, INK, { stroke: false });

  /* ---- 紅VAN roof sign ---- */
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-12, -34); ctx.lineTo(-12, -32); ctx.moveTo(12, -34); ctx.lineTo(12, -32); ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : STRIPE;
  ctx.beginPath(); ctx.roundRect(-18, -44, 36, 12, 5); ctx.fill(); inkStroke(ctx, 2.6);
  celSheen(ctx, -15, -42.6, 30, 2.4, 0.45, 1.2);
  cnText(ctx, '紅VAN', 0, -37.6, 9, INK, { stroke: false });

  /* ---- tele: exhaust puffs billowing from the rear pipes ---- */
  if (charge === 'tele') {
    for (let i = 0; i < 3; i++) {
      const ph = ((t * 2.2 + i * 0.33) % 1);
      const px = -58 - ph * 26, py = 21 - ph * 15;
      ctx.fillStyle = 'rgba(210,205,220,' + (0.34 * (1 - ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(px, py, 3 + ph * 5.5, 0, TAU); ctx.fill();
    }
  }

  /* ---- run: white speed-line streaks ---- */
  if (charge === 'run') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const yy = -24 + i * 16;
      ctx.beginPath(); ctx.moveTo(-56 - 14 * ((t * 9 + i) % 1.6), yy); ctx.lineTo(-56, yy); ctx.stroke();
    }
    /* two accent streaks flicking faster */
    ctx.strokeStyle = 'rgba(255,233,160,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const yy = -14 + i * 30;
      const off = 22 * ((t * 13 + i * 0.7) % 1);
      ctx.beginPath(); ctx.moveTo(-58 - off, yy); ctx.lineTo(-58 - off * 0.35, yy); ctx.stroke();
    }
  }

  ctx.restore();
}

export default { meta, draw };
