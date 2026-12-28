/* ============================================================
   ART HELPERS — shared visual primitives for the Kowloon Chaos
   cartoon asset library (assets/enemies/*, assets/bosses/*).

   ONE visual language for every entity:
   · bold dark-ink outlines (INK = #120d1d) with round joins,
   · crisp cel-shaded highlights + rim lights,
   · grounded contact shadows under every body,
   · telegraph primitives (charge lanes, sweep smears, target
     rings, cone telegraphs, neon tubes) drawn from the SAME
     aim / radius / angle values the update code publishes as
     e.atkDbg — visual-to-hitbox parity stays 1:1 verifiable
     under the F3 debug overlay.

   PERF CONTRACT: flat strokes, gradients and paths only —
   zero ctx.shadowBlur / ctx.filter on dynamic entities (60+ FPS
   mandate). Glow reads come from radial/linear gradients and
   layered translucent strokes instead of blur passes.
   ============================================================ */
import { TAU } from '../engine.js';

/* TAU is re-exported so asset modules can `import { INK, TAU }`
   directly instead of pulling it off the default bundle. */
export { TAU };

export const INK = '#120d1d';
export const INK_RGB = '18,13,29';

/* ---------------- palette tools ---------------- */

/* '#rrggbb' → [r, g, b] (tolerates a missing leading '#'). */
export function hexRgb(hex) {
  const h = hex.charCodeAt(0) === 35 ? 1 : 0;
  return [parseInt(hex.slice(h, h + 2), 16), parseInt(hex.slice(h + 2, h + 4), 16), parseInt(hex.slice(h + 4, h + 6), 16)];
}

/* Cel ramp step — f > 0 lightens toward white, f < 0 darkens
   toward black. Returns an rgb() string for fillStyle ramping. */
export function shade(hex, f) {
  const c = hexRgb(hex);
  const m = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f));
  return `rgb(${m(c[0])},${m(c[1])},${m(c[2])})`;
}

/* Linear blend between two hex colors, f in [0,1]. */
export function mixHex(a, b, f) {
  const ca = hexRgb(a), cb = hexRgb(b);
  const m = i => Math.round(ca[i] + (cb[i] - ca[i]) * f);
  return `rgb(${m(0)},${m(1)},${m(2)})`;
}

/* Hex → 'rgba(r,g,b,a)' string. */
export function rgba(hex, a) {
  const c = hexRgb(hex);
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

/* ---------------- ink strokes ---------------- */

/* Ink-outline the CURRENT path — the signature HK cartoon stroke. */
export function inkStroke(ctx, w = 3) {
  ctx.strokeStyle = INK; ctx.lineWidth = w;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.stroke();
}

/* Ink-line segment helper. */
export function inkLine(ctx, x1, y1, x2, y2, w = 2.5) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  inkStroke(ctx, w);
}

/* Fill + ink-outline the CURRENT path in one call. */
export function fillInk(ctx, fill, w = 3) {
  ctx.fillStyle = fill; ctx.fill();
  inkStroke(ctx, w);
}

/* ---------------- contact shadow ---------------- */

/* Grounded contact shadow — the ellipse every entity sits on.
   r is the half-width; the ellipse is squashed to 36% height. */
export function contactShadow(ctx, x, y, r, a = 0.32) {
  ctx.fillStyle = `rgba(8,5,18,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0, TAU); ctx.fill();
}

/* ---------------- glow (gradient, never shadowBlur) ---------------- */

/* Soft radial glow — rgb is an 'r,g,b' triplet string. */
export function radialGlow(ctx, x, y, r, rgb, a0 = 0.4) {
  const g = ctx.createRadialGradient(x, y, Math.max(0.5, r * 0.08), x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a0})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/* Squashed elliptical light pool (streetlamps, headlight wash). */
export function lampPool(ctx, x, y, rx, ry, rgb, a0 = 0.35) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
  g.addColorStop(0, `rgba(${rgb},${a0})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / Math.max(rx, ry)); ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, Math.max(rx, ry), 0, TAU); ctx.fill();
  ctx.restore();
}

/* ---------------- animation ---------------- */

/* 0..1 sine pulse with optional rate + seed offset. */
export function pulse(t, rate = 1, seed = 0) { return 0.5 + 0.5 * Math.sin(t * rate + seed); }

/* Signed sine sway — secondary motion for tassels, hair, cables. */
export function sway(t, rate = 1, seed = 0, amp = 1) { return Math.sin(t * rate + seed) * amp; }

