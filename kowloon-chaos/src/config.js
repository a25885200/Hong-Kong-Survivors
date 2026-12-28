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
    bunRate: 0.014,      // base pineapple-bun drop chance (× dropRate × time decay)
    xiaolongbaoRate: 0.014, // base xiaolongbao drop chance (× dropRate × time decay)
    xiaolongbaoDuration: 5,  // healing-over-time duration (s)
    xiaolongbaoRegen: 0.02, // max HP restored per second
    magnetRate: 0.016,   // base magnet drop chance (× dropRate × time decay)
    jadeRate: 0.06,      // bonus jade roll on normal kills (× dropRate) — XP, decay-EXEMPT
    refreshRate: 0.003,  // ★ extremely rare +1 Card Refresh badge (× dropRate × time decay)
    shieldRate: 0.005,   // recover one shield (× dropRate × time decay)
    /* ★ Time-scaled utility decay — bun / xiaolongbao / magnet / refresh / shield
       rolls taper from ×1 at run start down to ×nonXpDropMinMult the moment
       the spawn interval reaches enemy.spawnFloor (~468s at the default
       0.0016 ramp), then hold. XP coins and jade are EXEMPT, so late-game
       density thins the clutter without ever taxing the leveling curve. */
    nonXpDropMinMult: 0.5, // minimum multiplier for non-XP utility drops at spawnFloor
    bunHeal: 30,         // pineapple-bun heal amount
    pickupCap: 320,      // hard cap on live pickups
    /* ★ XP headroom at the cap — non-XP utility drops soft-stop at
       pickupCap − xpReserve. At the hard cap, nearby XP pairs merge or the
       oldest non-XP pickup is evicted; if only XP remains, two XP pickups
       merge without loss so a crowded street never erases earned XP. */
    xpReserve: 48,       // pickup slots reserved for XP / jade drops
    xpMergeR: 150,       // same-kill XP coins within this radius consolidate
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
  xpGain: { perStack: 0.2 },
  dropRate: { perStack: 0.3 },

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
    hpBase: 0.7,           // ★ global HP scale — keeps late game fast, not spongy
    hpRampPerMin: 0.20,     // uncapped HP growth per minute survived (was 0.22)
    dmgBaseMult: 1.65,       // 2.5× enemy damage from the start
    dmgRampPerMin: 0.065,     // uncapped +10% damage multiplier per minute
    spdRampCap: 0.3,        // speed-ramp ceiling
    spawnBase: 1,        // first spawn tick interval (s)
    spawnRamp: 0.0016,      // interval shrink per second
    spawnFloor: 0.25,       // fastest spawn interval (s)
    spawnPer: 95,           // seconds per extra enemy per tick
    bossEvery: 120,         // boss cadence (s)
    bossHpStep: 3,         // HP step per prior boss encounter
    bossHpMult: 2.3,          // all boss HP multiplier
    /* ★ SUPER BOSS escalation tier — every 5th encounter of the rotation
       is a Super Boss. HP stacks ON TOP of bossHpMult × bossHpStep, so a
       Super Boss is a genuine 3-4× wall next to a same-count normal boss;
       damage / speed get their own modest multipliers so the fight reads
       as heavier, not just longer. */
    superBossHpMult: 2.2,
    superBossDmgMult: 1.35,
    superBossSpdMult: 1.12,
    /* ---------------- boss ailment resistance ----------------
       Bosses shave incoming crowd control so they can never be perma-
       stunned / perma-fearlocked / instant-melted by stacking DoTs —
       while dedicated ailment builds still land reduced versions.
       Each entry is the FRACTION of incoming chance / duration /
       effectiveness removed on the boss tier it guards:
         bossResist      — every normal boss (40% across the board)
         superBossResist — Super Bosses only (65% across the board)
       Applied in enemies.js applyAilment() at the single roll point:
         chance   ×= (1 − chance)     duration ×= (1 − duration)
         effect   ×= (1 − effect)     (DoT dps, curse amp, chain amp)
       The HUD boss bar grows a shield badge whenever a boss carries
       resistance, so players SEE why their status bars tick down fast. */
    bossResist: { chance: 0.4, duration: 0.4, effect: 0.4 },
    superBossResist: { chance: 0.65, duration: 0.65, effect: 0.65 },
  },

  /* ---------------- ordered boss rotation ----------------
     Replaces the old random boss table with a deterministic escalation
     loop — one full cycle is 5 encounters:
       Boss 1 → Boss 2 → Boss 3 → Boss 4 → Super Boss N
     The Super Boss slot rotates 1 → 2 → 3 → 4 across cycles and loops
     cleanly on endless runs (cycle 4 shows Super Boss 1 again, etc.):
       B1 B2 B3 B4 SB1 | B1 B2 B3 B4 SB2 | B1 B2 B3 B4 SB3 | ...
     Normal bosses that return in a LATER cycle (loopCount ≥ 1) evolve:
     a hue/palette shift plus 1-2 random elite modifiers, drawn beneath
     the Boss Health Bar (see bossRepeat). */
  bossRotation: {
    normal: ['bossvan', 'bossdimsum', 'duo', 'bossjacky'],
    superboss: ['sptyphoon', 'spthief', 'spcheung', 'spnam'],
  },

  /* ---------------- normal boss repeat evolution ----------------
     Palette shift for repeat encounters — each cycle the four normal
     bosses step through the palette table offset by their rotation slot,
     so one cycle always shows four DIFFERENT hues. Modifiers roll 1-2
     per repeat encounter (see superboss.js modTick for behavior). */
  bossRepeat: {
    palettes: [
      { id: 'crimson', cn: '赤紅狂怒', en: 'CRIMSON RAGE', col: '#ff1744', rgb: '255,23,68' },
      { id: 'violet', cn: '霓虹紫電', en: 'NEON VIOLET', col: '#b388ff', rgb: '179,136,255' },
      { id: 'gold', cn: '黃金超頻', en: 'GOLDEN OVERDRIVE', col: '#ffc400', rgb: '255,196,0' },
      { id: 'jade', cn: '劇毒翠玉', en: 'TOXIC JADE', col: '#00e676', rgb: '0,230,118' },
    ],
    modMin: 1,          // random elite modifiers per repeat encounter (min)
    modMax: 2,          // ... and (max)
    modifiers: [
      { id: 'turbo', cn: 'accelerando', en: 'TURBO MOVEMENT' },
      { id: 'split', cn: '分裂彈頭', en: 'SPLIT PROJECTILES' },
      { id: 'meteor', cn: '流星尾燼', en: 'METEOR TRAIL' },
      { id: 'vamp', cn: '吸血氣場', en: 'VAMPIRIC AURA' },
      { id: 'gravity', cn: '萬有引力', en: 'GRAVITY PULL' },
      { id: 'clone', cn: '雙生殘影', en: 'TWIN CLONE' },
    ],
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
