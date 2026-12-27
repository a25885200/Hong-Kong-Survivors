/* ============================================================
   SUPERBOSS — the four HK legend Super Bosses, the ordered boss
   rotation's escalation tier, the repeat-boss evolution system and
   the shared super-hazard stage (G.shaz).

   STRUCTURE
   ---------
   · SUPER_DEFS / SUPER_META — stat & identity tables for the four
     legends: 10 號波 (Hurricane Signal No. 10), 賊王 葉繼歡 (King of
     Thieves), 誠哥李+x (Superman Li Ka-shing) and 陳浩南 銅鑼灣揸Fit人
     (Causeway Bay Boss). enemies.js spawnEnemy() reads SUPER_DEFS as
     a fallback DEFS table and scales HP / damage / speed through
     CFG.enemy.superBoss* multipliers.
   · HAZARD STAGE (G.shaz) — one pooled record per telegraphed zone,
     lane, ring or trap. Every hazard publishes its geometry in the
     SAME fields its renderer draws and its collision resolves, so a
     falling scaffold pole, a market shockwave, a fire lane or a rent
     deed can never bite off-frame (the F3 overlay paints them all).
   · REPEAT EVOLUTION — normal bosses that return in a later cycle get
     a hue/palette shift + 1-2 random elite modifiers (turbo / split /
     meteor / vamp / gravity / clone), shown beneath the Boss Health
     Bar by the HUD.
   · SKILL LABELS — each signature skill stamps e.skillLabel so the
     boss overlay flashes the authentic 中文 callout above the crown.

   Visual-to-hitbox contract: identical to the sprint bosses — every
   updateX draws/telegraphs from the same angles, radii and phase
   values its damage check reads, and e.atkDbg publishes the live
   geometry for the F3 debug overlay.
   ============================================================ */
import { TAU, clamp, lerp, rand, randi, pick, dist, dist2, angDiff, getViewBounds, inView } from './engine.js';
import { CFG } from './config.js';
import { Particles } from './particles.js';
import W from './weapons.js';
import A from './audio.js';
import E from './enemies.js';

const INK = '#120d1d';

/* ---------------- super boss identity & stats ----------------
   designR — the design-time collision radii the body art was drawn
   against; spawnEnemy stores e.bs = r / designR so visuals, telegraphs
   and hitboxes share ONE scale source (same doctrine as the sprint
   bosses' BOSS_DESIGN_R). intro — the entrance SFX signature layered
   under the shared super-roar. */
export const SUPER_DEFS = {
  sptyphoon: { r: 62, hp: 2600, spd: 84,  dmg: 34, xp: 950,  kb: 10, brute: true, boss: true, superBoss: true, designR: 44, intro: 'tyrewind' },
  spthief:   { r: 56, hp: 2800, spd: 148, dmg: 40, xp: 1050, kb: 10, brute: true, boss: true, superBoss: true, designR: 40, intro: 'akshot' },
  spcheung:  { r: 58, hp: 3000, spd: 78,  dmg: 38, xp: 1150, kb: 10, brute: true, boss: true, superBoss: true, designR: 42, intro: 'tickup' },
  spnam:     { r: 56, hp: 3200, spd: 122, dmg: 46, xp: 1300, kb: 10, brute: true, boss: true, superBoss: true, designR: 40, intro: 'kniseraise' },
};

export const SUPER_META = {
  sptyphoon: { name: '10 號波', en: 'HURRICANE SIGNAL NO. 10', col: '#37c8ff', rgb: '55,200,255' },
  spthief:   { name: '賊王 葉繼歡', en: 'KING OF THIEVES', col: '#ffc400', rgb: '255,196,0' },
  spcheung:  { name: '誠哥李+x', en: 'SUPERMAN LI KA-SHING', col: '#00e676', rgb: '0,230,118' },
  spnam:     { name: '陳浩南 銅鑼灣揸Fit人', en: 'CAUSEWAY BAY BOSS', col: '#ff2a85', rgb: '255,42,133' },
};

/* Ring placement around the player — mirrors enemies.js ringPos for
   summons that need a custom angle / radius (pincer waves, gunmen). */
function ringAt(G, ang, radius) {
  const R0 = radius !== undefined ? radius : Math.max(G.vw, G.vh) * 0.5 + 130;
  return {
    x: clamp(G.player.x + Math.cos(ang) * R0, 60, 3540),
    y: clamp(G.player.y + Math.sin(ang) * R0, 60, 2640),
  };
}

/* ---------------- super hazard stage (G.shaz) ----------------
   ONE record per telegraphed zone / lane / ring / trap. Cap + oldest
   eviction keeps the stage bounded during multi-skill bullet-hell
   overlaps; every kind resolves damage from the exact fields its
   draw pass paints. */
const SHAZ_CAP = 150;

export function hazard(G, hz) {
  hz.t = 0;
  if (!G.shaz) G.shaz = [];
  if (G.shaz.length >= SHAZ_CAP) {
    let idx = -1, oldest = -1;
    for (let i = 0; i < G.shaz.length; i++) {
      if (G.shaz[i].t > oldest) { oldest = G.shaz[i].t; idx = i; }
    }
    if (idx < 0) return null;
    G.shaz.splice(idx, 1);
  }
  G.shaz.push(hz);
  return hz;
}

/* ---------------- shared hit helpers ---------------- */
/* Circle burst — one-shot ring damage with optional knockback. */
function hurtAt(G, x, y, r, dmg, kb = 0) {
  const p = G.player;
  if (p.dashT > 0 || p.iframe > 0) return false;
  if (dist(p.x, p.y, x, y) < r + p.r) {
    G.hurt(dmg, true);
    if (kb > 0) {
      const a = Math.atan2(p.y - y, p.x - x);
      p.vx += Math.cos(a) * kb; p.vy += Math.sin(a) * kb;
    }
    return true;
  }
  return false;
}

/* Lane band — origin (x, y), direction ang, length len, width w.
   The player is struck once per caller gate (tick flags). */
function hurtBand(G, hz, dmg, kb = 0) {
  const p = G.player;
  if (p.dashT > 0 || p.iframe > 0) return false;
  const dx = p.x - hz.x, dy = p.y - hz.y;
  const ca = Math.cos(hz.ang), sa = Math.sin(hz.ang);
  const along = dx * ca + dy * sa;
  const perp = Math.abs(-dx * sa + dy * ca);
  if (along > -p.r && along < hz.len + p.r && perp < hz.w / 2 + p.r * 0.8) {
    G.hurt(dmg, true);
    if (kb > 0) { p.vx += ca * kb; p.vy += sa * kb; }
    return true;
  }
  return false;
}

/* Swept angular band (mirror of the sprint bosses' enemySweepBand) —
   used by 陳浩南's dash-slashes: the drawn crescent arc IS the hitbox. */
function sweepBand(G, x, y, rO, lo, hi, dmg, kb) {
  const p = G.player;
  if (p.dashT > 0 || p.iframe > 0) return false;
  const dx = p.x - x, dy = p.y - y;
  const dd = Math.hypot(dx, dy);
  if (dd - p.r > rO) return false;
  const ea = Math.atan2(dy, dx);
  const aw = Math.asin(Math.min(1, p.r / Math.max(dd, 1)));
  const mid = (lo + hi) / 2, half = (hi - lo) / 2 + 0.03;
  if (Math.abs(angDiff(mid, ea)) <= half + aw) {
    G.hurt(dmg, true);
    if (kb > 0) {
      p.vx += Math.cos(ea) * kb; p.vy += Math.sin(ea) * kb;
    }
    Particles.sparks(p.x, p.y - 6, '#dfe6ee', 4, 220);
    return true;
  }
  return false;
}

/* ---------------- hazard simulation ---------------- */
export function updateHazards(G, dt) {
  const list = G.shaz;
  if (!list || !list.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const hz = list[i];
    hz.t += dt;
    if (hz.dead || hz.t >= hz.life) { list.splice(i, 1); continue; }
    switch (hz.kind) {
      case 'field': updField(G, hz, dt); break;
      case 'scaffold': updScaffold(G, hz, dt); break;
      case 'firelane': updFirelane(G, hz, dt); break;
      case 'ember': updEmber(G, hz, dt); break;
      case 'candle': updCandle(G, hz, dt); break;
      case 'ringz': updRingz(G, hz, dt); break;
      case 'block': updBlock(G, hz, dt); break;
      case 'deed': updDeed(G, hz, dt); break;
      case 'cashbag': updCashbag(G, hz, dt); break;
      case 'smoke': updSmoke(G, hz, dt); break;
      default: break; // 'lane' — pure telegraph paint, no logic
    }
  }
}

/* 李氏力場 — directional wind barrier: shoves the player along the
   gale vector and CURVES every round crossing the dome (player shots
   bend off their line, boss volleys ride the wind). */
function updField(G, hz, dt) {
  const p = G.player;
  const ramp = clamp(hz.t / 0.5, 0, 1);
  if (dist(p.x, p.y, hz.x, hz.y) < hz.r) {
    const sp = 640 * ramp;
    p.x += Math.cos(hz.dir) * sp * dt;
    p.y += Math.sin(hz.dir) * sp * dt;
    p.vx += Math.cos(hz.dir) * sp * dt * 1.6;
    p.vy += Math.sin(hz.dir) * sp * dt * 1.6;
  }
  // bend rounds through the dome toward the wind vector
  for (const pr of W.projectiles()) {
    if (!pr.alive || pr.kind === 'grenade' || pr.kind === 'tag') continue;
    if (dist2(pr.x, pr.y, hz.x, hz.y) > hz.r * hz.r) continue;
    const sp = Math.hypot(pr.vx, pr.vy);
    if (sp < 1) continue;
    const cur = Math.atan2(pr.vy, pr.vx);
    const na = cur + clamp(angDiff(cur, hz.dir), -2.6 * dt, 2.6 * dt);
    pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
  }
}

/* 吹冧棚架 — telegraph lanes → bamboo poles crash down in sequence
   (each landing frame resolves a burst circle + shockwave) → green
   netting bundles remain as physical barriers that shove and slow. */
function updScaffold(G, hz, dt) {
  const p = G.player;
  const ca = Math.cos(hz.ang), sa = Math.sin(hz.ang);
  if (hz.state === 'tele') {
    if (hz.t >= 0.5) { hz.state = 'fall'; hz.landed = 0; }
    return;
  }
  if (hz.state === 'fall') {
    let all = true;
    for (const po of hz.poles) {
      if (po.done) { po.landT += dt; continue; }
      all = false;
      po.ft -= dt;
      if (po.ft <= 0) {
        po.done = true; po.landT = 0;
        hz.landed++;
        const px = hz.x + ca * po.o, py = hz.y + sa * po.o;
        hurtAt(G, px, py, 48, hz.dmg, 430);
        Particles.ring(px, py, '#c9a06a', 64, 6);
        Particles.dust(px, py, 5);
        Particles.crack(px, py, rand(10), 44);
        A.sfx('scaffoldfall');
      }
    }
    if (all) { hz.state = 'net'; hz.netStart = hz.t; }
    return;
  }
  // net phase — barrier bundles shove the player out + drag speed
  for (const po of hz.poles) {
    const px = hz.x + ca * po.o, py = hz.y + sa * po.o;
    const dd = dist(p.x, p.y, px, py);
    if (dd < 50 + p.r) {
      const a = Math.atan2(p.y - py, p.x - px);
      p.x = px + Math.cos(a) * (50 + p.r);
      p.y = py + Math.sin(a) * (50 + p.r);
      p.vx *= 0.82; p.vy *= 0.82;
    }
  }
}

/* 火燒銅鑼灣 / market fire — telegraph → directional ignite → burn:
   band ticks while the player stands in the lane, dropping lingering
   flame patches (ember hazards) along the burn line. */
