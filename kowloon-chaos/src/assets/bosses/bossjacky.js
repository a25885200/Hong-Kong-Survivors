/* ============================================================
   Jackie Chan — MASTER OF KUNG FU  (milestone boss, sprint AI)
   Classic bowl-cut dark hair, tan action jacket 休閒夾克 with
   mandarin collar + frog buttons, dark trousers, white kung-fu
   cloth shoes and an expressive action-star brow. Rapid
   alternating Wing-Chun / Drunken-Fist punch extensions inside the
   122*s cone during flurry (punchSide alternation + motion
   streaks); mid-air acrobatic flying side-kick (e.z height,
   leaning body, ground-anchored shadow) onto the 112*s landing
   ring; a red plastic HK Dai Pai Dong stool 紅色膠凳 hoisted
   overhead during prop/propTele; full 360° tucked somersault
   backflip (e.flipRot) during flip.
   Scaled boss: body art in design units inside ctx.scale(s, s);
   ground telegraphs OUTSIDE the scale with radii × s.
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'bossjacky', name: 'Jackie Chan', en: 'MASTER OF KUNG FU', col: '#00e5ff', designR: 30 };

const JACKET = '#d8a45c', TROUSER = '#2b3040', SHOE = '#e8e2d0', SKIN = '#e6b07e', HAIR = '#241c16';

/* Local clamp (engine.js lives two levels up; keep the module lean). */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, contactShadow, celSheen, starGlint } = h;

  const s = e.bs || 1;                      // design-unit body scale — target ring & cone share it 1:1
  const flip = Math.cos(e.facing || 0) < 0 ? -1 : 1;
  const z = e.z || 0;
  const ftele = e.phase === 'flurryTele', flurry = e.phase === 'flurry';
  const ktele = e.phase === 'kickTele', fly = e.phase === 'flykick';
  const ptele = e.phase === 'propTele', prop = e.phase === 'prop';
  const flipPh = e.phase === 'flip';

  /* ================= ground telegraphs (painted FIRST) ================= */
  /* kick target ring — ground paint at the (possibly locked) target */
  if (ktele && e.tx !== undefined) {
    const ox = e.tx - e.x, oy = e.ty - e.y;
    const locked = (e.phT === undefined ? 0.3 : e.phT) <= 0.25;
    const pk = 0.5 + 0.5 * Math.sin(t * (locked ? 30 : 14));
    ctx.save();
    ctx.strokeStyle = 'rgba(255,196,0,' + (0.5 + 0.4 * pk).toFixed(3) + ')';
    ctx.lineWidth = 4; ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.arc(ox, oy, 112 * s, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,109,58,' + (0.45 + 0.4 * pk).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ox, oy, 112 * s * (0.35 + 0.65 * clamp(1 - (e.phT === undefined ? 0.3 : e.phT) / 0.55, 0, 1)), 0, TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox - 14 * s, oy); ctx.lineTo(ox + 14 * s, oy);
    ctx.moveTo(ox, oy - 14 * s); ctx.lineTo(ox, oy + 14 * s);
    ctx.stroke();
    /* lock-in impact star once the ring locks */
    if (locked) starGlint(ctx, ox, oy, 10 + 4 * pk, '255,233,160', 0.85);
    ctx.restore();
  }
  /* punch cone telegraph — the 122*s flurry lane */
  if (ftele) {
    ctx.save();
    ctx.rotate(e.aim || 0);
    const pk = 0.5 + 0.5 * Math.sin(t * 22);
    ctx.fillStyle = 'rgba(255,196,0,' + (0.14 + 0.12 * pk).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 122 * s, -0.42, 0.42);
    ctx.closePath(); ctx.fill();
    /* cone edge ticks at the exact hit half-angle */
    ctx.strokeStyle = 'rgba(255,196,0,' + (0.3 + 0.25 * pk).toFixed(3) + ')'; ctx.lineWidth = 2;
    for (const sg of [-0.42, 0.42]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(sg) * 100 * s, Math.sin(sg) * 100 * s);
      ctx.lineTo(Math.cos(sg) * 122 * s, Math.sin(sg) * 122 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---- shadow stays anchored on the ground through leaps ---- */
  contactShadow(ctx, 0, e.r + 11, e.r * (1 - z / (300 * s)));

  ctx.save();
  ctx.translate(0, -z);
  if (flipPh) {
    ctx.translate(0, -10);
    ctx.rotate(e.flipRot || 0);
    ctx.translate(0, 10);
  }
  if (fly) ctx.rotate(0.25);               // leaning leap pose
  ctx.scale(s, s);                          // design-unit body — 1:1 with the scaled hitboxes
  ctx.scale(flip, 1);

  /* ---- legs ---- */
  if (fly) {
    /* flying side-kick — one leg tucked, one extended */
    ctx.fillStyle = flash ? '#fff' : TROUSER;
    ctx.beginPath(); ctx.roundRect(-8, 8, 10, 13, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.save(); ctx.rotate(-0.9);
    ctx.beginPath(); ctx.roundRect(4, -4, 27, 9, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.restore();
    /* kick trail smear behind the extended leg */
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 30, -1.35, -0.75); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.save(); ctx.rotate(-0.9);
    ctx.beginPath(); ctx.roundRect(27, -5, 10, 11, 3); ctx.fill(); inkStroke(ctx, 2);
    ctx.restore();
  } else if (flipPh) {
    /* somersault tuck — knees pulled in, shoes beneath */
    ctx.fillStyle = flash ? '#fff' : TROUSER;
    ctx.beginPath(); ctx.roundRect(-11, 5, 10, 13, 4); ctx.roundRect(1, 5, 10, 13, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.beginPath(); ctx.roundRect(-13, 15, 12, 6, 3); ctx.roundRect(0, 15, 12, 6, 3); ctx.fill(); inkStroke(ctx, 2);
    /* spin motion arc above the body */
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -4, 26, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
  } else {
    /* walk cycle */
    const sl = Math.sin(t * 8 + (e.seed || 0)) * 2;
    ctx.fillStyle = flash ? '#fff' : TROUSER;
    ctx.beginPath(); ctx.roundRect(-12, 9 + sl, 10, 15, 4); ctx.roundRect(2, 9 - sl, 10, 15, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.fillStyle = flash ? '#fff' : SHOE;
    ctx.beginPath(); ctx.roundRect(-14, 21, 13, 6, 3); ctx.roundRect(1, 21, 13, 6, 3); ctx.fill(); inkStroke(ctx, 2);
    /* cloth-shoe soles + toe caps */
    ctx.strokeStyle = flash ? '#ddd' : '#b8b09c'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-13, 25.4); ctx.lineTo(-2, 25.4); ctx.moveTo(2, 25.4); ctx.lineTo(13, 25.4); ctx.stroke();
  }

  /* ---- tan action jacket: mandarin collar + frog buttons ---- */
  ctx.fillStyle = flash ? '#fff' : JACKET;
  ctx.beginPath(); ctx.roundRect(-15, -13, 30, 25, 8); ctx.fill(); inkStroke(ctx, 3.2);
  /* hem band + cel shade */
  ctx.fillStyle = flash ? '#eee' : h.shade(JACKET, -0.2);
  ctx.beginPath(); ctx.roundRect(-15, 7, 30, 5, [0, 0, 5, 5]); ctx.fill();
  /* mandarin collar */
  ctx.fillStyle = flash ? '#fff' : h.shade(JACKET, -0.12);
  ctx.beginPath(); ctx.moveTo(-6.5, -13); ctx.lineTo(-1, -13); ctx.lineTo(-2, -16.4); ctx.lineTo(-6.5, -15.4); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.6);
  ctx.beginPath(); ctx.moveTo(6.5, -13); ctx.lineTo(1, -13); ctx.lineTo(2, -16.4); ctx.lineTo(6.5, -15.4); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.6);
  /* zip + frog button knots */
  ctx.strokeStyle = flash ? '#ddd' : '#a06a2c'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 10); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#7a4c1c';
  for (const by of [-7, -1, 5]) {
    ctx.beginPath(); ctx.arc(2.6, by, 1.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = flash ? '#ddd' : '#7a4c1c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2.6, by); ctx.lineTo(6.4, by); ctx.stroke();
  }
  celSheen(ctx, -12, -10.5, 8, 2.4, 0.35, 1.2);

  /* ---- arms per state ---- */
  ctx.fillStyle = flash ? '#fff' : JACKET;
  if (flurry) {
    /* alternating punch extension + motion streaks on the punching arm */
    const side = e.punchSide || 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sy = -8 * side + 1 + i * 3.4;
      ctx.globalAlpha = 0.55 - i * 0.15;
      ctx.beginPath(); ctx.moveTo(8, sy); ctx.lineTo(24 - i * 4, sy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.roundRect(6, -8 * side, 24, 8, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.beginPath(); ctx.roundRect(-18, 2 * side, 10, 8, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(32, -8 * side + 4, 5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
    /* knuckle glint on the extended fist */
    starGlint(ctx, 34, -8 * side + 2, 3, '255,233,160', 0.8);
  } else if (ptele || prop) {
    /* stool raised overhead — both arms up */
    ctx.beginPath(); ctx.roundRect(-7, -32, 8, 22, 4); ctx.roundRect(6, -32, 8, 22, 4); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(-3, -33, 3, 0, TAU); ctx.arc(10, -33, 3, 0, TAU); ctx.fill(); inkStroke(ctx, 1.8);
  } else if (fly) {
    /* flying kick — arms swept for balance */
    ctx.save(); ctx.rotate(0.5);
    ctx.beginPath(); ctx.roundRect(8, -4, 18, 7, 3.5); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.restore();
    ctx.save(); ctx.rotate(-2.4);
    ctx.beginPath(); ctx.roundRect(8, -3, 16, 7, 3.5); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.restore();
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(27, 8, 3.4, 0, TAU); ctx.fill(); inkStroke(ctx, 1.8);
  } else {
    /* kung fu guard stance */
    ctx.beginPath(); ctx.roundRect(10, -10, 14, 7, 3.5); ctx.roundRect(-22, -2, 13, 7, 3.5); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(25, -6.5, 4.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
    ctx.beginPath(); ctx.arc(-23, 1.5, 4.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
  }

  /* ---- head — bowl cut ---- */
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(0, -22, 10.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = flash ? '#444' : HAIR;
  ctx.beginPath(); ctx.arc(0, -24, 10.8, Math.PI * 0.98, Math.PI * 2.02); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-10.8, -26.5, 21.6, 5, 2); ctx.fill();
  /* hair shine */
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, -25.5, 7.6, Math.PI * 1.2, Math.PI * 1.5); ctx.stroke();

  /* ---- face — expressive action-star brow ---- */
  const browA = (ktele || fly || flurry) ? 1.6 : 0.8;   // steeper brow under attack
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6.4, -24.6 + browA * 0.4); ctx.lineTo(-1.6, -24.6 + browA); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6.4, -24.6 + browA * 0.4); ctx.lineTo(1.6, -24.6 + browA); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.5, -21, 1.7, 0, TAU); ctx.arc(3.5, -21, 1.7, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-4.1, -21.6, 0.6, 0, TAU); ctx.arc(2.9, -21.6, 0.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-5, -16.5); ctx.lineTo(5, -16.5); ctx.stroke();

  /* ---- red plastic Dai Pai Dong stool held overhead ---- */
  if (prop || ptele) {
    ctx.save(); ctx.translate(0, -42);
    ctx.fillStyle = flash ? '#fff' : '#e8232f';
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 7, 3); ctx.fill(); inkStroke(ctx, 2.2);
    /* seat hole + sheen */
    ctx.fillStyle = flash ? '#eee' : '#a01020';
    ctx.beginPath(); ctx.ellipse(0, -2.6, 3.4, 1.4, 0, 0, TAU); ctx.fill();
    celSheen(ctx, -8, -5.2, 7, 1.8, 0.45, 0.9);
    ctx.strokeStyle = flash ? '#eee' : '#a01020'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, 1); ctx.lineTo(-9, 8); ctx.moveTo(7, 1); ctx.lineTo(9, 8); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export default { meta, draw };
