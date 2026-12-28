/* ============================================================
   SCAFFOLD — 竹棚力士 · BAMBOO SCAFFOLD BRUTE  (r 44, brute)

   Towering cross-braced HK bamboo scaffolding lashed with black
   nylon ties (篾), draped with torn green safety netting
   (尼龍網), crowned by a yellow hard hat (安全帽) over a scowling
   sun-tanned worker face. Oversized fists pump in alternation
   under a heavy lumbering sway; the frame IS the hitbox at r 44.

   Geometry contract: pure brute chaser + frontal shield — no
   telegraph; shadow (0, r+12, r*1.1), frame spans ±0.85r.
   ============================================================ */
import H, { INK, TAU } from '../art-helpers.js';

export const meta = { type: 'scaffold', name: '竹棚力士', en: 'BAMBOO SCAFFOLD BRUTE', col: '#a8c66c' };

const BAMBOO = '#a8c66c', BAMBOO_D = '#7c9c46', NET = '70,160,94', HAT = '#ffc400', SKIN = '#f0c089';

export function draw(ctx, e, t, flash, HH) {
  const h = HH || H;
  const R = e.r;                                    // 44
  const sl = Math.sin(t * 2.6 + e.seed);            // lumbering sway
  const sway = Math.sin(t * 1.7 + e.seed * 2) * 2;  // netting drift

  h.contactShadow(ctx, 0, R + 12, R * 1.1);
  ctx.translate(0, sl * 2);
  ctx.rotate(sl * 0.016);

  /* ---- bamboo frame: posts, ledgers, cross braces ---- */
  const pole = (x1, y1, x2, y2, w) => {
    ctx.strokeStyle = flash ? '#fff' : BAMBOO; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  // cross braces first (behind the ledger grid)
  pole(-R * 0.7, -R * 0.55, R * 0.7, R * 0.45, 6);
  pole(R * 0.7, -R * 0.55, -R * 0.7, R * 0.45, 6);
  // ledgers (horizontals)
  pole(-R * 0.85, -R * 0.55, R * 0.85, -R * 0.55, 7);
  pole(-R * 0.85, R * 0.45, R * 0.85, R * 0.45, 7);
  // posts (verticals) with a dark side stripe for volume
  for (const sx of [-1, 1]) {
    pole(sx * R * 0.7, -R, sx * R * 0.7, R, 8);
    ctx.strokeStyle = flash ? '#eee' : BAMBOO_D; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(sx * R * 0.7 - 2.2, -R + 3); ctx.lineTo(sx * R * 0.7 - 2.2, R - 3); ctx.stroke();
    // bamboo node rings
    ctx.strokeStyle = flash ? '#ddd' : 'rgba(90,110,50,0.8)'; ctx.lineWidth = 1.6;
    for (let y = -R + 10; y < R - 6; y += 17) {
      ctx.beginPath(); ctx.moveTo(sx * R * 0.7 - 4.4, y); ctx.lineTo(sx * R * 0.7 + 4.4, y); ctx.stroke();
    }
  }

  /* ---- torn green safety netting (尼龍網) draped on the right ---- */
  ctx.save();
  ctx.translate(sway * 0.4, 0);
  ctx.beginPath();
  ctx.moveTo(R * 0.05, -R * 0.55);
  ctx.lineTo(R * 0.85, -R * 0.55);
  ctx.lineTo(R * 0.85, R * 0.05);
  // torn jagged hem
  ctx.lineTo(R * 0.68, R * 0.2); ctx.lineTo(R * 0.55, R * 0.06); ctx.lineTo(R * 0.42, R * 0.24);
  ctx.lineTo(R * 0.28, R * 0.1); ctx.lineTo(R * 0.16, R * 0.26); ctx.lineTo(R * 0.05, R * 0.12);
  ctx.closePath();
  ctx.fillStyle = flash ? '#eee' : `rgba(${NET},0.34)`;
  ctx.fill();
  // mesh grid clipped to the panel
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(38,110,62,0.5)'; ctx.lineWidth = 1;
  for (let gx = R * 0.05; gx <= R * 0.85; gx += 8) { ctx.beginPath(); ctx.moveTo(gx, -R * 0.55); ctx.lineTo(gx, R * 0.3); ctx.stroke(); }
  for (let gy = -R * 0.55; gy <= R * 0.3; gy += 8) { ctx.beginPath(); ctx.moveTo(R * 0.05, gy); ctx.lineTo(R * 0.85, gy); ctx.stroke(); }
  ctx.restore();
  // loose torn strands fluttering
  ctx.strokeStyle = `rgba(${NET},0.6)`; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const sx2 = R * (0.2 + i * 0.24), wob = Math.sin(t * 2.4 + i * 2.2 + e.seed) * 3;
    ctx.beginPath(); ctx.moveTo(sx2, R * (0.14 + (i % 2) * 0.08));
    ctx.quadraticCurveTo(sx2 + wob, R * 0.3, sx2 + wob * 1.4, R * 0.38); ctx.stroke();
  }
  ctx.restore();

  /* ---- black nylon ties (篾) lashing the four joints ---- */
  for (const [tx, ty] of [[-R * 0.7, -R * 0.55], [R * 0.7, -R * 0.55], [-R * 0.7, R * 0.45], [R * 0.7, R * 0.45]]) {
    ctx.fillStyle = flash ? '#eee' : '#1d1a26';
    ctx.beginPath(); ctx.ellipse(tx, ty, 5.4, 4.4, 0.3, 0, TAU); ctx.fill();
    h.inkStroke(ctx, 1.6);
    // tie tails fluttering
    ctx.strokeStyle = flash ? '#ddd' : '#1d1a26'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    const tw = Math.sin(t * 3.4 + tx + e.seed) * 2;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + 4, ty + 5, tx + 2 + tw, ty + 9); ctx.stroke();
  }

  /* ---- scowling sun-tanned face between the posts ---- */
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(0, -4, 17, 0, TAU); ctx.fill(); h.inkStroke(ctx, 3.2);
  // cheek sun shade
  ctx.fillStyle = flash ? '#eee' : 'rgba(190,120,60,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 2, 14, 9, 0, 0, Math.PI); ctx.fill();
  // eyes + heavy brows
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-6, -7, 2.6, 0, TAU); ctx.arc(6, -7, 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(-6.7, -7.7, 0.8, 0, TAU); ctx.arc(5.3, -7.7, 0.8, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, -13.5); ctx.lineTo(-3, -10.5); ctx.moveTo(11, -13.5); ctx.lineTo(3, -10.5); ctx.stroke();
  // gritted mouth
  ctx.beginPath(); ctx.arc(0, 3.5, 5.5, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-2, 2.4); ctx.lineTo(-2, 5); ctx.moveTo(2, 2.4); ctx.lineTo(2, 5); ctx.stroke();

  /* ---- yellow hard hat (安全帽) ---- */
  ctx.fillStyle = flash ? '#fff' : HAT;
  ctx.beginPath(); ctx.arc(0, -16, 15, Math.PI, 0); ctx.closePath(); ctx.fill(); h.inkStroke(ctx, 3);
  ctx.beginPath(); ctx.roundRect(-18, -17.5, 36, 5, 3); ctx.fill(); h.inkStroke(ctx, 2.4);
  // crown ridge + side buttons + sheen
  ctx.strokeStyle = flash ? '#ddd' : h.shade(HAT, -0.25); ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, -30.6); ctx.lineTo(0, -18); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : h.shade(HAT, -0.3);
  ctx.beginPath(); ctx.arc(-13.5, -19, 1.6, 0, TAU); ctx.arc(13.5, -19, 1.6, 0, TAU); ctx.fill();
  h.celSheen(ctx, -9, -27, 8, 2.6, 0.5, 1.3);

  /* ---- oversized fists — alternating pump ---- */
  for (const sx of [-1, 1]) {
    const fx = sx * R * 0.95, fy = 6 - sx * sl * 5;
    ctx.fillStyle = flash ? '#fff' : '#e0a866';
    ctx.beginPath(); ctx.arc(fx, fy, 10, 0, TAU); ctx.fill(); h.inkStroke(ctx, 3);
    // knuckle lines + black wrist tape
    ctx.strokeStyle = 'rgba(18,13,29,0.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy - 3); ctx.lineTo(fx + 5, fy - 3);
    ctx.moveTo(fx - 5.5, fy + 1); ctx.lineTo(fx + 5.5, fy + 1);
    ctx.stroke();
    ctx.fillStyle = flash ? '#eee' : '#23273a';
    ctx.beginPath(); ctx.roundRect(fx - 6, fy - 13.5, 12, 4.5, 2); ctx.fill();
  }
}

export default { meta, draw };
