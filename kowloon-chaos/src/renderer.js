/* ============================================================
   RENDERER — Kowloon streetscape: the whole arena is baked ONCE
   into an offscreen canvas (hex pavement, cross-avenues, the
   octopus medallion plaza, and a ring of tong-lou shophouses
   with neon facades), then blitted per frame as a camera rect.
   Live layers: neon flicker (pre-rendered glow sprites — no
   shadowBlur), proximity hazard tape, street props, the
   紅白藍 tote-cape Verlet cloth player, contact shadows, pickups.

   PERF CONTRACT: the 3980×3080 ground bake happens once (plus
   one rebuild after webfonts settle); per frame it is a single
   clipped drawImage + a handful of glow sprites + props.
   ============================================================ */
import { TAU, rand, randi, pick, clamp, ARENA } from './engine.js';
import H, { INK, rgba, shade, mixHex, neonTube, polyPath, cnText } from './assets/art-helpers.js';

/* ---------------- arena constants ---------------- */
const AW = ARENA.w, AH = ARENA.h;       // 3600 × 2700 playfield
const M = 190;                          // tong-lau margin beyond the arena edge
const CX = AW / 2, CY = AH / 2;         // plaza medallion centre (1800, 1350)
const PLAZA_R = 400;                    // plaza curb radius
const AVENUE_HW = 150;                  // avenue half-width (cross roads)
const MOUTH = AVENUE_HW + 28;           // building gap at each avenue mouth
const RING_D = 150;                     // tong-lau ring depth (inside the arena edge)
const WALK_W = RING_D + 92;             // curb line: sidewalk band [RING_D, WALK_W]
const FACADE_D = 46;                    // shopfront band depth on each building

/* ---------------- palette ---------------- */
const PAL = {
  grout: 'rgba(13,10,23,0.82)',
  surround: '#15111f',
  asphalt: '#1b1e2c',
  lane: 'rgba(201,162,39,0.30)',
  roadWear: 'rgba(214,208,182,0.14)',
  crosswalk: 'rgba(226,220,196,0.40)',
  curb: '#31354a',
  terrazzo: '#2b2e41',
  jade: '#3f8d72',
  jadeDark: '#33604e',
  jadeLight: '#57a98a',
  cream: '#cfc49a',
  gold: '#a98c3f',
  tactileA: '#d9a514',
  tactileB: '#f2c230',
  bamboo: '#a9b268',
  bambooHi: '#c6cf8a',
  net: '#2e7d4f',
  wood: '#b07a3c',
  woodDark: '#7c5222',
};
const ROOF_PAL = ['#3d4854', '#494254', '#53463a', '#3b4a43', '#54424b', '#434d5d', '#4d493b'];
const AWN_PAL = [['#c8433c', '#e8dfc8'], ['#3c6ec8', '#e8dfc8'], ['#3c9e6e', '#e8dfc8'], ['#c8933c', '#e8dfc8']];
const SIGN_BG = ['#232c3e', '#3a2432', '#24382e', '#3c3020', '#2e2a44'];
const NEON_COLS = ['#ff2a85', '#00e5ff', '#ffc400', '#00e676', '#ff5c3a', '#b388ff'];
const SIGN_CHARS = [
  ['金', '舖'], ['涼', '茶'], ['麻', '雀'], ['燒', '味'], ['理', '髮'], ['粥', '麵'],
  ['魚', '蛋'], ['藥', '堂'], ['冰', '室'], ['金', '銀', '號'], ['打', '冷', '鑊'],
  ['麵'], ['海', '味', '館'], ['茶', '廳'], ['鴿', '粥'], ['小', '巴', '士'],
];
const LATINS = ['ICE', 'TEA', 'CAFE', 'BAR', 'SNK', 'HK'];
const CHALK_MENU = [['魚蛋粉', '$28'], ['燒味飯', '$32'], ['涼茶', '$12'], ['麻雀', '$40'], ['碟頭飯', '$30'], ['糖水', '$15']];

/* ---------------- deterministic bake RNG ----------------
   The font-ready rebuild re-runs the whole bake; a seeded RNG
   keeps the city identical across rebuilds. */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let BR = Math.random;
const br = (a = 1, b) => (b === undefined ? BR() * a : a + BR() * (b - a));
const bri = (a, b) => Math.floor(br(a, b + 1));
/* Seeded pick — bake-only (pick() from engine.js is Math.random and would
   make the font-ready rebuild diverge from the first bake). */
