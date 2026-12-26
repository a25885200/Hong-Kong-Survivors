/* ============================================================
   CONFIG — one tunable object for the WHOLE run's math:
   economy & XP curve, card draw weights, global
   stat defaults, AoE / projectile / pierce / summon scaling,
   weapon → player stat synergies, and enemy pacing knobs.
   Balance the game from this file without touching logic.
   ============================================================ */
import { rand } from './engine.js';

export const CFG = {
  /* ---------------- XP curve & pickups ---------------- */
  xp: {
    // ★ snappier curve — ~35% less XP per level so drafts flow fast
    next: lv => Math.floor(5 + lv * 2.6 + Math.pow(lv, 1.45)),
    jadeVal: 5,        // jade pickup XP value
    guillCoinVal: 2,   // guillotine-execute bonus coin value
  },
  economy: {
    coinDiv: 2,          // coins per kill ≈ round(xp / coinDiv)
    coinMin: 3,          // ★ buffed floor — snappier early progression
    coinMax: 6,          // ★ buffed ceiling
    coinXpCap: 6,        // per-coin XP ceiling (boss coins stay chunky)
    bunRate: 0.014,      // base pineapple-bun drop chance (× dropRate)
    xiaolongbaoRate: 0.014, // base xiaolongbao drop chance (× dropRate)
    xiaolongbaoDuration: 5,  // healing-over-time duration (s)
    xiaolongbaoRegen: 0.02, // max HP restored per second
    magnetRate: 0.016,   // base magnet drop chance (× dropRate)
    jadeRate: 0.06,      // bonus jade roll on normal kills (× dropRate)
    refreshRate: 0.003,  // ★ extremely rare +1 Card Refresh badge (× dropRate)
    bunHeal: 30,         // pineapple-bun heal amount
    pickupCap: 320,      // hard cap on live pickups
    coinSfxCd: 0.07,     // coin sfx retrigger throttle (s)
    magnetPull: 2600,    // magnetised pickup acceleration (zero-g pull)
    magnetMaxSpd: 1500,  // magnetised pickup speed cap
    grabR: 27,           // normal pickup grab radius
    chestGrabR: 200,      // treasure-chest grab radius
  },

  /* ---------------- global player stats (defaults) ---------------- */
  /* The pool may run NEGATIVE (debuff / debt cards). Consumer floors:
     dmg · critDmg · ailmentEffect · ailmentDuration ≥ 0 (whiff, never
     heal), rate multiplier ≥ 0.05 (20× slower, never every-frame),
     aoe ≥ 0 (tighter, never mirrored), spd ≥ 0 (rooted, never reverse),
     regen < 0 drains HP to a floor of 1, xpGain < 0 subtracts XP,
     magnet · dropRate · proj · pierce · summons < 0 simply yield
     nothing. Full doctrine: WEAPONS.md → Global Rules. */
  stats: {
    dmg: 1.1, rate: 1, spd: 1,
    magnet: 95, maxShield: 2,
    regen: 0,
    crit: 0.08, critDmg: 1.85,
    armor: 0.05,
    cdr: 0,
    aoe: 1,        // area-of-effect multiplier (cards add +9.6% per stack)
    proj: 0,       // bonus projectiles on projectile weapons
    pierce: 0,     // extra foes projectile weapons pierce through
    summons: 0,    // bonus minions / totem beams
    xpGain: 1,     // XP pickup multiplier
    dropRate: 1,   // loot drop-probability multiplier
    ailmentChance: 0, ailmentEffect: 0, ailmentDuration: 0,
  },

  /* ---------------- weapon taxonomy tags ---------------- */
  projWeapons: [1, 3, 4, 7],  // waffle gatling · mahjong cannon · slipper · bottle
  meleeWeapons: [0, 5, 6, 8], // neon cleaver · folding stool · old ox cleaver · feather duster
  summonWeapons: [1, 2],      // waffle (stove totem) · charm fan (vortex jiangshi)

  /* ---------------- upgrade card system ---------------- */
  cards: {
    count: 4,                  // cards offered per draft
    rarW: [3, 2, 1.1],         // draw weight by rarity (STREET / DELUXE / LEGENDARY)
    jitter: [0.85, 1.15],      // per-card roll jitter — kills deterministic drafts
  },

  /* ---------------- stacking stat knobs ---------------- */
  aoe: { perStack: 0.096, meleeBase: 1.2 },
  /* Projectile-family scaling — the two projectile cards stack these:
     Heavy Caliber 巨型彈頭 (size: sprite AND hitbox grow together, 1:1)
     High Velocity 超音速彈道 (travel velocity). weapons.js reads both
     ONCE at spawn: size scales pr.r and stamps pr.sizeMul for the draw
     pass so the visual never drifts from the collider. */
  projSize: { perStack: 0.15 },
  projSpeed: { perStack: 0.18 },
  /* Armor diminishing returns — every raw armor source feeds ONE pool
     (Newspaper Jacket 日報勞累 +perStack per stack, Folding Stool 摺凳
     gear bonus CFG.syn[5].armor) and the pool converts to EFFECTIVE
     damage reduction through the hyperbolic curve below, so late stacks
     keep helping without ever reaching linear immunity. */
  armor: {
    maxReduction: 0.65, // hard asymptotic ceiling — 65% max damage reduction
    halfPoint: 65,      // raw armor % needed for 50% of maxReduction (~5.5% on the first +6% card)
    perStack: 0.06,     // Newspaper Jacket 日報勞累 — raw armor added per stack
  },
  summon: {
    vortexP: 0.5,        // per-roll jiangshi conversion chance
    rollsPer: 1,         // extra conversion rolls per summon stack
    minionCap: 8,        // base jiangshi cap
    capPerStack: 2,      // cap growth per summon stack
    stoveBeams: 1,       // extra stove turret beams per summon stack
  },
  xpGain: { perStack: 0.15 },
  dropRate: { perStack: 0.2 },

  /* ---------------- weapon → player stat synergies ---------------
     Acquiring (or starting with) a weapon permanently grants its
     thematic passive for the rest of the run. Shown on the weapon
     card and in the player stats panel.
     ★ MELEE REWARD: close-quarters weapons carry defensive
     survivability stats (Shield / Max HP / Regen / Move Speed) so
     diving into the crowd pays for itself. `shield` grants +N max
     milk-tea shields and refills them on acquisition. */
  syn: [
    { rate: 0.075, spd: 0.05, shield: 2, txt: '+7.5% ATK SPD · +5% MOV SPD · +2 SHIELD' }, // 0 neon cleaver — brawler's guard
    { crit: 0.25, critd: 0.45, txt: '+25% CRIT · +45% CRIT DMG' },   // 1 waffle gatling — rapid-fire precision
    { cdr: 0.2, regen: 6, txt: '+20% SKILL CDR · +6 HP/s' },        // 2 charm fan — spirit upkeep
    { critd: 0.30, txt: '+30% CRIT DMG' },                          // 3 mahjong cannon — dealer's finishing blow
    { crit: 0.10, spd: 0.15, txt: '+10% CRIT · +15% MOV SPD' },             // 4 slipper — flying footwear, thick soles
    { hp: 50, armor: 0.075, spd: -0.05, regen: 6, txt: '+50 MAX HP · +7.5% ARMOR · +6 HP/s · -10% MOV SPD' }, // 5 folding stool — sit-down fortress
    { hp: 38, rate: 0.1875, regen: 6, txt: '+38 MAX HP · +18.75% ATTACK SPEED · +6 HP/s' }, // 6 old ox cleaver — butcher's stamina
    { rate: 0.15, crit: -0.5, critd: -0.30, txt: '+15% ATK SPD · -50% CRIT · -30% CRIT DMG' }, // 7 shattered bottle — fizzy guard
    { magnet: 0.30, spd: -0.15, regen: 1, txt: '+30% MAGNET · -15% MOV SPD · +1 HP/s' }, // 8 feather duster — sweeps everything in
  ],

  /* ---------------- enemy pacing ---------------- */
  enemy: {
    cap: 800,               // live enemy count cap (not an HP cap)
    eliteChance: 0.1,      // base elite roll
    eliteHp: 2,           // elite HP multiplier
    eliteXp: 6,             // elite XP multiplier
    hpBase: 1.0,           // ★ global HP scale — keeps late game fast, not spongy
    hpRampPerMin: 0.25,     // uncapped HP growth per minute survived (was 0.22)
    dmgBaseMult: 1.65,       // 2.5× enemy damage from the start
    dmgRampPerMin: 0.08,     // uncapped +10% damage multiplier per minute
    spdRampCap: 0.3,        // speed-ramp ceiling
    spawnBase: 1,        // first spawn tick interval (s)
    spawnRamp: 0.0016,      // interval shrink per second
    spawnFloor: 0.25,       // fastest spawn interval (s)
    spawnPer: 95,           // seconds per extra enemy per tick
    bossEvery: 120,         // boss cadence (s)
    bossHpStep: 3.5,         // HP step per prior boss encounter
    bossHpMult: 2.5,          // all boss HP multiplier
  },
};

