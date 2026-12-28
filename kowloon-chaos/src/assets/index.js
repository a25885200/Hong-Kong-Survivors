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

/* Body dispatcher. ctx MUST already be translated to (e.x, e.y).
   Telegraphs and sweep smears ride inside each module's draw so
   they stay 1:1 with the collision geometry the update code
   publishes as e.atkDbg. Twin clone shades (e.cloneOf) render the
   parent super-boss asset under the violet flicker. */
export function drawEntityBody(ctx, e, t, flash) {
  if (e.cloneOf) { drawClone(ctx, e, t, flash); return; }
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