const brPick = arr => arr[Math.floor(br() * arr.length)];
/* Stable hash noise (independent of BR) for hex shading. */
function hs(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

/* ---------------- glow sprite cache (neon flicker, no shadowBlur) ---------------- */
let groundCv = null, groundPat = null;
const neonSpots = []; // { x, y, r, col, a, seed, rate } — live flicker pools
const glowCache = new Map();
function glowSprite(col) {
  let cv = glowCache.get(col);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = 96; cv.height = 96;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(48, 48, 2, 48, 48, 46);
  const rgb = col.charCodeAt(0) === 35 ? H.hexRgb(col).join(',') : col;
  gr.addColorStop(0, `rgba(${rgb},0.50)`);
  gr.addColorStop(0.5, `rgba(${rgb},0.16)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 96, 96);
  glowCache.set(col, cv);
  return cv;
}
function pushSpot(x, y, r, col, a = 0.5, seed = br(100)) {
  neonSpots.push({ x, y, r, col, a, seed, rate: 7 + hs(seed) * 7 });
}

/* ============================================================
   GROUND BAKE
   ============================================================ */
function buildGround() {
  BR = mulberry32(0xC0FFEE ^ (AW * 7 + AH * 13));
  neonSpots.length = 0;
  groundPat = null; // the font-ready rebuild swaps groundCv — drop the stale pattern
  const cv = document.createElement('canvas');
  cv.width = AW + M * 2; cv.height = AH + M * 2;
  const g = cv.getContext('2d');
  g.translate(M, M); // world space from here on
  groundCv = cv;
  paintSurround(g);
  paintArena(g);      // hex field + sidewalk slabs + curb lines
  paintAvenues(g);    // asphalt cross + markings + crosswalks + tactile strips
  paintPlaza(g);      // octopus medallion (covers avenue ends inside r=400)
  paintDetails(g);    // manholes, drains, stains, chalk, cracks, paste-ups
  paintBorder(g);     // static arena-edge ink + yellow line
  paintBuildingRing(g); // tong-lau ring last — facades + neon + light pools
}

/* ---------- 1. dark surround beyond the buildings ---------- */
function paintSurround(g) {
  g.fillStyle = PAL.surround;
  g.fillRect(-M, -M, AW + M * 2, AH + M * 2);
  // faint rooftop gravel speckle in the outer ring
  for (let i = 0; i < 420; i++) {
    const x = br(-M, AW + M), y = br(-M, AH + M);
    if (x > -6 && x < AW + 6 && y > -6 && y < AH + 6) continue;
    g.fillStyle = hs(i * 3.1) > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.16)';
    g.fillRect(x, y, 2.2, 2.2);
  }
}

/* ---------- 2. arena floor: hex pavement + sidewalk slabs ---------- */
function hexPath(g, cx, cy, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 * i;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}
function paintArena(g) {
  const HR = 46.188, hw = Math.sqrt(3) * HR / 2;
  // base grout
  g.fillStyle = '#191c29';
  g.fillRect(0, 0, AW, AH);
  // hex field — LOW CONTRAST so neon enemies pop (lightness 15.5..19%)
  let n = 0;
  for (let col = -1; col * 1.5 * HR < AW + HR; col++) {
    for (let row = -1; row * 2 * hw < AH + hw * 2; row++) {
      const cx = col * 1.5 * HR, cy = row * 2 * hw + (col % 2 ? hw : 0);
      const f = hs(n++ * 1.7);
      const l = 15.5 + f * 3.4;
      g.fillStyle = `hsl(229 9% ${l}%)`;
      hexPath(g, cx, cy, HR - 2.2);
      g.fill();
      g.strokeStyle = PAL.grout; g.lineWidth = 3.2; g.stroke();
      // worn patch + top rim light (subtle)
      if (f > 0.9) {
        g.fillStyle = 'rgba(255,255,255,0.035)';
        hexPath(g, cx, cy, HR * 0.55); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(cx - HR * 0.5, cy - hw * 0.62); g.lineTo(cx + HR * 0.5, cy - hw * 0.62); g.stroke();
    }
  }
  // perimeter sidewalk — square slabs (zoning contrast vs the hex road)
  const SL = 62;
  for (let gx = 0; gx * SL < AW; gx++) {
    for (let gy = 0; gy * SL < AH; gy++) {
      const x = gx * SL, y = gy * SL;
      const inBand = x < WALK_W || y < WALK_W || x + SL > AW - WALK_W || y + SL > AH - WALK_W;
      if (!inBand) continue;
      const f = hs(gx * 91.3 + gy * 47.7);
      g.fillStyle = `hsl(230 8% ${21 + f * 3}%)`;
      g.fillRect(x + 1, y + 1, SL - 2, SL - 2);
      g.strokeStyle = 'rgba(13,10,23,0.6)'; g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, SL - 2, SL - 2);
      if (f > 0.93) { // cracked slab
        g.strokeStyle = 'rgba(10,8,20,0.5)'; g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(x + 8 + f * 20, y + 6);
        g.lineTo(x + SL * 0.55, y + SL * 0.5);
        g.lineTo(x + SL - 10, y + SL - 8 - f * 12);
        g.stroke();
      } else if (f < 0.07) { // gum spots
        g.fillStyle = 'rgba(207,196,154,0.16)';
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(x + 12 + hs(gx + gy * 7 + k) * 38, y + 10 + hs(k * 3.3 + gx) * 40, 2, 0, TAU);
          g.fill();
        }
      }
    }
  }
  // curb lines at the sidewalk inner edge — split by the four avenue mouths
  g.strokeStyle = PAL.curb; g.lineWidth = 5; g.lineCap = 'butt';
  const a0 = AVENUE_HW, a1 = AW - AVENUE_HW, b0 = AVENUE_HW, b1 = AH - AVENUE_HW;
  const seg = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  // NOTE: curb sits at inset WALK_W; avenue mouths span [CX±AVENUE_HW] / [CY±AVENUE_HW]
  seg(WALK_W, WALK_W, CX - AVENUE_HW, WALK_W); seg(CX + AVENUE_HW, WALK_W, AW - WALK_W, WALK_W);
  seg(WALK_W, AH - WALK_W, CX - AVENUE_HW, AH - WALK_W); seg(CX + AVENUE_HW, AH - WALK_W, AW - WALK_W, AH - WALK_W);
  seg(WALK_W, WALK_W, WALK_W, CY - AVENUE_HW); seg(WALK_W, CY + AVENUE_HW, WALK_W, AH - WALK_W);
  seg(AW - WALK_W, WALK_W, AW - WALK_W, CY - AVENUE_HW); seg(AW - WALK_W, CY + AVENUE_HW, AW - WALK_W, AH - WALK_W);
  g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1.6;
  seg(WALK_W + 2.5, WALK_W + 2.5, CX - AVENUE_HW, WALK_W + 2.5);
  seg(CX + AVENUE_HW, WALK_W + 2.5, AW - WALK_W - 2.5, WALK_W + 2.5);
  seg(WALK_W + 2.5, WALK_W + 2.5, WALK_W + 2.5, CY - AVENUE_HW);
  seg(WALK_W + 2.5, CY + AVENUE_HW, WALK_W + 2.5, AH - WALK_W - 2.5);
  void a0; void a1; void b0; void b1;
}

/* ---------- 3. cross-avenues ---------- */
function paintAvenues(g) {
  // asphalt bands (full arena span + mouths into the margin)
  g.fillStyle = PAL.asphalt;
  g.fillRect(CX - AVENUE_HW, -M, AVENUE_HW * 2, AH + M * 2);
  g.fillRect(-M, CY - AVENUE_HW, AW + M * 2, AVENUE_HW * 2);
  // worn edge lines (stop at the plaza curb)
  g.strokeStyle = PAL.roadWear; g.lineWidth = 4; g.lineCap = 'butt';
  const es = 30, ee = PLAZA_R + 8;
  const edge = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  edge(CX - AVENUE_HW + 14, es, CX - AVENUE_HW + 14, CY - ee); edge(CX - AVENUE_HW + 14, CY + ee, CX - AVENUE_HW + 14, AH - es);
  edge(CX + AVENUE_HW - 14, es, CX + AVENUE_HW - 14, CY - ee); edge(CX + AVENUE_HW - 14, CY + ee, CX + AVENUE_HW - 14, AH - es);
  edge(es, CY - AVENUE_HW + 14, CX - ee, CY - AVENUE_HW + 14); edge(CX + ee, CY - AVENUE_HW + 14, AW - es, CY - AVENUE_HW + 14);
  edge(es, CY + AVENUE_HW - 14, CX - ee, CY + AVENUE_HW - 14); edge(CX + ee, CY + AVENUE_HW - 14, AW - es, CY + AVENUE_HW - 14);
  // faded centre dashes
  g.strokeStyle = PAL.lane; g.lineWidth = 7; g.setLineDash([46, 40]);
  g.beginPath(); g.moveTo(CX, 24); g.lineTo(CX, CY - ee); g.stroke();
  g.beginPath(); g.moveTo(CX, CY + ee); g.lineTo(CX, AH - 24); g.stroke();
  g.beginPath(); g.moveTo(24, CY); g.lineTo(CX - ee, CY); g.stroke();
  g.beginPath(); g.moveTo(CX + ee, CY); g.lineTo(AW - 24, CY); g.stroke();
  g.setLineDash([]);
  // tyre-wear arcs + patch repairs
  for (let i = 0; i < 14; i++) {
    const vert = i % 2 === 0;
    const along = vert ? (br() < 0.5 ? br(40, CY - ee - 40) : br(CY + ee + 40, AH - 40)) : br(40, AW - 40);
    const across = (vert ? CX : CY) + br(-AVENUE_HW + 40, AVENUE_HW - 40);
    g.strokeStyle = 'rgba(10,8,18,0.20)'; g.lineWidth = br(9, 16);
    g.beginPath();
    if (vert) { g.moveTo(along, across - 26); g.quadraticCurveTo(along + br(-14, 14), across, along, across + 26); }
    else { g.moveTo(across - 26, along); g.quadraticCurveTo(across, along + br(-14, 14), across + 26, along); }
    g.stroke();
  }
  for (let i = 0; i < 10; i++) {
    const vert = i % 2 === 0;
    const along = vert ? (br() < 0.5 ? br(60, CY - ee - 60) : br(CY + ee + 60, AH - 60)) : br(60, AW - 60);
    const across = (vert ? CX : CY) + br(-AVENUE_HW + 56, AVENUE_HW - 56);
    g.fillStyle = 'rgba(12,10,22,0.30)';
    g.beginPath(); g.ellipse(along, across, br(16, 30), br(12, 22), br(TAU), 0, TAU); g.fill();
  }
  // zebra crosswalks — plaza approaches + avenue mouths (bars perpendicular to travel)
  g.fillStyle = PAL.crosswalk;
  const bar = (x, y, w, h) => { g.fillRect(x, y, w, h); };
  const zN = (cy0) => { for (let k = 0; k < 2; k++) bar(CX - AVENUE_HW + 24, cy0 + k * 40, AVENUE_HW * 2 - 48, 24); };
  zN(CY - PLAZA_R - 66); zN(CY + PLAZA_R + 42);
  const zW = (cx0) => { for (let k = 0; k < 2; k++) bar(cx0 + k * 40, CY - AVENUE_HW + 24, 24, AVENUE_HW * 2 - 48); };
  zW(CX - PLAZA_R - 66); zW(CX + PLAZA_R + 42);
  // mouth crosswalks (the street runs to the arena edge)
  for (let k = 0; k < 2; k++) {
    bar(CX - AVENUE_HW + 24, 14 + k * 40, AVENUE_HW * 2 - 48, 24);
    bar(CX - AVENUE_HW + 24, AH - 38 - k * 40, AVENUE_HW * 2 - 48, 24);
    bar(14 + k * 40, CY - AVENUE_HW + 24, 24, AVENUE_HW * 2 - 48);
    bar(AW - 38 - k * 40, CY - AVENUE_HW + 24, 24, AVENUE_HW * 2 - 48);
  }
  // stop lines at the mouths
  g.fillStyle = 'rgba(226,220,196,0.30)';
  bar(CX - AVENUE_HW + 24, 96, AVENUE_HW - 30, 10);
  bar(CX + 6, AH - 106, AVENUE_HW - 30, 10);
  bar(96, CY - AVENUE_HW + 24, 10, AVENUE_HW - 30);
  bar(AW - 106, CY + 6, 10, AVENUE_HW - 30);
  // yellow tactile paving strips (無障礙通道) — plaza ring out to the edges
  const tIn = 8, tOut = PLAZA_R + 14;
  tactileRun(g, CX - AVENUE_HW + 20, tIn, 22, CY - tOut);
  tactileRun(g, CX - AVENUE_HW + 20, CY + tOut, 22, AH - tIn - CY - tOut);
  tactileRun(g, CX + AVENUE_HW - 42, tIn, 22, CY - tOut);
  tactileRun(g, CX + AVENUE_HW - 42, CY + tOut, 22, AH - tIn - CY - tOut);
  tactileRun(g, tIn, CY - AVENUE_HW + 20, CX - tOut, 22);
  tactileRun(g, CX + tOut, CY - AVENUE_HW + 20, AW - tIn - CX - tOut, 22);
  tactileRun(g, tIn, CY + AVENUE_HW - 42, CX - tOut, 22);
  tactileRun(g, CX + tOut, CY + AVENUE_HW - 42, AW - tIn - CX - tOut, 22);
}
/* Vertical or horizontal stud strip. (x,y) = top-left, w×h in world px. */
function tactileRun(g, x, y, w, h) {
  if (h <= 0) return;
  g.fillStyle = PAL.tactileA; g.fillRect(x - 3, y - 3, w + 6, h + 6);
  g.fillStyle = PAL.tactileB; g.fillRect(x, y, w, h);
  g.fillStyle = '#b8860b';
  const vertical = h > w;
  if (vertical) {
    for (let yy = y + 11; yy < y + h - 4; yy += 24) {
      for (let xx = x + 7; xx < x + w - 3; xx += 15) {
        g.beginPath(); g.arc(xx, yy, 4.6, 0, TAU); g.fill();
      }
    }
  } else {
    for (let xx = x + 11; xx < x + w - 4; xx += 24) {
      for (let yy = y + 7; yy < y + h - 3; yy += 15) {
        g.beginPath(); g.arc(xx, yy, 4.6, 0, TAU); g.fill();
      }
    }
  }
}

/* ---------- 4. central plaza + octopus medallion ---------- */
function arcText(g, str, cx, cy, r, midAng, span, size, fill, bottom = false) {
  g.save();
  g.font = `700 ${size}px Fredoka, "Microsoft JhengHei", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = str.length;
  for (let i = 0; i < n; i++) {
    const a = midAng - span / 2 + span * (n === 1 ? 0.5 : i / (n - 1));
    g.save();
    g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.rotate(a + (bottom ? -Math.PI / 2 : Math.PI / 2));
    // soft ink shadow pass, then fill
    g.fillStyle = 'rgba(13,10,23,0.55)';
    g.fillText(str[i], 1.4, 1.8);
    g.fillStyle = fill;
    g.fillText(str[i], 0, 0);
    g.restore();
  }
  g.restore();
}
/* Tapered ribbon along sampled points — tentacle body. */
function ribbon(g, pts, w0, w1, fill, inkA) {
  const L = pts.length;
  g.beginPath();
  for (let i = 0; i < L; i++) {
    const [x, y] = pts[i];
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(L - 1, i + 1)];
    let nx = p1[1] - p0[1], ny = p0[0] - p1[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = (w0 + (w1 - w0) * (i / (L - 1))) / 2;
    i ? g.lineTo(x + nx * w, y + ny * w) : g.moveTo(x + nx * w, y + ny * w);
  }
  for (let i = L - 1; i >= 0; i--) {
    const [x, y] = pts[i];
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(L - 1, i + 1)];
    let nx = p1[1] - p0[1], ny = p0[0] - p1[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = (w0 + (w1 - w0) * (i / (L - 1))) / 2;
    g.lineTo(x - nx * w, y - ny * w);
  }
  g.closePath();
  g.fillStyle = fill; g.fill();
  if (inkA) { g.strokeStyle = `rgba(18,13,29,${inkA})`; g.lineWidth = 2.4; g.stroke(); }
}
function paintPlaza(g) {
  g.save();
  g.translate(CX, CY);
  // soft seat shadow ring outside the curb
  g.strokeStyle = 'rgba(10,8,20,0.35)'; g.lineWidth = 10;
  g.beginPath(); g.arc(0, 0, PLAZA_R + 7, 0, TAU); g.stroke();
  // terrazzo base
  g.fillStyle = PAL.terrazzo;
  g.beginPath(); g.arc(0, 0, PLAZA_R, 0, TAU); g.fill();
  // speckle aggregate
  for (let i = 0; i < 300; i++) {
    const a = br(TAU), r = Math.sqrt(br()) * (PLAZA_R - 6);
    const f = hs(i * 7.7);
    g.fillStyle = f > 0.5 ? 'rgba(207,196,154,0.07)' : 'rgba(13,10,23,0.12)';
    g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + f * 1.6, 0, TAU); g.fill();
  }
  // outer curb ring: ink + jade inlay band
  g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, PLAZA_R, 0, TAU); g.stroke();
  g.strokeStyle = rgba(PAL.jade, 0.4); g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, PLAZA_R - 7, 0, TAU); g.stroke();
  // ring-text band (r 340..388)
  g.strokeStyle = 'rgba(13,10,23,0.5)'; g.lineWidth = 2.4;
  g.beginPath(); g.arc(0, 0, 340, 0, TAU); g.stroke();
  arcText(g, '九龍大亂鬥', 0, 0, 364, -Math.PI / 2, 1.18, 27, rgba(PAL.cream, 0.8));
  arcText(g, 'KOWLOON CHAOS', 0, 0, 364, Math.PI / 2, 1.5, 24, rgba(PAL.cream, 0.7), true);
  // jade diamonds at the diagonals of the text band
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    g.save();
    g.translate(Math.cos(a) * 364, Math.sin(a) * 364); g.rotate(a);
    polyPath(g, 0, 0, 11, 4, 0);
    g.fillStyle = rgba(PAL.jade, 0.75); g.fill();
    g.strokeStyle = 'rgba(18,13,29,0.7)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  // sunburst fan r 250..340 — 24 low-contrast wedges
  for (let i = 0; i < 24; i++) {
    const a0 = i * TAU / 24, a1 = (i + 1) * TAU / 24;
    g.beginPath();
    g.arc(0, 0, 340, a0, a1);
    g.arc(0, 0, 250, a1, a0, true);
    g.closePath();
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.022)' : 'rgba(10,8,20,0.05)';
    g.fill();
    g.strokeStyle = 'rgba(13,10,23,0.22)'; g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(Math.cos(a0) * 250, Math.sin(a0) * 250);
    g.lineTo(Math.cos(a0) * 340, Math.sin(a0) * 340);
    g.stroke();
  }
  g.strokeStyle = 'rgba(13,10,23,0.55)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 250, 0, TAU); g.stroke();
  // inner terrazzo ring r 160..250 + compass diamonds
  g.strokeStyle = rgba(PAL.jade, 0.5); g.lineWidth = 2.4;
  g.beginPath(); g.arc(0, 0, 160, 0, TAU); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    g.save();
    g.translate(Math.cos(a) * 205, Math.sin(a) * 205); g.rotate(a);
    polyPath(g, 0, 0, 13, 4, 0);
    g.fillStyle = rgba(PAL.jade, 0.8); g.fill();
    g.strokeStyle = 'rgba(18,13,29,0.7)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  /* ----- the octopus medallion (r < 160) ----- */
  // centre disc
  g.fillStyle = '#262a3d';
  g.beginPath(); g.arc(0, 0, 152, 0, TAU); g.fill();
  g.strokeStyle = rgba(PAL.gold, 0.55); g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 148, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(13,10,23,0.8)'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, 152, 0, TAU); g.stroke();
  // eight curling tentacles
  for (let i = 0; i < 8; i++) {
    const ang = i * TAU / 8 + TAU / 16;
    const curl = (i % 2 ? 0.34 : -0.34);
    const pts = [];
    const r0 = 40, r1 = 140;
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const rr = r0 + (r1 - r0) * t;
      const aa = ang + curl * t * t;
      pts.push([Math.cos(aa) * rr, Math.sin(aa) * rr]);
    }
    ribbon(g, pts, 26, 5, rgba(PAL.jadeDark, 0.9), 0.5);
    // suckers
    for (let k = 3; k <= 6; k++) {
      const t = k / 8;
      const rr = r0 + (r1 - r0) * t;
      const aa = ang + curl * t * t;
      const ox = Math.cos(aa + Math.PI / 2) * (7 * (1 - t));
      const oy = Math.sin(aa + Math.PI / 2) * (7 * (1 - t));
      g.fillStyle = rgba(PAL.cream, 0.4 - t * 0.2);
      g.beginPath(); g.arc(Math.cos(aa) * rr + ox, Math.sin(aa) * rr + oy, 3.2 - t * 1.6, 0, TAU); g.fill();
    }
  }
  // head dome
  g.beginPath(); g.arc(0, 0, 62, 0, TAU);
  g.fillStyle = PAL.jadeDark; g.fill();
  g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke();
  // cel highlight
  g.strokeStyle = rgba(PAL.jadeLight, 0.4); g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.arc(0, 0, 52, Math.PI * 1.08, Math.PI * 1.5); g.stroke();
  g.lineCap = 'butt';
  // head spots
  g.fillStyle = rgba(PAL.jadeLight, 0.3);
  for (const [sx, sy, sr] of [[-34, 26, 5], [30, 30, 4], [0, 40, 3.4]]) {
    g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
  }
  // eyes
  for (const s of [-1, 1]) {
    g.beginPath(); g.arc(s * 24, -8, 13.5, 0, TAU);
    g.fillStyle = '#e8e0c2'; g.fill();
    g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.arc(s * 24 + s * 2, -7, 5.4, 0, TAU);
    g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(s * 24 + s * 2 - 2, -9.4, 1.8, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
  }
  // mouth
  g.strokeStyle = INK; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-9, 22); g.quadraticCurveTo(0, 29, 9, 22); g.stroke();
  g.lineCap = 'butt';
  g.restore();
}

