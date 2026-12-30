/* ============================================================
   MAIN — boot, game state, player physics, pickups, XP draft,
   fixed-timestep loop, draw orchestration.
   ============================================================ */
import { TAU, clamp, lerp, rand, randi, pick, dist, dist2, angDiff, Input, Camera, ARENA, EnemySpatialGrid, enemyCandidates, getViewBounds, inView, makeSpring, springStep, springKick } from './engine.js';
import { CFG, weightedPick, getEffectiveArmor } from './config.js';
import A from './audio.js';
import { Particles } from './particles.js';
import R, { drawShadow, makeCloth, updateCloth, drawPlayer, drawPickup, genProps } from './renderer.js';
import E from './enemies.js';
import SB from './superboss.js';
import W, { WEAPONS, aoeM } from './weapons.js';
import UI from './ui.js';
import LB from './leaderboard.js';

const $ = s => document.querySelector(s);
const canvas = $('#game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const STEP = 1 / 60;

/* ---------------- game state ---------------- */
const G = {
  state: 'menu', time: 0, kills: 0, hitstop: 0, hitstopCd: 0, dbgBoxes: false, startWpn: 0,
  bossKills: 0, lastRunId: null, lastRunRank: 0, runSubmitted: false, // leaderboard telemetry + single-submit guard
  player: null, enemies: [], enemyGrid: new EnemySpatialGrid(ARENA.w, ARENA.h), pickups: [], minions: [], puddles: [], ebeams: [], props: [],
  vortex: null, stove: null, wall: null, cages: [], orb: { ang: 0 },
  primaryFx: [], // live per-weapon melee animation objects (weapons.js choreography bank)
  boss: null, dir: { spawnT: 1.2, nextBoss: 120, bossCount: 0 },
  bossDuo: null, bossIntro: null, bossIntroT: 0,
  shaz: [], // super-hazard stage — telegraphed zones, lanes, rings & traps
  stats: null, wrate: [1, 1, 1, 1], wlv: [1, 1, 1, 1], wsk: null,
  wbase: null, wsm: null, // per-weapon flat Base Damage · Active Skill Damage Multiplier
  belt: [0], // equipped weapon slots (max 4) — weapon indices into WEAPONS
  stack: {}, synSet: null, // card-id → pick count (stack UI) · live weapon synergies
  cardRefreshes: 0,        // +1 Card Refresh charges from rare world drops
  reveal: null, revealQ: [], // New Weapon Acquired showcase (live · queued pocket weapons)
  cam: new Camera(), vw: 0, vh: 0, dpr: 1, mouseWX: 0, mouseWY: 0,
  levelQueue: 0, coinCd: 0, vign: null, redVign: null, goldVign: null,
  flashT: 0, flashCol: '#ff1744', // screen-edge event wash (hurt = red, boss = gold)
  hurt() {},
};

const BOOT_T = performance.now();

function xpNext(lv) { return CFG.xp.next(lv); }

function makePlayer() {
  const p = {
    x: ARENA.w / 2, y: ARENA.h / 2, vx: 0, vy: 0, r: 15,
    aim: -Math.PI / 2, walk: 0, moving: false,
    hp: 100, maxHp: 100, shield: 2, iframe: 0, regenT: 0, shT: 0, hpAcc: 0, xiaolongbaoT: 0,
    wpn: 0, slot: 0, wcd: Array.from({ length: 9 }, () => ({ fire: 0, s1: 0, s2: 0 })),
    parryT: 0, parryUsed: false, dashT: 0, dashAng: 0, launchT: 0, launchAng: 0, afterT: 0,
    launchPow: 1550, guill: false,
    sitT: 0, whirlT: 0, whirlAng: 0, spin: 0, spdBoostT: 0, frenzyT: 0, galeT: 0, galeAng: 0, bashCd: 0,
    frenzyMax: 4, // duration reference for the Fizz Overdrive HUD drain ring
    swingDir: 1, // melee swing-direction alternation (cleaver / stool / ox spin)
    sq: makeSpring(), cloth: null, cursorAim: false,
    xp: 0, xpNext: xpNext(1), lv: 1,
  };
  p.cloth = makeCloth(p);
  return p;
}

function reset() {
  G.player = makePlayer();
  G.player.slot = 0;
  G.player.wpn = G.startWpn;
  G.enemies.length = 0; G.pickups.length = 0; G.minions.length = 0;
  G.enemyGrid.build(G.enemies);
  G.puddles.length = 0; G.ebeams.length = 0; G.cages.length = 0;
  G.vortex = null; G.stove = null; G.wall = null; G.boss = null;
  G.bossDuo = null; G.bossIntro = null; G.bossIntroT = 0;
  G.shaz.length = 0;
  G.stats = {
    lv: 1, dmg: CFG.stats.dmg, rate: CFG.stats.rate, spd: CFG.stats.spd,
    magnet: CFG.stats.magnet, maxShield: CFG.stats.maxShield, regen: CFG.stats.regen,
    crit: CFG.stats.crit, critDmg: CFG.stats.critDmg, armor: CFG.stats.armor, cdr: CFG.stats.cdr,
    aoe: CFG.stats.aoe, proj: CFG.stats.proj, pierce: CFG.stats.pierce,
    summons: CFG.stats.summons, xpGain: CFG.stats.xpGain, dropRate: CFG.stats.dropRate,
    ailmentChance: CFG.stats.ailmentChance, ailmentEffect: CFG.stats.ailmentEffect, ailmentDuration: CFG.stats.ailmentDuration,
    projSize: 0, projSpeed: 0, // projectile-family scaling stacks (Heavy Caliber / High Velocity)
  };
  G.wrate = [1, 1, 1, 1, 1, 1, 1, 1, 1]; G.wlv = [1, 1, 1, 1, 1, 1, 1, 1, 1];
  G.wsk = [1, 1, 1, 1, 1, 1, 1, 1, 1]; // per-weapon skill-cooldown mastery
  G.wbase = [0, 0, 0, 0, 0, 0, 0, 0, 0]; // per-weapon flat Base Damage (upgrade cards)
  G.wsm = [1, 1, 1, 1, 1, 1, 1, 1, 1];   // per-weapon Active Skill Damage Multiplier
  G.stack = {};                          // card-id → picks so far (stack badges)
  G.synSet = new Set();                  // weapon indices whose stat synergy is live
  G.belt = [G.startWpn];               // max 4 equipped weapon slots
  G.time = 0; G.kills = 0; G.hitstop = 0; G.hitstopCd = 0; G.levelQueue = 0;
  G.bossKills = 0; G.lastRunId = null; G.lastRunRank = 0; G.runSubmitted = false; // fresh run, fresh submission
  G.fanN = 0; G.flashT = 0; G.coinCd = 0; // clear run-scoped residue (talisman count, event wash)
  G.cardRefreshes = 0;                  // draft reroll charges (rare world drops)
  G.reveal = null; G.revealQ.length = 0; // clear any live weapon-acquisition showcase
  G.dir = { spawnT: 1.2, nextBoss: 120, bossCount: 0 };
  W.reset(G);
  Particles.reset();
  applySynergy(G, G.startWpn); // the starting kit's passive is live from step one
  G.cam.snap(G.player, G.vw, G.vh);
  UI.paintBelt(G);
  UI.paintMedal(G);
  UI.paintSyn(G);
}

/* ---------------- player damage ---------------- */
function hurtPlayer(dmg, fromEnemy = false) {
  const p = G.player;
  if (p.iframe > 0 || p.dashT > 0 || p.launchT > 0) return;
  if (fromEnemy) dmg *= CFG.enemy.dmgBaseMult * (1 + G.time / 60 * CFG.enemy.dmgRampPerMin);
  /* Unified mitigation: every incoming hit — enemy melee, projectiles,
     AoE fields and boss attacks alike — funnels through here, so the raw
     armor pool (Newspaper Jacket stacks + Folding Stool gear bonus) runs
     through the hyperbolic curve once and only once. Capped asymptotically
     at CFG.armor.maxReduction, so armor can never heal enemies. */
  dmg *= 1 - getEffectiveArmor(G.stats.armor);
  p.iframe = 0.7; p.regenT = 6;
  if (p.shield > 0) {
    p.shield--;
    A.sfx('clink');
    Particles.ring(p.x, p.y, '#00e5ff', 62, 5);
    Particles.callout(p.x, p.y - 42, 'CLINK!', '#00e5ff');
    G.cam.addPunch(0.03); G.hitstop = Math.max(G.hitstop, 0.02); // shielded hit: clink + ring, no camera shake
    springKick(p.sq, -5, 5);
  } else {
    p.hp -= dmg;
    A.sfx('hurt');
    Particles.dnum(p.x, p.y - 34, Math.round(dmg), '#ff5c7a', true);
    G.cam.addShake(7); // ★ the one true camera shake — screen vibration is reserved for player damage taken
    G.cam.addPunch(0.05); // zoom punch reserved too — camera motion lives on player damage taken only
    G.hitstop = Math.max(G.hitstop, 0.045); // hit-stop: the player FEELS the hit
    G.flashT = 0.38; G.flashCol = '#ff1744'; // red edge wash
    springKick(p.sq, -8, 8);
    if (p.hp <= 0) {
      p.hp = 0;
      G.state = 'gameover';
      Particles.confetti(p.x, p.y, 20);
      A.sfx('boom');
      UI.showGameOver(G);
      LB.onDeath(G); // fire-and-forget JSON submission — guarded by G.runSubmitted, never blocks the loop
    }
  }
  // Unbreakable Tea-Stall Sit-Down: explosive counter-bash
  if (p.sitT > 0 && p.bashCd <= 0 && G.state !== 'gameover') {
    p.bashCd = 0.5;
    A.sfx('clang');
    Particles.ring(p.x, p.y, '#ff4d5e', 150, 9);
    Particles.callout(p.x, p.y - 44, '反擊!', '#ff4d5e');
    for (const e of enemyCandidates(G, p.x, p.y, 188 * aoeM(G))) {
      if (e.hp <= 0) continue;
      if (dist(e.x, e.y, p.x, p.y) < 188 * aoeM(G) + e.r) { // ★ wider counter-bash (aoeM floors negative aoe at 0)
        E.damageEnemy(G, e, W.skillDmg(G, 5, 40 / 34), { src: 'bash', weapon: 5, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 1.8 });
        e.stunT = Math.max(e.stunT, 0.8);
      }
    }
  }
}
G.hurt = hurtPlayer;

function dashSweep(dmg) {
  const p = G.player;
  const dmgMul = Math.max(0, G.stats.dmg); // negative dmg stat = whiff, never heal-on-sweep
  for (const e of enemyCandidates(G, p.x, p.y, 46 * aoeM(G))) {
    if (e.hp <= 0 || e.dashCd > 0) continue;
    if (dist(e.x, e.y, p.x, p.y) < e.r + 46 * aoeM(G)) { // ★ wider MTR dash sweep
      e.dashCd = 0.5;
      E.damageEnemy(G, e, dmg * dmgMul, { src: 'dash', weapon: 0, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 1.5 });
      Particles.sparks(e.x, e.y, '#00e5ff', 4, 260);
    }
  }
}

/* ---------------- player update ---------------- */
function updatePlayer(dt) {
  const p = G.player;
  // aim
  if (p.cursorAim) {
    p.aim = Math.atan2(G.mouseWY - p.y, G.mouseWX - p.x);
  } else {
    let bd = 900 * 900, best = null;
    for (const e of enemyCandidates(G, p.x, p.y, 900, false)) {
      if (e.hp <= 0) continue;
      const d = dist2(e.x, e.y, p.x, p.y);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) p.aim = Math.atan2(best.y - p.y, best.x - p.x);
    else if (p.moving) p.aim = Math.atan2(p.vy, p.vx);
  }
  // movement
  const ax = input.moveAxis();
  p.moving = !!(ax.x || ax.y);
  if (p.moving) p.walk += dt * 11.5;
  /* spd ≤ 0 roots the player in place (debt design: stop, never walk
     backwards) — the clamp keeps the floor honest. */
  const spd = 240 * Math.max(0, G.stats.spd) * (p.wpn === 1 ? 0.85 : 1) * (p.spdBoostT > 0 ? 1.4 : 1) * (p.frenzyT > 0 ? 1.25 : 1);
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = Math.cos(p.dashAng) * 1850; p.vy = Math.sin(p.dashAng) * 1850;
    p.afterT -= dt;
    if (p.afterT <= 0) { p.afterT = 0.022; Particles.after(p.x, p.y, p.dashAng); }
    dashSweep(W.skillDmg(G, 0, 1)); // MTR Express dash sweep scales with the cleaver's shared pool
    if (p.dashT <= 0) { Particles.glass(p.x, p.y, 10); A.sfx('shatter'); springKick(p.sq, 6, -6); }
  } else if (p.launchT > 0) {
    p.launchT -= dt;
    const s = (p.launchPow || 1550) * (0.35 + p.launchT / 0.42);
    p.vx = Math.cos(p.launchAng) * s; p.vy = Math.sin(p.launchAng) * s;
    p.afterT -= dt;
    if (p.afterT <= 0) { p.afterT = 0.03; Particles.after(p.x, p.y, p.launchAng); }
    dashSweep(W.skillDmg(G, p.wpn, 30 / WEAPONS[p.wpn].dmg)); // launch sweep scales with the launching weapon
    if (p.launchT <= 0 && p.guill) { p.guill = false; W.guillotineSlam(G); }
  } else if (p.whirlT > 0) {
    // Butcher's Whirlwind Dash: blade tornado
    p.whirlT -= dt;
    p.spin += dt * 26;
    p.vx = Math.cos(p.whirlAng) * 950; p.vy = Math.sin(p.whirlAng) * 950;
    for (const e of enemyCandidates(G, p.x, p.y, 92 * aoeM(G))) {
      if (e.hp <= 0 || e.dashCd > 0) continue;
      if (dist(e.x, e.y, p.x, p.y) < e.r + 92 * aoeM(G)) { // ★ wider whirlwind blade
        e.dashCd = 0.22;
        E.damageEnemy(G, e, W.skillDmg(G, 6, 22 / 16), { src: 'whirl', weapon: 6, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 1.2 });
        Particles.sparks(e.x, e.y, '#e53950', 3, 240);
      }
    }
    if (Math.random() < dt * 30) Particles.after(p.x, p.y, p.spin);
  } else if (p.galeT > 0) {
    // Clean Sweep! Gale Step
    p.galeT -= dt;
    const s = 760 * (0.3 + p.galeT / 0.3);
    p.vx = Math.cos(p.galeAng + Math.PI) * s; p.vy = Math.sin(p.galeAng + Math.PI) * s;
  } else {
    const k = 1 - Math.exp(-12 * dt);
    const lock = p.sitT > 0 ? 0 : 1; // sit-down fort plants your feet
    p.vx += (ax.x * spd * lock - p.vx) * k;
    p.vy += (ax.y * spd * lock - p.vy) * k;
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = clamp(p.x, 42, 3558); p.y = clamp(p.y, 42, 2658);
  // timers
  if (p.parryT > 0) p.parryT -= dt;
  if (p.sitT > 0) p.sitT -= dt;
  if (p.spdBoostT > 0) p.spdBoostT -= dt;
  /* ★ Fizz Overdrive termination: clamped decrement with a clean
     zero-crossing — the fizz-down puff + tea hiss confirm the buff
     ended and the 9s cooldown rotation resumes. */
  if (p.frenzyT > 0) {
    p.frenzyT -= dt;
    if (p.frenzyT <= 0) {
      p.frenzyT = 0;
      Particles.steam(p.x, p.y - 12, 4);
      A.sfx('tea');
    }
  }
  if (p.bashCd > 0) p.bashCd -= dt;
  p.iframe = Math.max(0, p.iframe - dt);
  springStep(p.sq, dt);
  updateCloth(p, dt);
  // milk-tea shield regen
  if (p.regenT > 0) p.regenT -= dt;
  else if (p.shield < G.stats.maxShield) {
    p.shT += dt;
    if (p.shT >= 5) { p.shT = 0; p.shield++; A.sfx('clink'); Particles.ring(p.x, p.y, '#00e5ff', 52, 4); }
  } else p.shT = 0;
  // slow HP regeneration (tonic upgrades) — pauses for 6s after a hit
  /* Negative regen (debt / curse) flips to a drain floored at 1 HP —
     debt eats you alive but never outright kills. Still pauses 6s after
     a hit, same as the tonic branch. */
  if (p.regenT <= 0 && p.hp > 0 && p.hp < p.maxHp) {
    if (G.stats.regen > 0) {
      p.hpAcc += G.stats.regen * dt;
      if (p.hpAcc >= 1) { const h = Math.floor(p.hpAcc); p.hpAcc -= h; p.hp = Math.min(p.maxHp, p.hp + h); }
    } else if (G.stats.regen < 0) {
      p.hp = Math.max(1, p.hp + G.stats.regen * dt);
    }
  }
  if (p.xiaolongbaoT > 0) {
    const activeDt = Math.min(dt, p.xiaolongbaoT);
    p.xiaolongbaoT = Math.max(0, p.xiaolongbaoT - dt);
    if (p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * CFG.economy.xiaolongbaoRegen * activeDt);
    }
  }
}

