# Upgrade Card Catalog

This catalog covers universal cards, projectile-family cards, and the generated upgrades for each weapon. **Weapons are no longer drafted** — the boss **Red Pocket (利是)** is the sole weapon-acquisition pipeline (see below), so every draft slot focuses on stats, families and weapon upgrades.

Rarity tiers: **Street** (rarity 0), **Deluxe** (rarity 1), **Legendary** (rarity 2). Repeatable cards have no stack limit.
Offensive card bonuses are reduced by 20%; fractional summon and talisman bonuses are probabilistically rounded to preserve their listed averages. **Projectile and pierce bonuses are guaranteed integers** — every Extra Round / Through & Through stack adds exactly +1.

Armor points from cards and gear (Newspaper Jacket, Folding Stool) stack into one raw armor pool that converts to effective damage reduction through a hyperbolic diminishing-returns curve: every stack still helps, and the total asymptotically approaches **65% max damage reduction** without ever reaching immunity. The stats panel shows the effective reduction next to the raw armor value.

Weapon-only upgrades are offered while that weapon is equipped — **all of them are Street rarity**, so equipped weapons keep scaling smoothly all run. Family cards are eligible when at least one qualifying weapon is equipped.

## Weapon Acquisition — the Boss Red Pocket (利是)

Every defeated boss drops a **Red Pocket**. Collecting it:

1. **Forces a random unequipped weapon** into a free belt slot (max 4), activating its `CFG.syn` passive gear synergy immediately.
2. Runs the **New Weapon Acquired** celebration — a brief dramatic freeze (the world holds its breath; no unfair damage), a spring-in card reveal with golden/crimson particle bursts, glowing rim light and a fanfare sting. Click / Space / Enter continues.
3. **Fallback:** when the belt is full or every weapon in the roster is already owned, the pocket pays out instead — +35 HP, a 12%-of-next-level XP stash (minimum 15 XP) and an 8-coin shower.

Duo bosses drop one pocket each; a second pocket queues behind the first reveal.

## World Pickups

| Pickup | Chinese name | Drop chance per kill | Effect |
| --- | --- | --- | --- |
| Pineapple Bun | 菠蘿包 | 1.4% × drop-rate multiplier | Restore 30 HP immediately |
| Xiao Long Bao | 小籠包 | 1.4% × drop-rate multiplier | Restore 2% max HP per second for 5 seconds; repeat pickups extend the duration without increasing the rate |
| **+1 Card Refresh** | ⟳ | **0.3% × drop-rate multiplier** (extremely rare) | Grants one draft reroll charge. During any level-up draft, the **⟳ Refresh All (N)** button (or the R key) spends a charge to cleanly re-roll all four offered cards |
| Red Pocket | 利是 | boss drop (guaranteed) | See Weapon Acquisition above |

## Universal Cards

| Card | Chinese name | Rarity | Effect | Stack limit |
| --- | --- | --- | --- | --- |
| Wah! Damage | 威力大增 | Deluxe | +9.6% damage for all weapons | Uncapped |
| Turbo Hands | 快手快手 | Street | +8% fire rate | Uncapped |
| Rooftop Feet | 飛毛腿 | Street | +7% move speed | Uncapped |
| Pineapple Bun | 菠蘿包 | Street | +25 max HP and heal 25 HP | Uncapped |
| Octopus Magnet | 八達通 | Street | +35% pickup range | Uncapped |
| Silk Stocking Tea | 絲襪奶茶 | Deluxe | +1 max shield and refill shields | Uncapped |
| Grandma's Hug | 婆婆補身 | Street | Heal 45 HP | Uncapped |
| Pork Chop Tonic | 叉燒滋補 | Deluxe | +2 HP/s regeneration | Uncapped |
| Lucky Cat Paw | 招財貓爪 | Deluxe | +4.8% critical chance | Uncapped |
| Big Uncle Swing | 師兄重手 | Deluxe | +14.4% critical damage | Uncapped |
| Newspaper Jacket | 日報勞累 | Deluxe | +6% armor (with diminishing returns up to 65% max damage reduction) | Uncapped |
| Dim Sum Timing | 点心火候 | Deluxe | -7.2% tactical skill cooldown | Uncapped |
| Overclocked Street God | 強到喊 | Legendary | +8% damage and +8% fire rate | Uncapped |
| Big Area Gang | 範圍加大 | **Legendary** | +9.6% area of effect | Uncapped |
| Extra Round | 多射一發 | **Legendary** | **+1 projectile (guaranteed)** from every projectile weapon. Projectile-family card | Uncapped |
| Through & Through | 一穿到底 | **Legendary** | **+1 pierce (guaranteed)** — projectiles keep flying through foes. Projectile-family card | Uncapped |
| Heavy Caliber | 巨型彈頭 | Deluxe | **+15% projectile size** — sprite AND collision hitbox grow together, 1:1. Projectile-family card | Uncapped |
| High Velocity | 超音速彈道 | Street | **+18% projectile velocity** — rounds fly hotter across the market. Projectile-family card | Uncapped |
| More Spirits | 多一隻 | Legendary | +0.8 summons per stack on average; fractional bonus rounds randomly for vortex jiangshi and stove-turret beams | Uncapped |
| Octopus Wisdom | 章魚智慧 | Legendary | +10% XP gained from pickups | Uncapped |
| Lucky Sweep | 執到手軟 | Deluxe | +30% drop rate | Uncapped |
| Keen Trigger | 狀態連發 | Deluxe | +20% ailment chance | Uncapped |
| Potent Ritual | 效果加強 | Deluxe | +16% ailment effect | Uncapped |
| Lingering Hex | 持續加長 | Deluxe | +16% ailment duration | Uncapped |

