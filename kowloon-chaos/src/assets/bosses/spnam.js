/* ============================================================
   陳浩南 銅鑼灣揸Fit人 — CAUSEWAY BAY BOSS  (HK Super Boss)
   Flowing shoulder-length dark hair strands swaying in the wind
   (the 5-strand quad curves + flyaways), an open studded black
   leather biker jacket with asymmetric zip and collar studs, a
   coiled blue-ink dragon tattoo reading as head + scales on the
   forearm, an intense piercing gaze (brow ridge + glint), and the
   gleaming broad-bladed watermelon knife 西瓜刀 — bathed in a
   neon Causeway Bay magenta/gold aura with rising dragon-qi
   wisps whenever e.dragonPow > 0 (pow ring geometry kept EXACT).
   Scaled boss: design units inside e.bs (designR 40).
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'spnam', name: '陳浩南 銅鑼灣揸Fit人', en: 'CAUSEWAY BAY BOSS', col: '#ff2a85', designR: 40 };

const LEATHER = '#14161f', TROUSER = '#191c2a', SKIN = '#d9a066', SHIRT = '#3a3f52', INKBLUE = '#2f6fb2';

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, radialGlow, starGlint } = h;

  const s = e.bs || 1;
  const seed = e.seed || 0;
  const pow = (e.dragonPow || 0) > 0;
  const slash = e.phase === 'slash' || e.phase === 'slashTele';

  /* ---- grounded contact shadow ---- */
  ctx.fillStyle = 'rgba(10,8,18,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.32, e.r * 0.95, e.r * 0.34, 0, 0, TAU);
  ctx.fill();

  /* ---- 社團龍頭霸氣 pow aura (ring geometry EXACT) ---- */
  if (pow) {
    radialGlow(ctx, 0, -8 * s, 46 * s, '255,42,133', 0.16 + 0.06 * Math.sin(t * 9));
    radialGlow(ctx, 0, -8 * s, 30 * s, '255,196,0', 0.1 + 0.05 * Math.sin(t * 7 + 1));
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t * 9);
    ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(0, -8 * s, 40 * s, 0, TAU); ctx.stroke();
    ctx.restore();
    /* inner gold echo ring */
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 9 + 0.8);
    ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.arc(0, -8 * s, 35 * s, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  /* ---- legs ---- */
  ctx.strokeStyle = INK; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  const step = Math.sin(t * 8 + seed) * 4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  ctx.strokeStyle = flash ? '#fff' : TROUSER; ctx.lineWidth = 4.4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  /* boot tips */
  ctx.fillStyle = flash ? '#eee' : '#0c0e16';
  ctx.beginPath(); ctx.ellipse(-7 * s + step * 0.4, 30.5 * s, 3.4 * s, 1.8 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7 * s - step * 0.4, 30.5 * s, 3.4 * s, 1.8 * s, 0, 0, TAU); ctx.fill();

  /* ---- open studded leather biker jacket ---- */
  ctx.beginPath();
  ctx.moveTo(-17 * s, 14 * s);
  ctx.quadraticCurveTo(-20 * s, -10 * s, -11 * s, -17 * s);
  ctx.lineTo(11 * s, -17 * s);
  ctx.quadraticCurveTo(20 * s, -10 * s, 17 * s, 14 * s);
  ctx.quadraticCurveTo(0, 20 * s, -17 * s, 14 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : LEATHER;
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s; ctx.lineJoin = 'round'; ctx.stroke();
  /* leather sheen */
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(-15 * s, -8 * s); ctx.quadraticCurveTo(-16.5 * s, 2 * s, -14 * s, 10 * s); ctx.stroke();
  /* asymmetric zip + pull */
  ctx.strokeStyle = flash ? '#c9d2da' : '#8a94a2'; ctx.lineWidth = 1.3 * s;
  ctx.beginPath(); ctx.moveTo(-4.5 * s, -14 * s); ctx.lineTo(3 * s, 12 * s); ctx.stroke();
  ctx.fillStyle = '#c9d2da';
  ctx.beginPath(); ctx.arc(-3.6 * s, -11 * s, 1 * s, 0, TAU); ctx.fill();
  /* studded collar + collar studs */
  ctx.fillStyle = flash ? '#eee' : h.shade(LEATHER, 0.14);
  ctx.beginPath(); ctx.moveTo(-10 * s, -16.5 * s); ctx.lineTo(-2 * s, -14 * s); ctx.lineTo(-6 * s, -9.5 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.2 * s);
  ctx.beginPath(); ctx.moveTo(10 * s, -16.5 * s); ctx.lineTo(2 * s, -14 * s); ctx.lineTo(6 * s, -9.5 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.2 * s);
  ctx.fillStyle = '#c9d2da';
  ctx.beginPath(); ctx.arc(-7.6 * s, -14.6 * s, 0.8 * s, 0, TAU); ctx.arc(-5.4 * s, -12.4 * s, 0.8 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(7.6 * s, -14.6 * s, 0.8 * s, 0, TAU); ctx.arc(5.4 * s, -12.4 * s, 0.8 * s, 0, TAU); ctx.fill();

  /* ---- silver studs (contract line) ---- */
  ctx.fillStyle = flash ? '#fff' : '#c9d2da';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc((-12 + i * 3) * s, (-8 + i * 4.6) * s, 1.3 * s, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc((-12.4 + i * 3) * s, (-8.5 + i * 4.6) * s, 0.45 * s, 0, TAU); ctx.fill();
  }

  /* ---- open shirt V ---- */
  ctx.fillStyle = flash ? '#fff' : SHIRT;
  ctx.beginPath(); ctx.moveTo(-5 * s, -15 * s); ctx.lineTo(0, -2 * s); ctx.lineTo(5 * s, -15 * s); ctx.closePath(); ctx.fill();
  /* chest hair hint */
  ctx.strokeStyle = 'rgba(18,13,29,0.4)'; ctx.lineWidth = 0.8 * s;
  ctx.beginPath(); ctx.moveTo(-1.4 * s, -11 * s); ctx.lineTo(0, -9.6 * s); ctx.lineTo(1.4 * s, -11 * s); ctx.stroke();

  /* ---- dragon tattoo coil — head + scales on the left forearm ---- */
  ctx.strokeStyle = flash ? '#fff' : INKBLUE; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-15 * s, 2 * s, 4.4 * s, 0.4, 5.2);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(-15 * s, 2 * s, 2 * s, 2.4, 6.4); ctx.stroke();
  /* scale ticks along the outer coil */
  ctx.lineWidth = 1 * s;
  for (let i = 0; i < 4; i++) {
    const sa = 0.9 + i * 1.1;
    ctx.beginPath();
    ctx.arc(-15 * s, 2 * s, 3.4 * s, sa, sa + 0.5);
    ctx.stroke();
  }
  /* dragon head at the coil terminus (angle 5.2 on r 4.4) */
  const hx = -15 * s + Math.cos(5.2) * 4.4 * s, hy = 2 * s + Math.sin(5.2) * 4.4 * s;
  ctx.fillStyle = flash ? '#fff' : INKBLUE;
  ctx.beginPath();
  ctx.moveTo(hx - 1.6 * s, hy + 0.8 * s);
  ctx.lineTo(hx + 2.4 * s, hy - 1.2 * s);
  ctx.lineTo(hx + 0.6 * s, hy - 2.6 * s);
  ctx.closePath(); ctx.fill();
  /* dragon eye + whisker */
  ctx.fillStyle = flash ? '#1d2233' : '#eaf6ff';
  ctx.beginPath(); ctx.arc(hx + 0.7 * s, hy - 1.1 * s, 0.55 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = flash ? '#fff' : INKBLUE; ctx.lineWidth = 0.8 * s;
  ctx.beginPath(); ctx.moveTo(hx + 2.2 * s, hy - 0.8 * s); ctx.quadraticCurveTo(hx + 3.6 * s, hy + 0.4 * s, hx + 3 * s, hy + 1.8 * s); ctx.stroke();

  /* ---- head — piercing gaze ---- */
  ctx.beginPath(); ctx.arc(0, -26 * s, 10.5 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : SKIN; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.stroke();
  /* hair cap */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, -29 * s, 10.6 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  /* 5 flowing hair strands (contract curves) + 3 wind flyaways */
  ctx.strokeStyle = INK; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 4.4 * s, -33 * s);
    ctx.quadraticCurveTo(i * 5.6 * s, -22 * s, i * 5 * s + Math.sin(t * 3 + i) * 1.4 * s, -12 * s);
    ctx.stroke();
  }
  ctx.lineWidth = 1.2 * s;
  for (const i of [-2, 0, 2]) {
    ctx.beginPath();
    ctx.moveTo(i * 3.8 * s, -34 * s);
    ctx.quadraticCurveTo(i * 6.4 * s, -20 * s, i * 5.8 * s + Math.sin(t * 2.6 + i * 1.3) * 2.8 * s, -7 * s);
    ctx.stroke();
  }
  /* brow ridge + theFit stare */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.7 * s;
  ctx.beginPath(); ctx.moveTo(-6.6 * s, -27.8 * s); ctx.lineTo(-2 * s, -26.9 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6.6 * s, -27.8 * s); ctx.lineTo(2 * s, -26.9 * s); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.8 * s, -25.5 * s, 1.5 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(3.8 * s, -25.5 * s, 1.5 * s, 0, TAU); ctx.fill();
  /* eye glints */
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(-4.3 * s, -26 * s, 0.5 * s, 0, TAU); ctx.arc(3.3 * s, -26 * s, 0.5 * s, 0, TAU); ctx.fill();
  /* mouth — set grim line */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3 * s;
  ctx.beginPath(); ctx.moveTo(-3 * s, -20.6 * s); ctx.lineTo(3 * s, -20.6 * s); ctx.stroke();

  /* ---- watermelon knife 西瓜刀 — raised, gleaming ---- */
  ctx.save();
  ctx.translate(16 * s, -6 * s);
  ctx.rotate(-0.7 + Math.sin(t * 2.2) * 0.06);
  /* slash crescent smear during the slash window */
  if (slash) {
    ctx.fillStyle = 'rgba(255,42,133,0.22)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26 * s, -0.7, 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,213,74,0.18)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26 * s, -0.45, 0.3); ctx.closePath(); ctx.fill();
  }
  /* dragon-qi aura wash on the blade when charged */
  if (pow) {
    const bg = ctx.createLinearGradient(0, 0, 0, -24 * s);
    bg.addColorStop(0, 'rgba(255,42,133,' + (0.34 + 0.16 * Math.sin(t * 8)).toFixed(3) + ')');
    bg.addColorStop(1, 'rgba(255,196,0,' + (0.4 + 0.18 * Math.sin(t * 8 + 0.7)).toFixed(3) + ')');
    ctx.beginPath();
    ctx.moveTo(-4.5 * s, 0); ctx.lineTo(4.5 * s, 0); ctx.lineTo(3.4 * s, -22 * s); ctx.lineTo(-1 * s, -24 * s);
    ctx.closePath();
    ctx.fillStyle = bg; ctx.fill();
    /* rising dragon-qi wisps */
    ctx.lineWidth = 1.4 * s; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const qph = (t * 1.4 + i * 0.33) % 1;
      const qx = (i - 1) * 2.6 * s + Math.sin(t * 4 + i) * 1.2 * s;
      ctx.strokeStyle = i === 1 ? 'rgba(255,196,0,' + (0.5 * (1 - qph)).toFixed(3) + ')' : 'rgba(255,42,133,' + (0.5 * (1 - qph)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(qx, -22 * s - qph * 4 * s);
      ctx.quadraticCurveTo(qx + 3 * s * Math.sin(t * 5 + i), -27 * s - qph * 6 * s, qx + Math.sin(t * 4 + i * 2) * 2.4 * s, -32 * s - qph * 8 * s);
      ctx.stroke();
    }
  }
  /* grip */
  ctx.fillStyle = '#4a3c28';
  ctx.fillRect(-2 * s, 0, 4 * s, 9 * s);
  ctx.strokeStyle = 'rgba(18,13,29,0.5)'; ctx.lineWidth = 0.8 * s;
  ctx.beginPath(); ctx.moveTo(-2 * s, 2.4 * s); ctx.lineTo(2 * s, 2.4 * s); ctx.moveTo(-2 * s, 5 * s); ctx.lineTo(2 * s, 5 * s); ctx.stroke();
  /* blade */
  ctx.beginPath();
  ctx.moveTo(-4.5 * s, 0); ctx.lineTo(4.5 * s, 0); ctx.lineTo(3.4 * s, -22 * s); ctx.lineTo(-1 * s, -24 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#fff' : '#b9c6d2'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * s; ctx.lineJoin = 'round'; ctx.stroke();
  /* edge glint */
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.moveTo(2.4 * s, -3 * s); ctx.lineTo(1.8 * s, -20 * s); ctx.stroke();
  /* charged blade spark */
  if (pow) starGlint(ctx, 2.1 * s, -12 * s, 3.6 * s, '255,246,180', 0.7 + 0.3 * Math.sin(t * 10));
  ctx.restore();
}

export default { meta, draw };
