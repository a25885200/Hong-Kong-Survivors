/* ============================================================
   BROWSER E2E CHECK — CDP end-to-end probe for the asset library
   wiring. Attaches to a Chrome instance launched with
   --remote-debugging-port=9223 pointed at http://127.0.0.1:8765
   and:
     1. boots the page, collecting console/log/exception errors,
     2. drives every registry type through drawEntityBody on a
        REAL canvas with a counting context (per-type op counts),
     3. clicks #btn-start, spawns the 11 standard enemies + 4
        super bosses + a jiangshi minion around the player,
     4. toggles F3 (dbgBoxes) and captures screenshots:
        test/_boot.png · test/_play.png · test/_dbg.png
   Run:  node test/browser-check.mjs
   ============================================================ */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PORT = 9223;
const GAME = 'http://127.0.0.1:8765/';

/* ---------------- attach ---------------- */
let page = null;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
    if (page) break;
  } catch {}
  await new Promise(r => setTimeout(r, 500));
}
if (!page) { console.log('NO CDP PAGE TARGET'); process.exit(1); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws open failed')); });

let idc = 0;
const pending = new Map();
const errors = [];
ws.onmessage = ev => {
  const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
  if (m.id !== undefined && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id); pending.delete(m.id);
    if (m.error) rej(new Error(m.error.message)); else res(m.result);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errors.push('EXCEPTION: ' + ((d.exception && d.exception.description) || d.text || '?').slice(0, 400));
  } else if (m.method === 'Log.entryAdded') {
    const en = m.params.entry;
    if (en.level === 'error' || en.level === 'warning') errors.push(en.level.toUpperCase() + ': ' + en.text.slice(0, 300) + (en.url ? '  @ ' + en.url : ''));
  } else if (m.method === 'Runtime.consoleAPICalled') {
    const ty = m.params.type;
    if (ty === 'error' || ty === 'warning') errors.push('console.' + ty + ': ' + m.params.args.map(a => (a.value !== undefined ? a.value : (a.description || ''))).join(' ').slice(0, 300));
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++idc; pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('EVAL: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
  return r.result ? r.result.value : undefined;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(ROOT, 'test', name), Buffer.from(r.data, 'base64'));
  console.log('  saved test/' + name);
};

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');

/* ---------------- 1. boot ---------------- */
await send('Page.navigate', { url: GAME });
await new Promise(r => setTimeout(r, 4000));
await evaluate('document.fonts.ready.then(() => true)');
await shot('_boot.png');
console.log('== boot screenshot captured ==');

/* ---------------- 2. registry probe on a real canvas ---------------- */
const probe = await evaluate(`(async () => {
  const A = await import('/src/assets/index.js');
  const E = await import('/src/enemies.js');
  const SB = await import('/src/superboss.js');
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
  const raw = cv.getContext('2d');
  const counts = { n: 0 };
  const ctx = new Proxy(raw, {
    get(t, k) { const v = t[k]; if (typeof v === 'function') return function (...a) { counts.n++; return v.apply(t, a); }; return v; },
    set(t, k, v) { t[k] = v; return true; }
  });
  function ent(type, phase, bs) {
    return { type, x: 960, y: 540, vx: 0, vy: 0, kx: 0, ky: 0, r: 30, bs: bs || 1, hp: 100, maxHp: 100, spd: 60, dmg: 12, xp: 1, kb: 100,
      facing: 0.7, flash: 0, stunT: 0, hitCd: 0, seed: 42.7, phase, phT: 0.31, aim: 1.23, charge: 'drive', hopT: 1.13, atkCd: 1, tickT: 0,
      sweepHit: false, sweepA: 2.05, spinAng: 0.83, spinA: 1.55, z: 0, tx: 0, ty: 0, flipRot: 0.92, punchSide: 1, punchN: 2, punchT: 0.1,
      rings: [], dragonPow: 2, elite: false, boss: false, brute: false, shield: false, superBoss: false, pal: null, mods: [], atkDbg: null,
      spitN: 1, propN: 1, lifeT: 9, cloneOf: null, burnT: 0, poisonT: 0, curseT: 0, slowT: 0, bleedT: 0, fearT: 0 };
  }
  const CASES = [
    ['lantern', 'move', 1], ['cooker', 'move', 1], ['golem', 'move', 1], ['scaffold', 'move', 1], ['spirit', 'tele', 1],
    ['gangster', 'slash', 1], ['teslun', 'run', 1], ['shirtman', 'whip', 1], ['boar', 'charge', 1], ['jiangshi', 'move', 1], ['gunman', 'aim', 1],
    ['bossvan', 'move', 1], ['bossdimsum', 'move', 1], ['bossho', 'sweep', 56 / 34], ['bossnana', 'wave', 52 / 30], ['bossjacky', 'flykick', 54 / 30],
    ['sptyphoon', 'squall', 62 / 44], ['spthief', 'spray', 56 / 40], ['spcheung', 'market', 58 / 42], ['spnam', 'dragon', 56 / 40],
  ];
  const out = {};
  for (const [type, phase, bs] of CASES) {
    const e = ent(type, phase, bs);
    if (phase === 'flykick') e.z = 42;
    e.boss = type.startsWith('boss') || type.startsWith('sp');
    counts.n = 0;
    ctx.save(); ctx.translate(e.x, e.y); A.drawEntityBody(ctx, e, 2.13, false); ctx.restore();
    out[type] = counts.n;
  }
  const bc = ent('bossclone', 'move', 0.82); bc.cloneOf = 'sptyphoon'; bc.boss = true;
  counts.n = 0; ctx.save(); ctx.translate(960, 540); SB.drawClone(ctx, bc, 2.13, false); ctx.restore();
  out.bossclone = counts.n;
  counts.n = 0; E.drawMinion(ctx, { x: 960, y: 540, r: 15, hopT: 1.2, seed: 3, facing: 0.4, flash: 0 }, 2.13);
  out.jiangshiMinion = counts.n;
  const gm = ent('gunman', 'aim', 1);
  counts.n = 0; ctx.save(); ctx.translate(960, 540); SB.drawGunman(ctx, gm, 2.13, false); ctx.restore();
  out.gunmanSB = counts.n;
  const de = ent('golem', 'move', 1);
  counts.n = 0; ctx.save(); ctx.translate(960, 540); E.drawEnemy(ctx, de, 2.13); ctx.restore();
  out.drawEnemyGolem = counts.n;
  return JSON.stringify(out);
})()`);
const probeOut = JSON.parse(probe);
const zero = Object.entries(probeOut).filter(([, v]) => v < 20);
console.log('== registry probe (real canvas) ==');
console.log('  ' + Object.entries(probeOut).map(([k, v]) => k + '=' + v).join('  '));
if (zero.length) console.log('  LOW-OP WARN: ' + zero.map(([k, v]) => k + '=' + v).join(', '));

/* ---------------- 3. start the run + spawn the roster ---------------- */
await evaluate("document.getElementById('btn-start').click(); true");
await new Promise(r => setTimeout(r, 900));
const spawnInfo = await evaluate(`(() => {
  const G = window.G, EC = window.EC, UI = window.UI;
  if (!G || !EC) return 'NO HANDLES';
  G.stats.xpGain = 0; // kills must not pop the level-up draft over the shot
  const cx = 1800, cy = 1350;
  const kinds = ['lantern', 'cooker', 'golem', 'scaffold', 'spirit', 'gangster', 'teslun', 'shirtman', 'boar', 'gunman', 'jiangshi'];
  const sups = ['sptyphoon', 'spthief', 'spcheung', 'spnam'];
  kinds.forEach((k, i) => {
    const a = i * Math.PI * 2 / kinds.length - Math.PI / 2;
    EC.spawnEnemy(G, k, cx + Math.cos(a) * 300, cy + Math.sin(a) * 300);
  });
  sups.forEach((k, i) => {
    const a = i * Math.PI * 2 / sups.length + Math.PI / 4;
    EC.spawnEnemy(G, k, cx + Math.cos(a) * 560, cy + Math.sin(a) * 560);
  });
  G.minions.push({ x: cx + 130, y: cy - 130, vx: 0, vy: 0, r: 15, hp: 70, maxHp: 70, dmg: 14, spd: 150, t: 18, hopT: 1.1, seed: 3, facing: 0.4, flash: 0, target: null, atkCd: 0 });
  // close any draft/reveal overlay that opened during the wait
  if (G.state !== 'play') { if (UI.hideLevelUp) UI.hideLevelUp(); G.state = 'play'; G.levelQueue = 0; }
  return JSON.stringify({ state: G.state, enemies: G.enemies.length, minions: G.minions.length });
})()`);
console.log('== run started, roster spawned: ' + spawnInfo);
await new Promise(r => setTimeout(r, 1600));
await shot('_play.png');

/* ---------------- 4. F3 hitbox overlay ---------------- */
const key = (type, k) => send('Input.dispatchKeyEvent', {
  type: type === 'down' ? 'rawKeyDown' : 'keyUp',
  key: k, code: k,
  windowsVirtualKeyCode: k === 'F3' ? 112 : 0, nativeVirtualKeyCode: k === 'F3' ? 112 : 0,
});
await key('down', 'F3');
await key('up', 'F3');
await new Promise(r => setTimeout(r, 700));
await shot('_dbg.png');
const dbg = await evaluate('window.G.dbgBoxes');
console.log('== F3 dbgBoxes = ' + dbg);

/* ---------------- report ---------------- */
const dedup = new Map();
for (const e of errors) {
  const k = e.slice(0, 110);
  dedup.set(k, (dedup.get(k) || 0) + 1);
}
console.log('== console/log issues: ' + errors.length + ' raw, ' + dedup.size + ' unique ==');
for (const [k, n] of [...dedup.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log('  x' + n + '  ' + k);
ws.close();
process.exit(0);
