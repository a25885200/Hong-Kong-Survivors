/* ============================================================
   賊王 葉繼歡 — KING OF THIEVES  (HK Super Boss)
   The 90s HK heist legend: dark aviator sunglasses with gradient
   lens glint, a glowing lit cigar clenched in the jaw (ember
   pulse + smoke wisps), an unbuttoned dark trench/bomber jacket
   with lapels over a white shirt, fluttering trench coat tails,
   a diagonal gold-bullet bandolier across the chest (4 bullets
   riding the strap line) and the gold-trimmed AK-47 aimed along
   e.aim — muzzle-flash bursts + shell casings during the
   AK-47 掃射 spray (recoil math kept: sin(t*46)*2.2s), a raised
   pineapple tin during Fire in the Hole, a leaning dust-kicking
   sprint during 街頭駁火 dash, and the 大茶飯 crew call.
   Scaled boss: design units inside e.bs (designR 40).
   ============================================================ */
import HD, { INK } from '../art-helpers.js';

export const meta = { type: 'spthief', name: '賊王 葉繼歡', en: 'KING OF THIEVES', col: '#ffc400', designR: 40 };

const JACKET = '#1d2233', TROUSER = '#23273a', SKIN = '#d9a066', SHIRT = '#e8e2d0', BAND = '#c9a06a';

