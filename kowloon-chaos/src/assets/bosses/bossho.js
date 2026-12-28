/* ============================================================
   Happy伯 — PLAZA DANCE DUO  (milestone boss, sprint AI)
   Signature pink baseball cap 粉紅鴨舌帽, loose mint-cyan
   windbreaker 薄荷綠外套 over a white tee, dark trousers, crisp
   white sneakers, grey moustache and a big cheerful grin.
   One-handed floor breakdance spin (e.spinAng) with V-flared legs
   + golden floor sparks inside the 88*s flare ring; low floor-spin
   leg sweep whose drawn leg IS the hitbox — golden motion-smear
   crescent aligned 1:1 with e.sweepA (strike radius 122*s,
   half-angle 0.34 rad); wide-armed frozen street-dance pose in
   dash/dashTele (420*s charge lane).
   Scaled boss: body art in design units inside ctx.scale(s, s);
   ground telegraphs OUTSIDE the scale with radii × s.
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'bossho', name: 'Happy伯', en: 'PLAZA DANCE DUO', col: '#ff2a85', designR: 34 };

const TROUSER = '#262b3d', SHOE = '#f4f2ea', JACKET = '#8fe3c0', SKIN = '#e6b07e', CAP = '#ff8ac2';

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, contactShadow, celSheen } = h;

  const s = e.bs || 1;                      // design-unit body scale — telegraphs share it 1:1
  const flip = Math.cos(e.facing || 0) < 0 ? -1 : 1;
  const flare = e.phase === 'flare';
  const ftele = e.phase === 'flareTele';
  const sweep = e.phase === 'sweep';
  const stele = e.phase === 'sweepTele';
  const dtele = e.phase === 'dashTele';
  const dash = e.phase === 'dash';

  /* ================= ground telegraphs (painted FIRST) ================= */
  /* dash spotlight lane — the 420*s lunge corridor */
  if (dtele) h.drawChargeLane(ctx, e, 420 * s, 46 * s, t);
  /* sweep ground circle — the 122*s radius the rotating leg strikes on */
  if (stele || sweep) {
    ctx.save();
    ctx.strokeStyle = sweep ? 'rgba(255,213,74,0.85)' : 'rgba(255,213,74,0.5)';
    ctx.lineWidth = 3; ctx.setLineDash([12, 9]);
    ctx.beginPath(); ctx.arc(0, 0, 122 * s, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  /* flare sparkle ring — the 88*s contact tick radius */
  if (ftele || flare) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,213,74,' + (0.5 + 0.4 * Math.sin(t * 16)).toFixed(3) + ')';
    ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.arc(0, 0, 88 * s, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd54a';
    for (let i = 0; i < 5; i++) {
      const a = t * 4 + i * TAU / 5;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 88 * s, Math.sin(a) * 88 * s, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ---- grounded contact shadow ---- */
  contactShadow(ctx, 0, e.r + 12, e.r * 1.05);

  ctx.save();
  ctx.scale(s, s);                          // design-unit body — 1:1 with the scaled hitboxes
  if (flare) ctx.rotate(e.spinAng || 0);
  ctx.scale(flip, 1);
  if (dash || dtele) ctx.rotate(-0.06);    // subtle lunge lean into the dash
  const hop = Math.abs(Math.sin(e.hopT || 0));
  ctx.translate(0, -hop * 5);

  /* ---- legs: V-flared during the spin, standing otherwise ---- */
  ctx.fillStyle = flash ? '#fff' : TROUSER;
  if (flare) {
    /* V-flare breakdance legs — hips together, feet kicked wide */
    ctx.save(); ctx.rotate(0.5);
    ctx.beginPath(); ctx.roundRect(-13, 10, 10, 16, 4); ctx.fill(); inkStroke(ctx, 2.6);
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.beginPath(); ctx.roundRect(-15, 23, 13, 7, 3); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.restore();
    ctx.fillStyle = flash ? '#fff' : TROUSER;
    ctx.save(); ctx.rotate(-0.5);
    ctx.beginPath(); ctx.roundRect(3, 10, 10, 16, 4); ctx.fill(); inkStroke(ctx, 2.6);
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.beginPath(); ctx.roundRect(2, 23, 13, 7, 3); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.roundRect(-13, 10, 10, 16, 4); ctx.roundRect(3, 10, 10, 16, 4); ctx.fill(); inkStroke(ctx, 2.6);
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.beginPath(); ctx.roundRect(-15, 23, 13, 7, 3); ctx.roundRect(2, 23, 13, 7, 3); ctx.fill(); inkStroke(ctx, 2.2);
  }
  /* sneaker soles + laces */
  ctx.strokeStyle = flash ? '#ddd' : '#c9c2b2'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-14, 28); ctx.lineTo(-3, 28); ctx.moveTo(3, 28); ctx.lineTo(14, 28); ctx.stroke();

  /* ---- mint windbreaker torso over white tee ---- */
  ctx.fillStyle = flash ? '#fff' : JACKET;
  ctx.beginPath(); ctx.roundRect(-17, -14, 34, 27, 8); ctx.fill(); inkStroke(ctx, 3.2);
  /* hem band + cel shade */
  ctx.fillStyle = flash ? '#eee' : h.shade(JACKET, -0.18);
  ctx.beginPath(); ctx.roundRect(-17, 8, 34, 5, [0, 0, 5, 5]); ctx.fill();
  /* zip line + zip pull */
  ctx.strokeStyle = flash ? '#ddd' : '#2c8a68'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 11); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#2c8a68';
  ctx.beginPath(); ctx.arc(0, -9, 1.4, 0, TAU); ctx.fill();
  /* white tee peek + collar V */
  ctx.fillStyle = flash ? '#eee' : SHOE;
  ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -8); ctx.lineTo(8, -14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4.5, -13.4); ctx.lineTo(0, -9.5); ctx.lineTo(4.5, -13.4); ctx.closePath();
  ctx.fillStyle = flash ? '#fff' : '#fdf6f0'; ctx.fill();
  celSheen(ctx, -14, -11.5, 9, 2.4, 0.35, 1.2);

  /* ---- arms — pose per move (with skin hands + cuff bands) ---- */
  const hand = (x, y) => {
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(x, y, 3.1, 0, TAU); ctx.fill(); inkStroke(ctx, 1.8);
  };
  ctx.fillStyle = flash ? '#fff' : JACKET;
  if (flare) {
    /* one hand planted on the floor, one thrown up to the sky */
    ctx.beginPath(); ctx.roundRect(-25, 2, 10, 18, 4); ctx.fill(); inkStroke(ctx, 2.4);
    hand(-20, 21.5);
    ctx.beginPath(); ctx.roundRect(15, -28, 9, 17, 4); ctx.fill(); inkStroke(ctx, 2.4);
    hand(19.5, -29.5);
  } else if (dash || dtele) {
    /* frozen street-dance pose — arms spread wide */
    ctx.save(); ctx.rotate(-0.5);
    ctx.beginPath(); ctx.roundRect(10, -4, 20, 8, 4); ctx.fill(); inkStroke(ctx, 2.4);
    hand(31, 0);
    ctx.restore();
    ctx.save(); ctx.rotate(0.6);
    ctx.beginPath(); ctx.roundRect(-30, -4, 20, 8, 4); ctx.fill(); inkStroke(ctx, 2.4);
    hand(-31, 0);
    ctx.restore();
  } else {
    /* relaxed hanging arms */
    ctx.beginPath(); ctx.roundRect(-24, -8, 9, 17, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.beginPath(); ctx.roundRect(15, -8, 9, 17, 4); ctx.fill(); inkStroke(ctx, 2.4);
    hand(-19.5, 10); hand(19.5, 10);
  }

  /* ---- head + pink baseball cap ---- */
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(0, -24, 11, 0, TAU); ctx.fill(); inkStroke(ctx, 3);
  /* ear */
  ctx.beginPath(); ctx.arc(-10.4, -23, 2.4, 0, TAU); ctx.fill(); inkStroke(ctx, 1.6);
  ctx.fillStyle = flash ? '#fff' : CAP;
  ctx.beginPath(); ctx.arc(0, -26, 11.5, Math.PI, 0); ctx.closePath(); ctx.fill(); inkStroke(ctx, 2.6);
  /* cap panel seams + button */
  ctx.strokeStyle = flash ? '#ddd' : h.shade(CAP, -0.22); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, -37.4); ctx.quadraticCurveTo(-6, -33, -7.5, -26.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -37.4); ctx.quadraticCurveTo(6, -33, 7.5, -26.5); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : h.shade(CAP, -0.3);
  ctx.beginPath(); ctx.arc(0, -37.2, 1.7, 0, TAU); ctx.fill();
  /* brim + underside shade */
  ctx.fillStyle = flash ? '#fff' : CAP;
  ctx.beginPath(); ctx.roundRect(5, -29.5, 11, 4.5, 2); ctx.fill(); inkStroke(ctx, 2);
  ctx.strokeStyle = flash ? '#ddd' : h.shade(CAP, -0.3); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(6, -25.6); ctx.lineTo(15, -25.6); ctx.stroke();
  celSheen(ctx, -8, -35, 10, 2.4, 0.4, 1.2);

  /* ---- face — happy eyes, big grin, grey moustache ---- */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-4, -24, 1.8, 0, TAU); ctx.arc(4, -24, 1.8, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-4.6, -24.6, 0.7, 0, TAU); ctx.arc(3.4, -24.6, 0.7, 0, TAU); ctx.fill();
  /* grin */
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -20.5, 4, 0.2, Math.PI - 0.2); ctx.stroke();
  /* teeth hint inside the grin */
  ctx.fillStyle = '#fdf6f0';
  ctx.beginPath(); ctx.arc(0, -20.2, 3.2, 0.45, Math.PI - 0.45); ctx.closePath(); ctx.fill();
  /* grey moustache */
  ctx.fillStyle = flash ? '#eee' : '#cfd2da';
  ctx.beginPath(); ctx.ellipse(0, -21.5, 4.5, 1.8, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(18,13,29,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -22.8); ctx.lineTo(0, -20.4); ctx.stroke();

  ctx.restore();

  /* ================= sweep leg — WORLD space, angle IS the hitbox ================= */
  if (sweep) {
    const a = e.sweepA || 0;
    ctx.save();
    ctx.scale(s, s);                        // leg geometry in design units; strike radius 122*s
    ctx.rotate(a);
    /* trailing golden motion smear (behind the leg) */
    ctx.fillStyle = 'rgba(255,213,74,0.26)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 118, -0.75, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,213,74,0.3)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 118, -0.4, 0); ctx.closePath(); ctx.fill();
    /* faint leading edge inside the 0.34 rad hit half-angle */
    ctx.fillStyle = 'rgba(255,213,74,0.12)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 118, 0, 0.34); ctx.closePath(); ctx.fill();
    /* bright leading edge line along the strike angle */
    ctx.strokeStyle = 'rgba(255,224,130,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(116, 0); ctx.stroke();
    /* the striking leg + sneaker */
    ctx.fillStyle = flash ? '#fff' : TROUSER;
    ctx.beginPath(); ctx.roundRect(10, -5, 96, 10, 5); ctx.fill(); inkStroke(ctx, 2.6);
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.beginPath(); ctx.roundRect(100, -6.5, 16, 13, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.strokeStyle = flash ? '#ddd' : '#c9c2b2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(102, 4.5); ctx.lineTo(114, 4.5); ctx.stroke();
    ctx.restore();
  }

  /* ================= flare floor sparks (world space, on the ring) ================= */
  if (flare) {
    const spin = e.spinAng || 0;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,213,74,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = spin * 1.3 + i * TAU / 6;
      const r0 = 88 * s - 7, r1 = 88 * s + 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    /* crackle sparks skimming the floor near the planted hand */
    ctx.fillStyle = '#ffe9a0';
    for (let i = 0; i < 3; i++) {
      const a = -spin * 2 + i * TAU / 3;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 26 * s, Math.sin(a) * 26 * s + 14 * s, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

export default { meta, draw };
