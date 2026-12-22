/* ============================================================
   WEAPONS — HK street weapons = whole skill kits
   1 霓虹斬 Cleaver · 2 雞蛋仔重砲 Waffle Gatling
   3 靈符寶扇 Charm Fan · 4 麻雀大砲 Mahjong Cannon
   5 奪命拖鞋 Legendary Slipper · 6 摺凳 Folding Stool
   7 老牛牛肉刀 Old Ox Cleaver · 8 爆樽 Shattered Bottle
   9 雞毛掃 Feather Duster
   Up to 4 equipped in the belt — EVERY equipped weapon auto-fires
   its primary on its own cooldown. The Active Weapon (in hand)
   alone provides its two tactical skills on LMB / RMB.
   ============================================================ */
import { TAU, clamp, rand, randi, pick, dist, dist2, angDiff, rollFractionalCount, Pool, getViewBounds, inView } from './engine.js';
import { CFG } from './config.js';
import { Particles } from './particles.js';
import E from './enemies.js';
import A from './audio.js';
import { drawShadow } from './renderer.js';

const INK = '#120d1d';

/* AoE multiplier — every sweep, blast and field radius scales with the
   "Big Area Gang" card stack. */
const aoeM = G => (G.stats && G.stats.aoe) || 1;

/* Projectile kinds that benefit from the +Pierce stat. */
const PIERCE_KINDS = new Set(['waffle', 'mahjong', 'shard', 'homing', 'shrap']);

/* Pierce bookkeeping at a collision — returns true when the projectile is
   CONSUMED on this hit, false when a pierce stack carries it onward. */
function consumeHit(pr, e) {
  if (!PIERCE_KINDS.has(pr.kind)) return true;
  if ((pr.pierce || 0) <= 0) return true;
  if (!pr.hit) pr.hit = [];
  if (pr.hit.indexOf(e) !== -1) return true; // already pierced this foe
  pr.hit.push(e);
  pr.pierce--;
  return false;
}

export const WEAPONS = [
  {
    id: 'cleaver', name: '霓虹斬', en: 'NEON CLEAVER', color: '#ff2a85', icon: 'cleaver',
    fire: 0.6, dmg: 20.8, r1: 1, r2: 0, s1: { name: 'MTR Express', cn: 'MRT 直擊', icon: 'dash', cd: 5 },
    s2: { name: 'Bamboo Parry', cn: '竹棚格檔', icon: 'parry', cd: 8 },
    ailment: 'shock', baseAilmentChance: 0.35,
  },
  {
    id: 'waffle', name: '雞蛋仔重砲', en: 'WAFFLE GATLING', color: '#ffc400', icon: 'waffle',
    fire: 0.2, dmg: 7.2, r1: 6.67, r2: 1.78, s1: { name: 'Curry Bomb', cn: '咖哩魚蛋', icon: 'bomb', cd: 6 },
    s2: { name: 'Stove Turret', cn: '茶餐廳爐', icon: 'stove', cd: 12 },
    ailment: 'slow', baseAilmentChance: 1,
  },
  {
    id: 'fan', name: '靈符寶扇', en: 'CHARM FAN', color: '#00e676', icon: 'fan',
    fire: 0, dmg: 10.4, r1: 0, r2: 0, s1: { name: 'Ghost Vortex', cn: '紙錢風暴', icon: 'vortex', cd: 9 },
    s2: { name: 'Bagua Cage', cn: '八卦牢籠', icon: 'cage', cd: 10 },
    ailment: 'curse', baseAilmentChance: 1,
  },
  {
    id: 'mahjong', name: '麻雀大砲', en: 'MAHJONG CANNON', color: '#00e5ff', icon: 'mahjong',
    fire: 0.75, dmg: 11.2, r1: 1.14, r2: 1.29, s1: { name: 'Pong! Blast', cn: 'pong blast', icon: 'pong', cd: 5 },
    s2: { name: 'Tile Wall', cn: '麻雀牆', icon: 'wall', cd: 11 },
    ailment: 'stun', baseAilmentChance: 0.40,
  },
  {
    id: 'slipper', name: '奪命拖鞋', en: 'LEGENDARY SLIPPER', color: '#59b7ff', icon: 'slipper',
    fire: 0.775, dmg: 17.6, r1: 0.91, r2: 0, s1: { name: "Mom's Aim", cn: '媽媽指示', icon: 'momaim', cd: 6 },
    s2: { name: 'Slipper Stomp', cn: '拖鞋踏地', icon: 'stomp', cd: 8 },
    ailment: 'fear', baseAilmentChance: 0.35,
  },
  {
    id: 'stool', name: '摺凳', en: 'FOLDING STOOL', color: '#ff4d5e', icon: 'stool',
    fire: 0.74, dmg: 27.2, r1: 1.32, r2: 1.18, s1: { name: 'Chair Meteor', cn: '摺凳隕石', icon: 'chair', cd: 7 },
    s2: { name: 'Sit-Down Fort', cn: '檔主坐館', icon: 'sit', cd: 10 },
    ailment: 'crush', baseAilmentChance: 0.40,
  },
  {
    id: 'oxc', name: '老牛牛肉刀', en: 'OLD OX CLEAVER', color: '#e53950', icon: 'oxc',
    fire: 0.32, dmg: 12.8, r1: 1.38, r2: 3.44, s1: { name: 'Whirlwind Dash', cn: '牛刀旋風', icon: 'whirl', cd: 6 },
    s2: { name: 'Guillotine', cn: '斷頭斬', icon: 'guill', cd: 8 },
    ailment: 'bleed', baseAilmentChance: 1,
  },
  {
    id: 'bottle', name: '爆樽', en: 'SHATTERED BOTTLE', color: '#3ddc84', icon: 'bottle',
    fire: 0.3, dmg: 5.6, r1: 10, r2: 0, s1: { name: 'Bottle Nova', cn: '爆樽新星', icon: 'nova', cd: 6 },
    s2: { name: 'Fizz Overdrive', cn: '狂氣汽水', icon: 'frenzy', cd: 9 },
    baseAilmentChance: 0,
  },
  {
    id: 'duster', name: '雞毛掃', en: 'FEATHER DUSTER', color: '#ff8ac2', icon: 'duster',
    fire: 0.52, dmg: 14.4, r1: 0.78, r2: 0, s1: { name: 'Dust Tornado', cn: '塵暴龍捲', icon: 'tornado', cd: 9 },
    s2: { name: 'Gale Step', cn: '清場步', icon: 'gale', cd: 5 },
    ailment: 'poison', baseAilmentChance: 1,
  },
];

/* ---------------- projectile pool ---------------- */
const projPool = new Pool(() => ({}), 340);
function spawnProj(o) { const p = projPool.get(); if (!p) return null; Object.assign(p, o); p.t = 0; p.alive = true; return p; }

function applyBleed(G, e, dps) {
  e.bleedT = 4;
  e.bleedDps = (e.bleedDps || 0) + dps;
  e.bleedStacks = (e.bleedStacks || 0) + 1;
}

