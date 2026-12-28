/* ============================================================
   RENDERER BROWSER CHECK — CDP screenshot tour of the new HK
   streetscape. Attaches to Chrome on :9223 (launched against
   http://127.0.0.1:8765), starts a run, then teleports the
   player + camera through six vantage points and captures each:
     _r0_boot.png    menu over the fresh bake
     _r1_plaza.png   octopus medallion plaza (spawn point)
     _r2_avenue.png  N-S avenue: crosswalks, tactile strips, mouth
     _r3_corner.png  SW corner tong-lau block + neon
     _r4_facade.png  top facade close-up + hazard tape
     _r5_ew.png      E-W avenue west run + corner
     _r6_edge.png    left-edge hazard tape at close range
     _r7_roster.png  enemy roster for scale on the plaza
     _r8_dbg.png     F3 hitbox parity overlay
   Plus a console/log issue sweep.
   Run:  node test/renderer-check.mjs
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

/* helpers */
const wait = ms => new Promise(r => setTimeout(r, ms));
/* teleport player + snap camera */
const teleport = (x, y) => evaluate(`(() => {
  const G = window.G;
  G.player.x = ${x}; G.player.y = ${y}; G.player.vx = 0; G.player.vy = 0;
  G.cam.snap(G.player, G.vw, G.vh);
  return G.state;
})()`);
/* close any draft/reveal overlay that wandered over the shot */
const calm = () => evaluate(`(() => {
  const G = window.G, UI = window.UI;
  if (G.state !== 'play') { if (UI.hideLevelUp) UI.hideLevelUp(); G.state = 'play'; G.levelQueue = 0; }
  return G.state;
})()`);

/* ---------------- 0. boot ---------------- */
await send('Page.navigate', { url: GAME });
await wait(4200);
await evaluate('document.fonts.ready.then(() => true)');
const bootInfo = await evaluate(`(() => {
  const G = window.G;
  return JSON.stringify({ state: G.state, props: G.props ? G.props.length : -1, vw: G.vw, vh: G.vh });
})()`);
console.log('== boot: ' + bootInfo);
await shot('_r0_boot.png');

/* ---------------- 1. start the run ---------------- */
await evaluate("document.getElementById('btn-start').click(); true");
await wait(1100);
await evaluate('window.G.stats.xpGain = 0; true');
console.log('== state after start: ' + await evaluate('window.G.state'));

/* ---------------- 2. tour ---------------- */
const tour = [
  ['_r1_plaza.png', 1800, 1350],
  ['_r2_avenue.png', 1800, 640],
  ['_r3_corner.png', 430, 2290],
  ['_r4_facade.png', 1800, 150],
  ['_r5_ew.png', 760, 1350],
  ['_r6_edge.png', 90, 1350],
];
for (const [name, x, y] of tour) {
  await teleport(x, y);
  await wait(420);
  await calm();
  await shot(name);
}

/* ---------------- 3. roster for scale + F3 parity ---------------- */
await teleport(1800, 1350);
await wait(300);
const spawnInfo = await evaluate(`(() => {
  const G = window.G, EC = window.EC;
  const kinds = ['lantern', 'cooker', 'golem', 'scaffold', 'spirit', 'gangster', 'teslun', 'shirtman'];
  kinds.forEach((k, i) => {
    const a = i * Math.PI * 2 / kinds.length - Math.PI / 2;
    EC.spawnEnemy(G, k, 1800 + Math.cos(a) * 320, 1350 + Math.sin(a) * 320);
  });
  G.minions.push({ x: 1800 + 120, y: 1350 - 150, vx: 0, vy: 0, r: 15, hp: 70, maxHp: 70, dmg: 14, spd: 150, t: 30, hopT: 1.1, seed: 3, facing: 0.4, flash: 0, target: null, atkCd: 0 });
  return JSON.stringify({ state: G.state, enemies: G.enemies.length, minions: G.minions.length });
})()`);
console.log('== roster: ' + spawnInfo);
await wait(1500);
await calm();
await shot('_r7_roster.png');

const key = (type, k) => send('Input.dispatchKeyEvent', {
  type: type === 'down' ? 'rawKeyDown' : 'keyUp',
  key: k, code: k,
  windowsVirtualKeyCode: k === 'F3' ? 114 : 0, nativeVirtualKeyCode: k === 'F3' ? 114 : 0,
});
await key('down', 'F3');
await key('up', 'F3');
await wait(700);
await shot('_r8_dbg.png');
console.log('== F3 dbgBoxes = ' + await evaluate('window.G.dbgBoxes'));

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