function updFirelane(G, hz, dt) {
  if (hz.state === 'tele') {
    if (hz.t >= hz.igniteAt) { hz.state = 'ignite'; hz.igT = 0; A.sfx('flamejet'); }
    return;
  }
  if (hz.state === 'ignite') {
    hz.igT += dt;
    if (hz.igT >= 0.45) { hz.state = 'burn'; hz.burnT = hz.burnDur; hz.tickT = 0; hz.patchT = 0; }
    return;
  }
  hz.burnT -= dt;
  hz.tickT -= dt; hz.patchT -= dt;
  if (hz.tickT <= 0) {
    hz.tickT = 0.5;
    hurtBand(G, hz, hz.dmg);
  }
  if (hz.patchT <= 0 && hz.burnT > 0.4) {
    hz.patchT = 0.42;
    const o = rand(60, hz.len - 40);
    hazard(G, {
      kind: 'ember', x: hz.x + Math.cos(hz.ang) * o, y: hz.y + Math.sin(hz.ang) * o,
      r: 30, t: 0, life: 2.2, tickT: 0, dmg: hz.dmg * 0.4,
    });
  }
}

/* Lingering flame patch — meteor trail / fire residue tick damage. */
function updEmber(G, hz, dt) {
  hz.tickT -= dt;
  if (hz.tickT <= 0) {
    hz.tickT = 0.45;
    hurtAt(G, hz.x, hz.y, hz.r, hz.dmg);
  }
}

/* 做大個市 candlestick — telegraph outline → rise (strike frame) →
   hold → slam crash (second strike frame). Both strikes resolve at
   the footprint circle the pillar is drawn on. */
function updCandle(G, hz, dt) {
  hz.phT -= dt;
  if (hz.phT > 0) return;
  if (hz.ph === 0) { hz.ph = 1; hz.phT = 0.26; return; }
  if (hz.ph === 1) {
    hz.ph = 2; hz.phT = 0.44;
    if (!hz.hitR) { hz.hitR = true; hurtAt(G, hz.x, hz.y, hz.r + 4, hz.dmg, 260); }
    return;
  }
  if (hz.ph === 2) { hz.ph = 3; hz.phT = 0.26; return; }
  // slam frame
  if (!hz.hitS) {
    hz.hitS = true;
    hurtAt(G, hz.x, hz.y, hz.r + 4, hz.dmg, 300);
    Particles.ring(hz.x, hz.y, hz.side === 'down' ? '#ff1744' : '#00e676', hz.r + 26, 6);
    Particles.dust(hz.x, hz.y, 4);
  }
}

/* Expanding shockwave ring — bargain waves, typhoon gale blasts and
   the triad dragon pulse all ride this: the wavefront band (±26px)
   strikes once as it crosses the player. */
function updRingz(G, hz, dt) {
  hz.r += hz.spd * dt;
  if (hz.hit) return;
  const p = G.player;
  const pd = dist(p.x, p.y, hz.x, hz.y);
  if (pd < hz.r + 26 + p.r && pd > hz.r - 26 - p.r && p.dashT <= 0 && p.iframe <= 0) {
    hz.hit = true;
    G.hurt(hz.dmg, true);
    if (hz.kb > 0) {
      const a = Math.atan2(p.y - hz.y, p.x - hz.x);
      p.vx += Math.cos(a) * hz.kb; p.vy += Math.sin(a) * hz.kb;
    }
  }
}

/* 長和新樓花 screen-wall block — blueprint → materialize → solid
   (pushes the player out along the shallowest axis) → detonation. */
function updBlock(G, hz, dt) {
  if (hz.state === 'tele') {
    if (hz.t >= 0.85) { hz.state = 'rise'; hz.riseT = 0; A.sfx('blueprint'); }
    return;
  }
  if (hz.state === 'rise') {
    hz.riseT += dt;
    if (hz.riseT >= 0.45) hz.state = 'solid';
    return;
  }
  if (hz.state === 'solid') {
    const p = G.player;
    const dx = p.x - hz.x, dy = p.y - hz.y;
    const ox = hz.w / 2 + p.r - Math.abs(dx);
    const oy = hz.h / 2 + p.r - Math.abs(dy);
    if (ox > 0 && oy > 0) {
      if (ox < oy) p.x += (dx >= 0 ? ox : -ox);
      else p.y += (dy >= 0 ? oy : -oy);
    }
    if (hz.t >= 4.5) {
      hz.state = 'boom'; hz.boomT = 0;
      A.sfx('detonate');
      G.cam.addShake(9);
      Particles.ring(hz.x, hz.y, '#00e5ff', 118, 9);
      Particles.ring(hz.x, hz.y, '#ffc400', 80, 6);
      Particles.smoke(hz.x, hz.y, 6);
      hurtAt(G, hz.x, hz.y, 118, hz.dmg, 520);
    }
    return;
  }
  // boom tail — brief debris window before the record expires
  hz.boomT += dt;
}

/* 收租陷阱 land deed — expands toward r1; standing inside accrues
   rapid rent ticks (golden drain) until the player escapes. */
function updDeed(G, hz, dt) {
  const k = clamp(hz.t / hz.life, 0, 1);
  hz.r = lerp(hz.r0, hz.r1, k * k * (3 - 2 * k)); // smoothstep expansion
  hz.tickT -= dt;
  if (hz.tickT <= 0) {
    hz.tickT = 0.5;
    const p = G.player;
    if (dist(p.x, p.y, hz.x, hz.y) < hz.r + p.r * 0.6) {
      G.hurt(hz.dmg, true);
      Particles.dnum(p.x + rand(-8, 8), p.y - 30, '租', '#ffc400');
      Particles.sparks(hz.x + rand(-hz.r, hz.r) * 0.6, hz.y + rand(-hz.r, hz.r) * 0.6, '#ffd54a', 2, 140);
    }
  }
}

/* 大茶飯護盾 cash-bag trap — proximity arms a ticking blink, then
   detonates in a coin shower blast. */
function updCashbag(G, hz, dt) {
  const p = G.player;
  if (hz.state === 'idle') {
    if (dist(p.x, p.y, hz.x, hz.y) < 95 + p.r) { hz.state = 'arm'; hz.armT = 0.65; A.sfx('cashbag'); }
    return;
  }
  hz.armT -= dt;
  if (hz.armT <= 0) {
    hz.state = 'boom';
    A.sfx('detonate');
    G.cam.addShake(7);
    Particles.ring(hz.x, hz.y, '#ffc400', hz.r, 9);
    Particles.confetti(hz.x, hz.y, 10);
    Particles.smoke(hz.x, hz.y, 4, 'rgba(190,150,60,0.5)');
    hurtAt(G, hz.x, hz.y, hz.r, hz.dmg, 540);
    hz.dead = true;
  }
}

/* Smoke screen — drag the player's velocity while inside (the hazard
   update runs after updatePlayer, so the drag lands next frame). */
function updSmoke(G, hz, dt) {
  const p = G.player;
  if (dist(p.x, p.y, hz.x, hz.y) < hz.r) {
    p.vx *= 0.55; p.vy *= 0.55;
  }
}

/* ---------------- repeat-boss evolution ----------------
   Palette shift + 1-2 random elite modifiers stamped on every normal
   boss that returns in cycle >= 1. The duo passes one shared mod roll
   so both members evolve together. */
export function applyRepeatBoss(G, e, cyc, slot, sharedMods) {
  const BR = CFG.bossRepeat;
  const pal = BR.palettes[(cyc - 1 + slot) % BR.palettes.length];
  e.pal = pal;
  let mods = sharedMods;
  if (!mods) {
    const pool = BR.modifiers.slice();
    const n = randi(BR.modMin, BR.modMax);
    mods = [];
    for (let i = 0; i < n && pool.length; i++) {
      const idx = (Math.random() * pool.length) | 0;
      mods.push(pool.splice(idx, 1)[0]);
    }
  }
  e.mods = mods;
  e.modTurbo = mods.some(m => m.id === 'turbo');
  e.modSplit = mods.some(m => m.id === 'split');
  e.modMeteor = mods.some(m => m.id === 'meteor');
  e.modVamp = mods.some(m => m.id === 'vamp');
  e.modGravity = mods.some(m => m.id === 'gravity');
  e.modClone = mods.some(m => m.id === 'clone');
  if (e.modTurbo) e.spd *= 1.45; // Turbo Movement — the street never sees him walk
  if (e.modClone) {
    // Twin Clone — one shade per late cycle, two from cycle 2 on
    spawnClones(G, e, cyc >= 2 ? 2 : 1);
  }
}

function spawnClones(G, e, n) {
  const baseHp = 1; // clone def HP = 1; the real pool rides hpMul below
  for (let i = 0; i < n; i++) {
    const a = rand(TAU);
    const c = E.spawnEnemy(G, 'bossclone', e.x + Math.cos(a) * 140, e.y + Math.sin(a) * 140, { hpMul: (e.maxHp * 0.22) / baseHp });
    if (!c) continue;
    c.r = e.r * 0.82;
    // pin the pool to exactly 22% of the parent — the spawn ramp would
    // otherwise inflate the shade past its intended share
    c.hp = c.maxHp = e.maxHp * 0.22;
    c.bs = c.r / 40;
    c.cloneOf = e.type;
    c.lifeT = 16;
    c.aim = e.facing;
    c.seed = rand(10);
  }
}

/* 大茶飯護盾 — the thief's heist shield holds while any summoned
   getaway gunman is still standing. */
export function crewShieldOn(e) {
  if (!e.crew || !e.crew.length) return false;
  for (const g of e.crew) if (g.hp > 0) return true;
  return false;
}

/* ---------------- repeat modifier tick ----------------
   Called by enemies.js for every boss carrying e.mods, once per
   frame before its type switch. */
export function modTick(G, e, dt) {
  const p = G.player;
  if (e.modMeteor) {
    e.metT = (e.metT || 0) - dt;
    const moving = Math.hypot(e.vx, e.vy) > 24;
    if (e.metT <= 0 && moving) {
      e.metT = 0.26;
      hazard(G, { kind: 'ember', x: e.x + rand(-10, 10), y: e.y + rand(-6, 6), r: 30, t: 0, life: 2.3, tickT: 0, dmg: e.dmg * 0.16 });
      Particles.sparks(e.x, e.y + 10, '#ff6d1f', 2, 150);
    }
  }
  if (e.modVamp) {
    if (dist(e.x, e.y, p.x, p.y) < 340 && e.hp > 0 && e.hp < e.maxHp) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.014 * dt);
      e.vampT = (e.vampT || 0) - dt;
      if (e.vampT <= 0) {
        e.vampT = 0.85;
        Particles.ring(e.x, e.y, '#bd68ff', e.r + 28, 4);
      }
    }
  }
  if (e.modGravity) {
    const dd = dist(e.x, e.y, p.x, p.y);
    if (dd < 560 && dd > 60) {
      const pull = 150 * (1 - dd / 560) + 42;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      p.x += Math.cos(a) * pull * dt;
      p.y += Math.sin(a) * pull * dt;
    }
  }
}

/* ============================================================
   賊王 getaway gunmen — masked repositioners that keep mid range
   and punch single gold-trimmed AK rounds with a laser-dot wind-up.
   ============================================================ */
