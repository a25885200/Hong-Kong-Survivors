/* ============================================================
   GOLEM — 鐵閘巨人 · SHUTTER GOLEM  (r 30)

   Hulking shop-shutter construct: interlocking galvanized steel
   slats over a rusted bottom-rail frame, heavy padlock bolts, a
   recessed mail-slot visor with glowing amber eyes, and a massive
   reinforced corrugated shop-gate shield rotated to e.facing —
   the same facing the frontal shield check tests
   (angDiff(e.facing, angToAtt) < 1.05), so the plating reads 1:1
   as armor. Stomping gait lifts each rusted foot in turn.

   Geometry contract: pure chaser + frontal shield — no telegraph;
   shadow (0, r+10, r*1.05), body 1.7r × 2r, shield arm at r*0.9.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'golem', name: '鐵閘巨人', en: 'SHUTTER GOLEM', col: '#9aa3b8' };

const STEEL = '#9aa3b8', STEEL_D = '#66708a', RUST = '#9a5c34', AMBER = '#ffd54a';

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;
  const st = Math.sin(t * 3.6 + e.seed);   // stomp cadence
  const step = Math.abs(st);               // 0..1 footfall weight

  /* ---- grounded contact shadow ---- */
  h.contactShadow(ctx, 0, R + 10, R * 1.05);

  /* ---- rusted bottom-rail feet (stomp alternately) ---- */
  const footL = 18 + st * 3, footR = 18 - st * 3;
  ctx.fillStyle = flash ? '#fff' : '#4c5468';
  ctx.beginPath();
  ctx.roundRect(-17, footL, 13, 12, 3);
  ctx.roundRect(4, footR, 13, 12, 3);
  ctx.fill(); h.inkStroke(ctx, 2.6);
  // rust bleed on the rails
  ctx.fillStyle = flash ? '#eee' : RUST;
  ctx.beginPath();
  ctx.roundRect(-17, footL + 8, 13, 4, [0, 0, 3, 3]);
  ctx.roundRect(4, footR + 8, 13, 4, [0, 0, 3, 3]);
  ctx.fill();

  /* ---- shutter body (heavy bob per footfall) ---- */
  ctx.save();
  ctx.translate(0, -step * 1.6);
  ctx.rotate(st * 0.014);

  const gr = ctx.createLinearGradient(0, -R, 0, R);
  gr.addColorStop(0, flash ? '#fff' : STEEL);
  gr.addColorStop(1, flash ? '#eee' : STEEL_D);
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.roundRect(-R * 0.85, -R, R * 1.7, R * 2, 10); ctx.fill();
  h.inkStroke(ctx, 3.4);

  /* ---- interlocking slats: groove + sheen per row ---- */
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-R * 0.85, -R, R * 1.7, R * 2, 10); ctx.clip();
  for (let y = -R + 10; y < R - 4; y += 9) {
    ctx.strokeStyle = flash ? '#ddd' : 'rgba(40,44,60,0.55)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-R * 0.85 + 2, y); ctx.lineTo(R * 0.85 - 2, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-R * 0.85 + 2, y + 1.6); ctx.lineTo(R * 0.85 - 2, y + 1.6); ctx.stroke();
  }
  /* ---- rust creep along the bottom rail ---- */
  ctx.fillStyle = flash ? '#eee' : 'rgba(154,92,52,0.5)';
  ctx.beginPath(); ctx.roundRect(-R * 0.85, R * 0.52, R * 1.7, R * 0.48, [0, 0, 10, 10]); ctx.fill();
  ctx.fillStyle = flash ? '#eee' : 'rgba(122,70,38,0.55)';
  for (let i = 0; i < 5; i++) {
    const rx = -R * 0.7 + ((e.seed * (i + 3) * 7.3) % (R * 1.4));
    ctx.beginPath(); ctx.ellipse(rx, R * 0.62 + (i % 2) * 6, 4 + (i % 3), 2.2, 0.3, 0, TAU); ctx.fill();
  }
  ctx.restore();

  /* ---- edge rivet studs ---- */
  h.rivetRow(ctx, -R * 0.85 + 4, -R + 5, -R * 0.85 + 4, R - 5, 5, 1.4, 'rgba(255,255,255,0.35)');
  h.rivetRow(ctx, R * 0.85 - 4, -R + 5, R * 0.85 - 4, R - 5, 5, 1.4, 'rgba(255,255,255,0.35)');

  /* ---- padlock bolts (driver-slot heads) ---- */
  for (const [bx, by] of [[-R * 0.62, -R + 7], [R * 0.62, -R + 7], [-R * 0.62, R - 7], [R * 0.62, R - 7]]) {
    ctx.fillStyle = flash ? '#eee' : '#79839c';
    ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(bx - 1.5, by); ctx.lineTo(bx + 1.5, by); ctx.stroke();
  }

  /* ---- recessed mail-slot visor with amber eyes ---- */
  ctx.fillStyle = flash ? '#fff' : '#39404f';
  ctx.beginPath(); ctx.roundRect(-15, -R + 6, 30, 20, 7); ctx.fill(); h.inkStroke(ctx, 2.6);
  // recessed slot mouth
  ctx.fillStyle = flash ? '#eee' : '#20242f';
  ctx.beginPath(); ctx.roundRect(-11.5, -R + 10, 23, 9, 3.5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-11.5, -R + 19.6); ctx.lineTo(11.5, -R + 19.6); ctx.stroke();
  // glowing amber eyes inside the slot + furrowed brow ridges
  for (const sx of [-1, 1]) {
    h.radialGlow(ctx, sx * 6.5, -R + 14.5, 5.5, '255,213,74', 0.55);
    ctx.fillStyle = flash ? '#fff' : AMBER;
    ctx.beginPath(); ctx.ellipse(sx * 6.5, -R + 14.5, 2.6, 2.9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(sx * 6.5, -R + 14.8, 1, 1.6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx * 10.5, -R + 8.6); ctx.lineTo(sx * 3.5, -R + 10.8); ctx.stroke();
  }
  ctx.restore(); // body bob

  /* ---- reinforced corrugated shop-gate shield — rotated to
         e.facing, the exact angle the frontal damage check tests ---- */
  ctx.save();
  ctx.rotate(e.facing);
  ctx.translate(R * 0.9, 0);
  const sg = ctx.createLinearGradient(-6, 0, 6, 0);
  sg.addColorStop(0, flash ? '#fff' : '#6e7790');
  sg.addColorStop(0.5, flash ? '#eee' : '#9aa3b8');
  sg.addColorStop(1, flash ? '#fff' : '#79839c');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.roundRect(-6, -R * 0.75, 12, R * 1.5, 5); ctx.fill();
  h.inkStroke(ctx, 3);
  // corrugation ribs + metallic sheen streak
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-6, -R * 0.75, 12, R * 1.5, 5); ctx.clip();
  ctx.strokeStyle = 'rgba(40,44,60,0.6)'; ctx.lineWidth = 2;
  for (let y = -R * 0.6; y < R * 0.66; y += 8) {
    ctx.beginPath(); ctx.moveTo(-6, y); ctx.lineTo(6, y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath(); ctx.roundRect(-4, -R * 0.7, 3, R * 1.4, 2); ctx.fill();
  ctx.restore();
  // rivet studs top/bottom + central padlock boss
  h.rivetRow(ctx, -3.5, -R * 0.68, 3.5, -R * 0.68, 3, 1.1, 'rgba(255,255,255,0.45)');
  h.rivetRow(ctx, -3.5, R * 0.68, 3.5, R * 0.68, 3, 1.1, 'rgba(255,255,255,0.45)');
  ctx.fillStyle = flash ? '#eee' : '#565e72';
  ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : AMBER;
  ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill();
  ctx.restore();
}

export default { meta, draw };
