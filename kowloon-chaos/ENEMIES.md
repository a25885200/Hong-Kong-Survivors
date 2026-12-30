# Enemy Catalog

This catalog describes the enemies, elite variants, summoned Jiangshi, and milestone bosses implemented in `src/enemies.js`.

## Global Rules

- Ordinary enemy spawns are rejected once the live enemy count reaches 700 (`CFG.enemy.cap`); boss spawns bypass this check, and each spawn tick is clamped to the remaining headroom.
- Enemies spawn around the outside of the visible arena.
- Normal enemy HP uses: `definition HP × 0.70 × (1 + minutes × 0.24)`. Elites receive an additional 2.5× HP multiplier.
- Enemy damage to the player uses: `definition damage × 1.65 × (1 + minutes × 0.085)`, before player defenses and any attack-specific modifier.
- Enemy speed increases gradually to a 35% maximum (`CFG.enemy.spdRampCap`).
- The spawn interval starts at 1 second, shrinks by 0.0016 seconds per survival second, and has a 0.25-second floor.
- Each spawn tick starts with 1 enemy and gains 1 additional enemy every 95 survival seconds.
- Elite enemies have a 12% base chance, 1.32× radius, 2.5× HP, and 6× XP.
- Elites replace the first coin drop with a jade pickup and display an HP bar while damaged.
- Boss encounters are scheduled every 120 seconds and wait for the current encounter to end.
- Boss HP uses `definition HP × 0.70 × (1 + minutes × 0.24) × 2.3 × (1 + 3 × prior boss encounters + prior boss encounters^1.85)` — the first boss stays at baseline while later encounters escalate super-linearly.

## Spawn Roster

| Survival time | Newly eligible enemies |
| --- | --- |
| 0:00 | Lantern, Cooker |
| 0:50 | Shutter Golem |
| 1:10 | 古惑仔 Gangster |
| 1:40 | Teslun |
| 2:10 | Neon Spirit |
| 2:30 | 白卡佬 Shirt-Swinging Man |
| 3:10 | 野豬 Boar |
| 3:30 | Bamboo Scaffold |

Lantern and Cooker weights are 3 and 1 before 0:50, then 2 each. Other spawn weights are: Golem 1.2, then 1.6 after 2:10; Spirit 1, then 1.2 after 3:30; Scaffold 1; Gangster 1.1, then 1.5 after 2:20; Teslun 0.8, then 1.2 after 2:50; Shirt-Swinging Man 0.9, then 1.3 after 3:40; and Boar 0.85, then 1.25 after 4:20.

## Normal Enemies

All HP, damage, and speed values below are base definitions before run-wide scaling and elite multipliers.

### Lantern

- Chinese name: 燈籠鬼
- Role: Fast swarming enemy
- Radius: 14
- Base HP: 18
- Base speed: 116–146
- Base contact damage: 6
- XP: 1
- Knockback: 190

Lanterns weave while chasing the player. Their red lantern bodies and ghost tails distinguish them in a swarm.

### Cooker

- Chinese name: 煤氣煲
- Role: Hopping enemy
- Radius: 16
- Base HP: 34
- Base speed: 84–104
- Base contact damage: 8
- XP: 2
- Knockback: 170

Cookers hop toward the player, changing their movement speed through each hop cycle.

### Shutter Golem

- Chinese name: 鐵閘石像
- Role: Armored frontal bulwark
- Radius: 30
- Base HP: 175
- Base speed: 46–58
- Base contact damage: 14
- XP: 5
- Knockback: 90
- Shield: Front-facing

Golems carry a metal shutter shield. While healthy, they reduce incoming damage to 22% when attacked from the front.

Vortex pulls can break the armor state, allowing full damage from every direction.

### Bamboo Scaffold

- Chinese name: 竹棚工人
- Role: Slow brute
- Radius: 44
- Base HP: 480
- Base speed: 38–48
- Base contact damage: 20
- XP: 9
- Knockback: 26
- Shield: Front-facing
- Classification: Brute

