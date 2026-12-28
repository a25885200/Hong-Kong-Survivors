/* ============================================================
   BOAR — 野豬 · HK HILLSIDE WILD BOAR  (r 24, brute)

   Stocky bristled dark-brown HK hillside wild boar: spiky dorsal
   ridge, muscular shoulders, cloven hooves, twitching ears, pink
   snout and prominent curved ivory tusks (獠牙). Paws the ground
   under a 680×36 charge lane during the 0.8s telegraph, then
   commits a 640 px/s sprint — eyes burning crimson mid-charge.

   Geometry contract: move → tele (0.8s, lane len 680 w 36) →
   charge (1.3s) → rec. Shadow (0, r+9, r*1.05); head-down
   commitment rotates the body to e.aim like the charge vector.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'boar', name: '野豬', en: 'HK HILLSIDE WILD BOAR', col: '#a06a3c' };

const FUR = '#6b4a35', FUR_D = '#4a3527', HEAD = '#5c3f2d', CREST = '#3d2f28', IVORY = '#f5efdc';

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;                                    // 24
  const tele = e.phase === 'tele', chg = e.phase === 'charge';

  /* ---- charge line painted under the body ---- */
  if (tele) h.drawChargeLane(ctx, e, 680, 36, t);

  h.contactShadow(ctx, 0, R + 9, R * 1.05);

  ctx.save();
  // head-down commitment faces the locked charge aim
  ctx.rotate(tele || chg ? e.aim : e.facing);

  /* ---- cloven hooves (gallop while charging) ---- */
  const gal = chg ? Math.sin(t * 26) : Math.sin(t * 8 + e.seed);
  ctx.fillStyle = flash ? '#eee' : FUR_D;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const lx = sx * R * 0.4 - 3, ly = sy * R * 0.55 + gal * sx * sy * 2.5;
    ctx.beginPath(); ctx.roundRect(lx, ly, 6, 9, 3); ctx.fill();
    // cloven split + hoof tip
    ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(lx + 3, ly + 5.5); ctx.lineTo(lx + 3, ly + 9); ctx.stroke();
  }

  /* ---- spiky dorsal ridge crest ---- */
  ctx.fillStyle = flash ? '#fff' : CREST;
  ctx.beginPath();
  ctx.moveTo(-R * 0.9, -R * 0.5);
  for (let i = 0; i <= 6; i++) {
    const x = -R * 0.9 + (i / 6) * R * 1.4;
    ctx.lineTo(x - 4, -R * 0.55 - (i % 2 ? 9 : 5));
    ctx.lineTo(x + 4, -R * 0.5);
  }
  ctx.closePath(); ctx.fill();
  h.inkStroke(ctx, 1.6);

  /* ---- stocky body + muscular shoulders ---- */
  ctx.fillStyle = flash ? '#fff' : FUR;
  ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.78, 0, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 3.2);
  // shoulder hump (darker, front-mass)
  ctx.fillStyle = flash ? '#eee' : 'rgba(74,53,39,0.55)';
  ctx.beginPath(); ctx.ellipse(R * 0.38, -R * 0.1, R * 0.46, R * 0.5, 0.15, 0, TAU); ctx.fill();
  // back cel highlight
  ctx.fillStyle = 'rgba(255,235,200,0.22)';
  ctx.beginPath(); ctx.ellipse(-R * 0.15, -R * 0.42, R * 0.55, R * 0.2, -0.12, 0, TAU); ctx.fill();

  /* ---- head — dips lower the closer to committing ---- */
  const dip = chg ? 0.25 : tele ? 0.12 * Math.abs(Math.sin(t * 18)) : 0;
  ctx.save();
  ctx.translate(R * 0.75, R * 0.15 + dip * 8);
  ctx.rotate(dip);
  // twitching ears
  for (const sy of [-1, 1]) {
    const tw = Math.sin(t * 13 + sy * 2.4 + e.seed) * 0.14;
    ctx.save();
    ctx.translate(-R * 0.18, sy * R * 0.34);
    ctx.rotate(sy * 0.5 + tw);
    ctx.fillStyle = flash ? '#fff' : HEAD;
    ctx.beginPath(); ctx.ellipse(0, sy * 3, R * 0.16, R * 0.24, 0, 0, TAU); ctx.fill();
    h.inkStroke(ctx, 1.8);
    ctx.restore();
  }
  // skull
  ctx.fillStyle = flash ? '#fff' : HEAD;
  ctx.beginPath(); ctx.ellipse(0, 0, R * 0.52, R * 0.46, 0, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 2.8);
  // pink snout disc + nostrils
  ctx.fillStyle = flash ? '#eee' : '#c98a7a';
  ctx.beginPath(); ctx.ellipse(R * 0.42, 2, R * 0.2, R * 0.26, 0, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 2);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(R * 0.4, 0, 1.5, 0, TAU); ctx.arc(R * 0.4, 5, 1.5, 0, TAU); ctx.fill();
  // curved ivory tusks (獠牙) — upper pair + smaller lower pair
  ctx.strokeStyle = flash ? '#fff' : IVORY; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(R * 0.32, R * 0.34); ctx.quadraticCurveTo(R * 0.66, R * 0.44, R * 0.58, R * 0.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(R * 0.32, -R * 0.3); ctx.quadraticCurveTo(R * 0.62, -R * 0.44, R * 0.56, -R * 0.04); ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(R * 0.36, R * 0.18); ctx.quadraticCurveTo(R * 0.52, R * 0.26, R * 0.5, R * 0.08); ctx.stroke();
  // eye — burns crimson mid-charge
  if (chg) h.radialGlow(ctx, R * 0.28, -R * 0.24, 6, '255,61,46', 0.55);
  ctx.fillStyle = chg ? '#ff3d2e' : INK;
  ctx.beginPath(); ctx.arc(R * 0.28, -R * 0.24, 2.2, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(R * 0.28 - 0.7, -R * 0.24 - 0.7, 0.7, 0, TAU); ctx.fill();
  ctx.restore(); // head
  ctx.restore(); // facing

  /* ---- hoof-scraping dust at the front hoof during the telegraph ---- */
  if (tele) {
    const pk = 0.5 + 0.5 * Math.sin(t * 18);
    h.dustPuff(ctx, Math.cos(e.aim) * (R + 6), Math.sin(e.aim) * (R + 6) + 10, 7 + pk * 4, 0.5 * pk);
    h.dustPuff(ctx, Math.cos(e.aim) * (R + 2) - 8, Math.sin(e.aim) * (R + 2) + 14, 4 + pk * 3, 0.35 * pk);
  }
  /* ---- dust trail skimming the rear hooves mid-charge ---- */
  if (chg) {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 3 + i * 0.33 + e.seed) % 1;
      h.dustPuff(ctx,
        Math.cos(e.aim) * (-R - 4 - ph * 14) + Math.sin(i * 7.3) * 6,
        Math.sin(e.aim) * (-R - 4 - ph * 14) + 12,
        4 + ph * 5, 0.4 * (1 - ph));
    }
  }
}

export default { meta, draw };
