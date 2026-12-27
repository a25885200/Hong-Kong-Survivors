/* ============================================================
   ENEMIES — HK cartoon foes + milestone bosses + wave director
   lantern / cooker swarmers · shutter-golem & scaffold bulwarks ·
   neon-sign snipers · 古惑仔 knife gangster · Teslun EV rammer ·
   白卡佬 shirt-swinging man · 野豬 boar charger
   Bosses: 紅VAN霸王 · 点心皇 · Happy伯&屯門娜娜 dance duo · 成龍-style
   太極拳 action master. Every telegraphed attack resolves damage from
   the SAME phase/angle transform its renderer draws from (see the
    per-type updateX functions), and publishes `e.atkDbg` descriptors
    the F3 debug overlay draws — visual-to-hitbox sync is verifiable.
    The scaled sprint bosses (bossho / bossnana / bossjacky) draw their
    body art in design units and multiply by e.bs, so visuals, telegraphs
    and hitboxes share ONE scale source. Every `boss` entity also runs
    the unified highlight system: ground threat ring, silhouette rim,
    overhead crown + HP bar, and a screen-edge off-screen pointer.
    ============================================================ */
import { TAU, clamp, lerp, rand, randi, pick, dist, dist2, angDiff, rollFractionalCount, Pool, getViewBounds, inView } from './engine.js';
import { CFG } from './config.js';
import { Particles } from './particles.js';
import W from './weapons.js';
import A from './audio.js';
import SB from './superboss.js';

const INK = '#120d1d';
const sfxThrottle = { t: 0 };
function hitSfx(name, vol) { if (sfxThrottle.t <= 0) { A.sfx(name); sfxThrottle.t = 0.05; } }

const WEAPON_AILMENTS = {
  0: 'shock', 1: 'slow', 2: 'curse', 3: 'stun',
  4: 'fear', 5: 'crush', 6: 'bleed', 8: 'poison',
};

const DEFS = {
  lantern:  { r: 14, hp: 18,  spd: [116, 146], dmg: 6,  xp: 1, kb: 190 },
  cooker:   { r: 16, hp: 34,  spd: [84, 104],  dmg: 8,  xp: 2, kb: 170 },
  golem:    { r: 30, hp: 175, spd: [46, 58],   dmg: 14, xp: 5, kb: 90,  shield: true },
  scaffold: { r: 44, hp: 480, spd: [38, 48],   dmg: 20, xp: 9, kb: 26,  shield: true, brute: true },
  spirit:   { r: 26, hp: 78,  spd: [66, 80],   dmg: 12, xp: 6, kb: 140 },
  /* --- sprint roster: telegraph → active → recovery state machines --- */
  gangster: { r: 18, hp: 54,  spd: [108, 128], dmg: 8,  xp: 3, kb: 160 },
  teslun:   { r: 34, hp: 96,  spd: [76, 88],   dmg: 16, xp: 5, kb: 120 },
  shirtman: { r: 17, hp: 62,  spd: [96, 118],  dmg: 9,  xp: 4, kb: 150 },
  boar:     { r: 24, hp: 145, spd: [76, 92],   dmg: 15, xp: 7, kb: 110, brute: true },
  bossvan:  { r: 64, hp: 2000, spd: 170, dmg: 26, xp: 180, kb: 10, brute: true, boss: true },
  bossdimsum: { r: 76, hp: 1000, spd: 55, dmg: 9, xp: 295, kb: 10, brute: true, boss: true },
  bossho:   { r: 56, hp: 1500, spd: 92, dmg: 43, xp: 320, kb: 10, brute: true, boss: true },
  bossnana: { r: 52, hp: 1000, spd: 96, dmg: 32, xp: 310, kb: 10, brute: true, boss: true },
  bossjacky:{ r: 54, hp: 2000, spd: 220, dmg: 78, xp: 760, kb: 10, brute: true, boss: true },
  jiangshi: { r: 15, hp: 70, spd: 150, dmg: 14, xp: 0, kb: 150 },
  /* --- Super Boss summon roster (spawned by superboss.js) --- */
  gunman:    { r: 20, hp: 96, spd: [96, 118], dmg: 12, xp: 7, kb: 140 },
  bossclone: { r: 40, hp: 1, spd: 130, dmg: 30, xp: 90, kb: 10, brute: true, boss: true },
};

/* ---------------- boss scale & identity ----------------
   BOSS_DESIGN_R — the design-time collision radii the sprint bosses'
   body art was drawn against. spawnEnemy stores e.bs = r / designR, and
   drawHo / drawNana / drawJacky multiply their body, telegraph and leg
   geometry by e.bs while every hit radius in updateHo / updateNana /
   updateJacky scales by the SAME factor — one source of truth keeps
   visuals and colliders in 1:1 parity at any boss scale.
   BOSS_META — identity table (banner names, highlight colors) shared by
   the wave director, the HUD boss bar, and the boss highlight system. */
const BOSS_DESIGN_R = { bossho: 34, bossnana: 30, bossjacky: 30 };

export const BOSS_META = {
  bossvan:    { name: '紅VAN霸王', en: 'TURBO RED MINIBUS', col: '#ff1744', rgb: '255,23,68' },
  bossdimsum: { name: '點心皇', en: 'KING OF DIM SUM', col: '#ffc400', rgb: '255,196,0' },
  bossho:     { name: 'Happy伯', en: 'PLAZA DANCE DUO', col: '#ff2a85', rgb: '255,42,133' },
  bossnana:   { name: '屯門娜娜', en: 'PLAZA DANCE DUO', col: '#ff2a85', rgb: '255,42,133' },
  bossjacky:  { name: 'Jackie Chan', en: 'MASTER OF KUNG FU', col: '#00e5ff', rgb: '0,229,255' },
  duo:        { name: 'Happy伯 & 屯門娜娜', en: 'PLAZA DANCE DUO', col: '#ff2a85', rgb: '255,42,133' },
};

/* Meta lookup covering both the sprint bosses and the four Super
   Bosses — the director, the HUD boss bar and the highlight system
   all resolve identity through this one table. */
function metaFor(type) { return BOSS_META[type] || SB.SUPER_META[type] || null; }

/* ---------------- spawning ---------------- */
export function spawnEnemy(G, type, x, y, opts = {}) {
  const EN = CFG.enemy;
  const d = DEFS[type] || SB.SUPER_DEFS[type];
  if (!d) return null;
  if (G.enemies.length > EN.cap && !d.boss) return null;
  const m = 1 + G.time / 60 * EN.hpRampPerMin;
  const elite = opts.elite || (Math.random() < EN.eliteChance && !d.boss);
  const e = {
    type, x, y, vx: 0, vy: 0, kx: 0, ky: 0,
    r: d.r * (elite ? 1.32 : 1),
    hp: d.hp * (EN.hpBase || 1) * m * (elite ? EN.eliteHp : 1) * (d.superBoss ? (EN.superBossHpMult || 1) : d.boss ? (EN.bossHpMult || 1) : 1) * (opts.hpMul || 1),
    maxHp: 0, spd: rand(d.spd[0] || d.spd, d.spd[1] || d.spd) * (1 + Math.min(EN.spdRampCap, G.time / 600 * 0.3)) * (d.superBoss ? (EN.superBossSpdMult || 1) : 1),
    dmg: d.dmg * (d.superBoss ? (EN.superBossDmgMult || 1) : 1), xp: d.xp * (elite ? EN.eliteXp : 1),
    kb: d.kb, shield: !!d.shield, brute: !!d.brute, boss: !!d.boss, superBoss: !!d.superBoss,
    facing: 0, flash: 0, stunT: 0, hitCd: 0, orbCd: 0, dashCd: 0, burnT: 0, cagedT: 0,
    dazeT: 0, slowT: 0, bleedT: 0, bleedDps: 0, bleedAcc: 0, bleedLabelT: 0, calAcc: 0,
    poisonT: 0, poisonDps: 0, poisonAcc: 0, poisonLabelT: 0, fearT: 0, curseT: 0, curseMul: 1,
    armorBreak: false, elite: !!elite, seed: rand(100),
    phase: 'move', phT: 0, aim: 0, charge: null, hopT: rand(TAU),
    atkCd: rand(0.6, 1.4), tickT: 0, sweepHit: false, atkDbg: null,
    /* boss visual scale — 1 for every non-scaled entity; the sprint
       bosses render their design-unit art through this multiplier. */
    bs: (BOSS_DESIGN_R[type] || d.designR) ? d.r / (BOSS_DESIGN_R[type] || d.designR) : 1,
  };
  e.maxHp = e.hp;
  G.enemies.push(e);
  return e;
}

function weightedType(G) {
  const t = G.time;
  const w = [];
  w.push(['lantern', t < 50 ? 3 : 2]);
  w.push(['cooker', t < 50 ? 1 : 2]);
  if (t > 50) w.push(['golem', t < 130 ? 1.2 : 1.6]);
  if (t > 130) w.push(['spirit', 1 + (t > 210 ? 0.2 : 0)]);
  if (t > 210) w.push(['scaffold', 1]);
  /* Sprint roster — staggered unlock so the street layer builds up. */
  if (t > 70) w.push(['gangster', t < 140 ? 1.1 : 1.5]);
  if (t > 100) w.push(['teslun', t < 170 ? 0.8 : 1.2]);
  if (t > 150) w.push(['shirtman', t < 220 ? 0.9 : 1.3]);
  if (t > 190) w.push(['boar', t < 260 ? 0.85 : 1.25]);
  let tot = 0; for (const q of w) tot += q[1];
  let r = Math.random() * tot;
  for (const q of w) { r -= q[1]; if (r <= 0) return q[0]; }
  return 'lantern';
}

function ringPos(G) {
  const R0 = Math.max(G.vw, G.vh) * 0.5 + 130;
  const a = rand(TAU);
  return {
    x: clamp(G.player.x + Math.cos(a) * R0, 60, 3540),
    y: clamp(G.player.y + Math.sin(a) * R0, 60, 2640),
  };
}

/* ---------------- spawn ramp + pickup drop budget ----------------
   ONE source of truth for the spawn interval and the late-game loot
   pacing built on top of it:

   · currentSpawnInterval — the interval the director uses at G.time,
     walking spawnBase → spawnFloor as the run ages.
   · spawnRampProgress — normalised ramp progress t ∈ [0,1]: 0 at
     spawnBase, exactly 1 the instant the interval hits spawnFloor
     (~468s at the default 0.0016 ramp), pinned thereafter.
   · nonXpDropMult — the time-scaled multiplier for EVERY non-XP utility
     drop (bun / xiaolongbao / magnet / refresh): 1 → nonXpDropMinMult
     as t goes 0 → 1. XP coins and jade ride untouched, so leveling
     speed never gets penalised while waves intensify.

   Pickup capacity funnels through ONE entry point — pushPickup():
   · below pickupCap it appends;
   · AT pickupCap it first frees a slot: merge a nearby XP pair into one
     higher-value coin (total XP conserved), else evict the oldest non-XP
     pickup (last resort: oldest XP) — so a full street of uncollected
     buns can never choke XP coins out of dying enemies;
   · canSpawnNonXp() soft-gates utility drops at pickupCap − xpReserve,
     keeping dedicated headroom for the XP stream. */

export function currentSpawnInterval(G) {
  const EN = CFG.enemy;
  const time = Number.isFinite(G.time) ? G.time : 0;
  return clamp(EN.spawnBase - time * EN.spawnRamp, EN.spawnFloor, EN.spawnBase);
}

export function spawnRampProgress(G) {
  const EN = CFG.enemy;
  const span = EN.spawnBase - EN.spawnFloor;
  if (!(span > 0)) return 0; // degenerate ramp — the interval never shrinks
  return clamp((EN.spawnBase - currentSpawnInterval(G)) / span, 0, 1);
}

export function nonXpDropMult(G) {
  const min = CFG.economy.nonXpDropMinMult;
  return lerp(1, Number.isFinite(min) ? clamp(min, 0, 1) : 1, spawnRampProgress(G));
}

export function isXpKind(kind) { return kind === 'coin' || kind === 'jade'; }

/* Merge the first XP pair found within xpMergeR — the survivor keeps its
   kind and position and absorbs the value, so total XP is conserved
   exactly while one slot opens up. O(n), early-exit. */
function mergeNearbyXp(G) {
  const pk = G.pickups;
  const R2 = CFG.economy.xpMergeR * CFG.economy.xpMergeR;
  let last = null;
  for (let i = 0; i < pk.length; i++) {
    const q = pk[i];
    if (!isXpKind(q.kind)) { last = null; continue; }
    if (last && dist2(last.x, last.y, q.x, q.y) < R2) {
      last.val = (Number(last.val) || 0) + (Number(q.val) || 0);
      pk.splice(i, 1);
      return true;
    }
    last = q;
  }
  return false;
}

/* Evict the oldest non-XP pickup (largest accumulated age t); if the
   street is all XP, evict the oldest XP coin as the final unblock. O(n). */
function evictOldestNonXp(G) {
  const pk = G.pickups;
  let idx = -1, oldest = -1;
  for (let i = 0; i < pk.length; i++) {
    const q = pk[i];
    if (isXpKind(q.kind)) continue;
    if (q.t > oldest) { oldest = q.t; idx = i; }
  }
  if (idx < 0) {
    for (let i = 0; i < pk.length; i++) {
      if (pk[i].t > oldest) { oldest = pk[i].t; idx = i; }
    }
  }
  if (idx < 0) return false; // empty field — nothing to evict
  pk.splice(idx, 1);
  return true;
}

/* Guarantee one free slot for an incoming pickup at/over the hard cap. */
export function reserveXpSlot(G) {
  if (G.pickups.length < CFG.economy.pickupCap) return true;
  return mergeNearbyXp(G) || evictOldestNonXp(G);
}

/* The single loot entry point. Returns false only if the field were empty
   at cap (impossible in practice) — callers treat it as "full". */
export function pushPickup(G, pk) {
  if (G.pickups.length < CFG.economy.pickupCap) { G.pickups.push(pk); return true; }
  if (!reserveXpSlot(G)) return false;
  G.pickups.push(pk);
  return true;
}

/* Non-XP utility drops soft-stop here so the XP reserve stays usable. */
export function canSpawnNonXp(G) {
  const ec = CFG.economy;
  const reserve = Math.min(Math.max(0, ec.xpReserve || 0), ec.pickupCap);
  return G.pickups.length < ec.pickupCap - reserve;
}

export function updateDirector(G, dt) {
  const dir = G.dir;
  const EN = CFG.enemy;
  dir.spawnT -= dt;
  if (dir.spawnT <= 0) {
    const t = G.time;
    dir.spawnT = currentSpawnInterval(G);
    const n = 1 + Math.floor(t / EN.spawnPer);
    for (let i = 0; i < n; i++) {
      const pos = ringPos(G);
      spawnEnemy(G, weightedType(G), pos.x + rand(-30, 30), pos.y + rand(-30, 30));
    }
  }
  /* Ordered boss rotation — every bossEvery seconds the street pays out
     in a FIXED order: 紅VAN霸王 → 点心皇 → Happy伯&屯門娜娜 → 太極拳
     action master → ONE SUPER BOSS, then the four normal bosses return
     (cycle 1+) wearing a repeat palette + 1-2 elite modifiers. The
     Super Boss slot rotates 10號波 → 賊王 → 誠哥 → 陳浩南 across
     cycles and the whole rotation loops cleanly forever. */
  if (G.time >= dir.nextBoss && !G.boss) {
    const BR = CFG.bossRotation;
    const cyc = Math.floor(dir.bossCount / 5);
    const slot = dir.bossCount % 5;
    const kind = slot < 4 ? BR.normal[slot] : BR.superboss[cyc % BR.superboss.length];
    const pos = ringPos(G);
    const hpMul = 1 + dir.bossCount * EN.bossHpStep;
    dir.bossCount++; dir.nextBoss += EN.bossEvery;
    if (kind === 'duo') {
      const dm = metaFor('duo');
      // wider duo spacing - the scaled-up bodies must not spawn overlapped
      const ho = spawnEnemy(G, 'bossho', pos.x - 104, pos.y, { hpMul });
      const na = spawnEnemy(G, 'bossnana', pos.x + 104, pos.y, { hpMul });
      if (ho && na) {
        G.boss = ho;
        G.bossDuo = { a: ho, b: na };
        G.bossIntro = { cn: dm.name, en: dm.en, col: dm.col };
        G.bossIntroT = 3.2;
        bossIntroFx(G, ho); bossIntroFx(G, na);
        A.sfx('bossroar');
        // returning duo evolves together — one shared mod roll
        if (cyc >= 1) {
          SB.applyRepeatBoss(G, ho, cyc, slot);
          SB.applyRepeatBoss(G, na, cyc, slot, ho.mods);
        }
        sfxThrottle.t -= dt;
        return;
      }
    }
    const e = spawnEnemy(G, kind, pos.x, pos.y, { hpMul });
    if (e) {
      const m = metaFor(kind);
      G.boss = e;
      G.bossIntro = { cn: m.name, en: m.en, col: m.col };
      G.bossIntroT = 3.2;
      bossIntroFx(G, e);
      if (e.superBoss) {
        // Super Boss entrance — the super-roar over its own signature
        G.flashCol = m.col;
        G.cam.addShake(8);
        A.sfx('superoar');
        A.sfx(SB.SUPER_DEFS[kind].intro);
      } else {
        A.sfx('bossroar');
      }
      if (kind === 'spthief') e.crewShield = true; // 大茶飯護盾 flag
      // cycle 1+ repeat evolution — palette shift + elite modifiers
      if (cyc >= 1) SB.applyRepeatBoss(G, e, cyc, slot);
    }
  }
  sfxThrottle.t -= dt;
}

/* Boss entrance cue — shockwave rings, smoke plume, danger wash. Shake
   and the red wash layer once per call, so a duo's twin entrances chain
   into one dramatic double-take. */
function bossIntroFx(G, e) {
  G.flashT = 0.45; G.flashCol = '#ff1744'; // danger wash — royalty has entered the market
  Particles.ring(e.x, e.y, '#ff1744', 160, 10);
  Particles.ring(e.x, e.y, '#ffc400', 100, 6);
  Particles.smoke(e.x, e.y, 6);
}

/* Boss health-bar descriptor for the HUD — the duo reports AGGREGATE
   HP across both members (name flips to the survivor's "FINAL ACT"
   once one drops). Single bosses map through the meta table. */
export function bossBarInfo(G) {
  const b = G.boss;
  if (!b || b.hp <= 0) return null;
  if (G.bossDuo) {
    const m = G.bossDuo;
    const both = m.a.hp > 0 && m.b.hp > 0;
    const hp = Math.max(0, m.a.hp) + Math.max(0, m.b.hp);
    const name = both ? 'Happy伯 & 屯門娜娜 · PLAZA DANCE DUO'
      : m.a.hp > 0 ? 'Happy伯 · FINAL ACT' : '屯門娜娜 · FINAL ACT';
    return { key: 'duo', name, frac: hp / (m.a.maxHp + m.b.maxHp), pal: m.a.pal || null, mods: m.a.mods || null, super: false };
  }

  const bm = metaFor(b.type);
  return {
    key: b.type, name: bm ? bm.name + ' · ' + bm.en : b.type, frac: b.hp / b.maxHp,
    pal: b.pal || null, mods: b.mods || null, super: !!b.superBoss,
  };
}