Scaffolds advance slowly with a bamboo-frame body and hard hat. Their large radius and HP make them best handled with heavy, piercing, or area attacks.

Vortex pulls affect brutes at half strength.

### Neon Spirit

- Chinese name: 霓虹妖
- Role: Ranged sniper
- Radius: 26
- Base HP: 78
- Base speed: 66–80
- Base contact damage: 12
- XP: 6
- Knockback: 140

Neon Spirits maintain medium range:

1. Approach when farther than 460 units.
2. Retreat when closer than 320 units.
3. Strafe in one direction at medium range.
4. Telegraph a pink beam for 1.3 seconds, tracking the player more loosely during the windup.
5. Fire a beam lasting 0.34 seconds.
6. Recover briefly, then repeat.

### 古惑仔 Gangster

- English name: Gangster
- Chinese name: 古惑仔
- Role: Close-range blade attacker
- Radius: 18
- Base HP: 54
- Base speed: 108–128
- Base contact damage: 8
- XP: 3
- Knockback: 160

The gangster closes to 96 units, tracks the player during its windup, then commits to a butterfly-knife slash through a 1.7-radian arc.

- Telegraph: 0.5 seconds
- Active slash: 0.24 seconds
- Recovery: 0.5 seconds
- Repeat cooldown: 1.3–2.1 seconds

### Teslun

- English name: Teslun
- Chinese name: 特斯倫
- Role: Electric sedan charger
- Radius: 34
- Base HP: 96
- Base speed: 76–88
- Base contact damage: 16
- XP: 5
- Knockback: 120

Teslun gradually turns toward the player while moving. It performs a lane-telegraphed ram at 740 units per second, steering slightly toward the player during the charge.

- Starts charging within 720 units.
- Telegraph: 0.85 seconds
- Ram: up to 1.5 seconds
- Recovery: 0.7 seconds
- Contact applies a 520-unit knockback impulse.
- Repeated charge cycles shorten below 50% HP.

### 白卡佬 Shirt-Swinging Man

- English name: Shirt-Swinging Man
- Chinese name: 白卡佬
- Role: Erratic close and ranged attacker
- Radius: 17
- Base HP: 62
- Base speed: 96–118
- Base contact damage: 9
- XP: 4
- Knockback: 150

This enemy uses a layered sine-wobble movement pattern.

At close range, it raises a shirt and performs a wide whip sweep with an inner radius of 22 and outer radius of 108:

- Telegraph: 0.5 seconds
- Sweep: 0.3 seconds
- Recovery: 0.5 seconds

At medium range, it fires three saliva droplets in a fan:

- Telegraph: 0.55 seconds
- Projectile speed: 440 units per second
- Droplet damage: 6
- Droplet lifetime: 0.8 seconds

### 野豬 Boar

- English name: Wild Boar
- Chinese name: 野豬
- Role: Heavy charge attacker
- Radius: 24
- Base HP: 145
- Base speed: 76–92
- Base contact damage: 15
- XP: 7
- Knockback: 110
- Classification: Brute

The boar paws the ground beneath a 680-unit charge lane, telegraphs for 0.8 seconds, then charges for up to 1.3 seconds at 640 units per second.

Wall impacts create dust and a shock ring. Player contact applies a 680-unit knockback impulse.

## Elite Enemies

Any non-boss enemy may roll elite with the 12% base chance. Elite enemies receive:

- 1.32× radius
- 2.5× HP
- 6× XP
- The first coin drop replaced by a jade pickup
- A pink HP bar while damaged

Elite enemies use the same AI and attacks as their normal versions.

## Summoned Jiangshi

Jiangshi are friendly hopping minions created by the Charm Fan's Ghost-Money Vortex when a fallen enemy dies inside the vortex.

- Chinese name: 殤屍
- Radius: 15
- HP: 70
- Speed: 150
- Contact damage: 14
- Lifetime: 18 seconds
- XP on death: 0
- Knockback: 150

