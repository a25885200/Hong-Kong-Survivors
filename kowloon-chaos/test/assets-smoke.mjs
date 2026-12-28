/* ============================================================
   ASSET SMOKE HARNESS — headless verification for the asset
   library (src/assets/**). Stubs the canvas 2D surface with a
   recording-free Proxy, imports every asset module, and drives
   each entity's draw() through EVERY state-machine phase ×
   flash × palette, asserting:
     1. the module exports { meta, draw } with a matching type,
     2. draw() never throws on any phase,
     3. draw() is pure — the entity object is never mutated.

   Run:  node test/assets-smoke.mjs            (all types)
         node test/assets-smoke.mjs enemies    (enemies group)
         node test/assets-smoke.mjs bosses     (bosses group)
         node test/assets-smoke.mjs lantern boar spnam
   ============================================================ */
import { readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const H = (await import(pathToFileURL(join(ROOT, 'src/assets/art-helpers.js')).href)).default;

/* ---------------- Proxy canvas stub ---------------- */
function makeCtx() {
  const grad = { addColorStop() {} };
  const base = {
    canvas: { width: 2560, height: 1440 },
    measureText: () => ({ width: 42 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createConicGradient: () => grad,
    createPattern: () => ({}),
    getLineDash: () => [],
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    isPointInPath: () => false,
    isPointInStroke: () => false,
  };
  const fnCache = new Map();
  return new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      if (!fnCache.has(k)) fnCache.set(k, () => {});
      return fnCache.get(k);
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const ctx = makeCtx();

/* ---------------- entity specs: radius, design scale, phases ---------------- */
const SPECS = {
  /* --- standard enemies (assets/enemies/) --- */
  lantern:   { r: 14, group: 'enemies', phases: ['move'] },
  cooker:    { r: 16, group: 'enemies', phases: ['move'] },
  golem:     { r: 30, group: 'enemies', phases: ['move'] },
  scaffold:  { r: 44, group: 'enemies', phases: ['move'] },
  spirit:    { r: 26, group: 'enemies', phases: ['move', 'tele', 'fire'] },
  gangster:  { r: 18, group: 'enemies', phases: ['move', 'tele', 'slash', 'rec'] },
  teslun:    { r: 34, group: 'enemies', phases: ['move', 'tele', 'run', 'rec'] },
  shirtman:  { r: 17, group: 'enemies', phases: ['move', 'wtele', 'whip', 'sptele', 'spit', 'rec'] },
  boar:      { r: 24, group: 'enemies', phases: ['move', 'tele', 'charge', 'rec'] },
  jiangshi:  { r: 15, group: 'enemies', phases: ['move'] },
  gunman:    { r: 20, group: 'enemies', phases: ['move', 'aim'] },
  /* --- milestone bosses (assets/bosses/) --- */
  bossvan:    { r: 64, group: 'bosses', phases: ['move'], charge: ['drive', 'tele', 'run', 'rec'] },
  bossdimsum: { r: 76, group: 'bosses', phases: ['move'] },
  bossho:     { r: 56, bs: 56 / 34, group: 'bosses', phases: ['move', 'flareTele', 'flare', 'sweepTele', 'sweep', 'dashTele', 'dash', 'rec'] },
  bossnana:   { r: 52, bs: 52 / 30, group: 'bosses', phases: ['move', 'waveTele', 'wave', 'spotTele', 'rec'] },
  bossjacky:  { r: 54, bs: 54 / 30, group: 'bosses', phases: ['move', 'flurryTele', 'flurry', 'kickTele', 'flykick', 'propTele', 'prop', 'flip', 'rec'] },
  /* --- super bosses (assets/bosses/) --- */
  sptyphoon: { r: 62, bs: 62 / 44, group: 'bosses', phases: ['move', 'squallTele', 'squall', 'fieldTele', 'field', 'scaffTele', 'scaff', 'eyeTele', 'eye', 'rec'] },
  spthief:   { r: 56, bs: 56 / 40, group: 'bosses', phases: ['move', 'sprayTele', 'spray', 'nadeTele', 'nade', 'dashTele', 'dash', 'crewTele', 'crew', 'rec'] },
  spcheung:  { r: 58, bs: 58 / 42, group: 'bosses', phases: ['move', 'marketTele', 'market', 'saleTele', 'sale', 'propTele', 'prop', 'rentTele', 'rent', 'rec'] },
  spnam:     { r: 56, bs: 56 / 40, group: 'bosses', phases: ['move', 'callTele', 'call', 'fireTele', 'fire', 'stormTele', 'storm', 'slashTele', 'slash', 'dragonTele', 'dragon', 'rec'] },
};

function makeEntity(type, spec, phase, extra) {
  const e = {
    type, x: 1800, y: 1350, vx: 0, vy: 0, kx: 0, ky: 0,
    r: spec.r, bs: spec.bs || 1,
    hp: 100, maxHp: 100, spd: 60, dmg: 12, xp: 1, kb: 100,
    facing: 0.7, flash: 0, stunT: 0, hitCd: 0, seed: 42.7,
    phase, phT: 0.31, aim: 1.23, charge: null,
    hopT: 1.13, atkCd: 1, tickT: 0, sweepHit: false,
    sweepA: 2.05, spinAng: 0.83, spinA: 1.55, z: 0,
    tx: 1930, ty: 1420, flipRot: 0.92, punchSide: 1, punchN: 2, punchT: 0.1,
    rings: [{ r: 130, hit: false }, { r: 64, hit: false }],
    dragonPow: 0, elite: false, boss: false, brute: false, shield: false,
    superBoss: false, pal: null, mods: [], atkDbg: null, spitN: 1, propN: 1,
    lifeT: 9, cloneOf: null,
  };
  if (extra) extra(e, phase);
  return e;
}

const PHASE_EXTRA = {
  bossvan: (e, phase, spec) => { e.charge = spec.charge ? spec.charge[(e.seed * 7 | 0) % spec.charge.length] : null; },
  bossjacky: (e, phase) => {
    if (phase === 'flykick') e.z = 42;
    if (phase === 'flip') e.flipRot = 2.4;
  },
  spnam: (e, phase) => {
    if (phase === 'dragon' || phase === 'slash' || phase === 'storm') e.dragonPow = 2.5;
  },
};

/* ---------------- deep equality (mutation check) ---------------- */
function deepEq(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (typeof a !== 'object') return Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b));
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) { if (!kb.includes(k)) return false; if (!deepEq(a[k], b[k])) return false; }
  return true;
}

/* ---------------- discover modules ---------------- */
const filter = process.argv.slice(2);
const groups = new Set(['enemies', 'bosses']);
const types = [];
for (const a of filter) {
  if (groups.has(a)) { for (const k in SPECS) if (SPECS[k].group === a) types.push(k); }
  else if (SPECS[a]) types.push(a);
  else { console.log('WARN  unknown filter token: ' + a); }
}
if (!types.length) for (const k in SPECS) types.push(k);

async function findModule(type) {
  for (const g of ['enemies', 'bosses']) {
    const p = join(ROOT, 'src/assets', g, type + '.js');
    if (existsSync(p)) return pathToFileURL(p).href;
  }
  return null;
}

/* ---------------- run ---------------- */
const TIMES = [0.37, 2.13, 5.71];
const PALS = [null, { id: 'violet', cn: '霓虹紫電', en: 'NEON VIOLET', col: '#b388ff', rgb: '179,136,255' }];
let pass = 0, fail = 0;
const failures = [];

for (const type of types) {
  const spec = SPECS[type];
  const url = await findModule(type);
  if (!url) { failures.push(type + ' — module file missing'); fail++; console.log('MISS  ' + type); continue; }
  let mod;
  try { mod = (await import(url)).default; }
  catch (err) { failures.push(type + ' — import failed: ' + err.message); fail++; console.log('ERR   ' + type + '  import: ' + err.message); continue; }
  if (!mod || typeof mod.draw !== 'function' || !mod.meta || mod.meta.type !== type) {
    failures.push(type + ' — bad export shape (need default { meta: { type }, draw })');
    fail++; console.log('SHAPE ' + type); continue;
  }
  let localPass = 0, localFail = 0;
  for (const phase of spec.phases) {
    for (const tt of TIMES) {
      for (const fl of [false, true]) {
        for (const pal of PALS) {
          const extra = PHASE_EXTRA[type];
          const e = makeEntity(type, spec, phase, extra ? (ee, ph) => extra(ee, ph, spec) : null);
          e.pal = pal; e.flash = fl ? 0.05 : 0;
          const snap = JSON.parse(JSON.stringify(e));
          try {
            mod.draw(ctx, e, tt, fl, H);
            if (type === 'jiangshi' && typeof mod.drawMinion === 'function') {
              const m = { x: 900, y: 700, r: 15, hopT: 1.2, seed: 3, facing: 0.4, flash: 0 };
              mod.drawMinion(ctx, m, tt);
            }
            if (!deepEq(snap, JSON.parse(JSON.stringify(e)))) throw new Error('entity mutated by draw()');
            pass++; localPass++;
          } catch (err) {
            fail++; localFail++;
            const msg = type + ' [' + phase + ' t=' + tt + ' flash=' + fl + ' pal=' + (pal ? pal.id : 'none') + '] — ' + err.message;
            failures.push(msg);
          }
        }
      }
    }
  }
  console.log((localFail ? 'FAIL' : 'PASS') + '  ' + type.padEnd(11) + '  ' + localPass + ' draws' + (localFail ? '  (' + localFail + ' failed)' : ''));
}

/* ---------------- clone shades (bossclone → parent asset) ---------------- */
if (!filter.length || filter.some(a => a === 'bosses' || a === 'all' || ['sptyphoon', 'spthief', 'spcheung', 'spnam', 'bossclone'].includes(a))) {
  for (const parent of ['sptyphoon', 'spthief', 'spcheung', 'spnam']) {
    const purl = await findModule(parent);
    if (!purl) continue;
    const pmod = (await import(purl)).default;
    const cloneType = 'bossclone';
    const spec = { r: 40 * 0.82, bs: (40 * 0.82) / 40, group: 'bosses', phases: ['move'] };
    for (const tt of TIMES) {
      for (const fl of [false, true]) {
        const e = makeEntity(cloneType, spec, 'move');
        e.cloneOf = parent; e.r = spec.r; e.bs = spec.bs;
        const snap = JSON.parse(JSON.stringify(e));
        try {
          // mirror assets/index.js drawClone: alpha flicker + violet shade
          pmod.draw(ctx, e, tt, fl, H);
          if (!deepEq(snap, JSON.parse(JSON.stringify(e)))) throw new Error('clone parent mutated entity');
          pass++;
        } catch (err) { fail++; failures.push('bossclone(' + parent + ') — ' + err.message); }
      }
    }
  }
  console.log('done  clone shades');
}

console.log('');
console.log('==== ' + pass + ' passed, ' + fail + ' failed ====');
for (const f of failures.slice(0, 24)) console.log('  ✗ ' + f);
process.exit(fail ? 1 : 0);
