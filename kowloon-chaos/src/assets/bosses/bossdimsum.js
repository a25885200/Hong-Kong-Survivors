/* ============================================================
   點心皇 — KING OF DIM SUM  (milestone boss)
   Colossal two-tier woven bamboo steamer 竹蒸籠 crowned with a
   jeweled golden royal crown. Domed woven lid vents curling steam
   plumes; a row of golden Siu Mai / pleated Har Gow peeks over the
   upper tier's front rim; rosy cheeks + grumpy kingly brows on the
   lower tier. Bouncy squash-and-stretch hop from e.hopT.
   The Siu Mai volley lob fires when e.phT crosses 0, so the lid
   tilt + extra steam burst + flying-dumpling flash key off
   clamp(1 - e.phT / 0.3, 0, 1) — a pure read of e.phT.
   Design units (designR null → e.bs = 1, plain design space).
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

/* Local clamp (engine.js lives two levels up; keep the module lean). */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export const meta = { type: 'bossdimsum', name: '點心皇', en: 'KING OF DIM SUM', col: '#ffc400', designR: null };

const BAMBOO = '#c99a54', BAMBOO2 = '#d8ab63', LID = '#e0b877', KNOB = '#b5854a', WEAVE = '#9a6f33';

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, contactShadow, celSheen, steamPuff, starGlint } = h;

  const hop = Math.abs(Math.sin(e.hopT || 0));
  const k = clamp(1 - (e.phT === undefined ? 0.3 : e.phT) / 0.3, 0, 1); // lob-proximity key
  const acc = (e.pal && e.pal.col) || '#fff59d';                         // crown gem accent

  /* ---- grounded contact shadow ---- */
  contactShadow(ctx, 0, 66, 70, 0.42);

  ctx.save();
  ctx.translate(0, -hop * 8);
  ctx.scale(1 + hop * 0.04, 1 - hop * 0.05 + (1 - hop) * 0.07);

  /* ---- lower steamer tier + weave ---- */
  ctx.fillStyle = flash ? '#fff' : BAMBOO;
  ctx.beginPath(); ctx.roundRect(-58, 4, 116, 58, 12); ctx.fill(); inkStroke(ctx, 3.8);
  ctx.strokeStyle = flash ? '#ddd' : WEAVE; ctx.lineWidth = 2.2;
  for (let y = 14; y < 58; y += 11) { ctx.beginPath(); ctx.moveTo(-55, y); ctx.lineTo(55, y); ctx.stroke(); }
  for (let x = -45; x <= 45; x += 15) { ctx.beginPath(); ctx.moveTo(x, 7); ctx.lineTo(x, 59); ctx.stroke(); }
  celSheen(ctx, -52, 7, 104, 3, 0.22, 1.5);

  /* ---- upper steamer tier + weave ---- */
  ctx.fillStyle = flash ? '#fff' : BAMBOO2;
  ctx.beginPath(); ctx.roundRect(-48, -34, 96, 40, 10); ctx.fill(); inkStroke(ctx, 3.4);
  ctx.strokeStyle = flash ? '#ddd' : '#a5793c'; ctx.lineWidth = 2;
  for (let y = -26; y < 2; y += 10) { ctx.beginPath(); ctx.moveTo(-45, y); ctx.lineTo(45, y); ctx.stroke(); }
  for (let x = -32; x <= 32; x += 16) { ctx.beginPath(); ctx.moveTo(x, -31); ctx.lineTo(x, 3); ctx.stroke(); }
  celSheen(ctx, -43, -31, 86, 2.6, 0.25, 1.3);

  /* ---- dumpling helper: golden Siu Mai cup / pleated Har Gow ---- */
  const dumpling = (x, y, gow) => {
    if (gow) {
      /* har gow — pleated translucent skin with a pink prawn hint */
      ctx.fillStyle = flash ? '#fff' : '#f6efe4';
      ctx.beginPath(); ctx.roundRect(x - 5.5, y - 3.5, 11, 8.5, [4.5, 4.5, 3, 3]); ctx.fill();
      ctx.fillStyle = 'rgba(255,150,160,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 1.5, 3.4, 2.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(160,120,90,0.7)'; ctx.lineWidth = 1;
      for (const px of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(x + px, y - 3); ctx.quadraticCurveTo(x + px + 1, y - 1, x + px, y + 1); ctx.stroke(); }
      inkStroke(ctx, 1.7);
    } else {
      /* siu mai — pleated cup, golden pork top, orange roe */
      ctx.fillStyle = flash ? '#fff' : '#e9c46a';
      ctx.beginPath(); ctx.roundRect(x - 5.5, y - 3, 11, 9, [1.5, 1.5, 3, 3]); ctx.fill();
      ctx.strokeStyle = 'rgba(150,105,45,0.75)'; ctx.lineWidth = 1;
      for (const px of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(x + px, y - 2); ctx.lineTo(x + px, y + 4.5); ctx.stroke(); }
      ctx.fillStyle = flash ? '#eee' : '#d98e2b';
      ctx.beginPath(); ctx.ellipse(x, y - 3, 5, 2.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = flash ? '#f66' : '#e05a2b';
      ctx.beginPath(); ctx.arc(x, y - 3.4, 1.5, 0, TAU); ctx.fill();
      inkStroke(ctx, 1.7);
    }
  };
  /* dumpling row peeking over the upper tier's front rim */
  dumpling(-33, 2, false); dumpling(-11, 2, true); dumpling(11, 2, false); dumpling(33, 2, true);

  /* ---- domed woven lid — tilts & lifts as the volley lob fires ---- */
  ctx.save();
  ctx.translate(0, -34 - k * 6);
  ctx.rotate(k * 0.1);
  ctx.fillStyle = flash ? '#fff' : LID;
  ctx.beginPath(); ctx.ellipse(0, 0, 50, 18, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); inkStroke(ctx, 3.4);
  /* concentric dome weave rings */
  ctx.strokeStyle = flash ? '#ddd' : '#a5793c'; ctx.lineWidth = 1.8;
  for (const rr of [16, 30, 43]) { ctx.beginPath(); ctx.ellipse(0, -0.5, rr, rr * 0.36, 0, Math.PI, 0); ctx.stroke(); }
  /* lid rim highlight + vent knob */
  celSheen(ctx, -34, -13, 40, 2.6, 0.4, 1.3);
  ctx.fillStyle = flash ? '#fff' : KNOB;
  ctx.beginPath(); ctx.arc(0, -16, 7, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(-2, -18, 1.8, 0, TAU); ctx.fill();
  ctx.restore();

  /* ---- steam: helper puffs + custom curls + lob burst ---- */
  steamPuff(ctx, -26, -46, t, 1, 1.05, 0.5);
  steamPuff(ctx, 26, -46, t, 2, 1.05, 0.5);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const sx of [-26, 0, 26]) {
    ctx.beginPath(); ctx.moveTo(sx, -44);
    ctx.quadraticCurveTo(sx + 6 * Math.sin(t * 4 + sx), -56, sx + 3 * Math.sin(t * 3 + sx), -66);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  /* lob burst — the lid pops steam as the volley leaves */
  if (k > 0.04) {
    steamPuff(ctx, 0, -54, t, 7, 1.4, 0.25 + 0.5 * k);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * k).toFixed(3) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, -52);
    ctx.quadraticCurveTo(12 + 5 * Math.sin(t * 5), -66, 8 + 4 * Math.sin(t * 4), -78 - k * 8);
    ctx.stroke();
  }

  /* ---- lob flash: dumplings tumbling out of the popped lid ---- */
  if (k > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 1.25);
    dumpling(-19 + k * 6, -64 - k * 24, false);
    dumpling(2, -72 - k * 28, true);
    dumpling(21 - k * 4, -62 - k * 20, false);
    ctx.restore();
    starGlint(ctx, 2, -74 - k * 28, 4 + k * 3, '255,233,160', 0.8 * k);
  }

  /* ---- king face on the lower tier ---- */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-17, 26, 4.4, 0, TAU); ctx.arc(17, 26, 4.4, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-18.4, 24.6, 1.3, 0, TAU); ctx.arc(15.6, 24.6, 1.3, 0, TAU); ctx.fill();
  /* grumpy kingly brows */
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-25, 17); ctx.lineTo(-11, 21); ctx.moveTo(25, 17); ctx.lineTo(11, 21); ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-25, 17); ctx.lineTo(-21, 15.4); ctx.moveTo(25, 17); ctx.lineTo(21, 15.4); ctx.stroke();
  /* mouth */
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 38, 8, 0.15, Math.PI - 0.15); ctx.stroke();
  /* rosy cheeks */
  ctx.fillStyle = 'rgba(255,110,110,0.5)';
  ctx.beginPath(); ctx.arc(-28, 34, 5.5, 0, TAU); ctx.arc(28, 34, 5.5, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,150,150,0.4)';
  ctx.beginPath(); ctx.arc(-28, 33, 3, 0, TAU); ctx.arc(28, 33, 3, 0, TAU); ctx.fill();

  /* ---- jeweled royal crown ---- */
  ctx.fillStyle = flash ? '#fff' : '#ffc400';
  ctx.beginPath();
  ctx.moveTo(-20, -52); ctx.lineTo(-20, -66); ctx.lineTo(-10, -58); ctx.lineTo(0, -70); ctx.lineTo(10, -58); ctx.lineTo(20, -66); ctx.lineTo(20, -52);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 3);
  /* crown base band */
  ctx.beginPath(); ctx.roundRect(-21, -57, 42, 7, 2); ctx.fill(); inkStroke(ctx, 2.4);
  /* jewels: ruby / accent / topaz */
  ctx.fillStyle = flash ? '#f66' : '#ff2a55';
  ctx.beginPath(); ctx.arc(-12, -53.5, 2.2, 0, TAU); ctx.fill();
  ctx.fillStyle = flash ? '#eee' : acc;
  ctx.beginPath(); ctx.arc(0, -53.5, 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = flash ? '#6ee' : '#00c8e5';
  ctx.beginPath(); ctx.arc(12, -53.5, 2.2, 0, TAU); ctx.fill();
  /* peak glints */
  starGlint(ctx, 0, -70, 3.4, '255,255,255', 0.7 + 0.3 * Math.sin(t * 5));
  starGlint(ctx, -20, -66, 2.2, '255,255,255', 0.5);
  starGlint(ctx, 20, -66, 2.2, '255,255,255', 0.5);

  ctx.restore();
}

export default { meta, draw };
