/* ============================================================
   SPIRIT — 妖字霓虹牌 · NEON SIGN SPIRIT  (r 26)

   Floating rusted steel neon sign box: transformers, dangling
   power cables and glass tubing spelling 妖 in magenta or cyan
   with a bright white inner core (layered strokes — never
   shadowBlur). Hovers on twin thruster sparks; during the 1.3s
   wind-up it paints a pulsing dashed laser sight from its muzzle
   along e.aim — the beam fires from (x, y-10) at 560 reach, so
   the sight rides the exact lane — while a focal orb charges at
   the muzzle.

   Geometry contract: strafe/keep-range sniper. Phases
   move → tele (1.3s) → fire (0.34s beam) → move.
   Shadow (0, r+16, r*0.75, 0.25); bob ±4.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'spirit', name: '妖字霓虹牌', en: 'NEON SIGN SPIRIT', col: '#ff2a85' };

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;                                   // 26
  const c1 = e.seed > 50 ? '#ff2a85' : '#00e5ff';  // tube colour per spirit
  const c1rgb = h.hexRgb(c1).join(',');
  const tele = e.phase === 'tele', fire = e.phase === 'fire';
  const k = tele ? Math.min(1, Math.max(0, 1 - e.phT / 1.3)) : 0;
  const bob = Math.sin(t * 3.2 + e.seed) * 4;

  h.contactShadow(ctx, 0, R + 16, R * 0.75, 0.25);

  /* ---- laser sight + charging focal orb (telegraph, under body) ---- */
  if (tele) {
    ctx.save();
    ctx.translate(0, -10);            // beam origin the fire commit uses
    ctx.rotate(e.aim);
    ctx.globalAlpha = (0.35 + 0.3 * Math.sin(t * 22)) * (0.4 + 0.6 * k);
    ctx.strokeStyle = c1; ctx.lineWidth = 2 + k * 3;
    ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(560, 0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(560, 0); ctx.stroke();
    ctx.globalAlpha = 1;
    // focal orb charging at the muzzle
    const or = 4 + k * 5 + Math.sin(t * 18) * 1.2;
    h.radialGlow(ctx, 16, 0, or * 2.6, c1rgb, 0.5);
    const og = ctx.createRadialGradient(16, 0, 0.5, 16, 0, or);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.55, c1);
    og.addColorStop(1, `rgba(${c1rgb},0)`);
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(16, 0, or, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ---- floating board ---- */
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(t * 2.2 + e.seed) * 0.06);
  if (fire) ctx.translate(-Math.cos(e.aim) * 2.5, -Math.sin(e.aim) * 2.5); // recoil kick

  /* ---- dangling power cables (behind the box) ---- */
  ctx.strokeStyle = flash ? '#ddd' : '#1a1626'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sx = i ? 20 : -20, dir = i ? 1 : -1;
    const wob = Math.sin(t * 2.1 + e.seed + i * 2.4) * 4;
    ctx.beginPath();
    ctx.moveTo(sx, -18);
    ctx.quadraticCurveTo(sx + dir * 10, -6 + wob, sx + dir * (12 + wob), 8 + wob * 0.5);
    ctx.stroke();
    // plug end
    ctx.fillStyle = flash ? '#eee' : '#3a3145';
    ctx.beginPath(); ctx.roundRect(sx + dir * (12 + wob) - 2.2, 8 + wob * 0.5, 4.4, 5, 1.5); ctx.fill();
  }

  /* ---- transformers on the top edge ---- */
  for (const tx of [-19, 9]) {
    ctx.fillStyle = flash ? '#eee' : '#4a4160';
    ctx.beginPath(); ctx.roundRect(tx, -29, 11, 8, 2); ctx.fill(); h.inkStroke(ctx, 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx + 2.5, -28); ctx.lineTo(tx + 2.5, -22.5);
    ctx.moveTo(tx + 5.5, -28); ctx.lineTo(tx + 5.5, -22.5);
    ctx.moveTo(tx + 8.5, -28); ctx.lineTo(tx + 8.5, -22.5);
    ctx.stroke();
    // blinking power LED
    const on = Math.sin(t * 5 + tx + e.seed) > 0;
    ctx.fillStyle = on ? '#7dffb8' : '#1d4a33';
    ctx.beginPath(); ctx.arc(tx + 5.5, -30.4, 1.2, 0, TAU); ctx.fill();
  }

  /* ---- rusted steel sign box ---- */
  const bg = ctx.createLinearGradient(0, -22, 0, 22);
  bg.addColorStop(0, flash ? '#fff' : '#3d3450');
  bg.addColorStop(1, flash ? '#eee' : '#241d38');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(-26, -22, 52, 44, 9); ctx.fill(); h.inkStroke(ctx, 3.4);
  // rust patches + corner bolts
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-26, -22, 52, 44, 9); ctx.clip();
  ctx.fillStyle = 'rgba(150,88,52,0.4)';
  ctx.beginPath(); ctx.ellipse(-19, 16, 7, 4, 0.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(21, -14, 5, 3.4, -0.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(14, 19, 6, 3, 0.2, 0, TAU); ctx.fill();
  ctx.restore();
  for (const [bx, by] of [[-22, -18], [22, -18], [-22, 18], [22, 18]]) {
    ctx.fillStyle = flash ? '#eee' : '#6b6280';
    ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, TAU); ctx.fill();
  }

  /* ---- neon frame (layered tube strokes — no shadowBlur) ---- */
  h.neonFrame(ctx, -21, -17, 42, 34, 6, c1, 1.8);

  /* ---- 妖 glyph in glass neon tubing ---- */
  const flick = 0.9 + 0.1 * Math.sin(t * 17 + e.seed * 3);      // tube flicker
  const dip = Math.sin(t * 23 + e.seed * 5) > 0.985 ? 0.45 : 1; // rare dropout
  ctx.save();
  ctx.font = '700 26px Fredoka, "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(${c1rgb},${0.22 * flick * dip})`; ctx.lineWidth = 6.5;
  ctx.strokeText('妖', 0, 1);
  ctx.strokeStyle = `rgba(${c1rgb},${flick * dip})`; ctx.lineWidth = 3;
  ctx.strokeText('妖', 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.9 * flick * dip})`; ctx.lineWidth = 1.1;
  ctx.strokeText('妖', 0, 1);
  ctx.restore();

  /* ---- muzzle burst during fire ---- */
  if (fire) {
    ctx.save();
    ctx.translate(0, -10); ctx.rotate(e.aim);
    h.radialGlow(ctx, 16, 0, 22, c1rgb, 0.55);
    h.starGlint(ctx, 16, 0, 9 + Math.sin(t * 40) * 2, '255,255,255', 0.9);
    ctx.restore();
  }

  /* ---- twin thruster sparks under the box ---- */
  const jf = 4 + Math.sin(t * 18 + e.seed) * 2;
  for (const sx of [-13, 13]) {
    ctx.fillStyle = 'rgba(0,229,255,0.5)';
    ctx.beginPath(); ctx.ellipse(sx, 24 + jf * 0.3, 4, jf * 0.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(sx, 23.4 + jf * 0.25, 1.8, jf * 0.32, 0, 0, TAU); ctx.fill();
  }
  // falling spark motes
  ctx.fillStyle = 'rgba(159,244,255,0.8)';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 1.4 + i * 0.33 + e.seed * 0.1) % 1;
    ctx.globalAlpha = (1 - ph) * 0.7;
    ctx.beginPath(); ctx.arc(-13 + i * 13 + Math.sin(t * 6 + i) * 2, 27 + ph * 9, 1.3, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export default { meta, draw };