/* Humanoid mirror flip from the movement facing angle. */
export function facingFlip(e) { return Math.cos(e.facing) < 0 ? -1 : 1; }

/* ---------------- telegraph primitives ----------------
   All read the entity's live aim/phase fields and paint from the
   entity-local origin (ctx already translated to e.x, e.y). */

/* Straight-line charge telegraph — pulsing lane painted on the
   ground from the attacker's edge along e.aim (or opts.ang).
   Same aim + length the charge commit uses, 1:1 with the hitbox.
   opts: { ang, ox, oy, x0, colA, colB, rate, chev } */
export function drawChargeLane(ctx, e, len, w, t, opts = {}) {
  const pk = 0.55 + 0.45 * Math.sin(t * (opts.rate || 22));
  const ang = opts.ang !== undefined ? opts.ang : e.aim;
  const x0 = opts.x0 !== undefined ? opts.x0 : e.r * 0.6;
  const colA = opts.colA || '255,61,46';
  const colB = opts.colB || '255,138,60';
  ctx.save();
  ctx.translate(opts.ox || 0, opts.oy || 0);
  ctx.rotate(ang);
  const gr = ctx.createLinearGradient(x0, 0, x0 + len, 0);
  gr.addColorStop(0, `rgba(${colA},${0.5 * pk})`);
  gr.addColorStop(0.7, `rgba(${colB},${0.32 * pk})`);
  gr.addColorStop(1, `rgba(${colB},0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(x0, -w / 2, len, w);
  ctx.strokeStyle = `rgba(${colA},${0.85 * pk})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(x0, -w / 2, len, w);
  ctx.setLineDash([]);
  if (opts.chev !== false) {
    ctx.strokeStyle = `rgba(255,233,160,${0.7 * pk})`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const cx = x0 + 50 + i * (len / 4);
      ctx.beginPath();
      ctx.moveTo(cx, -w * 0.28); ctx.lineTo(cx + 15, 0); ctx.lineTo(cx, w * 0.28);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* Pulsing dashed ground ring (flare radius, sweep radius, wave
   telegraphs). opts: { col, col2, w, a0, a1, rate, dash, dashArr,
   sparks } — sparks paints orbiting sparkle dots at the radius. */
export function drawRingTele(ctx, r, t, opts = {}) {
  const pk = pulse(t, opts.rate || 16);
  ctx.save();
  ctx.strokeStyle = rgba(opts.col || '#ffd54a', (opts.a0 !== undefined ? opts.a0 : 0.5) + (opts.a1 !== undefined ? opts.a1 : 0.4) * pk);
  ctx.lineWidth = opts.w || 3;
  if (opts.dash !== false) ctx.setLineDash(opts.dashArr || [8, 7]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  if (opts.sparks) {
    ctx.fillStyle = opts.col2 || '#ffd54a';
    const n = opts.sparks;
    for (let i = 0; i < n; i++) {
      const a = t * 4 + i * TAU / n;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/* Lock-on target ring with fill progress + crosshair (flykick
   landing rings, market shockwave centers).
   opts: { col, col2, prog (0..1), locked (fast pulse), lw } */
export function drawTargetRing(ctx, x, y, r, t, opts = {}) {
  const prog = opts.prog !== undefined ? opts.prog : 0.5;
  const pk = pulse(t, opts.locked ? 30 : 14);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = rgba(opts.col || '#ffc400', 0.5 + 0.4 * pk);
  ctx.lineWidth = opts.lw || 4; ctx.setLineDash([12, 8]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = rgba(opts.col2 || '#ff6d3a', 0.45 + 0.4 * pk);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, Math.max(2, r * (0.35 + 0.65 * prog)), 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, 0); ctx.lineTo(14, 0);
  ctx.moveTo(0, -14); ctx.lineTo(0, 14);
  ctx.stroke();
  ctx.restore();
}

/* Faint ground cone telegraph (punch cones, spotlight washes). */
export function drawConeTele(ctx, ang, r, hw, a = 0.2, col = '255,196,0') {
  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = `rgba(${col},${a})`;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, -hw, hw);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* Crescent sweep smear between radii rI..rO over angles lo..hi —
   the blade/shirt/leg motion trail. opts: { fill, edge, ew } */
export function drawSweepSmear(ctx, rI, rO, lo, hi, opts = {}) {
  ctx.save();
  ctx.fillStyle = opts.fill || 'rgba(223,230,238,0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, rO, lo, hi);
  ctx.arc(0, 0, rI, hi, lo, true);
  ctx.closePath();
  ctx.fill();
  if (opts.edge) { ctx.strokeStyle = opts.edge; ctx.lineWidth = opts.ew || 2; ctx.stroke(); }
  ctx.restore();
}

/* ---------------- neon tubes (no shadowBlur) ---------------- */

/* Neon tube stroke — buildPath() lays out the path once; we stroke
   it in three layers: soft outer halo, saturated tube, white core.
   col may be '#rrggbb' or an 'r,g,b' triplet. */
export function neonTube(ctx, col, w, buildPath, coreA = 0.85) {
  const rgb = col.charCodeAt(0) === 35 ? hexRgb(col).join(',') : col;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  buildPath();
  ctx.strokeStyle = `rgba(${rgb},0.22)`; ctx.lineWidth = w * 3.2; ctx.stroke();
  buildPath();
  ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = w; ctx.stroke();
  buildPath();
  ctx.strokeStyle = `rgba(255,255,255,${coreA})`; ctx.lineWidth = Math.max(0.8, w * 0.42); ctx.stroke();
  ctx.restore();
}

/* Rounded-rect neon frame convenience. */
export function neonFrame(ctx, x, y, w, h, r, col, tw = 2.4) {
  neonTube(ctx, col, tw, () => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); });
}

/* ---------------- secondary motion ---------------- */

/* Rising steam curl — three offset wisps cycling upward. */
export function steamPuff(ctx, x, y, t, seed = 0, s = 1, a = 0.55) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.55 + seed * 0.37 + i * 0.33) % 1;
    const rise = ph * 30 * s;
    const xx = x + (i - 1) * 7 * s + Math.sin(t * 3 + i * 2.1 + seed) * 3 * s;
    ctx.globalAlpha = a * (1 - ph) * 0.95;
    ctx.lineWidth = (3.4 - i * 0.6) * s;
    ctx.beginPath();
    ctx.moveTo(xx, y - rise);
    ctx.quadraticCurveTo(xx + 5 * s * Math.sin(t * 4 + i), y - rise - 8 * s, xx + Math.sin(t * 5 + i * 2) * 4 * s, y - rise - 15 * s);
    ctx.stroke();
  }
  ctx.restore();
}

/* Kick-up dust puff. */
export function dustPuff(ctx, x, y, r, a = 0.4, col = '201,160,106') {
  ctx.save();
  ctx.fillStyle = `rgba(${col},${a})`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.restore();
}

/* Four-point star glint (knife flash, gold sparkle, laser dot). */
export function starGlint(ctx, x, y, r, col = '255,255,255', a = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(${col},${a})`;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* Crisp cel highlight bar (rim light on shells, tanks, lids). */
export function celSheen(ctx, x, y, w, h, a = 0.3, r = 3) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.restore();
}

/* Row of rivet studs along a segment (steel, shutter, plate). */
export function rivetRow(ctx, x0, y0, x1, y1, n, r = 1.5, col = 'rgba(255,255,255,0.4)') {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : i / (n - 1);
    ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, r, 0, TAU); ctx.fill();
  }
}

/* Regular polygon path (octagon signal signs, medallions). */
export function polyPath(ctx, x, y, r, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i * TAU / n;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* ---------------- text ---------------- */

/* Ink-outlined sign/callout text.
   opts: { weight, font, align, baseline, stroke, strokeCol, sw } */
export function cnText(ctx, str, x, y, size, fill, opts = {}) {
  ctx.save();
  ctx.font = (opts.weight || 700) + ' ' + size + 'px ' + (opts.font || 'Fredoka, "Microsoft JhengHei", sans-serif');
  ctx.textAlign = opts.align || 'center';
  ctx.textBaseline = opts.baseline || 'middle';
  if (opts.stroke !== false) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = opts.sw || Math.max(2, size * 0.24);
    ctx.strokeStyle = opts.strokeCol || INK;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/* ---------------- default export bundle ---------------- */
const H = {
  INK, INK_RGB, TAU,
  hexRgb, shade, mixHex, rgba,
  inkStroke, inkLine, fillInk,
  contactShadow, radialGlow, lampPool,
  pulse, sway, facingFlip,
  drawChargeLane, drawRingTele, drawTargetRing, drawConeTele, drawSweepSmear,
  neonTube, neonFrame,
  steamPuff, dustPuff, starGlint, celSheen, rivetRow, polyPath, cnText,
};
export default H;