Base conversion chance is 50%, with one conversion roll per fallen foe. More Spirits summon stacks add conversion rolls and increase the cap. The base cap is 8, with 2 additional slots per summon stack.

Jiangshi search for nearby enemies, hop toward targets, and attack in range.

## Milestone Bosses

Bosses appear every 120 seconds in this repeating order:

1. 紅VAN霸王 — Turbo Red Minibus
2. 點心皇 — King of Dim Sum
3. Happy伯 & 屯門娜娜 — Plaza Dance Duo
4. Jackie Chan — Master of Kung Fu

Only one boss encounter is considered active at a time. Each prior boss encounter adds 300% to the encounter HP multiplier, plus a super-linear `prior^1.85` term on top.

### Scaled sprint bosses

Happy伯, 屯門娜娜 and Jackie Chan are drawn in design units multiplied by a per-entity scale (`e.bs`) stored at spawn: Happy伯 ×1.65 (radius 34 → 56), 屯門娜娜 ×1.73 (radius 30 → 52), Jackie Chan ×1.80 (radius 30 → 54). Body art, ground telegraphs and every attack radius listed below are multiplied by the SAME factor, so the rendered silhouette and the collision footprint stay 1:1 at any scale. Duo spawn spacing widens to ±104 units to match.

### Unified boss highlight

Every `boss`-flagged entity automatically receives:

- **Ground threat ring** — a pulsing layered aura on the floor pass under the boss, matched to the exact collision footprint: soft color wash, ink-backed accent ring, radar pulse sweep, counter-rotating inner dash ring and orbiting diamond markers.
- **Silhouette rim** — a crisp ink-backed rim stroke hugging the hurtbox (with a slow travelling rim-light sheen) so the boss pops out of dense waves.
- **Overhead emblem + HP bar** — a gold crown badge with an accent gem plus a floating HP bar, painted above every entity (crowns ride leap height).
- **Off-screen pointer** — a screen-edge directional arrow whenever a boss leaves the viewport.

Highlight colors come from the shared `BOSS_META` identity table: 紅VAN霸王 #ff1744, 点心皇 #ffc400, the duo #ff2a85, Jackie Chan #00e5ff.

### 紅VAN霸王 — Turbo Red Minibus

- Boss key: `bossvan`
- Radius: 64
- Definition HP: 2000
- Base speed: 170
- Base contact damage: 26
- XP: 180
- Knockback: 10
- Classification: Brute

The van uses four phases:

- **Drive:** Rushes the player at normal speed and emits smoke.
- **Charge telegraph:** Stops for 0.75 seconds and tracks the player's direction.
- **Run:** Moves in its committed direction at 640 units per second for up to 2.1 seconds.
- **Recovery:** Slows for 0.9 seconds after the run ends.

Below 50% HP, charge intervals shorten and each completed run releases four Lanterns.

### 點心皇 — King of Dim Sum

- Boss key: `bossdimsum`
- Radius: 76
- Definition HP: 1000
- Base speed: 55
- Base contact damage: 9
- XP: 295
- Knockback: 10
- Classification: Brute

The King of Dim Sum hops toward the player and launches siu-mai projectiles.

- Normal phase: 6 projectiles every 2.5 seconds
- Below 50% HP: 10 projectiles every 1.9 seconds
- Below 50% HP: may spawn a Cooker near the player if the current minion count is below 6

Projectiles target random offsets around the player.

### Happy伯 & 屯門娜娜 — Plaza Dance Duo

- Boss key: `duo`
- Spawn: Two linked bosses positioned about 104 units to each side of the spawn point
- Definition HP: 1500 for Happy伯 + 1000 for Tuen Mun Nana
- XP: 320 for Happy伯 + 310 for Tuen Mun Nana
- Knockback: 10 each
- Classification: Brute

The HUD aggregates both boss HP bars. When one member dies, the remaining boss becomes the **FINAL ACT** and the HUD flips to that survivor.

#### Happy伯

