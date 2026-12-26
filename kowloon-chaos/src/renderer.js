/* ============================================================
   RENDERER — hex-pavement pattern, street props, cartoon player
   with 紅白藍 tote-cape Verlet cloth, contact shadows, pickups.
   ============================================================ */
import { TAU, rand, randi, pick, clamp } from './engine.js';

const INK = '#120d1d';
let groundCv = null, groundPat = null;
const TW = 693, TH = 480, HR = 46.188; // hex radius → 3R≈138.56 wide, √3R=80 tall

/* ---------- hex pavement tile ---------- */
function buildGround() {
  groundCv = document.createElement('canvas');
  groundCv.width = TW; groundCv.height = TH;
  const g = groundCv.getContext('2d');
  g.fillStyle = '#2b2e3f'; g.fillRect(0, 0, TW, TH); // grout
  const hw = Math.sqrt(3) * HR / 2;
  for (let col = -1; col <= 6; col++) {
    for (let row = -1; row <= 7; row++) {
      const cx = col * 1.5 * HR, cy = row * 2 * hw + (col % 2 ? hw : 0);
      const v = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
      const f = v - Math.floor(v);
      const l = 26 + f * 7;
      g.fillStyle = `hsl(229 9% ${l}%)`;
      hexPath(g, cx, cy, HR - 2.2);
      g.fill();
      g.strokeStyle = 'rgba(15,13,28,0.85)'; g.lineWidth = 3.4; g.stroke();
      // worn patch
      if (f > 0.86) {
        g.fillStyle = 'rgba(255,255,255,0.05)';
        hexPath(g, cx, cy, HR * 0.55); g.fill();
      }
      // subtle top rim light
      g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx - HR * 0.5, cy - hw * 0.62); g.lineTo(cx + HR * 0.5, cy - hw * 0.62); g.stroke();
    }
  }
  // yellow tactile paving strip (無障礙通道)
  const bx = 190, bw = 64;
  g.save();
  g.globalAlpha = 0.92;
  g.fillStyle = '#d9a514';
  g.fillRect(bx, 0, bw, TH);
  g.fillStyle = '#f2c230';
  g.fillRect(bx + 3, 0, bw - 6, TH);
  g.fillStyle = '#b8860b';
  for (let yy = 10; yy < TH; yy += 26) {
    for (let xx = bx + 12; xx < bx + bw - 6; xx += 20) {
      g.beginPath(); g.arc(xx, yy, 5.4, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,235,170,0.55)';
      g.beginPath(); g.arc(xx - 1.4, yy - 1.4, 2.4, 0, TAU); g.fill();
      g.fillStyle = '#b8860b';
    }
  }
  g.strokeStyle = INK; g.lineWidth = 3;
  g.strokeRect(bx, -2, bw, TH + 4);
  g.restore();
}
function hexPath(g, cx, cy, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 * i;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}

/* ---------- street props ---------- */
const SIGN_WORDS = [['茶', '餐', '廳'], ['魚', '蛋'], ['麻雀'], ['金', '舖'], ['粥', '麵'], ['冰', '室'], ['藥', '堂'], ['打', '冷', '鑊']];
const SIGN_COLS = ['#ff2a85', '#00e5ff', '#ffc400', '#00e676', '#ff1744'];

export function genProps(G) {
  const props = [];
  const tryPlace = (type) => {
    for (let a = 0; a < 24; a++) {
      const x = rand(160, 3440), y = rand(160, 2540);
      if (Math.hypot(x - 1800, y - 1350) < 380) continue;
      let ok = true;
      for (const q of props) if (Math.hypot(q.x - x, q.y - y) < 130) { ok = false; break; }
      if (ok) { props.push({ type, x, y, seed: rand(1000), w: pick(SIGN_WORDS), c: pick(SIGN_COLS), rot: rand(-0.5, 0.5) }); return; }
    }
  };
  for (let i = 0; i < 9; i++) tryPlace('stool');
  for (let i = 0; i < 8; i++) tryPlace('cone');
  for (let i = 0; i < 7; i++) tryPlace('drain');
  for (let i = 0; i < 6; i++) tryPlace('sign');
  for (let i = 0; i < 5; i++) tryPlace('crate');
  for (let i = 0; i < 4; i++) tryPlace('marking');
  G.props = props;
}