/* ---------------- damage ---------------- */
const WEAPON_BASE_CHANCE = { 0: 0.35, 1: 1, 2: 1, 3: 0.40, 4: 0.35, 5: 0.40, 6: 1, 8: 1 };
const BLEED_BASE_MAX_STACKS = 5;

export function applyAilment(G, e, weaponIndex, hitDmg = 0) {
  if (!e || e.hp <= 0 || weaponIndex === undefined) return;
  const ailment = WEAPON_AILMENTS[weaponIndex];
  if (!ailment) return;
  const base = WEAPON_BASE_CHANCE[weaponIndex] || 0;
  const bonus = G.stats.ailmentChance || 0;
  let effectiveChance = clamp(base * (1 + bonus), 0, 1);

  /* Debuff / debt cards can push these below zero — floor both so DoT and
     chain ticks never invert into enemy healing. */
  let effect = Math.max(0, 1 + (G.stats.ailmentEffect || 0));
  let duration = Math.max(0, 1 + (G.stats.ailmentDuration || 0));

  /* Ailment resistance — normal bosses soak 40% of chance / duration /
     effectiveness, Super Bosses 65%. NaN-safe against debt cards. */
  const R = e.superBoss ? CFG.enemy.superBossResist : e.boss ? CFG.enemy.bossResist : null;
  if (R) {
    const rc = Number.isFinite(R.chance) ? clamp(R.chance, 0, 1) : 0;
    const re = Number.isFinite(R.effect) ? clamp(R.effect, 0, 1) : 0;
    const rd = Number.isFinite(R.duration) ? clamp(R.duration, 0, 1) : 0;
    effectiveChance *= 1 - rc;
    effect *= 1 - re;
    duration *= 1 - rd;
  }
  if (Math.random() > effectiveChance) return;
  switch (ailment) {
    case 'shock': {
      let chained = 0;
      const chainDamage = hitDmg * (0.42 * effect);
      for (const other of G.enemies) {
        if (chained >= 3 || other === e || other.hp <= 0) continue;
        if (dist2(e.x, e.y, other.x, other.y) > 260 * 260) continue;
        G.zaps = G.zaps || [];
        G.zaps.push({ x1: e.x, y1: e.y - 8, x2: other.x, y2: other.y - 8, t: 0.18, seed: rand(10) });
        damageEnemy(G, other, chainDamage, { src: 'shock', ang: Math.atan2(e.y - other.y, e.x - other.x), kb: 0.45 });
        chained++;
      }
      A.sfx('zap');
      break;
    }
    case 'bleed': {
      const bleedDpsPerStack = W.pool(G, weaponIndex) * 0.1 * effect;
      const maxStacks = Math.ceil(BLEED_BASE_MAX_STACKS * effect);
      e.bleedT = 4.5 * duration;
      const stacks = e.bleedStacks || 0;
      if (stacks < maxStacks) {
        e.bleedDps = (e.bleedDps || 0) + bleedDpsPerStack;
        e.bleedStacks = stacks + 1;
      }
      break;
    }
    case 'poison': {
      const poisonDps = W.pool(G, weaponIndex) * effect;
      e.poisonT = Math.max(e.poisonT || 0, 5 * duration);
      e.poisonDps = Math.max(e.poisonDps || 0, poisonDps);
      break;
    }
    case 'slow':
      e.slowT = Math.max(e.slowT || 0, 3.8 * duration);
      break;
    case 'stun':
      e.stunT = Math.max(e.stunT || 0, 0.65 * duration);
      break;
    case 'fear':
      e.fearT = Math.max(e.fearT || 0, 2.6 * duration);
      break;
    case 'curse':
      e.curseT = Math.max(e.curseT || 0, 5 * duration);
      e.curseMul = Math.min(e.curseMul || 1, Math.max(0, 1 - 0.30 * effect));
      break;
    case 'crush': {
      const crushDamage = hitDmg * (0.55 * effect);
      damageEnemy(G, e, crushDamage, { src: 'crush', ang: Math.atan2(G.player.y - e.y, G.player.x - e.x), kb: 1.8, heavy: true });
      A.sfx('clang');
      break;
    }
  }
  G.ailmentPop = G.ailmentPop || true;
}

/* Unified damage entry point.
   opt.ang convention — direction FROM the enemy TOWARD the attacker:
     · shield check: enemy blocked when it FACES the attacker
     · knockback:    pushed along ang + π (away from the attacker)
     · contact FX:   spark fan placed at the hurtbox edge facing the weapon
   Callers that used to pass source→enemy angles now pass the flipped
   enemy→source vector, so one convention serves every weapon. */
export function damageEnemy(G, e, dmg, opt = {}) {
  if (!e.alive && e.hp <= 0) return;
  let d = dmg;
  if (e.cagedT > 0 && opt.src === 'tal') d *= 2;
  if (e.burnT > 0) d *= 1.25;
  // fallback (no explicit ang): direction from the enemy toward the source point
  const angToAtt = opt.ang !== undefined ? opt.ang : Math.atan2((opt.sy ?? e.y + 1) - e.y, (opt.sx ?? e.x + 1) - e.x);
  if (e.shield && !e.armorBreak && angDiff(e.facing, angToAtt) < 1.05) {
    d *= 0.22;
    Particles.sparks(e.x + Math.cos(angToAtt) * e.r, e.y + Math.sin(angToAtt) * e.r - 8, '#cfd8dc', 5, 200);
    A.sfx('clink');
    dmg = d;
  }
  // 大茶飯護盾 — the heist shield soaks 28% while the crew lives
  if (e.crewShield && SB.crewShieldOn(e)) d *= 0.72;
  const cc = G.stats.crit !== undefined ? G.stats.crit : 0.1;
  const crit = opt.crit !== undefined ? !!opt.crit : Math.random() < cc;
  // negative critDmg (debt) floors at 0 — crits whiff, they never heal
  if (crit) d *= Math.max(0, G.stats.critDmg !== undefined ? G.stats.critDmg : 1.85);
  e.hp -= d; e.flash = 0.06;
  // knockback = AWAY from the attacker (ang points at the attacker)
  const kb = e.kb * (opt.kb ?? 1);
  e.kx -= Math.cos(angToAtt) * kb; e.ky -= Math.sin(angToAtt) * kb;
  /* Contact-point impact juice — a directional spark fan at the exact spot
     the weapon edge crosses the hurtbox, plus a throttled micro hit-stop on
     heavy/crit blows so the impact punches without stuttering fast weapons. */
  if (opt.heavy || crit) {
    const cx = e.x + Math.cos(angToAtt) * e.r * 0.85;
    const cy = e.y + Math.sin(angToAtt) * e.r * 0.85 - 6;
    Particles.sparks(cx, cy, crit ? '#ffd54a' : '#ffe9a0', crit ? 4 : 3, 240);
    if ((G.hitstopCd || 0) <= 0) { G.hitstopCd = 0.14; G.hitstop = Math.max(G.hitstop, 0.018); }
  }
  if (crit || e.boss) Particles.dnum(e.x + rand(-6, 6), e.y - e.r - 4, Math.round(d), crit ? '#ffd54a' : (opt.src === 'tal' ? '#ffe9a0' : '#fff'), crit);
  if (crit) { A.sfx('crit'); } else hitSfx('hit'); // crits ping + flash — the camera only moves for player damage and weapon-skill impacts
  if (opt.weapon !== undefined) applyAilment(G, e, opt.weapon, d);
  if (e.hp <= 0) killEnemy(G, e, opt);
}

function killEnemy(G, e, opt) {
  e.hp = 0; e.alive = false;
  G.kills++;
  Particles.confetti(e.x, e.y - 6, e.boss ? 26 : (e.elite ? 14 : 7));
  Particles.smoke(e.x, e.y, e.boss ? 8 : 3);
  if (e.boss && !e.cloneOf) { // twin-clone shades loot as elites, not kings
    G.bossKills = (G.bossKills || 0) + 1; // leaderboard telemetry — every true king dropped
    A.sfx('boom');
    A.sfx('victory'); // fanfare layered over the boom — the market owes you one
    G.flashT = 0.5; G.flashCol = '#ffc400'; // gold triumph wash
    Particles.callout(e.x, e.y - e.r - 26, 'K.O.!', '#ffc400');
    dropPickups(G, e, e.xp);
    // lucky red treasure chest — boss loot always earns a slot: pushPickup
    // merges/evicts to make room when the street sits at pickupCap
    pushPickup(G, { kind: 'chest', x: e.x + rand(-20, 20), y: e.y + rand(-20, 20), vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
    /* Duo boss bookkeeping — EACH member drops its own chest, and the
       fight continues until the last one drops: the survivor inherits
       G.boss (and the bar flips to their "FINAL ACT" name) with an
       encore roar. */
    if (G.bossDuo) {
      const m = G.bossDuo;
      if (m.a.hp > 0 || m.b.hp > 0) {
        G.boss = m.a.hp > 0 ? m.a : m.b;
        A.sfx('bossroar');
        G.flashT = 0.4; G.flashCol = '#ff1744';
        return;
      }
      G.bossDuo = null;
    }
    G.boss = null;
    A.sfx('chest');
    return;
  }
  A.sfx('die');
  dropPickups(G, e, e.xp);
  // Ghost-Money Vortex converts fallen foes into hopping jiangshi —
  // "More Spirits" summon stacks add conversion rolls + raise the cap.
  /* Ghost-Money vortex conversion — tested against the vortex's DRAWN
     ellipse metric (rx=r, ry=0.75r), not a circle wider than the storm. */
  const v = G.vortex;
  let inVortex = false;
  if (v && v.t > 0 && G.stats) {
    const vdx = (e.x - v.x) / v.r, vdy = (e.y - v.y) / (v.r * 0.75);
    inVortex = vdx * vdx + vdy * vdy < 1;
  }
  if (inVortex) {
    const sc = CFG.summon;
    const summons = G.stats.summons || 0;
    const cap = sc.minionCap + rollFractionalCount(sc.capPerStack * summons);
    const rolls = 1 + rollFractionalCount(sc.rollsPer * summons);
    const jd = DEFS.jiangshi;
    for (let k = 0; k < rolls; k++) {
      if (G.minions.length >= cap) break;
      if (Math.random() >= sc.vortexP) continue;
      G.minions.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: jd.r, hp: jd.hp, maxHp: jd.hp, dmg: jd.dmg, spd: jd.spd, t: 18, hopT: rand(TAU), seed: rand(10), facing: 0, flash: 0, target: null, atkCd: 0 });
      A.sfx('jiangshi');
      Particles.callout(e.x, e.y - 24, '殭屍!', '#00e676');
    }
  }
}