## Weapon Cards

Each weapon section lists its weapon-specific upgrades and eligible weapon-family cards. Repeatable upgrades have no stack limit. **Every per-weapon card is Street rarity.**

### 霓虹斬 — NEON CLEAVER

Gear bonus when added to the belt: **+7.5% attack speed, +5% move speed, and +2 shields**. Base ailment: **Shock, 35%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Sharper Neon (霓虹斬利刃) | Street | +24% Neon Cleaver damage |
| Wrist Flick (甩手斬) | Street | Neon Cleaver swings 20% faster |
| 霓虹斬 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 霓虹斬 開刃 (Base Damage) | Street | +12.8 base damage to primary attacks and skills |
| 霓虹斬 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |

### 雞蛋仔重砲 — WAFFLE GATLING

Gear bonus: **+25% critical chance and +45% critical damage**. Base ailment: **Slow, 100%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Extra Batter (雞蛋仔加漿) | Street | +24% Waffle Gatling damage |
| Oiled Hopper (加機油) | Street | Waffle Gatling fires 20% faster |
| 雞蛋仔重砲 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 雞蛋仔重砲 開刃 (Base Damage) | Street | +4 base damage to primary attacks and skills |
| 雞蛋仔重砲 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |
| Extra Round (多射一發) | Legendary | **+1 projectile (guaranteed)** per volley. Projectile-family card |
| Through & Through (一穿到底) | Legendary | **+1 pierce (guaranteed)** per projectile. Projectile-family card |
| Heavy Caliber (巨型彈頭) | Deluxe | +15% projectile size, 1:1 visual/hitbox. Projectile-family card |
| High Velocity (超音速彈道) | Street | +18% projectile velocity. Projectile-family card |
| More Spirits (多一隻) | Legendary | +0.8 summons per stack on average; fractional bonus rounds randomly for vortex jiangshi and stove-turret beams |

### 靈符寶扇 — CHARM FAN

Gear bonus: **+20% skill cooldown reduction and +6 HP/s regeneration**. Base ailment: **Curse, 100%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Ancestral Charms (祖傳靈符) | Street | +24% Charm Fan damage and an average of +0.8 talisman per stack |
| 靈符寶扇 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 靈符寶扇 開刃 (Base Damage) | Street | +6.4 base damage to primary attacks and skills |
| 靈符寶扇 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |
| More Spirits (多一隻) | Legendary | +0.8 summons per stack on average; fractional bonus rounds randomly for vortex jiangshi and stove-turret beams |

### 麻雀大砲 — MAHJONG CANNON

