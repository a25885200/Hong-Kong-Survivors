# Performance notes

## Late-game optimization pass

This pass targeted late-game scenes at full caps (`CFG.enemy.cap = 700`, `CFG.economy.pickupCap = 320`, 4 active weapons, high projectile/pierce/ailment stats) while keeping gameplay math, visuals, and test contracts intact.

### Key changes

- **Pre-baked regular enemy sprites** ([src/assets/index.js](src/assets/index.js)):
  - Regular horde types (`lantern`, `cooker`, `golem`, `scaffold`, `spirit`, `gangster`, `teslun`, `shirtman`, `boar`) are lazily baked into `1.5×` supersampled offscreen canvases (multiple animation frames + white hit-flash frame; directional facing angles for `golem` / `teslun`, left/right flips for `gangster` / `shirtman` / `boar`, color variants for `spirit`).
  - Cached bodies stay active during `move`, `rec`, and the telegraph/fire/run/charge states of `spirit`, `teslun`, and `boar`, layering lightweight overlays on top so visuals and hitboxes stay 1:1 without falling back to per-frame gradients, `.clip()`, or CJK `strokeText`.
  - Bosses, Super Bosses, twin clones, and headless stubs without a 2D context keep drawing live vector art.
- **Zero runtime `shadowBlur` on dynamic entities & flat charge lanes** ([src/weapons.js](src/weapons.js), [src/renderer.js](src/renderer.js), [src/assets/art-helpers.js](src/assets/art-helpers.js)):
  - Replaced all 12 dynamic `ctx.shadowBlur` sites (projectiles, lightning zaps, Bagua cage, tile wall, stove beams, held weapon glow, cleaver FX, player shades) with layered translucent fills/strokes matching the `art-helpers.js` contract.
  - Replaced `createLinearGradient` + `setLineDash` in `drawChargeLane` with flat two-band fills and a single batched chevron path.
- **Exact multi-cell spatial grid & full-scan removal** ([src/engine.js](src/engine.js), [src/enemies.js](src/enemies.js), [src/weapons.js](src/weapons.js), [src/main.js](src/main.js)):
  - `EnemySpatialGrid` now registers each enemy in every cell overlapped by `(x ± r, y ± r)` using dirty-cell clearing and O(1) monotonic stamp deduplication, removing both the redundant `+ cellSize` pad and global `maxRadius` bloat.
  - `query(x, y, radius, sorted = true)` preserves enemy-array order by default (contract verified by `test/performance-harness.mjs`); unordered internal callers pass `sorted = false` to skip sorting.
  - Eliminated remaining full `G.enemies` scans: Charm Fan `_orbit`, `shock` chain lightning, parry stun, `gold` slipper bounce, `bottle` shatter, and `Mom's Aim` top-6 HP selection (now single-pass O(n)).
  - Inverted syrup puddle & caltrop checks to iterate fields (≤40 / ≤12) and query local enemies via the grid, short-circuiting enemies already slowed (`e.slowT >= 0.2`).
  - Converted piercing projectile hit tracking (`pr.hit`) from array `indexOf`/`includes` to `Set` for O(1) lookups.
- **Tight pickup sprites, ground pass, XP consolidation & O(1) eviction** ([src/renderer.js](src/renderer.js), [src/main.js](src/main.js), [src/enemies.js](src/enemies.js)):
  - Replaced the uniform `96×96` (`192×192` backing) pickup sprite with tight per-kind sizes (`coin: 32`, `jade: 34`, `bun: 38`, `xiaolongbao: 44`, `magnet: 34`, `shield: 56`, `refresh: 56`, `chest: 96`) to cut transparent pixel overdraw.
  - Drawn pickups in a dedicated ground pass before y-sorting enemies, minions, and the player.
  - Added immediate nearby coin coalescing when `G.pickups.length >= 160` (conserving 100% of earned XP while keeping crowded coin piles compact).
  - Replaced `splice()` in `mergeNearbyXp` / `mergeAnyXp` / `evictOldestNonXp` with O(1) swap-remove.
- **Flattened status overlays, particle caps, Web Audio throttling, DPR cap & UI dirty-checking** ([src/enemies.js](src/enemies.js), [src/particles.js](src/particles.js), [src/audio.js](src/audio.js), [src/main.js](src/main.js), [src/ui.js](src/ui.js)):
  - Removed per-ailment `ctx.save()`/`ctx.restore()` inside `drawEnemy` and on `smoke`/`dust` particles; capped concurrent floating damage numbers at 48.
  - Added per-SFX minimum cooldowns (45–70 ms on high-frequency combat/loot SFX) and a 28-voice budget in `audio.js` to prevent Web Audio node storms on large AoE kills.
  - Lowered `G.dpr` cap from `2.5` to `1.5` to bound fill-rate cost on Retina/4K screens (2.25× vs 6.25× pixel count).
  - Dirty-checked `xpFill`, `bossFill`, and shield pips; skipped `updateStats()` while collapsed and throttled it to 10 Hz when open.

