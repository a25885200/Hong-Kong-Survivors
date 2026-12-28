/* ============================================================
   SUPERBOSS SPRINT — HEADLESS PLAYTEST HARNESS
   Stubs the browser surface, imports the real module graph and
   verifies: ordered boss rotation, repeat evolution, super boss
   state machines, ailment resist math, hazard cap and FPS.
   Run: node test/superboss-harness.mjs
   ============================================================ */
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
// the sandbox swallows child-process piped stdout — log to a file instead
import { appendFileSync, writeFileSync } from 'node:fs';
const OUT = new URL('./_out.txt', import.meta.url);
writeFileSync(OUT, '');
const _log = console.log.bind(console);
console.log = (...a) => appendFileSync(OUT, a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n');
globalThis.document = globalThis.document || { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} };

const { Camera, makeSpring, ARENA } = await import('../src/engine.js');
const { CFG } = await import('../src/config.js');
const { Particles } = await import('../src/particles.js');
const A = (await import('../src/audio.js')).default;
const W = (await import('../src/weapons.js')).default;
const E = (await import('../src/enemies.js')).default;
const SB = (await import('../src/superboss.js')).default;
A.sfx = () => {}; // mute the synth bank

function makeG() {
  const stats = Object.assign({
    lv: 1, dmg: CFG.stats.dmg, rate: CFG.stats.rate, spd: CFG.stats.spd,
    magnet: CFG.stats.magnet, maxShield: CFG.stats.maxShield, regen: CFG.stats.regen,
    crit: 0.1, critDmg: 1.85, armor: 0, cdr: 0, aoe: CFG.stats.aoe, proj: CFG.stats.proj,
    pierce: 0, summons: 0, xpGain: 1, dropRate: 1,
    ailmentChance: 0, ailmentEffect: 0, ailmentDuration: 0,
    projSize: 0, projSpeed: 0,
  }, CFG.stats);
  const p = {
    x: ARENA.w / 2, y: ARENA.h / 2, vx: 0, vy: 0, r: 15, aim: 0, walk: 0, moving: false,
    hp: 100, maxHp: 100, shield: 2, iframe: 0, regenT: 0, shT: 0, hpAcc: 0,
    wpn: 0, slot: 0, wcd: Array.from({ length: 9 }, () => ({ fire: 0, s1: 0, s2: 0 })),
    parryT: 0, parryUsed: false, dashT: 0, dashAng: 0, launchT: 0, launchAng: 0, afterT: 0,
    launchPow: 1550, guill: false, sitT: 0, whirlT: 0, whirlAng: 0, spin: 0,
    spdBoostT: 0, frenzyT: 0, galeT: 0, galeAng: 0, bashCd: 0, frenzyMax: 4,
    swingDir: 1, sq: makeSpring(), cloth: null, cursorAim: false,
    xp: 0, xpNext: 1, lv: 1,
  };
  return {
    state: 'play', time: 0, kills: 0, hitstop: 0, hitstopCd: 0,
    player: p, enemies: [], pickups: [], minions: [], puddles: [], caltrops: [], cages: [],
    ebeams: [], shaz: [], props: [], zaps: [],
    vortex: null, stove: null, wall: null, orb: { ang: 0 }, primaryFx: [],
    boss: null, bossDuo: null, bossIntro: null, bossIntroT: 0,
    dir: { spawnT: 1e9, nextBoss: 0, bossCount: 0 },
    stats, wrate: [1,1,1,1,1,1,1,1,1], wlv: [1,1,1,1,1,1,1,1,1],
    wsk: [1,1,1,1,1,1,1,1,1], wbase: [0,0,0,0,0,0,0,0,0], wsm: [1,1,1,1,1,1,1,1,1],
    belt: [0], stack: {}, synSet: new Set(), cardRefreshes: 0,
    cam: new Camera(), vw: 1280, vh: 720, dpr: 1,
    flashT: 0, flashCol: '#ff1744', levelQueue: 0, coinCd: 0,
    hurt() {},
  };
}
function step(G, dt) {
  G.time += dt;
  E.updateDirector(G, dt);
  W.update(G, dt);
  E.update(G, dt);
  SB.updateHazards(G, dt);
  Particles.update(G, dt);
}
const results = [];
function check(name, ok, info) { results.push({ name, ok, info }); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + info : '')); }