Gear bonus: **+30% critical damage**. Base ailment: **Stun, 40%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Weighted Tiles (麻雀加重) | Street | +24% Mahjong Cannon damage |
| Dealing Dealer (自摸手速) | Street | Mahjong Cannon fires 20% faster |
| 麻雀大砲 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 麻雀大砲 開刃 (Base Damage) | Street | +6.4 base damage to primary attacks and skills |
| 麻雀大砲 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |
| Extra Round (多射一發) | Legendary | **+1 projectile (guaranteed)** per volley. Projectile-family card |
| Through & Through (一穿到底) | Legendary | **+1 pierce (guaranteed)** per projectile. Projectile-family card |
| Heavy Caliber (巨型彈頭) | Deluxe | +15% projectile size, 1:1 visual/hitbox. Projectile-family card |
| High Velocity (超音速彈道) | Street | +18% projectile velocity. Projectile-family card |

### 奪命拖鞋 — LEGENDARY SLIPPER

Gear bonus: **+10% critical chance and +15% move speed**. Base ailment: **Fear, 35%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Grippy Soles (拖鞋加鞋帶) | Street | +24% Legendary Slipper damage |
| Slipper Toss (掟拖鞋) | Street | Legendary Slipper hurls 20% faster |
| 奪命拖鞋 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 奪命拖鞋 開刃 (Base Damage) | Street | +10.4 base damage to primary attacks and skills |
| 奪命拖鞋 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |
| Extra Round (多射一發) | Legendary | **+1 projectile (guaranteed)** per volley. Projectile-family card |
| Through & Through (一穿到底) | Legendary | **+1 pierce (guaranteed)** per projectile. Projectile-family card |
| Heavy Caliber (巨型彈頭) | Deluxe | +15% projectile size, 1:1 visual/hitbox. Projectile-family card |
| High Velocity (超音速彈道) | Street | +18% projectile velocity. Projectile-family card |

### 摺凳 — FOLDING STOOL

Gear bonus: **+50 max HP, +7.5% armor (diminishing returns, 65% cap), +6 HP/s, -5% move speed**. Base ailment: **Crush, 40%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Reinforced Hinges (摺凳加固) | Street | +24% Folding Stool damage |
| Stall Rhythm (檔主手速) | Street | Folding Stool swings 20% faster |
| 摺凳 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 摺凳 開刃 (Base Damage) | Street | +16 base damage to primary attacks and skills |
| 摺凳 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |

### 老牛牛肉刀 — OLD OX CLEAVER

Gear bonus: **+38 max HP, +18.75% attack speed, +6 HP/s**. Base ailment: **Bleed, 100%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Honed Old Ox (老牛開刃) | Street | +24% Old Ox Cleaver damage |
| Carnival Hands (牛肉刀手) | Street | Old Ox Cleaver spins 20% faster |
| 老牛牛肉刀 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 老牛牛肉刀 開刃 (Base Damage) | Street | +8 base damage to primary attacks and skills |
| 老牛牛肉刀 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |

### 爆樽 — SHATTERED BOTTLE

Gear bonus: **+15% attack speed, -50% critical chance, -30% critical damage**. No base ailment.

| Card | Rarity | Effect |
| --- | --- | --- |
| Pressure Grade (爆樽增壓) | Street | +24% Shattered Bottle damage |
| Shake & Bake (拉搖汽水) | Street | Shattered Bottle jabs 20% faster |
| 爆樽 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 爆樽 開刃 (Base Damage) | Street | +3.2 base damage to primary attacks and skills |
| 爆樽 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |
| Extra Round (多射一發) | Legendary | **+1 projectile (guaranteed)** per volley. Projectile-family card |
| Through & Through (一穿到底) | Legendary | **+1 pierce (guaranteed)** per projectile. Projectile-family card |
| Heavy Caliber (巨型彈頭) | Deluxe | +15% projectile size, 1:1 visual/hitbox. Projectile-family card |
| High Velocity (超音速彈道) | Street | +18% projectile velocity. Projectile-family card |

### 雞毛掃 — FEATHER DUSTER

Gear bonus: **+30% magnet, -15% move speed, +1 HP/s**. Base ailment: **Poison, 100%**.

| Card | Rarity | Effect |
| --- | --- | --- |
| Fluff Reload (雞毛補充) | Street | +24% Feather Duster damage |
| Dust Twirl (掃骨spin) | Street | Feather Duster snaps 20% faster |
| 雞毛掃 精進 (Skill Mastery) | Street | Tactical skills cool down 16% faster |
| 雞毛掃 開刃 (Base Damage) | Street | +8.8 base damage to primary attacks and skills |
| 雞毛掃 調校 (Skill Mult) | Street | +20% active-skill damage multiplier |