/* ---------------- armor diminishing returns ----------------
   Converts raw accumulated armor percentage points — stored as ratios
   (0.06 per Newspaper Jacket 日報勞累 stack, 0.075 from the Folding
   Stool 摺凳 gear bonus) — into EFFECTIVE damage reduction via a
   hyperbolic curve: reduction = maxReduction × raw / (raw + halfPoint).
   Every stack still helps, yet the total asymptotically approaches
   maxReduction and can never reach 100%. halfPoint raw points buy
   exactly half of the ceiling. Normalizes 0 / negative / NaN input
   to a flat 0 — no division-by-zero, no armor-fueled enemy healing. */
export function getEffectiveArmor(rawArmorRatio) {
  const rawPct = (Number(rawArmorRatio) || 0) * 100;
  if (rawPct <= 0) return 0;
  const { maxReduction, halfPoint } = CFG.armor;
  return maxReduction * (rawPct / (rawPct + halfPoint));
}

/* Weighted random pick: rarity weights × uniform jitter inside
   [lo, hi]. Returns null on an empty pool. */
export function weightedPick(pool, lo = 0.85, hi = 1.15, rarW) {
  if (!pool || !pool.length) return null;
  let tot = 0;
  const ws = new Array(pool.length);
  for (let i = 0; i < pool.length; i++) {
    const base = rarW && rarW[pool[i].rarity] !== undefined ? rarW[pool[i].rarity] : 1;
    ws[i] = base * rand(lo, hi);
    tot += ws[i];
  }
  let r = Math.random() * tot;
  for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}
