/* ============================================================
   RENDERER SMOKE — headless canvas probe for the new streetscape
   renderer. Stubs document.createElement, runs initGround +
   genProps + every draw path through a counting-ctx proxy and
   asserts: bake dimensions, prop placement rules, op volume on
   ground/props/player/pickups, hazard tape per edge, neon
   flicker spots, and the pattern cache.
   Run: node test/renderer-smoke.mjs   (from kowloon-chaos/)
   ============================================================ */
function mkCtx(cv) {
  const store = { canvas: cv };
  let n = 0;
  const grad = { addColorStop() {} };
  store.__count = () => n;
  if (cv) cv.__count = () => n;
  return new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => { n++; return grad; };
      if (k === 'createPattern') return () => { n++; return { __pattern: true }; };
      if (k === 'measureText') return () => { n++; return { width: 12 }; };
      return (...a) => { n++; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const madeCanvases = [];
globalThis.document = {
  createElement() {
    const cv = { width: 0, height: 0, tagName: 'CANVAS' };
    cv.getContext = () => mkCtx(cv);
    madeCanvases.push(cv);
    return cv;
  },
};

const mod = await import('../src/renderer.js');
const R = mod.default;
const { drawShadow, makeCloth, updateCloth, drawPlayer, drawPickup, genProps, drawProps, drawCloth } = mod;

let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) { pass++; console.log('  ok  ' + label); } else { fail++; console.log('  FAIL ' + label); } };

/* ---------- 1. initGround ---------- */
console.log('[initGround]');
R.initGround();
ok(madeCanvases.length >= 1, 'ground canvas created');
const gcv = madeCanvases[0];
ok(gcv.width === 3980 && gcv.height === 3080, `ground canvas is 3980x3080 (got ${gcv.width}x${gcv.height})`);
ok(gcv.__count() > 3000, `ground bake issued ${gcv.__count()} ops`);

/* ---------- 2. genProps placement rules ---------- */
console.log('[genProps]');
const AW = 3600, AH = 2700, CX = 1800, CY = 1350;
const mkPlayer = (x, y) => ({
  x, y, vx: 0, vy: 0, r: 15, aim: -Math.PI / 2, walk: 1.2, moving: true,
  iframe: 0, dashT: 0, sitT: 0, parryT: 0, sq: { x: 1, y: 1 }, cloth: null,
});
const G = { time: 12.5, player: mkPlayer(CX, CY), props: [], cam: { x: 0, y: 0 }, vw: 1600, vh: 900 };
genProps(G);
ok(G.props.length >= 45, `prop count ${G.props.length} >= 45`);
const inBounds = G.props.every(p => p.x >= 168 && p.x <= AW - 168 && p.y >= 168 && p.y <= AH - 168);
ok(inBounds, 'all props inside arena margin');
const plazaClear = G.props.every(p => Math.hypot(p.x - CX, p.y - CY) >= 448 - 0.001);
ok(plazaClear, 'spawn safe zone clear (plaza r>=448)');
let sorted = true;
for (let i = 1; i < G.props.length; i++) if (G.props[i - 1].y > G.props[i].y) { sorted = false; break; }
ok(sorted, 'props y-sorted (painter order)');
const types = new Set(G.props.map(p => p.type));
ok(types.size >= 12, `distinct prop types ${types.size} >= 12 (${[...types].join(',')})`);
// spacing: same-type pairs should respect the loose min distances
let minGap = 1e9;
for (let i = 0; i < G.props.length; i++) for (let j = i + 1; j < G.props.length; j++) {
  const d = Math.hypot(G.props[i].x - G.props[j].x, G.props[i].y - G.props[j].y);
  if (d < minGap) minGap = d;
}
ok(minGap >= 60, `closest prop pair gap ${minGap.toFixed(1)} >= 60`);

/* ---------- 3. drawGround ---------- */
console.log('[drawGround]');
const ctx = mkCtx({ width: 0, height: 0 });
const c0 = ctx.__count();
R.drawGround(ctx, G, 0, 0, 1600, 900);
ok(ctx.__count() - c0 >= 4, 'ground blit + flicker issued ops');
// hazard tape: player at centre → all four edges faded out; near an edge → drawn
const c1 = ctx.__count();
G.player.x = 60; G.player.y = 1350;
R.drawGround(ctx, G, 0, 0, 1600, 900);
ok(ctx.__count() - c1 > 4, 'left-edge hazard tape adds ops');
const c2 = ctx.__count();
G.player.x = AW - 60;
R.drawGround(ctx, G, 0, 0, 1600, 900);
ok(ctx.__count() - c2 > 4, 'right-edge hazard tape adds ops');
G.player.y = 60; G.player.x = CX;
const c3 = ctx.__count();
R.drawGround(ctx, G, 0, 0, 1600, 900);
ok(ctx.__count() - c3 > 4, 'top-edge hazard tape adds ops');
G.player.y = AH - 60;
const c4 = ctx.__count();
R.drawGround(ctx, G, 0, 0, 1600, 900);
ok(ctx.__count() - c4 > 4, 'bottom-edge hazard tape adds ops');
G.player.x = CX; G.player.y = CY;

