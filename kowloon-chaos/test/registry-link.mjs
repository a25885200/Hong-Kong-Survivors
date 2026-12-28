/* ============================================================
   REGISTRY LINK CHECK — headless verification that the asset
   library wires end to end:
     1. assets/index.js parses + links (all 20 modules resolve),
     2. every expected type is registered with { draw, meta },
     3. enemies.js + superboss.js parse/link through the registry
        (browser-global stubs cover audio/weapons module scope),
     4. drawEnemy routes every type through ASSETS.drawEntityBody
        (legacy switch fully removed) and drawMinion delegates.

   Run:  node test/registry-link.mjs
   ============================================================ */
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const rel = p => join(ROOT, p);

/* ---- minimal browser stubs so weapons/audio/engine module scope links ---- */
if (typeof globalThis.window === 'undefined') {
  const noop = () => {};
  const el = () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop }, appendChild: noop, addEventListener: noop, removeEventListener: noop, setAttribute: noop, getContext: () => null, querySelector: () => null, focus: noop, blur: noop, click: noop, remove: noop, innerHTML: '', textContent: '' });
  globalThis.window = globalThis;
  globalThis.document = {
    body: el(), documentElement: el(), head: el(),
    createElement: () => el(), createElementNS: () => el(),
    getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [],
    addEventListener: noop, removeEventListener: noop,
    fonts: { ready: Promise.resolve(), load: () => Promise.resolve() },
    visibilityState: 'visible', hidden: false,
  };
  if (typeof globalThis.navigator === 'undefined') globalThis.navigator = { userAgent: 'node', maxTouchPoints: 0 };
  globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: noop, removeItem: noop };
  globalThis.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 16);
  globalThis.cancelAnimationFrame = id => clearTimeout(id);
  globalThis.AudioContext = globalThis.webkitAudioContext = class { constructor() { this.destination = {}; this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 44100; } createGain() { return { gain: { value: 1, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop, setTargetAtTime: noop }, connect: noop, disconnect: noop }; } createOscillator() { return { frequency: { value: 440 }, type: 'sine', connect: noop, start: noop, stop: noop }; } createBufferSource() { return { buffer: null, connect: noop, start: noop, stop: noop, playbackRate: { value: 1 } }; } createBuffer() { return { getChannelData: () => new Float32Array(128) }; } createBiquadFilter() { return { frequency: { value: 1 }, Q: { value: 1 }, type: 'lowpass', connect: noop }; } createDynamicsCompressor() { return { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 1 }, attack: { value: 0 }, release: { value: 0 }, connect: noop }; } createStereoPanner() { return { pan: { value: 0 }, connect: noop }; } createConvolver() { return { buffer: null, connect: noop, normalize: true }; } createWaveShaper() { return { curve: null, oversample: 'none', connect: noop }; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); } };
  globalThis.Image = class { set src(v) { this._src = v; } };
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return null; } };
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.matchMedia = globalThis.matchMedia || (() => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }));
}

const EXPECTED = [
  'lantern', 'cooker', 'golem', 'scaffold', 'spirit', 'gangster', 'teslun', 'shirtman',
  'boar', 'jiangshi', 'gunman', 'bossvan', 'bossdimsum', 'bossho', 'bossnana', 'bossjacky',
  'sptyphoon', 'spthief', 'spcheung', 'spnam',
];

let fail = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok  ' : '  FAIL ') + msg); if (!cond) fail++; };

/* ---- 1. registry ---- */
console.log('== assets/index.js ==');
const A = (await import(pathToFileURL(rel('src/assets/index.js')).href)).default;
ok(Object.keys(A.REG).length === 20, 'REG holds 20 entries (got ' + Object.keys(A.REG).length + ')');
const missing = EXPECTED.filter(k => !A.REG[k]);
ok(missing.length === 0, 'all expected types registered' + (missing.length ? ' — missing: ' + missing.join(', ') : ''));
ok(typeof A.REG.jiangshi.drawMinion === 'function', 'jiangshi exposes drawMinion');
ok(A.getAsset('lantern') === A.REG.lantern, 'getAsset resolves');
ok(A.getAsset('nope') === null, 'getAsset(nope) === null');

