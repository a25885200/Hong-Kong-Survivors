/* ============================================================
   10 號波 — HURRICANE SIGNAL NO. 10  (HK Super Boss)
   The typhoon itself takes form: a towering steel meteorological
   signal mast (lattice cross-braces + guy wires) topped with a
   bold crimson-and-cream octagon 10 typhoon sign with a glass
   dome glint and gyro wobble, wrapped inside a multi-arm swirling
   cyan/white cyclone vortex with slanted torrential rain streaks
   and orbiting corrugated tin sheets & bamboo poles.
   Phase flourishes keyed off e.phase: squall/field → faster cyan
   wind bands (+ e.spinA rotation), scaff → green netting + bamboo
   whip accents, eye → converging inward spiral + ground dust.
   Scaled boss: design units inside e.bs (designR 44).
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'sptyphoon', name: '10 號波', en: 'HURRICANE SIGNAL NO. 10', col: '#37c8ff', designR: 44 };

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, dustPuff, starGlint } = h;

  const s = e.bs || 1;
  const seed = e.seed || 0;
  const ph = e.phase;
  const squall = ph === 'squall' || ph === 'squallTele';
  const field = ph === 'field' || ph === 'fieldTele';
  const scaff = ph === 'scaff' || ph === 'scaffTele';
  const eye = ph === 'eye' || ph === 'eyeTele';
  const spin = e.spinA || 0;

  /* ---- grounded contact shadow (world r, as the original) ---- */
  ctx.fillStyle = 'rgba(10,8,18,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.32, e.r * 0.95, e.r * 0.34, 0, 0, TAU);
  ctx.fill();

  /* ---- circulation wash (denser while the squall spins up) ---- */
  ctx.save();
  const washA = squall ? 0.55 : 0.42;
  const g = ctx.createRadialGradient(0, -14 * s, 6 * s, 0, -14 * s, 48 * s);
  g.addColorStop(0, 'rgba(159,216,255,' + washA + ')');
  g.addColorStop(1, 'rgba(55,200,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -14 * s, 48 * s, 0, TAU); ctx.fill();
  ctx.restore();

  /* ---- base spiral wind arms (contract geometry) ---- */
  ctx.save();
  ctx.translate(0, -14 * s);
  ctx.rotate(t * 2.2 + seed);
  ctx.strokeStyle = flash ? '#ffffff' : 'rgba(222,244,255,0.8)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.rotate(TAU / 3);
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath(); ctx.arc(0, 0, 32 * s, 0.25, 2.35); ctx.stroke();
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath(); ctx.arc(0, 0, 21 * s, 0.45, 2.15); ctx.stroke();
  }
  ctx.restore();

  /* ---- phase wind bands (counter-rotating cyan layers) ---- */
  ctx.save();
  ctx.translate(0, -14 * s);
  ctx.lineCap = 'round';
  if (squall) {
    /* 狂風暴雨 — fast bands locked to the spin angle */
    ctx.rotate(spin + t * 1.4);
    ctx.strokeStyle = flash ? '#ffffff' : 'rgba(120,205,255,0.55)';
    for (let i = 0; i < 2; i++) {
      ctx.rotate(TAU / 2);
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath(); ctx.arc(0, 0, 27 * s, 0.3, 2.3); ctx.stroke();
      ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.arc(0, 0, 40 * s, 0.5, 2.1); ctx.stroke();
    }
  } else if (field) {
    /* 李氏力場 — the dome's counter-rotating wind shear */
    ctx.rotate(-t * 3.1 + seed);
    ctx.strokeStyle = flash ? '#ffffff' : 'rgba(159,216,255,0.4)';
    for (let i = 0; i < 2; i++) {
      ctx.rotate(TAU / 2);
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath(); ctx.arc(0, 0, 30 * s, 0.4, 2.2); ctx.stroke();
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath(); ctx.arc(0, 0, 42 * s, 0.6, 2); ctx.stroke();
    }
  } else if (eye) {
    /* 風眼吸力 — converging inward spiral rings */
    ctx.rotate(-t * 2.6 + seed);
    ctx.strokeStyle = flash ? '#ffffff' : 'rgba(190,225,255,0.42)';
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = (2.4 - i * 0.5) * s;
      const rr = (44 - i * 10) * s;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0.3 + i * 0.5, 1.9 + i * 0.5); ctx.stroke();
      /* inward pull ticks */
      const ta = 1.1 + i * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ta) * rr, Math.sin(ta) * rr);
      ctx.lineTo(Math.cos(ta) * (rr - 6 * s), Math.sin(ta) * (rr - 6 * s));
      ctx.stroke();
    }
  }
  ctx.restore();

  /* ---- orbiting debris — tin sheets and bamboo strips (contract radii) ---- */
  ctx.save();
  ctx.translate(0, -14 * s);
  for (let i = 0; i < 3; i++) {
    const a = t * (1.4 + i * 0.3) + i * TAU / 3 + seed;
    const rr = (36 + i * 5) * s;
    ctx.save();
    ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr * 0.7);
    ctx.rotate(a * 2);
    if (i === 1) {
      /* bamboo strip */
      ctx.fillStyle = flash ? '#fff' : '#c9a06a';
      ctx.fillRect(-7 * s, -1.6 * s, 14 * s, 3.2 * s);
      ctx.strokeStyle = 'rgba(18,13,29,0.4)'; ctx.lineWidth = 0.9 * s;
      ctx.beginPath(); ctx.moveTo(-2 * s, -1.6 * s); ctx.lineTo(-2 * s, 1.6 * s); ctx.moveTo(3 * s, -1.6 * s); ctx.lineTo(3 * s, 1.6 * s); ctx.stroke();
    } else {
      /* corrugated tin sheet */
      ctx.fillStyle = flash ? '#fff' : '#9fb4c8';
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * s;
      ctx.fillRect(-5 * s, -3.4 * s, 10 * s, 6.8 * s);
      ctx.strokeRect(-5 * s, -3.4 * s, 10 * s, 6.8 * s);
      /* corrugation ribs */
      ctx.strokeStyle = 'rgba(18,13,29,0.35)'; ctx.lineWidth = 0.9 * s;
      ctx.beginPath();
      ctx.moveTo(-2.4 * s, -3.4 * s); ctx.lineTo(-2.4 * s, 3.4 * s);
      ctx.moveTo(0.4 * s, -3.4 * s); ctx.lineTo(0.4 * s, 3.4 * s);
      ctx.moveTo(3.2 * s, -3.4 * s); ctx.lineTo(3.2 * s, 3.4 * s);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* 吹冧棚架 — bamboo whip accents lashing past the debris */
  if (scaff) {
    ctx.strokeStyle = flash ? '#fff' : '#c9a06a'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const wa = t * 2.4 + i * Math.PI + seed;
      const wx = Math.cos(wa) * 46 * s, wy = Math.sin(wa) * 30 * s;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 12 * s * Math.cos(wa + 1.2), wy + 12 * s * Math.sin(wa + 1.2), wx + 20 * s * Math.cos(wa + 2), wy + 20 * s * Math.sin(wa + 2));
      ctx.stroke();
    }
  }
  ctx.restore();

  /* ---- steel signal mast: pole + lattice cross-braces + guy wires ---- */
  ctx.strokeStyle = INK; ctx.lineWidth = 5.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 36 * s); ctx.lineTo(0, -6 * s); ctx.stroke();
  ctx.strokeStyle = '#8d9aa8'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.moveTo(0, 36 * s); ctx.lineTo(0, -6 * s); ctx.stroke();
  /* lattice cross-braces */
  ctx.strokeStyle = 'rgba(18,13,29,0.55)'; ctx.lineWidth = 1.2 * s;
  for (let y = 32; y >= 4; y -= 7) {
    ctx.beginPath();
    ctx.moveTo(-3.6 * s, y * s); ctx.lineTo(3.6 * s, (y - 5.4) * s);
    ctx.moveTo(3.6 * s, y * s); ctx.lineTo(-3.6 * s, (y - 5.4) * s);
    ctx.stroke();
  }
  /* guy wires to ground pegs */
  ctx.strokeStyle = 'rgba(205,215,225,0.4)'; ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(0, -2 * s); ctx.lineTo(-19 * s, 34 * s);
  ctx.moveTo(0, -2 * s); ctx.lineTo(19 * s, 34 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(205,215,225,0.55)';
  ctx.beginPath(); ctx.arc(-19 * s, 34 * s, 1.4 * s, 0, TAU); ctx.arc(19 * s, 34 * s, 1.4 * s, 0, TAU); ctx.fill();

  /* ---- 吹冧棚架 green netting bundle lashed to the mast ---- */
  if (scaff) {
    ctx.fillStyle = 'rgba(52,150,70,0.5)';
    ctx.beginPath(); ctx.roundRect(-9 * s, 10 * s, 18 * s, 15 * s, 2 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(20,90,40,0.7)'; ctx.lineWidth = 1 * s;
    ctx.strokeRect(-9 * s, 10 * s, 18 * s, 15 * s);
    ctx.beginPath();
    for (let nx = -6; nx <= 6; nx += 3) { ctx.moveTo(nx * s, 10 * s); ctx.lineTo(nx * s, 25 * s); }
    for (let ny = 13; ny <= 22; ny += 3) { ctx.moveTo(-9 * s, ny * s); ctx.lineTo(9 * s, ny * s); }
    ctx.stroke();
    ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.moveTo(-9 * s, 12 * s); ctx.lineTo(0, 10.5 * s); ctx.lineTo(9 * s, 12 * s); ctx.stroke();
  }

  /* ---- T10 octagon sign — gyro wobble + glass dome glint ---- */
  const R = 18 * s, cy = -20 * s;
  const wob = Math.sin(t * 1.7 + seed) * (squall || eye ? 0.085 : 0.045);
  ctx.save();
  ctx.translate(0, cy); ctx.rotate(wob); ctx.translate(0, -cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + TAU / 16;
    const px = Math.cos(a) * R, py = cy + Math.sin(a) * R;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : '#e8492a';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3 * s; ctx.lineJoin = 'round'; ctx.stroke();
  /* cel shade on the sign's lower half */
  ctx.fillStyle = flash ? '#eee' : 'rgba(120,20,8,0.3)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + TAU / 16;
    const px = Math.cos(a) * (R - 1.4 * s), py = cy + Math.sin(a) * (R - 1.4 * s);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  /* inner cream ring */
  ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + TAU / 16;
    const px = Math.cos(a) * (R - 3.4 * s), py = cy + Math.sin(a) * (R - 3.4 * s);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  /* the big 10 */
  ctx.fillStyle = '#fdf6e3';
  ctx.font = '700 ' + Math.round(15 * s) + 'px Fredoka, "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('10', 0, cy + 0.5 * s);
  /* glass dome glint arc + spark */
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5 * s;
  ctx.beginPath(); ctx.arc(0, cy, R - 2.2 * s, Math.PI * 1.12, Math.PI * 1.52); ctx.stroke();
  starGlint(ctx, -6.5 * s, cy - 7.5 * s, 3 * s, '255,255,255', 0.65 + 0.35 * Math.sin(t * 4 + seed));
  /* mounting bolts under the sign */
  ctx.fillStyle = '#8d9aa8';
  ctx.beginPath(); ctx.arc(-4 * s, cy + R + 1.6 * s, 1.2 * s, 0, TAU); ctx.arc(4 * s, cy + R + 1.6 * s, 1.2 * s, 0, TAU); ctx.fill();
  ctx.restore();

  /* ---- slanted torrential rain streaks (contract orbit) ---- */
  ctx.save();
  ctx.strokeStyle = 'rgba(190,225,255,0.5)'; ctx.lineWidth = 1.6 * s;
  ctx.lineCap = 'round';
  const drops = squall || eye ? 10 : 6;
  for (let i = 0; i < drops; i++) {
    const a = t * 1.1 + i * TAU / 6 + seed;
    const rr = i < 6 ? 44 * s : 54 * s;
    const x0 = Math.cos(a) * rr, y0 = -14 * s + Math.sin(a) * rr * 0.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - 7 * s, y0 + 11 * s);
    ctx.stroke();
  }
  ctx.restore();

  /* ---- 風眼吸力 ground dust being dragged inward ---- */
  if (eye) {
    dustPuff(ctx, -16 * s, 31 * s, 5.5 * s, 0.3, '190,170,140');
    dustPuff(ctx, 13 * s, 33 * s, 4.5 * s, 0.26, '190,170,140');
    ctx.strokeStyle = 'rgba(210,195,165,0.4)'; ctx.lineWidth = 1.4 * s;
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + i * TAU / 3;
      const rr = 30 * s;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rr, 26 * s + Math.sin(a) * rr * 0.3);
      ctx.lineTo(Math.cos(a) * (rr - 9 * s), 26 * s + Math.sin(a) * (rr - 9 * s) * 0.3);
      ctx.stroke();
    }
  }
}

export default { meta, draw };