/* ---------------- jiangshi minions ---------------- */
function updateMinions(dt) {
  for (let i = G.minions.length - 1; i >= 0; i--) {
    const m = G.minions[i];
    m.t -= dt; m.hopT += dt * 9; m.atkCd -= dt;
    if (m.t <= 0) { Particles.smoke(m.x, m.y, 3); G.minions.splice(i, 1); continue; }
    let best = null, bd = 560 * 560;
    for (const e of enemyCandidates(G, m.x, m.y, 560, false)) {
      if (e.hp <= 0) continue;
      const d = dist2(e.x, e.y, m.x, m.y);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) {
      const a = Math.atan2(best.y - m.y, best.x - m.x);
      const hop = 0.5 + Math.abs(Math.sin(m.hopT));
      m.facing = a;
      m.x += Math.cos(a) * m.spd * hop * dt;
      m.y += Math.sin(a) * m.spd * hop * dt;
      if (bd < (best.r + 17) * (best.r + 17) && m.atkCd <= 0) {
        m.atkCd = 0.75;
        E.damageEnemy(G, best, m.dmg, { src: 'minion', ang: a + Math.PI, kb: 0.6 });
      }
    }
  }
}

/* ---------------- pickups ---------------- */
const collectedPickups = [];
function addXp(n) {
  const p = G.player;
  /* Octopus Wisdom stacks multiply every pickup. A negative xpGain (debt
     card) subtracts XP instead — the pool can run negative and the HUD
     bar clamps at 0%; you simply earn the debt back. */
  p.xp += n * (G.stats.xpGain || 1);
  let leveled = false;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.lv++; G.stats.lv = p.lv;
    p.xpNext = xpNext(p.lv);
    G.levelQueue++;
    leveled = true;
  }
  if (leveled && G.state === 'play') openDraft();
}