- Radius: 56 (design radius 34, scale ×1.65)
- Base speed: 92
- Base contact damage: 43
- Role: Breakdance melee boss

Happy伯 chooses among three move patterns:

- **Flare:** Telegraphs an 88-unit ring, spins for 1.7 seconds, and deals contact ticks at 0.46-second intervals. Below 50% HP, it spins for 2.2 seconds and ticks every 0.38 seconds.
- **Sweep:** Telegraphs a 122-unit ring, then rotates a leg-shaped hit line for 0.62 seconds. One hit is allowed per sweep crossing.
- **Pose Dash:** Telegraphs a 420-unit lane for 0.52 seconds and lunges at 470 units per second. Below 50% HP, it has a 45% chance to chain a second shorter dash.

#### 屯門娜娜

- Chinese name: 屯門娜娜
- Radius: 52 (design radius 30, scale ×1.73)
- Base speed: 96
- Base contact damage: 32
- XP: 310
- Role: Mid-range singer boss

Nana keeps about 300 units from the player and alternates between:

- **Wave:** Expanding heart/sonic rings that strike once when the wavefront crosses the player. Normal mode uses one ring; below 50% HP, it uses three staggered rings.
- **Spotlight Beam:** Tracks for 0.8 seconds, then fires a 560-design-unit neon beam (scaled with Nana) lasting 0.34 seconds. Below 50% HP, a second reversed beam is added.

On its first phase transition, Nana bursts a heart ring and summons four Lanterns.

### Jackie Chan — Master of Kung Fu

- Boss key: `bossjacky`
- Radius: 54 (design radius 30, scale ×1.80)
- Definition HP: 2000
- Base speed: 220
- Base contact damage: 78
- XP: 760
- Knockback: 10
- Classification: Brute

Jackie stalks and strafes, then chooses attacks based on range and HP:

- **Flurry:** 5 punches at a 122-design-unit cone range, with 0.16-second spacing. Below 50% HP, uses 8 punches.
- **Flying Kick:** Tracks a 112-design-unit target ring until the final 0.25 seconds, leaps along a parabolic arc, and resolves a landing burst at the touchdown point. Below 50% HP, it targets and launches twice.
- **Prop Toss:** Throws three stool projectiles in a fan at 430 × boss scale units per second. Each projectile deals 12 damage, has 0.62 seconds of flight, and creates a hostile landing impact.
- **Backflip:** Retreats at 330 units per second for 0.55 seconds. It can chain into a flurry with 40% probability when close.

Below 50% HP, Jackie uses faster recovery and many of the moves have phase-two variants.

## Ordered Boss Rotation & Super Bosses

`updateDirector` no longer picks milestone bosses at random — the street pays out in a
**fixed order**, one encounter per `CFG.enemy.bossEvery` seconds:

| Slot | Encounter | Notes |
| --- | --- | --- |
| 0 | 紅VAN霸王 Turbo Red Minibus | cycle 1+ evolves |
| 1 | 点心皇 King of Dim Sum | cycle 1+ evolves |
| 2 | Happy伯 & 屯門娜娜 Plaza Dance Duo | both members share one mod roll |
| 3 | Jackie Chan Master of Kung Fu | cycle 1+ evolves |
| 4 | **Super Boss** | rotates 10號波 → 賊王 → 誠哥 → 陳浩南 |

Every 5-encounter cycle (`floor(bossCount / 5)`) steps the Super Boss slot through
`CFG.bossRotation.superboss[cycle % 4]`, so the rotation loops cleanly forever and each
cycle introduces a different legend. Super Bosses enter with the shared super-roar layered
over their own signature SFX, a colored screen wash and camera shake. HP rides
`CFG.enemy.superBossHpMult` (7.5×) on top of the usual boss ramp; damage and speed scale
through `superBossDmgMult` (1.45×) / `superBossSpdMult` (1.15×).

### Repeat evolution (cycle ≥ 1)

