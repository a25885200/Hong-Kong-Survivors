/* ============================================================
   SHIRTMAN — 白卡佬 · SHIRT-SWINGING MAN  (r 17)

   Bare-chested 半裸 street eccentric: wild messy hair, wide manic
   eyes, loose shorts and flip-flops, clutching his removed
   checkered shirt twisted like a cloth whip. Close range: the
   shirt sweeps a 2.7-rad band (r 22→108, 0.3s) — the billowing
   cloth IS the swept band e.atkDbg publishes. Mid range: puffed
   cheeks + a green saliva bubble before spitting 3 droplets in a
   fan along e.aim. Erratic layered-sine gait.

   Geometry contract: move → wtele (0.5s) → whip (0.3s) | sptele
   (0.55s) → spit (0.34s, 3 droplets at aim + (n-1)*0.16) → rec.
   Shadow (0, r+7, r*0.9).
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'shirtman', name: '白卡佬', en: 'SHIRT-SWINGING MAN', col: '#f2eee0' };

const SKIN = '#e6b07e', SHORTS = '#3a3245', CLOTH = '#f2eee0', HAIR = '#4a3524';

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;                                    // 17
  const flip = h.facingFlip(e);
  const wtele = e.phase === 'wtele', whip = e.phase === 'whip';
  const sptele = e.phase === 'sptele', spit = e.phase === 'spit';
  const k = whip ? Math.min(1, Math.max(0, 1 - e.phT / 0.3)) : 0;
  const lo = e.aim - 1.35 + 2.7 * k;                // current cloth angle

  /* ---- billowing cloth whip — trailing the 2.7-rad band 1:1 ---- */
  if (whip) {
    ctx.save();
    ctx.translate(0, -6);
    ctx.fillStyle = flash ? '#fff' : 'rgba(242,238,224,0.72)';
    ctx.beginPath();
    const r1 = 26, r2 = 104;
    ctx.moveTo(Math.cos(lo - 0.95) * r1, Math.sin(lo - 0.95) * r1);
    for (let i = 0; i <= 6; i++) {
      const ang = lo - 0.95 + (0.95 * i) / 6;
      const wob = Math.sin(t * 30 + i * 1.7) * 8;
      ctx.lineTo(Math.cos(ang) * (r2 + wob), Math.sin(ang) * (r2 + wob));
    }
    for (let i = 6; i >= 0; i--) {
      const ang = lo - 0.95 + (0.95 * i) / 6;
      ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    }
    ctx.closePath(); ctx.fill();
    // faint checkered weave + radial threads
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(120,140,190,0.28)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const ang = lo - 0.95 + (0.95 * i) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang) * (r2 + 10), Math.sin(ang) * (r2 + 10));
      ctx.stroke();
    }
    for (const rr of [50, 76, 98]) {
      ctx.beginPath(); ctx.arc(0, 0, rr, lo - 0.95, lo); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,110,90,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  h.contactShadow(ctx, 0, R + 7, R * 0.9);

  /* ---- body (mirrored by facing) ---- */
  ctx.save();
  ctx.scale(flip, 1);
  const pump = Math.sin(t * 12 + e.seed * 3);

  // loose shorts
  ctx.fillStyle = flash ? '#fff' : SHORTS;
  ctx.beginPath(); ctx.roundRect(-11, 5, 22, 10, 4); ctx.fill(); h.inkStroke(ctx, 2.2);
  // bare legs
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.roundRect(-9.5, 13 + pump * 2, 7, 11, 3); ctx.roundRect(2.5, 13 - pump * 2, 7, 11, 3); ctx.fill();
  h.inkStroke(ctx, 2);
  // flip-flop soles
  ctx.fillStyle = flash ? '#eee' : '#c2543a';
  ctx.beginPath();
  ctx.ellipse(-6, 24.5 + pump * 2, 5, 2.2, 0, 0, TAU);
  ctx.ellipse(6, 24.5 - pump * 2, 5, 2.2, 0, 0, TAU);
  ctx.fill(); h.inkStroke(ctx, 1.4);

  // bare chest torso
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.roundRect(-12, -10, 24, 17, 7); ctx.fill(); h.inkStroke(ctx, 2.8);
  // pec + ab lines, cel shade
  ctx.strokeStyle = 'rgba(150,90,50,0.4)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8, -4); ctx.quadraticCurveTo(0, -1, 8, -4);
  ctx.moveTo(0, -3); ctx.lineTo(0, 5);
  ctx.moveTo(-4, 2); ctx.lineTo(4, 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150,90,50,0.18)';
  ctx.beginPath(); ctx.ellipse(4, 0, 7, 8, 0.2, 0, TAU); ctx.fill();

  // head — wild messy hair
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(0, -17, 9.5, 0, TAU); ctx.fill(); h.inkStroke(ctx, 2.6);
  ctx.fillStyle = flash ? '#eee' : HAIR;
  ctx.beginPath();
  ctx.moveTo(-9.5, -18);
  ctx.lineTo(-8, -26); ctx.lineTo(-5, -21);
  ctx.lineTo(-2.5, -28); ctx.lineTo(0.5, -22);
  ctx.lineTo(3.5, -27.5); ctx.lineTo(5.5, -21.5);
  ctx.lineTo(8.5, -25); ctx.lineTo(9.5, -18);
  ctx.quadraticCurveTo(0, -22, -9.5, -18);
  ctx.closePath(); ctx.fill();
  // stray curl
  ctx.strokeStyle = flash ? '#ddd' : HAIR; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -25); ctx.quadraticCurveTo(-9, -29, -5.5, -30.5); ctx.stroke();

  // wide manic eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-3.5, -17, 2.7, 0, TAU); ctx.arc(3.5, -17, 2.7, 0, TAU); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.2, -17, 1.1, 0, TAU); ctx.arc(3.8, -17, 1.1, 0, TAU); ctx.fill();
  // puffed cheeks
  ctx.fillStyle = 'rgba(230,150,110,0.5)';
  ctx.beginPath(); ctx.arc(-6.5, -13, 2.4, 0, TAU); ctx.arc(6.5, -13, 2.4, 0, TAU); ctx.fill();
  // mouth: hacking open + green bubble (sptele) / flat (spit)
  if (sptele || spit) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(0, -11.5, 2.6, 0, TAU); ctx.fill();
    if (sptele) {
      ctx.fillStyle = '#7dffb8';
      ctx.beginPath(); ctx.arc(0.5, -11, Math.max(1, 1.8 + Math.sin(t * 18)), 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(0, -11.8, 0.8, 0, TAU); ctx.fill();
    }
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-3.5, -11.5); ctx.lineTo(3.5, -12); ctx.stroke();
  }
  ctx.restore(); // flip

  /* ---- spit fan streaks along the 3-droplet angles ---- */
  if (spit) {
    ctx.save();
    ctx.translate(0, -11);
    ctx.strokeStyle = 'rgba(125,255,184,0.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ang = e.aim + (i - 1) * 0.16;
      const d0 = 14 + ((t * 30 + i) % 1) * 6;
      ctx.globalAlpha = 0.7 - ((t * 30 + i) % 1) * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * d0, Math.sin(ang) * d0);
      ctx.lineTo(Math.cos(ang) * (d0 + 9), Math.sin(ang) * (d0 + 9));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* ---- shirt in hand — wound overhead in wtele, sweeping in whip ---- */
  ctx.save();
  let ca;
  if (wtele) ca = e.aim - 1.2 + Math.sin(t * 20) * 0.15;
  else if (whip) ca = lo;
  else ca = e.facing + 0.9;
  ctx.translate(0, -8);
  ctx.rotate(ca);
  // arm + gripping fist
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.roundRect(0, -2.5, 14, 5, 2.5); ctx.fill(); h.inkStroke(ctx, 1.8);
  // twisted checkered cloth
  const fl = wtele ? 1 : 0.75;
  ctx.fillStyle = flash ? '#fff' : CLOTH;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.quadraticCurveTo(24, -10 * fl - Math.sin(t * 24) * 4, 36, -4 * fl);
  ctx.quadraticCurveTo(44, 2, 36, 8 * fl + Math.cos(t * 22) * 3);
  ctx.quadraticCurveTo(24, 12 * fl, 13, 4);
  ctx.closePath(); ctx.fill(); h.inkStroke(ctx, 2);
  // checkered weave hint
  ctx.strokeStyle = 'rgba(120,140,190,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(18, -3); ctx.lineTo(34, -1);
  ctx.moveTo(20, 4); ctx.lineTo(36, 4.5);
  ctx.moveTo(26, -5); ctx.lineTo(27, 8);
  ctx.stroke();
  ctx.restore();
}

export default { meta, draw };
