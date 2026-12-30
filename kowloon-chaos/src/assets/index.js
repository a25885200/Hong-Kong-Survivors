/* ============================================================
   ASSETS — unified art registry for the Kowloon Chaos entity
   library. Every enemy / boss / super boss / minion body lives
   in its own module under assets/enemies/* and assets/bosses/*
   and exports a pure, stateless

       draw(ctx, e, t, flash, H)   // ctx pre-translated to (e.x, e.y)

   plus meta { type, name, en, col, designR } and designR where
   the entity scales by e.bs. This registry is the ONE dispatch
   table the game wires through:

   · enemies.js  E.drawEnemy    → drawEntityBody() + the boss rim,
     repeat-palette wash and the status-ailment badges (burn,
     poison, curse, slow, bleed, stun, fear) stay in enemies.js
     so every entity keeps them for free.
   · enemies.js  E.drawMinion   → drawMinion() (jiangshi world-space)
   · superboss.js SB.drawGunman / SB.drawClone / SB.drawSuperBody
     → thin wrappers over the registry (clone shades render the
     parent super-boss asset under the violet flicker).

   Import graph stays acyclic: assets/* import only art-helpers
   and engine.js — never enemies.js / superboss.js.
   ============================================================ */
import { TAU } from '../engine.js';
import H from './art-helpers.js';

/* ---------------- standard enemies ---------------- */
import lantern from './enemies/lantern.js';
import cooker from './enemies/cooker.js';
import golem from './enemies/golem.js';
import scaffold from './enemies/scaffold.js';
import spirit from './enemies/spirit.js';
import gangster from './enemies/gangster.js';
import teslun from './enemies/teslun.js';
import shirtman from './enemies/shirtman.js';
import boar from './enemies/boar.js';
import jiangshi from './enemies/jiangshi.js';
import gunman from './enemies/gunman.js';

/* ---------------- milestone bosses ---------------- */
import bossvan from './bosses/bossvan.js';
import bossdimsum from './bosses/bossdimsum.js';
import bossho from './bosses/bossho.js';
import bossnana from './bosses/bossnana.js';
import bossjacky from './bosses/bossjacky.js';

/* ---------------- HK super bosses ---------------- */
import sptyphoon from './bosses/sptyphoon.js';
import spthief from './bosses/spthief.js';
import spcheung from './bosses/spcheung.js';
import spnam from './bosses/spnam.js';

/* ---------------- registry ---------------- */
const REG = Object.create(null);

for (const mod of [
  lantern, cooker, golem, scaffold, spirit, gangster, teslun, shirtman, boar, jiangshi, gunman,
  bossvan, bossdimsum, bossho, bossnana, bossjacky,
  sptyphoon, spthief, spcheung, spnam,
]) {
  REG[mod.meta.type] = {
    draw: mod.draw,
    designR: mod.meta.designR || null,
    meta: mod.meta,
    drawMinion: typeof mod.drawMinion === 'function' ? mod.drawMinion : null,
  };
}

/* Registry lookup — type → { draw, designR, meta, drawMinion }. */
export function getAsset(type) { return REG[type] || null; }

/* ============================================================
   ENEMY SPRITE CACHE — pre-bakes regular horde enemies into
   offscreen canvases (normal + flash frames, facing variants for
   directional foes) so late-game crowds of 700 enemies blit via
   a single drawImage instead of 15,000+ gradient/clip/path ops
   per frame. Telegraphs/attacks (e.phase !== 'move'), bosses,
   super bosses, and clones always draw live for 1:1 parity.
   ============================================================ */
const SPRITE_SCALE = 1.5; // crisp retina-safe supersample without huge RAM
const CACHE_SPEC = {
  lantern:  { r: 14, box: 72,  frames: 4, bob: 2.0 },
  cooker:   { r: 16, box: 76,  frames: 3, bob: 3.0 },
  golem:    { r: 30, box: 136, frames: 1, angles: 8,  bob: 1.5 },
  scaffold: { r: 44, box: 152, frames: 2, bob: 2.0 },
  spirit:   { r: 26, box: 108, frames: 2, variants: 2, bob: 3.5 },
  gangster: { r: 18, box: 92,  frames: 2, flip: true, bob: 1.8 },
  teslun:   { r: 34, box: 124, frames: 1, angles: 12 },
  shirtman: { r: 17, box: 96,  frames: 2, flip: true, bob: 2.0 },
  boar:     { r: 24, box: 104, frames: 2, flip: true, bob: 1.5 },
};
const enemySpriteCache = new Map();
let spriteCacheOk = null;

