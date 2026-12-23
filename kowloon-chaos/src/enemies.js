/* ============================================================
   ENEMIES — HK cartoon foes + 2-minute bosses + wave director
   lantern / cooker swarmers · shutter-golem & scaffold bulwarks ·
   neon-sign snipers · 紅VAN霸王 & 点心皇 mini-bosses
   ============================================================ */
import { TAU, clamp, rand, randi, pick, dist, dist2, angDiff, rollFractionalCount, Pool } from './engine.js';
import { CFG } from './config.js';
import { Particles } from './particles.js';
import W from './weapons.js';
import A from './audio.js';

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
  bossvan:  { r: 64, hp: 2400, spd: 170, dmg: 26, xp: 80, kb: 10, brute: true, boss: true },
  bossdimsum: { r: 76, hp: 2900, spd: 55, dmg: 18, xp: 95, kb: 10, brute: true, boss: true },
  jiangshi: { r: 15, hp: 70, spd: 150, dmg: 14, xp: 0, kb: 150 },
};

/* ---------------- spawning ---------------- */
export function spawnEnemy(G, type, x, y, opts = {}) {
  const EN = CFG.enemy;
  if (G.enemies.length > EN.cap && !DEFS[type].boss) return null;
  const d = DEFS[type];
  const m = 1 + G.time / 60 * EN.hpRampPerMin;
  const elite = opts.elite || (Math.random() < EN.eliteChance && !d.boss);
  const e = {
    type, x, y, vx: 0, vy: 0, kx: 0, ky: 0,
    r: d.r * (elite ? 1.32 : 1),
    hp: d.hp * (EN.hpBase || 1) * m * (elite ? EN.eliteHp : 1) * (opts.hpMul || 1),
    maxHp: 0, spd: rand(d.spd[0] || d.spd, d.spd[1] || d.spd) * (1 + Math.min(EN.spdRampCap, G.time / 600 * 0.3)),
    dmg: d.dmg, xp: d.xp * (elite ? EN.eliteXp : 1),
    kb: d.kb, shield: !!d.shield, brute: !!d.brute, boss: !!d.boss,
    facing: 0, flash: 0, stunT: 0, hitCd: 0, orbCd: 0, dashCd: 0, burnT: 0, cagedT: 0,
    dazeT: 0, slowT: 0, bleedT: 0, bleedDps: 0, bleedAcc: 0, calAcc: 0,
    poisonT: 0, poisonDps: 0, poisonAcc: 0, fearT: 0, curseT: 0, curseMul: 1,
    armorBreak: false, elite: !!elite, seed: rand(100),
    phase: 'move', phT: 0, aim: 0, charge: null, hopT: rand(TAU),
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

export function updateDirector(G, dt) {
  const dir = G.dir;
  const EN = CFG.enemy;
  dir.spawnT -= dt;
  if (dir.spawnT <= 0) {
    const t = G.time;
    dir.spawnT = clamp(EN.spawnBase - t * EN.spawnRamp, EN.spawnFloor, EN.spawnBase);
    const n = 1 + Math.floor(t / EN.spawnPer);
    for (let i = 0; i < n; i++) {
      const pos = ringPos(G);
      spawnEnemy(G, weightedType(G), pos.x + rand(-30, 30), pos.y + rand(-30, 30));
    }
  }
  // 2-minute bosses
  if (G.time >= dir.nextBoss && !G.boss) {
    const type = (dir.bossCount % 2 === 0) ? 'bossvan' : 'bossdimsum';
    const pos = ringPos(G);
    const e = spawnEnemy(G, type, pos.x, pos.y, { hpMul: 1 + dir.bossCount * EN.bossHpStep });
    dir.bossCount++; dir.nextBoss += EN.bossEvery;
    G.boss = e;
    A.sfx('bossroar'); G.cam.addShake(16); G.cam.addPunch(0.09);
    G.flashT = 0.4; G.flashCol = '#ff1744'; // danger wash — a king has entered the market
    Particles.callout(e.x, e.y - e.r - 30, type === 'bossvan' ? '紅VAN霸王!' : '點心皇!', type === 'bossvan' ? '#ff1744' : '#ffc400');
  }
  sfxThrottle.t -= dt;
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
  const effectiveChance = clamp(base * (1 + bonus), 0, 1);
  if (Math.random() > effectiveChance) return;

  const effect = 1 + (G.stats.ailmentEffect || 0);
  const duration = 1 + (G.stats.ailmentDuration || 0);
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
      G.cam.addShake(3);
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
      G.cam.addShake(7);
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
  const angToAtt = opt.ang !== undefined ? opt.ang : Math.atan2(e.y - (opt.sy ?? e.y + 1), e.x - (opt.sx ?? e.x + 1));
  if (e.shield && !e.armorBreak && angDiff(e.facing, angToAtt) < 1.05) {
    d *= 0.22;
    Particles.sparks(e.x + Math.cos(angToAtt) * e.r, e.y + Math.sin(angToAtt) * e.r - 8, '#cfd8dc', 5, 200);
    A.sfx('clink');
    dmg = d;
  }
  const cc = G.stats.crit !== undefined ? G.stats.crit : 0.1;
  const crit = opt.crit !== undefined ? !!opt.crit : Math.random() < cc;
  if (crit) d *= (G.stats.critDmg !== undefined ? G.stats.critDmg : 1.85);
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
  if (crit) { A.sfx('crit'); if (opt.src !== 'bottle') G.cam.addShake(3); } else hitSfx('hit');
  if (opt.heavy) {
    if (opt.src !== 'bottle') G.cam.addPunch(0.05);
  }
  if (opt.weapon !== undefined) applyAilment(G, e, opt.weapon, d);
  if (e.hp <= 0) killEnemy(G, e, opt);
}

function killEnemy(G, e, opt) {
  e.hp = 0; e.alive = false;
  G.kills++;
  if (e.poisonT > 0) {
    let closest = null, closestD = Infinity;
    for (const other of G.enemies) {
      if (other === e || other.hp <= 0) continue;
      const d = dist2(other.x, other.y, e.x, e.y);
      if (d < closestD) { closestD = d; closest = other; }
    }
    if (closest) {
      closest.poisonT = e.poisonT;
      closest.poisonDps = Math.max(closest.poisonDps || 0, e.poisonDps || 0);
      closest.poisonAcc = 0;
      G.zaps = G.zaps || [];
      G.zaps.push({ x1: e.x, y1: e.y - 8, x2: closest.x, y2: closest.y - 8, t: 0.28, seed: rand(10), poison: true });
      Particles.callout(closest.x, closest.y - closest.r - 14, 'POISON SPREAD', '#78ff55');
    }
  }
  Particles.confetti(e.x, e.y - 6, e.boss ? 26 : (e.elite ? 14 : 7));
  Particles.smoke(e.x, e.y, e.boss ? 8 : 3);
  if (e.boss) {
    A.sfx('boom');
    if (opt.src !== 'bottle') { G.cam.addShake(18); G.cam.addPunch(0.12); }
    A.sfx('victory'); // fanfare layered over the boom — the market owes you one
    G.flashT = 0.5; G.flashCol = '#ffc400'; // gold triumph wash
    Particles.callout(e.x, e.y - e.r - 26, 'K.O.!', '#ffc400');
    dropPickups(G, e, e.xp);
    // lucky red treasure chest
    G.pickups.push({ kind: 'chest', x: e.x + rand(-20, 20), y: e.y + rand(-20, 20), vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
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

function dropPickups(G, e, xp) {
  /* ★ BUFFED coin economy: clamp(round(xp/2), 3, 6) — every kill now
     showers 3-6 coins so early/mid progression feels snappy. Lucky Sweep
     (dropRate) scales bun / xiaolongbao / magnet / bonus-jade loot probability. */
  const ec = CFG.economy;
  const dr = (G.stats && G.stats.dropRate) || 1;
  const n = clamp(Math.round(xp / ec.coinDiv), ec.coinMin, ec.coinMax);
  for (let i = 0; i < n; i++) {
    if (G.pickups.length > ec.pickupCap) break;
    G.pickups.push({
      kind: e.elite && i === 0 ? 'jade' : 'coin',
      x: e.x, y: e.y, vx: rand(-130, 130), vy: rand(-160, 40),
      seed: rand(10), t: 0, magnet: false,
      val: e.elite && i === 0 ? CFG.xp.jadeVal : Math.max(1, Math.min(ec.coinXpCap, Math.round(xp / n))),
    });
  }
  if (!e.elite && Math.random() < ec.bunRate * dr) G.pickups.push({ kind: 'bun', x: e.x + rand(-14, 14), y: e.y + rand(-14, 14), vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
  if (!e.elite && Math.random() < ec.xiaolongbaoRate * dr) G.pickups.push({ kind: 'xiaolongbao', x: e.x + rand(-14, 14), y: e.y + rand(-14, 14), vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
  if (!e.elite && Math.random() < ec.magnetRate * dr) G.pickups.push({ kind: 'magnet', x: e.x, y: e.y, vx: 0, vy: 0, seed: rand(10), t: 0, magnet: false });
  if (!e.elite && Math.random() < ec.jadeRate * dr) G.pickups.push({ kind: 'jade', x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), vx: rand(-80, 80), vy: rand(-100, 20), seed: rand(10), t: 0, magnet: false, val: CFG.xp.jadeVal });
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
        if (e.boss && Math.random() < 0.3) Particles.dnum(e.x + rand(-6, 6), e.y - e.r, bd, '#ff5c7a');
        if (e.hp <= 0) { killEnemy(G, e, { src: 'bleed' }); continue; }
      }
    }
    // Poison DoT. It ticks independently and transfers on death in killEnemy.
    if (e.poisonT > 0) {
      e.poisonT -= dt;
      e.poisonAcc = (e.poisonAcc || 0) + (e.poisonDps || 0) * dt;
      if (e.poisonAcc >= 1) {
        const pd = Math.floor(e.poisonAcc); e.poisonAcc -= pd;
        e.hp -= pd; e.flash = Math.max(e.flash, 0.05);
        if (e.boss && Math.random() < 0.25) Particles.dnum(e.x + rand(-6, 6), e.y - e.r, pd, '#78ff55');
        if (e.hp <= 0) { killEnemy(G, e, { src: 'poison' }); continue; }
      }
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
      e.facing = e.fearT > 0
        ? Math.atan2(e.y - p.y, e.x - p.x)
        : Math.atan2(p.y - e.y, p.x - e.x);
      const _sp = e.spd; // daze & slow speed multipliers
      e.spd *= (e.dazeT > 0 ? 0.7 : 1) * (e.slowT > 0 ? 0.55 : 1);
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
          G.cam.addShake(9);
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
    if (e.phT <= 0 && d < 700) { e.phase = 'tele'; e.phT = 1.05; e.aim = e.facing; }
  } else if (e.phase === 'tele') {
    e.vx *= 0.9; e.vy *= 0.9;
    e.aim += angDiff(e.aim, Math.atan2(p.y - e.y, p.x - e.x)) * 4 * dt;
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
        A.sfx('boom'); G.cam.addShake(12);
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
      const proj = clamp(rx * dx + ry * dy, 0, 560);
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
    ctx.fillRect(0, -w, 560, w * 2);
    ctx.fillStyle = `rgba(255,42,133,${0.5 * k})`;
    ctx.fillRect(0, -w * 1.8, 560, w * 3.6);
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
  }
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
    const k = 1 - e.phT / 1.05;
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

export default { spawnEnemy, updateDirector, update, damageEnemy, applyAilment, updateBeams, drawBeams, draw, drawEnemy, drawMinion, DEFS };