export function dropPickups(G, e, xp) {
  /* ★ BUFFED coin economy: clamp(round(xp/2), 3, 6) — every kill now
     showers 3-6 coins so early/mid progression feels snappy. Lucky Sweep
     (dropRate) scales bun / xiaolongbao / magnet / bonus-jade loot
     probability, and the time-scaled utility decay tapers the four
     non-XP rolls as the spawn ramp approaches spawnFloor. */
  const ec = CFG.economy;
  const dr = (G.stats && G.stats.dropRate) || 1;
  /* XP-value guard — elite ×6 / boss chunks must never feed NaN, 0 or
     negative XP into a coin (late-game HP/XP scaling stays finite). */
  const xpVal = Number.isFinite(xp) && xp > 0 ? xp : 1;
  const n = clamp(Math.round(xpVal / Math.max(1, ec.coinDiv)), ec.coinMin, ec.coinMax);
  for (let i = 0; i < n; i++) {
    const jade = e.elite && i === 0;
    const val = jade ? CFG.xp.jadeVal : Math.max(1, Math.min(ec.coinXpCap, Math.round(xpVal / n)));
    /* pushPickup, not a raw push: at pickupCap a merge/evict frees a slot
       instead of silently dropping the kill's XP stream. */
    if (!pushPickup(G, {
      kind: jade ? 'jade' : 'coin',
      x: e.x, y: e.y, vx: rand(-130, 130), vy: rand(-160, 40),
      seed: rand(10), t: 0, magnet: false, val,
    })) break;
  }
  /* ★ Time-scaled utility decay — bun / xiaolongbao / magnet / refresh
     taper toward nonXpDropMinMult as the spawn interval walks down to
     spawnFloor; canSpawnNonXp() keeps the XP reserve clear so the
     clutter they leave behind can never crowd out coins or jade. */
  const util = nonXpDropMult(G);
  const room = canSpawnNonXp(G);
  if (room && !e.elite && Math.random() < ec.bunRate * dr * util) pushPickup(G, { kind: 'bun', x: e.x + rand(-14, 14), y: e.y + rand(-14, 14), vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
  if (room && !e.elite && Math.random() < ec.xiaolongbaoRate * dr * util) pushPickup(G, { kind: 'xiaolongbao', x: e.x + rand(-14, 14), y: e.y + rand(-14, 14), vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
  if (room && !e.elite && Math.random() < ec.magnetRate * dr * util) pushPickup(G, { kind: 'magnet', x: e.x, y: e.y, vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
  // XP jade — exempt from both the decay and the utility soft gate.
  if (!e.elite && Math.random() < ec.jadeRate * dr) pushPickup(G, { kind: 'jade', x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), vx: rand(-80, 80), vy: rand(-100, 20), seed: rand(10), t: 0, magnet: false, val: CFG.xp.jadeVal });
  /* ★ Extremely rare world drop — the prismatic +1 Card Refresh badge.
     Scales with Lucky Sweep (dropRate) and the utility decay. */
  if (room && Math.random() < ec.refreshRate * dr * util) pushPickup(G, { kind: 'refresh', x: e.x + rand(-12, 12), y: e.y + rand(-12, 12), vx: rand(-60, 60), vy: rand(-90, 10), seed: rand(10), t: 0, magnet: false });
}

/* ---------------- AI update ---------------- */
export function update(G, dt) {
  const p = G.player;
  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    e.flash = Math.max(0, e.flash - dt);
    e.hitCd -= dt; e.orbCd -= dt; e.dashCd -= dt;
    e.burnT = Math.max(0, e.burnT - dt);
    e.cagedT = Math.max(0, e.cagedT - dt);
    e.dazeT = Math.max(0, e.dazeT - dt);
    e.slowT = Math.max(0, e.slowT - dt);
    e.fearT = Math.max(0, (e.fearT || 0) - dt);
    e.curseT = Math.max(0, (e.curseT || 0) - dt);
    // Deep Bleed DoT (Old Ox cleaver)
    if (e.bleedT > 0) {
      e.bleedT -= dt;
      e.bleedAcc += e.bleedDps * dt * (e.burnT > 0 ? 1.25 : 1);
      if (e.bleedAcc >= 1) {
        const bd = Math.floor(e.bleedAcc); e.bleedAcc -= bd;
        e.hp -= bd; e.flash = Math.max(e.flash, 0.05);
        if (e.hp <= 0) { killEnemy(G, e, { src: 'bleed' }); continue; }
      }
    }
    if (e.boss && e.bleedT > 0) {
      e.bleedLabelT -= dt;
      if (e.bleedLabelT <= 0) {
        const bleedDps = e.bleedDps * (e.burnT > 0 ? 1.25 : 1);
        Particles.dnum(e.x + rand(-6, 6), e.y - e.r, `${bleedDps.toFixed(1)}/s`, '#ff5c7a');
        e.bleedLabelT = 1;
      }
    } else {
      e.bleedLabelT = 0;
    }
    // Poison DoT ticks independently.
    if (e.poisonT > 0) {
      e.poisonT -= dt;
      e.poisonAcc = (e.poisonAcc || 0) + (e.poisonDps || 0) * dt;
      if (e.poisonAcc >= 1) {
        const pd = Math.floor(e.poisonAcc); e.poisonAcc -= pd;
        e.hp -= pd; e.flash = Math.max(e.flash, 0.05);
        if (e.hp <= 0) { killEnemy(G, e, { src: 'poison' }); continue; }
      }
    }
    if (e.boss && e.poisonT > 0) {
      e.poisonLabelT -= dt;
      if (e.poisonLabelT <= 0) {
        Particles.dnum(e.x + rand(-6, 6), e.y - e.r, `${e.poisonDps.toFixed(1)}/s`, '#78ff55');
        e.poisonLabelT = 1;
      }
    } else {
      e.poisonLabelT = 0;
    }
    // syrup puddles & caltrop glass slow
    if (G.puddles.length) {
      for (const pd of G.puddles) { if (dist2(e.x, e.y, pd.x, pd.y) < pd.r * pd.r) { e.slowT = 0.2; break; } }
    }
    if (G.caltrops.length) {
      for (const cd of G.caltrops) {
        if (dist2(e.x, e.y, cd.x, cd.y) < cd.r * cd.r) {
          e.slowT = Math.max(e.slowT, 0.2);
          e.calAcc += 6 * dt;
          if (e.calAcc >= 1) {
            const cdg = Math.floor(e.calAcc); e.calAcc -= cdg;
            e.hp -= cdg;
            if (e.hp <= 0) { killEnemy(G, e, { src: 'cal' }); }
          }
          break;
        }
      }
    }
    // knockback
    e.x += e.kx * dt; e.y += e.ky * dt;
    const kd = Math.exp(-7 * dt); e.kx *= kd; e.ky *= kd;
    if (e.stunT > 0) { e.stunT -= dt; } else {
      const d = dist(e.x, e.y, p.x, p.y) || 1;
      const targetFacing = e.fearT > 0
        ? Math.atan2(e.y - p.y, e.x - p.x)
        : Math.atan2(p.y - e.y, p.x - e.x);
      e.facing = e.type === 'teslun' && e.phase === 'move'
        ? e.facing + angDiff(e.facing, targetFacing) * Math.min(1, 2 * dt)
        : targetFacing;
      const _sp = e.spd; // daze & slow speed multipliers
      e.spd *= (e.dazeT > 0 ? 0.7 : 1) * (e.slowT > 0 ? 0.55 : 1);
      // repeat-evolution modifiers + turbo phase acceleration
      if (e.mods && e.mods.length) SB.modTick(G, e, dt);
      if (e.modTurbo) e.phT -= dt * 0.55;
      if (e.skillLabelT > 0) e.skillLabelT -= dt;
      switch (e.type) {
        case 'lantern': {
          const j = Math.sin(G.time * 14 + e.seed * 7) * 0.5;
          e.vx = Math.cos(e.facing + j * 0.5) * e.spd; e.vy = Math.sin(e.facing + j * 0.5) * e.spd;
          break;
        }
        case 'cooker': {
          e.hopT += dt * 7;
          const hop = Math.max(0, Math.sin(e.hopT));
          e.vx = Math.cos(e.facing) * e.spd * (0.4 + hop); e.vy = Math.sin(e.facing) * e.spd * (0.4 + hop);
          break;
        }
        case 'golem': case 'scaffold': {
          e.vx = Math.cos(e.facing) * e.spd; e.vy = Math.sin(e.facing) * e.spd;
          break;
        }
        case 'spirit': updateSpirit(G, e, dt, d); break;
        case 'bossvan': updateVan(G, e, dt, d); break;
        case 'bossdimsum': updateDimsum(G, e, dt, d); break;
        case 'gangster': updateGangster(G, e, dt, d); break;
        case 'teslun': updateTeslun(G, e, dt, d); break;
        case 'shirtman': updateShirtman(G, e, dt, d); break;
        case 'boar': updateBoar(G, e, dt, d); break;
        case 'bossho': updateHo(G, e, dt, d); break;
        case 'bossnana': updateNana(G, e, dt, d); break;
        case 'bossjacky': updateJacky(G, e, dt, d); break;
        case 'gunman': SB.updateGunman(G, e, dt, d); break;
        case 'bossclone': SB.updateClone(G, e, dt, d); break;
        case 'sptyphoon': case 'spthief': case 'spcheung': case 'spnam':
          SB.updateSuper(G, e, dt, d); break;
      }
      e.spd = _sp;
      e.x += e.vx * dt; e.y += e.vy * dt;
    }
    // cage trap
    if (e.cagedT > 0 && G.cages.length) {
      const c = G.cages[0];
      const dc = dist(e.x, e.y, c.x, c.y);
      const lim = c.r - e.r * 0.35;
      if (dc > lim) {
        const a = Math.atan2(e.y - c.y, e.x - c.x);
        e.x = c.x + Math.cos(a) * lim; e.y = c.y + Math.sin(a) * lim;
      }
    }
    // vortex pull
    const v = G.vortex;
    if (v && v.t > 0) {
      const dv = dist(e.x, e.y, v.x, v.y);
      if (dv < v.r && dv > 30) {
        const pull = 1300 * (1 - dv / v.r) * (e.brute ? 0.5 : 1);
        const a = Math.atan2(v.y - e.y, v.x - e.x);
        e.x += Math.cos(a) * pull * dt; e.y += Math.sin(a) * pull * dt;
        if (!e.armorBreak && !e.boss) e.armorBreak = true;
      }
    }
    // contact damage / parry
    const dp = dist(e.x, e.y, p.x, p.y);
    if (dp < e.r + 14 && e.hitCd <= 0) {
      if (p.parryT > 0 && angDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x)) < 1.35 && dp < e.r + 92) {
        // PARRY!
        e.hitCd = 0.9; e.stunT = Math.max(e.stunT, 0.7);
        if (!p.parryUsed) {
          p.parryUsed = true;
          A.sfx('ding');
          Particles.callout(p.x, p.y - 44, 'DING!', '#00e5ff');
          Particles.ring(p.x, p.y, '#00e5ff', 210, 9);
          for (const q of G.enemies) if (q.hp > 0 && dist(q.x, q.y, p.x, p.y) < 265) q.stunT = Math.max(q.stunT, 1.4);
          G.player.wcd[0].s1 = 0; // MTR Express dash refunded — parry → re-dash is THE combo
          Particles.callout(p.x, p.y - 68, 'DASH RESET!', '#ffc400');
        }
      } else if (p.dashT <= 0 && p.iframe <= 0) {
        e.hitCd = 0.9;
        const curseScale = e.curseT > 0 ? (e.curseMul || 0.70) : 1;
        G.hurt(e.dmg * curseScale * (e.boss ? 1.2 : 1), true);
      }
    }
    // clamp to arena
    e.x = clamp(e.x, 30, 3570); e.y = clamp(e.y, 30, 2670);
  }
  // sweep dead
  let w = 0;
  for (let i = 0; i < G.enemies.length; i++) if (G.enemies[i].hp > 0) G.enemies[w++] = G.enemies[i];
  G.enemies.length = w;
}

/* spirit sniper */
function updateSpirit(G, e, dt, d) {
  const p = G.player;
  e.phT -= dt;
  if (e.phase === 'move') {
    if (d > 460) { e.vx = Math.cos(e.facing) * e.spd; e.vy = Math.sin(e.facing) * e.spd; }
    else if (d < 320) { e.vx = -Math.cos(e.facing) * e.spd * 0.7; e.vy = -Math.sin(e.facing) * e.spd * 0.7; }
    else {
      const s = e.facing + Math.PI / 2 * (e.seed > 50 ? 1 : -1);
      e.vx = Math.cos(s) * e.spd * 0.55; e.vy = Math.sin(s) * e.spd * 0.55;
    }
    if (e.phT <= 0 && d < 700) { e.phase = 'tele'; e.phT = 1.3; e.aim = e.facing; }
  } else if (e.phase === 'tele') {
    e.vx *= 0.9; e.vy *= 0.9;
    e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 1.4 * dt;
    if (e.phT <= 0) {
      e.phase = 'fire'; e.phT = 0.4;
      G.ebeams.push({ x: e.x, y: e.y - 10, ang: e.aim, t: 0.34, hit: false });
      A.sfx('beam');
    }
  } else {
    e.vx *= 0.86; e.vy *= 0.86;
    if (e.phT <= 0) { e.phase = 'move'; e.phT = rand(2.6, 3.8); }
  }
}

/* turbo red minibus boss */
function updateVan(G, e, dt, d) {
  const p = G.player;
  e.phT -= dt;
  const phase2 = e.hp < e.maxHp * 0.5;
  switch (e.charge || 'drive') {
    case 'drive': {
      e.vx = Math.cos(e.facing) * e.spd; e.vy = Math.sin(e.facing) * e.spd;
      if (Math.random() < dt * 2) Particles.smoke(e.x - Math.cos(e.facing) * e.r, e.y + 20, 1);
      if (e.phT <= 0 && d < 900) { e.charge = 'tele'; e.phT = 0.75; e.aim = e.facing; A.sfx('charge'); }
      break;
    }
    case 'tele': {
      e.vx = 0; e.vy = 0;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3 * dt;
      if (Math.random() < 0.5) Particles.smoke(e.x + rand(-e.r, e.r), e.y + 24, 1);
      if (e.phT <= 0) { e.charge = 'run'; e.phT = 2.1; A.sfx('dash'); }
      break;
    }
    case 'run': {
      e.vx = Math.cos(e.aim) * 640; e.vy = Math.sin(e.aim) * 640;
      Particles.smoke(e.x - Math.cos(e.aim) * e.r, e.y + 22, 1);
      if (Math.random() < dt * 30) Particles.sparks(e.x + rand(-30, 30), e.y + 26, '#ffc400', 1, 160);
      // ram the player
      if (dist(e.x, e.y, p.x, p.y) < e.r + 16 && e.hitCd <= 0 && p.dashT <= 0 && p.iframe <= 0) {
        e.hitCd = 0.8;
        G.hurt(e.dmg, true);
        e.charge = 'rec'; e.phT = 0.9;
      }
      if (e.x <= 70 || e.x >= 3530 || e.y <= 70 || e.y >= 2630 || e.phT <= 0) {
        e.charge = 'rec'; e.phT = 0.9;
        A.sfx('boom');
        Particles.ring(e.x, e.y + 16, '#ffc400', 120, 8);
        if (phase2) for (let i = 0; i < 4; i++) { const q = ringPos(G); spawnEnemy(G, 'lantern', q.x, q.y); }
      }
      break;
    }
    default: { // rec
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.phT <= 0) { e.charge = 'drive'; e.phT = phase2 ? rand(1.6, 2.4) : rand(2.6, 3.6); }
    }
  }
}

/* dim sum king boss */
function updateDimsum(G, e, dt, d) {
  const p = G.player;
  e.hopT += dt * 4;
  e.vx = Math.cos(e.facing) * e.spd * (0.5 + Math.abs(Math.sin(e.hopT)));
  e.vy = Math.sin(e.facing) * e.spd * (0.5 + Math.abs(Math.sin(e.hopT)));
  e.phT -= dt;
  if (e.phT <= 0) {
    const phase2 = e.hp < e.maxHp * 0.5;
    e.phT = phase2 ? 1.9 : 2.5;
    const n = phase2 ? 10 : 6;
    A.sfx('siumai');
    for (let i = 0; i < n; i++) {
      const tx = p.x + rand(-130, 130), ty = p.y + rand(-130, 130);
      W.lob(G, e.x, e.y - 40, tx, ty, 'siumai', 0.85, i);
    }
    if (phase2 && G.minions.length < 6 && Math.random() < 0.5) {
      const q = ringPos(G); spawnEnemy(G, 'cooker', q.x, q.y);
    }
    Particles.steam(e.x, e.y - e.r, 6);
  }
}

/* ============================================================
   SPRINT AI — telegraph → active → recovery state machines.
   Contract: damage resolves ONLY inside the active window, from the
   same angle/phase values the renderer draws, and each active frame
   publishes an `e.atkDbg` descriptor the F3 overlay paints — so a
   hitbox can never bite during wind-up or recovery, and every
   collision is visually auditable.
   ============================================================ */

/* Enemy-side swept-band resolver (mirror of the player's cleaver sweep):
   the attack crosses an angular band [lo, hi] around (x, y) this frame;
   the player is struck once per attack (`e.sweepHit`) when the band —
   padded by the player's angular size — covers their bearing. */
function enemySweepBand(G, e, x, y, rI, rO, lo, hi) {
  if (e.sweepHit) return;
  const p = G.player;
  const dx = p.x - x, dy = p.y - y;
  const dd = Math.hypot(dx, dy);
  if (dd + p.r < rI || dd - p.r > rO) return;
  const ea = Math.atan2(dy, dx);
  const aw = Math.asin(Math.min(1, p.r / Math.max(dd, 1)));
  const mid = (lo + hi) / 2, half = (hi - lo) / 2 + 0.03;
  if (Math.abs(angDiff(mid, ea)) <= half + aw) {
    e.sweepHit = true;
    G.hurt(e.dmg, true);
    Particles.sparks(p.x, p.y - 6, '#dfe6ee', 4, 220);
  }
}

/* Straight-line charge telegraph — pulsing red/orange lane ahead of the
   attacker, drawn under the body from the SAME aim + length the charge
   commit uses (drawTeslun / drawBoar read these constants). */
export const CHARGE_TELE = { len: 700, w: 30 };

/* 古惑仔 street gangster — closes distance, locks aim, flashes the
   butterfly knife, then cuts a 1.7-rad arc with a swept band hitbox. */
function updateGangster(G, e, dt, d) {
  const p = G.player;
  e.atkCd -= dt; e.phT -= dt;
  switch (e.phase) {
    case 'move': {
      e.vx = Math.cos(e.facing) * e.spd; e.vy = Math.sin(e.facing) * e.spd;
      if (d < 96 && e.atkCd <= 0) { e.phase = 'tele'; e.phT = 0.5; e.aim = e.facing; e.sweepHit = false; }
      break;
    }
    case 'tele': {
      // wind-up glint — aim tracks hard early, locks near commit
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 5 * dt;
      if (Math.random() < dt * 16) Particles.sparks(e.x + Math.cos(e.aim) * 26, e.y - 8 + Math.sin(e.aim) * 10, '#e8f4ff', 1, 110);
      if (e.phT <= 0) { e.phase = 'slash'; e.phT = 0.24; e.sweepHit = false; A.sfx('knifeslash'); }
      break;
    }
    case 'slash': {
      // ACTIVE — step-in lunge while the blade sweeps aim ±0.85 rad
      e.vx = Math.cos(e.aim) * 270; e.vy = Math.sin(e.aim) * 270;
      const k = 1 - e.phT / 0.24;
      const lo = e.aim - 0.85 + 1.7 * Math.max(0, k - dt / 0.24);
      const hi = e.aim - 0.85 + 1.7 * k;
      e.atkDbg = { kind: 'arc', x: e.x, y: e.y, rI: 24, rO: 96, lo, hi };
      enemySweepBand(G, e, e.x, e.y, 24, 96, lo, hi);
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.5; }
      break;
    }
    default: { // rec — blade returns to the side
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.atkCd = rand(1.3, 2.1); }
    }
  }
}

/* Teslun electric sedan — rev-up with flashing headlights and a ground
   lane telegraph, then a committed linear ram until wall or timeout. */
function updateTeslun(G, e, dt, d) {
  const p = G.player;
  e.atkCd -= dt; e.phT -= dt;
  switch (e.phase) {
    case 'move': {
      e.vx = Math.cos(e.facing) * e.spd; e.vy = Math.sin(e.facing) * e.spd;
      if (Math.random() < dt * 6) Particles.smoke(e.x - Math.cos(e.facing) * e.r, e.y + 18, 1);
      if (d < 720 && e.atkCd <= 0) { e.phase = 'tele'; e.phT = 0.85; e.aim = e.facing; e.sweepHit = false; A.sfx('evrev'); }
      break;
    }
    case 'tele': {
      // headlights flash, lane telegraph paints along the locked aim
      e.vx = 0; e.vy = 0;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3.2 * dt;
      if (Math.random() < 0.4) Particles.smoke(e.x + rand(-e.r, e.r), e.y + 20, 1);
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: CHARGE_TELE.len, w: CHARGE_TELE.w };
      if (e.phT <= 0) { e.phase = 'run'; e.phT = 1.5; A.sfx('dash'); }
      break;
    }
    case 'run': {
      // ACTIVE ram — slight steering keeps pressure on the player without erasing the dodge window.
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 0.5 * dt;
      e.vx = Math.cos(e.aim) * 740; e.vy = Math.sin(e.aim) * 740;
      e.atkDbg = null;
      if (Math.random() < dt * 40) Particles.smoke(e.x - Math.cos(e.aim) * e.r, e.y + 20, 1);
      if (Math.random() < dt * 22) Particles.sparks(e.x + rand(-26, 26), e.y + 24, '#9ff4ff', 1, 200);
      if (dist(e.x, e.y, p.x, p.y) < e.r + 16 && e.hitCd <= 0 && p.dashT <= 0 && p.iframe <= 0) {
        e.hitCd = 0.8;
        G.hurt(e.dmg, true);
        p.vx += Math.cos(e.aim) * 520; p.vy += Math.sin(e.aim) * 520;
        e.phase = 'rec'; e.phT = 0.7;
        break;
      }
      if (e.x <= 70 || e.x >= 3530 || e.y <= 70 || e.y >= 2630 || e.phT <= 0) {
        e.phase = 'rec'; e.phT = 0.7;
        if (e.x <= 70 || e.x >= 3530 || e.y <= 70 || e.y >= 2630) {
          A.sfx('boom');
          Particles.ring(e.x, e.y + 14, '#9ff4ff', 100, 7);
        }
      }
      break;
    }
    default: { // rec — decelerating coast
      e.vx *= 0.86; e.vy *= 0.86; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.atkCd = e.hp < e.maxHp * 0.5 ? rand(1.5, 2.3) : rand(2.4, 3.6); }
    }
  }
}

/* 白卡佬 shirt-swinging man — erratic gait, dual threat: overhead shirt
   WHIP sweep at close range, three-droplet SPIT arc at mid range. */
function updateShirtman(G, e, dt, d) {
  const p = G.player;
  e.atkCd -= dt; e.phT -= dt;
  switch (e.phase) {
    case 'move': {
      // erratic gait: layered sine wobble + frantic speed pump
      const wob = Math.sin(G.time * 6.3 + e.seed * 9) * 0.75 + Math.sin(G.time * 11.7 + e.seed * 5) * 0.35;
      const a = e.facing + wob;
      const pump = 0.55 + 0.75 * Math.abs(Math.sin(G.time * 7.4 + e.seed * 3));
      e.vx = Math.cos(a) * e.spd * pump; e.vy = Math.sin(a) * e.spd * pump;
      if (e.atkCd <= 0 && d < 130) { e.phase = 'wtele'; e.phT = 0.5; e.aim = e.facing; e.sweepHit = false; }
      else if (e.atkCd <= 0 && d < 430) { e.phase = 'sptele'; e.phT = 0.55; e.aim = e.facing; }
      break;
    }
    case 'wtele': {
      // shirt raised overhead, winding like a sling
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 4 * dt;
      if (e.phT <= 0) { e.phase = 'whip'; e.phT = 0.3; e.sweepHit = false; A.sfx('shirtwhip'); }
      break;
    }
    case 'whip': {
      // ACTIVE — shirt sweeps a 2.7-rad horizontal band, r 24→108
      e.vx = Math.cos(e.aim) * 150; e.vy = Math.sin(e.aim) * 150;
      const k = 1 - e.phT / 0.3;
      const lo = e.aim - 1.35 + 2.7 * Math.max(0, k - dt / 0.3);
      const hi = e.aim - 1.35 + 2.7 * k;
      e.atkDbg = { kind: 'arc', x: e.x, y: e.y, rI: 22, rO: 108, lo, hi };
      enemySweepBand(G, e, e.x, e.y, 22, 108, lo, hi);
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.5; }
      break;
    }
    case 'sptele': {
      // hacking wind-up — chest swells, droplets gather
      e.vx *= 0.75; e.vy *= 0.75;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3.4 * dt;
      if (Math.random() < dt * 10) Particles.fizz(e.x + Math.cos(e.aim) * 14, e.y - 14, 1);
      if (e.phT <= 0) { e.phase = 'spit'; e.phT = 0.34; e.spitN = 0; }
      break;
    }
    case 'spit': {
      // ACTIVE — three droplets over a short fan toward the player
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.spitN < 3 && e.phT <= 0.34 - e.spitN * 0.1) {
        spawnSpit(G, e, e.aim + (e.spitN - 1) * 0.16);
        e.spitN++;
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.45; }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.atkCd = rand(1.7, 2.7); }
    }
  }
}

/* Saliva droplet — hostile projectile through the weapon pool's
   projectile system (parry-deflectable, tornado-clearable, wall-
   swattable like siumai). */
function spawnSpit(G, e, a) {
  A.sfx('spit');
  W.spawnProj({
    kind: 'saliva', x: e.x + Math.cos(a) * 18, y: e.y - 12 + Math.sin(a) * 8,
    vx: Math.cos(a) * 440, vy: Math.sin(a) * 440,
    dmg: 6, life: 0.8, bounce: 0, hostile: true,
    rot: a, vrot: 0, r: 7, z: 0, vz: 0, g: 0, seed: rand(10),
  });
}

/* 野豬 wild boar — paws the ground under a charge-line telegraph, then
   commits a fast knockback charge until wall or timeout. */