function canBakeSprites() {
  if (spriteCacheOk !== null) return spriteCacheOk;
  try {
    if (typeof document === 'undefined' || !document.createElement) { spriteCacheOk = false; return false; }
    const cv = document.createElement('canvas');
    cv.width = cv.height = 4;
    const c = cv.getContext && cv.getContext('2d');
    spriteCacheOk = !!(c && typeof c.drawImage === 'function' && typeof c.scale === 'function');
  } catch { spriteCacheOk = false; }
  return spriteCacheOk;
}

function getEnemySprite(type, variant, frameIdx, flash) {
  const spec = CACHE_SPEC[type];
  if (!spec || !canBakeSprites()) return null;
  const key = type + '|' + variant + '|' + frameIdx + '|' + (flash ? 1 : 0);
  let cv = enemySpriteCache.get(key);
  if (cv) return cv;
  const mod = REG[type];
  if (!mod) return null;
  const box = spec.box;
  cv = document.createElement('canvas');
  cv.width = cv.height = Math.round(box * SPRITE_SCALE);
  const sctx = cv.getContext('2d');
  if (!sctx) { spriteCacheOk = false; return null; }
  sctx.scale(SPRITE_SCALE, SPRITE_SCALE);
  sctx.translate(box / 2, box / 2);
  let facing = 0;
  if (spec.angles) facing = (variant / spec.angles) * TAU;
  else if (spec.flip) facing = variant ? Math.PI : 0;
  const seed = type === 'spirit' ? (variant ? 80 : 10) : 12.34;
  const sampleT = spec.frames > 1 ? (frameIdx / spec.frames) * 1.4 : 0.2;
  const dummy = {
    type, x: 0, y: 0, r: spec.r, bs: 1, facing, aim: facing,
    phase: 'move', phT: 1, seed, hopT: spec.frames > 1 ? (frameIdx / spec.frames) * Math.PI : 0.8,
    flash: flash ? 0.06 : 0, z: 0, elite: false, boss: false, brute: type === 'scaffold' || type === 'boar',
  };
  mod.draw(sctx, dummy, sampleT, flash, H);
  enemySpriteCache.set(key, cv);
  return cv;
}

/* Fast telegraph overlays painted on top of/under cached sprites so
   spirit/teslun/boar keep 1:1 visual-to-hitbox parity without falling
   back to heavy gradient/clip/strokeText body redraws. */
