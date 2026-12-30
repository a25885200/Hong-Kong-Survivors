/* ============================================================
   PARTICLES — pooled comic VFX: sparks, confetti, damage numbers,
   starburst callouts, shockwave rings, glass, smoke, steam,
   joss paper, dash afterimages. Puddles live on G.puddles.

   Primary-attack identity types (weapon choreography bank):
     feather — drifting duster plumage (sway-fall, air layer)
     juice   — butcher meat-juice droplets (ox cleaver, air layer)
     dust    — street grit puffs kicked by heavy slams (stool, ground layer)
     crack   — ink floor-crack decals radiating from an impact (ground layer)
   ============================================================ */
import { Pool, TAU, rand, randi, pick, clamp, getViewBounds, inView } from './engine.js';

const INK = '#120d1d';
const P = [];
const pool = new Pool(() => ({ alive: false }), 900);
const MAX_DNUMS = 48;
let liveDnums = 0;

function base() { return pool.get() || null; }
function kill(p) { p.alive = false; }

export const Particles = {
  reset() { pool.clear(); P.length = 0; liveDnums = 0; },

  _add(o) { const p = base(); if (!p) return null; Object.assign(p, o); p.t = 0; p.alive = true; P.push(p); return p; },

  sparks(x, y, color, n = 6, spd = 260, layer = 1) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(spd * 0.4, spd);
      this._add({ type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 300, life: rand(0.2, 0.45), size: rand(2, 4.5), color, rot: a, vrot: 0, layer });
    }
  },
  confetti(x, y, n = 10) {
    const cols = ['#ff2a85', '#ffc400', '#00e5ff', '#00e676', '#ff1744', '#fdf6e3'];
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(90, 320);
      this._add({ type: 'confetti', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, g: 520, life: rand(0.6, 1.1), size: rand(3.5, 7), color: pick(cols), rot: rand(TAU), vrot: rand(-9, 9), layer: 1 });
    }
  },
  dnum(x, y, txt, color = '#fff', big = false) {
    if (liveDnums >= MAX_DNUMS) return;
    if (this._add({ type: 'dnum', x: x + rand(-8, 8), y: y - 10, vx: rand(-30, 30), vy: big ? -230 : -170, g: 460, life: 0.85, size: big ? 24 : 17, color, rot: rand(-0.14, 0.14), txt, layer: 1 })) {
      liveDnums++;
    }
  },
  callout() {
    // In-world effect labels are intentionally disabled.
  },
  ring(x, y, color, maxR = 90, w = 7, layer = 0) {
    this._add({ type: 'ring', x, y, vx: 0, vy: 0, g: 0, life: 0.42, size: w, color, maxR, layer });
  },
  glass(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(140, 420);
      this._add({ type: 'glass', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 720, life: rand(0.3, 0.6), size: rand(3, 6), color: pick(['#9ff4ff', '#d8fbff', '#5fd7ef']), rot: rand(TAU), vrot: rand(-14, 14), layer: 1 });
    }
  },
  /* rising soda-foam bubbles — the fizz signature for cork booms & Fizz Overdrive */
  fizz(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(30, 160);
      this._add({ type: 'fizz', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, g: -70, life: rand(0.4, 0.85), size: rand(1.8, 3.8), color: pick(['#b8ffd9', '#7dffb8', '#eafff2']), rot: rand(TAU), vrot: 0, layer: 1 });
    }
  },
  smoke(x, y, n = 4, color = 'rgba(120,110,140,0.5)') {
    for (let i = 0; i < n; i++) this._add({ type: 'smoke', x: x + rand(-9, 9), y: y + rand(-9, 9), vx: rand(-26, 26), vy: rand(-52, -14), g: -20, life: rand(0.5, 1.0), size: rand(7, 15), color, layer: 1 });
  },
  steam(x, y, n = 3) {
    for (let i = 0; i < n; i++) this._add({ type: 'smoke', x: x + rand(-6, 6), y: y + rand(-4, 4), vx: rand(-14, 14), vy: rand(-70, -34), g: -30, life: rand(0.4, 0.8), size: rand(5, 10), color: 'rgba(255,255,255,0.55)', layer: 1 });
  },
  paper(x, y, n = 5) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(60, 240);
      this._add({ type: 'paper', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 260, life: rand(0.6, 1.2), size: rand(5, 9), color: pick(['#ffd54a', '#ffb300', '#ffe9a0']), rot: rand(TAU), vrot: rand(-7, 7), layer: 1 });
    }
  },
  after(x, y, ang) {
    this._add({ type: 'after', x, y, vx: 0, vy: 0, g: 0, life: 0.32, size: 1, rot: ang, layer: 1 });
  },

  /* drifting duster plumage — the feather-duster whip's signature: soft
     flutter-fall with lateral sway, spun off the lash line on every snap */
  feather(x, y, ang, n = 4) {
    const cols = ['#ff8ac2', '#ffd54a', '#fdf6e3', '#9fd8ff', '#ff8ac2'];
    for (let i = 0; i < n; i++) {
      const a = ang + rand(-1.4, 1.4), v = rand(70, 300);
      this._add({
        type: 'feather', x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(30, 120), g: 240,
        life: rand(0.6, 1.15), size: rand(3.5, 6.5), color: pick(cols),
        rot: a, vrot: rand(-5, 5), seed: rand(10), layer: 1,
      });
    }
  },
  /* butcher meat-juice droplets — the ox cleaver's signature: heavy gravity,
     dark red body with a wet highlight */
  juice(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(90, 340);
      this._add({
        type: 'juice', x, y: y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(40, 160), g: 760,
        life: rand(0.3, 0.55), size: rand(2, 4.2), color: pick(['#e53950', '#c62828', '#ff2a3c']),
        rot: a, vrot: 0, layer: 1,
      });
    }
  },
  /* street grit puffs — ground-layer dust kicked out by heavy slams */
  dust(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), v = rand(30, 150);
      this._add({
        type: 'dust', x: x + rand(-10, 10), y: y + rand(-6, 6),
        vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, g: -14,
        life: rand(0.45, 0.85), size: rand(6, 13), color: pick(['rgba(201,160,106,0.55)', 'rgba(178,142,96,0.5)', 'rgba(224,196,150,0.5)']),
        rot: 0, vrot: 0, layer: 0,
      });
    }
  },
  /* ink floor-crack decal — deterministic jagged radial cracks that fade */
  crack(x, y, seed, r = 60) {
    this._add({ type: 'crack', x, y, vx: 0, vy: 0, g: 0, life: 0.6, size: r, color: INK, rot: seed, vrot: 0, layer: 0 });
  },

  syrup(G, x, y) {
    if (G.puddles.length > 40) G.puddles.shift();
    G.puddles.push({ x, y, r: rand(38, 50), t: 0, life: 4.2 });
  },

  update(G, dt) {
    // puddles
    for (let i = G.puddles.length - 1; i >= 0; i--) {
      const pd = G.puddles[i]; pd.t += dt;
      if (pd.t >= pd.life) G.puddles.splice(i, 1);
    }
    for (const p of P) {
      if (!p.alive) continue;
      p.t += dt;
      if (p.t >= p.life) { if (p.type === 'dnum' && liveDnums > 0) liveDnums--; kill(p); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.type === 'paper') { p.vx += Math.sin(p.t * 9 + p.rot) * 30 * dt; }
      if (p.type === 'fizz') { p.vx += Math.sin(p.t * 12 + p.rot) * 26 * dt; } // foam wobble
      if (p.type === 'feather') { p.vx += Math.sin(p.t * 7 + p.seed * 6) * 90 * dt; p.vy = Math.min(p.vy, 120); p.rot += p.vrot * 0.4 * dt; } // feather flutter
    }
    pool.sweep();
    let w = 0; for (let i = 0; i < P.length; i++) if (P[i].alive) P[w++] = P[i]; P.length = w;
  },

  draw(ctx, G, layer) {
    const bounds = getViewBounds(G, 72);
    if (layer === 0) {
      this._drawGround(ctx, G, bounds);
      return;
    }
    for (const p of P) {
      if (!p.alive || p.layer !== 1) continue;
      const r = p.type === 'ring' ? p.maxR : p.size;
      if (!inView(p.x, p.y, r + 48, bounds)) continue;
      const k = p.t / p.life;
      switch (p.type) {
        case 'spark': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2.4, p.size * 0.7);
          ctx.restore(); break;
        }
        case 'confetti': case 'paper': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
          const sq = Math.abs(Math.sin(p.t * 12 + p.rot));
          ctx.fillStyle = p.color;
          ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.rect(-p.size / 2, -p.size * 0.35 * (0.4 + sq * 0.6), p.size, p.size * 0.7 * (0.4 + sq * 0.6));
          ctx.fill(); ctx.stroke();
          ctx.restore(); break;
        }
        case 'glass': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = 1 - k;
          // ink-edged shard with a travelling glint — reads as GLASS, not smoke
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.7, p.size * 0.6); ctx.lineTo(-p.size * 0.7, p.size * 0.4); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(18,13,29,0.6)'; ctx.lineWidth = 1.3; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(-p.size * 0.18, -p.size * 0.42); ctx.lineTo(p.size * 0.26, p.size * 0.22); ctx.stroke();
          ctx.restore(); break;
        }
        case 'fizz': {
          ctx.save(); ctx.translate(p.x, p.y);
          ctx.globalAlpha = (1 - k) * 0.92;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(0, 0, p.size * (0.6 + k * 0.9), 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(-p.size * 0.3, -p.size * 0.32, p.size * 0.3, 0, TAU); ctx.fill();
          ctx.restore(); break;
        }
        case 'smoke': {
          ctx.globalAlpha = (1 - k) * 0.8;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.7 + k * 0.9), 0, TAU); ctx.fill();
          break;
        }
        case 'after': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = (1 - k) * 0.5;
          ctx.fillStyle = k < 0.5 ? '#00e5ff' : '#ff2a85';
          roundCapsule(ctx, 0, 0, 13, 17); ctx.fill();
          ctx.restore(); break;
        }
        case 'feather': {
          // drifting duster plumage — a soft vane with a centre quill and
          // a slow flutter-spin, fading out as it settles
          ctx.save(); ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + Math.sin(p.t * 6 + p.seed * 5) * 0.6);
          ctx.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.42, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(18,13,29,0.45)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size * 0.9, 0); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(-p.size * 0.6, -p.size * 0.18); ctx.lineTo(p.size * 0.5, -p.size * 0.18); ctx.stroke();
          ctx.restore(); break;
        }
        case 'juice': {
          // butcher meat-juice droplet — squashed along its fall vector
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = 1 - k * k;
          const st = 1 + clamp(Math.abs(p.vy) / 600, 0, 0.8);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.ellipse(0, 0, p.size * st, p.size, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,150,160,0.65)';
          ctx.beginPath(); ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.32, 0, TAU); ctx.fill();
          ctx.restore(); break;
        }
        case 'dnum': this._drawDnum(ctx, p, k); break;
      }
    }
    ctx.globalAlpha = 1;
  },

  _drawGround(ctx, G, bounds) {
    // syrup puddles
    for (const pd of G.puddles) {
      if (!inView(pd.x, pd.y, pd.r, bounds)) continue;
      const k = pd.t / pd.life;
      const r = pd.r * (k < 0.12 ? k / 0.12 : 1);
      ctx.save(); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 * 0.75 : 0.75;
      ctx.fillStyle = '#8a4d16';
      ctx.beginPath(); ctx.ellipse(pd.x, pd.y, r, r * 0.62, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b06a1e';
      ctx.beginPath(); ctx.ellipse(pd.x - r * 0.15, pd.y - r * 0.1, r * 0.66, r * 0.4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,0.5)';
      ctx.beginPath(); ctx.ellipse(pd.x - r * 0.3, pd.y - r * 0.24, r * 0.2, r * 0.09, -0.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // ground-layer particles: shockwave rings, slam dust, floor cracks
    for (const p of P) {
      if (!p.alive || p.layer !== 0) continue;
      const k = p.t / p.life;
      if (p.type === 'ring') {
        if (!inView(p.x, p.y, p.maxR, bounds)) continue;
        const r = p.maxR * (0.25 + 0.75 * (1 - Math.pow(1 - k, 2.2)));
        ctx.save(); ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size * (1 - k * 0.7);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.72, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      } else if (p.type === 'dust') {
        if (!inView(p.x, p.y, p.size * 2, bounds)) continue;
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (0.7 + k * 1.3), p.size * 0.62 * (0.7 + k * 1.3), 0, 0, TAU); ctx.fill();
      } else if (p.type === 'crack') {
        if (!inView(p.x, p.y, p.size * 1.3, bounds)) continue;
        this._drawCrack(ctx, p, k);
      }
    }
    ctx.globalAlpha = 1;
  },

  /* deterministic jagged radial cracks — seeded per impact so a slam's
     floor damage reads as its own decal instead of a generic ring */
  _drawCrack(ctx, p, k) {
    const seed = p.rot;
    const n = 6;
    const grow = 0.35 + 0.65 * Math.min(1, k * 4); // snap open fast, then hold
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * (1 - k * 0.5); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = seed * 7 + (i / n) * TAU + Math.sin(seed * 3 + i * 2.7) * 0.4;
      const len = p.size * (0.55 + 0.45 * ((Math.sin(seed * 5 + i * 3.1) + 1) / 2));
      let px = Math.cos(a) * 4, py = Math.sin(a) * 4 * 0.6;
      ctx.beginPath(); ctx.moveTo(px, py);
      let cx = px, cy = py;
      for (let j = 1; j <= 3; j++) {
        const seg = (len * j / 3) * grow;
        const ja = a + Math.sin(seed * 9 + i * 4 + j * 2.3) * 0.34;
        cx = Math.cos(ja) * seg; cy = Math.sin(ja) * seg * 0.6;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.restore();
  },

  _drawDnum(ctx, p, k) {
    const pop = p.t < 0.13 ? 1.6 - (p.t / 0.13) * 0.6 : 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.scale(pop, pop);
    ctx.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
    ctx.font = `700 ${p.size}px Fredoka, "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = p.size * 0.34; ctx.lineJoin = 'round'; ctx.strokeStyle = '#120d1d';
    ctx.strokeText(p.txt, 0, 0);
    ctx.fillStyle = p.color; ctx.fillText(p.txt, 0, 0);
    ctx.restore();
  },

};

function roundCapsule(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x - w, y - h * 0.2);
  ctx.arc(x, y - h * 0.2, w, Math.PI, 0);
  ctx.lineTo(x + w, y + h * 0.4);
  ctx.arc(x, y + h * 0.4, w, 0, Math.PI);
  ctx.closePath();
}