function updateBoar(G, e, dt, d) {
  const p = G.player;
  e.atkCd -= dt; e.phT -= dt;
  switch (e.phase) {
    case 'move': {
      e.vx = Math.cos(e.facing) * e.spd; e.vy = Math.sin(e.facing) * e.spd;
      if (Math.random() < dt * 8) Particles.dust(e.x - Math.cos(e.facing) * e.r, e.y + 12, 1);
      if (d < 640 && e.atkCd <= 0) { e.phase = 'tele'; e.phT = 0.8; e.aim = e.facing; e.sweepHit = false; A.sfx('boarpaw'); }
      break;
    }
    case 'tele': {
      // hoof-paw scrape + red/orange charge line
      e.vx = 0; e.vy = 0;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 2.8 * dt;
      if (Math.random() < dt * 22) Particles.dust(e.x + Math.cos(e.aim) * e.r, e.y + 14, 1);
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: 680, w: 36 };
      if (e.phT <= 0) { e.phase = 'charge'; e.phT = 1.3; A.sfx('dash'); }
      break;
    }
    case 'charge': {
      // ACTIVE — 640 px/s committed sprint, dust trail, big knockback
      e.vx = Math.cos(e.aim) * 640; e.vy = Math.sin(e.aim) * 640;
      e.atkDbg = null;
      if (Math.random() < dt * 36) Particles.dust(e.x - Math.cos(e.aim) * e.r, e.y + 14, 2);
      if (dist(e.x, e.y, p.x, p.y) < e.r + 16 && e.hitCd <= 0 && p.dashT <= 0 && p.iframe <= 0) {
        e.hitCd = 0.9;
        G.hurt(e.dmg, true);
        p.vx += Math.cos(e.aim) * 680; p.vy += Math.sin(e.aim) * 680;
        Particles.crack(p.x, p.y, rand(10), 42);
        Particles.dust(p.x, p.y, 5);
        e.phase = 'rec'; e.phT = 0.7;
        break;
      }
      if (e.x <= 70 || e.x >= 3530 || e.y <= 70 || e.y >= 2630 || e.phT <= 0) {
        e.phase = 'rec'; e.phT = 0.75;
        if (e.x <= 70 || e.x >= 3530 || e.y <= 70 || e.y >= 2630) {
          A.sfx('boom');
          Particles.dust(e.x + Math.cos(e.aim) * e.r, e.y + 12, 6);
          Particles.ring(e.x, e.y + 12, '#c9a06a', 90, 6);
        }
      }
      break;
    }
    default: {
      e.vx *= 0.84; e.vy *= 0.84; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.atkCd = rand(2.2, 3.4); }
    }
  }
}

/* ============================================================
   BOSS AI — Happy伯 & 屯門娜娜 (dance duo) + Jackie Chan (kung fu)
   ============================================================ */

/* Happy伯 Uncle Ho — breakdance street performer. Grooves toward the
   player, then chains three dance moves, each with its own telegraph:
     flare     one-handed floor flare — spinning contact AoE ticks
     sweep     low leg-sweep circle — the ROTATING LEG ITSELF is the
               hitbox: damage lands on the frame it crosses the player
     pose dash dance-pose lunge across the plaza
   Phase 2 (<50% HP): tighter cycles, faster flare, chained dashes. */
function updateHo(G, e, dt, d) {
  const p = G.player;
  const s = e.bs; // boss scale — every hit radius below scales with the body
  e.phT -= dt; e.tickT -= dt;
  e.hopT += dt * 6;
  const ph2 = e.hp < e.maxHp * 0.5;
  switch (e.phase) {
    case 'move': {
      const hop = 0.5 + Math.abs(Math.sin(e.hopT));
      e.vx = Math.cos(e.facing) * e.spd * hop; e.vy = Math.sin(e.facing) * e.spd * hop;
      if (e.phT <= 0 && d < 620) {
        const r = Math.random();
        e.phase = r < 0.4 ? 'flareTele' : r < 0.72 ? 'sweepTele' : 'dashTele';
        e.phT = 0.52;
        e.aim = e.facing;
        e.sweepHit = false; e.tickT = 0;
        A.sfx('whoosh');
      } else if (e.phT <= 0) e.phT = 0.4;
      break;
    }
    case 'flareTele': {
      // crouch + foot sparkle ring paints the flare radius
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 88 * s };
      if (e.phT <= 0) { e.phase = 'flare'; e.phT = ph2 ? 2.2 : 1.7; e.tickT = 0; e.spinAng = e.spinAng || rand(TAU); A.sfx('breakspin'); }
      break;
    }
    case 'flare': {
      // ACTIVE — body spins at 13 rad/s, slowly chasing; contact ticks
      e.spinAng += dt * 13;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 1.6 * dt;
      e.vx = Math.cos(e.aim) * 135; e.vy = Math.sin(e.aim) * 135;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 88 * s };
      if (e.tickT <= 0) {
        e.tickT = ph2 ? 0.38 : 0.46;
        if (dist(e.x, e.y, p.x, p.y) < 88 * s + p.r && p.dashT <= 0 && p.iframe <= 0) G.hurt(e.dmg * 0.8, true);
      }
      if (Math.random() < dt * 24) Particles.sparks(e.x + Math.cos(e.spinAng) * 80 * s, e.y + Math.sin(e.spinAng) * 56 * s, '#ffd54a', 1, 180);
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.6; e.atkDbg = null; }
      break;
    }
    case 'sweepTele': {
      // leg extends, ground circle paints the sweep radius
      e.vx *= 0.8; e.vy *= 0.8;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 122 * s };
      if (e.phT <= 0) { e.phase = 'sweep'; e.phT = 0.62; e.sweepA = e.aim; e.sweepHit = false; A.sfx('whoosh'); }
      break;
    }
    case 'sweep': {
      // ACTIVE — the drawn leg angle IS the hitbox: one hit per crossing
      e.sweepA += dt * (TAU / 0.55) * (ph2 ? 1.8 : 1);
      e.atkDbg = { kind: 'sweep', x: e.x, y: e.y, r: 122 * s, ang: e.sweepA };
      const pa = Math.atan2(p.y - e.y, p.x - e.x);
      const pd = dist(e.x, e.y, p.x, p.y);
      if (!e.sweepHit && pd < 122 * s + p.r) {
        const aw = Math.asin(Math.min(1, p.r / Math.max(pd, 1)));
        if (Math.abs(angDiff(e.sweepA, pa)) < 0.34 + aw) {
          e.sweepHit = true;
          G.hurt(e.dmg, true);
          p.vx += Math.cos(pa) * 480; p.vy += Math.sin(pa) * 480;
          Particles.sparks(p.x, p.y - 6, '#ffd54a', 4, 240);
        }
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.55; e.atkDbg = null; }
      break;
    }
    case 'dashTele': {
      // frozen dance pose + spotlight cone tracking the player
      e.vx *= 0.75; e.vy *= 0.75;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3 * dt;
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y, ang: e.aim, len: 420 * s, w: 46 * s };
      if (e.phT <= 0) { e.phase = 'dash'; e.phT = 0.62; e.dashN = 0; A.sfx('dash'); }
      break;
    }
    case 'dash': {
      // ACTIVE lunge — collision ram; phase 2 may chain a second dash
      e.vx = Math.cos(e.aim) * 470; e.vy = Math.sin(e.aim) * 470;
      e.atkDbg = null;
      if (Math.random() < dt * 20) Particles.smoke(e.x - Math.cos(e.aim) * e.r, e.y + 16, 1);
      if (dist(e.x, e.y, p.x, p.y) < e.r + 16 && e.hitCd <= 0 && p.dashT <= 0 && p.iframe <= 0) {
        e.hitCd = 0.8;
        G.hurt(e.dmg, true);
        p.vx += Math.cos(e.aim) * 540; p.vy += Math.sin(e.aim) * 540;
        e.phase = 'rec'; e.phT = 0.5;
        break;
      }
      if (e.phT <= 0) {
        if (ph2 && e.dashN === 0 && Math.random() < 0.45) {
          e.dashN = 1; e.phase = 'dashTele'; e.phT = 0.3; e.aim = e.facing; // chain!
        } else { e.phase = 'rec'; e.phT = 0.5; }
      }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.7, 1.2) : rand(1.1, 1.7); }
    }
  }
}

/* 屯門娜娜 Tuen Mun Nana — plaza singer. Keeps mid range while singing,
   then alternates:
     wave      expanding sonic/heart shockwave rings (staggered trio in
               phase 2) — each ring damages once as its wavefront crosses
     spotlight rotating tracked beam — reuses the neon-sniper ebeam system
   Phase transition: heart-ring burst + a lantern swarmers call. */
function updateNana(G, e, dt, d) {
  const p = G.player;
  const s = e.bs; // boss scale — wave, beam and telegraph geometry scales with the body
  e.phT -= dt;
  e.hopT += dt * 5;
  const ph2 = e.hp < e.maxHp * 0.5;
  if (ph2 && !e.ph2Done) {
    e.ph2Done = true;
    A.sfx('sonich');
    Particles.ring(e.x, e.y, '#ff2a85', 240, 10);
    for (let i = 0; i < 4; i++) { const q = ringPos(G); spawnEnemy(G, 'lantern', q.x, q.y); }
  }
  switch (e.phase) {
    case 'move': {
      // keep mid range, sway-sing toward the crowd
      const want = 300;
      const dir = d > want ? 1 : d < want * 0.6 ? -0.7 : 0;
      const sway = Math.sin(G.time * 3 + e.seed) * 0.5;
      e.vx = (Math.cos(e.facing) * dir + Math.cos(e.facing + Math.PI / 2) * sway) * e.spd;
      e.vy = (Math.sin(e.facing) * dir + Math.sin(e.facing + Math.PI / 2) * sway) * e.spd;
      if (Math.random() < dt * 2.4) Particles.paper(e.x + rand(-24, 24), e.y - 44 * s, 1); // drifting music notes
      if (e.phT <= 0 && d < 680) {
        e.phase = Math.random() < 0.55 ? 'waveTele' : 'spotTele';
        e.phT = e.phase === 'waveTele' ? 0.7 : 0.8;
        e.aim = e.facing;
      } else if (e.phT <= 0) e.phT = 0.4;
      break;
    }
    case 'waveTele': {
      // mic raised — contracting heart ring paints the wave origin
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3 * dt;
      e.atkDbg = { kind: 'ring', x: e.x, y: e.y, r: 270 * s * (0.4 + 0.6 * clamp(e.phT / 0.7, 0, 1)) };
      if (e.phT <= 0) {
        e.phase = 'wave'; e.phT = 0.55 + (ph2 ? 2 : 1) * 0.18;
        e.rings = [];
        const n = ph2 ? 3 : 1;
        for (let i = 0; i < n; i++) e.rings.push({ r: -i * 60 * s, hit: false });
        e.atkDbg = null;
        A.sfx('sonich');
      }
      break;
    }
    case 'wave': {
      // ACTIVE — every ring expands; a ring strikes the player on the
      // frame its wavefront crosses them (30 px band, once per ring)
      e.vx *= 0.9; e.vy *= 0.9;
      const pd = dist(e.x, e.y, p.x, p.y);
      let live = false;
      for (const ring of e.rings) {
        ring.r += dt * 560 * s;
        if (ring.r > 300 * s) continue;
        live = true;
        if (!ring.hit && ring.r > 0 && pd < ring.r + p.r && pd > ring.r - 30 * s - p.r) {
          ring.hit = true;
          G.hurt(e.dmg, true);
        }
      }
      e.atkDbg = { kind: 'waves', x: e.x, y: e.y, rs: e.rings.map(r => r.r).filter(r => r > 0) };
      if (!live || e.phT <= 0) { e.phase = 'rec'; e.phT = 0.55; e.atkDbg = null; e.rings = null; }
      break;
    }
    case 'spotTele': {
      // spotlight cone tracks the player — the beam fires along e.aim
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 2.6 * dt;
      e.atkDbg = { kind: 'lane', x: e.x, y: e.y - 26 * s, ang: e.aim, len: 560 * s, w: 20 * s };
      if (e.phT <= 0) {
        e.phase = 'rec'; e.phT = 0.55; e.atkDbg = null;
        A.sfx('spotl');
        // beam origin rides the scaled mic hand; the spotlight reach scales with her stage
        G.ebeams.push({ x: e.x + Math.cos(e.aim) * 14 * s, y: e.y - 26 * s + Math.sin(e.aim) * 8 * s, ang: e.aim, t: 0.34, hit: false, len: 560 * s });
        if (ph2) G.ebeams.push({ x: e.x + Math.cos(e.aim + Math.PI) * 14 * s, y: e.y - 26 * s + Math.sin(e.aim + Math.PI) * 8 * s, ang: e.aim + Math.PI, t: 0.34, hit: false, len: 560 * s });
      }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.8, 1.3) : rand(1.2, 1.9); }
    }
  }
}

/* Jackie Chan — randomized martial-arts combo state machine. Stalks
   with fluid strafing, then weights its next move by range & phase:
     flurry   drunken wing-chun punch flurries (5 punches, 8 in phase 2)
     flykick  acrobatic flying kick — target ring locked, leap arc,
              landing-frame radial burst (double leap in phase 2)
     prop     improvised stool toss — three hostile lobs with landing AoE
     flip     evasive backflip away — 40% chance to chain straight
              back into a flurry (read the posture, not a loop) */
function updateJacky(G, e, dt, d) {
  const p = G.player;
  const s = e.bs; // boss scale — cone, target ring and leap geometry scale with the body
  e.phT -= dt;
  e.hopT += dt * 7;
  const ph2 = e.hp < e.maxHp * 0.5;
  switch (e.phase) {
    case 'move': {
      // fluid stalk with a sine strafe so he never walks a straight line
      const st = Math.sin(G.time * 2.6 + e.seed * 4) * 0.55;
      e.vx = (Math.cos(e.facing) + Math.cos(e.facing + Math.PI / 2) * st) * e.spd;
      e.vy = (Math.sin(e.facing) + Math.sin(e.facing + Math.PI / 2) * st) * e.spd;
      if (e.phT <= 0) {
        if (d < 700) {
          const r = Math.random();
          if (d < 260) e.phase = r < 0.5 ? 'flurryTele' : r < 0.78 ? 'kickTele' : 'flip';
          else e.phase = r < 0.42 ? 'kickTele' : r < 0.72 ? 'propTele' : r < 0.88 ? 'flurryTele' : 'flip';
          e.phT = e.phase === 'flurryTele' ? (ph2 ? 0.38 : 0.46)
            : e.phase === 'kickTele' ? 0.55
              : e.phase === 'propTele' ? 0.5 : 0.55;
          e.aim = e.facing;
          e.punchN = 0; e.punchT = 0;
          if (e.phase === 'flip') e.flipRot = 0;
        } else e.phT = 0.5;
      }
      break;
    }
    case 'flurryTele': {
      // stance sinks, fists glow — cone telegraph paints the punch lane
      e.vx *= 0.75; e.vy *= 0.75;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 4 * dt;
      e.atkDbg = { kind: 'cone', x: e.x, y: e.y, ang: e.aim, r: 122 * s, hw: 0.42 };
      if (e.phT <= 0) {
        e.phase = 'flurry'; e.punchN = 0; e.punchT = 0;
        e.phT = (ph2 ? 8 : 5) * 0.16 + 0.12;
        A.sfx('whoosh');
      }
      break;
    }
    case 'flurry': {
      // ACTIVE — one punch every 0.16s: step-in + cone hitbox along aim
      e.vx *= 0.8; e.vy *= 0.8;
      const n = ph2 ? 8 : 5;
      e.punchT -= dt;
      if (e.punchT <= 0 && e.punchN < n) {
        e.punchT = 0.16; e.punchN++;
        e.punchSide = -e.punchSide || 1;
        e.x += Math.cos(e.aim) * 26 * s; e.y += Math.sin(e.aim) * 26 * s;
        e.atkDbg = { kind: 'cone', x: e.x, y: e.y, ang: e.aim, r: 122 * s, hw: 0.42 };
        const dx = p.x - e.x, dy = p.y - e.y;
        const dd = Math.hypot(dx, dy);
        if (dd < 122 * s + p.r && Math.abs(angDiff(e.aim, Math.atan2(dy, dx))) < 0.42 + Math.asin(Math.min(1, p.r / Math.max(dd, 1)))) {
          G.hurt(e.dmg * 0.7, true);
          p.vx += Math.cos(e.aim) * 150; p.vy += Math.sin(e.aim) * 150;
        }
        A.sfx('kfpunch');
        Particles.sparks(e.x + Math.cos(e.aim) * 74 * s + Math.cos(e.aim + Math.PI / 2) * e.punchSide * 10 * s, e.y + Math.sin(e.aim) * 74 * s, '#ffe9a0', 3, 220);
      }
      if (e.punchN >= n && e.phT <= 0) { e.phase = 'rec'; e.phT = ph2 ? 0.4 : 0.6; e.atkDbg = null; }
      break;
    }
    case 'kickTele': {
      // target ring tracks the player, then locks in the final 0.25s
      e.vx *= 0.8; e.vy *= 0.8;
      if (e.phT > 0.25) { e.tx = p.x; e.ty = p.y; }
      e.atkDbg = { kind: 'target', x: e.tx ?? p.x, y: e.ty ?? p.y, r: 112 * s };
      if (e.phT <= 0) {
        e.phase = 'flykick'; e.phT = 0.6;
        e.kx0 = e.x; e.ky0 = e.y; e.kickN = 1; e.z = 0;
        A.sfx('kfkick');
      }
      break;
    }
    case 'flykick': {
      // ACTIVE leap — parabolic arc to the locked target; the landing
      // frame resolves the burst circle at the EXACT drawn touchdown
      const k = 1 - e.phT / 0.6;
      e.z = Math.sin(k * Math.PI) * 70 * s;
      e.x = lerp(e.kx0, e.tx, k); e.y = lerp(e.ky0, e.ty, k);
      e.atkDbg = { kind: 'fly', x: e.x, y: e.y, z: e.z, r: 112 * s };
      if (e.phT <= 0) {
        e.z = 0; e.atkDbg = null;
        A.sfx('stoolslam'); // enemy slam: dust + crack rings carry the impact
        Particles.dust(e.tx, e.ty, 8);
        Particles.crack(e.tx, e.ty, rand(10), 60);
        Particles.ring(e.tx, e.ty, '#ffc400', 112 * s, 9);
        const dd = dist(p.x, p.y, e.tx, e.ty);
        if (dd < 112 * s + p.r && p.dashT <= 0 && p.iframe <= 0) {
          G.hurt(e.dmg, true);
          const a = Math.atan2(p.y - e.ty, p.x - e.tx);
          p.vx += Math.cos(a) * 620; p.vy += Math.sin(a) * 620;
        }
        if (ph2 && e.kickN === 1) {
          // phase-2 double leap — re-target and launch again
          e.kickN = 2; e.kx0 = e.x; e.ky0 = e.y;
          e.tx = p.x; e.ty = p.y;
          e.phase = 'kickTele'; e.phT = 0.45;
          A.sfx('kfkick');
        } else { e.phase = 'rec'; e.phT = ph2 ? 0.45 : 0.6; }
      }
      break;
    }
    case 'propTele': {
      e.vx *= 0.8; e.vy *= 0.8;
      e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 3.4 * dt;
      if (e.phT <= 0) { e.phase = 'prop'; e.phT = 0.3; e.propN = 0; }
      break;
    }
    case 'prop': {
      // ACTIVE — three stool lobs in a fan; each lands with a small AoE
      e.vx *= 0.85; e.vy *= 0.85;
      if (e.propN < 3 && e.phT <= 0.3 - e.propN * 0.08) {
        const a = e.aim + (e.propN - 1) * 0.22;
        W.spawnProj({
          kind: 'prop', x: e.x, y: e.y - 24 * s,
          vx: Math.cos(a) * 430 * s, vy: Math.sin(a) * 430 * s,
          dmg: 12, life: 0.62, bounce: 0, hostile: true,
          rot: rand(TAU), vrot: 14, r: 12, z: 0, vz: 480, g: 1250, seed: rand(10),
        });
        e.propN++;
        A.sfx('propthrow');
      }
      if (e.phT <= 0) { e.phase = 'rec'; e.phT = 0.5; }
      break;
    }
    case 'flip': {
      // ACTIVE evade — backflip away from the player; 40% chains a flurry
      e.vx = Math.cos(e.aim + Math.PI) * 330; e.vy = Math.sin(e.aim + Math.PI) * 330;
      e.z = Math.sin((1 - e.phT / 0.55) * Math.PI) * 46 * s;
      e.flipRot += dt * 11;
      if (Math.random() < dt * 14) Particles.smoke(e.x, e.y + 10, 1);
      if (e.phT <= 0) {
        e.z = 0; e.phase = 'rec'; e.phT = 0.3;
        if (Math.random() < 0.4 && d < 300) { e.phase = 'flurryTele'; e.phT = ph2 ? 0.34 : 0.4; e.aim = e.facing; }
      }
      break;
    }
    default: {
      e.vx *= 0.85; e.vy *= 0.85; e.atkDbg = null;
      if (e.phT <= 0) { e.phase = 'move'; e.phT = ph2 ? rand(0.55, 0.9) : rand(0.9, 1.5); }
    }
  }
}