/* ---------- 4. drawProps culling + every type ---------- */
console.log('[drawProps]');
G.cam.x = CX - 800; G.cam.y = CY - 450;
const c5 = ctx.__count();
R.drawProps(ctx, G, 3.2);
ok(ctx.__count() - c5 > 60, `props in view drawn (${ctx.__count() - c5} ops)`);
G.cam.x = -1000; G.cam.y = -1000; // far corner → almost nothing in view
const c6 = ctx.__count();
R.drawProps(ctx, G, 3.2);
ok(ctx.__count() - c6 < (ctx.__count() - c5), 'culling reduces op volume off-centre');
// every type individually through drawProp
G.cam.x = 0; G.cam.y = 0;
let typeOps = 0;
for (const p of G.props) {
  const before = ctx.__count();
  R.drawProp(ctx, p, 2.4);
  typeOps += ctx.__count() - before;
}
ok(typeOps > 14 * 18, `all ${G.props.length} props drawn individually (${typeOps} ops, avg ${(typeOps / G.props.length).toFixed(1)})`);
ok(types.size === 14 || types.size >= 12, `type coverage ${types.size}/14`);

/* ---------- 5. player + cloth ---------- */
console.log('[player/cloth]');
const p = G.player;
p.cloth = makeCloth(p);
ok(p.cloth.length === 9, 'cloth has 9 nodes');
for (let i = 0; i < 5; i++) { p.x += 3; updateCloth(p, 1 / 60); }
const finite = p.cloth.every(nd => Number.isFinite(nd.x) && Number.isFinite(nd.y));
ok(finite, 'cloth nodes stay finite under motion');
const c7 = ctx.__count();
drawPlayer(ctx, G, p, 2.0);
ok(ctx.__count() - c7 > 40, `drawPlayer issued ${ctx.__count() - c7} ops`);
const c8 = ctx.__count();
drawCloth(ctx, p);
ok(ctx.__count() - c8 > 20, 'drawCloth issued ops');
// sit + parry + iframe + dash branches
p.sitT = 1; p.parryT = 1.1; p.iframe = 0.3; p.dashT = 0.2; p.moving = false;
drawPlayer(ctx, G, p, 2.0);
ok(true, 'sit/parry/iframe/dash branch draws without throwing');

/* ---------- 6. pickups ---------- */
console.log('[pickups]');
const kinds = ['coin', 'jade', 'bun', 'xiaolongbao', 'magnet', 'chest', 'refresh'];
let pkOps = 0;
for (const kind of kinds) {
  const before = ctx.__count();
  drawPickup(ctx, { kind, x: 500, y: 500, seed: 1.7, magnet: false, vx: 0, vy: 0, val: 3 }, 1.4);
  pkOps += ctx.__count() - before;
}
ok(pkOps >= 7 * 4, `all 7 cached pickup kinds drawn (${pkOps} ops)`);
const c9 = ctx.__count();
drawPickup(ctx, { kind: 'coin', x: 500, y: 500, seed: 0.4, magnet: true, vx: 600, vy: 200 }, 1.4);
ok(ctx.__count() - c9 > 8, 'magnet streak branch drawn');

/* ---------- 7. misc surface ---------- */
console.log('[surface]');
const c10 = ctx.__count();
drawShadow(ctx, 10, 10, 14, 0.3);
ok(ctx.__count() - c10 === 3, 'drawShadow = fill+beginPath+ellipse+fill (3 path ops)');
const pat = R.pattern(ctx);
ok(pat && pat.__pattern === true, 'R.pattern returns a pattern');
ok(typeof R.drawGround === 'function' && typeof R.drawProps === 'function' && typeof R.drawProp === 'function'
  && typeof R.initGround === 'function' && typeof R.genProps === 'function' && typeof R.makeCloth === 'function'
  && typeof R.updateCloth === 'function' && typeof R.drawPlayer === 'function' && typeof R.drawCloth === 'function'
  && typeof R.drawPickup === 'function' && typeof R.drawShadow === 'function', 'R exposes the full legacy surface');
// determinism: rebuild produces an identical bake (seeded RNG) — compare op counts
const before = madeCanvases.length;
R.initGround();
ok(madeCanvases.length === before + 1, 'font-rebuild path creates a fresh canvas');
const gcv2 = madeCanvases[madeCanvases.length - 1];
ok(gcv2.__count() === gcv.__count(), `rebuild bake op-identical (${gcv2.__count()} === ${gcv.__count()})`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);