function drawSpiritTeleOverlay(ctx, e, t) {
  const c1 = e.seed > 50 ? '#ff2a85' : '#00e5ff';
  const k = e.phase === 'tele' ? Math.min(1, Math.max(0, 1 - e.phT / 1.3)) : 0;
  ctx.save();
  ctx.translate(0, -10);
  ctx.rotate(e.aim);
  if (e.phase === 'tele') {
    const a = (0.32 + 0.25 * Math.sin(t * 22)) * (0.4 + 0.6 * k);
    ctx.globalAlpha = a;
    ctx.strokeStyle = c1; ctx.lineWidth = 2 + k * 2.5;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(560, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(560, 0); ctx.stroke();
    ctx.globalAlpha = 0.35;
    const or = 4 + k * 5;
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.arc(16, 0, or * 2.2, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(16, 0, or * 0.6, 0, TAU); ctx.fill();
  } else {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.arc(16, 0, 16, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(16, 0, 6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* Body dispatcher. ctx MUST already be translated to (e.x, e.y).
   Telegraphs and sweep smears ride inside each module's draw so
   they stay 1:1 with the collision geometry the update code
   publishes as e.atkDbg. Twin clone shades (e.cloneOf) render the
   parent super-boss asset under the violet flicker. */
export function drawEntityBody(ctx, e, t, flash) {
  if (e.cloneOf) { drawClone(ctx, e, t, flash); return; }
  const spec = CACHE_SPEC[e.type];
  const ph = e.phase || 'move';
  const cacheablePhase = ph === 'move' || ph === 'rec'
    || (e.type === 'spirit' && (ph === 'tele' || ph === 'fire'))
    || (e.type === 'teslun' && (ph === 'tele' || ph === 'run'))
    || (e.type === 'boar' && (ph === 'tele' || ph === 'charge'));
  if (spec && !e.boss && cacheablePhase && canBakeSprites()) {
    const dirAng = ((e.type === 'teslun' || e.type === 'boar') && (ph === 'tele' || ph === 'run' || ph === 'charge')) ? e.aim : e.facing;
    let variant = 0;
    if (spec.angles) variant = ((Math.round(dirAng * (spec.angles / TAU)) % spec.angles) + spec.angles) % spec.angles;
    else if (spec.flip) variant = Math.cos(dirAng) < 0 ? 1 : 0;
    else if (spec.variants === 2) variant = e.seed > 50 ? 1 : 0;
    const fIdx = flash ? 0 : (spec.frames > 1 ? Math.floor((t * 3 + e.seed) % spec.frames) : 0);
    const sp = getEnemySprite(e.type, variant, fIdx, flash);
    if (sp) {
      if (e.type === 'spirit' && ph === 'tele') drawSpiritTeleOverlay(ctx, e, t);
      else if (e.type === 'teslun' && ph === 'tele') H.drawChargeLane(ctx, e, 700, 30, t);
      else if (e.type === 'boar' && ph === 'tele') H.drawChargeLane(ctx, e, 680, 36, t);
      const box = spec.box;
      const scale = e.r / spec.r;
      const half = (box * scale) / 2;
      const dy = spec.bob ? Math.sin(t * 5 + e.seed * 7) * spec.bob : 0;
      ctx.drawImage(sp, -half, -half + dy, half * 2, half * 2);
      if (e.type === 'spirit' && ph === 'fire') drawSpiritTeleOverlay(ctx, e, t);
      return;
    }
  }
  const a = REG[e.type];
  if (!a) return;
  a.draw(ctx, e, t, flash, H);
}

/* Super-body dispatcher — identical routing kept as its own entry
   point so superboss.js call sites read naturally. */
export function drawSuperBody(ctx, e, t, flash) {
  drawEntityBody(ctx, e, t, flash);
}

/* jiangshi minion — world-space pass from main.js (m carries its
   own x/y). Falls back to the entity-local draw when a module
   ships without drawMinion. */
export function drawMinion(ctx, m, t) {
  const j = REG.jiangshi;
  if (!j) return;
  if (j.drawMinion) { j.drawMinion(ctx, m, t); return; }
  ctx.save();
  ctx.translate(m.x, m.y);
  j.draw(ctx, m, t, m.flash > 0, H);
  ctx.restore();
}

/* Twin clone shade — the parent super-boss asset rendered under a
   violet flicker (e.cloneOf picks the parent, e.bs is pre-scaled
   to e.r / 40 by spawnClones). */
export function drawClone(ctx, e, t, flash) {
  const parent = REG[e.cloneOf] || REG.spthief;
  ctx.save();
  ctx.globalAlpha = 0.52 + 0.1 * Math.sin(t * 9 + e.seed * 3);
  if (parent) parent.draw(ctx, e, t, flash, H);
  ctx.globalAlpha = 0.2 + 0.08 * Math.sin(t * 13 + e.seed * 2);
  ctx.fillStyle = '#b388ff';
  ctx.beginPath(); ctx.arc(0, 0, e.r + 2, 0, TAU); ctx.fill();
  ctx.restore();
}

/* getaway gunman — thin wrapper kept for the SB.drawGunman API. */
export function drawGunman(ctx, e, t, flash) {
  const g = REG.gunman;
  if (g) g.draw(ctx, e, t, flash, H);
}

export default { REG, getAsset, drawEntityBody, drawSuperBody, drawMinion, drawClone, drawGunman, H };