/* ---------------- enemy beams (neon sniper) ---------------- */
export function updateBeams(G, dt) {
  const p = G.player;
  for (let i = G.ebeams.length - 1; i >= 0; i--) {
    const b = G.ebeams[i];
    b.t -= dt;
    if (b.t <= 0) { G.ebeams.splice(i, 1); continue; }
    if (!b.hit && b.t < 0.28 && p.dashT <= 0 && p.iframe <= 0) {
      // point-segment distance to beam line
      const dx = Math.cos(b.ang), dy = Math.sin(b.ang);
      const rx = p.x - b.x, ry = p.y - b.y;
      const proj = clamp(rx * dx + ry * dy, 0, b.len || 560); // Nana's scaled spotlight carries its own reach
      const px = b.x + dx * proj, py = b.y + dy * proj;
      if (dist(p.x, p.y, px, py) < 17) { b.hit = true; G.hurt(13, true); }
    }
  }
}

export function drawBeams(ctx, G, t) {
  for (const b of G.ebeams) {
    const k = b.t / 0.34;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
    const w = 13 * (0.5 + k * 0.8);
    const gr = ctx.createLinearGradient(0, -w, 0, w);
    gr.addColorStop(0, 'rgba(255,42,133,0)');
    gr.addColorStop(0.5, `rgba(255,255,255,${0.95 * k + 0.05})`);
    gr.addColorStop(1, 'rgba(255,42,133,0)');
    ctx.fillStyle = gr;
    const L = b.len || 560;
    ctx.fillRect(0, -w, L, w * 2);
    ctx.fillStyle = `rgba(255,42,133,${0.5 * k})`;
    ctx.fillRect(0, -w * 1.8, L, w * 3.6);
    ctx.restore();
  }
}

/* ---------------- drawing ---------------- */
export function drawEnemy(ctx, e, t) {
  const flash = e.flash > 0;
  ctx.save();
  ctx.translate(e.x, e.y);
  switch (e.type) {
    case 'lantern': drawLantern(ctx, e, t, flash); break;
    case 'cooker': drawCooker(ctx, e, t, flash); break;
    case 'golem': drawGolem(ctx, e, t, flash); break;
    case 'scaffold': drawScaffold(ctx, e, t, flash); break;
    case 'spirit': drawSpirit(ctx, e, t, flash); break;
    case 'bossvan': drawVan(ctx, e, t, flash); break;
    case 'bossdimsum': drawDimsum(ctx, e, t, flash); break;
    case 'gangster': drawGangster(ctx, e, t, flash); break;
    case 'teslun': drawTeslun(ctx, e, t, flash); break;
    case 'shirtman': drawShirtman(ctx, e, t, flash); break;
    case 'boar': drawBoar(ctx, e, t, flash); break;
    case 'bossho': drawHo(ctx, e, t, flash); break;
    case 'bossnana': drawNana(ctx, e, t, flash); break;
    case 'bossjacky': drawJacky(ctx, e, t, flash); break;
    case 'sptyphoon': case 'spthief': case 'spcheung': case 'spnam':
      SB.drawSuperBody(ctx, e, t, flash); break;
    case 'gunman': SB.drawGunman(ctx, e, t, flash); break;
    case 'bossclone': SB.drawClone(ctx, e, t, flash); break;
  }
  // repeat-evolution palette wash — the evolved hue sits over the body
  if (e.boss && e.pal && !flash) {
    ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = e.pal.col;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 3, 0, TAU); ctx.fill(); ctx.restore();
  }
  // unified boss highlight — rim stroke hugging the collision footprint
  if (e.boss) drawBossRim(ctx, e, t);
  // burn glow
  if (e.burnT > 0 && !flash) {
    ctx.save(); ctx.globalAlpha = 0.4 + 0.2 * Math.sin(t * 12 + e.seed);
    ctx.strokeStyle = '#ff6d1f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 5, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  if (e.poisonT > 0) {
    ctx.save(); ctx.globalAlpha = 0.42 + 0.18 * Math.sin(t * 8);
    ctx.fillStyle = '#78ff55'; ctx.beginPath(); ctx.arc(0, 0, e.r + 4, 0, TAU); ctx.fill(); ctx.restore();
  }
  if (e.curseT > 0) {
    ctx.save(); ctx.strokeStyle = '#bd68ff'; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(0, 0, e.r + 8, 0, TAU); ctx.stroke(); ctx.restore();
  }
  if (e.slowT > 0) {
    ctx.save(); ctx.fillStyle = '#ffc400'; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(-e.r * 0.35, -e.r - 14, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-e.r * 0.12, -e.r - 19, 3, 0, TAU); ctx.fill(); ctx.restore();
  }
  if (e.bleedT > 0) {
    ctx.save(); ctx.fillStyle = '#ff1744'; ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 1.5;
    for (let i = 0; i < Math.min(3, e.bleedStacks || 1); i++) {
      ctx.beginPath(); ctx.moveTo(e.r * 0.18 * i - 4, -e.r - 18); ctx.lineTo(-2 + i * 4, -e.r - 9); ctx.lineTo(3 + i * 4, -e.r - 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  if (e.stunT > 0) {
    ctx.save(); ctx.translate(0, -e.r - 20);
    ctx.fillStyle = '#fdf6e3'; ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * TAU / 3;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 12, Math.sin(a) * 7, 3.5, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  if (e.fearT > 0) {
    ctx.save(); ctx.translate(e.r * 0.7, -e.r - 16);
    ctx.fillStyle = '#b8a0ff'; ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#120d1d'; ctx.beginPath(); ctx.arc(-3, -1, 1.2, 0, TAU); ctx.arc(3, -1, 1.2, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

export function draw(ctx, G, t) {
  for (const e of G.enemies) {
    drawEnemy(ctx, e, t);
    // elite hp bar
    if (e.elite && !e.boss && e.hp < e.maxHp) {
      const w = e.r * 2;
      ctx.fillStyle = '#0d0919';
      ctx.fillRect(e.x - w / 2, e.y - e.r - 12, w, 6);
      ctx.fillStyle = '#ff2a85';
      ctx.fillRect(e.x - w / 2 + 1, e.y - e.r - 11, (w - 2) * e.hp / e.maxHp, 4);
    }
  }
}

/* ============================================================
   UNIFIED BOSS HIGHLIGHT SYSTEM — applied automatically to every
   `boss` entity (bossvan, bossdimsum, bossho, bossnana, bossjacky):
   · drawBossGroundRings — pulsing layered threat ring on the floor
     pass UNDER every boss body, matched to the exact collision
     footprint: soft wash, ink-backed accent ring, radar pulse
     sweep, counter-rotating dash ring and orbiting markers.
   · drawBossRim — crisp silhouette rim stroked around the hurtbox
     inside drawEnemy, so the boss pops out of dense crowd waves.
   · drawBossOverlays — overhead crown emblem + floating HP bar,
     painted above every body (crowns ride leaps via e.z).
   · drawBossPointers — screen-edge directional arrow whenever a
     boss is off-screen (screen-space pass in main.js).
   Flat strokes and gradients only — zero shadowBlur, 60 FPS safe.
   ============================================================ */
function bossRgb(e) {
  return (e.pal && e.pal.rgb) || (BOSS_META[e.type] || {}).rgb || (SB.SUPER_META[e.type] || {}).rgb || '255,23,68';
}

export function drawBossGroundRings(ctx, G, t) {
  const bounds = getViewBounds(G, 220);
  for (const e of G.enemies) {
    if (!e.boss || e.hp <= 0 || e.cloneOf) continue;
    if (!inView(e.x, e.y, e.r * 1.7 + 32, bounds)) continue;
    drawBossGroundRing(ctx, e, t);
  }
}

function drawBossGroundRing(ctx, e, t) {
  const rgb = bossRgb(e);
  const R = e.r;
  const pul = 0.5 + 0.5 * Math.sin(t * 2.8 + e.seed);
  ctx.save();
  ctx.translate(e.x, e.y);
  // 1) soft threat wash — flat radial gradient anchored on the footprint
  const wash = ctx.createRadialGradient(0, 0, R * 0.25, 0, 0, R * 1.5);
  wash.addColorStop(0, `rgba(${rgb},${0.15 + pul * 0.07})`);
  wash.addColorStop(0.72, `rgba(${rgb},${0.06 + pul * 0.04})`);
  wash.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = wash;
  ctx.beginPath(); ctx.arc(0, 0, R * 1.5, 0, TAU); ctx.fill();
  // 2) ink-backed accent ring exactly on the collision footprint
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(13,9,25,0.6)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, R + 5, 0, TAU); ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb},${0.55 + 0.4 * pul})`; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 0, R + 5, 0, TAU); ctx.stroke();
  // 3) radar pulse sweep — bright arc segment orbiting the ring
  const swA = t * 1.7 + e.seed;
  ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.3 * pul})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, R + 5, swA, swA + 1.05); ctx.stroke();
  // 4) counter-rotating inner dash ring (dash offset drives the spin)
  ctx.strokeStyle = `rgba(${rgb},0.42)`; ctx.lineWidth = 2;
  ctx.setLineDash([9, 9]); ctx.lineDashOffset = -t * 26;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.76, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  // 5) orbiting diamond markers — ink diamond + accent core
  for (let i = 0; i < 6; i++) {
    const a = t * 0.65 + e.seed + i * TAU / 6;
    ctx.save();
    ctx.translate(Math.cos(a) * (R + 15), Math.sin(a) * (R + 15));
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(13,9,25,0.75)';
    ctx.beginPath(); ctx.moveTo(6.5, 0); ctx.lineTo(0, 4.8); ctx.lineTo(-6.5, 0); ctx.lineTo(0, -4.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(${rgb},${0.68 + 0.32 * pul})`;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(0, 2.9); ctx.lineTo(-4, 0); ctx.lineTo(0, -2.9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/* Silhouette rim — drawn inside drawEnemy right after the body pass, so
   it wraps the boss's hurtbox silhouette against any background. */
function drawBossRim(ctx, e, t) {
  const rgb = bossRgb(e);
  const pul = 0.5 + 0.5 * Math.sin(t * 4.2 + e.seed * 2);
  const R = e.r + 2.5;
  ctx.strokeStyle = 'rgba(13,9,25,0.85)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb},${0.6 + 0.35 * pul})`; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  // travelling rim-light sheen — a slow bright arc crawling the silhouette
  const sa = -t * 1.1 + e.seed;
  ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.25 * pul})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, R, sa, sa + 1.15); ctx.stroke();
}

/* Overhead crown emblem + floating HP bar — painted in one pass above
   every entity so boss badges never get buried by crowd y-sorting. */
export function drawBossOverlays(ctx, G, t) {
  const bounds = getViewBounds(G, 260);
  for (const e of G.enemies) {
    if (!e.boss || e.hp <= 0 || e.cloneOf) continue; // shades wear no crown
    if (!inView(e.x, e.y - e.r - 30, e.r + 120, bounds)) continue;
    const meta = metaFor(e.type) || {};
    const col = (e.pal && e.pal.col) || meta.col || '#ff1744';
    const bob = Math.sin(t * 3 + e.seed) * 3;
    const cx = e.x, cy = e.y - (e.z || 0) - e.r - 46 + bob;
    ctx.save();
    ctx.translate(cx, cy);
    // crown emblem — gold zigzag with ink outline + accent gem
    ctx.beginPath();
    ctx.moveTo(-13, 8); ctx.lineTo(-13, -3); ctx.lineTo(-6, 2.5); ctx.lineTo(0, -9);
    ctx.lineTo(6, 2.5); ctx.lineTo(13, -3); ctx.lineTo(13, 8);
    ctx.closePath();
    ctx.fillStyle = '#ffc400'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 3.5, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath(); ctx.arc(-13, -3, 2, 0, TAU); ctx.arc(13, -3, 2, 0, TAU); ctx.fill();
    ctx.restore();
    // floating HP bar under the crown
    const bw = Math.max(72, e.r * 1.9), bh = 8;
    const bx = cx - bw / 2, by = cy + 15;
    const frac = clamp(e.hp / e.maxHp, 0, 1);
    ctx.beginPath(); ctx.roundRect(bx - 2.5, by - 2.5, bw + 5, bh + 5, 4.5);
    ctx.fillStyle = 'rgba(13,9,25,0.88)'; ctx.fill();
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 3);
    ctx.fillStyle = '#2a2140'; ctx.fill();
    if (frac > 0) {
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(3, bw * frac), bh, 3);
      ctx.fillStyle = col; ctx.fill();
      ctx.beginPath(); ctx.roundRect(bx + 1, by + 1, Math.max(2, bw * frac - 2), 2.4, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    }
    // ailment-resistance shield badge — left of the HP bar
    const R = e.superBoss ? CFG.enemy.superBossResist : e.boss ? CFG.enemy.bossResist : null;
    if (R && Number.isFinite(R.chance) && R.chance > 0) {
      ctx.save();
      ctx.translate(bx - 20, by + bh / 2);
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(6, -4.5); ctx.lineTo(6, 1.5);
      ctx.quadraticCurveTo(6, 6, 0, 8); ctx.quadraticCurveTo(-6, 6, -6, 1.5);
      ctx.lineTo(-6, -4.5); ctx.closePath();
      ctx.fillStyle = 'rgba(13,9,25,0.88)'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = '700 7px Fredoka, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(R.chance * 100)), 0, 1);
      ctx.restore();
    }
    // 大茶飯護盾 chip — right of the HP bar while the crew lives
    if (e.crewShield && SB.crewShieldOn(e)) {
      ctx.save();
      ctx.translate(bx + bw + 20, by + bh / 2);
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(6, -4.5); ctx.lineTo(6, 1.5);
      ctx.quadraticCurveTo(6, 6, 0, 8); ctx.quadraticCurveTo(-6, 6, -6, 1.5);
      ctx.lineTo(-6, -4.5); ctx.closePath();
      ctx.fillStyle = 'rgba(255,196,0,0.92)'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '700 8px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('護', 0, 0.5);
      ctx.restore();
    }
    // skill callout — the authentic 中文 name of the live skill
    if (e.skillLabelT > 0 && e.skillLabel) {
      ctx.save();
      ctx.globalAlpha = clamp(e.skillLabelT / 0.3, 0, 1);
      ctx.font = '800 17px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = INK;
      ctx.strokeText(e.skillLabel, cx, cy - 14);
      ctx.fillStyle = '#fdf6e3';
      ctx.fillText(e.skillLabel, cx, cy - 14);
      ctx.font = '700 10px Fredoka, sans-serif';
      ctx.strokeText('SKILL', cx, cy - 34);
      ctx.fillStyle = col;
      ctx.fillText('SKILL', cx, cy - 34);
      ctx.restore();
    }
  }
}

/* Screen-edge off-screen pointer — a chunky ink-outlined arrow pinned to
   the viewport's safe rect (clears the top HUD, boss bar, dock, and stats
   panel), each wearing a crown badge + distance cue, with tangent de-overlap
   for duo fights and a gold "about to die" state. Screen space. */
