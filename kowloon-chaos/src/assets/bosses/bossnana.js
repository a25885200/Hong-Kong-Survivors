/* ============================================================
   屯門娜娜 — TUEN MUN NANA  (milestone boss, sprint AI)
   Plaza singer with high bouncy twin-tails 雙馬尾 + swaying
   ribbons, off-shoulder white crop top, colorful triangle-pattern
   mini-skirt, tall white chunky platform boots, rosy blush and a
   silver wireless microphone raised overhead during the wave.
   Concentric magenta-and-cyan musical heart shockwaves (contract
   ring radii EXACT: 270*s telegraph contraction, 300*s wavefront
   cap) with a heart silhouette pulsing at the wave origin, gold
   ♪ notes riding the rings, and a 560*s disco spotlight cone
   during spotTele.
   Scaled boss: body art in design units inside ctx.scale(s, s);
   ground telegraphs OUTSIDE the scale with radii × s.
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'bossnana', name: '屯門娜娜', en: 'PLAZA DANCE DUO', col: '#ff2a85', designR: 30 };

const MAGENTA = '#ff2a85', CYAN = '#00e5ff', BOOT = '#f4f2ea', SOLE = '#c9c2b2',
      TOP = '#fdf6f0', SKIRT = '#ff2a85', TRI = '#ffd1e6', SKIN = '#f0c090', HAIR = '#3a2a20';

/* Local clamp (engine.js lives two levels up; keep the module lean). */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, contactShadow, celSheen, radialGlow, starGlint } = h;

  const s = e.bs || 1;                      // design-unit body scale — telegraphs share it 1:1
  const flip = Math.cos(e.facing || 0) < 0 ? -1 : 1;
  const wave = e.phase === 'wave';
  const wtele = e.phase === 'waveTele';
  const stele = e.phase === 'spotTele';
  const acc = (e.pal && e.pal.col) || MAGENTA;  // palette accent (ribbon bows)

  /* heart silhouette path (wave-origin pulse) */
  const heart = (x, y, sz) => {
    ctx.beginPath();
    ctx.moveTo(x, y + sz * 0.34);
    ctx.bezierCurveTo(x - sz, y - sz * 0.34, x - sz * 0.54, y - sz * 1.06, x, y - sz * 0.4);
    ctx.bezierCurveTo(x + sz * 0.54, y - sz * 1.06, x + sz, y - sz * 0.34, x, y + sz * 0.34);
    ctx.closePath();
  };

  /* ================= ground telegraphs (painted FIRST) ================= */
  /* contracting heart ring during the wave telegraph — radii EXACT */
  if (wtele) {
    const rr = 270 * s * (0.4 + 0.6 * clamp((e.phT === undefined ? 0.3 : e.phT) / 0.7, 0, 1));
    ctx.save();
    ctx.strokeStyle = 'rgba(255,42,133,0.75)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,229,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, Math.max(4, rr - 7 * s), 0, TAU); ctx.stroke();
    /* heart silhouette pulsing at the wave origin */
    const hp = 0.5 + 0.5 * Math.sin(t * 10);
    ctx.fillStyle = 'rgba(255,42,133,' + (0.16 + 0.14 * hp).toFixed(3) + ')';
    heart(0, 0, 11 + hp * 4); ctx.fill();
    ctx.strokeStyle = 'rgba(0,229,255,' + (0.25 + 0.25 * hp).toFixed(3) + ')'; ctx.lineWidth = 1.6;
    heart(0, 0, 15 + hp * 5); ctx.stroke();
    ctx.restore();
  }
  /* disco spotlight cone from the mic hand — the 560*s beam corridor */
  if (stele) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 20);
    ctx.save();
    ctx.translate(0, -26 * s);
    ctx.rotate(e.aim || 0);
    const gr = ctx.createLinearGradient(14, 0, 574, 0);
    gr.addColorStop(0, 'rgba(255,255,255,' + (0.42 * pulse).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(255,42,133,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(14 * s, -10 * s, 560 * s, 20 * s);
    ctx.strokeStyle = 'rgba(255,42,133,' + (0.8 * pulse).toFixed(3) + ')'; ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(14 * s, -10 * s, 560 * s, 20 * s);
    ctx.setLineDash([]);
    /* spotlight fixture + origin wash at the beam mouth */
    radialGlow(ctx, 16 * s, 0, 30 * s, '255,255,255', 0.4 * pulse);
    radialGlow(ctx, 16 * s, 0, 46 * s, '255,42,133', 0.22 * pulse);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(11 * s, 0, 4.2 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + (0.6 + 0.4 * pulse).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(12.4 * s, 0, 1.8 * s, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /* expanding sonic heart rings (skip not-yet-launched staggered rings) */
  if (wave && e.rings) {
    for (const ring of e.rings) {
      if (ring.r <= 0) continue;
      const k = clamp(1 - ring.r / (300 * s), 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,42,133,' + (0.3 + 0.55 * k).toFixed(3) + ')';
      ctx.lineWidth = (10 * (1 - k * 0.5) + 3) * s;
      ctx.beginPath(); ctx.arc(0, 0, ring.r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,229,255,' + (0.2 + 0.5 * k).toFixed(3) + ')';
      ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(3, ring.r - 9 * s), 0, TAU); ctx.stroke();
      /* heart shimmer riding just inside the magenta front */
      ctx.strokeStyle = 'rgba(255,120,180,' + (0.25 * k).toFixed(3) + ')'; ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(2, ring.r - 18 * s), 0, TAU); ctx.stroke();
      /* gold ♪ notes orbiting the wavefront */
      ctx.fillStyle = 'rgba(255,213,74,' + (0.5 + 0.4 * k).toFixed(3) + ')';
      ctx.font = '700 ' + Math.round(16 * s) + 'px Fredoka, "Microsoft JhengHei", sans-serif';
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + t * 2;
        ctx.fillText('♪', Math.cos(a) * ring.r - 5, Math.sin(a) * ring.r + 5);
      }
      ctx.restore();
    }
  }

  /* ---- grounded contact shadow ---- */
  contactShadow(ctx, 0, e.r + 11, e.r * 0.95);

  ctx.save();
  ctx.scale(s, s);                          // design-unit body — 1:1 with the scaled hitboxes
  ctx.scale(flip, 1);
  ctx.rotate(Math.sin(t * 3 + (e.seed || 0)) * 0.08);

  /* ---- tall white chunky platform boots ---- */
  ctx.fillStyle = flash ? '#fff' : BOOT;
  ctx.beginPath(); ctx.roundRect(-11, 12, 9, 17, 3); ctx.roundRect(2, 12, 9, 17, 3); ctx.fill(); inkStroke(ctx, 2.4);
  /* boot shaft straps */
  ctx.strokeStyle = flash ? '#ddd' : SOLE; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-10.4, 17); ctx.lineTo(-2.6, 17); ctx.moveTo(2.6, 17); ctx.lineTo(10.4, 17); ctx.stroke();
  /* chunky platform soles + tread */
  ctx.fillStyle = flash ? '#eee' : SOLE;
  ctx.beginPath(); ctx.roundRect(-12, 26, 11, 4, 2); ctx.roundRect(1, 26, 11, 4, 2); ctx.fill(); inkStroke(ctx, 1.8);
  ctx.fillStyle = flash ? '#ddd' : '#a89f8d';
  ctx.beginPath(); ctx.roundRect(-12, 28.4, 11, 1.6, 0.8); ctx.roundRect(1, 28.4, 11, 1.6, 0.8); ctx.fill();

  /* ---- triangle-pattern mini skirt + waistband ---- */
  ctx.fillStyle = flash ? '#fff' : SKIRT;
  ctx.beginPath();
  ctx.moveTo(-14, 2); ctx.lineTo(14, 2); ctx.lineTo(17, 15); ctx.lineTo(-17, 15);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = flash ? '#eee' : TRI;
  for (const tx of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(tx - 4, 5); ctx.lineTo(tx + 4, 5); ctx.lineTo(tx, 12); ctx.closePath(); ctx.fill(); }
  /* accent dots between the triangles + waistband */
  ctx.fillStyle = flash ? '#eee' : CYAN;
  ctx.beginPath(); ctx.arc(-4.5, 8.5, 1.1, 0, TAU); ctx.arc(4.5, 8.5, 1.1, 0, TAU); ctx.fill();
  ctx.fillStyle = flash ? '#eee' : h.shade(SKIRT, -0.25);
  ctx.beginPath(); ctx.roundRect(-14.5, 0.6, 29, 3.4, 1.6); ctx.fill(); inkStroke(ctx, 1.8);

  /* ---- off-shoulder white crop top ---- */
  ctx.fillStyle = flash ? '#fff' : TOP;
  ctx.beginPath(); ctx.roundRect(-13, -14, 26, 18, 7); ctx.fill(); inkStroke(ctx, 2.8);
  /* sleeve bands + bare shoulder hints */
  ctx.fillStyle = flash ? '#eee' : TOP;
  ctx.beginPath(); ctx.ellipse(-12.4, -10.6, 3.4, 2.4, -0.2, 0, TAU); ctx.ellipse(12.4, -10.6, 3.4, 2.4, 0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = flash ? '#ddd' : SOLE; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-15, -10.6); ctx.lineTo(-9.6, -10.6); ctx.moveTo(9.6, -10.6); ctx.lineTo(15, -10.6); ctx.stroke();
  /* neckline curve */
  ctx.strokeStyle = flash ? '#ddd' : SKIN; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-12, -10); ctx.quadraticCurveTo(0, -14, 12, -10); ctx.stroke();
  celSheen(ctx, -10, -12, 8, 2.2, 0.4, 1.1);

  /* ---- arms — mic arm rises for the wave ---- */
  const micUp = wtele || wave ? 6 : 0;
  ctx.strokeStyle = flash ? '#fff' : SKIN; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(20, -22 - micUp); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-16, 0); ctx.stroke();
  /* hands */
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(20, -22 - micUp, 2.7, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(-16, 0, 2.5, 0, TAU); ctx.fill();

  /* ---- silver wireless microphone (raised overhead) ---- */
  ctx.save(); ctx.translate(20, -22 - micUp);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-2, -2, 4, 12, 2); ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#dfe6ee';
  ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, TAU); ctx.fill(); inkStroke(ctx, 1.8);
  /* mic mesh + glint */
  ctx.strokeStyle = 'rgba(18,13,29,0.4)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-3.4, -5); ctx.lineTo(3.4, -5); ctx.moveTo(-3.4, -3); ctx.lineTo(3.4, -3); ctx.stroke();
  starGlint(ctx, 2.6, -6.4, 2.4, '255,255,255', 0.75 + 0.25 * Math.sin(t * 7));
  ctx.restore();

  /* ---- head + swaying twin tails with ribbons ---- */
  ctx.fillStyle = flash ? '#fff' : SKIN;
  ctx.beginPath(); ctx.arc(0, -24, 10.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  /* twin tails — bouncy ellipses swaying on sin(t*5±1) */
  ctx.fillStyle = flash ? '#eee' : HAIR;
  for (const sd of [-1, 1]) {
    const tw = sd * 0.35 + Math.sin(t * 5 + sd) * 0.1;
    ctx.beginPath();
    ctx.ellipse(sd * 13, -22, 5, 11, tw, 0, TAU);
    ctx.fill(); inkStroke(ctx, 2.2);
  }
  /* ribbon bows at the tail roots, swaying with the tails */
  for (const sd of [-1, 1]) {
    const tw = sd * 0.35 + Math.sin(t * 5 + sd) * 0.1;
    ctx.save();
    ctx.translate(sd * 11.5, -28.5);
    ctx.rotate(tw * 0.7);
    ctx.fillStyle = flash ? '#eee' : acc;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4.2, -2.6); ctx.lineTo(-3.4, 2.2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(4.2, -2.6); ctx.lineTo(3.4, 2.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : h.shade(acc, 0.25);
    ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /* hair cap */
  ctx.fillStyle = flash ? '#333' : HAIR;
  ctx.beginPath(); ctx.arc(0, -26.5, 10.6, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
  /* hair shine */
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, -27.5, 7.4, Math.PI * 1.25, Math.PI * 1.55); ctx.stroke();

  /* ---- face — eyes, singing mouth, blush ---- */
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.5, -23, 1.7, 0, TAU); ctx.arc(3.5, -23, 1.7, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-4.1, -23.6, 0.6, 0, TAU); ctx.arc(2.9, -23.6, 0.6, 0, TAU); ctx.fill();
  if (wave || wtele) {
    /* singing — mouth open on the note */
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(0, -19, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,150,0.8)';
    ctx.beginPath(); ctx.arc(0, -18.2, 1.2, 0, TAU); ctx.fill();
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -21, 3, 0.3, Math.PI - 0.3); ctx.stroke();
  }
  /* rosy blush */
  ctx.fillStyle = 'rgba(255,110,140,0.4)';
  ctx.beginPath(); ctx.arc(-7, -20, 2.6, 0, TAU); ctx.arc(7, -20, 2.6, 0, TAU); ctx.fill();

  ctx.restore();
}

export default { meta, draw };
