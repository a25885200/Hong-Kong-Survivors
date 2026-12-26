# Weapon Catalog

This catalog describes the nine weapons of the arsenal implemented in `src/weapons.js`: base definitions, primary attacks, LMB / RMB active skills, gear-bonus synergies, and the ailment each weapon carries. Upgrade cards per weapon live in `CARDS.md`; every number below is tunable from `src/config.js`.

## Global Rules

- The belt holds up to **4 equipped weapons**: one starting kit picked on the title screen, plus a **forced random grant from every boss Red Pocket (利是)** — weapon unlock cards no longer exist in the level-up draft. When the belt is full (or the roster is exhausted), the pocket pays out heal + XP + coins instead. Wheel scroll or hotkeys 1-4 swap slots; the slot in hand becomes the **Active in Hand** weapon whose LMB / RMB skills fire at the mouse cursor.
- **Every equipped weapon auto-fires its primary** on its own cooldown, regardless of which slot is active.
- Shared damage pool: `pool = (base damage + flat Base Damage) × weapon damage multiplier × global damage`. Primary hits deal `pool`; skill hits deal `pool × skill ratio (r1 / r2) × Active Skill Damage Multiplier`.
- Fire interval is `base fire ÷ rate multiplier`, where the multiplier stacks global attack speed, per-weapon rate cards, the Stove Turret buff (×1.25), Fizz Overdrive (×1.5, bottle only) and the Old Ox bleed proximity bonus (+5% per nearby bleeding foe, capped at +50% within 320 px).
- Melee primaries (cleaver, stool, ox, duster) multiply their swept/impacted radius by an extra ×1.2 on top of the "Big Area Gang" card.
- Ailments roll on weapon hits: chance scales as `base × (1 + ailment chance)`, strength and duration scale with the ailment effect / duration cards.
- **Negative stats are legal** (debuff / debt cards may push the pool below zero) and every consumer has defined semantics: weapon damage and dash sweeps floor global damage at 0 (a debuffed weapon whiffs, it never heals), the fire-rate multiplier floors at 0.05 (a debuffed weapon fires 20× slower, never every frame), AoE radii floor at 0 (tighter, never mirrored), crit damage and ailment effect / duration floor at 0 (DoT and chain ticks never invert into healing), move speed floors at 0 (rooted, never walks backwards), negative regen flips to an HP drain floored at 1 (debt eats you alive but never outright kills), negative XP gain subtracts XP (the bar clamps at 0%), and negative magnet / drop rate / projectile / pierce / summon counts simply yield nothing. The stats panel shows true minus signs (−) on every delta row.
- First time a weapon joins the belt it permanently grants its **gear bonus** synergy, listed per weapon below and in the in-run GEAR BONUS ledger.
- **Summon stacks** ("More Spirits") add vortex conversion rolls and jiangshi cap (base 8, +2 per stack, 18 s lifetime), extra Stove Turret beams, and nothing else.
- **Projectile-family cards** scale every projectile weapon (waffle · mahjong · slipper · bottle): **Heavy Caliber 巨型彈頭** (+15% size per stack) scales the collision radius AND stamps `pr.sizeMul` so the drawn sprite grows 1:1 with the hitbox; **High Velocity 超音速彈道** (+18% velocity per stack) scales launch speed — lobs shorten flight duration instead of stretching range. **Extra Round / Through & Through** add a guaranteed +1 projectile / +1 pierce per stack.
- Camera note: screen shake + zoom punch fire only on **player damage taken** and **weapon-skill impacts** — primary swings, crits, kills and enemy impacts stay VFX-only.

## Arsenal Overview