export function drawBossPointers(ctx, G, t) {
  const { vw, vh, cam } = G;
  const zoom = cam.zoom || 1;
  const hw = vw / 2, hh = vh / 2;
  const cx = cam.x + cam.shx + hw, cy = cam.y + cam.shy + hh; // world point at screen centre
  // safe rect — top clears hud-top + boss bar, bottom clears the dock; the
  // left margin widens to 206 while the stats panel is open and the arrow
  // would otherwise land inside its vertical band
  const MR = 96, MT = 118, MB = 168;
  const x1 = vw - MR, y0 = MT, y1 = vh - MB;
  if (x1 <= 96 || y1 <= y0) return;
  const bandTop = vh / 2 - 250, bandBot = vh / 2 + 250;
  const panelOpen = G.statsOpen !== false;
  const p = G.player;
  const placed = [];
  for (const e of G.enemies) {
    if (!e.boss || e.hp <= 0 || e.cloneOf) continue;
    const sx = (e.x - cx) * zoom + hw, sy = (e.y - cy) * zoom + hh;
    const lx = (panelOpen && sy > bandTop && sy < bandBot) ? 206 : 96;
    if (sx >= lx && sx <= x1 && sy >= y0 && sy <= y1) continue; // on-screen
    const meta = metaFor(e.type) || {};
    const ang = Math.atan2(sy - hh, sx - hw);
    // pin on the safe-rect border along the centre→boss ray
    const dx = sx - hw, dy = sy - hh;
    const tx = dx !== 0 ? ((dx > 0 ? x1 : lx) - hw) / dx : Infinity;
    const ty = dy !== 0 ? ((dy > 0 ? y1 : y0) - hh) / dy : Infinity;
    let k = Math.min(tx, ty);
    let px = hw + dx * k, py = hh + dy * k;
    // pin landed left, inside the stats-panel band? re-pin against the wide margin
    if (panelOpen && lx === 96 && px <= lx + 0.5 && py > bandTop && py < bandBot) {
      k = Math.min(dx !== 0 ? (206 - hw) / dx : Infinity, ty);
      px = hw + dx * k; py = hh + dy * k;
    }
    // de-overlap: slide along the border tangent away from other arrows
    for (let pass = 0; pass < 4; pass++) {
      for (const q of placed) {
        const ddx = px - q.x, ddy = py - q.y;
        const d = Math.hypot(ddx, ddy);
        if (d < 42 && d > 0.001) {
          const push = (42 - d) * 0.6;
          if (px <= lx + 0.5 || px >= x1 - 0.5) py = clamp(py + (ddy >= 0 ? push : -push), y0, y1);
          else px = clamp(px + (ddx >= 0 ? push : -push), 96, x1);
        }
      }
    }
    placed.push({ x: px, y: py });
    const dist = Math.hypot(e.x - p.x, e.y - p.y);
    const low = e.hp / e.maxHp < 0.25; // about to die — gold + fast pulse
    const pul = 1 + (low ? 0.12 : 0.08) * Math.sin(t * (low ? 11 : 6.5) + e.seed);
    const ac = low ? '#ffc400' : (meta.col || '#ff1744');
    ctx.save();
    ctx.translate(px, py);
    // crown badge + distance cue on the inward (tail) side
    const bx = -Math.cos(ang) * 31, by = -Math.sin(ang) * 31;
    ctx.save();
    ctx.translate(bx, by);
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, TAU);
    ctx.fillStyle = 'rgba(18,13,29,0.85)'; ctx.fill();
    ctx.strokeStyle = ac; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.scale(0.5, 0.5);
    ctx.beginPath();
    ctx.moveTo(-13, 8); ctx.lineTo(-13, -3); ctx.lineTo(-6, 2.5); ctx.lineTo(0, -9);
    ctx.lineTo(6, 2.5); ctx.lineTo(13, -3); ctx.lineTo(13, 8); ctx.closePath();
    ctx.fillStyle = '#ffc400'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    ctx.font = '700 11px Fredoka, "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = INK;
    const dtxt = Math.max(1, Math.round(dist / 40)) + 'm';
    ctx.strokeText(dtxt, bx, by + 16.5);
    ctx.fillStyle = low ? '#ffc400' : '#fdf6e3';
    ctx.fillText(dtxt, bx, by + 16.5);
    // arrow head
    ctx.rotate(ang);
    ctx.scale(pul, pul);
    ctx.beginPath();
    ctx.moveTo(21, 0); ctx.lineTo(-12, -14); ctx.lineTo(-5, 0); ctx.lineTo(-12, 14);
    ctx.closePath();
    ctx.fillStyle = ac; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-1, -6.5); ctx.lineTo(-1, 6.5); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    ctx.restore();
  }
}

function inkStroke(ctx, w = 3) { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }

function drawLantern(ctx, e, t, flash) {
  const jit = Math.sin(t * 15 + e.seed * 9) * 0.09;
  ctx.rotate(jit);
  drawSh(ctx, 0, e.r + 8, e.r * 0.8);
  // ghost tail
  ctx.fillStyle = flash ? '#fff' : 'rgba(255,120,160,0.55)';
  ctx.beginPath();
  ctx.moveTo(-9, 8);
  ctx.quadraticCurveTo(-6, 16 + Math.sin(t * 9 + e.seed) * 3, -9, 22);
  ctx.quadraticCurveTo(0, 18, 9, 22);
  ctx.quadraticCurveTo(6, 16 + Math.cos(t * 8 + e.seed) * 3, 9, 8);
  ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = flash ? '#fff' : '#ff3d5e';
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 13, 0, 0, TAU); ctx.fill();
  inkStroke(ctx, 3);
  // ribs
  ctx.strokeStyle = flash ? '#ddd' : 'rgba(160,20,50,0.6)'; ctx.lineWidth = 1.8;
  for (const yy of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(-13.5, yy); ctx.quadraticCurveTo(0, yy + 3, 13.5, yy); ctx.stroke(); }
  // caps
  ctx.fillStyle = flash ? '#fff' : '#ffc400';
  ctx.beginPath(); ctx.roundRect(-7, -17, 14, 5, 2); ctx.fill(); inkStroke(ctx, 2.2);
  ctx.beginPath(); ctx.roundRect(-6, 11, 12, 4.5, 2); ctx.fill(); inkStroke(ctx, 2.2);
  // glow + face
  ctx.fillStyle = 'rgba(255,220,120,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 0, 11, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-4.5, -1.5, 2, 0, TAU); ctx.arc(4.5, -1.5, 2, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-7, -4.5); ctx.lineTo(-2.5, -3); ctx.moveTo(7, -4.5); ctx.lineTo(2.5, -3); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 5, 3, 0.15, Math.PI - 0.15); ctx.stroke();
}

function drawCooker(ctx, e, t, flash) {
  const hop = Math.max(0, Math.sin(e.hopT));
  drawSh(ctx, 0, e.r + 7, e.r * 0.85);
  ctx.translate(0, -hop * 7);
  ctx.scale(1 + hop * 0.06, 1 - hop * 0.06 + (1 - hop) * 0.08);
  // body
  ctx.fillStyle = flash ? '#fff' : '#d7dce6';
  ctx.beginPath(); ctx.roundRect(-14, -8, 28, 22, 7); ctx.fill(); inkStroke(ctx, 3);
  ctx.fillStyle = flash ? '#eee' : '#ff1744';
  ctx.beginPath(); ctx.roundRect(-14, 4, 28, 8, [0, 0, 7, 7]); ctx.fill(); inkStroke(ctx, 2.4);
  // lid
  ctx.fillStyle = flash ? '#fff' : '#b8bfce';
  ctx.beginPath(); ctx.ellipse(0, -8, 13, 5.5, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); inkStroke(ctx, 3);
  ctx.fillStyle = flash ? '#fff' : '#ff8a3c';
  ctx.beginPath(); ctx.arc(0, -13, 3.4, 0, TAU); ctx.fill(); inkStroke(ctx, 2.2);
  // steam
  ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6 + e.seed);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, -16); ctx.quadraticCurveTo(7, -21, 4, -25); ctx.stroke();
  ctx.globalAlpha = 1;
  // angry face
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-5, 0, 1.9, 0, TAU); ctx.arc(5, 0, 1.9, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -3.5); ctx.lineTo(-3, -2); ctx.moveTo(8, -3.5); ctx.lineTo(3, -2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 4.5, 2.6, 0.2, Math.PI - 0.2); ctx.stroke();
}

function drawGolem(ctx, e, t, flash) {
  const sl = Math.sin(t * 6 + e.seed);
  drawSh(ctx, 0, e.r + 10, e.r * 1.05);
  // legs
  ctx.fillStyle = flash ? '#fff' : '#5c6273';
  ctx.beginPath(); ctx.roundRect(-16, 18 + sl, 12, 12, 4); ctx.roundRect(4, 18 - sl, 12, 12, 4); ctx.fill(); inkStroke(ctx, 2.6);
  // shutter body
  const gr = ctx.createLinearGradient(0, -e.r, 0, e.r);
  gr.addColorStop(0, flash ? '#fff' : '#9aa3b8'); gr.addColorStop(1, flash ? '#eee' : '#6b7387');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.roundRect(-e.r * 0.85, -e.r, e.r * 1.7, e.r * 2, 10); ctx.fill(); inkStroke(ctx, 3.4);
  // slats
  ctx.strokeStyle = flash ? '#ddd' : 'rgba(40,44,60,0.55)'; ctx.lineWidth = 2.4;
  for (let y = -e.r + 10; y < e.r - 4; y += 9) { ctx.beginPath(); ctx.moveTo(-e.r * 0.85 + 3, y); ctx.lineTo(e.r * 0.85 - 3, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.6;
  for (let y = -e.r + 12; y < e.r - 4; y += 9) { ctx.beginPath(); ctx.moveTo(-e.r * 0.85 + 3, y); ctx.lineTo(e.r * 0.85 - 3, y); ctx.stroke(); }
  // grumpy face plate
  ctx.fillStyle = flash ? '#fff' : '#39404f';
  ctx.beginPath(); ctx.roundRect(-15, -e.r + 6, 30, 20, 7); ctx.fill(); inkStroke(ctx, 2.6);
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(-6.5, -e.r + 14, 3, 0, TAU); ctx.arc(6.5, -e.r + 14, 3, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-10, -e.r + 9); ctx.lineTo(-3.5, -e.r + 11.5); ctx.moveTo(10, -e.r + 9); ctx.lineTo(3.5, -e.r + 11.5); ctx.stroke();
  // shutter shield arm facing player
  ctx.save(); ctx.rotate(e.facing);
  ctx.translate(e.r * 0.9, 0);
  ctx.fillStyle = flash ? '#fff' : '#828a9e';
  ctx.beginPath(); ctx.roundRect(-6, -e.r * 0.75, 12, e.r * 1.5, 5); ctx.fill(); inkStroke(ctx, 3);
  ctx.strokeStyle = 'rgba(40,44,60,0.6)'; ctx.lineWidth = 2;
  for (let y = -e.r * 0.6; y < e.r * 0.66; y += 8) { ctx.beginPath(); ctx.moveTo(-5, y); ctx.lineTo(5, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath(); ctx.roundRect(-4, -e.r * 0.7, 3, e.r * 1.4, 2); ctx.fill();
  ctx.restore();
}

function drawScaffold(ctx, e, t, flash) {
  const sl = Math.sin(t * 4.5 + e.seed);
  drawSh(ctx, 0, e.r + 12, e.r * 1.1);
  ctx.translate(0, sl * 2);
  const R0 = e.r;
  // bamboo frame body
  ctx.strokeStyle = flash ? '#fff' : '#a8c66c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-R0 * 0.7, -R0); ctx.lineTo(-R0 * 0.7, R0);
  ctx.moveTo(R0 * 0.7, -R0); ctx.lineTo(R0 * 0.7, R0);
  ctx.moveTo(-R0 * 0.85, -R0 * 0.55); ctx.lineTo(R0 * 0.85, -R0 * 0.55);
  ctx.moveTo(-R0 * 0.85, R0 * 0.45); ctx.lineTo(R0 * 0.85, R0 * 0.45);
  ctx.moveTo(-R0 * 0.7, -R0 * 0.55); ctx.lineTo(R0 * 0.7, R0 * 0.45);
  ctx.stroke();
  ctx.strokeStyle = flash ? '#eee' : '#7c9c46'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-R0 * 0.7 - 2, -R0); ctx.lineTo(-R0 * 0.7 - 2, R0);
  ctx.moveTo(R0 * 0.7 - 2, -R0); ctx.lineTo(R0 * 0.7 - 2, R0);
  ctx.stroke();
  // rope ties
  ctx.fillStyle = '#e8b820';
  for (const [xx, yy] of [[-R0 * 0.7, -R0 * 0.55], [R0 * 0.7, -R0 * 0.55], [-R0 * 0.7, R0 * 0.45], [R0 * 0.7, R0 * 0.45]]) {
    ctx.beginPath(); ctx.arc(xx, yy, 5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
  }
  // brute face
  ctx.fillStyle = flash ? '#fff' : '#f0c089';
  ctx.beginPath(); ctx.arc(0, -4, 17, 0, TAU); ctx.fill(); inkStroke(ctx, 3.2);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-6, -7, 2.6, 0, TAU); ctx.arc(6, -7, 2.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-10.5, -13); ctx.lineTo(-3, -10); ctx.moveTo(10.5, -13); ctx.lineTo(3, -10); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 4, 5.5, 0.2, Math.PI - 0.2); ctx.stroke();
  // hard hat
  ctx.fillStyle = flash ? '#fff' : '#ffc400';
  ctx.beginPath(); ctx.arc(0, -16, 15, Math.PI, 0); ctx.closePath(); ctx.fill(); inkStroke(ctx, 3);
  ctx.beginPath(); ctx.roundRect(-18, -17, 36, 5, 3); ctx.fill(); inkStroke(ctx, 2.4);
  // fists
  ctx.fillStyle = flash ? '#fff' : '#e0a866';
  ctx.beginPath(); ctx.arc(-R0 * 0.95, 6 + sl * 4, 10, 0, TAU); ctx.fill(); inkStroke(ctx, 3);
  ctx.beginPath(); ctx.arc(R0 * 0.95, 6 - sl * 4, 10, 0, TAU); ctx.fill(); inkStroke(ctx, 3);
}

function drawSpirit(ctx, e, t, flash) {
  const bob = Math.sin(t * 3.2 + e.seed) * 4;
  drawSh(ctx, 0, e.r + 16, e.r * 0.75, 0.25);
  ctx.translate(0, bob);
  // telegraph line
  if (e.phase === 'tele') {
    const k = 1 - e.phT / 1.3;
    ctx.save(); ctx.rotate(e.aim - 0);
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 22);
    ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 2 + k * 3;
    ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(560, 0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.rotate(Math.sin(t * 2.2 + e.seed) * 0.06);
  // board
  ctx.fillStyle = flash ? '#fff' : '#2c2145';
  ctx.beginPath(); ctx.roundRect(-26, -22, 52, 44, 9); ctx.fill(); inkStroke(ctx, 3.4);
  // neon tube frame
  const c1 = flash ? '#fff' : (e.seed > 50 ? '#ff2a85' : '#00e5ff');
  ctx.save();
  ctx.strokeStyle = c1; ctx.lineWidth = 2.6;
  ctx.shadowColor = c1; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.roundRect(-21, -17, 42, 34, 6); ctx.stroke();
  ctx.font = '700 26px Fredoka, "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.shadowBlur = 15;
  ctx.fillText('妖', 0, 1);
  ctx.restore();
  // charging glow
  if (e.phase === 'tele') {
    ctx.fillStyle = `rgba(255,42,133,${0.5 + 0.4 * Math.sin(t * 24)})`;
    ctx.beginPath(); ctx.arc(0, 1, 5 + (1 - e.phT) * 5, 0, TAU); ctx.fill();
  }
  // hover jets
  ctx.fillStyle = 'rgba(0,229,255,0.5)';
  const jf = 4 + Math.sin(t * 18 + e.seed) * 2;
  ctx.beginPath(); ctx.ellipse(-13, 26 + jf * 0.3, 4, jf * 0.6, 0, 0, TAU); ctx.ellipse(13, 26 + jf * 0.3, 4, jf * 0.6, 0, 0, TAU); ctx.fill();
}

function drawVan(ctx, e, t, flash) {
  const flip = Math.cos(e.facing) < 0 ? -1 : 1;
  const rev = e.charge === 'tele' ? Math.sin(t * 30) * 2 : 0;
  drawSh(ctx, 0, 44, 62, 0.4);
  ctx.translate(rev, 0); ctx.scale(flip, 1);
  // wheels
  ctx.fillStyle = flash ? '#fff' : '#191423';
  ctx.beginPath(); ctx.roundRect(-44, 26, 22, 16, 6); ctx.roundRect(22, 26, 22, 16, 6); ctx.fill(); inkStroke(ctx, 3);
  // body
  ctx.fillStyle = flash ? '#fff' : '#e8232f';
  ctx.beginPath(); ctx.roundRect(-52, -34, 104, 66, 14); ctx.fill(); inkStroke(ctx, 3.8);
  // white roof band
  ctx.fillStyle = flash ? '#fff' : '#f5efdd';
  ctx.beginPath(); ctx.roundRect(-52, -34, 104, 22, [14, 14, 0, 0]); ctx.fill(); inkStroke(ctx, 3);
  // yellow stripe
  ctx.fillStyle = flash ? '#eee' : '#ffc400';
  ctx.beginPath(); ctx.roundRect(-52, 4, 104, 8, 3); ctx.fill(); inkStroke(ctx, 2.2);
  // windshield with angry brows
  ctx.fillStyle = flash ? '#eee' : '#9fd8e8';
  ctx.beginPath(); ctx.roundRect(-36, -30, 72, 20, 6); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-30, -26); ctx.lineTo(-10, -21); ctx.moveTo(30, -26); ctx.lineTo(10, -21); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-16, -18, 3, 0, TAU); ctx.arc(16, -18, 3, 0, TAU); ctx.fill();
  // headlights
  const hg = e.charge === 'run' || e.charge === 'tele';
  ctx.save();
  if (hg) { ctx.shadowColor = '#ffe082'; ctx.shadowBlur = 22; }
  ctx.fillStyle = hg ? '#fff59d' : '#ffd54a';
  ctx.beginPath(); ctx.ellipse(46, 12, 7, 9, 0, 0, TAU); ctx.ellipse(-46, 12, 5, 8, 0, 0, TAU); ctx.fill();
  ctx.restore();
  inkStroke(ctx, 2.6);
  // roof sign 紅VAN
  ctx.fillStyle = flash ? '#fff' : '#ffc400';
  ctx.beginPath(); ctx.roundRect(-18, -44, 36, 12, 5); ctx.fill(); inkStroke(ctx, 2.6);
  ctx.fillStyle = INK; ctx.font = '700 10px Fredoka, "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('紅VAN', 0, -37.5);
  // charge speed lines
  if (e.charge === 'run') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const yy = -24 + i * 16;
      ctx.beginPath(); ctx.moveTo(-56 - 14 * ((t * 9 + i) % 1.6), yy); ctx.lineTo(-56, yy); ctx.stroke();
    }
  }
}