export function updateGunman(G, e, dt, d) {
  const p = G.player;
  e.atkCd -= dt; e.phT -= dt;
  switch (e.phase) {
    case 'move': {
      const want = 380;
      const dir = d > want ? 1 : d < want * 0.7 ? -0.7 : 0;
      const strafe = Math.sin(G.time * 2.2 + e.seed * 5) * 0.5;
      e.vx = (Math.cos(e.facing) * dir + Math.cos(e.facing + Math.PI / 2) * strafe) * e.spd;
      e.vy = (Math.sin(e.facing) * dir + Math.sin(e.facing + Math.PI / 2) * strafe) * e.spd;
      if (e.atkCd <= 0 && d < 640) { e.phase = 'aim'; e.phT = 0.5; e.aim = e.facing; }
      break;
    }
    case 'aim': {
      // laser-dot wind-up — the sight line paints the round's exact lane
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 6 * dt;
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y - 10, ang: e.aim, len: 560, w: 8 };
      if (e.phT <= 0) {
        e.phase = 'move'; e.atkCd = rand(1.6, 2.4); e.atkDbg = null;
        const mx = e.x + Math.cos(e.aim) * 26, my = e.y - 10 + Math.sin(e.aim) * 26;
        W.spawnProj({
          kind: 'akround', x: mx, y: my,
          vx: Math.cos(e.aim) * 720, vy: Math.sin(e.aim) * 720,
          dmg: e.dmg * 0.95, life: 1.1, hostile: true,
          rot: e.aim, vrot: 0, r: 6, bounce: 0, z: 0, vz: 0, g: 0, seed: rand(10),
        });
        A.sfx('akshot');
        Particles.sparks(mx, my, '#ffd54a', 2, 190);
      }
      break;
    }
    default: e.phase = 'move'; break;
  }
}

/* ============================================================
   Twin clone shade — chases, spits weak triple rounds, and burns
   out after 16s (dissolving into its small loot).
   ============================================================ */
export function updateClone(G, e, dt, d) {
  const p = G.player;
  e.lifeT -= dt;
  e.atkCd = (e.atkCd || 0) - dt;
  if (e.lifeT <= 0) {
    Particles.smoke(e.x, e.y, 6, 'rgba(179,136,255,0.55)');
    A.sfx('blink');
    e.hp = 0; // burnout — the shared sweep loots it
    return;
  }
  const st = Math.sin(G.time * 3.1 + e.seed * 6) * 0.5;
  e.vx = (Math.cos(e.facing) + Math.cos(e.facing + Math.PI / 2) * st) * e.spd;
  e.vy = (Math.sin(e.facing) + Math.sin(e.facing + Math.PI / 2) * st) * e.spd;
  if (e.atkCd <= 0 && d < 700) {
    e.atkCd = 2.3;
    for (let i = -1; i <= 1; i++) {
      const a = Math.atan2(p.y - e.y, p.x - e.x) + i * 0.16;
      W.spawnProj({
        kind: 'akround', x: e.x + Math.cos(a) * 24, y: e.y - 12 + Math.sin(a) * 24,
        vx: Math.cos(a) * 560, vy: Math.sin(a) * 560,
        dmg: e.dmg * 0.3, life: 1.2, hostile: true,
        rot: a, vrot: 0, r: 6, bounce: 0, z: 0, vz: 0, g: 0, seed: rand(10),
      });
    }
    A.sfx('akshot');
  }
}

/* ---------------- skill label stamp ---------------- */
export function sbSkill(e, cn) {
  e.skillLabel = cn;
  e.skillLabelT = 1.25;
}

/* ============================================================
   SHARED SPAWN HELPERS
   ============================================================ */
/* Single gold-trimmed AK round — the shared projectile of the King
   of Thieves volleys, gunmen and twin-clone shades. */
function akRound(G, x, y, a, spd, dmg, life, bounce = 0) {
  W.spawnProj({
    kind: 'akround', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
    dmg, life, hostile: true, rot: a, vrot: 0, r: 6,
    bounce, z: 0, vz: 0, g: 0, seed: rand(10),
  });
}

/* Fire in the Hole toss — lobbed arc (z/vz/g) with a staggered fuse
   so the six-tin chain detonation reads as one rolling wave. */
function nadeToss(G, e, tx, ty, i) {
  const dd = clamp(dist(e.x, e.y, tx, ty), 140, 820);
  const a = Math.atan2(ty - e.y, tx - e.x);
  const dur = clamp(dd / 520, 0.4, 0.9);
  const fuse = 1.15 + i * 0.24;
  W.spawnProj({
    kind: 'grenade', x: e.x, y: e.y - 16,
    vx: Math.cos(a) * dd / dur, vy: Math.sin(a) * dd / dur,
    dmg: e.dmg * 0.72, life: 4.5, hostile: true,
    rot: rand(TAU), vrot: 6, r: 9, bounce: 0,
    z: 14, vz: 430, g: 1150, blastR: 120, fuse, fuseT: fuse, seed: rand(10),
  });
}

/* 吹冧棚架 lane — six bamboo poles crash down along one bearing in
   sequence, then the green netting bundles remain as barriers. */
function spawnScaffoldLane(G, e, ang) {
  const poles = [];
  for (let i = 0; i < 6; i++) poles.push({ o: 150 + i * 140, ft: 0.34 + i * 0.13, done: false, landT: 0 });
  hazard(G, {
    kind: 'scaffold', x: e.x, y: e.y, ang, len: 1000, w: 52, t: 0, life: 5.8,
    state: 'tele', landed: 0, dmg: e.dmg * 0.62, poles,
  });
}

/* ============================================================
   SUPER DISPATCHER
   ============================================================ */
export function updateSuper(G, e, dt, d) {
  if (e.skillLabelT > 0) e.skillLabelT -= dt;
  switch (e.type) {
    case 'sptyphoon': return updTyphoon(G, e, dt, d);
    case 'spthief': return updThief(G, e, dt, d);
    case 'spcheung': return updCheung(G, e, dt, d);
    case 'spnam': return updNam(G, e, dt, d);
    default: return;
  }
}

/* ============================================================
   10 號波 HURRICANE SIGNAL NO. 10 — the typhoon itself takes form.
   李氏力場 wind dome · 吹冧棚架 scaffold crashes · 狂風暴雨 spiral
   blades · 風眼吸力 pull-in gale ring.
   ============================================================ */
function updTyphoon(G, e, dt, d) {
  const p = G.player;
  const s = e.bs;
  e.phT -= dt; e.tickT -= dt;
  if (e.spinA === undefined) e.spinA = rand(TAU);
  const ph2 = e.hp < e.maxHp * 0.5;
  switch (e.phase) {
    case 'move': {
      const want = 340;
      const dir = d > want ? 1 : d < want * 0.65 ? -0.6 : 0;
      const orb = Math.sin(G.time * 1.7 + e.seed * 6) * 0.6;
      e.vx = (Math.cos(e.facing) * dir + Math.cos(e.facing + Math.PI / 2) * orb) * e.spd;
      e.vy = (Math.sin(e.facing) * dir + Math.sin(e.facing + Math.PI / 2) * orb) * e.spd;
      // rain streaks and street debris caught in the circulation
      if (Math.random() < dt * 18) Particles.fizz(e.x + rand(-e.r, e.r), e.y - e.r * 1.4 + rand(-8, 26), 1);
      if (Math.random() < dt * 6) Particles.smoke(e.x + rand(-e.r, e.r), e.y + rand(-e.r * 0.6, e.r * 0.6), 1, 'rgba(120,170,210,0.4)');
      if (e.phT <= 0) {
        if (d < 780) {
          const r = Math.random();
          e.phase = r < 0.34 ? 'squallTele' : r < 0.56 ? 'fieldTele' : r < 0.8 ? 'scaffTele' : 'eyeTele';
          e.phT = e.phase === 'squallTele' ? 0.65 : e.phase === 'fieldTele' ? 0.8 : e.phase === 'scaffTele' ? 0.95 : 1.5;
          e.aim = e.facing;
          A.sfx('tyrewind');
        } else e.phT = 0.4;
      }
      break;
    }
    case 'squallTele': {
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 150 * s };
      if (e.phT <= 0) {
        e.phase = 'squall'; e.phT = ph2 ? 2.6 : 2.2;
        e.tickT = 0; e.spinA = e.aim;
        sbSkill(e, '狂風暴雨');
        A.sfx('tyrewind');
        e.atkDbg = null;
      }
      break;
    }
    case 'squall': {
      // ACTIVE — spiral wind-blades stream outward, accelerating
      const tot = ph2 ? 2.6 : 2.2;
      const arms = ph2 ? 4 : 2;
      e.vx *= 0.9; e.vy *= 0.9;
      e.spinA += dt * 2.7;
      if (e.tickT <= 0) {
        e.tickT = 0.085;
        for (let i = 0; i < arms; i++) {
          const a = e.spinA + i * TAU / arms;
          W.spawnProj({
            kind: 'windblade', x: e.x + Math.cos(a) * 42 * s, y: e.y + Math.sin(a) * 42 * s,
            vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, vacc: 265,
            dmg: e.dmg * 0.5, life: 2.6, hostile: true, rot: a, vrot: 5.5, r: 13,
            bounce: 0, z: 0, vz: 0, g: 0, seed: rand(10),
          });
        }
      }
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 60 + (1 - e.phT / tot) * 460 };
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.6; e.atkDbg = null; }
      break;
    }
    case 'fieldTele': {
      // 李氏力場 — the dome rises between the signal pole and the prey
      e.vx *= 0.8; e.vy *= 0.8;
      const fa = Math.atan2(p.y - e.y, p.x - e.x);
      const reach = Math.min(d, 430);
      e.fx = e.x + Math.cos(fa) * reach;
      e.fy = e.y + Math.sin(fa) * reach;
      e.atkDbg = { kind: 'ring', x: e.fx, y: e.fy, r: 300 };
      if (e.phT <= 0) {
        e.phase = 'field'; e.phT = 3.6;
        e.fieldDir = fa;
        hazard(G, { kind: 'field', x: e.fx, y: e.fy, r: 300, dir: fa, t: 0, life: 3.6 });
        sbSkill(e, '李氏力場');
        A.sfx('tyrewind');
        G.cam.addShake(5);
        e.atkDbg = null;
      }
      break;
    }
    case 'field': {
      e.vx *= 0.88; e.vy *= 0.88;
      e.atkDbg = { kind: 'ring', x: e.fx, y: e.fy, r: 300 };
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.7; e.atkDbg = null; }
      break;
    }
    case 'scaffTele': {
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3 * dt;
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: 1000, w: 52 };
      if (e.phT <= 0) { e.phase = 'scaff'; e.phT = 0.68; e.sqN = 0; e.atkDbg = null; }
      break;
    }
    case 'scaff': {
      // ACTIVE — three scaffold lanes drop in sequence
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.sqN < 3 && e.phT <= (3 - e.sqN) * 0.16 + 0.2) {
        spawnScaffoldLane(G, e, e.aim + [0, 0.85, -0.85][e.sqN]);
        e.sqN++;
        sbSkill(e, '吹冧棚架');
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.7; }
      break;
    }
    case 'eyeTele': {
      // 風眼吸力 — the eye opens: everything is dragged inward
      e.vx *= 0.8; e.vy *= 0.8;
      const ed = dist(e.x, e.y, p.x, p.y);
      if (ed > 90 && ed < 900) {
        const pull = 340 * (1 - ed / 900);
        const pa = Math.atan2(e.y - p.y, e.x - p.x); // player -> eye
        p.x += Math.cos(pa) * pull * dt;
        p.y += Math.sin(pa) * pull * dt;
        p.vx += Math.cos(pa) * pull * dt * 0.8;
        p.vy += Math.sin(pa) * pull * dt * 0.8;
      }
      if (Math.random() < dt * 26) Particles.fizz(e.x + rand(-300, 300), e.y + rand(-300, 300), 1);
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 120 + 420 * (e.phT / 1.5) };
      if (e.phT <= 0) {
        e.phase = 'eye'; e.phT = 0.55; e.galeN = 0;
        sbSkill(e, '風眼吸力');
        e.atkDbg = null;
      }
      break;
    }
    case 'eye': {
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.galeN === 0 && e.phT <= 0.34) {
        e.galeN = 1;
        hazard(G, { kind: 'ringz', x: e.x, y: e.y, r: 70, spd: 800, t: 0, life: 1.1, hit: false, dmg: e.dmg * 0.8, kb: 560, col: '#9fd8ff' });
        A.sfx('tyreeye');
        G.cam.addShake(9);
      }
      if (ph2 && e.galeN === 1 && e.phT <= 0.14) {
        e.galeN = 2;
        hazard(G, { kind: 'ringz', x: e.x, y: e.y, r: 30, spd: 700, t: 0, life: 1.2, hit: false, dmg: e.dmg * 0.7, kb: 620, col: '#eaf6ff' });
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.8; }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.6, 1.0) : rand(1.0, 1.7); }
    }
  }
}