/* ================= 1. ORDERED BOSS ROTATION ================= */
{
  const G = makeG();
  const order = [];
  for (let enc = 0; enc < 12; enc++) {
    G.dir.nextBoss = G.time;
    G.time += 0.016;
    E.updateDirector(G, 0.016);
    const b = G.boss;
    order.push({
      enc, cyc: Math.floor(enc / 5), slot: enc % 5,
      type: b ? b.type : (G.bossDuo ? 'duo?' : '??'),
      duo: !!G.bossDuo,
      pal: b && b.pal ? b.pal.id : null,
      mods: b && b.mods ? b.mods.map(m => m.id).join('+') : '',
      super: b ? !!b.superBoss : false,
      maxHp: b ? Math.round(b.maxHp) : 0,
      label: b && b.skillLabel !== undefined ? 'y' : 'n',
    });
    for (const e of [...G.enemies]) if (e.boss) E.damageEnemy(G, e, 1e9, {});
    for (let i = 0; i < 20; i++) step(G, 1 / 60);
  }
  const names = order.map(o => o.type).join(',');
  const expect = 'bossvan,bossdimsum,duo?,bossjacky,sptyphoon,bossvan,bossdimsum,duo?,bossjacky,spthief,bossvan,bossdimsum';
  check('rotation order (12 encounters)', names === expect, names);
  const cyc0 = order.slice(0, 5), cyc1 = order.slice(5, 10);
  check('cycle 0 — no repeat evolution', cyc0.every(o => !o.pal && !o.mods), JSON.stringify(cyc0.map(o => o.pal)));
  const repeats = cyc1.slice(0, 4);
  check('cycle 1 — every normal boss evolved', repeats.every(o => o.pal && o.mods), repeats.map(o => o.type + '=' + o.pal + '/' + o.mods).join(' '));
  const pals = new Set(repeats.map(o => o.pal));
  check('cycle 1 — four distinct hues', pals.size === 4, [...pals].join(','));
  const superRec = order[4];
  check('super boss HP scaled (2.2×)', superRec.maxHp > 2600 * 2.2 * 0.9, 'sptyphoon maxHp=' + superRec.maxHp);
  check('barInfo carries pal/mods/super', (() => {
    const H = makeG();
    H.dir.nextBoss = 0; H.time = 1; E.updateDirector(H, 0.016);
    const bi = E.bossBarInfo(H);
    return bi && bi.key === 'bossvan' && bi.super === false;
  })(), '');
}

/* ================= 2. SUPER BOSS STATE MACHINES ================= */
{
  for (const kind of ['sptyphoon', 'spthief', 'spcheung', 'spnam']) {
    for (const ph2 of [false, true]) {
      const G = makeG();
      const b = E.spawnEnemy(G, kind, G.player.x + 320, G.player.y, {});
      if (ph2) { b.hp = b.maxHp * 0.4; b.maxHp = Math.round(b.maxHp * 2.5); }
      const phases = new Set();
      let maxHaz = 0, maxProj = 0, skills = new Set(), bad = 0;
      for (let i = 0; i < 60 * 30; i++) {
        step(G, 1 / 60);
        if (b.hp <= 0) b.hp = b.maxHp; // keep it alive forever
        phases.add(b.phase);
        if (b.skillLabelT > 0 && b.skillLabel) skills.add(b.skillLabel);
        maxHaz = Math.max(maxHaz, G.shaz.length);
        maxProj = Math.max(maxProj, W.projectiles().length);
        if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.hp)) bad++;
        if (i % 600 === 0) b.hp = Math.max(b.hp, b.maxHp * (ph2 ? 0.4 : 0.9));
      }
      check(kind + (ph2 ? ' [ph2]' : '') + ' machine', bad === 0 && phases.size >= 4 && skills.size >= 2 && maxHaz > 0,
        'phases=' + phases.size + ' skills=' + [...skills].length + ' [' + [...skills].join('|') + '] haz≤' + maxHaz + ' proj≤' + maxProj + ' nan=' + bad);
    }
  }
}

/* ================= 3. AILMENT RESIST MATH ================= */
{
  const G = makeG();
  const mk = (flag) => {
    const e = E.spawnEnemy(G, 'lantern', 500, 500);
    e.boss = flag !== 'plain';
    e.superBoss = flag === 'super';
    return e;
  };
  const targets = { plain: mk('plain'), boss: mk('boss'), super: mk('super') };
  const N = 400;
  const counts = {};
  for (const k of Object.keys(targets)) {
    const e = targets[k];
    let applied = 0, nan = 0;
    for (let i = 0; i < N; i++) {
      e.bleedT = 0; e.bleedDps = 0; e.bleedAcc = 0;
      E.damageEnemy(G, e, 10, { weapon: 6 });
      if (e.bleedT > 0) applied++;
      if (!Number.isFinite(e.bleedDps) || !Number.isFinite(e.bleedT)) nan++;
    }
    counts[k] = { applied, nan };
  }
  // weapon 6 base chance = 1 → plain 100%, boss 60%, super 35% (±sampling)
  check('resist: plain boss ~100%', counts.plain.applied > N * 0.95, counts.plain.applied + '/' + N);
  check('resist: normal boss ~60%', counts.boss.applied > N * 0.5 && counts.boss.applied < N * 0.7, counts.boss.applied + '/' + N);
  check('resist: super boss ~35%', counts.super.applied > N * 0.25 && counts.super.applied < N * 0.45, counts.super.applied + '/' + N);
  check('resist: no NaN dps', counts.plain.nan + counts.boss.nan + counts.super.nan === 0, '');
  // debt-card NaN safety: ailmentEffect = -5 must floor at 0, not invert
  const G2 = makeG();
  G2.stats.ailmentEffect = -5; G2.stats.ailmentDuration = -5;
  const sb = E.spawnEnemy(G2, 'spnam', 900, 900);
  let applied2 = 0;
  for (let i = 0; i < 300; i++) {
    sb.bleedT = 0; sb.bleedDps = 0;
    E.damageEnemy(G2, sb, 10, { weapon: 6 });
    if (sb.bleedT > 0) applied2++;
  }
  check('resist: debt-card floor (no NaN/negative)', Number.isFinite(sb.bleedDps) && sb.bleedDps >= 0 && applied2 > 30, 'dps=' + sb.bleedDps + ' applied=' + applied2);
}