Normal bosses that return in a later cycle receive a **hue/palette shift** plus **1–2 random
elite modifiers** (`SB.applyRepeatBoss`), shown beneath the Boss Health Bar as HUD chips:

| Palette | Hue |
| --- | --- |
| 赤紅狂怒 CRIMSON RAGE | #ff1744 |
| 霓虹紫電 NEON VIOLET | #b388ff |
| 黃金超頻 GOLDEN OVERDRIVE | #ffc400 |
| 劇毒翠玉 TOXIC JADE | #00e676 |

Palettes step through the table offset by rotation slot (`palettes[(cycle−1+slot) % 4]`),
so one cycle always shows four different hues. The body, ground ring, rim and crown gem all
re-tint through `bossRgb`. Modifiers:

| Mod | Effect |
| --- | --- |
| accelerando TURBO MOVEMENT | ×1.45 speed; phase timers run 55% faster |
| 分裂彈頭 SPLIT PROJECTILES | rounds burst into two flanking volleys on impact |
| 流星尾燼 METEOR TRAIL | trailing ember patches while moving |
| 吸血氣場 VAMPIRIC AURA | heals 1.4%/s within 340px |
| 萬有引力 GRAVITY PULL | drags the player toward the boss within 560px |
| 雙生殘影 TWIN CLONE | spawns 1–2 violet shades at 22% HP with a 16s lifetime |

### Ailment resistance

Bosses soak ailments — `applyAilment` scales **chance, duration and effectiveness** before
the roll (`CFG.enemy.bossResist` 45% normal / `superBossResist` 70% super), NaN-safe
against debt cards. The HUD paints a shield badge with the soak percentage beside the boss
HP bar. The thief's 大茶飯護盾 heist shield additionally soaks 28% while any summoned
gunman lives (`crewShieldOn`).

### 10 號波 — HURRICANE SIGNAL NO. 10

The typhoon itself takes form. Every skill is a 1:1 telegraph: the painted geometry IS the
hitbox.

- **李氏力場** — a 300px wind dome rises between pole and prey: shoves the player along the
  gale vector and curves every round crossing it (`updField`).
- **吹冧棚架** — three bamboo scaffold lanes; six poles crash down in sequence (burst +
  shockwave each), then green netting bundles remain as physical barriers.
- **狂風暴雨** — spiral wind-blades stream outward, accelerating (`vacc`); 2 arms, 4 in
  phase 2.
- **風眼吸力** — 1.5s pull-in drags the player toward the eye, then a radial gale ring
  (second delayed ring in phase 2).

### 賊王 葉繼歡 — KING OF THIEVES

- **AK-47 掃射** — a painted laser-sight line IS the next volley's center; 3-round fans
  (5 in phase 2) sweep ±0.85rad.
- **Fire in the Hole** — 6–9 bouncing tins with staggered fuses; the dashed red ring is the
  exact blast radius, detonations chain within 190px.
- **街頭駁火** — dash-and-shoot repositioning (4 chained dashes in phase 2) stitching
  ricocheting crossfire, dropping a smoke screen at the start point.
- **大茶飯護盾** — summons 2–3 masked gunmen (shield holds while any lives) and scatters
  proximity-armed cash-bag traps.

### 誠哥李+x — SUPERMAN LI KA-SHING

- **我可以隨時做大個市** — a 5×3 / 3×5 candlestick lattice rises around the player in a
  rolling board; green/red pillars strike on the rise and slam frames.
- **百佳大減價** — 14 price tags ($9.9 / 半價 / $19.9 / 平!) rain in lobbed arcs, runaway
  shopping carts charge the flanks, bargain shockwaves ring out.
- **長和新樓花** — blueprint grids survey the ground, then four 190×150 slabs materialize
  into a boxing wall with ONE readable escape gap, and detonate.
- **收租陷阱** — five golden deeds expand toward the player; standing inside accrues rapid
  rent ticks until you escape.

### 陳浩南 銅鑼灣揸Fit人 — CAUSEWAY BAY BOSS