| # | Weapon | Chinese | Class | Fire (s) | Base dmg | S1 ratio | S2 ratio | Ailment | Base chance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | NEON CLEAVER | 霓虹斬 | Melee | 0.60 | 20.8 | 1.0 | — | Shock | 35% |
| 1 | WAFFLE GATLING | 雞蛋仔重砲 | Projectile · Summon | 0.20 | 7.2 | 6.67 | 1.78 | Slow | 100% |
| 2 | CHARM FAN | 靈符寶扇 | Summon | — (orbit) | 10.4 | — | — | Curse | 100% |
| 3 | MAHJONG CANNON | 麻雀大砲 | Projectile | 0.75 | 11.2 | 1.14 | 1.29 | Stun | 40% |
| 4 | LEGENDARY SLIPPER | 奪命拖鞋 | Projectile | 0.775 | 17.6 | 0.91 | — | Fear | 35% |
| 5 | FOLDING STOOL | 摺凳 | Melee | 0.74 | 27.2 | 1.32 | 1.18 | Crush | 40% |
| 6 | OLD OX CLEAVER | 老牛牛肉刀 | Melee | 0.32 | 12.8 | 1.38 | 3.44 | Bleed | 100% |
| 7 | SHATTERED BOTTLE | 爆樽 | Projectile | 0.30 | 5.6 | 10.0 | — | — | 0% |
| 8 | FEATHER DUSTER | 雞毛掃 | Melee | 0.52 | 14.4 | 0.78 | — | Poison | 100% |

## Neon Cleaver — 霓虹斬

- Gear bonus: **+7.5% attack speed · +5% move speed · +2 shields**
- Unlock: none — starting kit (pick any of the 9 on the title screen)
- Color `#ff2a85` · icon `cleaver`

Alternating-direction neon tube sweep: a 2.4-radian band at 176 px × AoE with wind-up drag into a cubic ease-out strike (0.30 s cycle, impact at 0.115 s). The renderer and the collision resolver read the same blade-angle function, so the glow is the hitbox.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | MTR Express | MRT 直擊 | 5 s | 0.28 s dash along the cursor with 0.4 s i-frames; foes caught in the sweep take contact damage |
| RMB | Bamboo Parry | 竹棚格檔 | 8 s | 1.2 s parry window: a frontal attacker inside 92 px + enemy radius is parried (attacker stunned 0.7 s). First parry per window rings **DING!**, stuns everything within 265 px for 1.4 s and refunds the MTR Express cooldown — parry → re-dash is the signature combo |

Ailment: **Shock 35%** — chain lightning arcs to up to 3 foes within 260 px for 42% × effect of the hit damage.

## Waffle Gatling — 雞蛋仔重砲

- Gear bonus: **+25% crit · +45% crit damage**
- Acquisition: boss **Red Pocket (利是)**
- Color `#ffc400` · icon `waffle`

Rapid gatling of waffle rounds (1 + projectile stacks per 0.2 s volley), 660 px/s, piercing kind with 2 bounces. The lowest per-hit damage in the arsenal and the highest hit count — the crit engine of the game.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Curry Bomb | 咖哩魚蛋 | 6 s | Lobs curry fishball to the cursor (0.75 s flight); on landing a 238 px × AoE blast, heavy damage inside the 90 px core |
| RMB | Stove Turret | 茶餐廳爐 | 12 s | Drops a tea-stall stove for 8 s: snipes the nearest foe within 505 px every 0.5 s with a beam plus splash, gaining one extra beam per summon stack. While lit, **every equipped weapon fires 25% faster** |

Ailment: **Slow 100%** — 3.8 s of reduced movement. Summon tag: shares the vortex jiangshi conversion and feeds the stove beams.

## Charm Fan — 靈符寶扇

- Gear bonus: **+20% skill cooldown reduction · +6 HP/s**
- Acquisition: boss **Red Pocket (利是)**
- Color `#00e676` · icon `fan`

