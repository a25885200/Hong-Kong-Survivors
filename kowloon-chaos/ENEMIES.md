# Enemy Catalog

This catalog describes the enemies, elite variants, summon, and boss encounters implemented in `src/enemies.js`.

## Global Scaling

- Live enemies are capped at 800.
- Enemies spawn around the outside of the visible arena.
- Normal enemy HP uses: `base HP × 0.65 × (1 + minutes × 0.08)`.
- Contact damage uses: `base damage × 3 × (1 + minutes × 0.03)`.
- Enemy movement speed increases from 0 to a 30% maximum as run time reaches 10 minutes.
- The spawn interval starts at 1 second, shrinks by 0.0016 seconds per survival second, and has a 0.25-second floor.
- Each spawn tick starts with 1 enemy and gains 1 additional enemy every 95 survival seconds.
- Elite enemies have a 10% base chance, 1.32× radius, 2× HP, and 6× XP.
- Elites drop a jade pickup and a health bar is shown while they are damaged.
- Regular boss appearances begin every 120 seconds; each subsequent boss gains 25% more HP.

## Enemy Spawn Order

| Survival time | Eligible enemies |
| --- | --- |
| 0:00 onward | Lantern, Cooker |
| 0:50 onward | Shutter Golem |
| 2:10 onward | Neon Spirit |
| 3:30 onward | Bamboo Scaffold |

The Lantern is weighted 3:1 before 0:50 and 2:1 after it. The Cooker is weighted 1:1 after 0:50. Golems become eligible after 0:50, Spirits after 2:10, and Scaffolds after 3:30.

## Normal Enemies

All HP and damage values below are base definitions before run-wide and elite scaling.

### Lantern

- English name: Lantern
- Chinese name: 燈籠鬼
- Role: Fast swarming enemy
- Radius: 14
- Base HP: 18
- Base speed: 116–146
- Base contact damage: 6
- XP: 1
- Knockback resistance: 190

Lanterns weave while chasing the player. Their red lantern bodies and ghost tails make them easy to distinguish in a swarm.

### Cooker

- English name: Cooker
- Chinese name: 煤氣煲
- Role: Hopping ranged-wave target
- Radius: 16
- Base HP: 34
- Base speed: 84–104
- Base contact damage: 8
- XP: 2
- Knockback resistance: 170

Cookers hop toward the player and bounce higher as their hop cycle advances.

### Shutter Golem

- English name: Shutter Golem
- Chinese name: 鐵閘石像
- Role: Armored frontal bulwark
- Radius: 30
- Base HP: 175
- Base speed: 46–58
- Base contact damage: 14
- XP: 5
- Knockback resistance: 90
- Shield: Front-facing

Golems carry a metal shutter shield. While the enemy is healthy and the player is in front of the golem, incoming damage is reduced to 22%.

Vortex pulls can break the armor state, allowing full damage from every direction.

### Bamboo Scaffold

- English name: Bamboo Scaffold
- Chinese name: 竹棚工人
- Role: Slow brute
- Radius: 44
- Base HP: 480
- Base speed: 38–48
- Base contact damage: 20
- XP: 9
- Knockback resistance: 26
- Shield: Front-facing
- Classification: Brute

Scaffolds are large bamboo-work-site workers wearing hard hats. They advance slowly and have a front-facing shield.

Vortex pulls affect brutes at half pull strength. Their large radius and high HP make them best handled with heavy, piercing, or area attacks.

### Neon Spirit

- English name: Neon Spirit
- Chinese name: 霓虹妖
- Role: Ranged sniper
- Radius: 26
- Base HP: 78
- Base speed: 66–80
- Base contact damage: 12
- XP: 6
- Knockback resistance: 140

Neon Spirits avoid close or distant positions and circle the player at medium range. Their behavior is:

1. Approach if farther than 460 units.
2. Retreat if closer than 320 units.
3. Strafe in one direction at medium range.
4. Enter a telegraph phase and track the player for 1.05 seconds.
5. Fire a neon beam that lasts 0.34 seconds.
6. Recover briefly, then repeat the cycle.

The pink dashed telegraph line indicates the beam aiming direction.

## Elite Enemies

Any non-boss enemy may roll elite with the 10% base chance. Elite Lanterns, Cookers, Golems, Scaffolds, and Spirits receive:

- 1.32× radius
- 2× HP
- 6× XP
- The first coin drop is replaced by a jade pickup
- A damaged-HP bar

Elite enemies use the same AI and attacks as their normal versions.

## Summoned Jiangshi

Jiangshi are friendly hopping minions created by the Charm Fan's Ghost-Money Vortex when a fallen enemy dies inside the vortex.

- English name: Jiangshi
- Chinese name: 殤屍
- Radius: 15
- HP: 70
- Speed: 150
- Contact damage: 14
- Lifetime: 18 seconds
- XP on death: 0
- Knockback resistance: 150

Base conversion chance is 50%, with one conversion roll per fallen foe. More Spirits summon stacks add conversion rolls and increase the Jiangshi cap. The base cap is 8, with 2 additional slots per summon stack.

Jiangshi search for nearby enemies, hop toward targets, and strike when in range.

## Bosses

Bosses appear every 120 seconds and only one boss can be active at a time. Defeating a boss grants a large XP drop and a red treasure chest. The boss-defeat reward is also accompanied by a screen flash and victory fanfare.

### Turbo Red Minibus

- English name: Turbo Red Minibus
- Chinese name: 紅VAN霸王
- Boss key: `bossvan`
- Arrival: First 2-minute boss, then every alternating 120-second boss spawn
- Radius: 64
- Base HP: 2400
- Base speed: 170
- Base contact damage: 26
- XP: 80
- Knockback resistance: 10

The Turbo Red Minibus alternates through these phases:

- **Drive:** Rushes the player while emitting smoke.
- **Charge telegraph:** Stops and rotates toward the player for 0.75 seconds.
- **Run:** Accelerates in a fixed direction at 640 units per second.
- **Recovery:** Slows down after hitting a wall or arena boundary.

In the recovery collision, it creates a shock ring and, below 50% HP, releases four Lanterns around the map.

At below 50% HP, charge timing shortens and the wall collision adds four Lantern minions.

### King of Dim Sum

- English name: King of Dim Sum
- Chinese name: 點心皇
- Boss key: `bossdimsum`
- Arrival: Second 2-minute boss, then every alternating 120-second boss spawn
- Radius: 76
- Base HP: 2900
- Base speed: 55
- Base contact damage: 18
- XP: 95
- Knockback resistance: 10

The King of Dim Sum hops continuously toward the player and launches siu-mai projectiles.

- Normal phase: launches 6 projectiles every 2.5 seconds.
- Below 50% HP: launches 10 projectiles every 1.9 seconds.
- Below 50% HP: may spawn a Cooker as a support unit if the minion count is below 6 and a chance roll succeeds.

Siu-mai projectiles target random offsets around the player rather than a perfectly accurate single impact point.

## Loot and Drops

Defeated regular enemies drop coins. Elite enemies replace the first coin with a jade pickup.

The normal coin drop count is clamped to 3–6 based on XP. Pickup chances are:

| Pickup | Base chance per regular kill |
| --- | --- |
| Pineapple Bun | 1.4% × drop-rate multiplier |
| Xiao Long Bao | 1.4% × drop-rate multiplier |
| Magnet | 1.6% × drop-rate multiplier |
| Bonus jade | 5% × drop-rate multiplier |

Elites do not receive the normal Pineapple Bun or Xiao Long Bao drop rolls.
