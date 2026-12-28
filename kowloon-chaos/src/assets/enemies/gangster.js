/* ============================================================
   GANGSTER — 古惑仔 · MONG KOK STREET PUNK  (r 18)

   90s Mong Kok blade punk: dyed spiky hair over a slicked mullet,
   dark shades, unbuttoned street shirt over a bold blue-ink dragon
   chest tattoo, chunky gold chain, slim dark trousers and pointed
   leather shoes. Flips a butterfly knife with a star glint during
   the 0.5s wind-up, then cuts a 1.7-rad arc (r 24→96, 0.24s) —
   the trailing crescent smear rides the SAME swept band the
   enemySweepBand resolver publishes as e.atkDbg.

   Geometry contract: move → tele (0.5s) → slash (0.24s, band
   aim±0.85, rI 24 / rO 96) → rec (0.5s). Shadow (0, r+7, r*0.9).
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'gangster', name: '古惑仔', en: 'MONG KOK STREET PUNK', col: '#dfe6ee' };

const SKIN = '#e0a870', SHIRT = '#1d2233', TROUSER = '#23273a', TAT = '58,110,168';

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;                                    // 18
  const flip = h.facingFlip(e);
  const tele = e.phase === 'tele';
  const slash = e.phase === 'slash';
  const k = slash ? Math.min(1, Math.max(0, 1 - e.phT / 0.24)) : 0;
  const a = e.aim - 0.85 + 1.7 * k;                // current blade angle

  /* ---- crescent blade smear — trailing the swept band 1:1 ---- */
  if (slash) {
    ctx.save();
    ctx.translate(0, -6);
    h.drawSweepSmear(ctx, 24, 96, a - 0.62, a, { fill: 'rgba(223,230,238,0.16)' });
    h.drawSweepSmear(ctx, 26, 94, a - 0.38, a, { fill: 'rgba(223,230,238,0.34)' });
    h.drawSweepSmear(ctx, 30, 92, a - 0.14, a, { fill: 'rgba(255,255,255,0.55)' });
    // bright leading edge along the blade line
    ctx.save();
    ctx.rotate(a);
    const gr = ctx.createLinearGradient(24, 0, 96, 0);
    gr.addColorStop(0, 'rgba(223,230,238,0.1)');
    gr.addColorStop(0.75, 'rgba(223,230,238,0.75)');
    gr.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.strokeStyle = gr; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(96, 0); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  h.contactShadow(ctx, 0, R + 7, R * 0.9);

  /* ---- body (mirrored by facing) ---- */
  ctx.save();
  ctx.scale(flip, 1);
  const sl = Math.sin(t * 9 + e.seed);

  // slim dark trousers
  ctx.fillStyle = flash ? '#fff' : TROUSER;
  ctx.beginPath(); ctx.roundRect(-11, 8 + sl * 2, 9, 13, 3); ctx.roundRect(2, 8 - sl * 2, 9, 13, 3); ctx.fill();
  h.inkStroke(ctx, 2.4);
  // pointed leather shoes
  ctx.fillStyle = flash ? '#eee' : '#14101f';
  for (const [fx, fy] of [[-11, 20 + sl * 2], [2, 20 - sl * 2]]) {
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 9, fy);
    ctx.lineTo(fx + 13, fy + 4);   // pointed toe
    ctx.lineTo(fx - 1.5, fy + 4);
    ctx.closePath(); ctx.fill();
  }

  /* ---- torso: open street shirt over bare chest ---- */
  ctx.fillStyle = flash ? '#fff' : SHIRT;
  ctx.beginPath(); ctx.roundRect(-14, -10, 28, 22, 7); ctx.fill(); h.inkStroke(ctx, 3);
  // chest reveal
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.roundRect(-6.5, -9, 13, 20, 5); ctx.fill();
  h.inkStroke(ctx, 1.6);
  // bold blue-ink dragon tattoo (clipped to the chest reveal)
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-6.5, -9, 13, 20, 5); ctx.clip();
  ctx.strokeStyle = flash ? '#bbb' : `rgba(${TAT},0.85)`; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -6);
  ctx.bezierCurveTo(2, -8, -4, 2, 5, 4);
  ctx.stroke();
  // dragon head + whiskers + eye
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(8, 2); ctx.moveTo(5, 4); ctx.lineTo(7, 6.5); ctx.stroke();
  ctx.fillStyle = flash ? '#bbb' : `rgba(${TAT},0.9)`;
  ctx.beginPath(); ctx.arc(4.6, 3.4, 0.9, 0, TAU); ctx.fill();
  // scale ticks along the spine
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-4, -4.5); ctx.lineTo(-2.5, -3.5);
  ctx.moveTo(-1, -1); ctx.lineTo(0.5, 0);
  ctx.moveTo(1.5, 2); ctx.lineTo(3, 3);
  ctx.stroke();
  ctx.restore();
  // collar flaps + chunky gold chain
  ctx.fillStyle = flash ? '#eee' : SHIRT;
  ctx.beginPath(); ctx.moveTo(-6.5, -9); ctx.lineTo(-1, -9); ctx.lineTo(-4.5, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(6.5, -9); ctx.lineTo(1, -9); ctx.lineTo(4.5, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = flash ? '#ddd' : '#ffc400'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -2, 6, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#ffc400';
  ctx.beginPath(); ctx.arc(0, 4.2, 1.6, 0, TAU); ctx.fill();

  /* ---- head — mullet, spiky dyed crown, shades, scar ---- */
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(0, -18, 10, 0, TAU); ctx.fill(); h.inkStroke(ctx, 2.8);
  // slicked sides + mullet tail at the nape
  ctx.fillStyle = flash ? '#eee' : '#191424';
  ctx.beginPath(); ctx.arc(0, -19.5, 10, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-9.5, -16); ctx.quadraticCurveTo(-13.5, -10, -10.5, -3.5);
  ctx.quadraticCurveTo(-8, -8, -7.5, -13);
  ctx.closePath(); ctx.fill();
  // spiky dyed crown
  ctx.fillStyle = flash ? '#ddd' : '#2b2340';
  ctx.beginPath();
  ctx.moveTo(-8, -24);
  ctx.lineTo(-6, -30); ctx.lineTo(-4, -25);
  ctx.lineTo(-1.5, -31.5); ctx.lineTo(1, -25.5);
  ctx.lineTo(4, -30.5); ctx.lineTo(5.5, -24.5);
  ctx.closePath(); ctx.fill();
  // dark sunglasses with a lens glint
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(-8, -21, 16, 5, 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-6.5, -19.8); ctx.lineTo(-2.5, -19.8); ctx.stroke();
  // cheek scar
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(4.5, -14.5); ctx.lineTo(7.5, -11.5); ctx.stroke();
  ctx.restore(); // flip

  /* ---- knife arm — world space; the blade angle IS the hitbox ---- */
  let ka;
  if (slash) ka = a;
  else if (tele) ka = e.aim + 0.3 + Math.sin(t * 28) * 0.12;
  else ka = e.facing + 0.6;
  ctx.save();
  ctx.translate(0, -8);
  ctx.rotate(ka);
  // forearm with blue-ink armband
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.roundRect(0, -3, 16, 6, 3); ctx.fill(); h.inkStroke(ctx, 2);
  ctx.strokeStyle = flash ? '#bbb' : `rgba(${TAT},0.8)`; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(5, -2.6); ctx.lineTo(5, 2.6); ctx.moveTo(8, -2.8); ctx.lineTo(8, 2.8); ctx.stroke();
  // butterfly-knife handle + blade
  ctx.fillStyle = flash ? '#eee' : '#2b2f42';
  ctx.beginPath(); ctx.roundRect(14, -2.5, 9, 5, 2); ctx.fill(); h.inkStroke(ctx, 1.8);
  ctx.fillStyle = flash ? '#fff' : '#dfe6ee';
  ctx.beginPath(); ctx.moveTo(23, -2); ctx.lineTo(38, 0); ctx.lineTo(23, 2); ctx.closePath(); ctx.fill();
  h.inkStroke(ctx, 1.6);
  // star-shaped glint during the wind-up
  if (tele) {
    const gk = 0.45 + 0.55 * Math.abs(Math.sin(t * 26));
    h.starGlint(ctx, 40, 0, 5 + gk * 4, '232,244,255', gk);
  }
  ctx.restore();
}

export default { meta, draw };