/* ---------- 5. baked street detritus ---------- */
function paintDetails(g) {
  // manholes
  for (let i = 0; i < 15; i++) {
    let x = 0, y = 0, ok = false;
    for (let a = 0; a < 12 && !ok; a++) {
      x = br(220, AW - 220); y = br(220, AH - 220);
      ok = Math.hypot(x - CX, y - CY) > PLAZA_R + 70;
    }
    if (!ok) continue;
    const r = 24 + hs(i * 3.3) * 9;
    g.fillStyle = '#181b29';
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(x, y, r * 0.74, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(9,7,18,0.8)'; g.lineWidth = 2.2;
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6 + hs(i) * 2;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
      g.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.10)';
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6 + 0.5;
      g.beginPath(); g.arc(x + Math.cos(a) * r * 0.87, y + Math.sin(a) * r * 0.87, 1.7, 0, TAU); g.fill();
    }
  }
  // drain grates hugging the curbs + avenue edges
  const drainSpots = [];
  for (let i = 0; i < 12; i++) {
    const side = i % 4;
    const t = br(0.15, 0.85);
    let x, y, rot;
    if (side === 0) { x = CX + (t < 0.5 ? -1 : 1) * (AVENUE_HW + br(30, 70)); y = br(150, CY - PLAZA_R - 60) * (i % 8 < 4 ? 1 : -1) + (i % 8 < 4 ? 0 : AH); rot = 0; }
    else if (side === 1) { x = CX + (t < 0.5 ? -1 : 1) * (AVENUE_HW + br(30, 70)); y = AH - (br(150, CY - PLAZA_R - 60)); rot = 0; }
    else if (side === 2) { x = br(150, CX - PLAZA_R - 60); y = CY + (t < 0.5 ? -1 : 1) * (AVENUE_HW + br(30, 70)); rot = Math.PI / 2; }
    else { x = AW - br(150, CX - PLAZA_R - 60); y = CY + (t < 0.5 ? -1 : 1) * (AVENUE_HW + br(30, 70)); rot = Math.PI / 2; }
    drainSpots.push([x, y, rot]);
  }
  for (const [x, y, rot] of drainSpots) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = '#161927';
    g.beginPath(); g.roundRect(-23, -13, 46, 26, 5); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke();
    g.strokeStyle = 'rgba(120,128,158,0.4)'; g.lineWidth = 2.6;
    for (let k = -14; k <= 14; k += 7) { g.beginPath(); g.moveTo(k, -8); g.lineTo(k, 8); g.stroke(); }
    g.restore();
  }
  // oil / gum stains
  for (let i = 0; i < 26; i++) {
    const x = br(140, AW - 140), y = br(140, AH - 140);
    if (Math.hypot(x - CX, y - CY) < PLAZA_R + 30) continue;
    g.save(); g.translate(x, y); g.rotate(br(TAU));
    g.fillStyle = `rgba(10,8,20,${0.09 + hs(i * 5.1) * 0.09})`;
    g.beginPath(); g.ellipse(0, 0, br(16, 44), br(10, 26), 0, 0, TAU); g.fill();
    g.restore();
  }
  // damp sheen patches (static — live syrup puddles sit on top via particles)
  for (let i = 0; i < 9; i++) {
    const x = br(200, AW - 200), y = br(200, AH - 200);
    if (Math.hypot(x - CX, y - CY) < PLAZA_R + 60) continue;
    g.save(); g.translate(x, y); g.rotate(br(TAU));
    g.fillStyle = 'rgba(120,140,190,0.06)';
    g.beginPath(); g.ellipse(0, 0, br(30, 58), br(18, 34), 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(190,210,255,0.08)'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(0, -2, br(22, 40), br(12, 24), 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
    g.restore();
  }
  // cracks
  for (let i = 0; i < 9; i++) {
    let x = br(160, AW - 160), y = br(160, AH - 160);
    if (Math.hypot(x - CX, y - CY) < PLAZA_R + 40) continue;
    g.strokeStyle = 'rgba(10,8,20,0.28)'; g.lineWidth = 2; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x, y);
    let a = br(TAU);
    for (let k = 0; k < 4; k++) {
      a += br(-0.9, 0.9);
      x += Math.cos(a) * br(18, 44); y += Math.sin(a) * br(18, 44);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // chalk doodles — hopscotch, mahjong tiles, stones circle
  const chalkSpots = [[700, 640], [2860, 760], [820, 2040], [2780, 1980]];
  for (let i = 0; i < chalkSpots.length; i++) {
    const [x, y] = chalkSpots[i];
    g.save(); g.translate(x, y); g.rotate(br(-0.3, 0.3));
    g.strokeStyle = 'rgba(226,220,196,0.26)'; g.lineWidth = 3; g.lineJoin = 'round';
    if (i === 0) { // hopscotch 跳房子
      for (let k = 0; k < 5; k++) {
        g.strokeRect(-17, -85 + k * 34, 34, 34);
        g.font = '700 15px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(226,220,196,0.26)';
        g.fillText(String(k + 1), 0, -68 + k * 34);
      }
    } else if (i === 1) { // mahjong tile doodle
      g.strokeRect(-46, -30, 30, 42); g.strokeRect(-8, -30, 30, 42); g.strokeRect(30, -18, 30, 42);
      g.font = '700 19px "Microsoft JhengHei", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(226,220,196,0.24)';
      g.fillText('中', -31, -9); g.fillText('發', 7, -9); g.fillText('萬', 45, 3);
    } else if (i === 2) { // stones circle
      g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.stroke();
      g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.stroke();
      for (let k = 0; k < 4; k++) {
        const a = k * TAU / 4 + 0.4;
        g.beginPath(); g.arc(Math.cos(a) * 33, Math.sin(a) * 33, 5, 0, TAU); g.stroke();
      }
    } else { // arrow + 龍 scrawl
      g.beginPath(); g.moveTo(-40, 10); g.lineTo(30, 10); g.moveTo(16, -2); g.lineTo(32, 10); g.lineTo(16, 22); g.stroke();
      g.font = '700 26px "Microsoft JhengHei", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(226,220,196,0.2)';
      g.fillText('龍', -8, -22);
    }
    g.restore();
  }
  // paste-up paper scraps near the facades
  for (let i = 0; i < 12; i++) {
    const side = i % 4;
    let x, y;
    if (side === 0) { x = br(200, AW - 200); y = RING_D + br(6, 30); }
    else if (side === 1) { x = br(200, AW - 200); y = AH - RING_D - br(6, 30); }
    else if (side === 2) { x = RING_D + br(6, 30); y = br(200, AH - 200); }
    else { x = AW - RING_D - br(6, 30); y = br(200, AH - 200); }
    if (side < 2 ? Math.abs(x - CX) < MOUTH + 20 : Math.abs(y - CY) < MOUTH + 20) continue;
    g.save(); g.translate(x, y); g.rotate(br(-0.4, 0.4));
    g.fillStyle = 'rgba(214,206,180,0.30)';
    g.fillRect(-8, -11, 16, 22);
    g.strokeStyle = 'rgba(18,13,29,0.4)'; g.lineWidth = 1.2;
    g.strokeRect(-8, -11, 16, 22);
    g.restore();
  }
}

/* ---------- 6. static arena border ---------- */
function paintBorder(g) {
  g.strokeStyle = INK; g.lineWidth = 14;
  g.strokeRect(-7, -7, AW + 14, AH + 14);
  g.strokeStyle = '#ffc400'; g.lineWidth = 4;
  g.strokeRect(0, 0, AW, AH);
}

/* ---------- 7. tong-lau building ring ---------- */
/* Placement helper: side 0=top, 1=bottom, 2=left, 3=right.
   B(a, v0, v1, len) → world rect [x,y,w,h]: `a` runs along the side,
   `v` is depth measured INWARD from the ring's inner facade line
   (RING_D from the arena edge). Facade = v 0..46, roof = v 46..RING_D,
   protruding signboards = negative v (over the sidewalk). The ring sits
   INSIDE the arena edge because the camera clamps to [0, AH-vh] —
   anything outside the playfield would never be on screen. */
function B(side, a, v0, v1, len) {
  switch (side) {
    case 0: return [a, RING_D - v1, len, v1 - v0];
    case 1: return [a, AH - RING_D + v0, len, v1 - v0];
    case 2: return [RING_D - v1, a, v1 - v0, len];
    default: return [AW - RING_D + v0, a, v1 - v0, len];
  }
}
function fillB(g, side, a, v0, v1, len, fill) {
  const [x, y, w, h] = B(side, a, v0, v1, len);
  g.fillStyle = fill; g.fillRect(x, y, w, h);
}
function strokeB(g, side, a, v0, v1, len, col, lw) {
  const [x, y, w, h] = B(side, a, v0, v1, len);
  g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(x, y, w, h);
}
function paintBuildingRing(g) {
  let bi = 0;
  for (let side = 0; side < 4; side++) {
    const horiz = side < 2;
    const from = 4, to = (horiz ? AW : AH) - 4;
    let a = from;
    while (a < to) {
      // avenue mouth gap
      const mouthC = horiz ? CX : CY;
      if (a > mouthC - MOUTH && a < mouthC + MOUTH) { a = mouthC + MOUTH + br(14, 34); continue; }
      let len = bri(150, 318);
      // trim a building that would spill into the mouth
      if (a + len > mouthC - MOUTH && a + len < mouthC + MOUTH) len = mouthC - MOUTH - a - br(10, 22);
      if (a + len > to) len = to - a;
      if (len < 92) { a += br(16, 40); continue; }
      drawBuilding(g, side, a, len, RING_D, bi++);
      a += len + bri(16, 42);
    }
  }
  // chunky corner blocks drawn last (cover the side-walk overlaps)
  drawCorner(g, 0, 0, 1, 1);
  drawCorner(g, AW, 0, -1, 1);
  drawCorner(g, 0, AH, 1, -1);
  drawCorner(g, AW, AH, -1, -1);
}
function drawBuilding(g, side, a, len, depth, seed) {
  const roofTone = ROOF_PAL[seed % ROOF_PAL.length];
  const faceTone = shade(roofTone, 0.16);
  // roof slab
  fillB(g, side, a, FACADE_D, depth, len, roofTone);
  // parapet ink + arena-facing highlight
  strokeB(g, side, a, FACADE_D, depth, len, 'rgba(13,10,23,0.85)', 3);
  // facade band
  fillB(g, side, a, 0, FACADE_D, len, faceTone);
  // shopfront modules along the band
  let ma = a + 5;
  const mEnd = a + len - 5;
  let mi = 0;
  while (ma < mEnd - 40) {
    let mw = bri(64, 104);
    if (ma + mw > mEnd) mw = mEnd - ma;
    if (mw < 44) break;
    drawFacadeModule(g, side, ma, mw, seed * 31 + mi);
    ma += mw + 3;
    mi++;
  }
  // facade/roof seam
  const [sx, sy, sw, sh] = B(side, a, FACADE_D - 1.5, FACADE_D + 1.5, len);
  g.fillStyle = 'rgba(13,10,23,0.55)'; g.fillRect(sx, sy, sw, sh);
  // roof details (hash-seeded)
  const h0 = hs(seed * 13.7);
  // AC units
  const acN = 1 + Math.floor(h0 * 3);
  for (let k = 0; k < acN; k++) {
    const f = (k + 0.5) / acN + (hs(seed + k * 7.1) - 0.5) * 0.2;
    const aa = a + len * clamp(f, 0.08, 0.92);
    const vv = FACADE_D + 26 + hs(seed * 3 + k) * (depth - FACADE_D - 58);
    drawAC(g, side, aa, vv, seed + k * 17);
  }
  // water tank
  if (hs(seed * 5.3) > 0.45) {
    const aa = a + len * br(0.2, 0.8);
    const vv = FACADE_D + 30 + br(0, depth - FACADE_D - 66);
    const [x, y] = B(side, aa, vv, vv, 0);
    const r = 15 + hs(seed * 9.1) * 8;
    g.fillStyle = '#2c303c';
    g.beginPath(); g.arc(x + 8, y + 8, r, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2;
    g.beginPath(); g.arc(x + 8, y + 8, r * 0.66, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
  }
  // laundry line
  if (hs(seed * 7.9) > 0.6 && depth - FACADE_D > 60) {
    const vv = FACADE_D + 18 + hs(seed * 11.3) * (depth - FACADE_D - 40);
    const [x1, y1] = B(side, a + 14, vv, vv, 0);
    const [x2, y2] = B(side, a + len - 14, vv, vv, 0);
    g.strokeStyle = 'rgba(20,16,32,0.7)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const clothCols = ['#7a86a8', '#a86a72', '#6a9a80', '#a89a62', '#8a7aa8'];
    const n = 3 + Math.floor(hs(seed * 17.7) * 3);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n;
      const [xx, yy] = B(side, a + 14 + (len - 28) * f, vv, vv, 0);
      g.fillStyle = clothCols[(seed + k) % clothCols.length];
      g.save(); g.translate(xx, yy);
      if (side < 2) g.fillRect(-5, -1, 10, 13); else g.fillRect(-1, -5, 13, 10);
      g.restore();
    }
  }
  // roof repair patch
  if (hs(seed * 23.1) > 0.4) {
    const aa = a + len * br(0.15, 0.7);
    const vv = FACADE_D + 20 + br(0, depth - FACADE_D - 50);
    const [x, y, w, h] = B(side, aa, vv, vv + br(18, 30), br(26, 44));
    g.fillStyle = 'rgba(12,10,22,0.28)';
    g.fillRect(x, y, w, h);
  }
  // facade neon — vertical protruding board OR horizontal tube frame
  const neonRoll = hs(seed * 41.3);
  if (neonRoll > 0.58 && len > 120) {
    drawNeonVertical(g, side, a + len * br(0.2, 0.8), seed);
  } else if (neonRoll > 0.3 && len > 100) {
    drawNeonHorizontal(g, side, a + len * br(0.25, 0.75), seed);
  }
}
function drawAC(g, side, a, v, seed) {
  const [x, y, w, h] = B(side, a, v, v + 22, 32);
  g.fillStyle = '#5d646e';
  g.fillRect(x, y, w, h);
  g.strokeStyle = INK; g.lineWidth = 2.2; g.strokeRect(x, y, w, h);
  // fan circle
  const fx = x + w * 0.5, fy = y + h * 0.5;
  g.strokeStyle = 'rgba(20,16,32,0.8)'; g.lineWidth = 1.8;
  g.beginPath(); g.arc(fx, fy, Math.min(w, h) * 0.3, 0, TAU); g.stroke();
  g.beginPath();
  g.moveTo(fx - Math.min(w, h) * 0.3, fy); g.lineTo(fx + Math.min(w, h) * 0.3, fy);
  g.moveTo(fx, fy - Math.min(w, h) * 0.3); g.lineTo(fx, fy + Math.min(w, h) * 0.3);
  g.stroke();
  // shadow side + slats
  g.fillStyle = 'rgba(12,10,22,0.3)';
  if (side === 2 || side === 3) g.fillRect(x + (side === 2 ? w - 4 : 0), y, 4, h);
  else g.fillRect(x, y + h - 4, w, 4);
}
function drawFacadeModule(g, side, a, len, seed) {
  const f = hs(seed * 3.7);
  const h0 = hs(seed * 9.13);
  if (f < 0.42) {
    // roller shutter (sometimes half-down with goods inside)
    fillB(g, side, a + 2, 3, FACADE_D - 3, len - 4, h0 > 0.5 ? '#39404f' : '#413a4c');
    g.strokeStyle = 'rgba(13,10,23,0.5)'; g.lineWidth = 1.4;
    for (let v = 7; v < FACADE_D - 4; v += 6.5) {
      const [x1, y1] = B(side, a + 4, v, v, 0);
      const [x2, y2] = B(side, a + len - 4, v, v, 0);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    if (h0 > 0.62) { // half-open: dark interior + goods + warm light line
      fillB(g, side, a + 4, 3, 20, len - 8, '#191527');
      const goods = 2 + Math.floor(hs(seed * 5.5) * 2);
      for (let k = 0; k < goods; k++) {
        const ga = a + 8 + (len - 16) * (k + 0.5) / goods;
        const [gx, gy, gw, gh] = B(side, ga, 6, 17, 12);
        g.fillStyle = ['#5a6a4a', '#6a5a3a', '#4a5a6a', '#6a4a4a'][(seed + k) % 4];
        g.fillRect(gx, gy, gw, gh);
      }
      g.strokeStyle = 'rgba(255,214,140,0.5)'; g.lineWidth = 2;
      const [lx1, ly1] = B(side, a + 5, 20.5, 20.5, 0);
      const [lx2, ly2] = B(side, a + len - 5, 20.5, 20.5, 0);
      g.beginPath(); g.moveTo(lx1, ly1); g.lineTo(lx2, ly2); g.stroke();
    }
    if (h0 < 0.16) { // graffiti tag
      const [gx, gy] = B(side, a + len * 0.5, 14, 14, 0);
      g.strokeStyle = 'rgba(255,42,133,0.5)'; g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(gx - 14, gy); g.quadraticCurveTo(gx - 4, gy - 9, gx + 2, gy - 1);
      g.quadraticCurveTo(gx + 8, gy + 7, gx + 15, gy - 4);
      g.stroke(); g.lineCap = 'butt';
    }
  } else if (f < 0.74) {
    // glass front: panes + door + menu poster
    fillB(g, side, a + 2, 3, FACADE_D - 3, len - 4, '#1d2735');
    const panes = Math.max(2, Math.floor(len / 34));
    g.strokeStyle = 'rgba(13,10,23,0.85)'; g.lineWidth = 2.4;
    for (let k = 0; k <= panes; k++) {
      const pa = a + 2 + (len - 4) * k / panes;
      const [x1, y1] = B(side, pa, 3, 3, 0);
      const [x2, y2] = B(side, pa, FACADE_D - 3, FACADE_D - 3, 0);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    // diagonal sheen
    g.strokeStyle = 'rgba(160,200,255,0.14)'; g.lineWidth = 5;
    const [s1x, s1y] = B(side, a + len * 0.2, 5, 5, 0);
    const [s2x, s2y] = B(side, a + len * 0.42, FACADE_D - 6, FACADE_D - 6, 0);
    g.beginPath(); g.moveTo(s1x, s1y); g.lineTo(s2x, s2y); g.stroke();
    // menu poster on one pane
    const pA = a + 2 + (len - 4) * (0.15 + hs(seed * 7.7) * 0.6);
    const [px, py, pw, ph] = B(side, pA, 8, FACADE_D - 8, 22);
    g.fillStyle = 'rgba(226,218,192,0.75)'; g.fillRect(px, py, pw, ph);
    g.strokeStyle = 'rgba(18,13,29,0.6)'; g.lineWidth = 1.4; g.strokeRect(px, py, pw, ph);
    g.strokeStyle = 'rgba(60,50,80,0.5)'; g.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      const [l1x, l1y] = B(side, pA + 4, 12 + k * 7, 12 + k * 7, 0);
      const [l2x, l2y] = B(side, pA + 18, 12 + k * 7, 12 + k * 7, 0);
      g.beginPath(); g.moveTo(l1x, l1y); g.lineTo(l2x, l2y); g.stroke();
    }
  } else {
    // open front + striped awning (scallop valance over the sidewalk)
    fillB(g, side, a + 2, 3, FACADE_D - 3, len - 4, '#232c3a');
    fillB(g, side, a + len * 0.4, 3, FACADE_D - 3, len * 0.24, '#171c28'); // door gap
    const [aw, ac2] = AWN_PAL[seed % AWN_PAL.length];
    // awning band over the arena-facing edge
    fillB(g, side, a, -7, 12, len, aw);
    // stripes
    const stripes = Math.max(3, Math.floor(len / 16));
    g.fillStyle = ac2;
    for (let k = 0; k < stripes; k += 2) {
      const sa = a + len * k / stripes;
      const [x, y, w, h] = B(side, sa, -7, 12, len / stripes);
      g.fillRect(x, y, w, h);
    }
    // scallop arcs on the outer edge
    const scal = Math.max(4, Math.floor(len / 13));
    g.fillStyle = aw;
    for (let k = 0; k < scal; k++) {
      const sa = a + len * (k + 0.5) / scal;
      const [x, y] = B(side, sa, -7, -7, 0);
      g.beginPath(); g.arc(x, y, len / scal * 0.42, 0, Math.PI); g.fill();
    }
    // shadow under the awning
    const [shx, shy, shw, shh] = B(side, a, 12, 17, len);
    g.fillStyle = 'rgba(10,8,20,0.25)';
    g.fillRect(shx, shy, shw, shh);
  }
  // horizontal name plate on the band (top/bottom: upright, left/right: rotated)
  if (hs(seed * 13.1) > 0.34 && len > 56) {
    const words = brPick(SIGN_CHARS);
    const [bx, by, bw, bh] = B(side, a + 6, 24, 42, len - 12);
    g.fillStyle = SIGN_BG[seed % SIGN_BG.length];
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = 'rgba(13,10,23,0.85)'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
    g.save();
    const cx = bx + bw / 2, cy = by + bh / 2;
    g.translate(cx, cy);
    if (side === 2) g.rotate(-Math.PI / 2);
    else if (side === 3) g.rotate(Math.PI / 2);
    /* Text runs along the plate's LONG axis (local +x after the side
       rotation); glyph height is capped by the short (cross) axis. */
    const longE = side < 2 ? bw : bh;
    const crossE = side < 2 ? bh : bw;
    const sp = Math.min(17, longE / words.length);
    g.font = `700 ${Math.min(14, crossE - 4)}px "Microsoft JhengHei", Fredoka, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let pass = 0; pass < 2; pass++) {
      g.fillStyle = pass === 0 ? 'rgba(18,13,29,0.7)' : PAL.cream;
      const ox = pass === 0 ? 1.3 : 0, oy = pass === 0 ? 1.5 : 0;
      for (let i = 0; i < words.length; i++) {
        const off = (i - (words.length - 1) / 2) * sp;
        g.fillText(words[i], off + ox, oy);
      }
    }
    g.restore();
  }
}
function drawNeonVertical(g, side, a, seed) {
  const chars = SIGN_CHARS[seed % SIGN_CHARS.length];
  const col = NEON_COLS[seed % NEON_COLS.length];
  const n = chars.length;
  const boardL = 16 + n * 23;           // protrusion length over the sidewalk
  const bw = 30;                        // board width along the side axis
  // board rect: v from +5 (attached) to -(boardL)
  const [x, y, w, h] = B(side, a - bw / 2, -boardL, 5, bw);
  g.fillStyle = '#1c1630';
  g.fillRect(x, y, w, h);
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x, y, w, h);
  // bracket to the facade
  const [b1x, b1y] = B(side, a, 0, 6, 0);
  const [b2x, b2y] = B(side, a, -6, -6, 0);
  g.strokeStyle = '#2a2438'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(b1x, b1y); g.lineTo(b2x, b2y); g.stroke();
  // neon frame + stacked characters
  neonTube(g, col, 2.2, () => {
    g.beginPath();
    g.rect(x + 4, y + 4, w - 8, h - 8);
  });
  g.save();
  g.font = `700 17px "Microsoft JhengHei", Fredoka, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const vv = -14 - i * 23;
    const [tx, ty] = B(side, a, vv, vv, 0);
    g.fillStyle = 'rgba(18,13,29,0.8)';
    g.fillText(chars[i], tx + 1.3, ty + 1.6);
    g.fillStyle = '#fdf6e3';
    g.fillText(chars[i], tx, ty);
  }
  g.restore();
  // static baked light pool on the sidewalk + live flicker spot
  const [px, py] = B(side, a, -boardL * 0.55, -boardL * 0.55, 0);
  const rgb = H.hexRgb(col).join(',');
  g.save();
  const gr = g.createRadialGradient(px, py, 4, px, py, 92);
  gr.addColorStop(0, `rgba(${rgb},0.15)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(px, py, 92, 62, 0, 0, TAU); g.fill();
  g.restore();
  pushSpot(px, py, 96, col, 0.4, seed * 1.7);
}
function drawNeonHorizontal(g, side, a, seed) {
  const word = LATINS[seed % LATINS.length];
  const col = NEON_COLS[(seed + 3) % NEON_COLS.length];
  const tw = 20 + word.length * 15;
  const [x, y, w, h] = B(side, a - tw / 2, 4, 28, tw);
  g.fillStyle = 'rgba(18,13,29,0.55)';
  g.fillRect(x, y, w, h);
  neonTube(g, col, 2, () => { g.beginPath(); g.rect(x + 2.5, y + 2.5, w - 5, h - 5); });
  g.save();
  g.font = '700 15px Fredoka, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(18,13,29,0.8)';
  g.fillText(word, x + w / 2 + 1.2, y + h / 2 + 1.4);
  g.fillStyle = '#fdf6e3';
  g.fillText(word, x + w / 2, y + h / 2);
  g.restore();
  const [px, py] = B(side, a, -34, -34, 0);
  const rgb = H.hexRgb(col).join(',');
  const gr = g.createRadialGradient(px, py, 3, px, py, 74);
  gr.addColorStop(0, `rgba(${rgb},0.13)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(px, py, 74, 46, 0, 0, TAU); g.fill();
  pushSpot(px, py, 78, col, 0.34, seed * 2.3);
}
function drawCorner(g, cx, cy, sx, sy) {
  // sx/sy = +1 when the corner is at the low end (facade faces +x / +y).
  // Corner blocks sit INSIDE the arena edge like the ring: chunky tower,
  // facades on the two arena-facing edges, chamfer plate at the inner corner.
  const C = 172;
  const x0 = sx > 0 ? 0 : AW - C;
  const y0 = sy > 0 ? 0 : AH - C;
  const roofTone = ROOF_PAL[(Math.abs(cx * 7 + cy * 13)) % ROOF_PAL.length];
  // roof
  g.fillStyle = roofTone;
  g.fillRect(x0, y0, C, C);
  g.strokeStyle = 'rgba(13,10,23,0.85)'; g.lineWidth = 3;
  g.strokeRect(x0, y0, C, C);
  // facade bands on the two arena-facing edges
  g.fillStyle = shade(roofTone, 0.16);
  g.fillRect(sx > 0 ? x0 + C - FACADE_D : x0, y0, FACADE_D, C); // vertical band (x edge)
  g.fillRect(x0, sy > 0 ? y0 + C - FACADE_D : y0, C, FACADE_D); // horizontal band (y edge)
  // corner chamfer plate
  const chx = sx > 0 ? x0 + C - 14 : x0;
  const chy = sy > 0 ? y0 + C - 14 : y0;
  g.fillStyle = '#2c303c';
  g.fillRect(chx, chy, 14, 14);
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(chx, chy, 14, 14);
  // roof clutter
  const acx = x0 + C * 0.45, acy = y0 + C * 0.42;
  g.fillStyle = '#5d646e'; g.fillRect(acx - 16, acy - 11, 32, 22);
  g.strokeStyle = INK; g.lineWidth = 2.2; g.strokeRect(acx - 16, acy - 11, 32, 22);
  g.beginPath(); g.arc(acx, acy, 7, 0, TAU); g.stroke();
  // facade seam lines
  g.strokeStyle = 'rgba(13,10,23,0.55)'; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(sx > 0 ? x0 + C - FACADE_D : x0 + FACADE_D, y0);
  g.lineTo(sx > 0 ? x0 + C - FACADE_D : x0 + FACADE_D, y0 + C);
  g.moveTo(x0, sy > 0 ? y0 + C - FACADE_D : y0 + FACADE_D);
  g.lineTo(x0 + C, sy > 0 ? y0 + C - FACADE_D : y0 + FACADE_D);
  g.stroke();
  // corner neon: vertical board on the long-facing side
  const side = sx > 0 ? (sy > 0 ? 0 : 1) : (sy > 0 ? 2 : 3);
  const na = (side < 2 ? cx : cy) + (side < 2 ? sx : sy) * 64;
  drawNeonVertical(g, side, na, 991 + (cx ? 37 : 0) + (cy ? 53 : 0));
}

/* ---------- neon flicker (live layer) ---------- */
function drawNeonFlicker(ctx, t, vx0, vy0, vx1, vy1) {
  for (const s of neonSpots) {
    if (s.x < vx0 || s.x > vx1 || s.y < vy0 || s.y > vy1) continue;
    let f = 0.68 + 0.32 * Math.sin(t * s.rate + s.seed) * Math.sin(t * s.rate * 0.37 + s.seed * 2.3);
    if (Math.sin(t * 0.9 + s.seed * 13.7) > 0.993) f *= 0.42; // rare tube stutter
    ctx.globalAlpha = s.a * f;
    ctx.drawImage(glowSprite(s.col), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  }
  ctx.globalAlpha = 1;
}

/* ============================================================
   STREET PROPS
   ============================================================ */
const SIGN_WORDS = [['茶', '餐', '廳'], ['魚', '蛋'], ['麻雀'], ['金', '舖'], ['粥', '麵'], ['冰', '室'], ['藥', '堂'], ['打', '冷', '鑊']];
const SIGN_COLS = ['#ff2a85', '#00e5ff', '#ffc400', '#00e676', '#ff1744'];
const STALL_COLS = [['#c8433c', '#e8dfc8'], ['#3c6ec8', '#e8dfc8'], ['#3c9e6e', '#e8dfc8'], ['#c8933c', '#e8dfc8']];

export function genProps(G) {
  const props = [];
  const near = (x, y, d) => props.some(q => Math.hypot(q.x - x, q.y - y) < d);
  const okSpot = (x, y, d) => {
    if (x < 168 || x > AW - 168 || y < 168 || y > AH - 168) return false;
    if (Math.hypot(x - CX, y - CY) < PLAZA_R + 48) return false; // spawn safe zone
    return !near(x, y, d);
  };
  const mk = (type, x, y) => ({ type, x, y, seed: rand(1000), w: pick(SIGN_WORDS), c: pick(SIGN_COLS), rot: rand(-0.4, 0.4), v: randi(0, 2) });
  const place = (type, d, fx) => {
    for (let a = 0; a < 32; a++) {
      let x, y;
      if (fx) { const r = fx(a); x = r.x; y = r.y; }
      else { x = rand(168, AW - 168); y = rand(168, AH - 168); }
      if (okSpot(x, y, d)) { const p = mk(type, x, y); props.push(p); return p; }
    }
    return null;
  };
  // perimeter-band samplers (scaffold + signage hug the shops)
  const edgeBand = () => {
    const side = randi(0, 3);
    const t = rand(0.06, 0.94);
    const d = rand(176, 400);
    if (side === 0) return { x: t * AW, y: d };
    if (side === 1) return { x: t * AW, y: AH - d };
    if (side === 2) return { x: d, y: t * AH };
    return { x: AW - d, y: t * AH };
  };
  // market stalls with companion clutter
  for (let i = 0; i < 6; i++) {
    const s = place('stall', 250);
    if (!s) continue;
    for (let k = 0; k < 3; k++) {
      const a = rand(TAU), d = rand(76, 116);
      const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
      if (okSpot(x, y, 84)) props.push(mk(k === 2 ? 'crate' : 'stool', x, y));
    }
  }
  for (let i = 0; i < 6; i++) place('scaffold', 210, edgeBand);
  for (let i = 0; i < 7; i++) place('sign', 190, () => (rand() < 0.6 ? edgeBand() : null) || { x: rand(168, AW - 168), y: rand(168, AH - 168) });
  for (let i = 0; i < 4; i++) place('table', 170);
  for (let i = 0; i < 9; i++) place('stool', 120);
  for (let i = 0; i < 7; i++) place('crate', 130);
  for (let i = 0; i < 5; i++) place('bin', 150);
  for (let i = 0; i < 5; i++) place('plant', 140);
  for (let i = 0; i < 4; i++) place('board', 150);
  for (let i = 0; i < 3; i++) place('rack', 160);
  for (let i = 0; i < 3; i++) place('hydrant', 170);
  for (let i = 0; i < 6; i++) place('cone', 110);
  for (let i = 0; i < 4; i++) place('drain', 150);
  for (let i = 0; i < 4; i++) place('marking', 220);
  props.sort((a, b) => a.y - b.y); // painter's order among props
  G.props = props;
}

export function drawProps(ctx, G, t) {
  const cam = G.cam;
  const x0 = cam.x - 300, x1 = cam.x + G.vw + 300;
  const y0 = cam.y - 300, y1 = cam.y + G.vh + 300;
  for (const p of G.props) {
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    drawProp(ctx, p, t);
  }
}

function drawProp(ctx, p, t) {
  ctx.save(); ctx.translate(p.x, p.y);
  switch (p.type) {
    case 'stool': {
      const cols = ['#e8342a', '#2f6fd8', '#2e9e5b'];
      shadow(ctx, 0, 6, 20, 0.3);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, 2); ctx.lineTo(-14, 12); ctx.moveTo(11, 2); ctx.lineTo(14, 12);
      ctx.moveTo(0, 4); ctx.lineTo(0, 13);
      ctx.stroke();
      ctx.fillStyle = cols[p.v % 3];
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 9, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(-4, -3, 7, 3, -0.3, 0, TAU); ctx.fill();
      break;
    }
    case 'table': {
      shadow(ctx, 0, 10, 34, 0.3);
      // companion stools
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(s * 42, 8); ctx.scale(0.82, 0.82);
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-12, 10); ctx.moveTo(9, 2); ctx.lineTo(12, 10); ctx.stroke();
        ctx.fillStyle = '#e8342a';
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 7.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
      }
      // pedestal
      ctx.fillStyle = '#3a3f52';
      ctx.beginPath(); ctx.roundRect(-6, -2, 12, 16, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      // marble top
      ctx.fillStyle = '#b9bcc6';
      ctx.beginPath(); ctx.ellipse(0, -4, 30, 21, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(122,128,148,0.7)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-18, -8); ctx.quadraticCurveTo(-4, -14, 8, -6);
      ctx.moveTo(-8, 4); ctx.quadraticCurveTo(6, 0, 19, 2);
      ctx.stroke();
      // teapot + cups
      ctx.fillStyle = '#d8d2c2';
      ctx.beginPath(); ctx.ellipse(-4, -6, 7, 5.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10.4, -7); ctx.lineTo(-14, -10); ctx.stroke(); // spout
      ctx.beginPath(); ctx.arc(-4, -11, 1.8, 0, TAU); ctx.fillStyle = INK; ctx.fill(); // lid knob
      ctx.fillStyle = '#e8e2d0';
      ctx.beginPath(); ctx.arc(8, -2, 2.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(12, -9, 2.6, 0, TAU); ctx.fill(); ctx.stroke();
      break;
    }
    case 'stall': {
      const [cA, cB] = STALL_COLS[p.v % STALL_COLS.length];
      shadow(ctx, 0, 24, 62, 0.3);
      // wheels
      ctx.fillStyle = '#23263a';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 44, 24, 7, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); }
      // cart body
      ctx.fillStyle = '#7c5228';
      ctx.beginPath(); ctx.roundRect(-58, -16, 116, 40, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(50,30,12,0.6)'; ctx.lineWidth = 2;
      for (let x = -44; x <= 44; x += 22) { ctx.beginPath(); ctx.moveTo(x, -12); ctx.lineTo(x, 20); ctx.stroke(); }
      // counter top
      ctx.fillStyle = '#9a6a38';
      ctx.beginPath(); ctx.roundRect(-60, -22, 120, 10, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      // produce crates on the counter
      const goods = [
        ['#ff9800', '#e65100'], // oranges
        ['#66bb6a', '#33691e'], // greens
        ['#90a4ae', '#546e7a'], // fish + ice
      ][p.v % 3];
      for (let k = 0; k < 3; k++) {
        const bx = -50 + k * 35;
        ctx.fillStyle = '#8a5a30';
        ctx.beginPath(); ctx.roundRect(bx, -38, 30, 17, 2.5); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = goods[0];
        if (p.v % 3 === 2) { // ice bed + fish
          ctx.fillStyle = '#cfe8f2';
          ctx.beginPath(); ctx.roundRect(bx + 3, -36, 24, 8, 2); ctx.fill();
          ctx.fillStyle = goods[0];
          ctx.beginPath(); ctx.ellipse(bx + 12, -33, 8, 3, -0.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(bx + 19, -33); ctx.lineTo(bx + 24, -36.4); ctx.lineTo(bx + 24, -29.6); ctx.closePath(); ctx.fill();
        } else {
          for (let d = 0; d < 4; d++) {
            ctx.beginPath();
            ctx.arc(bx + 7 + (d % 2) * 14 + (d > 1 ? 2 : 0), -33 + Math.floor(d / 2) * 6, 3.6, 0, TAU);
            ctx.fill();
          }
        }
      }
      // canopy poles
      ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-52, -20); ctx.lineTo(-52, -56);
      ctx.moveTo(52, -20); ctx.lineTo(52, -56);
      ctx.stroke();
      // striped canopy + scallop valance
      ctx.save();
      ctx.beginPath(); ctx.roundRect(-62, -60, 124, 26, 4); ctx.clip();
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 2 ? cB : cA;
        ctx.fillRect(-62 + k * 15.5, -60, 15.5, 26);
      }
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.roundRect(-62, -60, 124, 26, 4); ctx.stroke();
      ctx.fillStyle = cA;
      for (let k = 0; k < 8; k++) {
        ctx.beginPath(); ctx.arc(-54.25 + k * 15.5, -34, 7.75, 0, Math.PI); ctx.fill();
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) ctx.arc(-54.25 + k * 15.5, -34, 7.75, 0, Math.PI);
      ctx.stroke();
      // hanging bulb + warm pool
      ctx.strokeStyle = '#3a3020'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -28); ctx.stroke();
      const bl = 0.8 + 0.2 * Math.sin(t * 7 + p.seed);
      ctx.globalAlpha = 0.5 * bl;
      ctx.drawImage(glowSprite('#ffd98a'), -26, -44, 52, 52);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffe9a0';
      ctx.beginPath(); ctx.arc(0, -26, 4, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      // price tags
      ctx.fillStyle = 'rgba(232,226,208,0.9)';
      ctx.fillRect(-40, -20, 13, 9); ctx.fillRect(16, -20, 13, 9);
      ctx.strokeStyle = 'rgba(18,13,29,0.7)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(-40, -20, 13, 9); ctx.strokeRect(16, -20, 13, 9);
      ctx.strokeStyle = 'rgba(60,50,40,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-38, -16); ctx.lineTo(-30, -16); ctx.moveTo(18, -16); ctx.lineTo(26, -16); ctx.stroke();
      break;
    }
    case 'scaffold': {
      ctx.save();
      ctx.rotate(p.rot * 0.25);
      shadow(ctx, 0, 62, 64, 0.28);
      const bamboo = (x1, y1, x2, y2, w) => {
        ctx.strokeStyle = INK; ctx.lineWidth = w + 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = PAL.bamboo; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = PAL.bambooHi; ctx.lineWidth = w * 0.3;
        ctx.beginPath(); ctx.moveTo(x1 - w * 0.22, y1); ctx.lineTo(x2 - w * 0.22, y2); ctx.stroke();
      };
      // base jacks
      ctx.fillStyle = '#3a3f52';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.roundRect(s * 58 - 6, 58, 12, 9, 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * 58, 58); ctx.lineTo(s * 58, 50); ctx.stroke();
      }
      // green netting panel (middle bay)
      ctx.fillStyle = rgba(PAL.net, 0.4);
      ctx.fillRect(-56, -44, 112, 50);
      ctx.strokeStyle = 'rgba(24,74,44,0.55)'; ctx.lineWidth = 1.4;
      for (let x = -46; x <= 46; x += 14) { ctx.beginPath(); ctx.moveTo(x, -44); ctx.lineTo(x, 6); ctx.stroke(); }
      for (let y = -36; y <= 2; y += 13) { ctx.beginPath(); ctx.moveTo(-56, y); ctx.lineTo(56, y); ctx.stroke(); }
      // torn bottom edge
      ctx.fillStyle = rgba(PAL.net, 0.4);
      ctx.beginPath();
      ctx.moveTo(-56, 6);
      for (let x = -56; x < 56; x += 14) { ctx.lineTo(x + 7, 12); ctx.lineTo(x + 14, 6); }
      ctx.lineTo(56, 6); ctx.closePath(); ctx.fill();
      // uprights + ledgers + brace
      bamboo(-58, 60, -58, -96, 8);
      bamboo(58, 60, 58, -96, 8);
      bamboo(-58, -96, 58, -96, 7);
      bamboo(-58, -46, 58, -46, 6);
      bamboo(-58, 6, 58, 6, 6);
      bamboo(-56, 58, 56, -44, 5);
      // node ticks on uprights
      ctx.strokeStyle = 'rgba(70,78,34,0.9)'; ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        for (let y = -84; y <= 48; y += 33) {
          ctx.beginPath(); ctx.moveTo(s * 58 - 4.4, y); ctx.lineTo(s * 58 + 4.4, y); ctx.stroke();
        }
      }
      // nylon ties at joints
      ctx.strokeStyle = 'rgba(240,238,228,0.85)'; ctx.lineWidth = 2.2;
      for (const [tx, ty] of [[-58, -96], [58, -96], [-58, -46], [58, -46], [-58, 6], [58, 6]]) {
        ctx.beginPath();
        ctx.moveTo(tx - 6, ty - 4); ctx.lineTo(tx + 6, ty + 4);
        ctx.moveTo(tx + 6, ty - 4); ctx.lineTo(tx - 6, ty + 4);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'crate': {
      shadow(ctx, 0, 12, 26, 0.3);
      ctx.fillStyle = PAL.wood;
      ctx.beginPath(); ctx.roundRect(-24, -22, 48, 34, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-24, -10); ctx.lineTo(24, -10); ctx.moveTo(-24, 2); ctx.lineTo(24, 2); ctx.stroke();
      if (p.v === 0) { // greens poking out
        ctx.fillStyle = '#66bb6a';
        for (const [gx, gy, gr] of [[-12, -26, 6], [0, -29, 7], [12, -26, 6]]) {
          ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.strokeStyle = '#e8f98a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(2, -40); ctx.stroke();
      } else if (p.v === 1) { // fish on ice
        ctx.fillStyle = '#cfe8f2';
        ctx.beginPath(); ctx.roundRect(-18, -30, 36, 10, 3); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#90a4ae';
        ctx.beginPath(); ctx.ellipse(-4, -27, 9, 3.4, -0.15, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(4, -27); ctx.lineTo(9.5, -30.5); ctx.lineTo(9.5, -23.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(-4, -27, 9, 3.4, -0.15, 0, TAU); ctx.stroke();
      } else { // stacked empty crate
        ctx.fillStyle = '#c98f4e';
        ctx.beginPath(); ctx.roundRect(-16, -34, 32, 14, 3); ctx.fill();
        ctx.strokeStyle = INK; ctx.stroke();
      }
      break;
    }
    case 'bin': {
      shadow(ctx, 4, 10, 26, 0.3);
      // body
      ctx.fillStyle = '#5a616e';
      ctx.beginPath(); ctx.roundRect(-16, -26, 32, 36, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(20,16,32,0.4)'; ctx.lineWidth = 2;
      for (const y of [-16, -6, 3]) { ctx.beginPath(); ctx.moveTo(-14, y); ctx.lineTo(14, y); ctx.stroke(); }
      // dent
      ctx.strokeStyle = 'rgba(20,16,32,0.55)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(9, -8, 6, Math.PI * 0.6, Math.PI * 1.5); ctx.stroke();
      // lid
      ctx.fillStyle = '#6a7280';
      ctx.beginPath(); ctx.ellipse(0, -26, 17, 6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.ellipse(-5, -27.5, 6, 2, -0.2, 0, TAU); ctx.fill();
      // black rubbish bag
      ctx.fillStyle = '#1a1a24';
      ctx.beginPath();
      ctx.moveTo(16, 8);
      ctx.quadraticCurveTo(12, -6, 22, -8);
      ctx.quadraticCurveTo(34, -10, 36, 0);
      ctx.quadraticCurveTo(38, 10, 28, 12);
      ctx.quadraticCurveTo(19, 14, 16, 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(22, -4); ctx.quadraticCurveTo(27, -6, 31, -2); ctx.stroke();
      // knot
      ctx.fillStyle = '#1a1a24';
      ctx.beginPath(); ctx.arc(23, -9, 3.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      if (p.v > 0) { // recycling bag
        ctx.fillStyle = p.v === 1 ? '#2f6fd8' : '#2e9e5b';
        ctx.beginPath();
        ctx.moveTo(-18, 10);
        ctx.quadraticCurveTo(-26, 2, -22, -4);
        ctx.quadraticCurveTo(-16, -10, -12, -2);
        ctx.quadraticCurveTo(-8, 6, -14, 11);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      }
      break;
    }
    case 'hydrant': {
      shadow(ctx, 0, 10, 18, 0.3);
      ctx.fillStyle = '#a8281f';
      ctx.beginPath(); ctx.roundRect(-15, 6, 30, 8, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = '#d8342c';
      ctx.beginPath(); ctx.roundRect(-10, -20, 20, 28, 5); ctx.fill();
      ctx.stroke();
      // dome + nut
      ctx.beginPath(); ctx.arc(0, -20, 10, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8281f';
      ctx.beginPath(); ctx.arc(0, -28, 3.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      // side caps
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#d8342c';
        ctx.beginPath(); ctx.arc(s * 13, -6, 5, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      }
      // sheen
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, -16); ctx.lineTo(-5, 2); ctx.stroke();
      ctx.lineCap = 'butt';
      break;
    }
    case 'plant': {
      shadow(ctx, 0, 14, 22, 0.3);
      if (p.v === 0) { // palm
        ctx.strokeStyle = '#3d7a3e'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.42;
          const ex = Math.cos(a) * 30, ey = Math.sin(a) * 26 - 6;
          ctx.beginPath();
          ctx.moveTo(0, -4);
          ctx.quadraticCurveTo(ex * 0.5, ey - 12, ex, ey);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.strokeStyle = '#5da05c'; ctx.lineWidth = 1.8;
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.42;
          const ex = Math.cos(a) * 30, ey = Math.sin(a) * 26 - 6;
          ctx.beginPath(); ctx.moveTo(ex * 0.55, ey - 8); ctx.lineTo(ex * 0.75, ey - 2); ctx.stroke();
        }
      } else if (p.v === 1) { // agave
        ctx.fillStyle = '#5d9e57';
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        for (let k = 0; k < 9; k++) {
          const a = -Math.PI / 2 + (k - 4) * 0.34;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.09) * 6, -4 + Math.sin(a - 0.09) * 4);
          ctx.lineTo(Math.cos(a) * 30, -6 + Math.sin(a) * 26);
          ctx.lineTo(Math.cos(a + 0.09) * 6, -4 + Math.sin(a + 0.09) * 4);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else { // bamboo stalks
        ctx.strokeStyle = '#7a9a4e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (const bx of [-8, 0, 8]) {
          ctx.beginPath(); ctx.moveTo(bx, -2); ctx.lineTo(bx + (bx ? 2 : 0), -34); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.strokeStyle = '#5a7a34'; ctx.lineWidth = 1.6;
        for (const bx of [-8, 0, 8]) {
          for (let y = -10; y > -32; y -= 10) { ctx.beginPath(); ctx.moveTo(bx - 2.6, y); ctx.lineTo(bx + 2.6, y); ctx.stroke(); }
        }
        ctx.fillStyle = '#4c8f4a';
        for (const [lx, ly, la] of [[-12, -32, -0.5], [4, -38, 0.3], [12, -30, 0.7]]) {
          ctx.save(); ctx.translate(lx, ly); ctx.rotate(la);
          ctx.beginPath(); ctx.ellipse(0, 0, 8, 3, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }
      // planter
      ctx.fillStyle = '#6a6f7c';
      ctx.beginPath();
      ctx.moveTo(-20, 2); ctx.lineTo(20, 2); ctx.lineTo(16, 22); ctx.lineTo(-16, 22);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = '#7a8090';
      ctx.beginPath(); ctx.roundRect(-22, -3, 44, 8, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      break;
    }
    case 'board': {
      ctx.save();
      ctx.rotate(p.rot * 0.5);
      shadow(ctx, 0, 12, 26, 0.3);
      // legs
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(-24, 14); ctx.moveTo(20, 8); ctx.lineTo(24, 14); ctx.stroke();
      // frame
      ctx.fillStyle = '#8a5a30';
      ctx.beginPath(); ctx.roundRect(-25, -44, 50, 54, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      // chalk face
      ctx.fillStyle = '#26323c';
      ctx.beginPath(); ctx.roundRect(-20, -39, 40, 44, 2.5); ctx.fill();
      const [title, price] = CHALK_MENU[p.v % CHALK_MENU.length];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(226,220,196,0.9)';
      ctx.font = '700 12px "Microsoft JhengHei", Fredoka, sans-serif';
      ctx.fillText(title, 0, -30);
      ctx.strokeStyle = 'rgba(226,220,196,0.45)'; ctx.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.moveTo(-14, -20 + k * 7); ctx.lineTo(14 - (k === 2 ? 8 : 0), -20 + k * 7); ctx.stroke();
      }
      ctx.fillStyle = '#ffc400';
      ctx.font = '700 10px Fredoka, sans-serif';
      ctx.fillText(price, 6, 0);
      // hinge
      ctx.fillStyle = '#4a3a28';
      ctx.beginPath(); ctx.arc(0, -44, 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
      break;
    }
    case 'rack': {
      shadow(ctx, 0, 12, 28, 0.3);
      // plinth
      ctx.fillStyle = '#2c3242';
      ctx.beginPath(); ctx.roundRect(-28, 4, 56, 9, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      // frame
      ctx.fillStyle = '#3a4152';
      ctx.beginPath(); ctx.roundRect(-26, -46, 52, 52, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      // hood
      ctx.fillStyle = '#2c3242';
      ctx.beginPath(); ctx.roundRect(-29, -52, 58, 10, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      // header
      ctx.fillStyle = 'rgba(226,218,192,0.9)';
      ctx.beginPath(); ctx.roundRect(-20, -50, 40, 7, 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '700 6.5px "Microsoft JhengHei", Fredoka, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('日報 · 雜誌', 0, -46.4);
      // magazine cells
      const magCols = ['#e05a6a', '#e8a33d', '#5aa8e0', '#7ac86a', '#b388ff', '#e8d44d'];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const mx = -22 + c * 15, my = -40 + r * 24;
          ctx.fillStyle = '#232838';
          ctx.fillRect(mx, my, 13, 21);
          ctx.fillStyle = magCols[(p.v + r * 3 + c) % magCols.length];
          ctx.fillRect(mx + 1.5, my + 1.5, 10, 18);
          ctx.strokeStyle = 'rgba(18,13,29,0.7)'; ctx.lineWidth = 1.2;
          ctx.strokeRect(mx, my, 13, 21);
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(mx + 3.5, my + 5); ctx.lineTo(mx + 9.5, my + 5); ctx.stroke();
        }
      }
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
    case 'marking': {
      ctx.save(); ctx.rotate(p.rot);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#e8e2c8';
      ctx.textAlign = 'center';
      if (p.v === 2) { // painted direction arrow
        ctx.beginPath();
        ctx.moveTo(-34, -7); ctx.lineTo(12, -7); ctx.lineTo(12, -16); ctx.lineTo(38, 0);
        ctx.lineTo(12, 16); ctx.lineTo(12, 7); ctx.lineTo(-34, 7);
        ctx.closePath(); ctx.fill();
      } else if (p.v === 1) {
        ctx.font = '700 30px Fredoka, "Trebuchet MS", sans-serif';
        ctx.fillText('慢', 0, 0);
        ctx.font = '700 15px Fredoka, "Trebuchet MS", sans-serif';
        ctx.fillText('SLOW', 0, 22);
      } else {
        ctx.font = '700 30px Fredoka, "Trebuchet MS", sans-serif';
        ctx.fillText('望左', 0, 0);
        ctx.font = '700 15px Fredoka, "Trebuchet MS", sans-serif';
        ctx.fillText('LOOK LEFT', 0, 22);
      }
      ctx.restore();
      break;
    }
    case 'sign': {
      const flick = 0.72 + 0.28 * Math.sin(t * 9.3 + p.seed) * Math.sin(t * 3.1 + p.seed * 2.7);
      // ground pool + back glow (sprite, never shadowBlur)
      ctx.save();
      ctx.globalAlpha = 0.34 * flick;
      ctx.drawImage(glowSprite(p.c), -74, -100, 148, 124);
      ctx.globalAlpha = 0.12 * flick;
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.ellipse(0, 10, 62, 24, 0, 0, TAU); ctx.fill();
      ctx.restore();
      shadow(ctx, 0, 12, 26, 0.32);
      // poles
      ctx.strokeStyle = '#2a2438'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 10); ctx.lineTo(-20, -34); ctx.moveTo(20, 10); ctx.lineTo(20, -34); ctx.stroke();
      // board
      ctx.fillStyle = '#221a38';
      ctx.beginPath(); ctx.roundRect(-38, -78, 76, 48, 9); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      // neon tube border + characters (3-layer stroke, no blur)
      neonTube(ctx, p.c, 2.4, () => { ctx.beginPath(); ctx.roundRect(-32, -72, 64, 36, 6); });
      ctx.save();
      ctx.globalAlpha = 0.75 + 0.25 * flick;
      ctx.font = '700 22px Fredoka, "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fdf6e3';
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

/* ============================================================
   PLAYER — 紅白藍 tote-cape Verlet cloth + cartoon body
   ============================================================ */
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
  ctx.fillStyle = 'rgba(10,255,216,0.28)';
  ctx.beginPath(); ctx.roundRect(-11.5, -5.8, 23, 11.6, 5.5); ctx.fill();
  ctx.fillStyle = '#0affd8';
  ctx.beginPath(); ctx.roundRect(-8.5, -3.4, 17, 6.8, 3.4); ctx.fill();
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

/* ============================================================
   PICKUPS
   ============================================================ */
const pickupSprites = new Map();
/* Tight per-kind sprite bounds so coins/jade/buns do not blit oversized
   transparent 96×96 quads (cuts pickup overdraw by ~5-7×). */
const PICKUP_SPRITE_SIZES = {
  coin: 32, jade: 34, bun: 38, xiaolongbao: 44, magnet: 34,
  shield: 56, refresh: 56, chest: 96,
};
const PICKUP_SPRITE_DEFAULT = 48;

function pickupSprite(kind) {
  let sprite = pickupSprites.get(kind);
  if (sprite) return sprite;
  const sz = PICKUP_SPRITE_SIZES[kind] || PICKUP_SPRITE_DEFAULT;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = sz * 2;
  sprite._sz = sz;
  const spriteCtx = sprite.getContext('2d');
  spriteCtx.scale(2, 2);
  drawPickup(spriteCtx, { kind, x: sz / 2, y: sz / 2, seed: 0, magnet: false, vx: 0, vy: 0, val: 1 }, 0, true);
  pickupSprites.set(kind, sprite);
  return sprite;
}

export function drawPickup(ctx, pk, t, renderSprite = false) {
  const bob = Math.sin(t * 4 + pk.seed) * 3;
  ctx.save(); ctx.translate(pk.x, pk.y + bob);
  // magnet streak — motion trail opposite travel while being pulled in
  if (!renderSprite && pk.magnet) {
    const sp = Math.hypot(pk.vx, pk.vy);
    if (sp > 80) {
      ctx.save(); ctx.rotate(Math.atan2(pk.vy, pk.vx));
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = pk.kind === 'jade' ? '#7dffb8' : pk.kind === 'shield' ? '#8ff7ff' : '#ffe9a0';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-11 - Math.min(40, sp * 0.024), 0); ctx.stroke();
      ctx.restore();
    }
  }
  if (!renderSprite) {
    if (pk.kind === 'coin') ctx.scale(Math.max(0.25, Math.abs(Math.cos(t * 5 + pk.seed))), 1);
    else if (pk.kind === 'jade') ctx.rotate(Math.sin(t * 3 + pk.seed) * 0.2);
    else if (pk.kind === 'shield') {
      const pulse = 1 + Math.sin(t * 5 + pk.seed) * 0.06;
      ctx.scale(pulse, pulse);
    } else if (pk.kind === 'magnet') ctx.rotate(Math.sin(t * 3 + pk.seed) * 0.25);
    else if (pk.kind === 'chest') ctx.translate(0, -Math.abs(Math.sin(t * 5 + pk.seed)) * 6);
    else if (pk.kind === 'refresh') {
      const pulse = 1 + Math.sin(t * 6 + pk.seed) * 0.07;
      ctx.rotate(t * 1.9 + pk.seed);
      ctx.scale(pulse, pulse);
    }
    const sp = pickupSprite(pk.kind);
    const sz = sp._sz || PICKUP_SPRITE_SIZES[pk.kind] || PICKUP_SPRITE_DEFAULT;
    ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
    return;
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
    case 'shield': {
      drawShadow(ctx, 0, 11 - bob, 10, 0.3);
      const pulse = 1 + Math.sin(t * 5 + pk.seed) * 0.06;
      ctx.scale(pulse, pulse);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      glow.addColorStop(0, 'rgba(0,229,255,0.48)');
      glow.addColorStop(1, 'rgba(0,229,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.bezierCurveTo(-5, -10, -9, -10, -10, -9);
      ctx.bezierCurveTo(-10, 2, -5, 9, 0, 12);
      ctx.bezierCurveTo(5, 9, 10, 2, 10, -9);
      ctx.bezierCurveTo(9, -10, 5, -10, 0, -13);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-1, 3); ctx.lineTo(5, -4); ctx.stroke();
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
      ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.moveTo(-8, 0); ctx.lineTo(-8, 8); ctx.moveTo(8, 0); ctx.lineTo(8, 8); ctx.stroke();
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

/* ============================================================
   ARENA HAZARD BORDER
   ============================================================ */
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
  const S = 34, RANGE = 470;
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

/* ============================================================
   PUBLIC SURFACE
   ============================================================ */
export const R = {
  initGround() {
    buildGround();
    // Fredoka may not be loaded at first boot — rebuild the bake once the
    // webfont settles so baked signage renders in the right face. The seeded
    // RNG keeps the city layout identical across the rebuild.
    if (typeof document !== 'undefined' && document.fonts && document.fonts.status !== 'loaded' && document.fonts.ready) {
      document.fonts.ready.then(() => { if (groundCv) buildGround(); });
    }
  },
  pattern(ctx) {
    if (!groundCv) buildGround();
    if (!groundPat) groundPat = ctx.createPattern(groundCv, 'repeat');
    return groundPat;
  },
  drawGround(ctx, G, camX, camY, vw, vh) {
    if (!groundCv) buildGround();
    // single clipped blit of the camera rect (pad covers camera shake)
    const pad = 44;
    const sx = Math.max(-M, camX - pad);
    const sy = Math.max(-M, camY - pad);
    const sw = Math.min(AW + M, camX + vw + pad) - sx;
    const sh = Math.min(AH + M, camY + vh + pad) - sy;
    // single clipped blit of the camera rect (pad covers camera shake;
    // +M converts world coords to ground-canvas coords — the bake is
    // painted under translate(M, M))
    if (sw > 0 && sh > 0) ctx.drawImage(groundCv, sx + M, sy + M, sw, sh, sx, sy, sw, sh);
    // live neon flicker (performance clock — flickers even while paused/menu)
    const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    drawNeonFlicker(ctx, t, camX - 120, camY - 120, camX + vw + 120, camY + vh + 120);
    // proximity hazard tape
    drawHazardEdges(ctx, G, camX, camY, vw, vh);
  },
  drawProps, drawProp, drawShadow, drawPickup, drawPlayer, drawCloth, makeCloth, updateCloth, genProps,
};

export default R;
