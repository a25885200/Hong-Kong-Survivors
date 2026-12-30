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

   PRIMARY-ATTACK CHOREOGRAPHY BANK
   --------------------------------
   Every melee primary owns its own animation object in G.primaryFx
   (kind / t / life / impact / dir / seed), updated + drawn by name.
   Damage lands on the FX's impact frame (not the fire frame), so the
   hitbox resolves exactly when the smear crosses the target:

     cleaver — neon tube swipe: pull-back anticipation, dual-colour
               ribbon trail, MTR step-in lunge
     stool   — unfold + overhead slam: legs fold on the raise, snap
               open on impact, dust + ink floor-cracks + screen shake
     oxc     — butcher whirl: raised blade hold, then a committed 1.5-turn
              spin — ring smear + ghost blades, meat flung every direction
     duster  — feather whip snap: layered S-curve lash, fluttering
               plumage shed along the line, wind-streak crack tip

   The old shared p.swing fan-arc and single p.whip curve are gone —
   drawHeld dispatches per kind, and the held weapon's hand pose is
   driven by the same FX state (wind-up pull / raise / thrust).

    FRAME-ACCURATE ACTIVE WINDOWS (see SHARED WEAPON TRANSFORMS)
    ------------------------------------------------------------
    Renderer AND collision read the same pose functions:
      · SWEEP kinds (cleaver / ox spin) resolve the angular band the blade
        crosses EACH active frame — damage lands on the frame the visible
        tube passes through a foe, once per foe per swing (f.hit set).
      · IMPACT kinds (stool / duster) resolve on the exact visual contact
        frame — the stool's ground touchdown (circle at the landing pose)
        or the whip's full-extension snap (line at the rendered reach).
      · Bottle Nova damages on an EXPANDING wavefront (_novaRadius shared
        with the draw pass), so the blast pops foes radiating outward.
    F3 draws every live collider for alignment verification.
   ============================================================ */
import { TAU, clamp, rand, randi, pick, dist, dist2, angDiff, rollFractionalCount, Pool, enemyCandidates, getViewBounds, inView } from './engine.js';
import { CFG } from './config.js';
import { Particles } from './particles.js';
import E from './enemies.js';
import A from './audio.js';
import { drawShadow } from './renderer.js';

const INK = '#120d1d';

/* AoE multiplier — every sweep, blast and field radius scales with the
   "Big Area Gang" card stack. */
/* The stat pool can run NEGATIVE (debuff / debt cards), so the radius is
   floored at 0: a debuffed swing gets tighter but never inverts into
   mirrored geometry. Exported so main.js melee (bash / dash sweep /
   whirlwind) scales through the same guard. */
export const aoeM = G => Math.max(0, (G.stats && typeof G.stats.aoe === 'number' ? G.stats.aoe : 1));
const primaryAoeM = (G, wpn) => aoeM(G) * (CFG.meleeWeapons.includes(wpn) ? CFG.aoe.meleeBase : 1);

/* ---------------- projectile-family scaling ----------------
   Heavy Caliber 巨型彈頭 stacks a SIZE multiplier; High Velocity
   超音速彈道 stacks a SPEED multiplier. Both are read ONCE at spawn:
   size scales the collision radius pr.r AND is stamped as pr.sizeMul so
   the draw pass scales the sprite 1:1 with the hitbox — a bigger round
   is never a smaller target. Speed scales launch velocity; lobs divide
   their flight duration instead so RANGE stays constant while the round
   flies hotter. Enemy-thrown props keep base geometry. */
const projSizeMul = G => Math.max(0.2, 1 + ((G.stats && G.stats.projSize) || 0));
const projSpeedMul = G => Math.max(0.2, 1 + ((G.stats && G.stats.projSpeed) || 0));

/* Projectile kinds that pass through foes with per-foam bookkeeping.
   'slipper' is the boomerang exception: it carries infinite pierce so the
   return leg can re-arm via its per-pass hit set (`pr.hit` is cleared once
   the slipper starts curving home), letting it slap a foe once per pass. */
const PIERCE_KINDS = new Set(['waffle', 'mahjong', 'slipper', 'shard', 'homing', 'shrap']);

/* Pierce bookkeeping at a collision — returns true when the projectile is
   CONSUMED on this hit, false when a pierce stack carries it onward.
   Uses a Set for O(1) duplicate checks on high-pierce weapons. */
function consumeHit(pr, e) {
  if (!PIERCE_KINDS.has(pr.kind)) return true;
  if ((pr.pierce || 0) <= 0) return true;
  if (!pr.hit) pr.hit = new Set();
  if (pr.hit.has(e)) return true; // already pierced this foe
  pr.hit.add(e);
  pr.pierce--;
  return false;
}

/* Hostile barrage kinds that bite the player on CONTACT through the
   generic channel below — Super Boss volleys (AK tracers, typhoon
   wind-blades, crescent blade waves, runaway carts). Lob-family kinds
   (siumai / prop / tag) and grenades resolve through _land / fuse
   bursts instead, so a contact round never double-dips. */