export const W = {
  reset(G) {
    projPool.clear();
    G.vortex = null; G.stove = null; G.wall = null; G.cages = []; G.novaFx = null;
    G.orb = { ang: 0 };
    G.tornado = null; G.caltrops = []; G.zaps = []; G.static = 0;
  },

  /* ---------------- unified damage pool ----------------
     Every equipped weapon's PRIMARY attacks AND its LMB/RMB ACTIVE
     SKILLS derive from the same shared damage pool:

       pool  = (WEAPONS[i].dmg + wbase[i]) × wlv[i] × stats.dmg
             = Base Weapon Damage × (1 + Global Damage % + Weapon Damage %)

       primary hit = pool
       skill hit   = pool × skillRatio(r1/r2) × ActiveSkillMultiplier(wsm)

     wbase[i] = flat Base Damage from upgrade cards;  wsm[i] = the
     per-weapon Active Skill Damage Multiplier stack. */
  pool(G, i) {
    return (WEAPONS[i].dmg + (G.wbase[i] || 0)) * G.wlv[i] * G.stats.dmg;
  },

  skillDmg(G, i, ratio) {
    return this.pool(G, i) * ratio * (G.wsm ? (G.wsm[i] || 1) : 1);
  },

  lob(G, sx, sy, tx, ty, kind, dur, idx = 0, dmg = 0) {
    return spawnProj({
      kind, x: sx, y: sy, vx: (tx - sx) / dur, vy: (ty - sy) / dur,
      z: 0, vz: 650 * dur, g: 1300, dmg: dmg || (kind === 'curry' ? 60 : 16),
      life: dur + 0.4, bounce: 0, hostile: kind === 'siumai',
      rot: rand(TAU), vrot: rand(-8, 8), seed: rand(10) + idx, r: kind === 'curry' ? 13 : (kind === 'chair' ? 16 : (kind === 'bottle' ? 13 : 8)),
    });
  },

  /* ---------------- per-frame update ---------------- */
  update(G, dt) {
    const p = G.player;
    if (p.swing) { p.swing.t -= dt; if (p.swing.t <= 0) p.swing = null; }
    if (p.whip) { p.whip.t -= dt; if (p.whip.t <= 0) p.whip = null; }

    /* every equipped weapon auto-fires its primary on its own cooldown */
    const stoveBuff = G.stove && G.stove.t > 0 ? 1.25 : 1;
    for (let s = 0; s < G.belt.length; s++) {
      const wpn = G.belt[s], def = WEAPONS[wpn], cds = p.wcd[wpn];
      cds.s1 = Math.max(0, cds.s1 - dt); cds.s2 = Math.max(0, cds.s2 - dt);
      cds.fire -= dt;

      let rateMul = G.stats.rate * (G.wrate ? G.wrate[wpn] : 1) * stoveBuff * (p.frenzyT > 0 && wpn === 7 ? 1.5 : 1);
      // Old Ox cleaver: +5% attack speed per nearby bleeding foe
      if (wpn === 6) {
        let nb = 0;
        for (const e of G.enemies) if (e.hp > 0 && e.bleedT > 0 && dist2(e.x, e.y, p.x, p.y) < 320 * 320) nb++;
        rateMul *= 1 + Math.min(0.5, nb * 0.05);
      }

      if (def.fire > 0 && cds.fire <= 0) {
        cds.fire = def.fire / rateMul;
        if (wpn === 0) this._swing(G, def, this.pool(G, wpn), { sweep: 2.4, r: 176 * aoeM(G), c1: '#ff2a85', c2: '#00e5ff' });
        else if (wpn === 1) this._waffleShot(G, def, this.pool(G, wpn));
        else if (wpn === 3) this._mahjongShot(G, def, this.pool(G, wpn));
        else if (wpn === 4) this._slipshot(G, def, this.pool(G, wpn));
        else if (wpn === 5) this._stoolSwing(G, def, this.pool(G, wpn));
        else if (wpn === 6) this._oxChop(G, def, this.pool(G, wpn));
        else if (wpn === 7) this._bottleJab(G, this.pool(G, wpn));
        else if (wpn === 8) this._whipSnap(G, def, this.pool(G, wpn));
      }
      if (wpn === 2) this._orbit(G, dt, this.pool(G, wpn));
    }

    /* --- skill fields --- */
    if (G.vortex) { G.vortex.t -= dt; if (G.vortex.t <= 0) G.vortex = null; else if (Math.random() < dt * 26) Particles.paper(G.vortex.x + rand(-G.vortex.r * 0.7, G.vortex.r * 0.7), G.vortex.y + rand(-G.vortex.r * 0.7, G.vortex.r * 0.7), 1); }
    if (G.stove) {
      G.stove.t -= dt; G.stove.cd -= dt;
      for (let i = G.stove.beams.length - 1; i >= 0; i--) { const bm = G.stove.beams[i]; bm.t -= dt; if (bm.t <= 0) G.stove.beams.splice(i, 1); }
      if (G.stove.cd <= 0 && G.stove.t > 0) {
        let best = null, bd = 505; // ★ longer stove targeting range
        for (const e of G.enemies) { const d = dist(e.x, e.y, G.stove.x, G.stove.y); if (d < bd) { bd = d; best = e; } }
        if (best) {
          G.stove.cd = 0.5;
          const ang = Math.atan2(best.y - G.stove.y, best.x - G.stove.x);
          G.stove.beams.push({ ang, t: 0.16 });
          E.damageEnemy(G, best, this.skillDmg(G, 1, WEAPONS[1].r2), { src: 'stove', weapon: 1, ang, kb: 0.4 });
          const sp = 76 * aoeM(G); // ★ wider splash
          for (const e2 of G.enemies) if (e2 !== best && dist2(e2.x, e2.y, best.x, best.y) < sp * sp) E.damageEnemy(G, e2, this.skillDmg(G, 1, 8 / 9), { src: 'stove', weapon: 1, ang, kb: 0.3 });
          /* "More Spirits" summon stacks: the turret snipes extra foes */
          let ex = rollFractionalCount(G.stats.summons || 0);
          while (ex-- > 0) {
            let nb = null, nd = 505 * 505;
            for (const e of G.enemies) {
              if (e === best || e.hp <= 0) continue;
              const d2 = dist2(e.x, e.y, G.stove.x, G.stove.y);
              if (d2 < nd) { nd = d2; nb = e; }
            }
            if (!nb) break;
            const ang2 = Math.atan2(nb.y - G.stove.y, nb.x - G.stove.x);
            G.stove.beams.push({ ang: ang2, t: 0.16 });
            E.damageEnemy(G, nb, this.skillDmg(G, 1, 8 / 9), { src: 'stove', weapon: 1, ang: ang2, kb: 0.3 });
          }
          A.sfx('tea'); Particles.steam(G.stove.x, G.stove.y - 14, 2);
        }
      }
      if (G.stove.t <= 0) G.stove = null;
    }
    for (let i = G.cages.length - 1; i >= 0; i--) { G.cages[i].t -= dt; if (G.cages[i].t <= 0) G.cages.splice(i, 1); }
    if (G.wall) { G.wall.t -= dt; if (G.wall.t <= 0) G.wall = null; }
    for (let i = G.caltrops.length - 1; i >= 0; i--) { G.caltrops[i].t -= dt; if (G.caltrops[i].t <= 0) G.caltrops.splice(i, 1); }
    for (let i = G.zaps.length - 1; i >= 0; i--) { G.zaps[i].t -= dt; if (G.zaps[i].t <= 0) G.zaps.splice(i, 1); }
    this._tornado(G, dt);
    // Bottle Nova signature flash lifetime
    if (G.novaFx) { G.novaFx.t += dt; if (G.novaFx.t >= G.novaFx.life) G.novaFx = null; }

    this.updateProjectiles(G, dt);
  },

  /* ---------------- primaries ---------------- */
  _swing(G, def, base, arc) {
    const p = G.player;
    const dir = p.swingDir = -p.swingDir || 1;
    p.swing = { t: 0.22, dur: 0.22, ang: p.aim, dir, ...arc };
    A.sfx('swing');
    p.vx += Math.cos(p.aim) * 170; p.vy += Math.sin(p.aim) * 170;
    let hitAny = false;
    for (const e of G.enemies) {
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < arc.r - 5 + e.r && Math.abs(angDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x))) < arc.sweep * 0.5) {
        const crit = Math.random() < 0.18 + G.stats.crit; // keen edge + Lucky Cat Paw stacks
        E.damageEnemy(G, e, base, { src: 'cleaver', weapon: 0, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 1.2, crit, heavy: crit });
        hitAny = true;
      }
    }
    for (const pr of projPool.active) {
      if (!pr.alive || !pr.hostile) continue;
      const d = dist(pr.x, pr.y, p.x, p.y);
      if (d < arc.r && Math.abs(angDiff(p.aim, Math.atan2(pr.y - p.y, pr.x - p.x))) < 1.3) {
        pr.hostile = false;
        const a = Math.atan2(p.y - pr.y, p.x - pr.x) + rand(-0.5, 0.5);
        const sp = Math.hypot(pr.vx, pr.vy) * 1.6 + 160;
        pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp;
        pr.dmg *= 2; pr.life = Math.max(pr.life, 0.8);
        Particles.callout(pr.x, pr.y - 16, 'DEFLECT!', '#00e5ff');
        A.sfx('clink');
      }
    }
    Particles.sparks(p.x + Math.cos(p.aim) * 60, p.y + Math.sin(p.aim) * 60, arc.c1, 5, 300);
    return hitAny;
  },

  _waffleShot(G, def, base) {
    const p = G.player;
    /* Extra Round stacks add fractional extra waffles per volley. */
    const n = 1 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.16 + rand(-0.07, 0.07);
      spawnProj({ kind: 'waffle', x: p.x + Math.cos(a) * 22, y: p.y - 6 + Math.sin(a) * 22, vx: Math.cos(a) * 660, vy: Math.sin(a) * 660, dmg: base, life: 1.05, bounce: 2, hostile: false, rot: rand(TAU), vrot: rand(-10, 10), r: 8, z: 0, vz: 0, g: 0, seed: rand(10), pierce: rollFractionalCount((G.stats && G.stats.pierce) || 0), hit: [] });
    }
    A.sfx('waffle');
    if (Math.random() < 0.4) Particles.steam(p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24 - 6, 1);
  },

  _mahjongShot(G, def, base) {
    const p = G.player;
    A.sfx('tile');
    /* 3-tile spread base; Extra Round adds fractional tiles to the volley. */
    const n = 3 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.19 + rand(-0.03, 0.03);
      const face = pick([0, 1, 2]);
      spawnProj({ kind: 'mahjong', x: p.x + Math.cos(a) * 22, y: p.y - 6 + Math.sin(a) * 22, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, dmg: base, life: 1.7, bounce: 4, hostile: false, rot: a, vrot: rand(-16, 16), r: 9, z: 0, vz: 0, g: 0, seed: rand(10), face, pierce: rollFractionalCount((G.stats && G.stats.pierce) || 0), hit: [] });
    }
    Particles.sparks(p.x + Math.cos(p.aim) * 26, p.y + Math.sin(p.aim) * 26, '#00e5ff', 4, 240);
    p.vx -= Math.cos(p.aim) * 60; p.vy -= Math.sin(p.aim) * 60;
  },

  _slipshot(G, def, base) {
    const p = G.player;
    /* Extra Round adds fractional boomerang slippers per volley. */
    const n = 1 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.22 + rand(-0.05, 0.05);
      spawnProj({
        kind: 'slipper', x: p.x + Math.cos(a) * 20, y: p.y - 6 + Math.sin(a) * 20,
        vx: Math.cos(a) * 780, vy: Math.sin(a) * 780, dmg: base,
        life: 1.5, bounce: 0, hostile: false, rot: a, vrot: 14, r: 12,
        z: 0, vz: 0, g: 0, seed: rand(10), hit: [], cleared: false,
      });
    }
    A.sfx('whoosh');
  },

  _stoolSwing(G, def, base) {
    const p = G.player;
    const ao = aoeM(G);
    const dir = p.swingDir = -p.swingDir || 1;
    p.swing = { t: 0.3, dur: 0.3, ang: p.aim, dir, sweep: 4.7, r: 122 * ao, c1: '#ff4d5e', c2: '#e8e2d2' };
    A.sfx('clang');
    p.vx += Math.cos(p.aim) * 120; p.vy += Math.sin(p.aim) * 120;
    for (const e of G.enemies) {
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < 142 * ao + e.r && Math.abs(angDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x))) < 1.4) {
        E.damageEnemy(G, e, base, { src: 'stool', weapon: 5, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 2.2, heavy: true });
        e.stunT = Math.max(e.stunT, 0.5);
      }
    }
  },

  _oxChop(G, def, base) {
    const p = G.player;
    const ao = aoeM(G);
    const dir = p.swingDir = -p.swingDir || 1;
    p.swing = { t: 0.16, dur: 0.16, ang: p.aim, dir, sweep: 1.7, r: 98 * ao, c1: '#e53950', c2: '#ffffff' };
    A.sfx('slice');
    for (const e of G.enemies) {
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < 116 * ao + e.r && Math.abs(angDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x))) < 0.85) {
        E.damageEnemy(G, e, base, { src: 'oxc', weapon: 6, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 0.7 });
        Particles.sparks(e.x, e.y - 6, '#ff2a3c', 4, 220);
      }
    }
  },

  _bottleJab(G, base) {
    const p = G.player;
    A.sfx('cork');
    /* Shattered Bottle is a lob weapon: one thrown bottle per shot,
       plus one arc for each Projectile card. */
    const n = 1 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.12 + rand(-0.025, 0.025);
      const range = 360 * aoeM(G);
      this.lob(G, p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18,
        p.x + Math.cos(a) * range, p.y + Math.sin(a) * range,
        'bottle', 0.62, i, base);
    }
    Particles.sparks(p.x + Math.cos(p.aim) * 20, p.y + Math.sin(p.aim) * 20 - 4, '#7dffb8', 3, 200);
  },

  _whipSnap(G, def, base) {
    const p = G.player;
    const ao = aoeM(G);
    const WL = 396 * ao; // whip reach scales with AoE (★ buffed)
    p.whip = { t: 0.18, ang: p.aim };
    A.sfx('whoosh');
    const dx = Math.cos(p.aim), dy = Math.sin(p.aim);
    for (const e of G.enemies) {
      const rx = e.x - p.x, ry = e.y - p.y;
      const along = rx * dx + ry * dy;
      if (along < 0 || along > WL) continue;
      const perp = Math.abs(-rx * dy + ry * dx);
      if (perp < 33 * ao + e.r * 0.5) {
        E.damageEnemy(G, e, base, { src: 'whip', weapon: 8, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 1.1 });
        G.static = Math.min(9, G.static + 1);
        Particles.sparks(e.x, e.y, '#ffe9a0', 4, 260);
      }
    }
    // air-crack star at the tip
    Particles.sparks(p.x + dx * (WL - 10), p.y + dy * (WL - 10) - 6, '#fff', 5, 300);
  },

  _orbit(G, dt, base) {
    const p = G.player;
    const speed = 2.6 + Math.hypot(p.vx, p.vy) / 240 * 2.4;
    G.orb.ang += speed * dt;
    const n = 3 + (G.fanN || 0);
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (e.hp <= 0 || e.orbCd > 0) continue;
      for (let k = 0; k < n; k++) {
        const a = G.orb.ang + (k / n) * TAU;
        const tx = p.x + Math.cos(a) * 84, ty = p.y - 6 + Math.sin(a) * 84;
        if (dist2(e.x, e.y, tx, ty) < (e.r + 13) * (e.r + 13)) {
          e.orbCd = 0.42;
          E.damageEnemy(G, e, base, { src: 'tal', weapon: 2, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 0.7 });
          Particles.sparks(tx, ty, '#ffe9a0', 4, 200);
          break;
        }
      }
    }
  },

  /* ---------------- skills (LMB / RMB — aimed at the mouse cursor) ---------------- */
  _skillCdMul(G, wpn) {
    return Math.max(0, 1 - (G.stats.cdr || 0)) * (G.wsk ? G.wsk[wpn] : 1);
  },

  useS1(G) {
    const p = G.player, wpn = p.wpn, def = WEAPONS[wpn], cds = p.wcd[wpn];
    if (cds.s1 > 0 || p.dashT > 0 || p.launchT > 0 || p.whirlT > 0) return false;
    cds.s1 = def.s1.cd * this._skillCdMul(G, wpn);
    const sa = Math.atan2(G.mouseWY - p.y, G.mouseWX - p.x); // cursor angle
    if (wpn === 0) {
      p.dashT = 0.28; p.dashAng = sa; p.iframe = Math.max(p.iframe, 0.4);
      A.sfx('dash'); Particles.callout(p.x, p.y - 46, 'WHIZZ!', '#00e5ff');
    } else if (wpn === 1) {
      const tx = clamp(G.mouseWX, 40, 3560), ty = clamp(G.mouseWY, 40, 2660);
      this.lob(G, p.x, p.y - 14, tx, ty, 'curry', 0.75, 0, this.skillDmg(G, 1, WEAPONS[1].r1));
      A.sfx('siumai');
    } else if (wpn === 2) {
      const vr = 545 * aoeM(G); // ★ bigger Ghost Vortex
      G.vortex = { x: p.x, y: p.y, t: 1.5, r: vr };
      A.sfx('vortex'); Particles.callout(p.x, p.y - 46, '紙錢風暴!', '#ffc400');
      Particles.ring(p.x, p.y, '#ffd54a', vr, 10);
    } else if (wpn === 3) {
      p.launchT = 0.42; p.launchAng = sa; p.launchPow = 1550;
      A.sfx('pong'); G.cam.addShake(14); G.cam.addPunch(0.09); G.hitstop = Math.max(G.hitstop, 0.035);
      Particles.callout(p.x, p.y - 46, 'POW!', '#ffc400');
      Particles.ring(p.x, p.y, '#00e5ff', 160, 9);
      for (let i = 0; i < 10; i++) {
        const a = sa + Math.PI + rand(-1.1, 1.1);
        spawnProj({ kind: 'shrap', x: p.x, y: p.y - 6, vx: Math.cos(a) * rand(300, 620), vy: Math.sin(a) * rand(300, 620), dmg: this.skillDmg(G, 3, WEAPONS[3].r1), life: 0.8, bounce: 1, hostile: false, rot: rand(TAU), vrot: rand(-18, 18), r: 7, z: 0, vz: 0, g: 0, seed: rand(10), face: randi(0, 2), pierce: rollFractionalCount(G.stats.pierce || 0), hit: [] });
      }
    } else if (wpn === 4) { // Mom's Aim: 5 golden heat-seeking slippers
      const tops = G.enemies.filter(e => e.hp > 0).sort((a, b) => b.hp - a.hp).slice(0, 6);
      A.sfx('homingv');
      Particles.callout(p.x, p.y - 46, '妈妈指示!', '#ffd54a');
      for (let i = 0; i < 5; i++) {
        const tgt = tops[i % Math.max(1, tops.length)] || null;
        const a = sa + (i - 2) * 0.22;
        spawnProj({ kind: 'gold', x: p.x, y: p.y - 8, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, dmg: this.skillDmg(G, 4, WEAPONS[4].r1), life: 3.2, bounce: 0, hostile: false, rot: a, vrot: 12, r: 11, z: 0, vz: 0, g: 0, seed: rand(10), tgt, bounces: 3, hitCd: 0 });
      }
    } else if (wpn === 5) { // Chair-Toss Meteor
      const tx = clamp(G.mouseWX, 40, 3560), ty = clamp(G.mouseWY, 40, 2660);
      this.lob(G, p.x, p.y - 16, tx, ty, 'chair', 0.7, 0, this.skillDmg(G, 5, WEAPONS[5].r1));
      A.sfx('whoosh');
    } else if (wpn === 6) { // Butcher's Whirlwind Dash
      p.whirlT = 0.85; p.whirlAng = sa; p.spin = 0;
      p.iframe = Math.max(p.iframe, 0.3);
      A.sfx('whirl'); Particles.callout(p.x, p.y - 46, '旋風斬!', '#e53950');
    } else if (wpn === 7) { // Bottle Smash Nova + caltrop carpet
      A.sfx('nova'); G.cam.addShake(12); G.cam.addPunch(0.07);
      const nr = 218 * aoeM(G); // ★ bigger Bottle Nova
      /* signature FX object — additive core flash + ink-edged shockwave
         + radial glass spikes (drawn in drawFx), so the nova reads as a
         crafted glass explosion instead of stacked flat ring strokes */
      G.novaFx = { x: p.x, y: p.y, t: 0, life: 0.55, r: nr, seed: rand(10) };
      Particles.ring(p.x, p.y, '#3ddc84', nr, 10);
      Particles.ring(p.x, p.y, '#eafff2', nr * 0.65, 6);
      Particles.glass(p.x, p.y, 14);
      Particles.callout(p.x, p.y - 46, 'CRASH!', '#3ddc84');
      for (const e of G.enemies) {
        const d = dist(e.x, e.y, p.x, p.y);
        if (d < nr + e.r) {
          E.damageEnemy(G, e, this.skillDmg(G, 7, WEAPONS[7].r1), { src: 'nova', weapon: 7, ang: Math.atan2(e.y - p.y, e.x - p.x), kb: 1.8, heavy: true });
          e.armorBreak = true;
        }
      }
      if (G.caltrops.length > 11) G.caltrops.shift();
      G.caltrops.push({ x: p.x, y: p.y, r: 168 * aoeM(G), t: 6, seed: rand(10) });
    } else if (wpn === 8) { // Typhoon Dust Tornado
      G.tornado = { x: p.x + Math.cos(sa) * 120, y: p.y + Math.sin(sa) * 120, t: 6, cd: 0.5 };
      A.sfx('tornado'); Particles.callout(p.x, p.y - 46, '塵暴!', '#ff8ac2');
    }
    return true;
  },

  useS2(G) {
    const p = G.player, wpn = p.wpn, def = WEAPONS[wpn], cds = p.wcd[wpn];
    if (cds.s2 > 0 || p.parryT > 0) return false;
    cds.s2 = def.s2.cd * this._skillCdMul(G, wpn);
    const sa = Math.atan2(G.mouseWY - p.y, G.mouseWX - p.x); // cursor angle
    if (wpn === 0) {
      p.parryT = 1.2; p.parryUsed = false;
      A.sfx('parryup');
    } else if (wpn === 1) {
      G.stove = { x: p.x, y: p.y + 8, t: 8, cd: 0.2, beams: [] };
      A.sfx('clink'); Particles.callout(p.x, p.y - 46, '茶檔開爐!', '#ffc400');
      Particles.ring(p.x, p.y, '#ffc400', 90, 7);
    } else if (wpn === 2) {
      let best = null, bh = -1;
      for (const e of G.enemies) { const d = dist(e.x, e.y, p.x, p.y); if (d < 750 && e.hp > bh) { bh = e.hp; best = e; } }
      if (!best) best = { x: clamp(G.mouseWX, 60, 3540), y: clamp(G.mouseWY, 60, 2640) };
      const cx = clamp(best.x, 60, 3540), cy = clamp(best.y, 60, 2640);
      const cr = 192 * aoeM(G); // ★ bigger Bagua Cage
      G.cages.push({ x: cx, y: cy, r: cr, t: 5 });
      for (const e of G.enemies) if (dist(e.x, e.y, cx, cy) < cr) e.cagedT = 5;
      A.sfx('cage'); Particles.callout(cx, cy - 40, '八卦!', '#00e676');
      Particles.ring(cx, cy, '#00e676', cr, 9);
    } else if (wpn === 3) {
      G.wall = { x: p.x + Math.cos(sa) * 125, y: p.y + Math.sin(sa) * 125, da: sa + Math.PI / 2, len: 295, t: 6 }; // ★ longer Tile Wall
      A.sfx('wall'); Particles.callout(p.x, p.y - 46, '麻雀牆!', '#00e5ff');
    } else if (wpn === 4) { // Thunderous Slipper Stomp
      A.sfx('stomp'); G.cam.addShake(13); G.cam.addPunch(0.08);
      const sr = 268 * aoeM(G); // ★ bigger Slipper Stomp
      Particles.ring(p.x, p.y + 8, '#59b7ff', sr, 11);
      Particles.ring(p.x, p.y + 8, '#e8f6ff', sr * 0.66, 6);
      Particles.callout(p.x, p.y - 48, 'SLAP!', '#59b7ff');
      Particles.smoke(p.x, p.y + 12, 6);
      for (const e of G.enemies) {
        const d = dist(e.x, e.y, p.x, p.y);
        if (d < sr + e.r) {
          const a = Math.atan2(e.y - p.y, e.x - p.x);
          e.kx += Math.cos(a) * 560; e.ky += Math.sin(a) * 560;
          e.stunT = Math.max(e.stunT, 0.45);
          e.dazeT = Math.max(e.dazeT, 1.6);
        }
      }
      p.spdBoostT = 3;
    } else if (wpn === 5) { // Unbreakable Tea-Stall Sit-Down
      p.sitT = 1.5; p.bashCd = 0;
      p.hp = Math.min(p.maxHp, p.hp + 12);
      A.sfx('sit'); Particles.callout(p.x, p.y - 48, '坐館!', '#ff4d5e');
      Particles.ring(p.x, p.y + 6, '#ff4d5e', 80, 6);
      Particles.dnum(p.x, p.y - 30, '+12', '#00e676');
    } else if (wpn === 6) { // Cleaver Guillotine Execute
      p.launchT = 0.34; p.launchAng = sa; p.launchPow = 1050; p.guill = true;
      A.sfx('slice'); Particles.callout(p.x, p.y - 46, '斷頭斬!', '#e53950');
    } else if (wpn === 7) { // Molotov Fizz Overdrive
      /* ★ HARDENED DURATION STATE MACHINE — the old build only stored a
         raw timer with no clamping and no termination cue, so a hit-stop
         freeze frame or an interrupted re-trigger could leave the buff
         flag latched on. Duration is now clamped, max-tracked (for the
         HUD drain ring) and guaranteed to end with a fizz-down pop. */
      p.frenzyT = 4; p.frenzyMax = 4;
      const fx = p.x + Math.cos(sa) * 72, fy = p.y + Math.sin(sa) * 72;
      const cr = 98 * aoeM(G);
      A.sfx('frenzy'); Particles.callout(p.x, p.y - 76, '狂氣!', '#3ddc84'); // high anchor — clears the CRASH!/skill callouts
      Particles.ring(fx, fy, '#3ddc84', cr, 7);
      Particles.fizz(fx, fy, 9);
      Particles.steam(fx, fy, 3);
      for (const e of G.enemies) {
        if (e.hp <= 0 || dist(e.x, e.y, fx, fy) >= cr + e.r) continue;
        const ang = Math.atan2(e.y - fy, e.x - fx);
        E.damageEnemy(G, e, this.skillDmg(G, 7, 10 / WEAPONS[7].dmg), { src: 'frenzy', weapon: 7, ang, kb: 1.1 });
      }
    } else if (wpn === 8) { // Clean Sweep! Gale Step
      p.galeT = 0.3; p.galeAng = sa;
      A.sfx('gale');
      const gx = p.x - Math.cos(sa) * 70, gy = p.y - Math.sin(sa) * 70;
      const gr = 312 * aoeM(G); // ★ bigger Gale Step
      Particles.ring(gx, gy, '#ff8ac2', gr, 9);
      for (let i = 0; i < 10; i++) {
        const a = sa + Math.PI + rand(-0.9, 0.9);
        Particles.smoke(gx + Math.cos(a) * rand(40, 160), gy + Math.sin(a) * rand(40, 160), 1, 'rgba(255,190,225,0.5)');
      }
      for (const e of G.enemies) {
        if (dist(e.x, e.y, gx, gy) < gr + e.r) {
          const a = Math.atan2(e.y - gy, e.x - gx);
          e.kx += Math.cos(a) * 620; e.ky += Math.sin(a) * 620;
        }
      }
      for (const pr of projPool.active) {
        if (pr.alive && pr.hostile && dist2(pr.x, pr.y, gx, gy) < gr * gr) { pr.alive = false; Particles.sparks(pr.x, pr.y, '#ff8ac2', 3, 200); }
      }
    }
    return true;
  },

  guillotineSlam(G) {
    const p = G.player;
    A.sfx('guill'); G.cam.addShake(15); G.cam.addPunch(0.1); G.hitstop = Math.max(G.hitstop, 0.04);
    const gr = 232 * aoeM(G); // ★ bigger Guillotine slam
    Particles.ring(p.x, p.y, '#e53950', gr, 11);
    Particles.ring(p.x, p.y, '#ffd7dc', gr * 0.65, 6);
    Particles.callout(p.x, p.y - 50, 'K.O.!', '#e53950');
    let execs = 0;
    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < gr + e.r) {
        if (e.hp < e.maxHp * 0.25 && !e.boss) {
          execs++;
          e.hp = 0;
          G.kills++;
          Particles.confetti(e.x, e.y, 10);
          G.pickups.push({ kind: 'coin', x: e.x, y: e.y, vx: rand(-90, 90), vy: rand(-120, 20), seed: rand(10), t: 0, magnet: false, val: CFG.xp.guillCoinVal });
          p.hp = Math.min(p.maxHp, p.hp + 2);
          Particles.callout(e.x, e.y - e.r - 12, '處決!', '#e53950');
          A.sfx('execute');
        } else {
          E.damageEnemy(G, e, this.skillDmg(G, 6, WEAPONS[6].r2), { src: 'guill', weapon: 6, ang: Math.atan2(e.y - p.y, e.x - p.x), kb: 1.6, heavy: true });
        }
      }
    }
    let w = 0; for (let i = 0; i < G.enemies.length; i++) if (G.enemies[i].hp > 0) G.enemies[w++] = G.enemies[i];
    G.enemies.length = w;
  },

  /* slot = belt slot (0-3); the slot's weapon becomes Active in Hand */
  swap(G, slot) {
    const p = G.player;
    if (slot < 0 || slot >= G.belt.length || slot === p.slot) return false;
    p.slot = slot;
    p.wpn = G.belt[slot];
    A.sfx('swap');
    Particles.callout(p.x, p.y - 50, WEAPONS[p.wpn].name, WEAPONS[p.wpn].color);
    return true;
  },

  /* ---------------- dust tornado ---------------- */
  _tornado(G, dt) {
    const T = G.tornado;
    if (!T) return;
    const ao = aoeM(G);
    T.t -= dt; T.cd -= dt;
    if (T.t <= 0) { G.tornado = null; return; }
    let best = null, bd = 560 * 560;
    for (const e of G.enemies) { if (e.hp <= 0) continue; const d = dist2(e.x, e.y, T.x, T.y); if (d < bd) { bd = d; best = e; } }
    if (best) {
      const a = Math.atan2(best.y - T.y, best.x - T.x);
      T.x += Math.cos(a) * 95 * dt; T.y += Math.sin(a) * 95 * dt;
    }
    // vacuum small foes (★ wider pull radius)
    for (const e of G.enemies) {
      if (e.hp <= 0 || e.r > 26 || e.boss) continue;
      const d = dist(e.x, e.y, T.x, T.y);
      if (d < 335 * ao && d > 22) {
        const pull = 900 * (1 - d / (335 * ao));
        const a = Math.atan2(T.y - e.y, T.x - e.x);
        e.x += Math.cos(a) * pull * dt; e.y += Math.sin(a) * pull * dt;
      }
    }
    // clear hostile projectiles
    for (const pr of projPool.active) {
      if (pr.alive && pr.hostile && dist2(pr.x, pr.y, T.x, T.y) < (192 * ao) * (192 * ao)) {
        pr.alive = false;
        Particles.sparks(pr.x, pr.y, '#ffe9a0', 3, 180);
      }
    }
    // discharge static charge as chain lightning
    if (T.cd <= 0) {
      T.cd = 1.2;
      const chains = Math.min(8, 2 + G.static);
      let cx = T.x, cy = T.y - 34;
      const used = new Set();
      for (let k = 0; k < chains; k++) {
        let nb = null, nd = 280 * 280;
        for (const e of G.enemies) {
          if (e.hp <= 0 || used.has(e)) continue;
          const d = dist2(e.x, e.y, cx, cy);
          if (d < nd) { nd = d; nb = e; }
        }
        if (!nb) break;
        used.add(nb);
        G.zaps.push({ x1: cx, y1: cy, x2: nb.x, y2: nb.y - 8, t: 0.16, seed: rand(10) });
        E.damageEnemy(G, nb, this.skillDmg(G, 8, WEAPONS[8].r1), { src: 'zap', weapon: 8, ang: Math.atan2(nb.y - cy, nb.x - cx), kb: 0.3 });
        Particles.sparks(nb.x, nb.y - 8, '#9ff4ff', 4, 240);
        cx = nb.x; cy = nb.y - 8;
      }
      if (G.zaps.length) A.sfx('zap');
      G.static = 0;
    }
  },

  /* ---------------- projectiles ---------------- */
  updateProjectiles(G, dt) {
    const p = G.player;
    const wall = G.wall;
    for (const pr of projPool.active) {
      if (!pr.alive) continue;
      pr.t += dt;
      if (pr.hitCd > 0) pr.hitCd -= dt;
      if (pr.t >= pr.life) {
        if (pr.kind === 'siumai' || pr.kind === 'curry' || pr.kind === 'chair' || pr.kind === 'bottle') this._land(G, pr);
        else pr.alive = false;
        continue;
      }
      // lob arc
      if (pr.kind === 'curry' || pr.kind === 'siumai' || pr.kind === 'chair' || pr.kind === 'bottle') {
        pr.z += pr.vz * dt; pr.vz -= pr.g * dt;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        pr.rot += pr.vrot * dt;
        if (pr.kind === 'bottle') {
          for (const e of G.enemies) {
            if (e.hp > 0 && dist2(pr.x, pr.y, e.x, e.y) < (e.r + pr.r) * (e.r + pr.r)) {
              this._land(G, pr);
              break;
            }
          }
          if (!pr.alive) continue;
        }
        if (pr.z <= 0 && pr.t > 0.12) { this._land(G, pr); continue; }
        continue;
      }
      // boomerang slipper: fly out, curve home, pierce again on return
      if (pr.kind === 'slipper') {
        pr.rot += pr.vrot * dt;
        if (pr.t > 0.55) {
          if (!pr.cleared) { pr.cleared = true; pr.hit.length = 0; }
          const want = Math.atan2(p.y - pr.y, p.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const na = cur + clamp(angDiff(cur, want), -4.6 * dt, 4.6 * dt);
          const sp = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
          if (dist(pr.x, pr.y, p.x, p.y) < 30) { pr.alive = false; Particles.sparks(pr.x, pr.y, '#59b7ff', 3, 160); continue; }
        }
      }
      // golden mom's-aim homing with ricochets
      if (pr.kind === 'gold') {
        if (!pr.tgt || pr.tgt.hp <= 0) {
          let nb = null, nd = 520 * 520;
          for (const e of G.enemies) { if (e.hp <= 0) continue; const d = dist2(e.x, e.y, pr.x, pr.y); if (d < nd) { nd = d; nb = e; } }
          pr.tgt = nb;
        }
        if (pr.tgt) {
          const want = Math.atan2(pr.tgt.y - pr.y, pr.tgt.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const na = cur + clamp(angDiff(cur, want), -5.4 * dt, 5.4 * dt);
          const sp = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
        }
        pr.rot += pr.vrot * dt;
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.kind !== 'slipper' && pr.kind !== 'gold') pr.rot += pr.vrot * dt;
      // arena wall bounce
      if (pr.bounce > 0 && (pr.x < 14 || pr.x > 3586 || pr.y < 14 || pr.y > 2686)) {
        pr.bounce--;
        if (pr.x < 14 || pr.x > 3586) { pr.vx *= -1; pr.x = clamp(pr.x, 14, 3586); }
        if (pr.y < 14 || pr.y > 2686) { pr.vy *= -1; pr.y = clamp(pr.y, 14, 2686); }
        if (pr.kind === 'mahjong') { A.sfx('tilehit'); Particles.sparks(pr.x, pr.y, '#00e5ff', 3, 180); }
      }
      // mahjong tile wall conversion
      if (wall && pr.hostile) {
        const wx = Math.cos(wall.da), wy = Math.sin(wall.da);
        const rx = pr.x - wall.x, ry = pr.y - wall.y;
        const along = rx * wx + ry * wy;
        if (Math.abs(along) < wall.len / 2) {
          const perp = Math.abs(-rx * wy + ry * wx);
          if (perp < 16) {
            pr.alive = false;
            A.sfx('cardpick');
            Particles.callout(pr.x, pr.y - 18, '十三么!', '#00e5ff');
            for (let k = -1; k <= 1; k++) {
              const a = Math.atan2(pr.vy, pr.vx) + k * 0.5;
              spawnProj({ kind: 'homing', weapon: 3, x: pr.x, y: pr.y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, dmg: this.skillDmg(G, 3, 18 / WEAPONS[3].dmg), life: 1.6, bounce: 0, hostile: false, rot: a, vrot: 0, r: 7, z: 0, vz: 0, g: 0, seed: rand(10), pierce: rollFractionalCount(G.stats.pierce || 0), hit: [] });
            }
            continue;
          }
        }
      }
      // collisions
      if (pr.hostile) {
        if (pr.kind === 'siumai' && dist2(pr.x, pr.y, p.x, p.y - 6) < (14 + p.r) * (14 + p.r) && p.dashT <= 0 && p.iframe <= 0) {
          pr.alive = false; this._land(G, pr, true);
        }
      } else {
        for (const e of G.enemies) {
          if (e.hp <= 0) continue;
          // a piercing projectile only bites each foe once per flight
          if (pr.hit && pr.hit.indexOf(e) !== -1 && PIERCE_KINDS.has(pr.kind)) continue;
          const rr = e.r + pr.r;
          if (dist2(pr.x, pr.y, e.x, e.y) < rr * rr) {
            const ang = Math.atan2(e.y - pr.y, e.x - pr.x);
            if (pr.kind === 'waffle') {
              E.damageEnemy(G, e, pr.dmg, { src: 'waffle', weapon: 1, ang, kb: 0.8 });
              Particles.sparks(pr.x, pr.y, '#ffb300', 5, 220);
              Particles.syrup(G, pr.x, pr.y);
              A.sfx('splat');
            } else if (pr.kind === 'mahjong') {
              E.damageEnemy(G, e, pr.dmg, { src: 'mahjong', weapon: 3, ang, kb: 0.9 });
              A.sfx('tilehit');
              Particles.sparks(pr.x, pr.y, pr.face === 1 ? '#ff1744' : '#00e676', 5, 240);
            } else if (pr.kind === 'slipper') {
              if (pr.hit.includes(e)) continue;
              pr.hit.push(e);
              E.damageEnemy(G, e, pr.dmg, { src: 'slipper', weapon: 4, ang, kb: 1.2 });
              A.sfx('slap');
            } else if (pr.kind === 'gold') {
              if (pr.hitCd > 0) continue;
              pr.hitCd = 0.12;
              E.damageEnemy(G, e, pr.dmg, { src: 'gold', weapon: 4, ang, kb: 0.6 });
              e.dazeT = Math.max(e.dazeT, 2);
              Particles.sparks(pr.x, pr.y, '#ffd54a', 5, 240);
              A.sfx('slap');
              pr.bounces--;
              if (pr.bounces <= 0) { pr.alive = false; break; }
              let nb = null, nd = 430 * 430;
              for (const e2 of G.enemies) { if (e2 === e || e2.hp <= 0) continue; const d = dist2(e2.x, e2.y, pr.x, pr.y); if (d < nd) { nd = d; nb = e2; } }
              pr.tgt = nb;
              if (!nb) { pr.alive = false; break; }
              const a2 = Math.atan2(nb.y - pr.y, nb.x - pr.x);
              const sp = Math.hypot(pr.vx, pr.vy);
              pr.vx = Math.cos(a2) * sp; pr.vy = Math.sin(a2) * sp;
            } else if (pr.kind === 'shard') {
              E.damageEnemy(G, e, pr.dmg, { src: 'shard', ang, kb: 0.5, crit: pr.crit });
              Particles.sparks(pr.x, pr.y, '#7dffb8', 4, 220);
              if (pr.crit) Particles.callout(e.x, e.y - e.r - 12, 'CRACK!', '#3ddc84');
            } else { // homing / shrap
              E.damageEnemy(G, e, pr.dmg, { src: 'homing', weapon: 3, ang, kb: 0.6 });
              Particles.sparks(pr.x, pr.y, '#00e5ff', 4, 200);
            }
            // pierce bookkeeping: consumed unless a pierce stack carries it on
            if (consumeHit(pr, e)) pr.alive = false;
            break;
          }
        }
      }
    }
    projPool.sweep();
  },

  _land(G, pr, direct) {
    if (pr.kind === 'curry') {
      A.sfx('bomb'); G.cam.addShake(11); G.cam.addPunch(0.06);
      const ao = aoeM(G), cr = 238 * ao; // ★ bigger curry blast
      Particles.ring(pr.x, pr.y, '#ff6d1f', cr, 11);
      Particles.ring(pr.x, pr.y, '#ffc400', cr * 0.67, 7);
      Particles.smoke(pr.x, pr.y, 7, 'rgba(190,120,40,0.5)');
      Particles.steam(pr.x, pr.y, 4);
      Particles.callout(pr.x, pr.y - 30, 'BOOM!', '#ff6d1f');
      for (const e of G.enemies) {
        const d = dist(e.x, e.y, pr.x, pr.y);
        if (d < cr + e.r) {
          const fall = 1 - (d / (cr + e.r)) * 0.45;
          E.damageEnemy(G, e, pr.dmg * fall, { src: 'curry', weapon: 1, ang: Math.atan2(e.y - pr.y, e.x - pr.x), kb: 2.6, heavy: d < 90 * ao });
          e.burnT = 4;
        }
      }
      pr.alive = false;
    } else if (pr.kind === 'chair') {
      A.sfx('clang'); G.cam.addShake(10); G.cam.addPunch(0.06);
      const ao = aoeM(G), cr = 196 * ao; // ★ bigger chair meteor
      Particles.ring(pr.x, pr.y, '#e8e2d2', cr, 10);
      Particles.ring(pr.x, pr.y, '#ff4d5e', cr * 0.69, 6);
      Particles.smoke(pr.x, pr.y, 5);
      Particles.callout(pr.x, pr.y - 34, 'CLANG!', '#e8e2d2');
      for (const e of G.enemies) {
        const d = dist(e.x, e.y, pr.x, pr.y);
        if (d < cr + e.r) {
          E.damageEnemy(G, e, this.skillDmg(G, 5, WEAPONS[5].r1), { src: 'chair', weapon: 5, ang: Math.atan2(e.y - pr.y, e.x - pr.x), kb: 2.0, heavy: true });
          e.armorBreak = true;
          e.stunT = Math.max(e.stunT, 0.8);
        }
      }
      pr.alive = false;
    } else if (pr.kind === 'bottle') {
      A.sfx('shatter');
      const ao = aoeM(G), cr = 112 * ao;
      Particles.ring(pr.x, pr.y, '#3ddc84', cr, 8);
      Particles.glass(pr.x, pr.y, 16);
      Particles.fizz(pr.x, pr.y, 10);
      Particles.callout(pr.x, pr.y - 30, 'SHATTER!', '#3ddc84');
      for (const e of G.enemies) {
        if (e.hp <= 0) continue;
        const d = dist(e.x, e.y, pr.x, pr.y);
        if (d < cr + e.r) {
          const falloff = 1 - (d / (cr + e.r)) * 0.35;
          E.damageEnemy(G, e, pr.dmg * falloff, { src: 'bottle', weapon: 7, ang: Math.atan2(e.y - pr.y, e.x - pr.x), kb: 1.4, heavy: d < 55 * ao });
        }
      }
      pr.alive = false;
    } else { // siumai
      A.sfx('boom');
      Particles.ring(pr.x, pr.y, '#ffd54a', 95, 7);
      Particles.steam(pr.x, pr.y, 5);
      Particles.sparks(pr.x, pr.y, '#ffb300', 6, 240);
      const p = G.player;
      if (!direct && dist(p.x, p.y, pr.x, pr.y) < 95 + p.r && p.dashT <= 0 && p.iframe <= 0) G.hurt(16, true);
      pr.alive = false;
    }
  },

  /* ---------------- projectile drawing ---------------- */
  drawProjectiles(ctx, G) {
    const bounds = getViewBounds(G, 128);
    for (const pr of projPool.active) {
      if (!pr.alive) continue;
      const zz = (pr.kind === 'curry' || pr.kind === 'siumai' || pr.kind === 'chair' || pr.kind === 'bottle') ? pr.z : 0;
      if (!inView(pr.x, pr.y - zz, pr.r + 24, bounds)) continue;
      ctx.save();
      if (zz > 4) drawShadow(ctx, pr.x, pr.y + 4, pr.r * 0.9, 0.25);
      ctx.translate(pr.x, pr.y - zz);
      switch (pr.kind) {
        case 'waffle': {
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#f0a830';
          ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
          ctx.fillStyle = '#d18a1e';
          for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.7, 0, TAU); ctx.fill(); }
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath(); ctx.arc(-2.5, -3, 2, 0, TAU); ctx.fill();
          break;
        }
        case 'mahjong': {
          ctx.save(); ctx.rotate(pr.rot);
          ctx.globalAlpha = 0.4;
          ctx.strokeStyle = pr.face === 1 ? '#ff1744' : '#00e676'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-6, 0); ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#f7f3e8';
          ctx.beginPath(); ctx.roundRect(-8, -10, 16, 20, 3.5); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.fillStyle = pr.face === 1 ? '#ff1744' : pr.face === 0 ? '#00a651' : '#2c6bdc';
          if (pr.face === 0) { ctx.font = '700 12px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('發', 0, 1); }
          else if (pr.face === 1) { ctx.font = '700 12px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('中', 0, 1); }
          else { ctx.strokeStyle = '#2c6bdc'; ctx.lineWidth = 2; ctx.strokeRect(-4.5, -6.5, 9, 13); }
          ctx.restore();
          break;
        }
        case 'slipper': case 'gold': {
          const gold = pr.kind === 'gold';
          if (gold) { ctx.save(); ctx.shadowColor = '#ffd54a'; ctx.shadowBlur = 14; }
          else { // motion trail
            ctx.save(); ctx.rotate(Math.atan2(pr.vy, pr.vx));
            ctx.globalAlpha = 0.45; ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-8, 0); ctx.stroke();
            ctx.restore();
          }
          ctx.rotate(pr.rot);
          // rubber sandal sole
          ctx.fillStyle = gold ? '#ffd54a' : '#f4f7fb';
          ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.fillStyle = gold ? '#e0a800' : '#3f7fd8';
          ctx.beginPath(); ctx.ellipse(0, 1, 10, 5, 0, 0, TAU); ctx.fill();
          // strap
          ctx.strokeStyle = gold ? '#b8860b' : '#2c6bdc'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-5, -1); ctx.quadraticCurveTo(0, -6, 5, -1); ctx.stroke();
          if (gold) ctx.restore();
          break;
        }
        case 'bottle': {
          ctx.rotate(pr.rot);
          ctx.save();
          ctx.shadowColor = '#3ddc84'; ctx.shadowBlur = 8;
          ctx.fillStyle = '#82efad';
          ctx.beginPath(); ctx.roundRect(-7, -13, 14, 26, 5); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#dfffec';
          ctx.beginPath(); ctx.roundRect(-4.5, -17, 9, 5, 2); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
          break;
        }
        case 'chair': {
          ctx.rotate(pr.rot);
          ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-9, 2); ctx.lineTo(-13, 12); ctx.moveTo(9, 2); ctx.lineTo(13, 12);
          ctx.moveTo(-9, 2); ctx.lineTo(13, 12); ctx.moveTo(9, 2); ctx.lineTo(-13, 12);
          ctx.stroke();
          ctx.fillStyle = '#e8232f';
          ctx.beginPath(); ctx.roundRect(-12, -4, 24, 8, 4); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath(); ctx.roundRect(-9, -3, 8, 3, 2); ctx.fill();
          break;
        }
        case 'shard': {
          ctx.rotate(pr.rot);
          ctx.save();
          if (pr.crit) { ctx.shadowColor = '#7dffb8'; ctx.shadowBlur = 8; }
          ctx.fillStyle = pr.crit ? '#b8ffd9' : '#3ddc84';
          ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -3.4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 3.4); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(18,13,29,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.restore();
          break;
        }
        case 'curry': {
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#8a4d16';
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#c9762a';
          ctx.beginPath(); ctx.arc(-3, -3, 8, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffdd99';
          ctx.beginPath(); ctx.arc(-5, -5, 3, 0, TAU); ctx.fill();
          break;
        }
        case 'siumai': {
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#e8c077';
          ctx.beginPath(); ctx.roundRect(-7, -6, 14, 12, [2, 2, 5, 5]); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.fillStyle = '#ff8a3c';
          ctx.beginPath(); ctx.arc(0, -6, 5, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#c62828';
          ctx.beginPath(); ctx.arc(0, -8, 1.8, 0, TAU); ctx.fill();
          break;
        }
        case 'homing': {
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          ctx.save();
          ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 12;
          ctx.fillStyle = '#eaffff';
          ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -5); ctx.lineTo(-4, 0); ctx.lineTo(-7, 5); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
          break;
        }
        case 'shrap': {
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#f7f3e8';
          ctx.beginPath(); ctx.roundRect(-5, -6, 10, 12, 2.5); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = pr.face === 1 ? '#ff1744' : '#00a651';
          ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
          break;
        }
      }
      ctx.restore();
    }
  },

  /* ---------------- skill field FX ---------------- */
  drawFx(ctx, G, t) {
    // ---- Bottle Nova signature flash (ground layer, under entities) ----
    if (G.novaFx) {
      const nf = G.novaFx, k = clamp(nf.t / nf.life, 0, 1);
      const ease = 1 - Math.pow(1 - k, 2.4);          // fast out, soft settle
      const rr = nf.r * (0.18 + 0.82 * ease);
      const a1 = 1 - k;
      ctx.save(); ctx.translate(nf.x, nf.y);
      // 1) additive core flash — white-hot centre fading to green
      ctx.globalCompositeOperation = 'lighter';
      const g1 = ctx.createRadialGradient(0, 0, rr * 0.04, 0, 0, rr);
      g1.addColorStop(0, `rgba(234,255,242,${0.9 * a1})`);
      g1.addColorStop(0.34, `rgba(61,220,132,${0.55 * a1})`);
      g1.addColorStop(0.75, `rgba(61,220,132,${0.18 * a1})`);
      g1.addColorStop(1, 'rgba(61,220,132,0)');
      ctx.fillStyle = g1;
      ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.78, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // 2) radial glass spikes — jagged shards racing the shockwave
      ctx.globalAlpha = a1 * 0.9;
      ctx.strokeStyle = '#7dffb8'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + nf.seed;
        const jit = 0.72 + 0.28 * Math.sin(i * 3.7 + nf.seed * 5);
        const r0 = rr * 0.5 * jit, r1 = rr * (0.86 + 0.1 * jit);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.78);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.78);
        ctx.stroke();
      }
      // 3) ink-edged double shockwave — cartoon outline + bright inner lip
      ctx.globalAlpha = a1;
      ctx.strokeStyle = INK; ctx.lineWidth = 3 + 6.5 * (1 - k);
      ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.78, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#eafff2'; ctx.lineWidth = 1.2 + 3 * (1 - k);
      ctx.beginPath(); ctx.ellipse(0, 0, rr * 0.985, rr * 0.77, 0, 0, TAU); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // vortex
    if (G.vortex) {
      const v = G.vortex, k = Math.min(1, v.t / 0.3);
      ctx.save(); ctx.translate(v.x, v.y);
      ctx.globalAlpha = 0.85 * k;
      const gr = ctx.createRadialGradient(0, 0, 20, 0, 0, v.r);
      gr.addColorStop(0, 'rgba(255,213,74,0.4)'); gr.addColorStop(1, 'rgba(255,213,74,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.ellipse(0, 0, v.r, v.r * 0.75, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const a0 = t * 5 + i * TAU / 5;
        ctx.globalAlpha = 0.7 * k;
        ctx.beginPath(); ctx.ellipse(0, 0, v.r * (0.35 + i * 0.14), v.r * 0.7 * (0.35 + i * 0.14), 0, a0, a0 + 2.1); ctx.stroke();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // caltrop glass carpet
    for (const cd of G.caltrops) {
      const k = Math.min(1, cd.t / 0.5) * Math.min(1, (5 - cd.t) * 4);
      ctx.save(); ctx.translate(cd.x, cd.y); ctx.globalAlpha = 0.85 * k;
      for (let i = 0; i < 14; i++) {
        const a = i * 2.399 + cd.seed;
        const rr = (0.25 + 0.72 * ((i * 37 % 100) / 100)) * cd.r;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.7;
        const tw = 0.5 + 0.5 * Math.sin(t * 9 + i * 1.7);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = `rgba(125,255,184,${0.4 + tw * 0.6})`;
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(3.4, 3); ctx.lineTo(-3.4, 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(18,13,29,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // chain lightning zaps
    for (const z of G.zaps) {
      const k = z.poison ? clamp(z.t / 0.28, 0, 1) : z.t / 0.16;
      ctx.save(); ctx.globalAlpha = k;
      ctx.strokeStyle = z.poison ? '#78ff55' : '#9ff4ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.shadowColor = z.poison ? '#78ff55' : '#00e5ff'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(z.x1, z.y1);
      const mx = (z.x1 + z.x2) / 2 + Math.sin(z.seed * 9) * 14, my = (z.y1 + z.y2) / 2 + Math.cos(z.seed * 7) * 14;
      ctx.lineTo(mx, my); ctx.lineTo(z.x2, z.y2);
      ctx.stroke();
      ctx.restore();
    }
    // dust tornado
    if (G.tornado) {
      const T = G.tornado, k = Math.min(1, T.t / 0.4);
      ctx.save(); ctx.translate(T.x, T.y); ctx.globalAlpha = 0.9 * k;
      for (let i = 0; i < 5; i++) {
        const yy = -i * 16;
        const rw = 14 + i * 9;
        const wob = Math.sin(t * 7 + i * 1.4) * 5;
        ctx.strokeStyle = i % 2 ? 'rgba(232,214,180,0.8)' : 'rgba(200,180,140,0.7)';
        ctx.lineWidth = 5 - i * 0.5;
        ctx.beginPath(); ctx.ellipse(wob, yy, rw, rw * 0.42, 0, t * 6 + i, t * 6 + i + 4.6); ctx.stroke();
      }
      // debris
      for (let i = 0; i < 5; i++) {
        const a = t * 5 + i * 1.26;
        ctx.fillStyle = i % 2 ? '#c9a06a' : '#8fae62';
        ctx.save(); ctx.translate(Math.cos(a) * 26, -20 - (i % 3) * 18 + Math.sin(a) * 8); ctx.rotate(a * 2);
        ctx.fillRect(-3, -2, 6, 4);
        ctx.restore();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // frenzy aura + remaining-duration drain ring (Fizz Overdrive)
    const p = G.player;
    if (p.frenzyT > 0) {
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 16);
      ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 6, 26, 12, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = t * 9 + i * 2.1;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 10 - 8); ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 15 - 8); ctx.stroke();
      }
      // drain ring — the buff visibly empties as the fizz runs out
      const fq = clamp(p.frenzyT / (p.frenzyMax || 4), 0, 1);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#b8ffd9'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 36, -Math.PI / 2, -Math.PI / 2 + fq * TAU); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // cages (bagua)
    for (const c of G.cages) {
      const k = Math.min(1, c.t / 0.4) * Math.min(1, (5 - c.t) * 5);
      ctx.save(); ctx.translate(c.x, c.y);
      ctx.globalAlpha = 0.9 * k;
      ctx.rotate(t * 0.8);
      ctx.strokeStyle = '#00e676'; ctx.lineWidth = 4;
      ctx.shadowColor = '#00e676'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.ellipse(0, 0, c.r, c.r * 0.82, 0, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        ctx.save(); ctx.translate(Math.cos(a) * c.r * 0.86, Math.sin(a) * c.r * 0.7); ctx.rotate(a + Math.PI / 2);
        for (let j = -1; j <= 1; j++) {
          const broken = ((i * 7 + j * 3) % 3) === 0;
          ctx.beginPath();
          if (broken) { ctx.moveTo(-9, j * 5); ctx.lineTo(-2, j * 5); ctx.moveTo(2, j * 5); ctx.lineTo(9, j * 5); }
          else { ctx.moveTo(-9, j * 5); ctx.lineTo(9, j * 5); }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // mahjong wall
    if (G.wall) {
      const wl = G.wall, k = Math.min(1, wl.t / 0.5);
      ctx.save(); ctx.translate(wl.x, wl.y); ctx.rotate(wl.da);
      ctx.globalAlpha = 0.95 * k;
      const nT = 6;
      for (let i = 0; i < nT; i++) {
        const xx = (i / (nT - 1) - 0.5) * wl.len;
        const bob = Math.sin(t * 4 + i) * 4;
        ctx.save(); ctx.translate(xx, bob); ctx.rotate(Math.sin(t * 2.4 + i * 1.3) * 0.25);
        ctx.fillStyle = '#f7f3e8';
        ctx.beginPath(); ctx.roundRect(-13, -18, 26, 36, 5); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
        ctx.save(); ctx.shadowColor = '#ffc400'; ctx.shadowBlur = 10;
        ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 2.2;
        ctx.strokeRect(-9, -13, 18, 26);
        ctx.restore();
        ctx.fillStyle = i % 2 ? '#ff1744' : '#00a651';
        ctx.font = '700 13px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(i % 2 ? '中' : '發', 0, 1);
        ctx.restore();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // stove turret
    if (G.stove) {
      const s = G.stove;
      ctx.save(); ctx.translate(s.x, s.y);
      drawShadow(ctx, 0, 12, 18, 0.32);
      for (const bm of s.beams) {
        ctx.save(); ctx.rotate(bm.ang);
        const bk = bm.t / 0.16;
        ctx.globalAlpha = bk;
        ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 6 * bk + 2; ctx.lineCap = 'round';
        ctx.shadowColor = '#ffdf9e'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(380, -10); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#3d4356';
      ctx.beginPath(); ctx.roundRect(-16, -2, 32, 14, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.fillStyle = '#ff1744';
      ctx.beginPath(); ctx.roundRect(-16, 4, 32, 4, 2); ctx.fill();
      const fl = 3 + Math.sin(t * 16) * 1.6;
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath(); ctx.ellipse(0, -2, 8, fl, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath(); ctx.roundRect(-11, -18, 22, 16, 5); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath(); ctx.ellipse(0, -18, 10, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(17, -17); ctx.lineTo(17, -12); ctx.closePath();
      ctx.fillStyle = '#e8e2d2'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      const bb = (t * 2 + s.x) % 1;
      ctx.beginPath(); ctx.arc(-3, -20 - bb * 5, 2 * (1 - bb) + 0.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // orbiting talismans + coins (fan — spins whenever a Charm Fan is equipped)
    if (G.belt.indexOf(2) !== -1) {
      const n = 3 + (G.fanN || 0);
      for (let k = 0; k < n; k++) {
        const a = G.orb.ang + (k / n) * TAU;
        const tx = p.x + Math.cos(a) * 84, ty = p.y - 6 + Math.sin(a) * 84;
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(a + Math.PI / 2);
        if (k % 2 === 0) {
          ctx.fillStyle = '#ffd54a';
          ctx.beginPath(); ctx.roundRect(-7, -12, 14, 24, 2); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.strokeStyle = '#c62828'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-3, -7); ctx.lineTo(3, -7); ctx.moveTo(0, -7); ctx.lineTo(0, 2); ctx.moveTo(-3, 2); ctx.lineTo(3, 6); ctx.stroke();
          ctx.fillStyle = '#c62828';
          ctx.beginPath(); ctx.arc(0, 8, 2.4, 0, TAU); ctx.fill();
        } else {
          ctx.fillStyle = '#00e676';
          ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.fillStyle = '#1b1530';
          ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
        }
        ctx.restore();
      }
    }
  },

  /* ---------------- held weapon + swing arcs + belt orbit ---------------- */
  drawHeld(ctx, G, p, t) {
    const wpn = p.wpn;
    // swing arc
    if (p.swing && p.swing.t > 0) {
      const sw = p.swing, k = 1 - sw.t / sw.dur;
      const a0 = sw.ang - sw.sweep * 0.5 * sw.dir + sw.sweep * k * sw.dir;
      ctx.save(); ctx.translate(p.x, p.y - 6);
      const grd = ctx.createRadialGradient(0, 0, sw.r * 0.3, 0, 0, sw.r);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.72, sw.c1 + '4d');
      grd.addColorStop(1, sw.c2 + '80');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, sw.r, Math.min(a0, a0 - sw.sweep * 0.35 * sw.dir), Math.max(a0, a0 - sw.sweep * 0.35 * sw.dir));
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.rotate(a0);
      ctx.strokeStyle = sw.c1; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.shadowColor = sw.c1; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(sw.r * 0.3, 0); ctx.lineTo(sw.r * 0.96, 0); ctx.stroke();
      ctx.strokeStyle = sw.c2; ctx.lineWidth = 2.4; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(sw.r * 0.33, 0); ctx.lineTo(sw.r * 0.94, 0); ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
    // feather-duster whip snap
    if (p.whip && p.whip.t > 0) {
      const w = p.whip, k = 1 - w.t / 0.18;
      const WL = 396 * aoeM(G); // match the buffed whip reach
      ctx.save(); ctx.translate(p.x, p.y - 6); ctx.rotate(w.ang);
      ctx.globalAlpha = 1 - k * 0.5;
      ctx.strokeStyle = '#ff8ac2'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      const sag = Math.sin(k * Math.PI) * 46;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(WL * 0.52, sag, WL * (0.6 + k * 0.4), sag * 0.4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(12, -2);
      ctx.quadraticCurveTo(WL * 0.52, sag - 3, WL * 0.99 * (0.6 + k * 0.4), sag * 0.4 - 2);
      ctx.stroke();
      // air-crack star at tip
      const tx = WL * (0.6 + k * 0.4), ty = sag * 0.4;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + k * 3;
        ctx.beginPath(); ctx.moveTo(tx + Math.cos(a) * 4, ty + Math.sin(a) * 4); ctx.lineTo(tx + Math.cos(a) * 13, ty + Math.sin(a) * 13); ctx.stroke();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // holstered belt weapons floating/orbiting around the player (2D cartoon)
    const n = G.belt.length;
    for (let s = 0; s < n; s++) {
      if (s === p.slot) continue;
      const a = t * 1.5 + s * (TAU / Math.max(1, n)) + 1.2;
      const rr = 46 + (s % 2) * 9;
      const ox = p.x + Math.cos(a) * rr;
      const oy = p.y - 12 + Math.sin(a) * rr * 0.5 + Math.sin(t * 3.1 + s * 2.2) * 3;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.globalAlpha = 0.92;
      drawShadow(ctx, 0, 16, 9, 0.22);
      ctx.rotate(Math.sin(t * 2.2 + s * 1.7) * 0.3 - 0.5);
      ctx.scale(0.52, 0.52);
      ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      this._wpnShape(ctx, G.belt[s], t);
      ctx.restore();
    }
    // ACTIVE weapon in hand — neon glow halo
    const spin = p.whirlT > 0 ? p.spin : 0;
    const hx = p.x + Math.cos(p.aim + 0.9 - spin) * 17, hy = p.y - 4 + Math.sin(p.aim + 0.9 - spin) * 10;
    ctx.save();
    ctx.translate(hx, hy);
    const wcol = WEAPONS[p.wpn].color;
    ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t * 5);
    ctx.fillStyle = wcol;
    ctx.shadowColor = wcol; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(5, 0, 15, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(p.aim - spin);
    ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    this._wpnShape(ctx, p.wpn, t);
    ctx.restore();
  },

  /* ---------------- per-weapon vector shape at origin (facing +x) ---------------- */
  _wpnShape(ctx, wpn, t) {
    if (wpn === 0) {
      ctx.fillStyle = '#3a3050';
      ctx.beginPath(); ctx.roundRect(-4, -3, 10, 7, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.save();
      ctx.shadowColor = '#ff2a85'; ctx.shadowBlur = 9;
      ctx.fillStyle = '#ffd7ea';
      ctx.beginPath(); ctx.roundRect(4, -6, 22, 12, [2, 7, 7, 2]); ctx.fill();
      ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.restore();
    } else if (wpn === 1) {
      ctx.fillStyle = '#8d5524';
      ctx.beginPath(); ctx.roundRect(-3, -7, 20, 14, 5); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#f0a830';
      ctx.beginPath(); ctx.arc(17, -3, 5, 0, TAU); ctx.arc(17, 4, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    } else if (wpn === 2) {
      ctx.fillStyle = '#e8b877';
      ctx.beginPath(); ctx.moveTo(0, 4);
      ctx.arc(0, 4, 15, -2.4, -0.7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(9, -8); ctx.moveTo(0, 4); ctx.lineTo(13, -3); ctx.stroke();
    } else if (wpn === 3) {
      ctx.fillStyle = '#2c6bdc';
      ctx.beginPath(); ctx.roundRect(-4, -6, 18, 12, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#f7f3e8';
      ctx.beginPath(); ctx.roundRect(12, -5, 8, 10, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00a651';
      ctx.beginPath(); ctx.arc(16, 0, 2, 0, TAU); ctx.fill();
    } else if (wpn === 4) {
      // blue-white slipper
      ctx.fillStyle = '#f4f7fb';
      ctx.beginPath(); ctx.ellipse(6, 0, 11, 6.5, 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#3f7fd8';
      ctx.beginPath(); ctx.ellipse(6, 1, 8, 4, 0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2c6bdc'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(2, -1); ctx.quadraticCurveTo(6, -5, 10, -1); ctx.stroke();
    } else if (wpn === 5) {
      // folded stool
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(12, 8); ctx.moveTo(12, -6); ctx.lineTo(2, 8); ctx.stroke();
      ctx.fillStyle = '#e8232f';
      ctx.beginPath(); ctx.roundRect(-1, -10, 16, 6, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    } else if (wpn === 6) {
      // old ox butcher cleaver
      ctx.fillStyle = '#8d5524';
      ctx.beginPath(); ctx.roundRect(-6, -2.5, 11, 6, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath(); ctx.roundRect(4, -9, 20, 16, [2, 6, 6, 2]); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(7, 4); ctx.lineTo(20, 4.5); ctx.stroke();
    } else if (wpn === 7) {
      // green glass bottle
      ctx.fillStyle = '#2e9e5b';
      ctx.beginPath(); ctx.roundRect(-4, -5, 16, 10, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#2e9e5b';
      ctx.beginPath(); ctx.roundRect(11, -3, 7, 6, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.roundRect(-1, -3, 8, 2.4, 1.2); ctx.fill();
    } else if (wpn === 8) {
      // feather duster
      ctx.strokeStyle = '#b07a3c'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(8, -2); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(8, -2); ctx.stroke();
      const cols = ['#ff8ac2', '#ffd54a', '#7dffb8', '#9fd8ff'];
      for (let i = 0; i < 6; i++) {
        const a = -0.2 + i * 0.32 + Math.sin(t * 8 + i) * 0.1;
        ctx.fillStyle = cols[i % 4];
        ctx.save(); ctx.translate(10 + Math.cos(a) * 8, -3 + Math.sin(a) * 8); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(5, 0, 7, 2.6, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  },
};

W.projPool = projPool;
export default W;