export function draw(ctx, e, t, flash, H) {
  const h = H || HD;
  const { TAU, inkStroke, radialGlow, dustPuff, starGlint } = h;

  const s = e.bs || 1;
  const seed = e.seed || 0;
  const firing = e.phase === 'spray';
  const sTele = e.phase === 'sprayTele';
  const dash = e.phase === 'dash', dtele = e.phase === 'dashTele';
  const nade = e.phase === 'nade', ntele = e.phase === 'nadeTele';
  const crew = e.phase === 'crew', ctele = e.phase === 'crewTele';
  const aim = e.aim !== undefined ? e.aim : (e.facing || 0);
  const recoil = firing ? Math.sin(t * 46) * 2.2 * s : 0;

  /* ---- grounded contact shadow ---- */
  ctx.fillStyle = 'rgba(10,8,18,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.32, e.r * 0.95, e.r * 0.34, 0, 0, TAU);
  ctx.fill();

  /* dash dust trailing the sprint */
  if (dash || dtele) {
    dustPuff(ctx, -10 * s, 31 * s, 5 * s, 0.32);
    dustPuff(ctx, -16 * s, 33 * s, 3.6 * s, 0.24);
  }

  /* ---- sprint lean wraps the whole figure ---- */
  ctx.save();
  if (dash) { ctx.translate(2.4 * s, 0); ctx.rotate(-0.09); }

  /* ---- fluttering trench coat tails (behind the torso) ---- */
  const fl = Math.sin(t * 6 + seed) * 2.6 * s;
  ctx.fillStyle = flash ? '#fff' : h.shade(JACKET, -0.14);
  ctx.beginPath();
  ctx.moveTo(-15 * s, 8 * s);
  ctx.quadraticCurveTo(-20 * s + fl, 19 * s, -15 * s + fl, 28 * s);
  ctx.lineTo(-7 * s, 15 * s);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 2);
  ctx.beginPath();
  ctx.moveTo(15 * s, 8 * s);
  ctx.quadraticCurveTo(19 * s - fl * 0.7, 19 * s, 14 * s - fl * 0.7, 27 * s);
  ctx.lineTo(7 * s, 15 * s);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 2);

  /* ---- legs (wider stride + faster step while dashing) ---- */
  const step = Math.sin(t * (dash ? 14 : 9) + seed) * (dash ? 6 : 4) * s;
  ctx.strokeStyle = INK; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  ctx.strokeStyle = flash ? '#fff' : TROUSER; ctx.lineWidth = 4.4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  /* leather shoe tips */
  ctx.fillStyle = flash ? '#eee' : '#14161f';
  ctx.beginPath(); ctx.ellipse(-7 * s + step * 0.4, 30.5 * s, 3.4 * s, 1.8 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7 * s - step * 0.4, 30.5 * s, 3.4 * s, 1.8 * s, 0, 0, TAU); ctx.fill();

  /* ---- open jacket torso ---- */
  ctx.beginPath();
  ctx.moveTo(-17 * s, 14 * s);
  ctx.quadraticCurveTo(-19 * s, -12 * s, -10 * s, -18 * s);
  ctx.lineTo(10 * s, -18 * s);
  ctx.quadraticCurveTo(19 * s, -12 * s, 17 * s, 14 * s);
  ctx.quadraticCurveTo(0, 20 * s, -17 * s, 14 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : JACKET;
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s; ctx.lineJoin = 'round'; ctx.stroke();

  /* ---- white shirt V + lapels ---- */
  ctx.fillStyle = flash ? '#fff' : SHIRT;
  ctx.beginPath(); ctx.moveTo(-6 * s, -16 * s); ctx.lineTo(0, -4 * s); ctx.lineTo(6 * s, -16 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = flash ? '#eee' : h.shade(JACKET, -0.28);
  ctx.beginPath(); ctx.moveTo(-9.5 * s, -16.5 * s); ctx.lineTo(-1.5 * s, -13.5 * s); ctx.lineTo(-4.5 * s, -5 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.4 * s);
  ctx.beginPath(); ctx.moveTo(9.5 * s, -16.5 * s); ctx.lineTo(1.5 * s, -13.5 * s); ctx.lineTo(4.5 * s, -5 * s); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.4 * s);

  /* ---- diagonal gold bandolier + 4 bullets on the strap line ---- */
  ctx.strokeStyle = flash ? '#fff' : BAND; ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.moveTo(-13 * s, -12 * s); ctx.lineTo(12 * s, 10 * s); ctx.stroke();
  ctx.strokeStyle = 'rgba(18,13,29,0.35)'; ctx.lineWidth = 0.9 * s;
  ctx.setLineDash([2.4 * s, 2.4 * s]);
  ctx.beginPath(); ctx.moveTo(-13 * s, -10.6 * s); ctx.lineTo(11.4 * s, 10.6 * s); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 4; i++) {
    const bx = -11 * s + i * 6.4 * s, by = -10.4 * s + i * 5.6 * s;
    ctx.fillStyle = '#ffc400';
    ctx.beginPath(); ctx.arc(bx, by, 1.7 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(bx - 0.5 * s, by - 0.6 * s, 0.55 * s, 0, TAU); ctx.fill();
  }
  /* gold cufflink + ring */
  ctx.fillStyle = '#ffc400';
  ctx.beginPath(); ctx.arc(-15.5 * s, 12.5 * s, 1 * s, 0, TAU); ctx.arc(13.5 * s, 8.5 * s, 1 * s, 0, TAU); ctx.fill();

  /* ---- head — crop hair, aviators, lit cigar ---- */
  ctx.beginPath(); ctx.arc(0, -26 * s, 10.5 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : SKIN; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.stroke();
  /* short crop hair */
  ctx.fillStyle = flash ? '#444' : '#2a2035';
  ctx.beginPath(); ctx.arc(0, -27.5 * s, 10.2 * s, Math.PI * 1.04, Math.PI * 1.96); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-10 * s, -30 * s, 4 * s, 5 * s, 1.6 * s); ctx.fill(); // sideburn
  /* aviator lenses — gradient + glint */
  for (const lx of [-3.6, 3.6]) {
    const lg = ctx.createLinearGradient(lx * s - 3 * s, -30 * s, lx * s + 3 * s, -24 * s);
    lg.addColorStop(0, flash ? '#ccc' : '#4a5f8a');
    lg.addColorStop(1, flash ? '#eee' : '#120d1d');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx * s, -27 * s, 3 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * s; ctx.stroke();
    if (!flash) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.9 * s;
      ctx.beginPath(); ctx.moveTo(lx * s - 1.6 * s, -28.4 * s); ctx.lineTo(lx * s + 1.2 * s, -25.8 * s); ctx.stroke();
    }
  }
  /* bridge */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.moveTo(-1.2 * s, -27.4 * s); ctx.lineTo(1.2 * s, -27.4 * s); ctx.stroke();
  /* cigar clenched in the jaw + ember + smoke */
  ctx.strokeStyle = '#3a2c1a'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4 * s, -21.5 * s); ctx.lineTo(11 * s, -23 * s); ctx.stroke();
  if (!flash) {
    ctx.fillStyle = 'rgba(255,109,31,' + (0.5 + 0.3 * Math.sin(t * 7)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(11.6 * s, -23.2 * s, 1.8 * s, 0, TAU); ctx.fill();
    /* smoke wisps rising off the ember */
    ctx.strokeStyle = 'rgba(230,228,240,0.3)'; ctx.lineWidth = 1.1 * s;
    for (let i = 0; i < 2; i++) {
      const sw = Math.sin(t * 3 + i * 2) * 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(11.6 * s + i * 1.4 * s, -24.6 * s);
      ctx.quadraticCurveTo(12.4 * s + sw, -28 * s, 11.6 * s + sw, -31.5 * s);
      ctx.stroke();
    }
  }

  /* ---- arms per state ---- */
  ctx.strokeStyle = flash ? '#fff' : JACKET; ctx.lineWidth = 4.4 * s; ctx.lineCap = 'round';
  if (nade || ntele) {
    /* pineapple tin raised for the toss */
    ctx.beginPath(); ctx.moveTo(8 * s, -12 * s); ctx.lineTo(14 * s, -23 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8 * s, -11 * s); ctx.lineTo(4 * s, -8 * s); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(14.6 * s, -24 * s, 2.4 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#4a5540';
    ctx.beginPath(); ctx.roundRect(12 * s, -32 * s, 5.4 * s, 7.4 * s, 2 * s); ctx.fill(); inkStroke(ctx, 1.4 * s);
    ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 1 * s;
    ctx.beginPath(); ctx.arc(17.6 * s, -30.6 * s, 1.6 * s, 0, TAU); ctx.stroke();
  } else if (crew || ctele) {
    /* 大茶飯 crew call — open palm raised */
    ctx.beginPath(); ctx.moveTo(8 * s, -12 * s); ctx.lineTo(15 * s, -21 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8 * s, -11 * s); ctx.lineTo(3 * s, -8 * s); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : SKIN;
    ctx.beginPath(); ctx.arc(16 * s, -22.4 * s, 2.6 * s, 0, TAU); ctx.fill(); inkStroke(ctx, 1.4 * s);
    starGlint(ctx, 16 * s, -22.4 * s, 4 * s, '255,213,74', 0.6 + 0.4 * Math.sin(t * 9));
  } else {
    /* both hands on the AK (spray / sprayTele / dash / idle) */
    ctx.beginPath(); ctx.moveTo(8 * s, -12 * s); ctx.lineTo(13 * s, -9 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8 * s, -11 * s); ctx.lineTo(5 * s, -8 * s); ctx.stroke();
  }

  /* ---- gold-trimmed AK-47 — points along e.aim, recoils while firing ---- */
  ctx.save();
  ctx.translate(10 * s, -10 * s);
  ctx.rotate(aim);
  ctx.translate(-recoil, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(-4 * s, -2.6 * s, 30 * s, 5.2 * s); // receiver + barrel
  ctx.fillStyle = flash ? '#fff' : '#6d4c2f';
  ctx.fillRect(-10 * s, -2 * s, 8 * s, 4.6 * s);   // stock
  ctx.fillRect(6 * s, 2 * s, 5 * s, 8 * s);        // magazine
  /* handguard + grip wood */
  ctx.fillRect(14 * s, -1.6 * s, 8 * s, 3.2 * s);
  ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 1.3 * s;
  ctx.beginPath(); ctx.moveTo(-4 * s, -2.6 * s); ctx.lineTo(24 * s, -2.6 * s); ctx.stroke();
  /* gold rivet line on the receiver */
  ctx.fillStyle = 'rgba(255,196,0,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, 0.8 * s, 0, TAU); ctx.arc(4 * s, 0, 0.8 * s, 0, TAU); ctx.fill();
  /* laser sight dot during the spray wind-up */
  if (sTele) {
    ctx.strokeStyle = 'rgba(255,61,46,0.55)'; ctx.lineWidth = 1 * s;
    ctx.beginPath(); ctx.moveTo(26 * s, 0); ctx.lineTo(66 * s, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(255,61,46,0.9)';
    ctx.beginPath(); ctx.arc(66 * s, 0, 1.4 * s, 0, TAU); ctx.fill();
  }
  /* muzzle flash burst during the spray */
  if (firing) {
    radialGlow(ctx, 30 * s, 0, 13 * s, '255,213,74', 0.55);
    ctx.fillStyle = 'rgba(255,213,74,' + (0.6 + 0.4 * Math.sin(t * 60)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(26 * s, 0); ctx.lineTo(34 * s, -4 * s); ctx.lineTo(31 * s, 0); ctx.lineTo(34 * s, 4 * s);
    ctx.closePath(); ctx.fill();
    starGlint(ctx, 30 * s, 0, 5 * s, '255,246,180', 0.85);
    /* ejecting shell casings */
    ctx.fillStyle = 'rgba(255,196,0,0.85)';
    for (let i = 0; i < 2; i++) {
      const ct = (t * 9 + i * 0.5) % 1;
      ctx.beginPath(); ctx.arc(2 * s - ct * 6 * s, -3 * s - ct * 7 * s, 0.9 * s * (1 - ct * 0.5), 0, TAU); ctx.fill();
    }
  }
  ctx.restore();

  ctx.restore(); // sprint lean
}

export default { meta, draw };