export function drawProps(ctx, G, t) {
  for (const p of G.props) drawProp(ctx, p, t);
}

function drawProp(ctx, p, t) {
  ctx.save(); ctx.translate(p.x, p.y);
  switch (p.type) {
    case 'stool': {
      shadow(ctx, 0, 6, 20, 0.3);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, 2); ctx.lineTo(-14, 12); ctx.moveTo(11, 2); ctx.lineTo(14, 12);
      ctx.moveTo(0, 4); ctx.lineTo(0, 13);
      ctx.stroke();
      ctx.fillStyle = '#e8342a';
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 9, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(-4, -3, 7, 3, -0.3, 0, TAU); ctx.fill();
      break;
    }
    case 'cone': {
      shadow(ctx, 0, 5, 15, 0.3);
      ctx.fillStyle = '#ff6d1f';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(13, 6); ctx.lineTo(-13, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(-6.5, -8); ctx.lineTo(6.5, -8); ctx.lineTo(9, 0); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e85a10';
      ctx.beginPath(); ctx.roundRect(-16, 5, 32, 7, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.stroke();
      break;
    }
    case 'drain': {
      ctx.fillStyle = '#1d2030';
      ctx.beginPath(); ctx.roundRect(-24, -14, 48, 28, 6); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#3a3f58'; ctx.lineWidth = 3.5;
      for (let i = -14; i <= 14; i += 7) { ctx.beginPath(); ctx.moveTo(i, -9); ctx.lineTo(i, 9); ctx.stroke(); }
      break;
    }
    case 'crate': {
      shadow(ctx, 0, 10, 24, 0.3);
      ctx.fillStyle = '#b07a3c';
      ctx.beginPath(); ctx.roundRect(-24, -22, 48, 34, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#7c5222'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-24, -10); ctx.lineTo(24, -10); ctx.moveTo(-24, 2); ctx.lineTo(24, 2); ctx.stroke();
      ctx.fillStyle = '#c98f4e';
      ctx.beginPath(); ctx.roundRect(-16, -34, 32, 14, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.stroke();
      break;
    }
    case 'marking': {
      ctx.save(); ctx.rotate(p.rot);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#e8e2c8';
      ctx.font = '700 30px Fredoka, "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('望左', 0, 0);
      ctx.font = '700 15px Fredoka, "Trebuchet MS", sans-serif';
      ctx.fillText('LOOK LEFT', 0, 22);
      ctx.restore();
      break;
    }
    case 'sign': {
      const flick = 0.82 + 0.18 * Math.sin(t * 11 + p.seed) * Math.sin(t * 3.7 + p.seed * 2);
      shadow(ctx, 0, 12, 26, 0.32);
      // glow pool
      const gl = ctx.createRadialGradient(0, 4, 4, 0, 4, 74);
      gl.addColorStop(0, p.c + '55'); gl.addColorStop(1, 'transparent');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(0, 8, 74, 30, 0, 0, TAU); ctx.fill();
      // poles
      ctx.strokeStyle = '#2a2438'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 10); ctx.lineTo(-20, -34); ctx.moveTo(20, 10); ctx.lineTo(20, -34); ctx.stroke();
      // board
      ctx.fillStyle = '#221a38';
      ctx.beginPath(); ctx.roundRect(-38, -78, 76, 48, 9); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      // neon tube border
      ctx.save(); ctx.globalAlpha = flick;
      ctx.strokeStyle = p.c; ctx.lineWidth = 2.6;
      ctx.shadowColor = p.c; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.roundRect(-32, -72, 64, 36, 6); ctx.stroke();
      // characters
      ctx.font = '700 22px Fredoka, "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.shadowBlur = 14;
      const w = p.w;
      if (w.length === 1) ctx.fillText(w[0], 0, -54);
      else for (let i = 0; i < w.length; i++) ctx.fillText(w[i], (i - (w.length - 1) / 2) * 21, -54);
      ctx.restore();
      break;
    }
  }
  ctx.restore();
}

function shadow(ctx, x, y, r, a = 0.35) {
  ctx.fillStyle = `rgba(8,5,18,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, TAU); ctx.fill();
}
export function drawShadow(ctx, x, y, r, a) { shadow(ctx, x, y, r, a); }

/* ---------- player ---------- */
export function makeCloth(p) {
  const nodes = [];
  for (let i = 0; i < 9; i++) nodes.push({ x: p.x, y: p.y - 8 + i * 8.5, px: p.x, py: p.y - 8 + i * 8.5 });
  return nodes;
}

export function updateCloth(p, dt) {
  const nodes = p.cloth;
  const ax = p.x - Math.cos(p.aim) * 6, ay = p.y - 14;
  nodes[0].x = ax; nodes[0].y = ay; nodes[0].px = ax; nodes[0].py = ay;
  const damp = 0.9;
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const nx = n.x + (n.x - n.px) * damp - p.vx * 0.016;
    const ny = n.y + (n.y - n.py) * damp + 1500 * dt * dt;
    n.px = n.x; n.py = n.y; n.x = nx; n.y = ny;
  }
  for (let it = 0; it < 3; it++) {
    nodes[0].x = ax; nodes[0].y = ay;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i];
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001, diff = (d - 8.5) / d;
      if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
      else {
        a.x += dx * diff * 0.5; a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5;
      }
    }
  }
}

const CAPE = ['#ff1744', '#fdf6e3', '#1565d8'];
export function drawCloth(ctx, p) {
  const n = p.cloth;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // ink under-ribbon
  ctx.strokeStyle = INK;
  for (let i = 0; i < n.length - 1; i++) {
    ctx.lineWidth = 26 - i * 1.5 + 5;
    ctx.beginPath(); ctx.moveTo(n[i].x, n[i].y); ctx.lineTo(n[i + 1].x, n[i + 1].y); ctx.stroke();
  }
  // colour bands
  for (let i = 0; i < n.length - 1; i++) {
    ctx.strokeStyle = CAPE[Math.floor(i / 3) % 3];
    ctx.lineWidth = 26 - i * 1.5;
    ctx.beginPath(); ctx.moveTo(n[i].x, n[i].y); ctx.lineTo(n[i + 1].x, n[i + 1].y); ctx.stroke();
  }
  // sheen
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(n[1].x, n[1].y - 5);
  for (let i = 2; i < n.length; i++) ctx.lineTo(n[i].x, n[i].y - 5 + i);
  ctx.stroke();
}

export function drawPlayer(ctx, G, p, t) {
  const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 3.4 : Math.sin(t * 2.4) * 1.2;
  drawShadow(ctx, p.x, p.y + 15, 16, 0.4);
  drawCloth(ctx, p);

  ctx.save();
  ctx.translate(p.x, p.y - bob);
  if (p.iframe > 0 && p.dashT <= 0) ctx.globalAlpha = 0.62 + 0.38 * Math.sin(t * 42);
  const sx = p.sq.x * (p.dashT > 0 ? 1.25 : 1), sy = p.sq.y * (p.dashT > 0 ? 0.82 : 1);
  ctx.scale(sx, sy);

  // folding stool sit-down pose (Number-One Folding Stool skill 2)
  const sit = p.sitT > 0;
  if (sit) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 4); ctx.lineTo(-16, 17); ctx.moveTo(11, 4); ctx.lineTo(16, 17);
    ctx.moveTo(-11, 4); ctx.lineTo(16, 17); ctx.moveTo(11, 4); ctx.lineTo(-16, 17);
    ctx.stroke();
    ctx.fillStyle = '#e8232f';
    ctx.beginPath(); ctx.roundRect(-15, -2, 30, 8, 4); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.roundRect(-12, -1, 10, 3, 2); ctx.fill();
  }
  // flip-flops (alternate with walk)
  if (!sit) {
    const fl = p.moving ? Math.sin(p.walk) * 5 : 0;
    ctx.fillStyle = '#2e9e5b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(-6, 13 + fl * 0.4, 6.5, 3.6, -0.15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 13 - fl * 0.4, 6.5, 3.6, 0.15, 0, TAU); ctx.fill(); ctx.stroke();
  }

  // white tee body
  ctx.fillStyle = '#f7f3e8';
  ctx.beginPath(); ctx.roundRect(-14, -16, 28, 30, 9); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
  // tee shading + dragon-ish print
  ctx.fillStyle = 'rgba(120,110,150,0.18)';
  ctx.beginPath(); ctx.roundRect(-14, 2, 28, 12, 6); ctx.fill();
  ctx.strokeStyle = '#e23a4e'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-5, -6); ctx.quadraticCurveTo(0, -12, 5, -6); ctx.quadraticCurveTo(8, -2, 3, 0); ctx.stroke();

  // arms (swing with walk)
  const arm = p.moving ? Math.sin(p.walk + Math.PI) * 4 : 0;
  ctx.fillStyle = '#f6cfa5'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(-15, -4 + arm, 4.6, 6, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(15, -4 - arm, 4.6, 6, -0.3, 0, TAU); ctx.fill(); ctx.stroke();

  // head
  ctx.fillStyle = '#f6cfa5';
  ctx.beginPath(); ctx.arc(0, -27, 12.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
  // hair
  ctx.fillStyle = '#2a2233';
  ctx.beginPath(); ctx.arc(0, -29, 12.2, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
  // glowing shades tracking aim
  const gx = Math.cos(p.aim) * 6.5, gy = Math.sin(p.aim) * 2.4;
  ctx.save();
  ctx.translate(gx, -28 + gy); ctx.rotate(Math.cos(p.aim) * 0.12);
  ctx.fillStyle = '#0affd8';
  ctx.shadowColor = '#0affd8'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.roundRect(-8.5, -3.4, 17, 6.8, 3.4); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.roundRect(-6.5, -2.2, 5, 2, 1); ctx.fill();
  ctx.restore();

  // parry guard: crossed bamboo
  if (p.parryT > 0) {
    ctx.save();
    ctx.rotate(p.aim);
    const pa = p.parryT > 1.05 ? (1.2 - p.parryT) / 0.15 : Math.min(1, p.parryT * 4);
    ctx.globalAlpha = pa;
    ctx.translate(16, -4);
    for (const s of [-1, 1]) {
      ctx.save(); ctx.rotate(s * 0.5);
      ctx.strokeStyle = '#7cb342'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 16); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      for (const yy of [-12, -2, 8]) { ctx.beginPath(); ctx.moveTo(-3.5, yy); ctx.lineTo(3.5, yy); ctx.stroke(); }
      ctx.strokeStyle = '#9ccc65'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-2, -18); ctx.lineTo(-2, 14); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- pickups ---------- */
export function drawPickup(ctx, pk, t) {
  const bob = Math.sin(t * 4 + pk.seed) * 3;
  ctx.save(); ctx.translate(pk.x, pk.y + bob);
  // magnet streak — motion trail opposite travel while being pulled in
  if (pk.magnet) {
    const sp = Math.hypot(pk.vx, pk.vy);
    if (sp > 80) {
      ctx.save(); ctx.rotate(Math.atan2(pk.vy, pk.vx));
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = pk.kind === 'jade' ? '#7dffb8' : '#ffe9a0';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-11 - Math.min(40, sp * 0.024), 0); ctx.stroke();
      ctx.restore();
    }
  }
  switch (pk.kind) {
    case 'coin': {
      const sc = Math.cos(t * 5 + pk.seed);
      drawShadow(ctx, 0, 10 - bob, 7, 0.25);
      ctx.scale(Math.max(0.25, Math.abs(sc)), 1);
      ctx.fillStyle = '#ffb300';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = '#e65100';
      // octopus face
      ctx.beginPath(); ctx.arc(-3, -2, 1.4, 0, TAU); ctx.arc(3, -2, 1.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e65100'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, 3); ctx.quadraticCurveTo(-3, 6, -4, 7);
      ctx.moveTo(-1, 4); ctx.quadraticCurveTo(0, 7, -1, 8);
      ctx.moveTo(3, 4); ctx.quadraticCurveTo(4, 7, 3, 8);
      ctx.stroke();
      break;
    }
    case 'jade': {
      drawShadow(ctx, 0, 10 - bob, 8, 0.25);
      ctx.rotate(Math.sin(t * 3 + pk.seed) * 0.2);
      ctx.fillStyle = '#00e676';
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 0); ctx.lineTo(0, 11); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(4, -2); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      break;
    }
    case 'bun': {
      drawShadow(ctx, 0, 11 - bob, 10, 0.3);
      ctx.fillStyle = '#e8a33d';
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.strokeStyle = '#b57120'; ctx.lineWidth = 1.8;
      for (const [a, b] of [[-5, -4], [0, -6], [5, -3]]) {
        ctx.beginPath(); ctx.moveTo(a - 2.4, b - 2); ctx.lineTo(a + 2.4, b + 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,240,200,0.6)';
      ctx.beginPath(); ctx.ellipse(-3, -5, 4, 2.4, -0.5, 0, TAU); ctx.fill();
      break;
    }
    case 'xiaolongbao': {
      drawShadow(ctx, 0, 11 - bob, 11, 0.32);
      ctx.fillStyle = '#bd7b3d';
      ctx.beginPath(); ctx.roundRect(-12, 1, 24, 9, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = '#f2c078'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-10, 5); ctx.lineTo(10, 5); ctx.stroke();
      ctx.fillStyle = '#fff1d5';
      for (const x of [-6, 0, 6]) {
        ctx.beginPath(); ctx.ellipse(x, -2, 5, 5.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = '#d9b58e'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, -7); ctx.lineTo(x, -3); ctx.stroke();
        ctx.strokeStyle = '#fff1d5';
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      for (const x of [-4, 4]) {
        ctx.beginPath(); ctx.moveTo(x, -11); ctx.quadraticCurveTo(x - 2, -14, x, -17); ctx.stroke();
      }
      break;
    }
    case 'magnet': {
      drawShadow(ctx, 0, 11 - bob, 9, 0.3);
      ctx.rotate(Math.sin(t * 3 + pk.seed) * 0.25);
      ctx.lineWidth = 7; ctx.lineCap = 'butt';
      ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.moveTo(-8, 0); ctx.lineTo(-8, 8); ctx.moveTo(8, 0); ctx.lineTo(8, 8); ctx.stroke();
      ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.moveTo(-8, 0); ctx.lineTo(-8, 8); ctx.stroke();
      ctx.strokeStyle = '#00e5ff';
      ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-8, 8); ctx.moveTo(8, 4); ctx.lineTo(8, 8); ctx.stroke();
      break;
    }
    case 'chest': {
      const hop = Math.abs(Math.sin(t * 5 + pk.seed)) * 6;
      drawShadow(ctx, 0, 16, 20, 0.35);
      ctx.translate(0, -hop);
      // unmissable golden aura — the boss red pocket announces itself
      const glow = 0.4 + 0.16 * Math.sin(t * 4 + pk.seed);
      const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
      rg.addColorStop(0, `rgba(255,196,0,${glow})`);
      rg.addColorStop(1, 'rgba(255,196,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e01f30';
      ctx.beginPath(); ctx.roundRect(-22, -16, 44, 32, 7); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.fillStyle = '#b3121f';
      ctx.beginPath(); ctx.roundRect(-22, -16, 44, 13, 7); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(22, -4); ctx.stroke();
      // gold seal
      ctx.fillStyle = '#ffc400';
      ctx.beginPath(); ctx.arc(0, 2, 8.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#8a5a00';
      ctx.font = '700 10px Fredoka, "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('利', 0, 2.5);
      break;
    }
    case 'refresh': {
      /* ★ Prismatic +1 Card Refresh badge — golden core, six-hue rotating
         rim, orbiting sparkle. The rarest loot in the market. */
      drawShadow(ctx, 0, 13 - bob, 10, 0.3);
      const pul = 1 + Math.sin(t * 6 + pk.seed) * 0.07;
      ctx.scale(pul, pul);
      // soft golden aura
      const rg = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
      rg.addColorStop(0, 'rgba(255,213,74,0.5)');
      rg.addColorStop(1, 'rgba(255,213,74,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
      // prismatic rim — six hue arcs spinning around the badge
      ctx.save();
      ctx.rotate(t * 1.9 + pk.seed);
      const hues = ['#ff2a85', '#ffc400', '#00e676', '#00e5ff', '#b388ff', '#ff8a3c'];
      ctx.lineWidth = 4.2; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = hues[i];
        ctx.beginPath(); ctx.arc(0, 0, 13.5, (i * TAU) / 6 + 0.14, ((i + 1) * TAU) / 6 - 0.14); ctx.stroke();
      }
      ctx.restore();
      // golden core disc with ink rim
      ctx.fillStyle = '#ffc400';
      ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      // circular refresh arrow glyph
      ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0.5, 5.2, -0.5, Math.PI * 1.2); ctx.stroke();
      ctx.fillStyle = '#7a4d00';
      ctx.beginPath(); ctx.moveTo(6.6, -2.2); ctx.lineTo(2.4, -3.6); ctx.lineTo(5.6, -6.6); ctx.closePath(); ctx.fill();
      // orbiting sparkle star
      const sa = t * 3.4 + pk.seed;
      ctx.save();
      ctx.translate(Math.cos(sa) * 17, Math.sin(sa) * 17);
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a2 = (i * Math.PI) / 4, r2 = i % 2 ? 1.4 : 3.4;
        const x2 = Math.cos(a2) * r2, y2 = Math.sin(a2) * r2;
        i ? ctx.lineTo(x2, y2) : ctx.moveTo(x2, y2);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    }
  }
  ctx.restore();
}

/* ---------- arena hazard border ---------- */
let hazardCv = null, hazardPat = null;
function buildHazard() {
  const cv = document.createElement('canvas');
  cv.width = 36; cv.height = 36;
  const c = cv.getContext('2d');
  c.fillStyle = '#120d1d'; c.fillRect(0, 0, 36, 36);
  c.strokeStyle = '#ffc400'; c.lineWidth = 9;
  for (const o of [-36, 0, 36]) { c.beginPath(); c.moveTo(o - 6, 42); c.lineTo(o + 42, -6); c.stroke(); }
  return cv;
}
/* Hazard tape along the arena edge — each edge fades in as the player closes
   distance, marches with time, and only draws while its strip is on-screen. */
function drawHazardEdges(ctx, G, camX, camY, vw, vh) {
  const p = G.player;
  if (!p) return;
  if (!hazardCv) { hazardCv = buildHazard(); hazardPat = ctx.createPattern(hazardCv, 'repeat'); }
  const AW = 3600, AH = 2700, S = 34, RANGE = 470;
  const march = (G.time * 26) % 36;
  const fade = d => { const u = clamp(1 - d / RANGE, 0, 1); return u * u * (3 - 2 * u); };
  const edges = [
    { d: p.x, x: 0, y: camY - 40, w: S, h: vh + 80, vert: true },
    { d: AW - p.x, x: AW - S, y: camY - 40, w: S, h: vh + 80, vert: true },
    { d: p.y, x: camX - 40, y: 0, w: vw + 80, h: S, vert: false },
    { d: AH - p.y, x: camX - 40, y: AH - S, w: vw + 80, h: S, vert: false },
  ];
  for (const e of edges) {
    const f = fade(e.d);
    if (f <= 0.015) continue;
    if (e.x + e.w < camX - 8 || e.x > camX + vw + 8 || e.y + e.h < camY - 8 || e.y > camY + vh + 8) continue;
    ctx.save();
    ctx.globalAlpha = f * 0.92;
    ctx.translate(e.vert ? 0 : march, e.vert ? march : 0);
    ctx.fillStyle = hazardPat;
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = f;
    ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (e.vert) { const lx = e.x < AW / 2 ? e.x + S : e.x; ctx.moveTo(lx, e.y); ctx.lineTo(lx, e.y + e.h); }
    else { const ly = e.y < AH / 2 ? e.y + S : e.y; ctx.moveTo(e.x, ly); ctx.lineTo(e.x + e.w, ly); }
    ctx.stroke();
    ctx.restore();
  }
}

/* ---------- ground ---------- */
export const R = {
  initGround() { buildGround(); },
  pattern(ctx) {
    if (!groundPat) groundPat = ctx.createPattern(groundCv, 'repeat');
    return groundPat;
  },
  drawGround(ctx, G, camX, camY, vw, vh) {
    ctx.fillStyle = this.pattern(ctx);
    ctx.fillRect(camX - 4, camY - 4, vw + 8, vh + 8);
    // arena edge ink border
    ctx.strokeStyle = INK; ctx.lineWidth = 14;
    ctx.strokeRect(-7, -7, 3600 + 14, 2700 + 14);
    ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 3600, 2700);
    // proximity hazard tape — lights up as the player nears an arena edge
    drawHazardEdges(ctx, G, camX, camY, vw, vh);
  },
  drawProps, drawProp, drawShadow, drawPickup, drawPlayer, drawCloth, makeCloth, updateCloth, genProps,
};

export default R;