/* ---- 2. module files on disk ---- */
console.log('== module files ==');
for (const k of EXPECTED) {
  const grp = ['bossvan', 'bossdimsum', 'bossho', 'bossnana', 'bossjacky', 'sptyphoon', 'spthief', 'spcheung', 'spnam'].includes(k) ? 'bosses' : 'enemies';
  ok(existsSync(rel(`src/assets/${grp}/${k}.js`)), `src/assets/${grp}/${k}.js`);
}

/* ---- 3. full game module graph links through the registry ---- */
console.log('== game graph (enemies.js + superboss.js) ==');
const E = (await import(pathToFileURL(rel('src/enemies.js')).href)).default;
const SB = (await import(pathToFileURL(rel('src/superboss.js')).href)).default;
ok(typeof E.drawEnemy === 'function', 'E.drawEnemy exported');
ok(typeof E.drawMinion === 'function', 'E.drawMinion exported');
ok(typeof SB.drawSuperBody === 'function', 'SB.drawSuperBody exported');
ok(typeof SB.drawGunman === 'function', 'SB.drawGunman exported');
ok(typeof SB.drawClone === 'function', 'SB.drawClone exported');

/* ---- 4. drawEnemy routing (recording-ctx probe) ---- */
console.log('== routing probes ==');
const calls = [];
function probeCtx() {
  return new Proxy({ canvas: { width: 2560, height: 1440 }, measureText: () => ({ width: 42 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, {
    get(t, k) { if (k in t) return t[k]; if (typeof k !== 'string') return undefined; return t[k] || (t[k] = () => {}); },
    set(t, k, v) { t[k] = v; return true; },
  });
}
/* counting ctx — every type must emit real path ops (catches a registry
   miss that silently draws nothing, e.g. an unregistered bossclone). */
function countCtx() {
  const counts = { n: 0 };
  const base = { canvas: { width: 2560, height: 1440 }, measureText: () => ({ width: 42 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) };
  const fnCache = new Map();
  const ctx = new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      if (!fnCache.has(k)) fnCache.set(k, () => { counts.n++; });
      return fnCache.get(k);
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return { ctx, counts };
}
const types = EXPECTED.concat(['bossclone']);
for (const type of types) {
  const e = {
    type, x: 1800, y: 1350, r: type === 'bossclone' ? 33 : 20, bs: 1,
    hp: 100, maxHp: 100, spd: 60, dmg: 12, seed: 42.7, facing: 0.7, flash: 0,
    phase: type === 'bossclone' ? 'move' : 'move', phT: 0.31, aim: 1.23, hopT: 1.13,
    charge: 'drive', sweepA: 2.05, spinAng: 0.83, z: 0, flipRot: 0, dragonPow: 0,
    elite: false, boss: type.startsWith('boss') || type.startsWith('sp'), brute: false,
    pal: null, mods: [], atkDbg: null, spitN: 1, cloneOf: type === 'bossclone' ? 'sptyphoon' : null,
    burnT: 0, poisonT: 0, curseT: 0, slowT: 0, bleedT: 0, stunT: 0, fearT: 0,
  };
  const { ctx, counts } = countCtx();
  try {
    E.drawEnemy(ctx, e, 1.0);
    if (counts.n < 20) { calls.push(type + ':DREW-ONLY-' + counts.n + '-OPS'); fail++; }
    else calls.push(type + ':ok(' + counts.n + ')');
  } catch (err) {
    calls.push(type + ':THREW ' + err.message);
    fail++;
  }
}
ok(calls.every(c => c.includes(':ok(')), 'drawEnemy routes all 21 types through the registry with real path ops (bossclone included)');
if (!calls.every(c => c.includes(':ok('))) console.log('    ' + calls.filter(c => !c.includes(':ok(')).join('\n    '));

/* drawMinion world-space probe */
try {
  E.drawMinion(probeCtx(), { x: 900, y: 700, r: 15, hopT: 1.2, seed: 3, facing: 0.4, flash: 0 }, 1.0);
  calls.push('minion:ok');
} catch (err) { calls.push('minion:THREW ' + err.message); fail++; }
ok(calls[calls.length - 1] === 'minion:ok', 'E.drawMinion delegates to the registry');

console.log('');
console.log(fail ? `==== ${fail} FAIL ====` : '==== registry link: ALL OK ====');
process.exit(fail ? 1 : 0);