/* ============================================================
   賊王 葉繼歡 KING OF THIEVES — the AK sweep, grenade wave,
   dash-and-shoot street firefights and the 大茶飯護盾 crew call.
   ============================================================ */
function updThief(G, e, dt, d) {
  const p = G.player;
  const s = e.bs;
  e.phT -= dt; e.tickT -= dt;
  const ph2 = e.hp < e.maxHp * 0.5;
  switch (e.phase) {
    case 'move': {
      const want = 420;
      const dir = d > want ? 1 : d < want * 0.6 ? -0.7 : 0;
      const strafe = Math.sin(G.time * 2.4 + e.seed * 3) * 0.55;
      e.vx = (Math.cos(e.facing) * dir + Math.cos(e.facing + Math.PI / 2) * strafe) * e.spd;
      e.vy = (Math.sin(e.facing) * dir + Math.sin(e.facing + Math.PI / 2) * strafe) * e.spd;
      if (Math.random() < dt * 3) Particles.smoke(e.x - Math.cos(e.facing) * e.r, e.y + 18, 1);
      if (e.phT <= 0) {
        if (d < 900) {
          const r = Math.random();
          e.phase = r < 0.34 ? 'sprayTele' : r < 0.58 ? 'nadeTele' : r < 0.8 ? 'dashTele' : crewShieldOn(e) ? 'sprayTele' : 'crewTele';
          e.phT = e.phase === 'sprayTele' ? 0.75 : e.phase === 'nadeTele' ? 0.45 : e.phase === 'dashTele' ? 0.42 : 0.8;
          e.aim = e.facing;
          e.dashN = 0;
        } else e.phT = 0.4;
      }
      break;
    }
    case 'sprayTele': {
      // laser-sight winds up on the sweep origin
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 4 * dt;
      const mx = e.x + Math.cos(e.aim) * 30 * s, my = e.y - 14 * s + Math.sin(e.aim) * 10 * s;
      e.atkDbg = { kind: 'lane', x: mx, y: my, ang: e.aim, len: 760, w: 6 };
      if (e.phT <= 0) {
        e.phase = 'spray'; e.phT = ph2 ? 2.9 : 2.4;
        e.sw0 = e.aim - 0.85; e.sw1 = e.aim + 0.85;
        e.tickT = 0; e.sn = 0;
        sbSkill(e, 'AK-47 掃射');
        A.sfx('akshot');
        e.atkDbg = null;
      }
      break;
    }
    case 'spray': {
      // ACTIVE — the painted laser line IS the next volley's center
      const tot = ph2 ? 2.9 : 2.4;
      e.vx *= 0.9; e.vy *= 0.9;
      const k = clamp(1 - e.phT / tot, 0, 1);
      e.sweepA = lerp(e.sw0, e.sw1, k);
      if (e.tickT <= 0) {
        e.tickT = 0.055;
        const fan = ph2 ? 5 : 3;
        const mx = e.x + Math.cos(e.sweepA) * 30 * s, my = e.y - 14 * s + Math.sin(e.sweepA) * 10 * s;
        for (let i = 0; i < fan; i++) {
          const a = e.sweepA + (i - (fan - 1) / 2) * 0.075;
          akRound(G, mx, my, a, 780, e.dmg * 0.3, 1.5, 0);
        }
        if (e.sn % 3 === 0) A.sfx('akshot');
        e.sn++;
        Particles.sparks(mx + Math.cos(e.sweepA) * 10, my + Math.sin(e.sweepA) * 10, '#ffd54a', 1, 130);
      }
      const mx2 = e.x + Math.cos(e.sweepA) * 30 * s, my2 = e.y - 14 * s + Math.sin(e.sweepA) * 10 * s;
      e.atkDbg = { kind: 'lane', x: mx2, y: my2, ang: e.sweepA, len: 760, w: 6 };
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.55; e.atkDbg = null; }
      break;
    }
    case 'nadeTele': {
      e.vx *= 0.8; e.vy *= 0.8;
      if (e.phT <= 0) {
        e.phase = 'nade'; e.phT = 0.4;
        const n = ph2 ? 9 : 6;
        for (let i = 0; i < n; i++) nadeToss(G, e, p.x + rand(-170, 170), p.y + rand(-170, 170), i);
        sbSkill(e, 'Fire in the Hole');
        A.sfx('grenpop');
      }
      break;
    }
    case 'nade': {
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.5; }
      break;
    }
    case 'dashTele': {
      // 街頭駁火 — pick the reposition flank, paint the dash lane
      e.vx *= 0.75; e.vy *= 0.75;
      if (e.phT > 0.14) {
        const side = e.dashN % 2 === 0 ? 1 : -1;
        const a = Math.atan2(p.y - e.y, p.x - e.x) + side * 1.15;
        e.tx = clamp(p.x + Math.cos(a) * 250, 130, 3470);
        e.ty = clamp(p.y + Math.sin(a) * 250, 130, 2570);
      }
      e.aim = Math.atan2(e.ty - e.y, e.tx - e.x);
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: Math.max(60, dist(e.x, e.y, e.tx, e.ty)), w: 42 };
      if (e.phT <= 0) {
        e.phase = 'dash'; e.phT = 0.34;
        e.dashN++;
        e.dcx = e.x; e.dcy = e.y; e.tickT = 0;
      }
      break;
    }
    case 'dash': {
      // ACTIVE dash — ricocheting crossfire stitched along the path
      const k = clamp(1 - e.phT / 0.34, 0, 1);
      e.x = lerp(e.dcx, e.tx, k); e.y = lerp(e.dcy, e.ty, k);
      if (e.tickT <= 0) {
        e.tickT = 0.06;
        const a = Math.atan2(p.y - e.y, p.x - e.x) + rand(-0.55, 0.55);
        akRound(G, e.x, e.y - 12, a, 640, e.dmg * 0.26, 1.4, 2);
        if (e.sn === undefined) e.sn = 0;
        if (e.sn % 2 === 0) A.sfx('akshot');
        e.sn++;
      }
      if (Math.random() < dt * 30) Particles.smoke(e.x - Math.cos(e.aim) * e.r, e.y + 14, 1);
      if (e.phT <= 0) {
        hazard(G, { kind: 'smoke', x: e.dcx, y: e.dcy, r: 130, t: 0, life: 2.6 });
        if (ph2 && e.dashN < 4) { e.phase = 'dashTele'; e.phT = 0.3; e.aim = e.facing; }
        else { e.phase = 'rec'; e.phT = 0.5; }
      }
      break;
    }
    case 'crewTele': {
      // 大茶飯護盾 — call the getaway crew
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 130 * s };
      if (e.phT <= 0) {
        e.phase = 'crew'; e.phT = 0.4;
        e.crew = [];
        const n = ph2 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const q = ringAt(G, e.facing + (i - (n - 1) / 2) * 0.55, 430);
          const g = E.spawnEnemy(G, 'gunman', q.x, q.y);
          if (g) e.crew.push(g);
        }
        for (let i = 0; i < 3; i++) {
          const a = rand(TAU), rr = rand(150, 330);
          hazard(G, {
            kind: 'cashbag', x: clamp(p.x + Math.cos(a) * rr, 110, 3490), y: clamp(p.y + Math.sin(a) * rr, 110, 2590),
            r: 130, dmg: e.dmg * 0.6, t: 0, life: 9, state: 'idle', armT: 0,
          });
        }
        sbSkill(e, '大茶飯護盾');
        A.sfx('cashbag');
        e.atkDbg = null;
      }
      break;
    }
    case 'crew': {
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.6; }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.55, 0.95) : rand(0.95, 1.6); }
    }
  }
}

/* ============================================================
   CHEUNG SKILL BUILDERS
   ============================================================ */
/* 做大個市 candlestick grid — alternating 5×3 / 3×5 lattice around
   the player, each pillar keyed to a rise delay and an up/down side
   so the board reads as a real trading screen coming to life. */
function buildCandleGrid(G, e) {
  const p = G.player;
  e.mkFlip = !e.mkFlip;
  const cols = e.mkFlip ? 5 : 3, rows = e.mkFlip ? 3 : 5;
  const sx = 190, sy = 140;
  const grid = [];
  let maxAt = 0;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const at = c * 0.18 + r * 0.03;
      if (at > maxAt) maxAt = at;
      grid.push({
        x: clamp(p.x + (c - (cols - 1) / 2) * sx, 90, 3510),
        y: clamp(p.y + (r - (rows - 1) / 2) * sy, 90, 2610),
        side: (c + r) % 2 === 0 ? 'up' : 'down',
        at,
      });
    }
  }
  e.cgrid = grid; e.mAt = maxAt;
}

/* 長和新樓花 screen-wall ring — five blueprint slabs box the player
   in at radius 240; the slab whose bearing sits opposite the boss is
   skipped so the wall always leaves ONE readable escape gap. */
function buildBlockRing(G, e) {
  const p = G.player;
  const gap = Math.atan2(e.y - p.y, e.x - p.x) + Math.PI;
  const angles = [0.4, 1.5, 2.6, 3.7, 4.8];
  let skip = 0, best = 99;
  for (let i = 0; i < angles.length; i++) {
    const dd = Math.abs(angDiff(angles[i], gap));
    if (dd < best) { best = dd; skip = i; }
  }
  e.bgrid = [];
  for (let i = 0; i < angles.length; i++) {
    if (i === skip) continue;
    e.bgrid.push({
      x: clamp(p.x + Math.cos(angles[i]) * 240, 120, 3480),
      y: clamp(p.y + Math.sin(angles[i]) * 240, 120, 2580),
      at: i * 0.12,
    });
  }
}

/* 收租陷阱 — five deeds scattered within 400px, never overlapping. */
function spawnDeeds(G, e) {
  const p = G.player;
  const pts = [];
  let guard = 0;
  while (pts.length < 5 && guard++ < 40) {
    const a = rand(TAU), rr = rand(120, 400);
    const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr;
    let ok = true;
    for (const q of pts) if (dist2(x, y, q.x, q.y) < 150 * 150) { ok = false; break; }
    if (!ok) continue;
    pts.push({ x, y });
    hazard(G, { kind: 'deed', x, y, r0: 88, r1: 152, r: 88, life: 4.6, tickT: 0, dmg: e.dmg * 0.3, t: 0 });
  }
}

/* 百佳大減價 shockwave — bargain ring racing out from the tycoon. */
function spawnBargain(G, e) {
  hazard(G, { kind: 'ringz', x: e.x, y: e.y, r: 50, spd: 430, t: 0, life: 1.0, hit: false, dmg: e.dmg * 0.5, kb: 330, col: '#ffc400' });
}

/* Runaway shopping carts charging in from the ±900px flanks. */
function spawnCarts(G, e) {
  const p = G.player;
  for (const sgn of [-1, 1]) {
    const cx = clamp(p.x + sgn * 900, 80, 3520), cy = clamp(p.y + rand(-80, 80), 80, 2620);
    const a = Math.atan2(p.y - cy, p.x - cx);
    W.spawnProj({
      kind: 'cart', x: cx, y: cy, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
      dmg: e.dmg * 0.4, life: 3.4, hostile: true, rot: a, vrot: 0, r: 24,
      bounce: 2, z: 0, vz: 0, g: 0, seed: rand(10),
    });
  }
  A.sfx('cartroll');
}

/* ============================================================
   誠哥李+x SUPERMAN LI KA-SHING — the market, the sale, the new
   development and the rent. Four skills, one ledger.
   ============================================================ */