/* ---------------- red pocket (利是) — boss weapon acquisition ----------------
   Every boss drops a red pocket. Collecting it FORCES a random unequipped
   weapon into a free belt slot (its CFG.syn passive gear synergy goes live
   instantly) and runs the full New Weapon Acquired celebration — a brief
   dramatic freeze window with a spring-in card reveal, golden/crimson
   particle bursts and a fanfare sting. When the belt is FULL or every
   weapon in the roster is already owned, the pocket pays out instead:
   heal + XP stash + coin shower, so it never feels dead. */
const BELT_MAX = 4;

/* Equip a random unequipped weapon. Returns the granted index, or -1 when
   no free slot or no candidates remain (→ red-pocket payout fallback). */
function grantPocketWeapon() {
  if (G.belt.length >= BELT_MAX) return -1;
  const owned = new Set(G.belt);
  const cands = [];
  for (let i = 0; i < WEAPONS.length; i++) if (!owned.has(i)) cands.push(i);
  if (!cands.length) return -1;
  const idx = cands[(Math.random() * cands.length) | 0];
  G.belt.push(idx);
  applySynergy(G, idx);            // passive gear bonus activates immediately
  UI.paintBelt(G);                 // new belt-slot icon
  UI.popSlot(G.belt.length - 1);   // slot pop juice
  return idx;
}

/* Consolation payout — belt full / whole roster owned. */
function redPocketPayout() {
  const p = G.player;
  p.hp = Math.min(p.maxHp, p.hp + 35);
  addXp(Math.max(15, Math.round(p.xpNext * 0.12)));
  for (let i = 0; i < 8; i++) {
    const a = rand(TAU), d = rand(18, 60);
    /* pushPickup, not a raw push: this runs INSIDE the descending pickup
       loop (chest grab), and a merge/evict splice below the cursor can only
       shift a not-yet-processed pickup by one frame of integration — it
       never skips or duplicates a collect. */
    E.pushPickup(G, {
      kind: 'coin', x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d,
      vx: Math.cos(a) * rand(120, 260), vy: Math.sin(a) * rand(120, 260) - 60,
      seed: rand(10), t: 0, magnet: false, val: 3,
    });
  }
  A.sfx('chest');
  Particles.confetti(p.x, p.y - 20, 30);
  Particles.ring(p.x, p.y, '#ffc400', 130, 8);
  Particles.callout(p.x, p.y - 56, '利是滿載! FULL LOAD!', '#ffc400');
}

/* Red pocket pickup entry point — weapon grant first, payout as fallback. */
function redPocket() {
  const idx = grantPocketWeapon();
  if (idx < 0) redPocketPayout();
  else celebrateWeapon(idx);
}

/* ---------------- New Weapon Acquired celebration ----------------
   Queued showcases: the world holds its breath (G.reveal) while particles,
   camera and HUD stay live — enemies, weapons and pickups freeze, so the
   reveal can never deal or take unfair damage. Click / Space / Enter
   dismisses early; a short i-frame grace covers the resume. */
function celebrateWeapon(idx) {
  G.revealQ.push(idx);
  if (!G.reveal) startReveal();
}

function startReveal() {
  const idx = G.revealQ.shift();
  const p = G.player, w = WEAPONS[idx];
  G.reveal = { wpn: idx, t: 0, life: 3.2 };
  A.sfx('weaponget');
  // golden / crimson red-pocket burst at the player's feet
  Particles.ring(p.x, p.y, '#ffc400', 165, 9);
  Particles.ring(p.x, p.y, w.color, 115, 7);
  Particles.confetti(p.x, p.y - 24, 34);
  Particles.callout(p.x, p.y - 60, '新武器! NEW WEAPON!', '#ffc400');
  UI.showWeaponReveal(G, idx);
}

function endReveal() {
  G.reveal = null;
  UI.hideWeaponReveal();
  G.player.iframe = Math.max(G.player.iframe, 0.6); // resume grace — no cheap snipes
  if (G.revealQ.length) startReveal(); // next pocket weapon (duo-boss double drop)
}