- **吹雞** — the pincer call: 8–10 古惑仔 land in four compass clusters and close in.
- **火燒銅鑼灣** — three fire lanes ignite across the neon in sequence, leaving lingering
  flame patches and neon signposts.
- **銅鑼灣只有一個浩南** — crescent blade waves curve toward the target; after the 8th
  crescent, blink teleport + sweep-band dash-slashes with trailing echoes (the painted arc
  IS the hitbox).
- **社團龍頭霸氣** — golden-crimson dragon shockwave echoes (×3) and a 3.6s empowerment:
  +2 crescents per volley at ×1.2 speed.

### Super summon roster

| Type | Role |
| --- | --- |
| gunman | masked getaway crew — mid-range strafe, laser-dot wind-up, gold-trimmed AK |
| bossclone | twin-clone shade — parent art at violet 0.55 alpha, 22% HP pool, weak triple fan, burns out at 16s |
| gangster | existing 古惑仔 — reused by 吹雞 pincer waves (no new DEFS entry) |

Clones carry `e.cloneOf`: they skip the crown/HP bar, ground rings, off-screen pointers and
the boss-death fanfare (they loot as elites).

## Loot and Drops

Regular enemies drop coins. Coin count is clamped to 3–6 based on XP. Elite enemies replace their first coin with a jade pickup.

| Pickup | Base chance per kill | Time decay |
| --- | --- | --- |
| Pineapple Bun | 1.4% × drop-rate multiplier | ×`nonXpDropMinMult` by spawnFloor |
| Xiao Long Bao | 1.4% × drop-rate multiplier | ×`nonXpDropMinMult` by spawnFloor |
| Magnet | 1.6% × drop-rate multiplier | ×`nonXpDropMinMult` by spawnFloor |
| +1 Card Refresh | 0.3% × drop-rate multiplier | ×`nonXpDropMinMult` by spawnFloor |
| Shield | 0.5% × drop-rate multiplier | ×`nonXpDropMinMult` by spawnFloor |
| Bonus jade | 6% × drop-rate multiplier | none — XP exempt |

Pineapple Bun and Xiao Long Bao rolls do not apply to elite enemies. Shield pickups restore one missing shield; collecting one at max shields has no effect.

### Time-scaled utility decay

Bun / Xiao Long Bao / Magnet / Refresh / Shield rolls are multiplied by a factor that tapers from ×1 at run start down to
`CFG.economy.nonXpDropMinMult` (0.5) the moment the spawn interval reaches `CFG.enemy.spawnFloor` (~468s at the
default 0.0016 ramp), then holds. Coins and jade ride untouched, so late-game density thins the clutter without
ever taxing the leveling curve. `spawnRampProgress(G)` in `enemies.js` is the single source of the ramp ratio
(`currentSpawnInterval` feeds the wave director too — one formula, one truth).

### Pickup cap and XP priority

Every world pickup enters through `pushPickup()` — the single entry point. Below `CFG.economy.pickupCap` (320) it
appends; at the cap, nearby XP pickups merge first, then the oldest non-XP pickup is evicted. If the field contains
only XP, two XP pickups merge even when far apart; their combined value is preserved (including jade). Non-XP
utility drops soft-stop at `pickupCap − xpReserve` (320 − 48 = 272), so uncollected utility drops cannot crowd out
the XP stream from dying enemies. Once the field holds 160+ pickups, incoming coins also coalesce early: a coin
landing within 56px of a recent coin (scanning the last 48 entries) merges into it instead of appending, keeping
draw overdraw low without losing any XP.

### Universal magnet

A Magnet pickup attracts **every live pickup on the field** — coins, jade, Pineapple Buns, Xiao Long Bao,
shield pickups, red-pocket chests, Refresh badges and stray magnets alike — all riding the same zero-gravity
`CFG.economy.magnetPull` / `magnetMaxSpd` direct-homing vector into the player. Chests are not herded by the
passive magnet range, but they grab generously from `CFG.economy.chestGrabR` (200).