No primary fire — the fan orbits **3 joss-paper talismans** (+1 per Ancestral Charms stack) at 84 px, spinning faster while you move, ticking each foe every 0.42 s. Talismans deal double damage to caged foes.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Ghost Vortex | 紙錢風暴 | 9 s | 1.5 s vortex (545 px × AoE, drawn as a 0.75 ellipse): pulls foes in (brutes at half strength), breaks frontal shutter armor, and **converts foes killed inside it into hopping jiangshi** — 50% per roll, rolls and cap grow with summon stacks, minions live 18 s |
| RMB | Bagua Cage | 八卦牢籠 | 10 s | Cages the fattest enemy within 750 px (cursor fallback) in a 192 px × AoE bagua for 5 s: contained foes cannot leave the ellipse and take ×2 talisman damage |

Ailment: **Curse 100%** — 5 s; cursed foes deal up to 30% less damage with you eating their hits (scales with ailment effect).

## Mahjong Cannon — 麻雀大砲

- Gear bonus: **+30% crit damage**
- Acquisition: boss **Red Pocket (利是)**
- Color `#00e5ff` · icon `mahjong`

Three-tile spread volley (+ projectile stacks), 820 px/s, 1.7 s life, 4 bounces, piercing kind. Face-up tiles tumble with per-projectile spin.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Pong! Blast | pong blast | 5 s | The player launches along the cursor (0.42 s, power 1550) while a 10-tile shrapnel fan sprays behind for 0.8 s of bouncing damage |
| RMB | Tile Wall | 麻雀牆 | 11 s | Raises a 295 px tile wall perpendicular to the cursor 125 px ahead for 6 s — enemy projectiles smash into it |

Ailment: **Stun 40%** — 0.65 s of halted movement and attacks.

## Legendary Slipper — 奪命拖鞋

- Gear bonus: **+10% crit · +15% move speed**
- Acquisition: boss **Red Pocket (利是)**
- Color `#59b7ff` · icon `slipper`

Boomerang throw: the slipper carries infinite pierce out and curves home on the return leg, re-arming its per-pass hit set so every foe gets slapped once per direction of travel.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Mom's Aim | 媽媽指示 | 6 s | Five golden heat-seeking slippers fan out and chase the six fattest foes for 3.2 s, bouncing off terrain |
| RMB | Slipper Stomp | 拖鞋踏地 | 8 s | Thunderous stomp at 268 px × AoE: 560 knockback, 0.45 s stun, 1.6 s daze — and the player gains +3 s move speed |

Ailment: **Fear 35%** — 2.6 s of panicked fleeing.

## Folding Stool — 摺凳

- Gear bonus: **+50 max HP · +7.5% armor · +6 HP/s · −5% move speed** (armor feeds the hyperbolic diminishing-returns pool — see `CARDS.md`)
- Acquisition: boss **Red Pocket (利是)**
- Color `#ff4d5e` · icon `stool`

Sit-down fortress primary: lift 0.21 s, slam 0.14 s, impact radius 142 px × melee AoE. The heaviest base damage of the melee line.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Chair Meteor | 摺凳隕石 | 7 s | Hurls the stool as a meteor to the cursor (0.7 s lob); on landing a 196 px × AoE heavy blast |
| RMB | Sit-Down Fort | 檔主坐館 | 10 s | Sit for 1.5 s and heal 12 HP. Every hit taken while seated triggers an explosive counter-bash (0.5 s cadence): 188 px × AoE blast plus 0.8 s stun on everything around you |

Ailment: **Crush 40%** — the hit itself lands an extra 55% × effect heavy knockback slam.

## Old Ox Cleaver — 老牛牛肉刀

- Gear bonus: **+38 max HP · +18.75% attack speed · +6 HP/s**
- Acquisition: boss **Red Pocket (利是)**
- Color `#e53950` · icon `oxc`

