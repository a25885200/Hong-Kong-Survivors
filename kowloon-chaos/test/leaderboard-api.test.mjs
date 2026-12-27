/* ============================================================
   LEADERBOARD API — server-side integration tests.

   Spawns the real server.mjs in a temp cwd (ROOT = process.cwd())
   and verifies: store init, GET/POST shapes, validation &
   sanitization, rank tie-breaks, top-100 trim under 120 CONCURRENT
   submissions, JSON integrity after concurrent writes, corrupt-store
   quarantine, and restart persistence.

   Run: node test/leaderboard-api.test.mjs
   ============================================================ */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(fileURLToPath(import.meta.url), '..');
const SERVER_SRC = join(HERE, '..', 'server.mjs');
const TMP = join(HERE, '..', 'data', '_apitest');
const DATA = join(TMP, 'data');
const FILE = join(DATA, 'leaderboard.json');
const PORT = 8791;
const BASE = `http://127.0.0.1:${PORT}`;

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (info ? '  — ' + info : '')); }
}

/* ---- server lifecycle ---- */
function startServer() {
  const child = spawn(process.execPath, [join(TMP, 'server.mjs')], {
    cwd: TMP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore',
  });
  return child;
}
async function waitUp(ms = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const r = await fetch(BASE + '/api/leaderboard'); if (r.ok) return true; } catch { /* down */ }
    await new Promise(r => setTimeout(r, 60));
  }
  return false;
}
const get = () => fetch(BASE + '/api/leaderboard').then(r => r.json());
const post = (body) => fetch(BASE + '/api/leaderboard', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
}).then(async r => ({ status: r.status, data: await r.json() }));
const readStore = () => JSON.parse(readFileSync(FILE, 'utf8'));

/* ---- fixtures ---- */
const mk = (name, secs, kills, extra = {}) => ({ name, survivalSeconds: secs, kills, level: 5, bossKills: 0, weapons: [], ...extra });

/* ================= suite ================= */
rmSync(TMP, { recursive: true, force: true });
mkdirSync(DATA, { recursive: true });
copyFileSync(SERVER_SRC, join(TMP, 'server.mjs'));

console.log('— boot (fresh store)');
let srv = startServer();
check('server boots + store auto-inits', await waitUp());
check('data/leaderboard.json created as []', existsSync(FILE) && readFileSync(FILE, 'utf8').trim() === '[]');
let g = await get();
check('GET empty board → ok/total/entries', g.ok === true && g.total === 0 && Array.isArray(g.entries) && g.entries.length === 0);

console.log('— single submit (spec example)');
let r = await post(mk('Test Uncle', 872, 1420, { level: 28, bossKills: 4, weapons: ['cleaver', 'mahjong', 'bottle'] }));
check('POST → 200 ok', r.status === 200 && r.data.ok === true);
check('entry schema complete', ['id','name','survivalSeconds','minsFormatted','weapons','kills','level','bossKills','createdAt'].every(k => k in r.data.entry));
check('minsFormatted 872 → "14m 32s"', r.data.entry.minsFormatted === '14m 32s', r.data.entry.minsFormatted);
check('rank #1 returned', r.data.rank === 1);
check('weapons passed through', JSON.stringify(r.data.entry.weapons) === JSON.stringify(['cleaver','mahjong','bottle']));
check('file written (1 entry)', readStore().length === 1);

console.log('— validation & sanitization');
const RAW_NAME = '  ' + 'A'.repeat(200) + '\u0000\u001Ftabbed' + '\u007F' + '名' + '字'.repeat(300) + '  ';
r = await post({ name: RAW_NAME, survivalSeconds: -5, kills: -9, level: 0, bossKills: -1, weapons: ['cleaver','cleaver','waffle','fan','mahjong','slipper','stool','oxc','bottle','duster','<img src=x onerror=alert(1)>', 42, null] });
const san = r.data.entry;
// expected = control chars stripped → trimmed → capped at 255 code points
const EXPECT_NAME = [...RAW_NAME.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim()].slice(0, 255).join('');
check('name trimmed + control chars stripped', san.name === EXPECT_NAME, JSON.stringify(san.name.slice(0, 12)) + '…');
check('name capped at 255 code points', [...san.name].length === 255, String([...san.name].length));
check('negative survival → 0', san.survivalSeconds === 0 && san.minsFormatted === '0m 00s');
check('negative kills → 0', san.kills === 0);
check('level 0 → 1', san.level === 1);
check('negative bossKills → 0', san.bossKills === 0);
check('weapons: valid · deduped · capped at 4 · junk dropped', JSON.stringify(san.weapons) === JSON.stringify(['cleaver','waffle','fan','mahjong']), JSON.stringify(san.weapons));
r = await post('not json at all {{{');
check('invalid JSON body → 400', r.status === 400 && r.data.ok === false);
r = await post({});
check('empty object → defaults (name, 0m 00s, Lv.1)', r.data.entry.name === '無名街霸' && r.data.entry.minsFormatted === '0m 00s' && r.data.entry.level === 1, r.data.entry.name);
r = await post({ name: '   ', survivalSeconds: 10, kills: 1 });
check('blank name → street default', r.data.entry.name === '無名街霸');

