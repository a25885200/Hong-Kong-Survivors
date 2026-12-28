/* ============================================================
   PERFORMANCE REGRESSION HARNESS — spatial-query correctness and
   exact normal-enemy cap behavior.
   Run: node test/performance-harness.mjs
   ============================================================ */
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.document = { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} };

const { ARENA, EnemySpatialGrid, dist2 } = await import('../src/engine.js');
const { CFG } = await import('../src/config.js');
const E = (await import('../src/enemies.js')).default;

let pass = 0;
const check = (condition, label) => {
  if (!condition) throw new Error('FAIL ' + label);
  pass++;
  console.log('PASS ' + label);
};

{
  const G = {
    time: 0,
    enemies: Array.from({ length: CFG.enemy.cap }, (_, i) => ({ hp: 1, x: i, y: i })),
    dir: { spawnT: 0, nextBoss: Infinity, bossCount: 0 },
  };
  check(E.spawnEnemy(G, 'lantern', 100, 100) === null, 'spawnEnemy rejects a normal spawn at cap');
  E.updateDirector(G, 1 / 60);
  check(G.enemies.length === CFG.enemy.cap, 'director does not spawn beyond the cap');
}

{
  const grid = new EnemySpatialGrid(ARENA.w, ARENA.h);
  const enemies = Array.from({ length: 400 }, (_, i) => ({
    id: i,
    x: (i * 197) % ARENA.w,
    y: (i * 311) % ARENA.h,
    r: i % 4 === 0 ? 56 : 18,
    hp: 1,
  }));
  grid.build(enemies);

  let exactHitsKept = true;
  let candidateOrderKept = true;
  let localQueryIsSmaller = true;
  for (const [x, y, radius] of [[128, 128, 96], [1780, 1300, 260], [3500, 2600, 320]]) {
    const candidates = grid.query(x, y, radius);
    const set = new Set(candidates);
    const expected = enemies.filter(e => dist2(x, y, e.x, e.y) <= (radius + e.r) ** 2);
    exactHitsKept &&= expected.every(e => set.has(e));
    candidateOrderKept &&= candidates.every((e, i) => i === 0 || candidates[i - 1].id < e.id);
    localQueryIsSmaller &&= candidates.length < enemies.length;
  }
  check(exactHitsKept, 'broad phase retains every possible circle hit, including boundaries');
  check(candidateOrderKept, 'candidate order matches the original enemy order');
  check(localQueryIsSmaller, 'localized queries omit distant enemies');
}

console.log(`${pass} passed`);