function updatePickups(dt) {
  const p = G.player;
  collectedPickups.length = 0;
  G.coinCd -= dt;
  /* ★ Zero-g magnetise: kill the scatter velocity and launch the pickup
     straight down the vector to the player — no arc, no orbit-in spiral. */
  const magnetize = pk => {
    if (pk.magnet) return;
    pk.magnet = true;
    const a = Math.atan2(p.y - pk.y, p.x - pk.x);
    const sp = Math.hypot(pk.vx, pk.vy);
    const ns = Math.max(360, sp * 0.55);
    pk.vx = Math.cos(a) * ns; pk.vy = Math.sin(a) * ns;
  };
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const pk = G.pickups[i];
    if (pk._collected) continue;
    pk.t += dt;
    if (!pk.magnet) {
      pk.x += pk.vx * dt; pk.y += pk.vy * dt;
      const f = Math.exp(-2.6 * dt); pk.vx *= f; pk.vy *= f;
    } else {
      /* ★ Zero-gravity magnet pull: velocity is steered DIRECTLY along
         the vector to the player (strong angular snap, no gravity arc,
         no orbit, no overshoot) and accelerates to the speed cap. */
      const a = Math.atan2(p.y - pk.y, p.x - pk.x);
      const sp0 = Math.hypot(pk.vx, pk.vy);
      const cur = sp0 > 1 ? Math.atan2(pk.vy, pk.vx) : a;
      const na = cur + clamp(angDiff(cur, a), -11 * dt, 11 * dt);
      const ns = Math.min(CFG.economy.magnetMaxSpd, sp0 + CFG.economy.magnetPull * dt);
      pk.vx = Math.cos(na) * ns; pk.vy = Math.sin(na) * ns;
      pk.x += pk.vx * dt; pk.y += pk.vy * dt;
    }
    const d = dist(pk.x, pk.y, p.x, p.y);
    /* Passive magnet range herds loose loot in; chests stay put on the
       ground (only a Magnet pickup sweeps them) but grab generously. */
    if (!pk.magnet && pk.kind !== 'chest' && d < G.stats.magnet) magnetize(pk);
    const grab = pk.kind === 'chest' ? CFG.economy.chestGrabR : CFG.economy.grabR;
    if (d < grab) {
      pk._collected = true;
      collectedPickups.push(pk);
      if (pk.kind === 'magnet') for (const q of G.pickups) if (!q._collected) magnetize(q);
    }
  }
  let write = 0;
  for (let i = 0; i < G.pickups.length; i++) {
    const pk = G.pickups[i];
    if (pk._collected) delete pk._collected;
    else G.pickups[write++] = pk;
  }
  G.pickups.length = write;
  for (const pk of collectedPickups) collectPickup(pk, p);
  collectedPickups.length = 0;
}

function collectPickup(pk, p) {
  switch (pk.kind) {
    case 'coin': addXp(pk.val || 1); if (G.coinCd <= 0) { A.sfx('coin'); G.coinCd = 0.07; } break;
    case 'jade': addXp(pk.val || CFG.xp.jadeVal); A.sfx('coin'); Particles.sparks(p.x, p.y - 20, '#00e676', 5, 200); break;
    case 'bun':
      p.hp = Math.min(p.maxHp, p.hp + 30);
      A.sfx('bun');
      Particles.callout(p.x, p.y - 44, '+30 菠蘿包', '#ffc400');
      break;
    case 'xiaolongbao':
      p.xiaolongbaoT += CFG.economy.xiaolongbaoDuration;
      A.sfx('bun');
      Particles.sparks(p.x, p.y - 20, '#fff0cc', 5, 150);
      break;
    case 'shield':
      if (p.shield < G.stats.maxShield) {
        p.shield++;
        p.shT = 0;
        A.sfx('clink');
        Particles.ring(p.x, p.y, '#00e5ff', 52, 4);
        Particles.callout(p.x, p.y - 44, '+1 SHIELD', '#00e5ff');
      }
      break;
    case 'magnet':
      A.sfx('magnet');
      Particles.callout(p.x, p.y - 44, '吸!, 全部!', '#00e5ff');
      Particles.ring(p.x, p.y, '#00e5ff', 135, 6);
      break;
    case 'refresh':
      G.cardRefreshes++;
      A.sfx('refresh');
      Particles.callout(p.x, p.y - 48, '⟳ +1 REFRESH', '#ffd54a');
      Particles.ring(p.x, p.y, '#ffd54a', 120, 6);
      Particles.sparks(p.x, p.y - 16, '#ffc400', 8, 240);
      break;
    case 'chest': redPocket(); break;
  }
}

/* ---------------- weapon → player stat synergy ----------------
   Every weapon in the arsenal carries a thematic passive. The first
   time a weapon joins the belt (starting pick or red-pocket grant) its
   bonus is granted permanently and listed in the stats panel. */
function applySynergy(g, i) {
  if (!g.synSet || g.synSet.has(i)) return;
  g.synSet.add(i);
  const s = CFG.syn[i];
  if (!s) return;
  const st = g.stats;
  if (s.rate) st.rate += s.rate;
  if (s.crit) st.crit += s.crit;
  if (s.critd) st.critDmg += s.critd;
  if (s.cdr) st.cdr += s.cdr;
  if (s.regen) st.regen += s.regen;
  if (s.spd) st.spd += s.spd;
  if (s.hp) { g.player.maxHp += s.hp; g.player.hp = Math.min(g.player.maxHp, g.player.hp + s.hp); }
  if (s.armor) st.armor += s.armor;
  if (s.magnet) st.magnet *= 1 + s.magnet;
  if (s.dropRate) st.dropRate += s.dropRate;
  /* ★ Melee defensive reward: +N milk-tea shields, refilled to full on
     acquisition so the guard arrives stocked. */
  if (s.shield) {
    st.maxShield += s.shield;
    g.player.shield = st.maxShield;
  }
  UI.paintSyn(G); // refresh the GEAR BONUS ledger
  // acquisition juice — the market announces its new champion
  const w = WEAPONS[i];
  if (g.state === 'play') {
    A.sfx('syn');
    Particles.callout(g.player.x, g.player.y - 54, ' Gear Up · ' + w.name + ' ', w.color);
    Particles.ring(g.player.x, g.player.y, w.color, 95, 6);
  }
}

/* Weapon-specific upgrades carry `wpn` — offered ONLY while that weapon
   sits in one of the 4 equipped belt slots. */