Butcher's spin: one and a half full turns through a 116 px × melee AoE disc in 0.42 s, raised-tremble wind-up into the whirl. Bleeding foes nearby feed its fire rate.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Whirlwind Dash | 牛刀旋風 | 6 s | 0.85 s whirl along the cursor with 0.3 s i-frames, slicing everything in the spin disc |
| RMB | Guillotine | 斷頭斬 | 8 s | Launches overhead (0.34 s, power 1050) and slams a 232 px × AoE disc: non-boss foes under 25% HP are **executed** (bonus coin + 2 HP heal), everything else takes heavy 3.44-ratio damage |

Ailment: **Bleed 100%** — 4.5 s damage-over-time at 10% of pool per stack; stacks accumulate up to a cap that grows with ailment effect. Each nearby bleeding foe adds +5% attack speed (cap +50%).

## Shattered Bottle — 爆樽

- Gear bonus: **+15% attack speed · −50% crit · −30% crit damage** (the fizzy guard trades crit for tempo)
- Acquisition: boss **Red Pocket (利是)**
- Color `#3ddc84` · icon `bottle`

Lob weapon: one thrown bottle per volley (+ projectile stacks) over a 360 px × AoE range; the bottle shatters on impact into a shard burst. The lowest base damage and the loudest explosions in the market.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Bottle Nova | 爆樽新星 | 6 s | Glass nova at 218 px × AoE on an **expanding wavefront** (foes pop on the frame the visible wave crosses them, heavy + armor break), six 25%-crit piercing shards racing the shockwave, and a 168 px × AoE caltrop carpet for 6 s |
| RMB | Fizz Overdrive | 狂氣汽水 | 9 s | 4 s of fizz: bottle fire rate ×1.5 plus a 98 px × AoE blast at the cursor edge (~1.8× pool). The HUD drain ring tracks the hardened duration state machine |

Ailment: none — pure burst and field control. (Nova and caltrops also break enemy frontal armor.)

## Feather Duster — 雞毛掃

- Gear bonus: **+30% magnet · −15% move speed · +1 HP/s**
- Acquisition: boss **Red Pocket (利是)**
- Color `#ff8ac2` · icon `duster`

Whip snap: the duster lash extends from 25% to full reach at 396 px × melee AoE in 0.36 s, feathers spraying along the line — crowd clear at range.

| Slot | Skill | Chinese | CD | Effect |
| --- | --- | --- | --- | --- |
| LMB | Dust Tornado | 塵暴龍捲 | 9 s | Plants a 6 s tornado 120 px toward the cursor: drifts after the nearest foe, vacuums small foes within 335 px × AoE, erases enemy projectiles within 192 px × AoE, and discharges chain lightning every 1.2 s (2 hops + static charge, capped at 8, 280 px jumps) |
| RMB | Gale Step | 清場步 | 5 s | 0.3 s gale step toward the cursor, blasting a 312 px × AoE wake behind: 620 knockback plus erasure of every hostile projectile in the wake |

Ailment: **Poison 100%** — 5 s of damage-over-time equal to 100% × effect of pool per second.

## Ailment Reference

Chances roll per weapon hit: `base chance × (1 + ailment chance card)`. Strength and duration scale with the ailment effect / duration cards.

| Ailment | Source | Effect | Duration |
| --- | --- | --- | --- |
| Shock | Neon Cleaver | Chain lightning to 3 foes within 260 px, 42% × effect of hit damage | instant |
| Bleed | Old Ox Cleaver | DoT at 10% of pool per stack (stack cap scales with effect); feeds ox attack speed | 4.5 s |
| Poison | Feather Duster | DoT at 100% × effect of pool per second | 5 s |
| Slow | Waffle Gatling | Reduced movement speed | 3.8 s |
| Stun | Mahjong Cannon | Movement and attacks halted | 0.65 s |
| Fear | Legendary Slipper | Flees from the player | 2.6 s |
| Curse | Charm Fan | Enemy damage dealt reduced by up to 30% × effect | 5 s |
| Crush | Folding Stool | Extra heavy knockback slam at 55% × effect of hit damage | instant |
