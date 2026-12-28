/* ============================================================
   COOKER — 電飯煲 · RETRO RICE COOKER  (r 16)

   80s/90s HK cream-enamel electric rice cooker with a 雙喜 floral
   decal band, chrome domed lid with a black Bakelite handle, side
   carry-ears and COOK / WARM pilot LEDs. Hops on a squash-and-
   stretch cycle and rattles steam out of the lid vent at jump peak.

   Geometry contract: hop = max(0, sin(e.hopT)) drives translate/-7,
   scale(1+hop*.06, 1-hop*.06+(1-hop)*.08); shadow (0, r+7, r*.85).
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'cooker', name: '電飯煲', en: 'RETRO RICE COOKER', col: '#d7dce6' };

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const hop = Math.max(0, Math.sin(e.hopT));
  const ratt = hop > 0.5 ? Math.sin(t * 34 + e.seed) * 0.5 : 0; // lid rattle

  h.contactShadow(ctx, 0, e.r + 7, e.r * 0.85);
  ctx.save();
  ctx.translate(0, -hop * 7);
  ctx.scale(1 + hop * 0.06, 1 - hop * 0.06 + (1 - hop) * 0.08);

  /* --- side carry-ears --- */
  ctx.fillStyle = flash ? '#eee' : '#b8bfce';
  ctx.beginPath(); ctx.roundRect(-18, -3, 5, 8, 2.4); ctx.roundRect(13, -3, 5, 8, 2.4); ctx.fill();
  h.inkStroke(ctx, 2.2);

  /* --- cream enamel body --- */
  const body = ctx.createLinearGradient(0, -8, 0, 14);
  body.addColorStop(0, flash ? '#fff' : '#eef1f6');
  body.addColorStop(1, flash ? '#eee' : '#c3cad7');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.roundRect(-14, -8, 28, 22, 7); ctx.fill();
  h.inkStroke(ctx, 3);

  /* --- 雙喜 floral decal band --- */
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-14, -8, 28, 22, 7); ctx.clip();
  ctx.strokeStyle = flash ? '#eee' : 'rgba(200,60,70,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-14, -5.5); ctx.lineTo(14, -5.5); ctx.moveTo(-14, 1.5); ctx.lineTo(14, 1.5); ctx.stroke();
  for (const fx of [-9, 0, 9]) {
    ctx.fillStyle = flash ? '#fff' : '#e8492a';
    for (let p = 0; p < 5; p++) {
      const a = p * TAU / 5 - Math.PI / 2;
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 1.9, -2 + Math.sin(a) * 1.9, 1.15, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = flash ? '#eee' : '#ffc400';
    ctx.beginPath(); ctx.arc(fx, -2, 1.1, 0, TAU); ctx.fill();
  }
  ctx.restore();

  /* --- red base stripe --- */
  ctx.fillStyle = flash ? '#eee' : '#ff1744';
  ctx.beginPath(); ctx.roundRect(-14, 4, 28, 8, [0, 0, 7, 7]); ctx.fill();
  h.inkStroke(ctx, 2.4);

  /* --- COOK / WARM pilot LEDs --- */
  const cookOn = hop > 0.25;
  ctx.fillStyle = cookOn ? '#ff3d2e' : '#7a1f18';
  ctx.beginPath(); ctx.arc(-5.5, 8, 1.7, 0, TAU); ctx.fill();
  ctx.fillStyle = !cookOn ? '#ffb300' : '#7a5a10';
  ctx.beginPath(); ctx.arc(5.5, 8, 1.7, 0, TAU); ctx.fill();
  if (cookOn) h.radialGlow(ctx, -5.5, 8, 4.4, '255,61,46', 0.5);
  else h.radialGlow(ctx, 5.5, 8, 4.4, '255,179,0', 0.45);
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(-5.5, 8, 1.7, 0, TAU); ctx.arc(5.5, 8, 1.7, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-6, 7.5, 0.6, 0, TAU); ctx.arc(5, 7.5, 0.6, 0, TAU); ctx.fill();

  /* --- chrome domed lid with Bakelite handle --- */
  ctx.save();
  ctx.translate(ratt, 0);
  const lid = ctx.createLinearGradient(0, -14, 0, -8);
  lid.addColorStop(0, flash ? '#fff' : '#eef1f6');
  lid.addColorStop(1, flash ? '#eee' : '#9aa3b8');
  ctx.fillStyle = lid;
  ctx.beginPath(); ctx.ellipse(0, -8, 13, 5.5, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  h.inkStroke(ctx, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, -8.6, 9.5, 3.4, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  // vent slot
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(6.5, -11.6, 3.4, 1.6, 0.8); ctx.fill();
  // Bakelite handle
  ctx.fillStyle = flash ? '#eee' : '#23273a';
  ctx.beginPath(); ctx.roundRect(-4.5, -14.6, 9, 3, 1.5); ctx.fill();
  h.inkStroke(ctx, 2);
  ctx.fillStyle = flash ? '#fff' : '#ff8a3c';
  ctx.beginPath(); ctx.arc(0, -14.2, 1.5, 0, TAU); ctx.fill();
  ctx.restore();

  /* --- steam venting at jump peak --- */
  if (hop > 0.72) h.steamPuff(ctx, 8 + ratt, -15, t, e.seed, 0.75, 0.65);
  else {
    // lazy idle wisp
    ctx.globalAlpha = 0.4 + 0.25 * Math.sin(t * 6 + e.seed);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(7.5, -13); ctx.quadraticCurveTo(10, -17, 7.5, -21); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* --- angry pinched face --- */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-5, 0, 1.9, 0, TAU); ctx.arc(5, 0, 1.9, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(-5.5, -0.5, 0.6, 0, TAU); ctx.arc(4.5, -0.5, 0.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8.5, -4); ctx.lineTo(-3, -2); ctx.moveTo(8.5, -4); ctx.lineTo(3, -2); ctx.stroke();
  // gritted frown
  ctx.beginPath(); ctx.arc(0, 6.6, 2.6, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-1.4, 4.6); ctx.lineTo(-1.4, 6.4); ctx.moveTo(1.4, 4.6); ctx.lineTo(1.4, 6.4); ctx.stroke();

  ctx.restore();
}

export default { meta, draw };