const UPGS = [
  /* --- global player stats — all repeatable and additive --- */
  { id: 'dmg', icon: 'fist', name: 'Wah! Damage', cn: '威力大增', rarity: 1, desc: '<b>+9.6%</b> damage, all weapons — <i>stacks!</i>', apply: g => { g.stats.dmg += 0.096; } },
  { id: 'rate', icon: 'clock', name: 'Turbo Hands', cn: '快手快手', rarity: 0, desc: '<b>+8%</b> fire rate — <i>stacks!</i>', apply: g => { g.stats.rate += 0.08; } },
  { id: 'spd', icon: 'boots', name: 'Rooftop Feet', cn: '飛毛腿', rarity: 0, desc: '<b>+7%</b> move speed — <i>stacks!</i>', apply: g => { g.stats.spd += 0.07; } },
  { id: 'hp', icon: 'bun', name: 'Pineapple Bun', cn: '菠蘿包', rarity: 0, desc: '<b>+25</b> max HP and heal 25 — <i>stacks!</i>', apply: g => { g.player.maxHp += 25; g.player.hp += 25; } },
  { id: 'mag', icon: 'magnet', name: 'Octopus Magnet', cn: '八達通', rarity: 0, desc: '<b>+35%</b> pickup range — <i>stacks!</i>', apply: g => { g.stats.magnet *= 1.35; } },
  { id: 'shield', icon: 'shield', name: 'Silk Stocking Tea', cn: '絲襪奶茶', rarity: 1, desc: '<b>+1</b> milk-tea shield (blocks a hit) — <i>stacks!</i>', apply: g => { g.stats.maxShield += 1; g.player.shield = g.stats.maxShield; } },
  { id: 'heart', icon: 'heart', name: 'Grandma\'s Hug', cn: '婆婆補身', rarity: 0, desc: 'Heal <b>45</b> HP right meow.', apply: g => { g.player.hp = Math.min(g.player.maxHp, g.player.hp + 45); } },
  { id: 'regen', icon: 'regen', name: 'Pork Chop Tonic', cn: '叉燒滋補', rarity: 1, desc: '<b>+2 HP/s</b> regeneration — <i>stacks!</i>', apply: g => { g.stats.regen += 2; } },
  { id: 'crit', icon: 'crit', name: 'Lucky Cat Paw', cn: '招財貓爪', rarity: 1, desc: '<b>+4.8%</b> crit chance — <i>stacks!</i>', apply: g => { g.stats.crit += 0.048; } },
  { id: 'critd', icon: 'critp', name: 'Big Uncle Swing', cn: '師兄重手', rarity: 1, desc: '<b>+14.4%</b> crit damage — <i>stacks!</i>', apply: g => { g.stats.critDmg += 0.144; } },
  { id: 'armor', icon: 'armor', name: 'Newspaper Jacket', cn: '日報勞累', rarity: 1,
    desc: '<b>+6%</b> armor — <i>stacks!</i> <small>hyperbolic diminishing returns · cap <b>65%</b> damage reduction</small>',
    /* Live draft preview: current vs. next effective reduction, so the
       diminishing-returns curve stays transparent while picking cards. */
    descLive: g => {
      const cur = getEffectiveArmor(g.stats.armor);
      const nxt = getEffectiveArmor(g.stats.armor + CFG.armor.perStack);
      const f = v => (v * 100).toFixed(1);
      return '<b>+' + Math.round(CFG.armor.perStack * 100) + '%</b> ARMOR (REDUCTION: ' + f(cur) + '% → ' + f(nxt) + '%)' +
        '<br><small>stacks with diminishing returns · cap <b>65%</b> max reduction</small>';
    },
    apply: g => { g.stats.armor += CFG.armor.perStack; } },
  { id: 'cdr', icon: 'hourglass', name: 'Dim Sum Timing', cn: '点心火候', rarity: 1, desc: '<b>−7.2%</b> tactical skill cooldowns — <i>stacks!</i>', apply: g => { g.stats.cdr += 0.072; } },
  { id: 'oc', icon: 'fist', name: 'Overclocked Street God', cn: '強到喊', rarity: 2, desc: '<b>+8%</b> damage AND <b>+8%</b> fire rate — <i>stacks!</i> 勁!', apply: g => { g.stats.dmg += 0.08; g.stats.rate += 0.08; } },
  /* --- new global & conditional stat cards --- */
  { id: 'proj', icon: 'proj', name: 'Extra Round', cn: '多射一發', rarity: 2, has: g => g.belt.some(w => CFG.projWeapons.includes(w)),
    desc: '<b>+1 projectile</b> (guaranteed) from every projectile weapon — <i>stacks!</i>', apply: g => { g.stats.proj += 1; } },
  { id: 'aoe', icon: 'aoe', name: 'Big Area Gang', cn: '範圍加大', rarity: 2,
    desc: '<b>+9.6% area of effect</b> — sweeps, blasts & fields all grow — <i>stacks!</i>', apply: g => { g.stats.aoe += CFG.aoe.perStack; } },
  { id: 'summon', icon: 'summon', name: 'More Spirits', cn: '多一隻', rarity: 2, has: g => g.belt.some(w => CFG.summonWeapons.includes(w)),
    desc: '<b>+0.8 summon on average</b> — extra vortex jiangshi & stove-turret beams — <i>stacks!</i>', apply: g => { g.stats.summons += 0.8; } },
  { id: 'pierce', icon: 'pierce', name: 'Through & Through', cn: '一穿到底', rarity: 2, has: g => g.belt.some(w => CFG.projWeapons.includes(w)),
    desc: '<b>+1 pierce</b> (guaranteed) — projectiles keep flying through foes — <i>stacks!</i>', apply: g => { g.stats.pierce += 1; } },
  /* --- projectile-family scaling cards (both gated on a projectile weapon) --- */
  { id: 'psize', icon: 'psize', name: 'Heavy Caliber', cn: '巨型彈頭', rarity: 1, has: g => g.belt.some(w => CFG.projWeapons.includes(w)),
    desc: '<b>+15% projectile size</b> — sprite AND hitbox grow together, 1:1 — <i>stacks!</i>',
    apply: g => { g.stats.projSize += CFG.projSize.perStack; } },
  { id: 'pspeed', icon: 'pspeed', name: 'High Velocity', cn: '超音速彈道', rarity: 0, has: g => g.belt.some(w => CFG.projWeapons.includes(w)),
    desc: '<b>+18% projectile velocity</b> — rounds fly hotter across the market — <i>stacks!</i>',
    apply: g => { g.stats.projSpeed += CFG.projSpeed.perStack; } },
  { id: 'xpgain', icon: 'xpgain', name: 'Octopus Wisdom', cn: '章魚智慧', rarity: 2,
    desc: '<b>+10% XP gained</b> from every pickup — <i>stacks!</i>', apply: g => { g.stats.xpGain += CFG.xpGain.perStack; } },
  { id: 'droprate', icon: 'droprate', name: 'Lucky Sweep', cn: '執到手軟', rarity: 1,
    desc: '<b>+20% drop rate</b> from defeated foes — <i>stacks!</i>', apply: g => { g.stats.dropRate += CFG.dropRate.perStack; } },
  { id: 'ailchance', icon: 'crit', name: 'Keen Trigger', cn: '狀態連發', rarity: 1,
    desc: '<b>+20% Ailment Chance</b> — multiplies every weapon ailment trigger — <i>stacks!</i>',
    apply: g => { g.stats.ailmentChance += 0.20; } },
  { id: 'aileffect', icon: 'nova', name: 'Potent Ritual', cn: '效果加強', rarity: 1,
    desc: '<b>+16% Ailment Effect</b> — stronger shock, bleed, poison, slow, stun, fear, crush and curse.',
    apply: g => { g.stats.ailmentEffect += 0.16; } },
  { id: 'ailduration', icon: 'hourglass', name: 'Lingering Hex', cn: '持續加長', rarity: 1,
    desc: '<b>+16% Ailment Duration</b> — extends all time-based enemy ailments — <i>stacks!</i>',
    apply: g => { g.stats.ailmentDuration += 0.16; } },
  /* --- equipped-weapon-only upgrades --- */
  { id: 'wd0', wpn: 0, icon: 'cleaver', name: 'Sharper Neon', cn: '霓虹斬利刃', rarity: 0, desc: '霓虹斬 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[0] *= 1.24; } },
  { id: 'wd1', wpn: 1, icon: 'waffle', name: 'Extra Batter', cn: '雞蛋仔加漿', rarity: 0, desc: '雞蛋仔重砲 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[1] *= 1.24; } },
  { id: 'wd2', wpn: 2, icon: 'fan', name: 'Ancestral Charms', cn: '祖傳靈符', rarity: 0, desc: '靈符寶扇 deals <b>+24%</b> damage and averages +0.8 talisman — <i>stacks!</i>', apply: g => { g.wlv[2] *= 1.24; if (Math.random() < 0.8) g.fanN = (g.fanN || 0) + 1; } },
  { id: 'wd3', wpn: 3, icon: 'mahjong', name: 'Weighted Tiles', cn: '麻雀加重', rarity: 0, desc: '麻雀大砲 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[3] *= 1.24; } },
  { id: 'wr0', wpn: 0, icon: 'clock', name: 'Wrist Flick', cn: '甩手斬', rarity: 0, desc: '霓虹斬 swings <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[0] *= 1.2; } },
  { id: 'wr1', wpn: 1, icon: 'clock', name: 'Oiled Hopper', cn: '加機油', rarity: 0, desc: '雞蛋仔重砲 fires <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[1] *= 1.2; } },
  { id: 'wr3', wpn: 3, icon: 'clock', name: 'Dealing Dealer', cn: '自摸手速', rarity: 0, desc: '麻雀大砲 fires <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[3] *= 1.2; } },
  { id: 'wd4', wpn: 4, icon: 'slipper', name: 'Grippy Soles', cn: '拖鞋加鞋帶', rarity: 0, desc: '奪命拖鞋 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[4] *= 1.24; } },
  { id: 'wd5', wpn: 5, icon: 'stool', name: 'Reinforced Hinges', cn: '摺凳加固', rarity: 0, desc: '摺凳 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[5] *= 1.24; } },
  { id: 'wd6', wpn: 6, icon: 'oxc', name: 'Honed Old Ox', cn: '老牛開刃', rarity: 0, desc: '老牛牛肉刀 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[6] *= 1.24; } },
  { id: 'wd7', wpn: 7, icon: 'bottle', name: 'Pressure Grade', cn: '爆樽增壓', rarity: 0, desc: '爆樽 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[7] *= 1.24; } },
  { id: 'wd8', wpn: 8, icon: 'duster', name: 'Fluff Reload', cn: '雞毛補充', rarity: 0, desc: '雞毛掃 deals <b>+24%</b> damage — <i>stacks!</i>', apply: g => { g.wlv[8] *= 1.24; } },
  { id: 'wr4', wpn: 4, icon: 'clock', name: 'Slipper Toss', cn: '掟拖鞋', rarity: 0, desc: '奪命拖鞋 hurls <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[4] *= 1.2; } },
  { id: 'wr5', wpn: 5, icon: 'clock', name: 'Stall Rhythm', cn: '檔主手速', rarity: 0, desc: '摺凳 swings <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[5] *= 1.2; } },
  { id: 'wr6', wpn: 6, icon: 'clock', name: 'Carnival Hands', cn: '牛肉刀手', rarity: 0, desc: '老牛牛肉刀 spins <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[6] *= 1.2; } },
  { id: 'wr7', wpn: 7, icon: 'clock', name: 'Shake & Bake', cn: '拉搖汽水', rarity: 0, desc: '爆樽 jabs <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[7] *= 1.2; } },
  { id: 'wr8', wpn: 8, icon: 'clock', name: 'Dust Twirl', cn: '掃骨spin', rarity: 0, desc: '雞毛掃 snaps <b>+20%</b> faster — <i>stacks!</i>', apply: g => { g.wrate[8] *= 1.2; } },
];

/* Per-weapon skill-modifier card — only for EQUIPPED weapons. */
function skillUpCard(i) {
  const w = WEAPONS[i];
  return {
    id: 'sk' + i, icon: w.icon, name: w.name + ' 精進', cn: 'SKILL MASTERY', rarity: 0,
    desc: '<b>' + w.name + '</b> tactical skills cool down <b>-16%</b> — <i>stacks!</i>',
    apply: g => { g.wsk[i] *= 0.84; },
  };
}

/* Per-weapon BASE DAMAGE card — flat +dmg on top of the weapon's base,
   feeding the shared damage pool so BOTH the auto-attack primary AND the
   LMB / RMB active skills get immediately stronger. */
function baseDmgCard(i) {
  const w = WEAPONS[i];
  const flat = Math.max(4, Math.round(w.dmg * 0.75)) * 0.8;
  return {
    id: 'bd' + i, icon: w.icon, name: w.name + ' 開刃', cn: 'BASE DAMAGE', rarity: 0,
    desc: '<b>+' + flat + ' Base Damage</b> to ' + w.name + ' — boosts its primary attacks AND LMB / RMB skills.',
    apply: g => { g.wbase[i] += flat; },
  };
}

/* Per-weapon ACTIVE SKILL DAMAGE MULTIPLIER card — stacks ×1.20 on top of
   the shared primary/skill damage pool for this weapon's LMB / RMB skills. */
function skillMultCard(i) {
  const w = WEAPONS[i];
  return {
    id: 'sm' + i, icon: w.icon, name: w.name + ' 調校', cn: 'SKILL MULT', rarity: 0,
    desc: '<b>' + w.name + '</b> Active Skill Damage Multiplier: <b>+20% (1.20x)</b> on LMB / RMB skills.',
    apply: g => { g.wsm[i] *= 1.2; },
  };
}

let draftPick = null; // active draft's pick handler — kept for the reroll button

function openDraft() {
  G.state = 'levelup';
  A.sfx('levelup');
  draftPick = ch => {
    ch.apply(G);
    G.stack[ch.id] = (G.stack[ch.id] || 0) + 1; // stack ledger for card badges
    // acquisition juice: confetti burst + shout at the player's feet
    const p = G.player;
    Particles.confetti(p.x, p.y - 24, ch.rarity === 2 ? 26 : 12);
    if (ch.rarity === 2) A.sfx('chest');
    else A.sfx('syn');
    Particles.callout(p.x, p.y - 58, ch.name, '#ffc400');
    G.levelQueue--;
    if (G.levelQueue > 0) UI.showLevelUp(G, buildChoices(), draftPick);
    else { UI.hideLevelUp(); G.state = 'play'; }
  };
  UI.showLevelUp(G, buildChoices(), draftPick);
}

/* "Refresh All" — spend one rare +1 Refresh charge to cleanly re-roll all
   four offered cards (R key or the draft button). */
function draftRefresh() {
  if (G.state !== 'levelup' || G.cardRefreshes <= 0) return;
  G.cardRefreshes--;
  A.sfx('reroll');
  UI.showLevelUp(G, buildChoices(), draftPick);
}

function buildChoices() {
  const N = CFG.cards.count, out = [], seen = new Set();
  const push = c => {
    if (!c || out.length >= N || seen.has(c.id)) return false;
    c.n = G.stack[c.id] || 0; // stack count travels with the card → UI badge
    out.push(c); seen.add(c.id); return true;
  };
  // Repeatable cards remain eligible; conditional cards still require `has`.
  const okCond = c => !c.has || c.has(G);
  const eligible = pool => pool.filter(okCond);
  const pAll = UPGS.filter(u => u.wpn === undefined);

  // 1) GUARANTEED player stat slot — weighted random (rarity × jitter)
  push(weightedPick(eligible(pAll), CFG.cards.jitter[0], CFG.cards.jitter[1], CFG.cards.rarW));

  /* NOTE — weapon acquisition no longer lives in the draft pool: the boss
     RED POCKET (利是) is the sole weapon-grant pipeline (see redPocket()),
     so every draft slot focuses on stats, projectile family and weapon
     upgrades. */

  // 2) Equipped-weapon upgrades — Base Damage, Active Skill Multiplier,
  //    skill-cooldown mastery and weapon damage / rate cards
  const wPool = [];
  for (const i of G.belt) wPool.push(baseDmgCard(i), skillMultCard(i), skillUpCard(i));
  for (const u of UPGS) if (u.wpn !== undefined && G.belt.includes(u.wpn)) wPool.push(u);
  const wElig = eligible(wPool);
  wElig.sort(() => Math.random() - 0.5);
  for (const u of wElig) if (push(u) && out.length >= N) break;

  // 3) Fill remaining slots with weighted player passives.
  while (out.length < N) {
    let c = weightedPick(eligible(pAll.filter(u => !seen.has(u.id))), CFG.cards.jitter[0], CFG.cards.jitter[1], CFG.cards.rarW);
    if (!c) c = weightedPick(pAll.filter(u => !seen.has(u.id)), CFG.cards.jitter[0], CFG.cards.jitter[1], CFG.cards.rarW);
    if (!c || !push(c)) break;
  }
  return out.slice(0, N);
}

/* ---------------- input actions ---------------- */
function handleActions() {
  const p = G.player;
  if (G.state === 'play') {
    /* ★ New Weapon Acquired showcase swallows combat input: the banner is
       dismissed by click / Space / Enter and nothing else fires mid-reveal
       (the world is frozen anyway — no unfair skill waste). */
    if (G.reveal) {
      if (input.lpress || input.rdown || input.pressed(' ') || input.pressed('enter')) endReveal();
      input.wheelDir = 0;
      return;
    }
    // mouse wheel cycles the equipped belt slots
    if (input.wheelDir) {
      const n = G.belt.length;
      if (n > 1) {
        const nxt = (p.slot + (input.wheelDir > 0 ? 1 : n - 1)) % n;
        if (W.swap(G, nxt)) UI.popSlot(nxt);
      }
    }
    // mouse skills: LMB = Skill 1, RMB = Skill 2 — both aimed at the cursor
    if (input.lpress) W.useS1(G);
    if (input.rdown) W.useS2(G);
    // belt slot hotkeys 1-4
    for (let i = 0; i < 4; i++) {
      if (input.pressed(String(i + 1))) {
        if (i < G.belt.length) { if (W.swap(G, i)) UI.popSlot(i); }
        else A.sfx('click');
      }
    }
    if (input.pressed('tab')) UI.toggleStats();
    if (input.pressed('c')) {
      p.cursorAim = !p.cursorAim;
      A.sfx('click');
      Particles.callout(p.x, p.y - 48, p.cursorAim ? '準星 AIM' : '自動 AUTO', '#00e5ff');
    }
    if (input.pressed('m')) {
      const m = A.toggleMute();
      if (!m) A.startMusic();
      Particles.callout(p.x, p.y - 48, m ? '靜音' : '音樂!', '#fdf6e3');
    }
    if (input.pressed('p')) {
      G.state = 'paused'; UI.showPause(G, true);
    }
    // F3 — hitbox debug overlay (visual-to-collider alignment verification)
    if (input.pressed('f3')) {
      G.dbgBoxes = !G.dbgBoxes;
      A.sfx('click');
    }
  } else if (G.state === 'paused') {
    if (input.pressed('p')) { G.state = 'play'; UI.showPause(G, false); }
  } else if (G.state === 'levelup') {
    // R — spend a +1 Refresh charge to re-roll all four cards
    if (input.pressed('r')) draftRefresh();
    for (let i = 0; i < 4; i++) {
      if (input.pressed(String(i + 1))) {
        const cards = UI.el.cards.children;
        if (cards[i]) cards[i].click();
        break;
      }
    }
  }
  input.wheelDir = 0; // consume scroll EVERY state — a scroll on the menu must not swap weapons on spawn
}

/* ---------------- tick & draw ---------------- */
function tick(dt) {
  if (G.state === 'play' && G.hitstop > 0) { G.hitstop -= dt; G.cam.update(dt, G.player, G.vw, G.vh); return; }
  if (G.hitstopCd > 0) G.hitstopCd -= dt; // throttle for impact micro hit-stop
  if (G.flashT > 0) G.flashT -= dt;
  handleActions();
  switch (G.state) {
    case 'menu':
      updatePlayerClothOnly(dt);
      G.cam.update(dt, G.player, G.vw, G.vh);
      break;
    case 'paused': case 'levelup': break;
    case 'gameover':
      Particles.update(G, dt);
      G.cam.update(dt, G.player, G.vw, G.vh);
      break;
    case 'play': {
      /* ★ Weapon-acquisition showcase — the world holds its breath while
         the red-pocket banner runs: particles, camera and HUD stay live
         (celebratory embers keep falling), enemies / weapons / pickups
         freeze, so the reveal never deals or takes unfair damage. */
      if (G.reveal) {
        G.reveal.t += dt;
        const rp = G.player;
        if (Math.random() < dt * 26) Particles.sparks(rp.x + rand(-74, 74), rp.y + rand(-52, 30), Math.random() < 0.5 ? '#ffc400' : '#ff2a85', 1, 170);
        if (Math.random() < dt * 9) Particles.confetti(rp.x + rand(-90, 90), rp.y - 64, 1);
        Particles.update(G, dt);
        G.cam.update(dt, rp, G.vw, G.vh);
        UI.update(G);
        if (G.reveal.t >= G.reveal.life) endReveal();
        break;
      }
      G.time += dt;
      if (G.bossIntroT > 0) G.bossIntroT -= dt;
      E.updateDirector(G, dt);
      G.enemyGrid.build(G.enemies);
      updatePlayer(dt);
      W.update(G, dt);
      E.update(G, dt);
      E.updateBeams(G, dt);
      SB.updateHazards(G, dt);
      updateMinions(dt);
      updatePickups(dt);
      Particles.update(G, dt);
      G.cam.update(dt, G.player, G.vw, G.vh);
      UI.update(G);
      break;
    }
  }
}
function updatePlayerClothOnly(dt) { updateCloth(G.player, dt); }

const ents = [];
const entPool = []; // recycled y-sort wrappers — the draw pass allocates zero objects per frame
function entRef(y, k, o) { const w = entPool.pop() || { y: 0, k: 0, o: null }; w.y = y; w.k = k; w.o = o; return w; }

/* ---------------- cartoon aiming reticle (screen space) ---------------- */
function drawCrosshair(x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  const pul = 1 + Math.sin(t * 6) * 0.05;
  ctx.scale(pul, pul);
  ctx.lineCap = 'round';
  // ink under-ring + cream ring
  ctx.strokeStyle = 'rgba(18,13,29,0.9)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
  // LMB (left half, pink) / RMB (right half, teal) accent arcs
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = '#ff2a85';
  ctx.beginPath(); ctx.arc(0, 0, 13, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke();
  ctx.strokeStyle = '#00e5ff';
  ctx.beginPath(); ctx.arc(0, 0, 13, -Math.PI * 0.4, Math.PI * 0.4); ctx.stroke();
  // slowly rotating yellow ticks
  ctx.save();
  ctx.rotate(t * 0.9);
  ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(17.5, 0); ctx.lineTo(22.5, 0); ctx.stroke();
  }
  ctx.restore();
  // center dot
  ctx.fillStyle = '#ff2a85';
  ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
}

function draw(t) {
  const { vw, vh, dpr, cam, player: p } = G;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#141024';
  ctx.fillRect(0, 0, vw, vh);
  const cx = cam.x + cam.shx, cy = cam.y + cam.shy;
  ctx.save();
  if (cam.zoom > 1.002) {
    ctx.translate(vw / 2, vh / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-vw / 2, -vh / 2);
  }
  ctx.translate(-cx, -cy);

  R.drawGround(ctx, G, cx, cy, vw, vh);
  Particles.draw(ctx, G, 0);           // puddles + ground rings
  R.drawProps(ctx, G, t);
  W.drawFx(ctx, G, t);                 // vortex, cages, wall, stove, orbit

  // boss ground threat rings — floor paint under every boss body
  E.drawBossGroundRings(ctx, G, t);
  // super-hazard floor pass — domes, telegraphs, ring fronts, deeds
  SB.drawGround(ctx, G, t);

  // ground-level pickup pass (no y-sort wrapper overhead or sorting with 700 foes)
  const bounds = getViewBounds(G, 128);
  for (let i = 0; i < G.pickups.length; i++) {
    const pk = G.pickups[i];
    if (inView(pk.x, pk.y, 48, bounds)) drawPickup(ctx, pk, t);
  }

  // y-sorted entity pass (enemies, minions, player)
  ents.length = 0;
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (inView(e.x, e.y, e.r + 24, bounds)) ents.push(entRef(e.y, 0, e));
  }
  for (let i = 0; i < G.minions.length; i++) {
    const m = G.minions[i];
    if (inView(m.x, m.y, m.r + 24, bounds)) ents.push(entRef(m.y, 2, m));
  }
  ents.push(entRef(p.y + 2, 1, p));
  ents.sort((a, b) => a.y - b.y);
  for (const en of ents) {
    if (en.k === 0) {
      E.drawEnemy(ctx, en.o, t);
      const e = en.o;
      if (e.elite && !e.boss && e.hp < e.maxHp) {
        const w = e.r * 2;
        ctx.fillStyle = '#0d0919';
        ctx.fillRect(e.x - w / 2, e.y - e.r - 12, w, 6);
        ctx.fillStyle = '#ff2a85';
        ctx.fillRect(e.x - w / 2 + 1, e.y - e.r - 11, (w - 2) * e.hp / e.maxHp, 4);
      }
    } else if (en.k === 1) {
      drawPlayer(ctx, G, p, t);
      W.drawHeld(ctx, G, p, t);
    } else E.drawMinion(ctx, en.o, t);
  }
  for (const en of ents) { en.o = null; entPool.push(en); } // hand wrappers back to the pool
  ents.length = 0;

  // boss overhead crowns + floating HP bars — above every body
  E.drawBossOverlays(ctx, G, t);

  E.drawBeams(ctx, G, t);
  W.drawProjectiles(ctx, G);
  // super-hazard air pass — pillars, towers, poles, flames, smoke
  SB.drawAir(ctx, G, t);
  Particles.draw(ctx, G, 1);           // air particles, dnums, callouts
  if (G.dbgBoxes) W.drawDebug(ctx, G, t); // F3 — live collision geometry overlay
  ctx.restore();

  // night vignette
  ctx.fillStyle = G.vign;
  ctx.fillRect(0, 0, vw, vh);

  // low-HP danger pulse — crimson edge vignette under 30% HP; the heartbeat
  // quickens and deepens as the bun counter empties. Centre stays clear.
  if (G.state === 'play' && p.hp > 0 && p.hp / p.maxHp < 0.3) {
    const sev = 1 - (p.hp / p.maxHp) / 0.3; // 0 at the threshold → 1 at 1 HP
    const rate = 4.2 + 5.6 * sev;
    const pulse = 0.5 + 0.5 * Math.sin(t * rate);
    ctx.globalAlpha = sev * (0.17 + 0.13 * sev) * (0.5 + 0.5 * pulse);
    ctx.fillStyle = G.redVign;
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalAlpha = 1;
  }
  // hurt / boss event wash
  if (G.flashT > 0) {
    ctx.globalAlpha = Math.min(0.55, G.flashT * 1.6);
    ctx.fillStyle = G.flashCol === '#ffc400' ? G.goldVign : G.redVign;
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalAlpha = 1;
  }

  // off-screen boss pointer — screen-edge arrows track every boss
  if (G.state === 'play') E.drawBossPointers(ctx, G, t);

  // cartoon crosshair at the cursor (skills are cursor-aimed)
  if (G.state === 'play') drawCrosshair(input.mouse.x, input.mouse.y, t);
}

/* ---------------- resize ---------------- */
function resize() {
  G.vw = innerWidth; G.vh = innerHeight;
  G.dpr = Math.min(1.5, devicePixelRatio || 1);
  canvas.width = Math.round(G.vw * G.dpr);
  canvas.height = Math.round(G.vh * G.dpr);
  const g = ctx.createRadialGradient(G.vw / 2, G.vh / 2, Math.min(G.vw, G.vh) * 0.42, G.vw / 2, G.vh / 2, Math.max(G.vw, G.vh) * 0.74);
  g.addColorStop(0, 'rgba(10,6,22,0)');
  g.addColorStop(1, 'rgba(10,6,22,0.44)');
  G.vign = g;
  // cached edge washes for hurt flash / boss moments (alpha applied at draw time)
  const mkEdge = rgb => {
    const eg = ctx.createRadialGradient(G.vw / 2, G.vh / 2, Math.min(G.vw, G.vh) * 0.3, G.vw / 2, G.vh / 2, Math.max(G.vw, G.vh) * 0.72);
    eg.addColorStop(0, `rgba(${rgb},0)`);
    eg.addColorStop(1, `rgba(${rgb},0.62)`);
    return eg;
  };
  G.redVign = mkEdge('255,23,68');
  G.goldVign = mkEdge('255,196,0');
}
addEventListener('resize', resize);
// RMB = Skill 2 on the canvas — never pop the browser context menu
canvas.addEventListener('contextmenu', e => e.preventDefault());

/* ---------------- boot ---------------- */
R.initGround();
genProps(G);
resize(); // viewport first — the camera snap below then centers correctly
reset();
LB.init(); // name plate + leaderboard modal (needs the DOM, ready at module eval)

UI.init(G, {
  onStart() {
    // ignore stray automated focus-clicks in the first instants of load
    if (performance.now() - BOOT_T < 900) return;
    LB.rememberName(LB.currentName()); // capture the name plate before the run
    // drop keyboard focus so the plate can never eat hotkeys mid-run
    const ae = document.activeElement;
    if (ae && ae.blur && ae !== document.body) ae.blur();
    A.unlock(); A.startMusic();
    UI.showMenu(false);
    reset(); // apply the chosen starting weapon to a fresh run
    G.state = 'play';
  },
  onReturnToMenu() {
    UI.showPause(G, false);
    UI.hideGameOver();
    UI.showMenu(true);
    reset();
    G.state = 'menu';
  },
  onResume() { G.state = 'play'; UI.showPause(G, false); },
  onSwap(i) { if (W.swap(G, i)) UI.popSlot(i); },
  onPickStart(i) { G.startWpn = i; },
  onDraftRefresh() { draftRefresh(); },
  onRevealDismiss() { if (G.reveal) endReveal(); },
  onOpenLeaderboard() { LB.openModal(); },
});

addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'escape' || e.repeat) return;
  // a text field owns Escape while typing (e.g. the name plate)
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (G.state === 'play') {
    e.preventDefault();
    G.state = 'paused';
    UI.showPause(G, true);
  } else if (G.state === 'paused') {
    e.preventDefault();
    G.state = 'play';
    UI.showPause(G, false);
  }
});

window.G = G; window.IN = input; window.WR = W; window.EC = E; window.AXP = addXp;
window.UI = UI; window.ARMOR = getEffectiveArmor; window.LB = LB; // debug handles
/* Sprint debug bank — red-pocket pipeline, draft builder and card pool
   exposed for the headless playtest harness. */
window.KC = {
  CFG, WEAPONS, UPGS,
  buildChoices, openDraft, draftRefresh,
  redPocket, grantPocketWeapon, redPocketPayout,
  celebrateWeapon, startReveal, endReveal,
  projSizeMul: () => Math.max(0.2, 1 + (G.stats.projSize || 0)),
  projSpeedMul: () => Math.max(0.2, 1 + (G.stats.projSpeed || 0)),
};

let acc = 0, last = performance.now();
function raf(ts) {
  requestAnimationFrame(raf);
  let f = (ts - last) / 1000; last = ts;
  if (f > 0.1) f = 0.1;
  acc += f;
  const t = ts / 1000;
  G.mouseWX = G.cam.x + input.mouse.x;
  G.mouseWY = G.cam.y + input.mouse.y;
  let n = 0;
  while (acc >= STEP && n < 4) { tick(STEP); acc -= STEP; n++; }
  if (n === 4) acc = 0;
  // only clear per-frame input state when a tick actually ran — on high-refresh
  // displays some frames tick zero times, and clearing there would swallow presses
  if (n > 0) input.endFrame();
  draw(t);
}
requestAnimationFrame(raf);