function drawDimsum(ctx, e, t, flash) {
  const hop = Math.abs(Math.sin(e.hopT));
  drawSh(ctx, 0, 66, 70, 0.42);
  ctx.translate(0, -hop * 8);
  ctx.scale(1 + hop * 0.04, 1 - hop * 0.05 + (1 - hop) * 0.07);
  // lower steamer tier
  ctx.fillStyle = flash ? '#fff' : '#c99a54';
  ctx.beginPath(); ctx.roundRect(-58, 4, 116, 58, 12); ctx.fill(); inkStroke(ctx, 3.8);
  // weave lines
  ctx.strokeStyle = flash ? '#ddd' : '#9a6f33'; ctx.lineWidth = 2.2;
  for (let y = 14; y < 58; y += 11) { ctx.beginPath(); ctx.moveTo(-55, y); ctx.lineTo(55, y); ctx.stroke(); }
  for (let x = -45; x <= 45; x += 15) { ctx.beginPath(); ctx.moveTo(x, 7); ctx.lineTo(x, 59); ctx.stroke(); }
  // upper tier
  ctx.fillStyle = flash ? '#fff' : '#d8ab63';
  ctx.beginPath(); ctx.roundRect(-48, -34, 96, 40, 10); ctx.fill(); inkStroke(ctx, 3.4);
  ctx.strokeStyle = flash ? '#ddd' : '#a5793c'; ctx.lineWidth = 2;
  for (let y = -26; y < 2; y += 10) { ctx.beginPath(); ctx.moveTo(-45, y); ctx.lineTo(45, y); ctx.stroke(); }
  // domed lid
  ctx.fillStyle = flash ? '#fff' : '#e0b877';
  ctx.beginPath(); ctx.ellipse(0, -34, 50, 18, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); inkStroke(ctx, 3.4);
  ctx.fillStyle = flash ? '#fff' : '#b5854a';
  ctx.beginPath(); ctx.arc(0, -50, 7, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  // steam from lid
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const sx of [-26, 0, 26]) {
    ctx.beginPath(); ctx.moveTo(sx, -44);
    ctx.quadraticCurveTo(sx + 6 * Math.sin(t * 4 + sx), -56, sx + 3 * Math.sin(t * 3 + sx), -66);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // king face
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-17, 26, 4.4, 0, TAU); ctx.arc(17, 26, 4.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(-25, 17); ctx.lineTo(-11, 21); ctx.moveTo(25, 17); ctx.lineTo(11, 21); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 38, 8, 0.15, Math.PI - 0.15); ctx.stroke();
  // rosy cheeks
  ctx.fillStyle = 'rgba(255,110,110,0.5)';
  ctx.beginPath(); ctx.arc(-28, 34, 5.5, 0, TAU); ctx.arc(28, 34, 5.5, 0, TAU); ctx.fill();
  // crown
  ctx.fillStyle = flash ? '#fff' : '#ffc400';
  ctx.beginPath();
  ctx.moveTo(-20, -52); ctx.lineTo(-20, -66); ctx.lineTo(-10, -58); ctx.lineTo(0, -70); ctx.lineTo(10, -58); ctx.lineTo(20, -66); ctx.lineTo(20, -52);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 3);
}

/* Charge telegraph lane — pulsing red/orange band painted on the ground
   from the attacker's edge along e.aim, drawn UNDER the body so it reads
   as floor paint. Same aim + length the commit uses (1:1 with hitbox). */