function updCheung(G, e, dt, d) {
  const p = G.player;
  e.phT -= dt; e.tickT -= dt;
  const ph2 = e.hp < e.maxHp * 0.5;
  switch (e.phase) {
    case 'move': {
      const want = 400;
      const dir = d > want ? 1 : d < want * 0.7 ? -0.5 : 0;
      e.vx = Math.cos(e.facing) * dir * e.spd * 0.8;
      e.vy = Math.sin(e.facing) * dir * e.spd * 0.8;
      if (Math.random() < dt * 4) Particles.steam(e.x + rand(-e.r, e.r), e.y + 18, 1);
      if (e.phT <= 0) {
        if (d < 860) {
          const r = Math.random();
          e.phase = r < 0.3 ? 'marketTele' : r < 0.58 ? 'saleTele' : r < 0.82 ? 'propTele' : 'rentTele';
          e.phT = e.phase === 'marketTele' ? 0.85 : e.phase === 'saleTele' ? 0.6 : e.phase === 'propTele' ? 0.9 : 0.7;
          e.aim = e.facing;
        } else e.phT = 0.4;
      }
      break;
    }
    case 'marketTele': {
      // 我可以隨時做大個市 — the trading board assembles overhead
      e.vx *= 0.8; e.vy *= 0.8;
      if (!e.cgrid) buildCandleGrid(G, e);
      e.atkDbg = { kind: 'ring', x: p.x, y: p.y, r: 300 };
      if (e.phT <= 0) {
        e.phase = 'market'; e.phT = e.mAt + 1.6;
        for (const c of e.cgrid) {
          hazard(G, {
            kind: 'candle', x: c.x, y: c.y, r: 52, dmg: e.dmg * 0.55,
            life: 1.9 + c.at, ph: 0, phT: 0.55 + c.at, side: c.side, t: 0, hitR: false, hitS: false,
          });
        }
        sbSkill(e, '我可以隨時做大個市');
        A.sfx('tickup');
        G.cam.addShake(4);
        e.cgrid = null;
        e.atkDbg = null;
      }
      break;
    }
    case 'market': {
      // ACTIVE — candlesticks rise, hold and slam in a rolling board
      e.vx *= 0.88; e.vy *= 0.88;
      e.tickT -= dt;
      if (e.tickT <= 0) { e.tickT = 0.24; A.sfx('tickdown'); }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.7; }
      break;
    }
    case 'saleTele': {
      // 百佳大減價 — tags rain, carts roll, shockwaves ring
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: p.x, y: p.y, r: 300 };
      if (e.phT <= 0) {
        e.phase = 'sale'; e.phT = 3.0;
        e.saleN = 0; e.tkT = 0; e.srN = 0;
        sbSkill(e, '百佳大減價');
        A.sfx('tagfall');
        e.atkDbg = null;
      }
      break;
    }
    case 'sale': {
      e.vx *= 0.88; e.vy *= 0.88;
      e.tkT -= dt;
      if (e.tkT <= 0 && e.saleN < 14) {
        e.tkT = 0.16;
        const tx = clamp(p.x + rand(-260, 260), 60, 3540), ty = clamp(p.y + rand(-260, 260), 60, 2640);
        const pr = W.lob(G, e.x, e.y - 20, tx, ty, 'tag', clamp(dist(e.x, e.y, tx, ty) / 560, 0.5, 0.9), e.saleN, e.dmg * 0.42);
        if (pr) {
          pr.hostile = true;
          pr.txt = pick(['$9.9', '半價', '$19.9', '平!']);
        }
        e.saleN++;
        if (e.saleN === 6) spawnCarts(G, e);
        if (e.saleN === 9) { spawnBargain(G, e); e.srN = 1; }
      }
      if (e.srN === 1 && e.phT <= 2.1) { spawnBargain(G, e); e.srN = 2; }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.7; }
      break;
    }
    case 'propTele': {
      // 長和新樓花 — blueprints survey the ground before the slabs
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: p.x, y: p.y, r: 320 };
      if (e.phT <= 0) {
        e.phase = 'prop'; e.phT = 1.0;
        buildBlockRing(G, e);
        e.bqI = 0; e.bqT = 0;
        sbSkill(e, '長和新樓花');
        A.sfx('blueprint');
        e.atkDbg = null;
      }
      break;
    }
    case 'prop': {
      e.vx *= 0.88; e.vy *= 0.88;
      e.bqT += dt;
      while (e.bqI < e.bgrid.length && e.bqT >= e.bgrid[e.bqI].at) {
        const b = e.bgrid[e.bqI++];
        hazard(G, { kind: 'block', x: b.x, y: b.y, w: 190, h: 150, dmg: e.dmg * 0.62, life: 5.3, state: 'tele', t: 0 });
        A.sfx('blueprint');
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.8; }
      break;
    }
    case 'rentTele': {
      // 收租陷阱 — the deeds are signed
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: p.x, y: p.y, r: 400 };
      if (e.phT <= 0) {
        e.phase = 'rent'; e.phT = 0.4;
        spawnDeeds(G, e);
        sbSkill(e, '收租陷阱');
        A.sfx('deedopen');
        e.atkDbg = null;
      }
      break;
    }
    case 'rent': {
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.7; }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.6, 1.0) : rand(1.0, 1.7); }
    }
  }
}

/* ============================================================
   陳浩南 SKILL BUILDERS
   ============================================================ */
/* 吹雞 — the pincer call: 8-10 古惑仔 land in four compass
   clusters around the player and close in from every side. */
function spawnPincer(G, e, ph2) {
  const n = ph2 ? 10 : 8;
  const per = Math.ceil(n / 4);
  const off = rand(TAU);
  let left = n;
  for (let ci = 0; ci < 4 && left > 0; ci++) {
    const ca = ci * Math.PI / 2 + off;
    const cnt = Math.min(per, left);
    for (let i = 0; i < cnt; i++) {
      const a = ca + (i - (cnt - 1) / 2) * 0.22;
      const q = ringAt(G, a, 640 + rand(-60, 60));
      E.spawnEnemy(G, 'gangster', q.x, q.y);
    }
    left -= cnt;
  }
}

/* ============================================================
   陳浩南 銅鑼灣揸Fit人 CAUSEWAY BAY BOSS — the pincer call, the
   fire storm, the one-and-only crescent and the dragon aura.
   ============================================================ */
function updNam(G, e, dt, d) {
  const p = G.player;
  const s = e.bs;
  e.phT -= dt; e.tickT -= dt;
  if (e.dragonPow > 0) e.dragonPow -= dt;
  const ph2 = e.hp < e.maxHp * 0.5;
  switch (e.phase) {
    case 'move': {
      const want = 380;
      const dir = d > want ? 1 : d < want * 0.7 ? -0.6 : 0;
      const orb = Math.sin(G.time * 2.0 + e.seed * 4) * 0.45;
      e.vx = (Math.cos(e.facing) * dir + Math.cos(e.facing + Math.PI / 2) * orb) * e.spd;
      e.vy = (Math.sin(e.facing) * dir + Math.sin(e.facing + Math.PI / 2) * orb) * e.spd;
      if (Math.random() < dt * 5) Particles.smoke(e.x + rand(-e.r, e.r), e.y + rand(-8, 16), 1);
      if (e.phT <= 0) {
        if (d < 820) {
          const r = Math.random();
          e.phase = r < 0.22 ? 'callTele' : r < 0.48 ? 'fireTele' : r < 0.84 ? 'stormTele' : 'dragonTele';
          e.phT = e.phase === 'callTele' ? 0.9 : e.phase === 'fireTele' ? 0.85 : e.phase === 'stormTele' ? 0.45 : 1.0;
          e.aim = e.facing;
        } else e.phT = 0.4;
      }
      break;
    }
    case 'callTele': {
      // 吹雞 — the chicken call raises the whole street
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 150 * s };
      if (e.phT <= 0) {
        e.phase = 'call'; e.phT = 0.4;
        spawnPincer(G, e, ph2);
        sbSkill(e, '吹雞');
        A.sfx('kniseraise');
        e.atkDbg = null;
      }
      break;
    }
    case 'call': {
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.6; }
      break;
    }
    case 'fireTele': {
      // 火燒銅鑼灣 — three fire lanes are laid across the neon
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: p.x, y: p.y, r: 220 };
      if (e.phT <= 0) {
        e.phase = 'fire'; e.phT = 2.4;
        e.fqN = 0; e.fqT = 0; e.flanes = [];
        const base = Math.atan2(p.y - e.y, p.x - e.x);
        for (const off of [0.35, -0.5, 1.35]) e.flanes.push(base + off);
        sbSkill(e, '火燒銅鑼灣');
        e.atkDbg = null;
      }
      break;
    }
    case 'fire': {
      e.vx *= 0.88; e.vy *= 0.88;
      e.fqT += dt;
      while (e.fqN < 3 && e.fqT >= e.fqN * 0.5) {
        const ang = e.flanes[e.fqN];
        const ox = p.x - Math.cos(ang) * 520, oy = p.y - Math.sin(ang) * 520;
        hazard(G, {
          kind: 'firelane', x: ox, y: oy, ang, len: 1040, w: 64,
          dmg: e.dmg * 0.5, igniteAt: 0.8, burnDur: 3.2, state: 'tele', t: 0, tickT: 0, patchT: 0, life: 5.8,
        });
        e.fqN++;
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.7; }
      break;
    }
    case 'stormTele': {
      // 銅鑼灣只有一個浩南 — the razor line settles on the target
      e.vx *= 0.75; e.vy *= 0.75;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 4 * dt;
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: 700, w: 10 };
      if (e.phT <= 0) {
        e.phase = 'storm'; e.phT = 2.6;
        e.sn2 = 0; e.tickT = 0; e.slN = 0; e.inSlash = false;
        sbSkill(e, '銅鑼灣只有一個浩南');
        e.atkDbg = null;
      }
      break;
    }
    case 'storm': {
      e.vx *= 0.9; e.vy *= 0.9;
      if (!e.inSlash) {
        if (e.tickT <= 0) {
          e.tickT = 0.2;
          const dpow = e.dragonPow > 0;
          const n = 2 + (dpow ? 2 : 0);
          const spd = 500 * (dpow ? 1.2 : 1);
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(p.y - e.y, p.x - e.x) + (i - (n - 1) / 2) * 0.22 + rand(-0.06, 0.06);
            W.spawnProj({
              kind: 'crescent', x: e.x + Math.cos(a) * 34 * s, y: e.y - 10 + Math.sin(a) * 34 * s,
              vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              curve: (e.sn2 % 2 === 0 ? 1 : -1) * 0.5 * (ph2 ? 1.3 : 1),
              dmg: e.dmg * 0.45, life: 1.6, hostile: true, rot: a, vrot: 3, r: 20,
              bounce: 0, z: 0, vz: 0, g: 0, seed: rand(10),
            });
          }
          if (e.sn2 % 2 === 0) A.sfx('crescent');
          e.sn2++;
        }
        if (e.sn2 >= 8 && e.slN < 2) {
          // blink reposition — teleport beside the prey, then slash
          e.slN++; e.inSlash = true;
          const side = e.slN % 2 === 0 ? -1 : 1;
          const pa = Math.atan2(p.y - e.y, p.x - e.x);
          e.x = clamp(p.x + Math.cos(pa + side * Math.PI / 2) * 180, 100, 3500);
          e.y = clamp(p.y + Math.sin(pa + side * Math.PI / 2) * 180, 100, 2600);
          Particles.smoke(e.x, e.y, 5, 'rgba(255,42,133,0.55)');
          A.sfx('blink');
          e.phase = 'slashTele'; e.phT = 0.38;
        }
      }
      if (e.phase === 'storm' && e.phT <= 0) { e.phase = 'rec'; e.phT = 0.6; }
      break;
    }
    case 'slashTele': {
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: 160, w: 6 };
      if (e.phT <= 0) { e.phase = 'slash'; e.phT = 0.52; e.slE = -1; e.slA = e.aim; }
      break;
    }
    case 'slash': {
      // ACTIVE — the crescent sweep band strikes, then echoes chase it
      const strikes = ph2 ? 4 : 3;
      const cur = Math.floor((0.52 - e.phT) / 0.16);
      if (e.slE < cur && cur < strikes) {
        e.slE = cur;
        sweepBand(G, e.x, e.y, 150, e.slA - 0.9, e.slA + 0.9, e.dmg * (0.75 - cur * 0.12), 480);
        A.sfx('crescent');
        Particles.ring(e.x, e.y, '#ff2a85', 150, 6);
      }
      e.atkDbg = { kind: 'arc', x: e.x, y: e.y, r0: 20, r1: 150, a0: e.slA - 0.9, a1: e.slA + 0.9 };
      if (e.phT <= 0) {
        e.phase = 'storm'; e.phT = 0.9; e.inSlash = false;
      }
      break;
    }
    case 'dragonTele': {
      // 社團龍頭霸氣 — the dragon coils inside the chest
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 170 * s };
      if (Math.random() < dt * 30) Particles.sparks(e.x + rand(-e.r, e.r), e.y + rand(-e.r, e.r), '#ffc400', 1, 120);
      if (e.phT <= 0) {
        e.phase = 'dragon'; e.phT = 1.75;
        e.drN = 0; e.dragonPow = 3.6;
        sbSkill(e, '社團龍頭霸氣');
        A.sfx('dragonroar');
        G.cam.addShake(10);
        e.atkDbg = null;
      }
      break;
    }
    case 'dragon': {
      e.vx *= 0.9; e.vy *= 0.9;
      const el = 1.75 - e.phT;
      if (e.drN < 3 && el >= e.drN * 0.55) {
        hazard(G, { kind: 'ringz', x: e.x, y: e.y, r: 80, spd: 820, t: 0, life: 1.0, hit: false, dmg: e.dmg * 0.7, kb: 640, col: '#ffc400' });
        e.drN++;
        if (e.drN === 1) A.sfx('dragonroar');
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.8; }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.55, 0.95) : rand(0.95, 1.6); }
    }
  }
}