const HOSTILE_KINDS = new Set(['akround', 'windblade', 'crescent', 'cart']);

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
    G.primaryFx = []; // per-weapon melee animation objects (kind/t/life/impact/dir/seed)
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
    /* stats.dmg floors at 0: a fully-debuffed weapon whiffs instead of
       dealing negative damage that heals every foe it touches. */
    return (WEAPONS[i].dmg + (G.wbase[i] || 0)) * G.wlv[i] * Math.max(0, G.stats.dmg);
  },

  skillDmg(G, i, ratio) {
    return this.pool(G, i) * ratio * (G.wsm ? (G.wsm[i] || 1) : 1);
  },

  /* sm = projectile size multiplier (Heavy Caliber) — scales the collision
     radius and stamps pr.sizeMul for the 1:1 draw pass. Velocity scaling is
     the caller's job: lobs shorten `dur` so range stays constant. */
  lob(G, sx, sy, tx, ty, kind, dur, idx = 0, dmg = 0, sm = 1) {
    return spawnProj({
      kind, x: sx, y: sy, vx: (tx - sx) / dur, vy: (ty - sy) / dur,
      z: 0, vz: 650 * dur, g: 1300, dmg: dmg || (kind === 'curry' ? 60 : 16),
      life: dur + 0.4, bounce: 0, hostile: kind === 'siumai',
      rot: rand(TAU), vrot: rand(-8, 8), seed: rand(10) + idx, sizeMul: sm,
      r: (kind === 'curry' ? 13 : (kind === 'chair' ? 16 : (kind === 'bottle' ? 13 : 8))) * sm,
    });
  },

  /* ---------------- per-frame update ---------------- */
  update(G, dt) {
    const p = G.player;
    this._updatePrimaryFx(G, dt);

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
        for (const e of enemyCandidates(G, p.x, p.y, 320)) if (e.hp > 0 && e.bleedT > 0 && dist2(e.x, e.y, p.x, p.y) < 320 * 320) nb++;
        rateMul *= 1 + Math.min(0.5, nb * 0.05);
      }

      if (def.fire > 0 && cds.fire <= 0) {
        /* rateMul ≤ 0 (debuff / debt) must not collapse the cooldown to
           zero or below — floor the effective rate so a fully-debuffed
           weapon fires 20× slower instead of every single frame. */
        cds.fire = def.fire / Math.max(0.05, rateMul);
        if (wpn === 0) this._neonCleaverSwing(G, this.pool(G, wpn));
        else if (wpn === 1) this._waffleShot(G, def, this.pool(G, wpn));
        else if (wpn === 3) this._mahjongShot(G, def, this.pool(G, wpn));
        else if (wpn === 4) this._slipshot(G, def, this.pool(G, wpn));
        else if (wpn === 5) this._stoolSlam(G, this.pool(G, wpn));
        else if (wpn === 6) this._oxSpin(G, this.pool(G, wpn));
        else if (wpn === 7) this._bottleJab(G, this.pool(G, wpn));
        else if (wpn === 8) this._featherSnap(G, def, this.pool(G, wpn));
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
        for (const e of enemyCandidates(G, G.stove.x, G.stove.y, bd)) { const d = dist(e.x, e.y, G.stove.x, G.stove.y); if (d < bd) { bd = d; best = e; } }
        if (best) {
          G.stove.cd = 0.5;
          const ang = Math.atan2(best.y - G.stove.y, best.x - G.stove.x);
          // beam renders to the TARGET's distance — no invisible hits past the drawn barrel
          G.stove.beams.push({ ang, t: 0.16, len: Math.min(bd, 505) });
          E.damageEnemy(G, best, this.skillDmg(G, 1, WEAPONS[1].r2), { src: 'stove', weapon: 1, ang: ang + Math.PI, kb: 0.4 });
          const sp = 76 * aoeM(G); // ★ wider splash
          for (const e2 of enemyCandidates(G, best.x, best.y, sp)) if (e2 !== best && dist2(e2.x, e2.y, best.x, best.y) < sp * sp) E.damageEnemy(G, e2, this.skillDmg(G, 1, 8 / 9), { src: 'stove', weapon: 1, ang: Math.atan2(best.y - e2.y, best.x - e2.x), kb: 0.3 });
          /* "More Spirits" summon stacks: the turret snipes extra foes */
          let ex = rollFractionalCount(G.stats.summons || 0);
          while (ex-- > 0) {
            let nb = null, nd = 505 * 505;
            for (const e of enemyCandidates(G, G.stove.x, G.stove.y, 505)) {
              if (e === best || e.hp <= 0) continue;
              const d2 = dist2(e.x, e.y, G.stove.x, G.stove.y);
              if (d2 < nd) { nd = d2; nb = e; }
            }
            if (!nb) break;
            const ang2 = Math.atan2(nb.y - G.stove.y, nb.x - G.stove.x);
            const nd2 = Math.sqrt(nd);
            G.stove.beams.push({ ang: ang2, t: 0.16, len: Math.min(nd2, 505) });
            E.damageEnemy(G, nb, this.skillDmg(G, 1, 8 / 9), { src: 'stove', weapon: 1, ang: ang2 + Math.PI, kb: 0.3 });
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
    /* Bottle Nova signature flash lifetime + expanding wavefront damage —
       the shockwave radius comes from the SAME _novaRadius() the renderer
       draws, so each foe is hit on the frame the visible glass wave sweeps
       across them (sequential pops radiating out from the blast). */
    if (G.novaFx) {
      const nf = G.novaFx;
      nf.t += dt;
      const wr = this._novaRadius(nf);
      for (const e of enemyCandidates(G, nf.x, nf.y, wr)) {
        if (e.hp <= 0 || nf.hit.has(e)) continue;
        if (dist2(e.x, e.y, nf.x, nf.y) < (wr + e.r) * (wr + e.r)) {
          nf.hit.add(e);
          E.damageEnemy(G, e, this.skillDmg(G, 7, WEAPONS[7].r1), { src: 'nova', weapon: 7, ang: Math.atan2(nf.y - e.y, nf.x - e.x), kb: 1.8, heavy: true });
          e.armorBreak = true;
        }
      }
      if (nf.t >= nf.life) G.novaFx = null;
    }

    this.updateProjectiles(G, dt);
  },

  /* ============================================================
     SHARED WEAPON TRANSFORMS — THE SINGLE SOURCE OF TRUTH
     Every melee primary's RENDERER and its COLLISION resolver read
     the blade angle / stool pose / whip extension from these functions
     at the same normalized time, so what you see is what bites:

       _cleaverAng(f, k)  neon tube blade angle (wind-up drag → sweep)
      _oxSpinAng(f, k)   butcher cleaver spin angle (raised tremble → whirl)
       _stoolPose(f, t)   stool glyph pose in seconds (lift → slam),
                          `ground: true` exactly when the seat touches down
       _dusterExt(f, k)   whip extension in px (25% → full snap)

     Phase convention per FX object:
       anticipation  0 ≤ k < impact/life   (wind-up — NO damage)
       active        k ≥ impact/life       (strike — swept-band hits)
       recovery      after the blade rests (swept kinds: trail fade only)
     ============================================================ */
  _cleaverAng(f, k) {
    const wk = f.impact / f.life;
    const aStart = f.aim - f.dir * f.sweep * 0.62; // pulled-back rest
    const aEnd = f.aim + f.dir * f.sweep * 0.5;    // follow-through
    if (k < wk) {
      const u = k / wk;
      return aStart - f.dir * 0.32 * (u * u); // extra wind-up drag
    }
    const u = clamp((k - wk) / (0.78 - wk), 0, 1);
    const e = 1 - Math.pow(1 - u, 3); // cubic ease-out
    return aStart - f.dir * 0.32 + (aEnd - aStart + f.dir * 0.32) * e;
  },

  _oxSpinAng(f, k) {
    const ik = f.impact / f.life;
    const aRaise = f.aim - f.dir * 1.45; // cocked-back rest
    if (k < ik) {
      // raised hold with a weighty tremble (visual-only jitter; hits are
      // phase-gated to k ≥ ik, so the tremble can never shift a hitbox)
      const u = k / ik;
      return aRaise - f.dir * 0.1 * u + Math.sin(f.t * 60) * 0.02 * f.dir;
    }
    const u = clamp((k - ik) / (1 - ik), 0, 1);
    const e = u * u * (3 - 2 * u); // smoothstep — spin-up, full tilt, settle
    return aRaise + f.dir * f.spin * e;
  },

  /* Stool pose in SECONDS (f.lift + f.slam === f.impact, so the pose is
     `ground: true` at exactly the impact frame). Shared by _drawStoolFx,
     the impact resolver and the debug overlay. */
  _stoolPose(f, t) {
    const dir = f.dir;
    if (t < f.lift) {
      const u = t / f.lift;
      const e = u * u * (3 - 2 * u); // smoothstep
      const a = f.aim - dir * (1.5 - e * 0.9);
      const rr = 24 + e * (f.r * 0.5);
      return {
        sx: Math.cos(a) * rr, sy: Math.sin(a) * rr * 0.75 - 16 - e * 30,
        rot: -dir * (1.0 - e * 0.55), fold: 1 - e * 0.78, ground: false,
      };
    }
    const u = clamp((t - f.lift) / f.slam, 0, 1);
    const e = 1 - Math.pow(1 - u, 2);
    const a = f.aim - dir * 0.6 + dir * e * 0.95;
    const rr = f.r * 0.5 + e * f.r * 0.3;
    return {
      sx: Math.cos(a) * rr, sy: Math.sin(a) * rr * 0.75 - 46 * (1 - e) + 4,
      rot: -dir * 0.45 + dir * e * 1.15, fold: 0.22 + e * 0.78, ground: u >= 1,
    };
  },

  _dusterExt(f, k) {
    const snap = 1 - Math.pow(1 - Math.min(1, k * 2.4), 3);
    return f.WL * (0.25 + 0.75 * snap);
  },

  /* Nova shockwave radius — shared by drawFx (render) and the expanding
     wavefront damage pass, so the blast deals damage exactly on the frame
     the rendered glass wave crosses each foe. */
  _novaRadius(nf) {
    const k = clamp(nf.t / nf.life, 0, 1);
    const ease = 1 - Math.pow(1 - k, 2.4); // fast out, soft settle
    return nf.r * (0.18 + 0.82 * ease);
  },

  /* ---------------- primary-attack FX state machine ----------------
     One object per active melee animation. Two resolution modes:

       SWEEP kinds (cleaver / ox spin) — the blade crosses space over the
       active window. Every frame, the resolver builds the angular band the
       blade swept THIS frame from the shared transform (angPrev → angNow),
       pads it by each foe's angular size (no tunneling on fast frames), and
       strikes each foe in the band exactly once via `f.hit` — damage lands
       on the frame the visible blade edge passes through them.

       IMPACT kinds (stool / duster) — a single resolved frame: the stool's
       ground-contact touchdown (damage circle at the stool's ACTUAL landing
       pose) or the whip's full-extension snap (line hit at the rendered
       reach). `impactFn` runs the damage + VFX spawn exactly once.

     FX live on G, so a weapon swap mid-swing never orphans or double-fires. */
  _updatePrimaryFx(G, dt) {
    const fx = G.primaryFx;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.t += dt;
      if (f.mode === 'sweep') this._resolveSweep(G, f, dt);
      else if (!f.done && f.t >= f.impact) {
        f.done = true;
        if (f.impactFn) f.impactFn(G, f);
      }
      if (f.t >= f.life) fx.splice(i, 1);
    }
  },

  /* Per-frame swept-band collision for the blade kinds. Reads the SAME
     angle function the renderer draws from — the hit region IS the smear. */
  _resolveSweep(G, f, dt) {
    const wk = f.impact / f.life;
    const k = f.t / f.life;
    if (k < wk) { f._dbgLo = undefined; return; } // anticipation — blade is wound up
    const pl = G.player;
    const angNow = f.angFn(f, k);
    const angPrev = f.angFn(f, Math.max(wk, (f.t - dt) / f.life));
    const lo = Math.min(angPrev, angNow), hi = Math.max(angPrev, angNow);
    f._dbgLo = lo; f._dbgHi = hi; f._dbgAng = angNow;
    const mid = (lo + hi) / 2, half = (hi - lo) / 2 + 0.02;
    const rI = f.rInner, rO = f.rOuter;
    for (const e of enemyCandidates(G, pl.x, pl.y, rO)) {
      if (e.hp <= 0 || f.hit.has(e)) continue;
      const dx = e.x - pl.x, dy = e.y - pl.y;
      const d = Math.hypot(dx, dy);
      if (d + e.r < rI || d - e.r > rO) continue; // radial band [inner, outer]
      const ea = Math.atan2(dy, dx);
      const aw = Math.asin(Math.min(1, e.r / Math.max(d, 1))); // angular half-width
      if (Math.abs(angDiff(mid, ea)) <= half + aw) {
        f.hit.add(e); // per-swing hit tracking: one clean hit per swing
        f.onHit(G, f, e);
      }
    }
    // bamboo-parry flavour: the sweeping tube also deflects hostile shots
    if (f.deflect) {
      for (const pr of projPool.active) {
        if (!pr.alive || !pr.hostile) continue;
        const dx = pr.x - pl.x, dy = pr.y - pl.y;
        const d = Math.hypot(dx, dy);
        if (d > rO + 10) continue;
        const ea = Math.atan2(dy, dx);
        if (Math.abs(angDiff(mid, ea)) <= half + 0.12) {
          pr.hostile = false;
          const a = Math.atan2(pl.y - pr.y, pl.x - pr.x) + rand(-0.5, 0.5);
          const sp = Math.hypot(pr.vx, pr.vy) * 1.6 + 160;
          pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp;
          pr.dmg *= 2; pr.life = Math.max(pr.life, 0.8);
          Particles.callout(pr.x, pr.y - 16, 'DEFLECT!', '#00e5ff');
          A.sfx('clink');
        }
      }
    }
  },

  /* ---------------- primaries ---------------- */
  /* Neon Cleaver — MTR express swipe. Pull-back anticipation, then a
     fast neon-tube sweep with a step-in lunge. SWEEP mode: the resolver
     strikes foes from the angular band the blade crosses each frame, so
     damage lands on the frame the visible tube passes through them.
     Radial band [0.12r, 0.99r] mirrors the drawn tube (0.28r→0.97r) plus
     the hand/glyph zone at the pivot. */
  _neonCleaverSwing(G, base) {
    const p = G.player;
    const ao = primaryAoeM(G, 0);
    const dir = p.swingDir = -p.swingDir || 1;
    const sweep = 2.4, r = 176 * ao;
    const f = {
      kind: 'cleaver', mode: 'sweep', t: 0, life: 0.3, impact: 0.115,
      dir, aim: p.aim, sweep, r, seed: rand(10), done: false,
      rInner: r * 0.12, rOuter: r * 0.99,
      angFn: W._cleaverAng, deflect: true, base, hit: new Set(),
      onHit(gg, ff, e) {
        const pl = gg.player;
        const crit = Math.random() < 0.18 + gg.stats.crit; // keen edge + Lucky Cat Paw stacks
        E.damageEnemy(gg, e, ff.base, { src: 'cleaver', weapon: 0, ang: Math.atan2(pl.y - e.y, pl.x - e.x), kb: 1.2, crit, heavy: crit });
      },
    };
    G.primaryFx.push(f);
    A.sfx('neoncleaver');
    p.vx += Math.cos(p.aim) * 170; p.vy += Math.sin(p.aim) * 170; // MTR step-in
    Particles.sparks(p.x + Math.cos(p.aim) * 60, p.y + Math.sin(p.aim) * 60, '#ff2a85', 4, 280);
  },

  _waffleShot(G, def, base) {
    const p = G.player;
    /* Extra Round stacks add fractional extra waffles per volley. */
    const n = 1 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    const sm = projSizeMul(G), sp = projSpeedMul(G);
    let lastA = p.aim;
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.16 + rand(-0.07, 0.07);
      lastA = a;
      spawnProj({ kind: 'waffle', x: p.x + Math.cos(a) * 22, y: p.y - 6 + Math.sin(a) * 22, vx: Math.cos(a) * 660 * sp, vy: Math.sin(a) * 660 * sp, dmg: base, life: 1.05, bounce: 2, hostile: false, rot: rand(TAU), vrot: rand(-10, 10), r: 8 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10), pierce: rollFractionalCount((G.stats && G.stats.pierce) || 0), hit: new Set() });
    }
    A.sfx('waffle');
    // muzzle steam from the last barrel's bearing
    if (Math.random() < 0.4) Particles.steam(p.x + Math.cos(lastA) * 24, p.y + Math.sin(lastA) * 24 - 6, 1);
  },

  _mahjongShot(G, def, base) {
    const p = G.player;
    A.sfx('tile');
    /* 3-tile spread base; Extra Round adds fractional tiles to the volley. */
    const n = 3 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    const sm = projSizeMul(G), sp = projSpeedMul(G);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.19 + rand(-0.03, 0.03);
      const face = pick([0, 1, 2]);
      spawnProj({ kind: 'mahjong', x: p.x + Math.cos(a) * 22, y: p.y - 6 + Math.sin(a) * 22, vx: Math.cos(a) * 820 * sp, vy: Math.sin(a) * 820 * sp, dmg: base, life: 1.7, bounce: 4, hostile: false, rot: a, vrot: rand(-16, 16), r: 9 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10), face, pierce: rollFractionalCount((G.stats && G.stats.pierce) || 0), hit: new Set() });
    }
    Particles.sparks(p.x + Math.cos(p.aim) * 26, p.y + Math.sin(p.aim) * 26, '#00e5ff', 4, 240);
    p.vx -= Math.cos(p.aim) * 60; p.vy -= Math.sin(p.aim) * 60;
  },

  _slipshot(G, def, base) {
    const p = G.player;
    /* Extra Round adds fractional boomerang slippers per volley. */
    const n = 1 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    const sm = projSizeMul(G), sp = projSpeedMul(G);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.22 + rand(-0.05, 0.05);
      spawnProj({
        kind: 'slipper', x: p.x + Math.cos(a) * 20, y: p.y - 6 + Math.sin(a) * 20,
        vx: Math.cos(a) * 780 * sp, vy: Math.sin(a) * 780 * sp, dmg: base,
        life: 1.5, bounce: 0, hostile: false, rot: a, vrot: 14, r: 12 * sm, sizeMul: sm,
        z: 0, vz: 0, g: 0, seed: rand(10), pierce: Infinity, hit: new Set(), cleared: false,
      });
    }
    A.sfx('whoosh');
  },

  /* Folding stool — unfold + overhead slam. IMPACT mode: `impact` is the
     stool's GROUND CONTACT frame (lift + slam spans), and the damage circle
     resolves at the stool's ACTUAL landing pose position, 1:1 with the
     rendered touchdown + shockwave ring (120·ao). */
  _stoolSlam(G, base) {
    const p = G.player;
    const ao = primaryAoeM(G, 5);
    const dir = p.swingDir = -p.swingDir || 1;
    const lift = 0.21, slam = 0.14;
    const f = {
      kind: 'stool', mode: 'impact', t: 0, life: 0.46, lift, slam, impact: lift + slam,
      dir, aim: p.aim, r: 142 * ao, base, seed: rand(10), done: false,
      impactFn(gg, ff) {
        // landing pose from the SAME transform the renderer draws from
        const pose = W._stoolPose(ff, ff.impact);
        const pl = gg.player;
        const ix = pl.x + pose.sx, iy = pl.y - 6 + pose.sy;
        const ao2 = primaryAoeM(gg, 5);
        A.sfx('stoolslam');
        // primary swing: impact juice stays VFX-only — camera shake is
        // reserved for weapon SKILL impacts + player damage taken
        gg.hitstop = Math.max(gg.hitstop, 0.03);
        Particles.dust(ix, iy, 7);
        Particles.crack(ix, iy, ff.seed, ff.r * 0.55);
        Particles.ring(ix, iy, '#e8e2d2', 120 * ao2, 8);
        Particles.sparks(ix, iy - 6, '#c9a06a', 5, 240); // wood chips
        const cr = 120 * ao2; // == the drawn shockwave ring radius
        for (const e of enemyCandidates(gg, ix, iy, cr)) {
          if (e.hp <= 0) continue;
          if (dist(e.x, e.y, ix, iy) < cr + e.r) {
            E.damageEnemy(gg, e, ff.base, { src: 'stool', weapon: 5, ang: Math.atan2(pl.y - e.y, pl.x - e.x), kb: 2.2, heavy: true });
            e.stunT = Math.max(e.stunT, 0.5);
          }
        }
      },
    };
    G.primaryFx.push(f);
    A.sfx('stoollift');
    p.vx += Math.cos(p.aim) * 120; p.vy += Math.sin(p.aim) * 120;
  },

  /* Old ox cleaver — committed butcher whirl. SWEEP mode: the raised blade
     trembles (anticipation, no hits), then spins 1.5 full turns — the
     resolver strikes each foe in the ring exactly once as the blade sweeps
     past. Radial band [0.12r, 0.82r] mirrors the butcher glyph riding the
     0.72r smear ring (blade ±11px). */
  _oxSpin(G, base) {
    const p = G.player;
    const ao = primaryAoeM(G, 6);
    const dir = p.swingDir = -p.swingDir || 1;
    const r = 116 * ao;
    const f = {
      kind: 'oxc', mode: 'sweep', t: 0, life: 0.42, impact: 0.12,
      dir, aim: p.aim, spin: TAU * 1.5, r, seed: rand(10), done: false,
      rInner: r * 0.12, rOuter: r * 0.82,
      angFn: W._oxSpinAng, base, hit: new Set(),
      onHit(gg, ff, e) {
        E.damageEnemy(gg, e, ff.base, { src: 'oxc', weapon: 6, ang: Math.atan2(gg.player.y - e.y, gg.player.x - e.x), kb: 0.7 });
        Particles.juice(e.x, e.y - 6, 3);
        Particles.sparks(e.x, e.y - 6, '#ff2a3c', 3, 220);
      },
    };
    G.primaryFx.push(f);
    A.sfx('oxspin');
    // dust kicked off the ring at the commit frame
    for (let i = 0; i < 6; i++) {
      const a = f.aim + (i / 6) * TAU;
      Particles.dust(p.x + Math.cos(a) * r * 0.72, p.y - 6 + Math.sin(a) * r * 0.72, 1);
    }
  },

  _bottleJab(G, base) {
    const p = G.player;
    A.sfx('cork');
    /* Shattered Bottle is a lob weapon: one thrown bottle per shot,
       plus one arc for each Projectile card. */
    const n = 1 + rollFractionalCount((G.stats && G.stats.proj) || 0);
    const sm = projSizeMul(G), sp = projSpeedMul(G);
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.12 + rand(-0.025, 0.025);
      const range = 360 * aoeM(G);
      /* High Velocity shortens the flight duration instead of stretching
         the target — same range, hotter throw. */
      this.lob(G, p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18,
        p.x + Math.cos(a) * range, p.y + Math.sin(a) * range,
        'bottle', 0.62 / sp, i, base, sm);
    }
    Particles.sparks(p.x + Math.cos(p.aim) * 20, p.y + Math.sin(p.aim) * 20 - 4, '#7dffb8', 3, 200);
  },

  /* Feather duster — feather whip snap. IMPACT mode: `impact` is the frame
     the rendered lash reaches FULL extension (snap ease hits 1.0 at
     k = 1/2.4), so the line hit resolves at the drawn reach instead of
     frame 0 (the old instant damage phantom-hit past the 25%-extended
     whip). Plumage sheds along the line on the snap frame. */
  _featherSnap(G, def, base) {
    const p = G.player;
    const ao = primaryAoeM(G, 8);
    const WL = 396 * ao; // whip reach scales with AoE
    const f = {
      kind: 'duster', mode: 'impact', t: 0, life: 0.36, impact: 0.15,
      aim: p.aim, WL, ao, base, seed: rand(10), done: false,
      impactFn(gg, ff) {
        const pl = gg.player;
        const ext = W._dusterExt(ff, ff.impact / ff.life); // == WL at the snap frame
        const dx = Math.cos(ff.aim), dy = Math.sin(ff.aim);
        for (const e of enemyCandidates(gg, pl.x, pl.y, ext)) {
          if (e.hp <= 0) continue;
          const rx = e.x - pl.x, ry = e.y - pl.y;
          const along = rx * dx + ry * dy;
          if (along < 0 || along > ext) continue;
          const perp = Math.abs(-rx * dy + ry * dx);
          if (perp < 33 * ff.ao + e.r * 0.5) {
            E.damageEnemy(gg, e, ff.base, { src: 'whip', weapon: 8, ang: Math.atan2(pl.y - e.y, pl.x - e.x), kb: 1.1 });
            G.static = Math.min(9, G.static + 1);
            Particles.sparks(e.x, e.y, '#ffe9a0', 4, 260);
            // shed plumage off whatever the lash catches
            Particles.feather(e.x, e.y - 8, Math.atan2(e.y - pl.y, e.x - pl.x), 3);
          }
        }
      },
    };
    A.sfx('feathersnap');
    // feather spray along the lash line + a dust gust at the crack tip
    const dx = Math.cos(p.aim), dy = Math.sin(p.aim);
    for (let i = 1; i <= 5; i++) {
      const d = (WL - 30) * (i / 5) * rand(0.75, 1);
      const px = p.x + dx * d + rand(-14, 14), py = p.y + dy * d + rand(-14, 14);
      if (i % 2) Particles.feather(px, py, p.aim, 1);
      else Particles.dust(px, py, 1);
    }
    Particles.sparks(p.x + dx * (WL - 10), p.y + dy * (WL - 10) - 6, '#fff', 4, 300);
    G.primaryFx.push(f);
  },

  _orbit(G, dt, base) {
    const p = G.player;
    const speed = 2.6 + Math.hypot(p.vx, p.vy) / 240 * 2.4;
    G.orb.ang += speed * dt;
    // wind gusts: the spinning charm ring trails joss-paper wind streaks
    if (Math.random() < dt * 6) {
      const ga = G.orb.ang + rand(TAU);
      Particles.paper(p.x + Math.cos(ga) * 84, p.y - 6 + Math.sin(ga) * 84, 1);
    }
    const n = 3 + (G.fanN || 0);
    const orbCands = enemyCandidates(G, p.x, p.y, 100, false);
    for (let i = 0; i < orbCands.length; i++) {
      const e = orbCands[i];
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
      // Curry Bomb — waffle-weapon lob: scales with the projectile family.
      this.lob(G, p.x, p.y - 14, tx, ty, 'curry', 0.75 / projSpeedMul(G), 0, this.skillDmg(G, 1, WEAPONS[1].r1), projSizeMul(G));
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
      const sm = projSizeMul(G), sp = projSpeedMul(G);
      for (let i = 0; i < 10; i++) {
        const a = sa + Math.PI + rand(-1.1, 1.1);
        spawnProj({ kind: 'shrap', x: p.x, y: p.y - 6, vx: Math.cos(a) * rand(300, 620) * sp, vy: Math.sin(a) * rand(300, 620) * sp, dmg: this.skillDmg(G, 3, WEAPONS[3].r1), life: 0.8, bounce: 1, hostile: false, rot: rand(TAU), vrot: rand(-18, 18), r: 7 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10), face: randi(0, 2), pierce: rollFractionalCount(G.stats.pierce || 0), hit: new Set() });
      }
    } else if (wpn === 4) { // Mom's Aim: 5 golden heat-seeking slippers (top-6 by HP, O(n))
      const tops = [];
      for (let i = 0; i < G.enemies.length; i++) {
        const e = G.enemies[i];
        if (e.hp <= 0) continue;
        if (tops.length < 6 || e.hp > tops[tops.length - 1].hp) {
          let ins = tops.length;
          while (ins > 0 && tops[ins - 1].hp < e.hp) ins--;
          tops.splice(ins, 0, e);
          if (tops.length > 6) tops.length = 6;
        }
      }
      A.sfx('homingv');
      Particles.callout(p.x, p.y - 46, '妈妈指示!', '#ffd54a');
      const sm = projSizeMul(G), sp = projSpeedMul(G);
      for (let i = 0; i < 5; i++) {
        const tgt = tops[i % Math.max(1, tops.length)] || null;
        const a = sa + (i - 2) * 0.22;
        spawnProj({ kind: 'gold', x: p.x, y: p.y - 8, vx: Math.cos(a) * 620 * sp, vy: Math.sin(a) * 620 * sp, dmg: this.skillDmg(G, 4, WEAPONS[4].r1), life: 3.2, bounce: 0, hostile: false, rot: a, vrot: 12, r: 11 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10), tgt, bounces: 3, hitCd: 0 });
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
         crafted glass explosion instead of stacked flat ring strokes.
         The `hit` set drives the EXPANDING WAVEFRONT damage pass: foes are
         struck on the frame the rendered glass wave crosses their hurtbox,
         not on a pre-baked instantaneous full-radius check. */
      G.novaFx = { x: p.x, y: p.y, t: 0, life: 0.55, r: nr, seed: rand(10), hit: new Set() };
      Particles.ring(p.x, p.y, '#3ddc84', nr, 10);
      Particles.ring(p.x, p.y, '#eafff2', nr * 0.65, 6);
      Particles.glass(p.x, p.y, 14);
      Particles.callout(p.x, p.y - 46, 'CRASH!', '#3ddc84');
      /* Nova shrapnel — six glass shards race the shockwave outward. */
      const sm = projSizeMul(G), sp = projSpeedMul(G);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + rand(-0.25, 0.25);
        const spd = rand(320, 520) * sp;
        spawnProj({
          kind: 'shard', x: p.x, y: p.y - 8, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          dmg: this.skillDmg(G, 7, WEAPONS[7].dmg) * 0.35, life: 0.8, bounce: 0, hostile: false,
          rot: a, vrot: rand(-18, 18), r: 6 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10),
          crit: Math.random() < 0.25, pierce: 1, hit: new Set(),
        });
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
      for (const e of enemyCandidates(G, p.x, p.y, 750)) { const d = dist(e.x, e.y, p.x, p.y); if (d < 750 && e.hp > bh) { bh = e.hp; best = e; } }
      if (!best) best = { x: clamp(G.mouseWX, 60, 3540), y: clamp(G.mouseWY, 60, 2640) };
      const cx = clamp(best.x, 60, 3540), cy = clamp(best.y, 60, 2640);
      const cr = 192 * aoeM(G); // ★ bigger Bagua Cage
      G.cages.push({ x: cx, y: cy, r: cr, t: 5 });
      // capture test uses the cage's drawn ellipse metric (rx=r, ry=0.82r)
      for (const e of enemyCandidates(G, cx, cy, cr)) {
        const qdx = (e.x - cx) / cr, qdy = (e.y - cy) / (cr * 0.82);
        if (qdx * qdx + qdy * qdy < 1) e.cagedT = 5;
      }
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
      for (const e of enemyCandidates(G, p.x, p.y, sr)) {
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
      for (const e of enemyCandidates(G, fx, fy, cr)) {
        if (e.hp <= 0 || dist(e.x, e.y, fx, fy) >= cr + e.r) continue;
        const ang = Math.atan2(fy - e.y, fx - e.x);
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
      for (const e of enemyCandidates(G, gx, gy, gr)) {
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
    for (const e of enemyCandidates(G, p.x, p.y, gr)) {
      if (e.hp <= 0) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < gr + e.r) {
        if (e.hp < e.maxHp * 0.25 && !e.boss) {
          execs++;
          e.hp = 0;
          G.kills++;
          Particles.confetti(e.x, e.y, 10);
          E.pushPickup(G, { kind: 'coin', x: e.x, y: e.y, vx: rand(-90, 90), vy: rand(-120, 20), seed: rand(10), t: 0, magnet: false, val: CFG.xp.guillCoinVal });
          p.hp = Math.min(p.maxHp, p.hp + 2);
          Particles.callout(e.x, e.y - e.r - 12, '處決!', '#e53950');
          A.sfx('execute');
        } else {
          E.damageEnemy(G, e, this.skillDmg(G, 6, WEAPONS[6].r2), { src: 'guill', weapon: 6, ang: Math.atan2(p.y - e.y, p.x - e.x), kb: 1.6, heavy: true });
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
    for (const e of enemyCandidates(G, T.x, T.y, 560)) { if (e.hp <= 0) continue; const d = dist2(e.x, e.y, T.x, T.y); if (d < bd) { bd = d; best = e; } }
    if (best) {
      const a = Math.atan2(best.y - T.y, best.x - T.x);
      T.x += Math.cos(a) * 95 * dt; T.y += Math.sin(a) * 95 * dt;
    }
    // vacuum small foes (★ wider pull radius)
    for (const e of enemyCandidates(G, T.x, T.y, 335 * ao)) {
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
        for (const e of enemyCandidates(G, cx, cy, 280)) {
          if (e.hp <= 0 || used.has(e)) continue;
          const d = dist2(e.x, e.y, cx, cy);
          if (d < nd) { nd = d; nb = e; }
        }
        if (!nb) break;
        used.add(nb);
        G.zaps.push({ x1: cx, y1: cy, x2: nb.x, y2: nb.y - 8, t: 0.16, seed: rand(10) });
        E.damageEnemy(G, nb, this.skillDmg(G, 8, WEAPONS[8].r1), { src: 'zap', weapon: 8, ang: Math.atan2(cy - (nb.y - 8), cx - nb.x), kb: 0.3 });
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
        if (pr.kind === 'siumai' || pr.kind === 'curry' || pr.kind === 'chair' || pr.kind === 'bottle' || pr.kind === 'prop' || pr.kind === 'tag') this._land(G, pr);
        else pr.alive = false;
        continue;
      }
      // lob arc
      if (pr.kind === 'curry' || pr.kind === 'siumai' || pr.kind === 'chair' || pr.kind === 'bottle' || pr.kind === 'prop' || pr.kind === 'tag' || pr.kind === 'grenade') {
        pr.z += pr.vz * dt; pr.vz -= pr.g * dt;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        pr.rot += pr.vrot * dt;
        /* Fragmentation grenade — bouncy tin body, ticking fuse and a
           red blast-radius ring drawn at the EXACT detonation radius;
           the fuse expiry fires _grenadeBurst (ring damage + chain). */
        if (pr.kind === 'grenade') {
          if (pr.z <= 0 && pr.vz < 0) {
            pr.z = 0.01; pr.vz = -pr.vz * 0.45; pr.vx *= 0.72; pr.vy *= 0.72;
            A.sfx('tilehit');
          }
          pr.fuseT -= dt;
          if (pr.fuseT <= 0) { this._grenadeBurst(G, pr); continue; }
        }
        if (pr.kind === 'bottle') {
          for (const e of enemyCandidates(G, pr.x, pr.y, pr.r)) {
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
      // bottle fizz trail — the thrown bottle leaks soda mist mid-flight
      if (pr.kind === 'bottle' && Math.random() < dt * 14) Particles.fizz(pr.x, pr.y - pr.z, 1);
      // boomerang slipper: fly out, curve home, pierce again on return
      if (pr.kind === 'slipper') {
        pr.rot += pr.vrot * dt;
        if (pr.t > 0.55) {
          if (!pr.cleared) { pr.cleared = true; pr.hit.clear(); }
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
          for (const e of enemyCandidates(G, pr.x, pr.y, 520)) { if (e.hp <= 0) continue; const d = dist2(e.x, e.y, pr.x, pr.y); if (d < nd) { nd = d; nb = e; } }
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
      /* Boss-barrage kinematics — hurricane wind-blades ACCELERATE
         outward along their flight (pr.vacc px/s²) and crescent blade
         waves carry a gentle curve (pr.curve rad/s) so the typhoon
         spiral and the slash storm bend the way their telegraphs read. */
      if (pr.vacc) {
        const sp0 = Math.hypot(pr.vx, pr.vy);
        if (sp0 > 0.001) { const k = (sp0 + pr.vacc * dt) / sp0; pr.vx *= k; pr.vy *= k; }
      }
      if (pr.curve) {
        const sp0 = Math.hypot(pr.vx, pr.vy);
        const na = Math.atan2(pr.vy, pr.vx) + pr.curve * dt;
        pr.vx = Math.cos(na) * sp0; pr.vy = Math.sin(na) * sp0;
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
      // mahjong tile wall conversion (siumai + saliva only — flying props
      // pass overhead instead of being swatted into player homing tiles)
      if (wall && (pr.kind === 'siumai' || pr.kind === 'saliva')) {
        const wx = Math.cos(wall.da), wy = Math.sin(wall.da);
        const rx = pr.x - wall.x, ry = pr.y - wall.y;
        const along = rx * wx + ry * wy;
        if (Math.abs(along) < wall.len / 2) {
          const perp = Math.abs(-rx * wy + ry * wx);
          if (perp < 16) {
            pr.alive = false;
            A.sfx('cardpick');
            Particles.callout(pr.x, pr.y - 18, '十三么!', '#00e5ff');
            const sm = projSizeMul(G), sp = projSpeedMul(G);
            for (let k = -1; k <= 1; k++) {
              const a = Math.atan2(pr.vy, pr.vx) + k * 0.5;
              spawnProj({ kind: 'homing', weapon: 3, x: pr.x, y: pr.y, vx: Math.cos(a) * 480 * sp, vy: Math.sin(a) * 480 * sp, dmg: this.skillDmg(G, 3, 18 / WEAPONS[3].dmg), life: 1.6, bounce: 0, hostile: false, rot: a, vrot: 0, r: 7 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10), pierce: rollFractionalCount(G.stats.pierce || 0), hit: new Set() });
            }
            continue;
          }
        }
      }
      // collisions
      if (pr.hostile) {
        if (dist2(pr.x, pr.y, p.x, p.y - 6) < (14 + p.r) * (14 + p.r) && p.dashT <= 0 && p.iframe <= 0) {
          if (pr.kind === 'siumai' || pr.kind === 'prop') {
            this._land(G, pr, true);
          } else if (pr.kind === 'saliva') {
            pr.alive = false;
            G.hurt(pr.dmg, true);
            Particles.fizz(pr.x, pr.y, 4);
            A.sfx('spit');
          } else if (HOSTILE_KINDS.has(pr.kind)) {
            // generic Super Boss barrage — one contact hit, spent round
            pr.alive = false;
            G.hurt(pr.dmg, true);
            Particles.sparks(pr.x, pr.y, pr.kind === 'crescent' ? '#ffe9a0' : '#ffd54a', 4, 220);
            A.sfx(pr.kind === 'crescent' ? 'slice' : 'hit');
          }
        }
      } else {
        for (const e of enemyCandidates(G, pr.x, pr.y, pr.r, false)) {
          if (e.hp <= 0) continue;
          // a piercing projectile only bites each foe once per flight
          if (pr.hit && pr.hit.has(e) && PIERCE_KINDS.has(pr.kind)) continue;
          const rr = e.r + pr.r;
          if (dist2(pr.x, pr.y, e.x, e.y) < rr * rr) {
            /* opt.ang convention (ALL sources): direction FROM the enemy
               TOWARD the attacker — drives shield facing, contact-point
               sparks and (as ang+π) the knockback vector. */
            const ang = Math.atan2(pr.y - e.y, pr.x - e.x);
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
              if (pr.hit.has(e)) continue;
              pr.hit.add(e);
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
              for (const e2 of enemyCandidates(G, pr.x, pr.y, 430, false)) { if (e2 === e || e2.hp <= 0) continue; const d = dist2(e2.x, e2.y, pr.x, pr.y); if (d < nd) { nd = d; nb = e2; } }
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

  /* Fragmentation detonation — the blast ring resolves at the grenade's
     exact position with the EXACT radius its red telegraph ring painted
     (pr.blastR), then CHAINS: every live grenade inside the blast has
     its fuse clipped to 0.16s so volleys detonate in staggered waves. */
  _grenadeBurst(G, pr) {
    A.sfx('detonate');
    G.cam.addShake(8);
    Particles.ring(pr.x, pr.y, '#ff6d1f', pr.blastR, 10);
    Particles.ring(pr.x, pr.y, '#ffc400', pr.blastR * 0.62, 6);
    Particles.smoke(pr.x, pr.y, 6, 'rgba(190,120,40,0.5)');
    Particles.sparks(pr.x, pr.y, '#ffb300', 8, 300);
    const p = G.player;
    if (dist(p.x, p.y, pr.x, pr.y) < pr.blastR + p.r && p.dashT <= 0 && p.iframe <= 0) G.hurt(pr.dmg, true);
    for (const q of projPool.active) {
      if (q.alive && q !== pr && q.kind === 'grenade' && dist2(q.x, q.y, pr.x, pr.y) < 190 * 190) {
        q.fuseT = Math.min(q.fuseT, 0.16);
      }
    }
    pr.alive = false;
  },

  _land(G, pr, direct) {
    /* Split Projectiles (elite repeat-boss modifier) — a landed volley
       round cracks into two flanking secondary bursts, so split bosses
       carpet the street instead of single-dipping one impact point. */
    if (pr.split) {
      const pp = G.player;
      const pa = Math.atan2(pr.vy, pr.vx) + Math.PI / 2;
      for (const s of [-1, 1]) {
        const sx = pr.x + Math.cos(pa) * 66 * s, sy = pr.y + Math.sin(pa) * 66 * s;
        Particles.ring(sx, sy, '#ff8ac2', 58, 5);
        Particles.sparks(sx, sy, '#ff8ac2', 3, 200);
        if (dist(pp.x, pp.y, sx, sy) < 58 + pp.r && pp.dashT <= 0 && pp.iframe <= 0) G.hurt(pr.dmg * 0.4, true);
      }
    }
    if (pr.kind === 'curry') {
      A.sfx('bomb'); G.cam.addShake(11); G.cam.addPunch(0.06);
      const ao = aoeM(G), cr = 238 * ao; // ★ bigger curry blast
      Particles.ring(pr.x, pr.y, '#ff6d1f', cr, 11);
      Particles.ring(pr.x, pr.y, '#ffc400', cr * 0.67, 7);
      Particles.smoke(pr.x, pr.y, 7, 'rgba(190,120,40,0.5)');
      Particles.steam(pr.x, pr.y, 4);
      Particles.callout(pr.x, pr.y - 30, 'BOOM!', '#ff6d1f');
      for (const e of enemyCandidates(G, pr.x, pr.y, cr)) {
        const d = dist(e.x, e.y, pr.x, pr.y);
        if (d < cr + e.r) {
          const fall = 1 - (d / (cr + e.r)) * 0.45;
          E.damageEnemy(G, e, pr.dmg * fall, { src: 'curry', weapon: 1, ang: Math.atan2(pr.y - e.y, pr.x - e.x), kb: 2.6, heavy: d < 90 * ao });
          e.burnT = 4;
        }
      }
      pr.alive = false;
    } else if (pr.kind === 'chair') {
      A.sfx('clang'); G.cam.addShake(10); G.cam.addPunch(0.06); // chair meteor — skill impact, shake allowed
      const ao = aoeM(G), cr = 196 * ao; // ★ bigger chair meteor
      Particles.ring(pr.x, pr.y, '#e8e2d2', cr, 10);
      Particles.ring(pr.x, pr.y, '#ff4d5e', cr * 0.69, 6);
      Particles.smoke(pr.x, pr.y, 5);
      Particles.callout(pr.x, pr.y - 34, 'CLANG!', '#e8e2d2');
      for (const e of enemyCandidates(G, pr.x, pr.y, cr)) {
        const d = dist(e.x, e.y, pr.x, pr.y);
        if (d < cr + e.r) {
          E.damageEnemy(G, e, this.skillDmg(G, 5, WEAPONS[5].r1), { src: 'chair', weapon: 5, ang: Math.atan2(pr.y - e.y, pr.x - e.x), kb: 2.0, heavy: true });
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
      /* Glass shrapnel — four piercing shards burst out of the break, so
         the shatter keeps biting after the initial boom (revives the
         dormant 'shard' projectile kind with authentic bottle geometry). */
      const sm = projSizeMul(G), sp = projSpeedMul(G);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + rand(-0.35, 0.35);
        const spd = rand(260, 430) * sp;
        spawnProj({
          kind: 'shard', x: pr.x, y: pr.y - 8, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          dmg: Math.max(4, pr.dmg * 0.5), life: 0.7, bounce: 0, hostile: false,
          rot: a, vrot: rand(-16, 16), r: 6 * sm, sizeMul: sm, z: 0, vz: 0, g: 0, seed: rand(10),
          crit: Math.random() < 0.25, pierce: 1, hit: new Set(),
        });
      }
      for (const e of enemyCandidates(G, pr.x, pr.y, cr, false)) {
        if (e.hp <= 0) continue;
        const d = dist(e.x, e.y, pr.x, pr.y);
        if (d < cr + e.r) {
          const falloff = 1 - (d / (cr + e.r)) * 0.35;
          E.damageEnemy(G, e, pr.dmg * falloff, { src: 'bottle', weapon: 7, ang: Math.atan2(pr.y - e.y, pr.x - e.x), kb: 1.4, heavy: d < 55 * ao });
        }
      }
      pr.alive = false;
    } else if (pr.kind === 'prop') {
      // Jackie's stool slam — small landing AoE that only bites on a
      // natural landing (a direct body-block hit already resolved above)
      A.sfx('tilehit');
      Particles.dust(pr.x, pr.y, 5);
      Particles.ring(pr.x, pr.y, '#e8232f', 66, 6);
      const p = G.player;
      if (!direct && dist(p.x, p.y, pr.x, pr.y) < 66 + p.r && p.dashT <= 0 && p.iframe <= 0) G.hurt(pr.dmg, true);
      pr.alive = false;
    } else if (pr.kind === 'tag') {
      // PARKnSHOP price-tag impact — a small discount shockwave
      A.sfx('tagfall');
      Particles.ring(pr.x, pr.y, '#ffc400', 74, 6);
      Particles.paper(pr.x, pr.y, 5);
      const p = G.player;
      if (!direct && dist(p.x, p.y, pr.x, pr.y) < 74 + p.r && p.dashT <= 0 && p.iframe <= 0) G.hurt(pr.dmg, true);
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
      const zz = (pr.kind === 'curry' || pr.kind === 'siumai' || pr.kind === 'chair' || pr.kind === 'bottle' || pr.kind === 'prop') ? pr.z : 0;
      if (!inView(pr.x, pr.y - zz, pr.r + 24, bounds)) continue;
      ctx.save();
      if (zz > 4) drawShadow(ctx, pr.x, pr.y + 4, pr.r * 0.9, 0.25);
      ctx.translate(pr.x, pr.y - zz);
      /* ★ Visual-to-hitbox 1:1 sync — Heavy Caliber stamped pr.sizeMul at
         spawn alongside pr.r, so the sprite scales exactly with the
         collision radius. A bigger round is never a smaller target. */
      if (pr.sizeMul && pr.sizeMul !== 1) ctx.scale(pr.sizeMul, pr.sizeMul);
      switch (pr.kind) {
        case 'waffle': {
          ctx.rotate(pr.rot);
          /* Bubble-waffle disc — crusty rim, deep grid pockets, a syrup
             drizzle streak and a hot-top highlight so it reads as a
             spinning 雞蛋仔 frisbee, not a generic coin. */
          ctx.fillStyle = '#f0a830';
          ctx.beginPath(); ctx.arc(0, 0, 8.4, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
          // baked rim ring
          ctx.strokeStyle = '#d18a1e'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(0, 0, 6.4, 0, TAU); ctx.stroke();
          // grid pockets (3×3, corner-clipped to the disc)
          ctx.fillStyle = '#c07a16';
          for (const [dx, dy] of [[-3.4, -3.4], [0, -3.4], [3.4, -3.4], [-3.4, 0], [0, 0], [3.4, 0], [-3.4, 3.4], [0, 3.4], [3.4, 3.4]]) {
            if (dx * dx + dy * dy > 30) continue;
            ctx.beginPath(); ctx.arc(dx, dy, 1.6, 0, TAU); ctx.fill();
          }
          // syrup drizzle
          ctx.strokeStyle = 'rgba(176,106,30,0.9)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-5.5, -1.5); ctx.quadraticCurveTo(0, 2, 5.5, -0.5); ctx.stroke();
          // hot highlight
          ctx.fillStyle = 'rgba(255,236,170,0.75)';
          ctx.beginPath(); ctx.arc(-2.8, -3.2, 1.9, 0, TAU); ctx.fill();
          break;
        }
        case 'mahjong': {
          ctx.save(); ctx.rotate(pr.rot);
          ctx.globalAlpha = 0.4;
          ctx.strokeStyle = pr.face === 1 ? '#ff1744' : '#00e676'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-6, 0); ctx.stroke();
          ctx.globalAlpha = 1;
          /* Flip-tumble: the tile spins on its long axis (scaleX cosine)
             so the face and the blank ivory back alternate in flight —
             an authentic tumbling mahjong tile, not a sliding card. */
          const flip = Math.cos(pr.t * 13 + pr.seed);
          const fw = Math.max(0.22, Math.abs(flip));
          ctx.scale(fw, 1);
          ctx.fillStyle = '#f7f3e8';
          ctx.beginPath(); ctx.roundRect(-8, -10, 16, 20, 3.5); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
          if (flip >= 0) {
            // face side — 發 / 中 / blue frame with carved depth
            ctx.fillStyle = pr.face === 1 ? '#ff1744' : pr.face === 0 ? '#00a651' : '#2c6bdc';
            if (pr.face === 0) { ctx.font = '700 12px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('發', 0, 1); }
            else if (pr.face === 1) { ctx.font = '700 12px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('中', 0, 1); }
            else { ctx.strokeStyle = '#2c6bdc'; ctx.lineWidth = 2; ctx.strokeRect(-4.5, -6.5, 9, 13); }
            // face bevel highlight
            ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(-6, -8.2); ctx.lineTo(6, -8.2); ctx.stroke();
          } else {
            // back side — teal-back ivory with a diamond maker's mark
            ctx.fillStyle = '#dce8e2';
            ctx.beginPath(); ctx.roundRect(-6.4, -8.4, 12.8, 16.8, 3); ctx.fill();
            ctx.fillStyle = '#2c6bdc';
            ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.lineTo(3.2, 0); ctx.lineTo(0, 3.4); ctx.lineTo(-3.2, 0); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
          break;
        }
        case 'slipper': case 'gold': {
          const gold = pr.kind === 'gold';
          if (gold) {
            ctx.save();
            ctx.globalAlpha = 0.28; ctx.fillStyle = '#ffd54a';
            ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, 0, 0, TAU); ctx.fill();
            ctx.globalAlpha = 1;
          }
          else { // motion trail
            ctx.save(); ctx.rotate(Math.atan2(pr.vy, pr.vx));
            ctx.globalAlpha = 0.45; ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-8, 0); ctx.stroke();
            ctx.restore();
          }
          ctx.rotate(pr.rot);
          // rubber sandal sole — tread notches + moulded footbed
          ctx.fillStyle = gold ? '#ffd54a' : '#f4f7fb';
          ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.fillStyle = gold ? '#e0a800' : '#3f7fd8';
          ctx.beginPath(); ctx.ellipse(0, 1, 10, 5, 0, 0, TAU); ctx.fill();
          // tread notches around the sole rim
          ctx.strokeStyle = gold ? '#b8860b' : '#2c6bdc'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
          for (let i = 0; i < 5; i++) {
            const ta = -0.9 + i * 0.45;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ta) * 11.4, Math.sin(ta) * 6.8);
            ctx.lineTo(Math.cos(ta) * 13.4, Math.sin(ta) * 8.2);
            ctx.stroke();
          }
          // strap
          ctx.strokeStyle = gold ? '#b8860b' : '#2c6bdc'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-5, -1); ctx.quadraticCurveTo(0, -6, 5, -1); ctx.stroke();
          // sole sheen
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.ellipse(-3.5, -2.5, 4, 1.8, -0.4, 0, TAU); ctx.stroke();
          if (gold) ctx.restore();
          break;
        }
        case 'bottle': {
          ctx.rotate(pr.rot);
          /* Layered green glass — translucent body with soda level, a
             neck + cork, and a travelling specular streak so the spin
             reads through the rotation. */
          ctx.save();
          ctx.globalAlpha = 0.22; ctx.fillStyle = '#3ddc84';
          ctx.beginPath(); ctx.roundRect(-10, -16, 20, 32, 7); ctx.fill();
          ctx.globalAlpha = 1;
          // soda fill (lower two thirds)
          ctx.fillStyle = '#1e7a44';
          ctx.beginPath(); ctx.roundRect(-6, -4, 12, 16, [0, 0, 4.5, 4.5]); ctx.fill();
          // glass body shell
          ctx.fillStyle = 'rgba(130,239,173,0.78)';
          ctx.beginPath(); ctx.roundRect(-7, -13, 14, 26, 5); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
          // fizz line at the soda surface
          ctx.strokeStyle = 'rgba(223,255,236,0.85)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(5, -4); ctx.stroke();
          // neck + cork
          ctx.fillStyle = '#82efad';
          ctx.beginPath(); ctx.roundRect(-4.5, -17, 9, 5, 2); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#d9a05b';
          ctx.beginPath(); ctx.roundRect(-3, -19.6, 6, 3.4, 1.4); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
          // travelling specular streak
          ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-3.4, -9); ctx.lineTo(-3.4, 8); ctx.stroke();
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
          if (pr.crit) {
            ctx.globalAlpha = 0.28; ctx.fillStyle = '#7dffb8';
            ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5.5); ctx.closePath(); ctx.fill();
            ctx.globalAlpha = 1;
          }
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
        case 'saliva': {
          // shirt-man droplet — green gloss bead stretched along flight
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          ctx.fillStyle = '#7dffb8';
          ctx.beginPath(); ctx.ellipse(0, 0, 8, 5, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath(); ctx.arc(-2, -1.5, 1.8, 0, TAU); ctx.fill();
          break;
        }
        case 'prop': {
          // Jackie's stool — tumbling mini red stool
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#e8232f';
          ctx.beginPath(); ctx.roundRect(-10, -5, 20, 6, 2.5); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
          ctx.strokeStyle = '#a01020'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, 1); ctx.lineTo(-9, 8);
          ctx.moveTo(7, 1); ctx.lineTo(9, 8);
          ctx.moveTo(0, 1); ctx.lineTo(0, 8);
          ctx.stroke();
          break;
        }
        case 'homing': {
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          ctx.save();
          ctx.globalAlpha = 0.28; ctx.fillStyle = '#00e5ff';
          ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -7.5); ctx.lineTo(-5, 0); ctx.lineTo(-9, 7.5); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = 1;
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
        case 'windblade': {
          // 10號波 hurricane wind-blade — a curling crescent gust
          ctx.rotate(pr.rot);
          ctx.strokeStyle = 'rgba(159,216,255,0.45)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, 12, 0.6, Math.PI * 1.42); ctx.stroke();
          ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 12, 0.6, Math.PI * 1.42); ctx.stroke();
          ctx.fillStyle = 'rgba(234,246,255,0.95)';
          ctx.beginPath(); ctx.arc(Math.cos(0.6) * 12, Math.sin(0.6) * 12, 2.4, 0, TAU); ctx.fill();
          break;
        }
        case 'akround': {
          // gold-trimmed AK tracer — hot core with a brass tail
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          ctx.strokeStyle = 'rgba(255,196,0,0.5)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-4, 0); ctx.stroke();
          ctx.fillStyle = '#ffd54a';
          ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.6, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
          break;
        }
        case 'crescent': {
          // 刀氣 crescent blade wave — wide anime slash arc
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          ctx.strokeStyle = 'rgba(255,233,160,0.45)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(-13, 0, 23, -1.15, 1.15); ctx.stroke();
          ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(-13, 0, 23, -1.15, 1.15); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,42,133,0.85)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(-13, 0, 23, -1.15, 1.15); ctx.stroke();
          break;
        }
        case 'grenade': {
          /* Fragmentation grenade — the dashed RED RING is the exact
             blast radius (pr.blastR) the detonation resolves at, blinking
             faster as the fuse burns down. 1:1 telegraph-to-hitbox. */
          const fk = clamp(1 - pr.fuseT / pr.fuse, 0, 1);
          ctx.save();
          ctx.strokeStyle = `rgba(255,23,68,${0.3 + 0.45 * fk})`;
          ctx.lineWidth = 2.5 + 2 * fk;
          ctx.setLineDash([10, 8]); ctx.lineDashOffset = -pr.t * 70;
          ctx.beginPath(); ctx.arc(0, 0, pr.blastR, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#3f5a3c';
          ctx.beginPath(); ctx.ellipse(0, 0, 7, 9, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.fillStyle = '#2c3f2a';
          ctx.beginPath(); ctx.roundRect(-3, -12.5, 6, 5, 2); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
          if (Math.sin(pr.t * (14 + fk * 42)) > 0) {
            ctx.fillStyle = '#ffd54a';
            ctx.beginPath(); ctx.arc(0, -14, 2.2, 0, TAU); ctx.fill();
          }
          break;
        }
        case 'tag': {
          // PARKnSHOP discount tag — yellow-red price ticket
          ctx.rotate(pr.rot);
          ctx.fillStyle = '#ffc400';
          ctx.beginPath(); ctx.moveTo(-11, -7); ctx.lineTo(7, -7); ctx.lineTo(12, 0); ctx.lineTo(7, 7); ctx.lineTo(-11, 7); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
          ctx.fillStyle = '#e8232f';
          ctx.beginPath(); ctx.arc(7.5, 0, 2, 0, TAU); ctx.fill();
          ctx.fillStyle = INK; ctx.font = '700 7.5px Fredoka, "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(pr.txt || '$9.9', -2.5, 0.5);
          break;
        }
        case 'cart': {
          // runaway shopping cart — wire basket + black wheels
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
          ctx.fillStyle = 'rgba(222,232,240,0.94)';
          ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(12, -7); ctx.lineTo(10, 6); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#8fa3b8'; ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-11, -3); ctx.lineTo(11, -2);
          ctx.moveTo(-10.5, 1.5); ctx.lineTo(10.5, 2.5);
          ctx.moveTo(-4, -8); ctx.lineTo(-4, 6);
          ctx.moveTo(3, -7.5); ctx.lineTo(3, 6);
          ctx.stroke();
          ctx.fillStyle = INK;
          ctx.beginPath(); ctx.arc(-7, 9, 3, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(7, 9, 3, 0, TAU); ctx.fill();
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
      const rr = this._novaRadius(nf); // shared with the wavefront damage pass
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
      ctx.strokeStyle = z.poison ? 'rgba(120,255,85,0.28)' : 'rgba(0,229,255,0.28)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(z.x1, z.y1);
      const mx = (z.x1 + z.x2) / 2 + Math.sin(z.seed * 9) * 14, my = (z.y1 + z.y2) / 2 + Math.cos(z.seed * 7) * 14;
      ctx.lineTo(mx, my); ctx.lineTo(z.x2, z.y2);
      ctx.stroke();
      ctx.strokeStyle = z.poison ? '#78ff55' : '#9ff4ff'; ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.restore();
    }
    // dust tornado
    if (G.tornado) {
      const T = G.tornado, k = Math.min(1, T.t / 0.4);
      ctx.save(); ctx.translate(T.x, T.y); ctx.globalAlpha = 0.9 * k;
      // vacuum field ring — the projectile-clear radius the logic actually
      // checks, so the invisible clear field reads on the ground
      const tAo = aoeM(G);
      ctx.globalAlpha = 0.28 * k;
      ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 8, 192 * tAo, 192 * tAo * 0.72, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.9 * k;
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
      ctx.strokeStyle = 'rgba(0,230,118,0.26)'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.ellipse(0, 0, c.r, c.r * 0.82, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#00e676'; ctx.lineWidth = 4;
      ctx.stroke();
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
        ctx.strokeStyle = 'rgba(255,196,0,0.32)'; ctx.lineWidth = 6;
        ctx.strokeRect(-9, -13, 18, 26);
        ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 2.2;
        ctx.strokeRect(-9, -13, 18, 26);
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
        ctx.strokeStyle = 'rgba(255,223,158,0.3)'; ctx.lineWidth = 12 * bk + 5; ctx.lineCap = 'round';
        // beam length == distance to the target it bit (set at fire time)
        ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(bm.len || 380, -10); ctx.stroke();
        ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 6 * bk + 2;
        ctx.stroke();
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
    /* Hand pose offsets driven by the active primary FX — the held item
       winds up, raises, or thrusts WITH its own attack choreography. */
    const pose = this._handPose(G, p);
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
    // PRIMARY-ATTCH FX — drawn under the hand so the smear passes behind
    // the weapon itself but over the street.
    this._drawPrimaryFx(ctx, G, t);
    // ACTIVE weapon in hand — neon glow halo
    const spin = p.whirlT > 0 ? p.spin : 0;
    // pose.ang: the hand rides an FX-driven bearing (ox spin orbit)
    const ha = (pose.ang !== undefined ? pose.ang : p.aim + 0.9) - spin;
    const ra = (pose.ang !== undefined ? pose.ang : p.aim) - spin;
    const hx = p.x + Math.cos(ha) * 17 + pose.dx;
    const hy = p.y - 4 + Math.sin(ha) * 10 + pose.dy;
    ctx.save();
    ctx.translate(hx, hy);
    const wcol = WEAPONS[p.wpn].color;
    ctx.globalAlpha = 0.16 + 0.08 * Math.sin(t * 5);
    ctx.fillStyle = wcol;
    ctx.beginPath(); ctx.arc(5, 0, 22, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.3 + 0.14 * Math.sin(t * 5);
    ctx.beginPath(); ctx.arc(5, 0, 14, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ra + pose.rot);
    ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    this._wpnShape(ctx, p.wpn, t);
    ctx.restore();
  },

  /* ---------------- hand pose from the live primary FX ---------------- */
  _handPose(G, p) {
    let dx = 0, dy = 0, rot = 0, ang; // ang: FX-driven hand bearing (ox spin)
    for (const f of G.primaryFx) {
      const k = clamp(f.t / f.life, 0, 1);
      if (f.kind === 'cleaver') {
        // wind-up: hand drags back; strike: snaps forward past the aim
        const wk = f.impact / f.life;
        if (k < wk) { const u = k / wk; rot = -0.95 * f.dir * (u * u); dx = -4 * f.dir * u; }
        else { const u = (k - wk) / (1 - wk); const e = 1 - Math.pow(1 - u, 2.4); rot = f.dir * (-0.95 + 1.3 * e); dx = f.dir * (-4 + 9 * e); }
      } else if (f.kind === 'stool') {
        // raise overhead with the lift, snap down on the slam — the hand
        // slam spans exactly the remaining recovery window (k: wk → 1)
        const wk = f.impact / f.life;
        if (k < wk) { const u = k / wk; dy = -26 * u; rot = -0.7 * f.dir * u; }
        else { const u = clamp((k - wk) / (1 - wk), 0, 1); const e = u * u; dy = -26 + 30 * e; rot = -0.7 * f.dir + 1.2 * f.dir * e; }
      } else if (f.kind === 'oxc') {
        // deep raise, then the hand rides the blade's orbit through the whirl
        const wk = f.impact / f.life;
        ang = W._oxSpinAng(f, k); // SHARED transform — hand tracks the blade
        const u = k < wk ? k / wk : 1 - Math.min(1, ((k - wk) / (1 - wk)) * 4);
        dy = -18 * u; rot = -1.1 * f.dir * u;
      } else if (f.kind === 'duster') {
        // forward thrust with a snap recovery
        const e = 1 - Math.pow(1 - Math.min(1, k * 2.2), 3);
        dx = 10 * e * (1 - k * 0.5); rot = 0.28 * e * (1 - k);
      }
    }
    return { dx, dy, rot, ang };
  },

  /* ---------------- bespoke primary FX rendering (dispatch by kind) ---- */
  _drawPrimaryFx(ctx, G, t) {
    for (const f of G.primaryFx) {
      if (f.kind === 'cleaver') this._drawCleaverFx(ctx, G, f);
      else if (f.kind === 'stool') this._drawStoolFx(ctx, G, f);
      else if (f.kind === 'oxc') this._drawOxFx(ctx, G, f);
      else if (f.kind === 'duster') this._drawDusterFx(ctx, G, f);
    }
  },

  /* Neon cleaver — dual-tone neon ribbon + tube leading edge + glyph.
     Blade angle comes from the SHARED transform (W._cleaverAng) — the same
     function the sweep resolver reads, so smear and hitbox never diverge. */
  _drawCleaverFx(ctx, G, f) {
    const p = G.player;
    const k = clamp(f.t / f.life, 0, 1);
    const ang = W._cleaverAng(f, k);
    ctx.save(); ctx.translate(p.x, p.y - 6);
    // ribbon trail — tapered alternating neon segments behind the blade
    const segs = 9, span = 1.05;
    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const a = ang - f.dir * u * span;
      const b = ang - f.dir * Math.min(span, (i + 1.15) / segs * span);
      const fade = (1 - u) * (1 - u) * Math.min(1, k * 7);
      ctx.globalAlpha = fade * 0.5;
      ctx.strokeStyle = i % 2 ? '#ff2a85' : '#00e5ff';
      ctx.lineWidth = 15 * (1 - u) + 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, f.r * 0.78, a, b, f.dir > 0); ctx.stroke();
    }
    // leading edge — neon tube + hot core + riding cleaver glyph
    ctx.globalAlpha = Math.min(1, (1 - k) * 2.4 + 0.2);
    ctx.rotate(ang);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,42,133,0.28)'; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(f.r * 0.28, 0); ctx.lineTo(f.r * 0.97, 0); ctx.stroke();
    ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,229,255,0.4)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(f.r * 0.32, 0); ctx.lineTo(f.r * 0.95, 0); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.stroke();
    // small neon cleaver glyph riding the edge
    ctx.translate(f.r * 0.78, 0);
    ctx.fillStyle = '#ffd7ea';
    ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-8, -6, 16, 12, [2, 5, 5, 2]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a3050';
    ctx.beginPath(); ctx.roundRect(-13, -2.5, 6, 5, 2); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  },

  /* Folding stool — lift/fold → slam/unfold glyph + dust rings. Pose comes
     from the SHARED transform (W._stoolPose) — the same function the impact
     resolver reads for the damage circle, so the slam bites exactly where
     the seat visually touches down. Cracks and dust are ground-layer
     particles spawned on the impact frame. */
  _drawStoolFx(ctx, G, f) {
    const p = G.player;
    const pose = W._stoolPose(f, f.t);
    const { sx, sy, rot, fold } = pose;
    ctx.save(); ctx.translate(p.x, p.y - 6);
    // contact shadow tracking the stool's height
    const shA = !pose.ground ? 0.12 + 0.1 * clamp(f.t / f.lift, 0, 1) : 0.22;
    ctx.fillStyle = `rgba(8,5,18,${shA})`;
    ctx.beginPath(); ctx.ellipse(sx, 14, 15, 6, 0, 0, TAU); ctx.fill();
    // the stool glyph
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
    // folding legs (crossed, spread by `fold`)
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const lx = 12 * fold + 3, ly = 10 * fold + 2;
    ctx.beginPath();
    ctx.moveTo(-lx, 2); ctx.lineTo(lx, 2 + ly);
    ctx.moveTo(lx, 2); ctx.lineTo(-lx, 2 + ly);
    ctx.stroke();
    ctx.strokeStyle = '#8d5524'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-lx, 2); ctx.lineTo(lx, 2 + ly);
    ctx.moveTo(lx, 2); ctx.lineTo(-lx, 2 + ly);
    ctx.stroke();
    // red seat with rim highlight
    ctx.fillStyle = '#e8232f';
    ctx.beginPath(); ctx.roundRect(-15, -5, 30, 8, 4); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.roundRect(-11, -4, 10, 3, 1.5); ctx.fill();
    ctx.restore();
    // post-impact: twin dust rings expanding from the stool's landing point
    if (pose.ground) {
      const dk = clamp((f.t - f.impact) / (f.life - f.impact), 0, 1);
      const ix = sx, iy = sy; // the exact pose position the damage circle resolved at
      ctx.globalAlpha = (1 - dk) * 0.8;
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 4 * (1 - dk) + 1;
      const rr = 20 + dk * 90;
      ctx.beginPath(); ctx.ellipse(ix, iy + 6, rr, rr * 0.5, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 2.4 * (1 - dk) + 0.6;
      ctx.beginPath(); ctx.ellipse(ix, iy + 6, rr * 0.62, rr * 0.32, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  },

  /* Old ox cleaver — committed butcher whirl: orbit-ring guide, tapered
     smear ring, ghost blades stacked behind the leading edge, and the
     forged glyph riding the rim. Blade angle from the SHARED transform
     (W._oxSpinAng) — same source as the resolver, so the ring IS the
     hitbox. */
  _drawOxFx(ctx, G, f) {
    const p = G.player;
    const k = clamp(f.t / f.life, 0, 1);
    const ik = f.impact / f.life;
    const ang = W._oxSpinAng(f, k);
    const grow = Math.min(1, (k - ik) * 4 + 0.2); // trail charge
    ctx.save(); ctx.translate(p.x, p.y - 6);
    // orbit ring guide — the path the blade rides
    ctx.globalAlpha = k < ik ? 0.1 : 0.18;
    ctx.strokeStyle = '#e53950'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, f.r * 0.72, 0, TAU); ctx.stroke();
    // smear ring — thick tapered trail stacking up behind the blade
    const segs = 12, span = 2.4;
    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const a = ang - f.dir * u * span * grow;
      const b = ang - f.dir * Math.min(span, (i + 1.15) / segs * span) * grow;
      const fade = (1 - u) * (1 - u) * (k < ik ? 0.25 : 0.6);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = i % 2 ? '#e53950' : '#ffffff';
      ctx.lineWidth = 20 * (1 - u) + 4;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, f.r * 0.72, a, b, f.dir > 0); ctx.stroke();
    }
    // the butcher cleaver glyph — ghosts first, then the leading edge
    const blade = (a, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(f.r * 0.72, 0);
      // handle
      ctx.fillStyle = '#8d5524';
      ctx.beginPath(); ctx.roundRect(-16, -3, 12, 6, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      // forged blade with spine + edge highlights
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath(); ctx.roundRect(-4, -11, 22, 19, [2, 6, 6, 2]); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-1, 6); ctx.lineTo(15, 6.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,130,150,0.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-1, -8.5); ctx.lineTo(15, -8.5); ctx.stroke();
      ctx.restore();
    };
    if (k >= ik) {
      blade(ang - f.dir * 0.62 * grow, 0.14);
      blade(ang - f.dir * 0.4 * grow, 0.22);
      blade(ang - f.dir * 0.2 * grow, 0.34);
    }
    blade(ang, k < ik ? 0.95 : Math.min(1, (1 - k) * 3 + 0.3));
    ctx.restore(); ctx.globalAlpha = 1;
  },

  /* Feather duster — layered S-curve feather lash with wind streaks and
     a crack-star tip; plumage/dust particles were shed at snap time. */
  _drawDusterFx(ctx, G, f) {
    const p = G.player;
    const k = clamp(f.t / f.life, 0, 1);
    // snap out fast, hold, settle — extension from the SHARED transform
    // (W._dusterExt), the same reach the snap-frame line hit resolves at
    const ext = W._dusterExt(f, k);
    const sag = Math.sin(Math.min(1, k * 1.5) * Math.PI) * 44 * (1 - k * 0.55);
    const tipX = ext, tipY = sag * 0.35;
    ctx.save(); ctx.translate(p.x, p.y - 6); ctx.rotate(f.aim);
    ctx.lineCap = 'round';
    // under-shadow stroke
    ctx.globalAlpha = (1 - k * 0.7) * 0.4;
    ctx.strokeStyle = 'rgba(20,14,34,0.9)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(12, 3);
    ctx.quadraticCurveTo(ext * 0.5, sag + 3, tipX, tipY + 3); ctx.stroke();
    // main plumage lash
    ctx.globalAlpha = 1 - k * 0.55;
    ctx.strokeStyle = '#ff8ac2'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(12, 0);
    ctx.quadraticCurveTo(ext * 0.5, sag, tipX, tipY); ctx.stroke();
    // hot quill core
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, -1.5);
    ctx.quadraticCurveTo(ext * 0.5, sag - 2.5, tipX * 0.98, tipY - 1.5); ctx.stroke();
    // second flutter curve trailing the main lash
    ctx.globalAlpha = (1 - k) * 0.55;
    ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2.6;
    const fsag = sag * 1.5 + Math.sin(k * 14) * 6;
    ctx.beginPath(); ctx.moveTo(12, 2);
    ctx.quadraticCurveTo(ext * 0.42, fsag, tipX * 0.86, tipY + fsag * 0.3); ctx.stroke();
    // wind streaks fanning off the crack tip
    ctx.globalAlpha = (1 - k) * 0.8;
    ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wa = -0.5 + i * 0.5;
      ctx.beginPath();
      ctx.arc(tipX - 6, tipY, 12 + i * 5, wa - 0.42, wa + 0.42);
      ctx.stroke();
    }
    // air-crack star at the tip
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + k * 4;
      ctx.beginPath();
      ctx.moveTo(tipX + Math.cos(a) * 4, tipY + Math.sin(a) * 4);
      ctx.lineTo(tipX + Math.cos(a) * 13, tipY + Math.sin(a) * 13);
      ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  },

  /* ---------------- per-weapon vector shape at origin (facing +x) ---------------- */
  _wpnShape(ctx, wpn, t) {
    if (wpn === 0) {
      ctx.fillStyle = '#3a3050';
      ctx.beginPath(); ctx.roundRect(-4, -3, 10, 7, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.26; ctx.fillStyle = '#ff2a85';
      ctx.beginPath(); ctx.roundRect(1, -9, 28, 18, [3, 9, 9, 3]); ctx.fill();
      ctx.globalAlpha = 1;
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

  /* ============================================================
     DEBUG HITBOX OVERLAY — toggle with F3 (or window.G.dbgBoxes).
     Draws the LIVE collision geometry on top of the render pass so
     visual-to-collider alignment can be verified frame by frame:
       · enemy + player hurtboxes (thin white)
       · melee primaries — swept band this frame (red fill), blade ray,
         anticipation/active phase colouring, radial band edges
       · stool landing circle · duster whip capsule
       · projectile colliders · orbit / vortex / cage / nova wave /
         stove beam / tornado field / caltrop fields
     Zero cost when off — one flag check in the draw pass.
     ============================================================ */
  drawDebug(ctx, G, t) {
    const p = G.player;
    ctx.save();
    ctx.lineWidth = 1.4;
    // ---- enemy + player hurtboxes ----
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke();

    // ---- enemy attack descriptors (e.atkDbg — published by the
    //      sprint AI in the SAME frame the hitbox resolves) ----
    ctx.strokeStyle = 'rgba(255,45,90,0.9)';
    ctx.fillStyle = 'rgba(255,45,90,0.14)';
    ctx.lineWidth = 1.6;
    for (const e of G.enemies) {
      if (e.hp <= 0 || !e.atkDbg) continue;
      const db = e.atkDbg;
      if (db.kind === 'arc') {
        // swept band this frame — fill + leading-edge ray
        ctx.beginPath();
        ctx.arc(db.x, db.y, db.rO, db.lo, db.hi);
        ctx.arc(db.x, db.y, db.rI, db.hi, db.lo, true);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(db.x + Math.cos(db.hi) * db.rI, db.y + Math.sin(db.hi) * db.rI);
        ctx.lineTo(db.x + Math.cos(db.hi) * db.rO, db.y + Math.sin(db.hi) * db.rO);
        ctx.stroke();
      } else if (db.kind === 'lane') {
        ctx.save();
        ctx.translate(db.x, db.y); ctx.rotate(db.ang);
        ctx.strokeRect(db.r0 || e.r * 0.6, -db.w / 2, db.len, db.w);
        ctx.restore();
      } else if (db.kind === 'ring') {
        ctx.beginPath(); ctx.arc(db.x, db.y, db.r, 0, TAU); ctx.stroke();
      } else if (db.kind === 'sweep') {
        // circle + the rotating leg ray that IS the hitbox
        ctx.beginPath(); ctx.arc(db.x, db.y, db.r, 0, TAU); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(db.x, db.y);
        ctx.lineTo(db.x + Math.cos(db.ang) * db.r, db.y + Math.sin(db.ang) * db.r);
        ctx.stroke();
      } else if (db.kind === 'waves') {
        for (const r of db.rs) { ctx.beginPath(); ctx.arc(db.x, db.y, r, 0, TAU); ctx.stroke(); }
      } else if (db.kind === 'cone') {
        ctx.beginPath();
        ctx.moveTo(db.x, db.y);
        ctx.arc(db.x, db.y, db.r, db.ang - db.hw, db.ang + db.hw);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (db.kind === 'target') {
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(db.x, db.y, db.r, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(db.x - 14, db.y); ctx.lineTo(db.x + 14, db.y);
        ctx.moveTo(db.x, db.y - 14); ctx.lineTo(db.x, db.y + 14);
        ctx.stroke();
      } else if (db.kind === 'fly') {
        ctx.beginPath(); ctx.arc(db.x, db.y - (db.z || 0), db.r, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(db.x, db.y, 6, 0, TAU); ctx.stroke();
      }
    }
    ctx.lineWidth = 1.4;

    // ---- super boss hazards (G.shaz) — every telegraphed zone, lane
    //      and ring the Super Boss state machines publish, matched to
    //      the exact collision geometry their updates resolve ----
    ctx.strokeStyle = 'rgba(255,180,60,0.8)';
    ctx.fillStyle = 'rgba(255,180,60,0.10)';
    for (const hz of (G.shaz || [])) {
      if (hz.kind === 'field' || hz.kind === 'deed' || hz.kind === 'cashbag' || hz.kind === 'blast' || hz.kind === 'ember' || hz.kind === 'ringz' || hz.kind === 'smoke' || hz.kind === 'candle') {
        ctx.beginPath(); ctx.arc(hz.x, hz.y, Math.max(1, hz.r || 0), 0, TAU); ctx.stroke();
      } else if (hz.kind === 'lane' || hz.kind === 'firelane' || hz.kind === 'scaffold') {
        ctx.save(); ctx.translate(hz.x, hz.y); ctx.rotate(hz.ang || 0);
        ctx.strokeRect(0, -(hz.w || 0) / 2, hz.len || 0, hz.w || 0);
        ctx.restore();
      } else if (hz.kind === 'block') {
        ctx.strokeRect(hz.x - hz.w / 2, hz.y - hz.h / 2, hz.w, hz.h);
      }
    }

    // ---- melee primary FX ----
    for (const f of G.primaryFx) {
      const k = clamp(f.t / f.life, 0, 1);
      const wk = f.impact / f.life;
      if (f.mode === 'sweep') {
        const active = k >= wk;
        // full swept path (thin reference arc between the radial band edges)
        ctx.strokeStyle = 'rgba(255,180,60,0.35)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 6, f.rInner, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y - 6, f.rOuter, 0, TAU); ctx.stroke();
        if (active && f._dbgLo !== undefined) {
          // band swept THIS frame — filled, plus the blade ray at its leading edge
          ctx.fillStyle = 'rgba(255,45,90,0.16)';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 6, f.rOuter, f._dbgLo, f._dbgHi);
          ctx.arc(p.x, p.y - 6, f.rInner, f._dbgHi, f._dbgLo, true);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,45,90,0.95)'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(f._dbgAng) * f.rInner, p.y - 6 + Math.sin(f._dbgAng) * f.rInner);
          ctx.lineTo(p.x + Math.cos(f._dbgAng) * f.rOuter, p.y - 6 + Math.sin(f._dbgAng) * f.rOuter);
          ctx.stroke(); ctx.lineWidth = 1.4;
        } else {
          // anticipation — blade position, no hits armed yet
          const ang = f.angFn(f, k);
          ctx.strokeStyle = 'rgba(255,213,74,0.75)';
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(ang) * f.rInner, p.y - 6 + Math.sin(ang) * f.rInner);
          ctx.lineTo(p.x + Math.cos(ang) * f.rOuter, p.y - 6 + Math.sin(ang) * f.rOuter);
          ctx.stroke();
        }
      } else if (f.kind === 'stool') {
        // impact circle at the stool's landing pose (resolved once, on touchdown)
        const pose = W._stoolPose(f, f.t);
        const ix = p.x + pose.sx, iy = p.y - 6 + pose.sy;
        const cr = 120 * primaryAoeM(G, 5);
        ctx.strokeStyle = pose.ground ? 'rgba(255,45,90,0.95)' : 'rgba(255,213,74,0.7)';
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(ix, iy, cr, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(ix, iy, 4, 0, TAU); ctx.stroke(); // exact landing point
      } else if (f.kind === 'duster') {
        // whip capsule at the CURRENT rendered extension
        const ext = W._dusterExt(f, k);
        const dx = Math.cos(f.aim), dy = Math.sin(f.aim);
        const wdt = 33 * (f.ao || 1);
        ctx.strokeStyle = k >= wk ? 'rgba(255,45,90,0.95)' : 'rgba(255,213,74,0.7)';
        ctx.beginPath();
        ctx.moveTo(p.x + dx * 12 - dy * wdt, p.y - 6 + dy * 12 + dx * wdt);
        ctx.lineTo(p.x + dx * ext - dy * wdt, p.y - 6 + dy * ext + dx * wdt);
        ctx.lineTo(p.x + dx * ext + dy * wdt, p.y - 6 + dy * ext - dx * wdt);
        ctx.lineTo(p.x + dx * 12 + dy * wdt, p.y - 6 + dy * 12 - dx * wdt);
        ctx.closePath(); ctx.stroke();
      }
    }

    // ---- projectiles ----
    ctx.strokeStyle = 'rgba(0,229,255,0.55)';
    for (const pr of projPool.active) {
      if (!pr.alive) continue;
      const zz = (pr.kind === 'curry' || pr.kind === 'siumai' || pr.kind === 'chair' || pr.kind === 'bottle' || pr.kind === 'prop') ? pr.z : 0;
      ctx.beginPath(); ctx.arc(pr.x, pr.y - zz, pr.r, 0, TAU); ctx.stroke();
    }

    // ---- skill fields ----
    ctx.strokeStyle = 'rgba(125,255,184,0.5)';
    if (G.belt.indexOf(2) !== -1) { // orbiting talisman hitboxes
      const n = 3 + (G.fanN || 0);
      for (let i = 0; i < n; i++) {
        const a = G.orb.ang + (i / n) * TAU;
        ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 84, p.y - 6 + Math.sin(a) * 84, 13, 0, TAU); ctx.stroke();
      }
    }
    if (G.vortex) { // vortex (drawn ellipse 0.75 squash)
      ctx.beginPath(); ctx.ellipse(G.vortex.x, G.vortex.y, G.vortex.r, G.vortex.r * 0.75, 0, 0, TAU); ctx.stroke();
    }
    for (const c of G.cages) { // bagua cage (drawn ellipse 0.82 squash)
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.82, 0, 0, TAU); ctx.stroke();
    }
    if (G.novaFx) { // nova wavefront — the live damage radius
      ctx.strokeStyle = 'rgba(255,45,90,0.9)';
      ctx.beginPath(); ctx.arc(G.novaFx.x, G.novaFx.y, this._novaRadius(G.novaFx), 0, TAU); ctx.stroke();
    }
    if (G.stove) { // stove beams (damage range ring + each drawn beam)
      ctx.strokeStyle = 'rgba(125,255,184,0.5)';
      ctx.beginPath(); ctx.arc(G.stove.x, G.stove.y, 505, 0, TAU); ctx.stroke();
      for (const bm of G.stove.beams) {
        ctx.save(); ctx.translate(G.stove.x, G.stove.y); ctx.rotate(bm.ang);
        ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(bm.len || 380, -10); ctx.stroke();
        ctx.restore();
      }
    }
    if (G.tornado) { // tornado vacuum clear field
      ctx.strokeStyle = 'rgba(125,255,184,0.5)';
      ctx.beginPath(); ctx.ellipse(G.tornado.x, G.tornado.y + 8, 192 * aoeM(G), 192 * aoeM(G) * 0.72, 0, 0, TAU); ctx.stroke();
    }
    for (const cd of G.caltrops) { // caltrop slow/damage carpet
      ctx.strokeStyle = 'rgba(125,255,184,0.5)';
      ctx.beginPath(); ctx.arc(cd.x, cd.y, cd.r, 0, TAU); ctx.stroke();
    }

    // ---- screen-space label ----
    ctx.restore();
    ctx.save();
    ctx.font = '700 13px Fredoka, "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(18,13,29,0.85)';
    const label = 'HITBOX DEBUG · F3 — red = active strike band · yellow = anticipation · white = hurtboxes';
    ctx.strokeText(label, 14, G.vh - 24);
    ctx.fillStyle = '#7dffb8';
    ctx.fillText(label, 14, G.vh - 24);
    ctx.restore();
  },
};

W.projPool = projPool;
W.spawnProj = spawnProj;
W.projectiles = () => projPool.active; // live barrage list — Li's Force Field curves rounds through it
export default W;