function drawChargeLane(ctx, e, len, w, t) {
  const pulse = 0.55 + 0.45 * Math.sin(t * 22);
  ctx.save();
  ctx.rotate(e.aim);
  const x0 = e.r * 0.6;
  const gr = ctx.createLinearGradient(x0, 0, x0 + len, 0);
  gr.addColorStop(0, `rgba(255,61,46,${0.5 * pulse})`);
  gr.addColorStop(0.7, `rgba(255,138,60,${0.32 * pulse})`);
  gr.addColorStop(1, 'rgba(255,138,60,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(x0, -w / 2, len, w);
  ctx.strokeStyle = `rgba(255,61,46,${0.85 * pulse})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(x0, -w / 2, len, w);
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(255,233,160,${0.7 * pulse})`;
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const cx = x0 + 50 + i * (len / 4);
    ctx.beginPath();
    ctx.moveTo(cx, -w * 0.28); ctx.lineTo(cx + 15, 0); ctx.lineTo(cx, w * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGangster(ctx, e, t, flash) {
  const flip = Math.cos(e.facing) < 0 ? -1 : 1;
  const tele = e.phase === 'tele';
  const slash = e.phase === 'slash';
  // metallic arc ribbon at the CURRENT sweep angle (1:1 with the band)
  if (slash) {
    const k = 1 - e.phT / 0.24;
    const a = e.aim - 0.85 + 1.7 * k;
    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(a);
    const gr = ctx.createLinearGradient(24, 0, 96, 0);
    gr.addColorStop(0, 'rgba(223,230,238,0.04)');
    gr.addColorStop(0.75, 'rgba(223,230,238,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(24, -3);
    ctx.quadraticCurveTo(60, -17, 96, 0);
    ctx.quadraticCurveTo(60, 17, 24, 3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawSh(ctx, 0, e.r + 7, e.r * 0.9);
  ctx.save();
  ctx.scale(flip, 1);
  // legs
  const sl = Math.sin(t * 9 + e.seed);
  ctx.fillStyle = flash ? '#fff' : '#23273a';
  ctx.beginPath(); ctx.roundRect(-11, 8 + sl * 2, 9, 13, 3); ctx.roundRect(2, 8 - sl * 2, 9, 13, 3); ctx.fill(); inkStroke(ctx, 2.4);
  // dark shirt torso
  ctx.fillStyle = flash ? '#fff' : '#1d2233';
  ctx.beginPath(); ctx.roundRect(-14, -10, 28, 22, 7); ctx.fill(); inkStroke(ctx, 3);
  // open collar + gold chain
  ctx.fillStyle = flash ? '#eee' : '#e8e2d0';
  ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(0, -2); ctx.lineTo(5, -10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = flash ? '#ddd' : '#ffc400'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -1, 6, 0.25, Math.PI - 0.25); ctx.stroke();
  // head — bald crown, slicked sides
  ctx.fillStyle = flash ? '#fff' : '#e0a870';
  ctx.beginPath(); ctx.arc(0, -18, 10, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = flash ? '#eee' : '#191424';
  ctx.beginPath(); ctx.arc(0, -19.5, 10, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill();
  // shades + scar
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(-8, -21, 16, 5, 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(4.5, -14.5); ctx.lineTo(7.5, -11.5); ctx.stroke();
  ctx.restore();
  // knife arm in world space — glint during tele, sweep during slash
  let ka;
  if (slash) ka = e.aim - 0.85 + 1.7 * (1 - e.phT / 0.24);
  else if (tele) ka = e.aim + 0.3 + Math.sin(t * 28) * 0.12;
  else ka = e.facing + 0.6;
  ctx.save();
  ctx.translate(0, -8);
  ctx.rotate(ka);
  ctx.fillStyle = flash ? '#fff' : '#e0a870';
  ctx.beginPath(); ctx.roundRect(0, -3, 16, 6, 3); ctx.fill(); inkStroke(ctx, 2);
  ctx.fillStyle = flash ? '#eee' : '#2b2f42';
  ctx.beginPath(); ctx.roundRect(14, -2.5, 9, 5, 2); ctx.fill(); inkStroke(ctx, 1.8);
  ctx.fillStyle = flash ? '#fff' : '#dfe6ee';
  ctx.beginPath(); ctx.moveTo(23, -2); ctx.lineTo(38, 0); ctx.lineTo(23, 2); ctx.closePath(); ctx.fill(); inkStroke(ctx, 1.6);
  if (tele) {
    // butterfly-knife glint flash during the wind-up
    const gk = 0.45 + 0.55 * Math.abs(Math.sin(t * 26));
    ctx.fillStyle = `rgba(232,244,255,${gk})`;
    ctx.beginPath();
    ctx.moveTo(41, -8); ctx.lineTo(44.5, 0); ctx.lineTo(41, 8); ctx.lineTo(37.5, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawTeslun(ctx, e, t, flash) {
  const tele = e.phase === 'tele', run = e.phase === 'run';
  // lane telegraph painted under the car
  if (tele) drawChargeLane(ctx, e, CHARGE_TELE.len, CHARGE_TELE.w, t);
  drawSh(ctx, 0, e.r * 0.7 + 8, e.r * 1.1);
  ctx.save();
  // body faces the locked charge aim while committing, idle facing otherwise
  ctx.rotate(tele || run ? e.aim : e.facing);
  const R = e.r; // 34
  // wheels
  ctx.fillStyle = '#15121f';
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.beginPath(); ctx.roundRect(sx * R * 0.62 - 5, sy * R * 0.86 - 6, 10, 12, 3); ctx.fill();
  }
  // chassis — generic electric sedan, no badges
  ctx.fillStyle = flash ? '#fff' : '#dfe4ee';
  ctx.beginPath(); ctx.roundRect(-R * 0.78, -R * 0.92, R * 1.56, R * 1.84, 12); ctx.fill(); inkStroke(ctx, 3.4);
  // panoramic glass canopy
  ctx.fillStyle = flash ? '#eee' : '#1c2338';
  ctx.beginPath(); ctx.roundRect(-R * 0.55, -R * 0.6, R * 1.1, R * 1.25, 9); ctx.fill(); inkStroke(ctx, 2.4);
  ctx.fillStyle = 'rgba(159,244,255,0.22)';
  ctx.beginPath(); ctx.roundRect(-R * 0.42, -R * 0.48, R * 0.84, R * 0.4, 5); ctx.fill();
  // T emblem on the hood
  ctx.fillStyle = flash ? '#fff' : '#8f9aaa';
  ctx.beginPath();
  ctx.roundRect(R * 0.48, -R * 0.48, R * 0.22, R * 0.12, 2);
  ctx.roundRect(R * 0.55, -R * 0.38, R * 0.08, R * 0.24, 2);
  ctx.fill();
  // headlights — strobe during rev-up, solid while running
  const lit = tele ? 0.55 + 0.45 * Math.sin(t * 22) : run ? 1 : 0.35;
  ctx.fillStyle = `rgba(255,244,180,${lit})`;
  ctx.beginPath(); ctx.roundRect(R * 0.6, -R * 0.62, 6, 10, 2); ctx.roundRect(R * 0.6, R * 0.62 - 10, 6, 10, 2); ctx.fill();
  if (tele) {
    // headlight flash cones sweeping the lane
    ctx.fillStyle = `rgba(255,244,180,${0.26 * lit})`;
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(R * 0.66, sy * R * 0.55);
      ctx.lineTo(R * 0.66 + 95, sy * R * 0.55 - 34);
      ctx.lineTo(R * 0.66 + 95, sy * R * 0.55 + 12);
      ctx.closePath(); ctx.fill();
    }
  }
  // tail light bar
  ctx.fillStyle = tele || run ? '#ff1744' : '#a02040';
  ctx.beginPath(); ctx.roundRect(-R * 0.78, -R * 0.5, 5, R, 2); ctx.fill();
  // charge-port glow while ramming
  if (run) {
    ctx.fillStyle = `rgba(159,244,255,${0.5 + 0.3 * Math.sin(t * 30)})`;
    ctx.beginPath(); ctx.arc(-R * 0.3, 0, 4, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawShirtman(ctx, e, t, flash) {
  const flip = Math.cos(e.facing) < 0 ? -1 : 1;
  const wtele = e.phase === 'wtele', whip = e.phase === 'whip';
  const sptele = e.phase === 'sptele', spit = e.phase === 'spit';
  // shirt sweep ribbon — trailing cloth behind the current sweep angle
  if (whip) {
    const k = 1 - e.phT / 0.3;
    const lo = e.aim - 1.35 + 2.7 * k;
    ctx.save();
    ctx.translate(0, -6);
    ctx.fillStyle = flash ? '#fff' : 'rgba(242,238,224,0.72)';
    ctx.beginPath();
    const r1 = 28, r2 = 104;
    ctx.moveTo(Math.cos(lo - 0.95) * r1, Math.sin(lo - 0.95) * r1);
    for (let i = 0; i <= 6; i++) {
      const a = lo - 0.95 + (0.95 * i) / 6;
      const wob = Math.sin(t * 30 + i * 1.7) * 8;
      ctx.lineTo(Math.cos(a) * (r2 + wob), Math.sin(a) * (r2 + wob));
    }
    for (let i = 6; i >= 0; i--) {
      const a = lo - 0.95 + (0.95 * i) / 6;
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,110,90,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  drawSh(ctx, 0, e.r + 7, e.r * 0.9);
  ctx.save();
  ctx.scale(flip, 1);
  const pump = Math.sin(t * 12 + e.seed * 3);
  // legs + sandals
  ctx.fillStyle = flash ? '#fff' : '#3a3245';
  ctx.beginPath(); ctx.roundRect(-10, 8 + pump * 2, 8, 12, 3); ctx.roundRect(2, 8 - pump * 2, 8, 12, 3); ctx.fill(); inkStroke(ctx, 2.2);
  // checkered shirt torso
  ctx.fillStyle = flash ? '#fff' : '#f2eee0';
  ctx.beginPath(); ctx.roundRect(-13, -10, 26, 21, 7); ctx.fill(); inkStroke(ctx, 3);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-13, -10, 26, 21, 7); ctx.clip();
  ctx.strokeStyle = 'rgba(90,120,190,0.4)'; ctx.lineWidth = 1.6;
  for (let i = -12; i <= 12; i += 6) { ctx.beginPath(); ctx.moveTo(i, -10); ctx.lineTo(i, 11); ctx.stroke(); }
  for (let j = -8; j <= 10; j += 6) { ctx.beginPath(); ctx.moveTo(-13, j); ctx.lineTo(13, j); ctx.stroke(); }
  ctx.restore();
  // head — fringe + wide eyes
  ctx.fillStyle = flash ? '#fff' : '#e6b07e';
  ctx.beginPath(); ctx.arc(0, -17, 9.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2.6);
  ctx.fillStyle = flash ? '#eee' : '#4a3524';
  ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI * 1.1, Math.PI * 1.9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.5, -17, 1.6, 0, TAU); ctx.arc(3.5, -17, 1.6, 0, TAU); ctx.fill();
  if (sptele || spit) {
    // hacking open mouth + gathering droplet
    ctx.beginPath(); ctx.arc(0, -12.5, 2.6, 0, TAU); ctx.fill();
    if (sptele) {
      ctx.fillStyle = '#7dffb8';
      ctx.beginPath(); ctx.arc(0, -12, Math.max(1, 1.6 + Math.sin(t * 18)), 0, TAU); ctx.fill();
    }
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(4, -12.5); ctx.stroke();
  }
  ctx.restore();
  // shirt-in-hand cloth — wound overhead in wtele, sweeping in whip
  ctx.save();
  let ca;
  if (wtele) ca = e.aim - 1.2 + Math.sin(t * 20) * 0.15;
  else if (whip) ca = e.aim - 1.35 + 2.7 * (1 - e.phT / 0.3);
  else ca = e.facing + 0.9;
  ctx.translate(0, -8);
  ctx.rotate(ca);
  ctx.fillStyle = flash ? '#fff' : '#e6b07e';
  ctx.beginPath(); ctx.roundRect(0, -2.5, 14, 5, 2.5); ctx.fill(); inkStroke(ctx, 1.8);
  const fl = wtele ? 1 : 0.7;
  ctx.fillStyle = flash ? '#fff' : '#f2eee0';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.quadraticCurveTo(24, -10 * fl - Math.sin(t * 24) * 4, 36, -4 * fl);
  ctx.quadraticCurveTo(44, 2, 36, 8 * fl + Math.cos(t * 22) * 3);
  ctx.quadraticCurveTo(24, 12 * fl, 13, 4);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 2);
  ctx.restore();
}

function drawBoar(ctx, e, t, flash) {
  const tele = e.phase === 'tele', chg = e.phase === 'charge';
  // charge line painted under the body
  if (tele) drawChargeLane(ctx, e, 680, 36, t);
  drawSh(ctx, 0, e.r + 9, e.r * 1.05);
  ctx.save();
  // head-down commitment faces the locked charge aim
  ctx.rotate(tele || chg ? e.aim : e.facing);
  const R = e.r; // 24
  // bristle zigzag crest
  ctx.fillStyle = flash ? '#fff' : '#3d2f28';
  ctx.beginPath();
  ctx.moveTo(-R * 0.9, -R * 0.5);
  for (let i = 0; i <= 6; i++) {
    const x = -R * 0.9 + (i / 6) * R * 1.4;
    ctx.lineTo(x - 4, -R * 0.55 - (i % 2 ? 9 : 5));
    ctx.lineTo(x + 4, -R * 0.5);
  }
  ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = flash ? '#fff' : '#6b4a35';
  ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.78, 0, 0, TAU); ctx.fill(); inkStroke(ctx, 3.2);
  // legs (gallop while charging)
  ctx.fillStyle = flash ? '#eee' : '#4a3527';
  const gal = chg ? Math.sin(t * 26) : Math.sin(t * 8 + e.seed);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.beginPath(); ctx.roundRect(sx * R * 0.4 - 3, sy * R * 0.55 + gal * sx * sy * 2.5, 6, 9, 3); ctx.fill();
  }
  // head — dips lower the closer to committing
  const dip = chg ? 0.25 : tele ? 0.12 * Math.abs(Math.sin(t * 18)) : 0;
  ctx.save();
  ctx.translate(R * 0.75, R * 0.15 + dip * 8);
  ctx.rotate(dip);
  ctx.fillStyle = flash ? '#fff' : '#5c3f2d';
  ctx.beginPath(); ctx.ellipse(0, 0, R * 0.52, R * 0.46, 0, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  // snout
  ctx.fillStyle = flash ? '#eee' : '#8a6248';
  ctx.beginPath(); ctx.ellipse(R * 0.42, 2, R * 0.2, R * 0.26, 0, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(R * 0.4, 0, 1.5, 0, TAU); ctx.arc(R * 0.4, 5, 1.5, 0, TAU); ctx.fill();
  // curved white tusks
  ctx.strokeStyle = flash ? '#fff' : '#f5efdc'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(R * 0.32, R * 0.34); ctx.quadraticCurveTo(R * 0.66, R * 0.44, R * 0.58, R * 0.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(R * 0.32, -R * 0.3); ctx.quadraticCurveTo(R * 0.62, -R * 0.44, R * 0.56, -R * 0.04); ctx.stroke();
  // eye — burns red mid-charge
  ctx.fillStyle = chg ? '#ff3d2e' : INK;
  ctx.beginPath(); ctx.arc(R * 0.28, -R * 0.24, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();
  // pawing dust at the front hoof during the telegraph
  if (tele) {
    const pk = 0.5 + 0.5 * Math.sin(t * 18);
    ctx.fillStyle = `rgba(201,160,106,${0.5 * pk})`;
    ctx.beginPath();
    ctx.arc(Math.cos(e.aim) * (R + 6), Math.sin(e.aim) * (R + 6) + 10, 7 + pk * 4, 0, TAU);
    ctx.fill();
  }
}

function drawHo(ctx, e, t, flash) {
  const s = e.bs; // design-unit body scale — ground telegraphs share it 1:1
  const flip = Math.cos(e.facing) < 0 ? -1 : 1;
  const flare = e.phase === 'flare';
  const ftele = e.phase === 'flareTele';
  const sweep = e.phase === 'sweep';
  const stele = e.phase === 'sweepTele';
  const dtele = e.phase === 'dashTele';
  const dash = e.phase === 'dash';
  // dash spotlight lane (under body)
  if (dtele) drawChargeLane(ctx, e, 420 * s, 46 * s, t);
  // sweep ground circle — the radius the rotating leg strikes on
  if (stele || sweep) {
    ctx.save();
    ctx.strokeStyle = sweep ? 'rgba(255,213,74,0.85)' : 'rgba(255,213,74,0.5)';
    ctx.lineWidth = 3; ctx.setLineDash([12, 9]);
    ctx.beginPath(); ctx.arc(0, 0, 122 * s, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // flare sparkle ring — the 88px contact tick radius
  if (ftele || flare) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,213,74,${0.5 + 0.4 * Math.sin(t * 16)})`;
    ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.arc(0, 0, 88 * s, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd54a';
    for (let i = 0; i < 5; i++) {
      const a = t * 4 + i * TAU / 5;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 88 * s, Math.sin(a) * 88 * s, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  drawSh(ctx, 0, e.r + 12, e.r * 1.05);
  ctx.save();
  ctx.scale(s, s); // design-unit body — 1:1 with the scaled hitboxes
  if (flare) ctx.rotate(e.spinAng || 0);
  ctx.scale(flip, 1);
  const hop = Math.abs(Math.sin(e.hopT || 0));
  ctx.translate(0, -hop * 5);
  // legs — dark trousers + white sneakers
  ctx.fillStyle = flash ? '#fff' : '#262b3d';
  ctx.beginPath(); ctx.roundRect(-13, 10, 10, 16, 4); ctx.roundRect(3, 10, 10, 16, 4); ctx.fill(); inkStroke(ctx, 2.6);
  ctx.fillStyle = flash ? '#fff' : '#f4f2ea';
  ctx.beginPath(); ctx.roundRect(-15, 23, 13, 7, 3); ctx.roundRect(2, 23, 13, 7, 3); ctx.fill(); inkStroke(ctx, 2.2);
  // mint jacket torso
  ctx.fillStyle = flash ? '#fff' : '#8fe3c0';
  ctx.beginPath(); ctx.roundRect(-17, -14, 34, 27, 8); ctx.fill(); inkStroke(ctx, 3.2);
  ctx.strokeStyle = flash ? '#ddd' : '#2c8a68'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 11); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#f4f2ea';
  ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -8); ctx.lineTo(8, -14); ctx.closePath(); ctx.fill();
  // arms — pose per move
  ctx.fillStyle = flash ? '#fff' : '#8fe3c0';
  if (flare) {
    // one hand planted on the floor, one thrown up
    ctx.beginPath(); ctx.roundRect(-25, 2, 10, 18, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.beginPath(); ctx.roundRect(15, -28, 9, 17, 4); ctx.fill(); inkStroke(ctx, 2.4);
  } else if (dash || dtele) {
    // dance pose — arms spread wide
    ctx.save(); ctx.rotate(-0.5); ctx.beginPath(); ctx.roundRect(10, -4, 20, 8, 4); ctx.fill(); inkStroke(ctx, 2.4); ctx.restore();
    ctx.save(); ctx.rotate(0.6); ctx.beginPath(); ctx.roundRect(-30, -4, 20, 8, 4); ctx.fill(); inkStroke(ctx, 2.4); ctx.restore();
  } else {
    ctx.beginPath(); ctx.roundRect(-24, -8, 9, 17, 4); ctx.roundRect(15, -8, 9, 17, 4); ctx.fill(); inkStroke(ctx, 2.4);
  }
  // head + pink cap
  ctx.fillStyle = flash ? '#fff' : '#e6b07e';
  ctx.beginPath(); ctx.arc(0, -24, 11, 0, TAU); ctx.fill(); inkStroke(ctx, 3);
  ctx.fillStyle = flash ? '#fff' : '#ff8ac2';
  ctx.beginPath(); ctx.arc(0, -26, 11.5, Math.PI, 0); ctx.closePath(); ctx.fill(); inkStroke(ctx, 2.6);
  ctx.beginPath(); ctx.roundRect(5, -29.5, 11, 4.5, 2); ctx.fill(); inkStroke(ctx, 2);
  // face — happy eyes, smile, grey moustache
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-4, -24, 1.8, 0, TAU); ctx.arc(4, -24, 1.8, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -20.5, 4, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = flash ? '#eee' : '#cfd2da';
  ctx.beginPath(); ctx.ellipse(0, -21.5, 4.5, 1.8, 0, 0, TAU); ctx.fill();
  ctx.restore();
  // sweeping leg in world space — the drawn angle IS the hitbox
  if (sweep) {
    const a = e.sweepA || 0;
    ctx.save();
    ctx.scale(s, s); // leg geometry is design units; strike radius is 122 * s
    ctx.rotate(a);
    // motion smear trailing the leg
    ctx.fillStyle = 'rgba(255,213,74,0.26)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 118, -0.75, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#262b3d';
    ctx.beginPath(); ctx.roundRect(10, -5, 96, 10, 5); ctx.fill(); inkStroke(ctx, 2.6);
    ctx.fillStyle = flash ? '#fff' : '#f4f2ea';
    ctx.beginPath(); ctx.roundRect(100, -6.5, 16, 13, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.restore();
  }
}

function drawNana(ctx, e, t, flash) {
  const s = e.bs; // design-unit body scale — telegraphs & rings share it 1:1
  const flip = Math.cos(e.facing) < 0 ? -1 : 1;
  const wave = e.phase === 'wave';
  const wtele = e.phase === 'waveTele';
  const stele = e.phase === 'spotTele';
  // contracting heart ring during the wave telegraph
  if (wtele) {
    const rr = 270 * s * (0.4 + 0.6 * clamp(e.phT / 0.7, 0, 1));
    ctx.save();
    ctx.strokeStyle = 'rgba(255,42,133,0.75)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,229,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, Math.max(4, rr - 7 * s), 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // spotlight lane telegraph from the mic hand
  if (stele) {
    ctx.save();
    ctx.translate(0, -26 * s);
    ctx.rotate(e.aim);
    const pulse = 0.5 + 0.5 * Math.sin(t * 20);
    const gr = ctx.createLinearGradient(14, 0, 574, 0);
    gr.addColorStop(0, `rgba(255,255,255,${0.42 * pulse})`);
    gr.addColorStop(1, 'rgba(255,42,133,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(14 * s, -10 * s, 560 * s, 20 * s);
    ctx.strokeStyle = `rgba(255,42,133,${0.8 * pulse})`; ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(14 * s, -10 * s, 560 * s, 20 * s);
    ctx.setLineDash([]);
    ctx.restore();
  }
  // expanding sonic rings (skip not-yet-launched staggered rings)
  if (wave && e.rings) {
    for (const ring of e.rings) {
      if (ring.r <= 0) continue;
      const k = clamp(1 - ring.r / (300 * s), 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(255,42,133,${0.3 + 0.55 * k})`;
      ctx.lineWidth = (10 * (1 - k * 0.5) + 3) * s;
      ctx.beginPath(); ctx.arc(0, 0, ring.r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(0,229,255,${0.2 + 0.5 * k})`;
      ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(3, ring.r - 9 * s), 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(255,213,74,${0.5 + 0.4 * k})`;
      ctx.font = '700 ' + Math.round(16 * s) + 'px Fredoka, "Microsoft JhengHei", sans-serif';
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + t * 2;
        ctx.fillText('♪', Math.cos(a) * ring.r - 5, Math.sin(a) * ring.r + 5);
      }
      ctx.restore();
    }
  }
  drawSh(ctx, 0, e.r + 11, e.r * 0.95);
  ctx.save();
  ctx.scale(s, s); // design-unit body — 1:1 with the scaled hitboxes
  ctx.scale(flip, 1);
  ctx.rotate(Math.sin(t * 3 + e.seed) * 0.08);
  // tall white platform boots
  ctx.fillStyle = flash ? '#fff' : '#f4f2ea';
  ctx.beginPath(); ctx.roundRect(-11, 12, 9, 17, 3); ctx.roundRect(2, 12, 9, 17, 3); ctx.fill(); inkStroke(ctx, 2.4);
  ctx.fillStyle = flash ? '#eee' : '#c9c2b2';
  ctx.beginPath(); ctx.roundRect(-12, 26, 11, 4, 2); ctx.roundRect(1, 26, 11, 4, 2); ctx.fill(); inkStroke(ctx, 1.8);
  // triangle-pattern mini skirt
  ctx.fillStyle = flash ? '#fff' : '#ff2a85';
  ctx.beginPath();
  ctx.moveTo(-14, 2); ctx.lineTo(14, 2); ctx.lineTo(17, 15); ctx.lineTo(-17, 15);
  ctx.closePath(); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = flash ? '#eee' : '#ffd1e6';
  for (const tx of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(tx - 4, 5); ctx.lineTo(tx + 4, 5); ctx.lineTo(tx, 12); ctx.closePath(); ctx.fill(); }
  // white off-shoulder top
  ctx.fillStyle = flash ? '#fff' : '#fdf6f0';
  ctx.beginPath(); ctx.roundRect(-13, -14, 26, 18, 7); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.strokeStyle = flash ? '#ddd' : '#e6b07e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-12, -10); ctx.quadraticCurveTo(0, -14, 12, -10); ctx.stroke();
  // arms — mic arm rises for the wave
  const micUp = wtele || wave ? 6 : 0;
  ctx.strokeStyle = flash ? '#fff' : '#f0c090'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(20, -22 - micUp); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-16, 0); ctx.stroke();
  // mic
  ctx.save(); ctx.translate(20, -22 - micUp);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-2, -2, 4, 12, 2); ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#dfe6ee';
  ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, TAU); ctx.fill(); inkStroke(ctx, 1.8);
  ctx.restore();
  // head + twin tails
  ctx.fillStyle = flash ? '#fff' : '#f0c090';
  ctx.beginPath(); ctx.arc(0, -24, 10.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = flash ? '#eee' : '#3a2a20';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 13, -22, 5, 11, s * 0.35 + Math.sin(t * 5 + s) * 0.1, 0, TAU);
    ctx.fill(); inkStroke(ctx, 2.2);
  }
  ctx.fillStyle = flash ? '#333' : '#3a2a20';
  ctx.beginPath(); ctx.arc(0, -26.5, 10.6, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
  // face — eyes, singing mouth, blush
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.5, -23, 1.7, 0, TAU); ctx.arc(3.5, -23, 1.7, 0, TAU); ctx.fill();
  if (wave || wtele) {
    ctx.beginPath(); ctx.arc(0, -19, 2.6, 0, TAU); ctx.fill();
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -21, 3, 0.3, Math.PI - 0.3); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,110,140,0.4)';
  ctx.beginPath(); ctx.arc(-7, -20, 2.6, 0, TAU); ctx.arc(7, -20, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawJacky(ctx, e, t, flash) {
  const s = e.bs; // design-unit body scale — target ring & cone share it 1:1
  const flip = Math.cos(e.facing) < 0 ? -1 : 1;
  const z = e.z || 0;
  const ftele = e.phase === 'flurryTele', flurry = e.phase === 'flurry';
  const ktele = e.phase === 'kickTele', fly = e.phase === 'flykick';
  const ptele = e.phase === 'propTele', prop = e.phase === 'prop';
  const flipPh = e.phase === 'flip';
  // kick target ring — ground paint at the (possibly locked) target
  if (ktele && e.tx !== undefined) {
    const ox = e.tx - e.x, oy = e.ty - e.y;
    const locked = e.phT <= 0.25;
    const pk = 0.5 + 0.5 * Math.sin(t * (locked ? 30 : 14));
    ctx.save();
    ctx.strokeStyle = `rgba(255,196,0,${0.5 + 0.4 * pk})`;
    ctx.lineWidth = 4; ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.arc(ox, oy, 112 * s, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255,109,58,${0.45 + 0.4 * pk})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ox, oy, 112 * s * (0.35 + 0.65 * clamp(1 - e.phT / 0.55, 0, 1)), 0, TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox - 14 * s, oy); ctx.lineTo(ox + 14 * s, oy);
    ctx.moveTo(ox, oy - 14 * s); ctx.lineTo(ox, oy + 14 * s);
    ctx.stroke();
    ctx.restore();
  }
  // punch cone telegraph (faint; the F3 overlay paints the exact cone)
  if (ftele) {
    ctx.save();
    ctx.rotate(e.aim);
    const pk = 0.5 + 0.5 * Math.sin(t * 22);
    ctx.fillStyle = `rgba(255,196,0,${0.14 + 0.12 * pk})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 122 * s, -0.42, 0.42);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // shadow stays on the ground through leaps
  drawSh(ctx, 0, e.r + 11, e.r * (1 - z / (300 * s)));
  ctx.save();
  ctx.translate(0, -z);
  if (flipPh) {
    ctx.translate(0, -10);
    ctx.rotate(e.flipRot || 0);
    ctx.translate(0, 10);
  }
  if (fly) ctx.rotate(0.25); // leaning leap pose
  ctx.scale(s, s); // design-unit body — 1:1 with the scaled hitboxes
  ctx.scale(flip, 1);
  // legs
  if (fly) {
    // flying kick — one leg tucked, one extended
    ctx.fillStyle = flash ? '#fff' : '#2b3040';
    ctx.beginPath(); ctx.roundRect(-8, 8, 10, 13, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.save(); ctx.rotate(-0.9);
    ctx.beginPath(); ctx.roundRect(4, -4, 27, 9, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.restore();
    ctx.fillStyle = flash ? '#fff' : '#e8e2d0';
    ctx.save(); ctx.rotate(-0.9);
    ctx.beginPath(); ctx.roundRect(27, -5, 10, 11, 3); ctx.fill(); inkStroke(ctx, 2);
    ctx.restore();
  } else {
    const sl = Math.sin(t * 8 + e.seed) * 2;
    ctx.fillStyle = flash ? '#fff' : '#2b3040';
    ctx.beginPath(); ctx.roundRect(-12, 9 + sl, 10, 15, 4); ctx.roundRect(2, 9 - sl, 10, 15, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.fillStyle = flash ? '#fff' : '#e8e2d0';
    ctx.beginPath(); ctx.roundRect(-14, 21, 13, 6, 3); ctx.roundRect(1, 21, 13, 6, 3); ctx.fill(); inkStroke(ctx, 2);
  }
  // tan jacket torso
  ctx.fillStyle = flash ? '#fff' : '#d8a45c';
  ctx.beginPath(); ctx.roundRect(-15, -13, 30, 25, 8); ctx.fill(); inkStroke(ctx, 3.2);
  ctx.strokeStyle = flash ? '#ddd' : '#a06a2c'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 10); ctx.stroke();
  // arms per state
  ctx.fillStyle = flash ? '#fff' : '#d8a45c';
  if (flurry) {
    // alternating punch extension
    const side = e.punchSide || 1;
    ctx.beginPath(); ctx.roundRect(6, -8 * side, 24, 8, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.beginPath(); ctx.roundRect(-18, 2 * side, 10, 8, 4); ctx.fill(); inkStroke(ctx, 2.4);
    ctx.fillStyle = flash ? '#fff' : '#e6b07e';
    ctx.beginPath(); ctx.arc(32, -8 * side + 4, 5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
  } else if (ptele || prop) {
    // stool raised overhead
    ctx.beginPath(); ctx.roundRect(-7, -32, 8, 22, 4); ctx.roundRect(6, -32, 8, 22, 4); ctx.fill(); inkStroke(ctx, 2.2);
  } else {
    // kung fu guard stance
    ctx.beginPath(); ctx.roundRect(10, -10, 14, 7, 3.5); ctx.roundRect(-22, -2, 13, 7, 3.5); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.fillStyle = flash ? '#fff' : '#e6b07e';
    ctx.beginPath(); ctx.arc(25, -6.5, 4.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
    ctx.beginPath(); ctx.arc(-23, 1.5, 4.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2);
  }
  // head — bowl cut
  ctx.fillStyle = flash ? '#fff' : '#e6b07e';
  ctx.beginPath(); ctx.arc(0, -22, 10.5, 0, TAU); ctx.fill(); inkStroke(ctx, 2.8);
  ctx.fillStyle = flash ? '#444' : '#241c16';
  ctx.beginPath(); ctx.arc(0, -24, 10.8, Math.PI * 0.98, Math.PI * 2.02); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-10.8, -26.5, 21.6, 5, 2); ctx.fill();
  // face
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.5, -21, 1.7, 0, TAU); ctx.arc(3.5, -21, 1.7, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-5, -16.5); ctx.lineTo(5, -16.5); ctx.stroke();
  // red plastic stool held overhead
  if (prop || ptele) {
    ctx.save(); ctx.translate(0, -42);
    ctx.fillStyle = flash ? '#fff' : '#e8232f';
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 7, 3); ctx.fill(); inkStroke(ctx, 2.2);
    ctx.strokeStyle = flash ? '#eee' : '#a01020'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, 1); ctx.lineTo(-9, 8); ctx.moveTo(7, 1); ctx.lineTo(9, 8); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawSh(ctx, x, y, r, a = 0.32) {
  ctx.fillStyle = `rgba(8,5,18,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0, TAU); ctx.fill();
}

/* jiangshi minions (drawn in entity pass from main) */
export function drawMinion(ctx, m, t) {
  const hop = Math.abs(Math.sin(m.hopT));
  drawSh(ctx, m.x, m.y + 14, 12);
  ctx.save(); ctx.translate(m.x, m.y - hop * 8);
  // robe
  ctx.fillStyle = '#2b3a67';
  ctx.beginPath(); ctx.roundRect(-11, -8, 22, 24, 6); ctx.fill(); inkStroke(ctx, 3);
  ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(11, 2); ctx.stroke();
  // arms out
  ctx.fillStyle = '#2b3a67';
  ctx.beginPath(); ctx.roundRect(-24, -6, 14, 7, 3.5); ctx.roundRect(10, -6, 14, 7, 3.5); ctx.fill(); inkStroke(ctx, 2.4);
  // head
  ctx.fillStyle = '#9fd6a0';
  ctx.beginPath(); ctx.arc(0, -16, 11, 0, TAU); ctx.fill(); inkStroke(ctx, 3);
  // hat
  ctx.fillStyle = '#1d1530';
  ctx.beginPath(); ctx.roundRect(-12, -26, 24, 7, 3); ctx.fill(); inkStroke(ctx, 2.4);
  ctx.beginPath(); ctx.roundRect(-6, -31, 12, 7, 3); ctx.fill(); inkStroke(ctx, 2.4);
  ctx.fillStyle = '#ffc400';
  ctx.beginPath(); ctx.arc(0, -31, 2.6, 0, TAU); ctx.fill();
  // face: X eyes + tongue
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-7, -19); ctx.lineTo(-3, -15); ctx.moveTo(-3, -19); ctx.lineTo(-7, -15);
  ctx.moveTo(3, -19); ctx.lineTo(7, -15); ctx.moveTo(7, -19); ctx.lineTo(3, -15);
  ctx.stroke();
  ctx.fillStyle = '#ff5c7a';
  ctx.beginPath(); ctx.roundRect(-2.5, -11, 5, 7, 2.5); ctx.fill(); inkStroke(ctx, 1.8);
  ctx.restore();
}

export default { spawnEnemy, updateDirector, update, damageEnemy, applyAilment, updateBeams, drawBeams, draw, drawEnemy, drawMinion, bossBarInfo, drawBossGroundRings, drawBossOverlays, drawBossPointers, BOSS_META, DEFS, pushPickup, reserveXpSlot, canSpawnNonXp, isXpKind, nonXpDropMult, spawnRampProgress, currentSpawnInterval, dropPickups };
