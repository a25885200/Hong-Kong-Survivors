/* ============================================================
   JIANGSHI — 殭屍 · HOPPING QING MANDARIN  (r 15)

   Friendly hopping minion (Charm Fan ghost-money conversion):
   traditional Qing-dynasty mandarin robe in deep indigo with gold
   trim, round mandarin cap with a red button, pale jade-green
   face with X eyes, rosy cheeks and a poking red tongue, stiff
   outstretched arms and a fluttering yellow 靈符 talisman on the
   chest. Rhythmic hop bounce: |sin(hopT)| lifts the body 8px
   while the contact shadow stays planted on the ground.

   Geometry contract: two entry points —
   · draw()        entity-local (ctx pre-translated to e.x/e.y)
   · drawMinion()  world-space from main.js (m carries x/y/hopT)
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'jiangshi', name: '殭屍', en: 'HOPPING JIANGSHI', col: '#9fd6a0' };

const ROBE = '#2b3a67', JADE = '#9fd6a0', CAP = '#1d1530', GOLD = '#ffc400';

/* Shared body — drawn at the local origin, already hop-lifted. */
function drawBody(ctx, h, t, flash, seed) {
  /* ---- stiff outstretched arms (behind the robe) ---- */
  ctx.fillStyle = flash ? '#fff' : ROBE;
  ctx.beginPath();
  ctx.roundRect(-24, -6, 14, 7, 3.5);
  ctx.roundRect(10, -6, 14, 7, 3.5);
  ctx.fill(); h.inkStroke(ctx, 2.4);
  // gold cuff bands + jade hands
  ctx.strokeStyle = flash ? '#ddd' : GOLD; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-22, -5.5); ctx.lineTo(-22, 0.5); ctx.moveTo(22, -5.5); ctx.lineTo(22, 0.5); ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : JADE;
  ctx.beginPath(); ctx.arc(-24.5, -2.5, 3, 0, TAU); ctx.arc(24.5, -2.5, 3, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 1.6);

  /* ---- deep-indigo mandarin robe ---- */
  const rg = ctx.createLinearGradient(0, -8, 0, 16);
  rg.addColorStop(0, flash ? '#fff' : '#35477c');
  rg.addColorStop(1, flash ? '#eee' : ROBE);
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.roundRect(-11, -8, 22, 24, 6); ctx.fill();
  h.inkStroke(ctx, 3);
  // gold trim: chest band + hem
  ctx.strokeStyle = flash ? '#ddd' : GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(11, 2); ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-10, 13.5); ctx.lineTo(10, 13.5); ctx.stroke();
  // cel shade on the robe's right side
  ctx.fillStyle = 'rgba(18,13,29,0.18)';
  ctx.beginPath(); ctx.roundRect(4, -7, 7, 22, [0, 6, 6, 0]); ctx.fill();

  /* ---- fluttering yellow 靈符 talisman on the chest ---- */
  ctx.save();
  ctx.translate(0, -5);
  ctx.rotate(Math.sin(t * 4 + seed) * 0.14);
  ctx.fillStyle = flash ? '#fff' : '#ffe08a';
  ctx.beginPath(); ctx.roundRect(-4, 0, 8, 13, 1.5); ctx.fill();
  h.inkStroke(ctx, 1.5);
  // cinnabar seal marks
  ctx.strokeStyle = flash ? '#ddd' : '#d43a2f'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, 3); ctx.lineTo(2, 3);
  ctx.moveTo(0, 3); ctx.lineTo(0, 7);
  ctx.moveTo(-2, 7); ctx.lineTo(2, 7);
  ctx.moveTo(-2, 10); ctx.lineTo(2, 10);
  ctx.stroke();
  ctx.restore();

  /* ---- pale jade-green head ---- */
  ctx.fillStyle = flash ? '#fff' : JADE;
  ctx.beginPath(); ctx.arc(0, -16, 11, 0, TAU); ctx.fill();
  h.inkStroke(ctx, 3);
  // rosy cheeks
  ctx.fillStyle = 'rgba(240,120,130,0.45)';
  ctx.beginPath(); ctx.arc(-6.5, -13.5, 2.4, 0, TAU); ctx.arc(6.5, -13.5, 2.4, 0, TAU); ctx.fill();
  // X eyes
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -19); ctx.lineTo(-3, -15); ctx.moveTo(-3, -19); ctx.lineTo(-7, -15);
  ctx.moveTo(3, -19); ctx.lineTo(7, -15); ctx.moveTo(7, -19); ctx.lineTo(3, -15);
  ctx.stroke();
  // poking red tongue
  ctx.fillStyle = flash ? '#eee' : '#ff5c7a';
  ctx.beginPath(); ctx.roundRect(-2.5, -11, 5, 7, 2.5); ctx.fill();
  h.inkStroke(ctx, 1.8);
  ctx.strokeStyle = 'rgba(18,13,29,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -6); ctx.stroke();

  /* ---- round mandarin cap with red button ---- */
  ctx.fillStyle = flash ? '#eee' : CAP;
  ctx.beginPath(); ctx.roundRect(-12, -26, 24, 7, 3); ctx.fill(); h.inkStroke(ctx, 2.4);
  ctx.beginPath(); ctx.roundRect(-6, -31, 12, 7, 3); ctx.fill(); h.inkStroke(ctx, 2.4);
  ctx.fillStyle = flash ? '#fff' : '#ff3d2e';
  ctx.beginPath(); ctx.arc(0, -31, 2.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.arc(-0.8, -31.8, 0.8, 0, TAU); ctx.fill();
}

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const hop = Math.abs(Math.sin(e.hopT));
  // shadow stays planted while the body hops
  h.contactShadow(ctx, 0, 14, 12);
  ctx.save();
  ctx.translate(0, -hop * 8);
  drawBody(ctx, h, t, flash, e.seed);
  ctx.restore();
}

/* World-space minion pass from main.js — m carries its own x/y. */
export function drawMinion(ctx, m, t) {
  const hop = Math.abs(Math.sin(m.hopT));
  H.contactShadow(ctx, m.x, m.y + 14, 12);
  ctx.save();
  ctx.translate(m.x, m.y - hop * 8);
  drawBody(ctx, H, t, m.flash > 0, m.seed);
  ctx.restore();
}

export default { meta, draw, drawMinion };