console.log('— ranking & tie-breaks');
r = await post(mk('Slowpoke', 100, 50));
check('worse run → rank 2 (behind 872s, ahead of 0s)', r.data.rank === 2, 'rank ' + r.data.rank);
r = await post(mk('TieBreaker B', 100, 900));
check('tie on time, higher kills → rank 2', r.data.rank === 2, 'rank ' + r.data.rank);
r = await post(mk('TieBreaker C', 100, 900));
check('exact tie → earlier createdAt wins (rank 2, B pushed to 3)', r.data.rank === 3, 'rank ' + r.data.rank);
g = await get();
check('GET sorted: survival desc, kills desc', g.entries.every((e, i) => i === 0 || (g.entries[i-1].survivalSeconds > e.survivalSeconds || (g.entries[i-1].survivalSeconds === e.survivalSeconds && g.entries[i-1].kills >= e.kills))));

console.log('— routes & guards');
let rf = await fetch(BASE + '/api/nope');
check('unknown api route → 404 JSON', rf.status === 404 && (await rf.json()).ok === false);
rf = await fetch(BASE + '/data/leaderboard.json');
check('store hidden from static serving → 404', rf.status === 404);
rf = await fetch(BASE + '/api/leaderboard', { method: 'DELETE' });
check('wrong method → 405', rf.status === 405);

console.log('— 120 CONCURRENT submissions → top-100 trim, zero corruption');
const burst = Array.from({ length: 120 }, (_, i) => post(mk('Burst ' + i, 1000 + i, i * 3)));
const burstRes = await Promise.all(burst);
check('all 120 POSTs answered ok', burstRes.every(x => x.status === 200 && x.data.ok === true));
const store = readStore();
check('store trimmed to exactly 100', store.length === 100, 'len=' + store.length);
check('store sorted desc after burst', store.every((e, i) => i === 0 || store[i-1].survivalSeconds >= e.survivalSeconds));
check('top run is Burst 119 (1119s)', store[0].name === 'Burst 119', store[0].name);
check('no tmp files left behind', readdirSync(DATA).filter(f => f.endsWith('.tmp')).length === 0, readdirSync(DATA).join(','));
/* Rank invariants that hold regardless of arrival order:
      · every rank sits inside [1, 120]
      · for ranks inside the top 100, the reported rank equals the
        entry's index in the returned sorted board + 1
      · the trimmed store holds exactly the 100 best runs:
        bursts 119..20 (all 1000s+ beat the old 872/100/0 top) */
const rankOk = burstRes.every(x => x.data.rank >= 1 && x.data.rank <= 123 &&
  (x.data.rank > 100 || x.data.entries.findIndex(e => e.id === x.data.entry.id) + 1 === x.data.rank));
check('rank in [1..120] + matches returned board position', rankOk);
check('store[99] is Burst 20 (exact top-100 cut)', store[99].name === 'Burst 20', store[99].name);
const distinctRanks = new Set(burstRes.map(x => x.data.rank));
check('ranks reported: 1 present, all valid', distinctRanks.has(1) && [...distinctRanks].every(v => v >= 1 && v <= 120));

console.log('— restart persistence');
srv.kill();
await new Promise(res => setTimeout(res, 350));
srv = startServer();
check('server restarts', await waitUp());
g = await get();
check('100 entries survive restart', g.total === 100 && g.entries.length === 100, 'total=' + g.total);
check('top entry intact', g.entries[0].name === 'Burst 119');

console.log('— corrupt store quarantine');
srv.kill();
await new Promise(res => setTimeout(res, 350));
writeFileSync(FILE, '{"broken": true,,,');
srv = startServer();
check('server boots over corrupt store', await waitUp());
g = await get();
check('corrupt store → fresh [] board', g.ok === true && g.total === 0);
check('corrupt file quarantined beside store', readdirSync(DATA).some(f => f.includes('.corrupt.')), readdirSync(DATA).join(','));
srv.kill();

console.log('\n' + (fail === 0 ? 'ALL GREEN' : 'FAILURES PRESENT') + ` — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);