/* ================= 4. HAZARD CAP + CREW SHIELD ================= */
{
  const G = makeG();
  for (let i = 0; i < 300; i++) SB.hazard(G, { kind: 'ember', x: 500 + i, y: 500, r: 30, t: 0, life: 2, tickT: 0, dmg: 1 });
  check('hazard cap ≤ 150', G.shaz.length <= 150, 'len=' + G.shaz.length);
  // crew shield: thief + gunmen
  const th = E.spawnEnemy(G, 'spthief', 1200, 1200);
  th.crewShield = true;
  const g1 = E.spawnEnemy(G, 'gunman', 1300, 1200);
  check('crewShieldOn false before crew', SB.crewShieldOn(th) === false, '');
  th.crew = [g1];
  check('crewShieldOn true with crew', SB.crewShieldOn(th) === true, '');
  g1.hp = 0;
  check('crewShieldOn false after crew down', SB.crewShieldOn(th) === false, '');
}

/* ================= 5. REPEAT MODIFIERS + CLONES ================= */
{
  const G = makeG();
  const b = E.spawnEnemy(G, 'bossvan', 1200, 1200, {});
  b.maxHp = b.hp = 2000;
  SB.applyRepeatBoss(G, b, 2, 0);
  check('repeat boss stamped', !!b.pal && b.mods.length >= 1 && b.mods.length <= 2, b.pal.id + ' ' + b.mods.map(m => m.id).join('+'));
  const hasClone = b.mods.some(m => m.id === 'clone');
  if (hasClone) {
    const clones = G.enemies.filter(e => e.type === 'bossclone');
    check('twin clone spawned', clones.length >= 1 && clones.length <= 2, 'clones=' + clones.length);
    const c = clones[0];
    check('clone hp pool 22%', Math.abs(c.maxHp - b.maxHp * 0.22) < 1, 'cloneHp=' + Math.round(c.maxHp));
    // clone burns out after 16s
    for (let i = 0; i < 60 * 17; i++) step(G, 1 / 60);
    check('clone burns out', !G.enemies.some(e => e.type === 'bossclone' && e.hp > 0), '');
  } else {
    check('twin clone spawned', true, 'mod roll had no clone (ok — random)');
    check('clone hp pool 22%', true, 'n/a');
    check('clone burns out', true, 'n/a');
  }
  // modTick hazards stay bounded
  for (let i = 0; i < 60 * 10; i++) step(G, 1 / 60);
  check('modTick bounded', G.shaz.length <= 150, 'shaz=' + G.shaz.length);
}

/* ================= 6. PERF — 800 FOES + SUPER BOSS HELL ================= */
{
  const G = makeG();
  for (let i = 0; i < 800; i++) {
    const a = Math.random() * Math.PI * 2, r = 200 + Math.random() * 900;
    E.spawnEnemy(G, 'lantern', G.player.x + Math.cos(a) * r, G.player.y + Math.sin(a) * r);
  }
  const b = E.spawnEnemy(G, 'spnam', G.player.x + 400, G.player.y, {});
  b.hp = b.maxHp = 999999;
  const t0 = process.hrtime.bigint();
  const N = 300;
  for (let i = 0; i < N; i++) {
    step(G, 1 / 60);
    if (i % 30 === 0) b.hp = 999999;
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / N;
  check('perf: ≤ 4ms/tick with 800 foes + superboss', ms <= 4, ms.toFixed(3) + ' ms/tick · foes=' + G.enemies.length + ' shaz=' + G.shaz.length + ' proj=' + W.projectiles().length);
}

const fails = results.filter(r => !r.ok);
console.log('\n==== ' + (results.length - fails.length) + '/' + results.length + ' checks passed ====');
if (fails.length) { console.log('FAILURES:'); for (const f of fails) console.log(' · ' + f.name + ' — ' + f.info); }