### Benchmark results (headless Chrome, `1582×804`, `dpr=1`)

> Measured under headless Chrome software rasterization (SwiftShader). Absolute ms are higher than a discrete GPU, while relative speedups reflect real browser CPU/Canvas 2D work.

#### Live `requestAnimationFrame` frame times

| Scenario | Before | After | Speedup |
|---|---:|---:|---:|
| 0 enemies, 0 pickups | 16.66 ms (60.0 FPS) | 16.66 ms (60.0 FPS) | vsync cap |
| 0 enemies, 320 pickups | 16.66 ms (60.0 FPS) | 16.66 ms (60.0 FPS) | vsync cap |
| 350 enemies, 0 pickups | 33.32 ms (30.0 FPS) | **16.66 ms (60.0 FPS)** | **2.0×** |
| 700 enemies, 0 pickups | 72.98 ms (13.7 FPS) | **17.01 ms (58.8 FPS)** | **4.3×** |
| 700 enemies, 320 pickups | 80.64 ms (12.4 FPS) | **18.66 ms (53.6 FPS)** | **4.3×** |
| 700 enemies, 320 pickups + ailments | 86.30 ms (11.6 FPS) | **26.66 ms (37.5 FPS)** | **3.2×** |
| 701 dense enemies + 313 pickups + 4 weapons | 77.43 ms (12.9 FPS, max 166.6 ms) | **18.03 ms (55.5 FPS, max 33.4 ms)** | **4.3× (5.0× lower max)** |

#### Simulation & spatial grid (700 enemies + 320 pickups)

| Metric | Before | After | Improvement |
|---|---:|---:|---:|
| `W.update` (dense) | 3.84 ms | **0.72 ms** | **5.3× faster** |
| `W.update` (spread) | 3.38 ms | **0.25 ms** | **13.7× faster** |
| Total update (dense) | 4.41 ms | **1.79 ms** | **2.5× faster** |
| Total update (spread) | 3.73 ms | **0.71 ms** | **5.2× faster** |
| `query(r=20)` dense | 281 cands (0.0175 ms) | **70 cands (0.003 ms)** | **5.8× faster** |
| `query(r=20)` spread | 151 cands (0.0070 ms) | **28 cands (0.002 ms)** | **3.5× faster** |
| 200× `pushPickup` burst at cap | 0.60 ms | **0.30 ms** | **2.0× faster** |

#### Enemy JS draw submission (677–682 visible foes)

| Enemy | Before (µs/enemy) | After (µs/enemy) | Speedup |
|---|---:|---:|---:|
| `lantern` | 19.9 | **2.6** | **7.7×** |
| `cooker` | 17.4 | **2.5** | **7.0×** |
| `golem` | 22.3 | **2.9** | **7.7×** |
| `scaffold` | 22.3 | **2.5** | **8.9×** |
| `spirit` | 24.1 | **5.0** | **4.8×** |
| `gangster` | 14.0 | **5.1** | **2.7×** |
| `teslun` | 13.5 | **2.7** | **5.0×** |
| `shirtman` | 11.7 | **2.9** | **4.0×** |
| `boar` | 13.2 | **2.4** | **5.5×** |
| Total (clean) | 19.20 ms | **6.36 ms** | **3.0×** |
| Total (all ailments active) | 21.19 ms | **5.83 ms** | **3.6×** |

### Verification

Run from `kowloon-chaos/`:

```text
node test/performance-harness.mjs
node test/renderer-smoke.mjs
node test/assets-smoke.mjs
node test/registry-link.mjs
```

All four pass after this build (`5/5`, `30/30`, `1152/1152`, and `ALL OK`).

## Future headroom (optional)

- **Sprite-cache common projectiles** (`waffle`, `mahjong` faces/back, `slipper`, `gold`, `bottle`, `shard`, `siumai`, `akround`) to remove per-frame vector paths and `fillText` CJK glyph draws at extreme projectile/pierce stacks.
- **Pre-bake status ailment overlays** (burn/poison/curse rings, bleed drops, stun stars, fear face) if full-horde ailment density needs to stay locked at 60 FPS on software/low-end mobile GPUs.
- **Adaptive DPR scaling**: dynamically drop `G.dpr` from `1.5 → 1.0` when rolling frame time exceeds ~22 ms.

## Multithreading

Simulation is now **~0.7–1.8 ms/tick** at the full 700-enemy cap, so Web Workers would currently add serialization overhead without helping frame time. Keep simulation, hit resolution, and UI on the main thread unless a future feature pushes simulation time well above budget.

- Sources: [Web Workers API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API), [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas).

## GPU rendering

Canvas 2D with pre-baked enemy/pickup sprite sheets now handles 700 enemies + 320 pickups comfortably. Only consider a WebGL2/WebGPU instanced-quad renderer (reusing the same baked atlases, keeping Canvas 2D as fallback and collision on CPU) if future targets push well past 1,500–2,000 simultaneous animated sprites.

- Sources: [WebGL API](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API), [WebGPU API](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API).