/* ============================================================
   BODY ART — design-unit geometry scaled by e.bs inside the
   drawEnemy translate. Flat fills + ink strokes, zero shadowBlur
   (the 60 FPS mandate). flash = hit-flash state from drawEnemy.
   ============================================================ */
function bodyShadow(ctx, e) {
  ctx.fillStyle = 'rgba(10,8,18,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.32, e.r * 0.95, e.r * 0.34, 0, 0, TAU);
  ctx.fill();
}

/* ---------------- 10 號波 — the signal pole itself ---------------- */
function drawTyphoon(ctx, e, t, flash) {
  const s = e.bs;
  bodyShadow(ctx, e);
  // circulation wash
  ctx.save();
  const g = ctx.createRadialGradient(0, -14 * s, 6 * s, 0, -14 * s, 48 * s);
  g.addColorStop(0, 'rgba(159,216,255,0.42)');
  g.addColorStop(1, 'rgba(55,200,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -14 * s, 48 * s, 0, TAU); ctx.fill();
  ctx.restore();
  // spiral wind arms
  ctx.save();
  ctx.translate(0, -14 * s);
  ctx.rotate(t * 2.2 + e.seed);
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
  // orbiting debris — tin sheets and bamboo strips
  ctx.save();
  ctx.translate(0, -14 * s);
  for (let i = 0; i < 3; i++) {
    const a = t * (1.4 + i * 0.3) + i * TAU / 3 + e.seed;
    const rr = (36 + i * 5) * s;
    ctx.save();
    ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr * 0.7);
    ctx.rotate(a * 2);
    if (i === 1) {
      ctx.fillStyle = flash ? '#fff' : '#c9a06a';
      ctx.fillRect(-7 * s, -1.6 * s, 14 * s, 3.2 * s);
    } else {
      ctx.fillStyle = flash ? '#fff' : '#9fb4c8';
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * s;
      ctx.fillRect(-5 * s, -3.4 * s, 10 * s, 6.8 * s);
      ctx.strokeRect(-5 * s, -3.4 * s, 10 * s, 6.8 * s);
    }
    ctx.restore();
  }
  ctx.restore();
  // pole
  ctx.strokeStyle = INK; ctx.lineWidth = 5.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 36 * s); ctx.lineTo(0, -6 * s); ctx.stroke();
  ctx.strokeStyle = '#8d9aa8'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.moveTo(0, 36 * s); ctx.lineTo(0, -6 * s); ctx.stroke();
  // T10 octagon
  const R = 18 * s, cy = -20 * s;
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
  ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + TAU / 16;
    const px = Math.cos(a) * (R - 3.4 * s), py = cy + Math.sin(a) * (R - 3.4 * s);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#fdf6e3';
  ctx.font = '700 ' + Math.round(15 * s) + 'px Fredoka, "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('10', 0, cy + 0.5 * s);
  // rain streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(190,225,255,0.5)'; ctx.lineWidth = 1.6 * s;
  for (let i = 0; i < 6; i++) {
    const a = t * 1.1 + i * TAU / 6 + e.seed;
    const rr = 44 * s;
    const x0 = Math.cos(a) * rr, y0 = -14 * s + Math.sin(a) * rr * 0.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - 7 * s, y0 + 11 * s);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- 賊王 葉繼歡 — the AK king ---------------- */
function drawThief(ctx, e, t, flash) {
  const s = e.bs;
  const firing = e.phase === 'spray';
  bodyShadow(ctx, e);
  // legs
  ctx.strokeStyle = INK; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  const step = Math.sin(t * 9 + e.seed) * 4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  ctx.strokeStyle = '#23273a'; ctx.lineWidth = 4.4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  // jacket torso
  ctx.beginPath();
  ctx.moveTo(-17 * s, 14 * s);
  ctx.quadraticCurveTo(-19 * s, -12 * s, -10 * s, -18 * s);
  ctx.lineTo(10 * s, -18 * s);
  ctx.quadraticCurveTo(19 * s, -12 * s, 17 * s, 14 * s);
  ctx.quadraticCurveTo(0, 20 * s, -17 * s, 14 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : '#1d2233';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s; ctx.lineJoin = 'round'; ctx.stroke();
  // shirt V + gold bandolier
  ctx.fillStyle = flash ? '#fff' : '#e8e2d0';
  ctx.beginPath(); ctx.moveTo(-6 * s, -16 * s); ctx.lineTo(0, -4 * s); ctx.lineTo(6 * s, -16 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = flash ? '#fff' : '#c9a06a'; ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.moveTo(-13 * s, -12 * s); ctx.lineTo(12 * s, 10 * s); ctx.stroke();
  ctx.fillStyle = '#ffc400';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-11 * s + i * 6.4 * s, -10.4 * s + i * 5.6 * s, 1.7 * s, 0, TAU);
    ctx.fill();
  }
  // head — sunglasses + cigar
  ctx.beginPath(); ctx.arc(0, -26 * s, 10.5 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : '#d9a066'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.6 * s, -27 * s, 3 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(3.6 * s, -27 * s, 3 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a2c1a'; ctx.lineWidth = 2.2 * s;
  ctx.beginPath(); ctx.moveTo(4 * s, -21.5 * s); ctx.lineTo(11 * s, -23 * s); ctx.stroke();
  if (!flash) {
    ctx.fillStyle = 'rgba(255,109,31,' + (0.5 + 0.3 * Math.sin(t * 7)) + ')';
    ctx.beginPath(); ctx.arc(11.6 * s, -23.2 * s, 1.8 * s, 0, TAU); ctx.fill();
  }
  // AK-47 — points along e.aim, gold-trimmed, recoils while firing
  const aim = e.aim !== undefined ? e.aim : e.facing;
  const recoil = firing ? Math.sin(t * 46) * 2.2 * s : 0;
  ctx.save();
  ctx.translate(10 * s, -10 * s);
  ctx.rotate(aim);
  ctx.translate(-recoil, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(-4 * s, -2.6 * s, 30 * s, 5.2 * s); // receiver + barrel
  ctx.fillStyle = flash ? '#fff' : '#6d4c2f';
  ctx.fillRect(-10 * s, -2 * s, 8 * s, 4.6 * s);   // stock
  ctx.fillRect(6 * s, 2 * s, 5 * s, 8 * s);        // magazine
  ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 1.3 * s;
  ctx.beginPath(); ctx.moveTo(-4 * s, -2.6 * s); ctx.lineTo(24 * s, -2.6 * s); ctx.stroke();
  if (firing) {
    ctx.fillStyle = 'rgba(255,213,74,' + (0.6 + 0.4 * Math.sin(t * 60)) + ')';
    ctx.beginPath();
    ctx.moveTo(26 * s, 0); ctx.lineTo(34 * s, -4 * s); ctx.lineTo(31 * s, 0); ctx.lineTo(34 * s, 4 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/* ---------------- 誠哥李+x — the tycoon ---------------- */
function drawCheung(ctx, e, t, flash) {
  const s = e.bs;
  bodyShadow(ctx, e);
  // floating gold tickers orbiting the suit
  ctx.save();
  ctx.font = '700 ' + Math.round(10 * s) + 'px Fredoka, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const a = t * 1.3 + i * TAU / 3 + e.seed;
    ctx.fillStyle = 'rgba(255,196,0,' + (0.4 + 0.25 * Math.sin(t * 3 + i)) + ')';
    ctx.fillText('$', Math.cos(a) * 30 * s, -14 * s + Math.sin(a) * 16 * s);
  }
  ctx.restore();
  // navy suit torso
  ctx.beginPath();
  ctx.moveTo(-19 * s, 16 * s);
  ctx.quadraticCurveTo(-22 * s, -10 * s, -12 * s, -18 * s);
  ctx.lineTo(12 * s, -18 * s);
  ctx.quadraticCurveTo(22 * s, -10 * s, 19 * s, 16 * s);
  ctx.quadraticCurveTo(0, 23 * s, -19 * s, 16 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : '#25355e';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s; ctx.lineJoin = 'round'; ctx.stroke();
  // shirt + tie
  ctx.fillStyle = flash ? '#fff' : '#f2ecdb';
  ctx.beginPath(); ctx.moveTo(-7 * s, -16 * s); ctx.lineTo(0, 2 * s); ctx.lineTo(7 * s, -16 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#b3261e';
  ctx.beginPath();
  ctx.moveTo(-2.4 * s, -14 * s); ctx.lineTo(2.4 * s, -14 * s); ctx.lineTo(1.6 * s, 6 * s); ctx.lineTo(0, 9 * s); ctx.lineTo(-1.6 * s, 6 * s);
  ctx.closePath(); ctx.fill();
  // pocket square + gold watch
  ctx.fillStyle = '#ffc400';
  ctx.fillRect(-14 * s, -6 * s, 5 * s, 3 * s);
  ctx.beginPath(); ctx.arc(15 * s, 6 * s, 2.6 * s, 0, TAU); ctx.fill();
  // head — round glasses glint + the smile
  ctx.beginPath(); ctx.arc(0, -27 * s, 11 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : '#e6b98c'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.fillStyle = INK; // hair sweep
  ctx.beginPath(); ctx.arc(0, -30 * s, 10.4 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * s;
  ctx.beginPath(); ctx.arc(-4.4 * s, -26.5 * s, 3.6 * s, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(4.4 * s, -26.5 * s, 3.6 * s, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.8 * s, -26.5 * s); ctx.lineTo(0.8 * s, -26.5 * s); ctx.stroke();
  if (!flash) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.arc(-5.4 * s, -27.5 * s, 1.6 * s, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.arc(0, -22.5 * s, 4 * s, 0.25, Math.PI - 0.25); ctx.stroke(); // smile
}

/* ---------------- 陳浩南 — the Causeway Bay boss ---------------- */
function drawNam(ctx, e, t, flash) {
  const s = e.bs;
  const pow = e.dragonPow > 0;
  bodyShadow(ctx, e);
  // neon 銅鑼灣 glow when the dragon is charged
  if (pow) {
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t * 9);
    ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(0, -8 * s, 40 * s, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // legs
  ctx.strokeStyle = INK; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  const step = Math.sin(t * 8 + e.seed) * 4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  ctx.strokeStyle = '#191c2a'; ctx.lineWidth = 4.4 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, 12 * s); ctx.lineTo(-7 * s + step * 0.4, 30 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7 * s, 12 * s); ctx.lineTo(7 * s - step * 0.4, 30 * s); ctx.stroke();
  // leather jacket
  ctx.beginPath();
  ctx.moveTo(-17 * s, 14 * s);
  ctx.quadraticCurveTo(-20 * s, -10 * s, -11 * s, -17 * s);
  ctx.lineTo(11 * s, -17 * s);
  ctx.quadraticCurveTo(20 * s, -10 * s, 17 * s, 14 * s);
  ctx.quadraticCurveTo(0, 20 * s, -17 * s, 14 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : '#14161f';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s; ctx.lineJoin = 'round'; ctx.stroke();
  // silver studs + open shirt
  ctx.fillStyle = flash ? '#fff' : '#c9d2da';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc((-12 + i * 3) * s, (-8 + i * 4.6) * s, 1.3 * s, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = flash ? '#fff' : '#3a3f52';
  ctx.beginPath(); ctx.moveTo(-5 * s, -15 * s); ctx.lineTo(0, -2 * s); ctx.lineTo(5 * s, -15 * s); ctx.closePath(); ctx.fill();
  // dragon tattoo coil on the left arm
  ctx.strokeStyle = flash ? '#fff' : '#2f6fb2'; ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.arc(-15 * s, 2 * s, 4.4 * s, 0.4, 5.2);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(-15 * s, 2 * s, 2 * s, 2.4, 6.4); ctx.stroke();
  // head — long hair strands
  ctx.beginPath(); ctx.arc(0, -26 * s, 10.5 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : '#d9a066'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, -29 * s, 10.6 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 4.4 * s, -33 * s);
    ctx.quadraticCurveTo(i * 5.6 * s, -22 * s, i * 5 * s + Math.sin(t * 3 + i) * 1.4 * s, -12 * s);
    ctx.stroke();
  }
  // eyes — theFit stare
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.8 * s, -25.5 * s, 1.5 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(3.8 * s, -25.5 * s, 1.5 * s, 0, TAU); ctx.fill();
  // watermelon knife — raised, gleaming
  ctx.save();
  ctx.translate(16 * s, -6 * s);
  ctx.rotate(-0.7 + Math.sin(t * 2.2) * 0.06);
  ctx.fillStyle = '#4a3c28';
  ctx.fillRect(-2 * s, 0, 4 * s, 9 * s); // grip
  ctx.beginPath();
  ctx.moveTo(-4.5 * s, 0); ctx.lineTo(4.5 * s, 0); ctx.lineTo(3.4 * s, -22 * s); ctx.lineTo(-1 * s, -24 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#fff' : '#b9c6d2'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * s; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.moveTo(2.4 * s, -3 * s); ctx.lineTo(1.8 * s, -20 * s); ctx.stroke();
  ctx.restore();
}

/* ---------------- getaway gunman ---------------- */
function drawGunman(ctx, e, t, flash) {
  const s = e.bs;
  bodyShadow(ctx, e);
  ctx.strokeStyle = INK; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  const step = Math.sin(t * 9 + e.seed) * 3.4 * s;
  ctx.beginPath(); ctx.moveTo(-6 * s, 10 * s); ctx.lineTo(-6 * s + step * 0.4, 26 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6 * s, 10 * s); ctx.lineTo(6 * s - step * 0.4, 26 * s); ctx.stroke();
  ctx.strokeStyle = '#181b26'; ctx.lineWidth = 3.8 * s;
  ctx.beginPath(); ctx.moveTo(-6 * s, 10 * s); ctx.lineTo(-6 * s + step * 0.4, 26 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6 * s, 10 * s); ctx.lineTo(6 * s - step * 0.4, 26 * s); ctx.stroke();
  // black jacket
  ctx.beginPath();
  ctx.moveTo(-14 * s, 12 * s);
  ctx.quadraticCurveTo(-16 * s, -8 * s, -9 * s, -14 * s);
  ctx.lineTo(9 * s, -14 * s);
  ctx.quadraticCurveTo(16 * s, -8 * s, 14 * s, 12 * s);
  ctx.quadraticCurveTo(0, 17 * s, -14 * s, 12 * s);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : '#101319';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * s; ctx.lineJoin = 'round'; ctx.stroke();
  // white mask
  ctx.beginPath(); ctx.arc(0, -21 * s, 8.6 * s, 0, TAU);
  ctx.fillStyle = flash ? '#fff' : '#f2efe4'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2 * s; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(-3.2 * s, -22 * s, 1.9 * s, 2.6 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3.2 * s, -22 * s, 1.9 * s, 2.6 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -17.4 * s, 2.2 * s, 1.3 * s, 0, 0, TAU); ctx.fill();
  // gold-trimmed AK
  const aim = e.aim !== undefined ? e.aim : e.facing;
  ctx.save();
  ctx.translate(8 * s, -8 * s);
  ctx.rotate(aim);
  ctx.fillStyle = INK;
  ctx.fillRect(-3 * s, -2.2 * s, 24 * s, 4.4 * s);
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(-8 * s, -1.8 * s, 6 * s, 4 * s);
  ctx.fillRect(5 * s, 1.6 * s, 4 * s, 6.4 * s);
  ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 1.1 * s;
  ctx.beginPath(); ctx.moveTo(-3 * s, -2.2 * s); ctx.lineTo(19 * s, -2.2 * s); ctx.stroke();
  ctx.restore();
}

/* ---------------- twin clone shade ---------------- */
export function drawClone(ctx, e, t, flash) {
  const fn = e.cloneOf === 'sptyphoon' ? drawTyphoon
    : e.cloneOf === 'spcheung' ? drawCheung
    : e.cloneOf === 'spnam' ? drawNam
    : drawThief;
  ctx.save();
  ctx.globalAlpha = 0.52 + 0.1 * Math.sin(t * 9 + e.seed * 3);
  fn(ctx, e, t, flash);
  // violet shade flicker over the silhouette
  ctx.globalAlpha = 0.2 + 0.08 * Math.sin(t * 13 + e.seed * 2);
  ctx.fillStyle = '#b388ff';
  ctx.beginPath(); ctx.arc(0, 0, e.r + 2, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ---------------- super body dispatcher ---------------- */
export function drawSuperBody(ctx, e, t, flash) {
  switch (e.type) {
    case 'sptyphoon': return drawTyphoon(ctx, e, t, flash);
    case 'spthief': return drawThief(ctx, e, t, flash);
    case 'spcheung': return drawCheung(ctx, e, t, flash);
    case 'spnam': return drawNam(ctx, e, t, flash);
    default: return drawThief(ctx, e, t, flash);
  }
}

/* ============================================================
   HAZARD PASSES — G.shaz painted in TWO layers:
   · drawGround — floor washes, telegraphs and ring fronts, drawn
     UNDER the y-sorted entity pass.
   · drawAir — pillars, towers, falling poles, flames and smoke,
     drawn OVER it. Every shape reads the SAME fields the hazard
     simulation resolves damage from.
   ============================================================ */
export function drawGround(ctx, G, t) {
  const list = G.shaz;
  if (!list || !list.length) return;
  const bounds = getViewBounds(G, 220);
  for (const hz of list) {
    switch (hz.kind) {
      case 'field': {
        if (!inView(hz.x, hz.y, hz.r + 40, bounds)) continue;
        const ramp = clamp(hz.t / 0.5, 0, 1);
        ctx.save();
        ctx.translate(hz.x, hz.y);
        const g = ctx.createRadialGradient(0, 0, hz.r * 0.2, 0, 0, hz.r);
        g.addColorStop(0, 'rgba(140,200,255,' + (0.16 * ramp) + ')');
        g.addColorStop(1, 'rgba(140,200,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(190,228,255,' + (0.4 * ramp) + ')';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -t * 60;
        ctx.beginPath(); ctx.arc(0, 0, hz.r - 3, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        // wind streaks streaming along the gale vector
        ctx.strokeStyle = 'rgba(220,242,255,' + (0.34 * ramp) + ')';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const off = ((t * 220 + i * 137) % (hz.r * 2)) - hz.r;
          const lat = (i - 2) * hz.r * 0.3;
          const ca = Math.cos(hz.dir), sa = Math.sin(hz.dir);
          const x0 = ca * off - sa * lat, y0 = sa * off + ca * lat;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + ca * 46, y0 + sa * 46);
          ctx.stroke();
        }
        ctx.restore();
      } break;
      case 'scaffold': {
        const cx = hz.x + Math.cos(hz.ang) * hz.len * 0.5;
        const cy = hz.y + Math.sin(hz.ang) * hz.len * 0.5;
        if (!inView(cx, cy, hz.len * 0.6 + hz.w, bounds)) continue;
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.rotate(hz.ang);
        if (hz.state === 'tele') {
          ctx.fillStyle = 'rgba(201,160,106,0.13)';
          ctx.fillRect(0, -hz.w / 2, hz.len, hz.w);
          ctx.strokeStyle = 'rgba(201,160,106,0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.strokeRect(0, -hz.w / 2, hz.len, hz.w);
          ctx.setLineDash([]);
          for (const po of hz.poles) {
            if (po.done) continue;
            const blink = po.ft < 0.4 ? 0.5 + 0.5 * Math.sin(t * 22) : 0.28;
            ctx.strokeStyle = 'rgba(255,196,0,' + blink + ')';
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.arc(po.o, 0, 40, 0, TAU); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(po.o - 46, 0); ctx.lineTo(po.o + 46, 0);
            ctx.moveTo(po.o, -46); ctx.lineTo(po.o, 46);
            ctx.stroke();
          }
        } else if (hz.state === 'net') {
          for (const po of hz.poles) {
            ctx.fillStyle = 'rgba(46,125,50,0.4)';
            ctx.beginPath(); ctx.arc(po.o, 0, 46, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(129,199,132,0.6)';
            ctx.lineWidth = 1.6;
            for (let k = -2; k <= 2; k++) {
              ctx.beginPath();
              ctx.moveTo(po.o + k * 16, -Math.sqrt(Math.max(0, 46 * 46 - (k * 16) * (k * 16))));
              ctx.lineTo(po.o + k * 16, Math.sqrt(Math.max(0, 46 * 46 - (k * 16) * (k * 16))));
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      } break;
      case 'firelane': {
        const cx = hz.x + Math.cos(hz.ang) * hz.len * 0.5;
        const cy = hz.y + Math.sin(hz.ang) * hz.len * 0.5;
        if (!inView(cx, cy, hz.len * 0.6 + hz.w, bounds)) continue;
        const burning = hz.state === 'burn' || hz.state === 'ignite';
        const pul = 0.5 + 0.5 * Math.sin(t * 11);
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.rotate(hz.ang);
        ctx.fillStyle = burning ? 'rgba(255,109,31,' + (0.14 + 0.08 * pul) + ')' : 'rgba(255,109,31,' + (0.08 + 0.06 * pul) + ')';
        ctx.fillRect(0, -hz.w / 2, hz.len, hz.w);
        ctx.strokeStyle = burning ? 'rgba(255,171,64,0.8)' : 'rgba(255,109,31,0.5)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([12, 9]);
        ctx.lineDashOffset = -t * 40;
        ctx.strokeRect(0, -hz.w / 2, hz.len, hz.w);
        ctx.setLineDash([]);
        if (burning) {
          ctx.strokeStyle = 'rgba(255,236,179,' + (0.5 + 0.3 * pul) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hz.len, 0); ctx.stroke();
        }
        ctx.restore();
      } break;
      case 'ember': {
        if (!inView(hz.x, hz.y, hz.r + 30, bounds)) continue;
        ctx.save();
        const g = ctx.createRadialGradient(hz.x, hz.y, 2, hz.x, hz.y, hz.r);
        g.addColorStop(0, 'rgba(255,109,31,0.4)');
        g.addColorStop(1, 'rgba(255,109,31,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, TAU); ctx.fill();
        ctx.restore();
      } break;
      case 'candle': {
        if (!inView(hz.x, hz.y, hz.r + 30, bounds)) continue;
        const col = hz.side === 'up' ? '#00e676' : '#ff1744';
        ctx.save();
        ctx.translate(hz.x, hz.y);
        if (hz.ph === 0) {
          ctx.strokeStyle = col; ctx.lineWidth = 2.4;
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 14);
          ctx.setLineDash([9, 7]);
          ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.fill();
        }
        ctx.restore();
      } break;
      case 'ringz': {
        if (!inView(hz.x, hz.y, hz.r + 60, bounds)) continue;
        const col = hz.col || '#ffc400';
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.globalAlpha = clamp(1.15 - hz.r / 900, 0.25, 1);
        ctx.strokeStyle = col; ctx.lineWidth = 20;
        ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.stroke();
        ctx.restore();
      } break;
      case 'block': {
        if (!inView(hz.x, hz.y, Math.max(hz.w, hz.h) + 60, bounds)) continue;
        if (hz.state !== 'tele') continue;
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.strokeStyle = 'rgba(0,229,255,0.75)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(-hz.w / 2, -hz.h / 2, hz.w, hz.h);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(-hz.w / 2, -hz.h / 2); ctx.lineTo(hz.w / 2, hz.h / 2);
        ctx.moveTo(hz.w / 2, -hz.h / 2); ctx.lineTo(-hz.w / 2, hz.h / 2);
        ctx.globalAlpha = 0.4;
        ctx.stroke();
        ctx.globalAlpha = 1;
        // corner survey ticks
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.moveTo(sx * hz.w / 2, sy * hz.h / 2 - sy * 12);
          ctx.lineTo(sx * hz.w / 2, sy * hz.h / 2);
          ctx.lineTo(sx * hz.w / 2 - sx * 12, sy * hz.h / 2);
        }
        ctx.stroke();
        ctx.restore();
      } break;
      case 'deed': {
        if (!inView(hz.x, hz.y, hz.r + 40, bounds)) continue;
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.globalAlpha = clamp(hz.t / 0.4, 0, 1) * 0.9;
        ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.stroke();
        ctx.globalAlpha *= 0.6;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = t * 24;
        ctx.beginPath(); ctx.arc(0, 0, hz.r * 0.78, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 26px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,213,74,0.55)';
        ctx.fillText('租', 0, 1);
        ctx.restore();
      } break;
      case 'cashbag': {
        if (!inView(hz.x, hz.y, hz.r + 30, bounds)) continue;
        ctx.save();
        ctx.translate(hz.x, hz.y);
        if (hz.state === 'arm') {
          const blink = 0.4 + 0.6 * Math.abs(Math.sin(t * (hz.armT < 0.3 ? 26 : 10)));
          ctx.strokeStyle = 'rgba(255,196,0,' + blink + ')';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      } break;
      case 'smoke': {
        if (!inView(hz.x, hz.y, hz.r + 30, bounds)) continue;
        ctx.save();
        ctx.fillStyle = 'rgba(16,12,24,0.2)';
        ctx.beginPath(); ctx.ellipse(hz.x, hz.y + 6, hz.r, hz.r * 0.6, 0, 0, TAU); ctx.fill();
        ctx.restore();
      } break;
      default: break;
    }
  }
}

export function drawAir(ctx, G, t) {
  const list = G.shaz;
  if (!list || !list.length) return;
  const bounds = getViewBounds(G, 260);
  for (const hz of list) {
    switch (hz.kind) {
      case 'scaffold': {
        const cx = hz.x + Math.cos(hz.ang) * hz.len * 0.5;
        const cy = hz.y + Math.sin(hz.ang) * hz.len * 0.5;
        if (!inView(cx, cy, hz.len * 0.6 + 200, bounds)) continue;
        for (const po of hz.poles) {
          const px = hz.x + Math.cos(hz.ang) * po.o, py = hz.y + Math.sin(hz.ang) * po.o;
          if (!inView(px, py, 140, bounds)) continue;
          if (!po.done) {
            if (hz.state === 'tele') continue; // ground pass paints the target
            // falling pole — drops the last second, shadow grows
            const k = clamp(po.ft / 1.0, 0, 1);
            const drop = 300 * k * k;
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = 'rgba(10,8,18,' + (0.3 * (1 - k)) + ')';
            ctx.beginPath(); ctx.ellipse(0, 4, 30, 10, 0, 0, TAU); ctx.fill();
            ctx.translate(0, -drop);
            ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-9, -70); ctx.lineTo(-9, 34); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(9, -70); ctx.lineTo(9, 34); ctx.stroke();
            ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 5.4;
            ctx.beginPath(); ctx.moveTo(-9, -70); ctx.lineTo(-9, 34); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(9, -70); ctx.lineTo(9, 34); ctx.stroke();
            ctx.strokeStyle = '#8d6e3f'; ctx.lineWidth = 3;
            for (const by of [-52, -18, 16]) {
              ctx.beginPath(); ctx.moveTo(-12, by); ctx.lineTo(12, by); ctx.stroke();
            }
            ctx.restore();
          } else {
            // landed stub + net bundle
            ctx.save();
            ctx.translate(px, py);
            ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-8, -22); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(8, -22); ctx.stroke();
            ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 4.6;
            ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-8, -22); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(8, -22); ctx.stroke();
            ctx.fillStyle = 'rgba(46,125,50,0.5)';
            ctx.beginPath(); ctx.arc(0, -4, 26, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(129,199,132,0.7)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(-22, -10); ctx.lineTo(22, 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-22, 2); ctx.lineTo(22, -10); ctx.stroke();
            ctx.restore();
          }
        }
      } break;
      case 'candle': {
        if (!inView(hz.x, hz.y, 150, bounds)) continue;
        let H = 0;
        if (hz.ph === 1) H = 78 * (1 - hz.phT / 0.26);
        else if (hz.ph === 2) H = 78;
        else if (hz.ph === 3) H = 78 * (0.3 + 0.7 * clamp(hz.phT / 0.26, 0, 1));
        else H = 6 * Math.sin(t * 14); // telegraph shimmer
        if (H <= 0.5) continue;
        const col = hz.side === 'up' ? '#00e676' : '#ff1744';
        ctx.save();
        ctx.translate(hz.x, hz.y);
        // candlestick pillar
        ctx.beginPath();
        ctx.roundRect(-15, -H, 30, H + 6, 5);
        ctx.fillStyle = INK; ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-12, -H + 3, 24, H, 4);
        ctx.fillStyle = col; ctx.fill();
        // tick marks climbing the body
        ctx.strokeStyle = 'rgba(13,9,25,0.5)'; ctx.lineWidth = 2;
        for (let yy = -H + 12; yy < -4; yy += 14) {
          ctx.beginPath(); ctx.moveTo(-8, yy); ctx.lineTo(8, yy); ctx.stroke();
        }
        // wick flame
        ctx.fillStyle = '#fff8e1';
        ctx.beginPath(); ctx.arc(0, -H - 4, 4.4, 0, TAU); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, -H - 4, 2.2, 0, TAU); ctx.fill();
        ctx.restore();
      } break;
      case 'block': {
        if (hz.state === 'tele') continue;
        if (!inView(hz.x, hz.y, Math.max(hz.w, hz.h) + 140, bounds)) continue;
        let H = 96;
        if (hz.state === 'rise') H = 96 * clamp(hz.riseT / 0.45, 0, 1);
        ctx.save();
        ctx.translate(hz.x, hz.y);
        // slab body
        ctx.beginPath();
        ctx.roundRect(-hz.w / 2, -H, hz.w, H + 8, 4);
        ctx.fillStyle = INK; ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-hz.w / 2 + 3, -H + 3, hz.w - 6, H + 2, 3);
        ctx.fillStyle = hz.state === 'boom' ? '#ff8a65' : '#455a64'; ctx.fill();
        // window grid
        ctx.fillStyle = hz.state === 'boom' ? '#ffe0b2' : 'rgba(0,229,255,0.55)';
        for (let wx = -hz.w / 2 + 14; wx < hz.w / 2 - 10; wx += 26) {
          for (let wy = -H + 14; wy < -8; wy += 24) {
            ctx.fillRect(wx, wy, 12, 10);
          }
        }
        // roof lip
        ctx.fillStyle = '#263238';
        ctx.fillRect(-hz.w / 2 - 4, -H - 6, hz.w + 8, 8);
        ctx.restore();
      } break;
      case 'firelane': {
        if (hz.state !== 'burn' && hz.state !== 'ignite') continue;
        const cx = hz.x + Math.cos(hz.ang) * hz.len * 0.5;
        const cy = hz.y + Math.sin(hz.ang) * hz.len * 0.5;
        if (!inView(cx, cy, hz.len * 0.6 + 80, bounds)) continue;
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.rotate(hz.ang);
        // flame licks streaming along the lane
        for (let i = 0; i < 9; i++) {
          const o = (i * 127 + t * 190) % hz.len;
          const lat = Math.sin(i * 2.7 + t * 6) * hz.w * 0.3;
          const fh = 16 + 9 * Math.sin(t * 13 + i * 1.7);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,109,31,0.85)' : 'rgba(255,196,0,0.8)';
          ctx.beginPath();
          ctx.moveTo(o - 7, lat);
          ctx.quadraticCurveTo(o, lat - fh, o + 7, lat);
          ctx.quadraticCurveTo(o, lat + 4, o - 7, lat);
          ctx.fill();
        }
        // neon signposts at both lane mouths
        for (const o of [0, hz.len]) {
          ctx.save();
          ctx.translate(o, -hz.w / 2 - 6);
          ctx.strokeStyle = INK; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -26); ctx.stroke();
          ctx.fillStyle = '#b3261e';
          ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(-13, -46, 26, 22, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffe0b2';
          ctx.font = '700 13px "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('火', 0, -34);
          ctx.restore();
        }
        ctx.restore();
      } break;
      case 'smoke': {
        if (!inView(hz.x, hz.y, hz.r + 60, bounds)) continue;
        const fade = clamp(hz.life - hz.t, 0, 1);
        ctx.save();
        ctx.translate(hz.x, hz.y);
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + hz.t * 0.6 + i;
          const rr = hz.r * (0.4 + 0.16 * ((i * 37) % 10) / 10);
          ctx.fillStyle = 'rgba(120,116,132,' + (0.34 * fade) + ')';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rr * 0.7, Math.sin(a) * rr * 0.45 - 10, hz.r * 0.42, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      } break;
      case 'cashbag': {
        if (hz.state === 'boom') continue;
        if (!inView(hz.x, hz.y, 60, bounds)) continue;
        ctx.save();
        ctx.translate(hz.x, hz.y);
        // the money bag itself
        ctx.beginPath(); ctx.arc(0, -6, 15, 0, TAU);
        ctx.fillStyle = '#8d6e3f'; ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#6d4c2f';
        ctx.beginPath(); ctx.moveTo(-6, -17); ctx.lineTo(6, -17); ctx.lineTo(3, -23); ctx.lineTo(-3, -23); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffc400';
        ctx.font = '700 14px Fredoka, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, -5);
        ctx.restore();
      } break;
      default: break;
    }
  }
}

/* ---------------- module surface ---------------- */
export default {
  SUPER_DEFS, SUPER_META,
  updateSuper, updateGunman, updateClone, modTick,
  applyRepeatBoss, updateHazards, hazard, crewShieldOn, sbSkill,
  drawSuperBody, drawGunman, drawClone, drawGround, drawAir,
};
