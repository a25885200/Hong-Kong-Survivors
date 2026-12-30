# Kowloon Chaos - 九龍大亂鬥

**Kowloon Chaos** is a fast-paced browser "survivors" brawler set in a Hong Kong night market. Fight escalating waves of street enemies, collect upgrades, unlock weapons, defeat bosses, and survive as long as possible.

Play the hosted game at **https://kowloon-chaos.uncletims.net/**.

## Screenshots

<p align="center">
  <img src="kowloon-chaos/test/_r0_boot.png" alt="Kowloon Chaos main menu" width="49%">
  <img src="kowloon-chaos/test/_r2_avenue.png" alt="Kowloon Chaos gameplay in a night market" width="49%">
</p>

## Features

- Nine playable weapons with independent attacks and active skills
- Cursor-aimed LMB and RMB abilities
- Four-slot weapon belt with automatic firing for every equipped weapon
- Level-up card drafts with stat, family, and weapon upgrades
- Boss encounters and guaranteed Red Pocket weapon rewards
- Normal and elite enemies, curses, summons, status ailments, and pickups
- Persistent top-100 leaderboard with server-side validation
- Responsive Canvas 2D rendering with keyboard and mouse controls
- Zero-dependency static game server using Node.js

## Requirements

- Node.js for the local development server
- A modern browser with Canvas 2D and Web Audio support
- Windows batch scripts are provided for convenience

## Run Locally

### Windows

For a desktop server manager, open:

```text
kowloon-chaos\Start-Server.hta
```

The HTA launcher provides port, Node.js executable, and server-folder settings, plus Start, Restart, Stop, and Close controls. It can open Chrome, Edge, or the default browser after the server is ready and writes live output to `kowloon-chaos\Start-Server.log`.

The launcher frees the selected port before starting the server, runs Node.js without a visible command window, and detects readiness from the local listening port. If the server does not listen within 30 seconds, the launcher reports the last readiness error. Close stops the server first.

For a simple command-window server, run this from the repository root:

```bat
start-server.bat
```

Then open **http://127.0.0.1:8765**.

To use a custom port:

```bat
start-server.bat 3000
```

### Node.js

From the game directory:

```bat
cd kowloon-chaos
node server.mjs
```

The server listens on port `8765` by default. Set `PORT` to choose another port:

```bat
set PORT=3000
node server.mjs
```

## Controls

| Action | Control |
| --- | --- |
| Move | WASD or arrow keys |
| Active skill 1 | Left mouse button |
| Active skill 2 | Right mouse button |
| Switch equipped weapon | 1-4 or mouse wheel |
| Toggle stats | TAB |
| Toggle crosshair | C |
| Toggle music | M |
| Pause | P |
| Toggle hitbox debug | F3 |

## Leaderboard

The Node.js server provides a local leaderboard API:

- `GET /api/leaderboard` - read the ranked top 100
- `POST /api/leaderboard` - submit a completed run
- `OPTIONS /api/leaderboard` - CORS preflight

Submitted runs are ranked by survival time, then kills. The store is persisted to `kowloon-chaos/data/leaderboard.json`, excluded from static delivery, and updated with atomic writes.

## Build

Create the publish output with:

```bat
build.bat
```

The build creates `dist/kowloon-chaos` with the game, `server.mjs`, and `Start-Server.hta`. The published launcher and server are placed together, so the launcher can use that folder as its default server directory.

Runtime data and the manager log are not copied into the build. The server stores leaderboard data in `data/leaderboard.json` beneath its working folder. To keep the leaderboard outside the replaceable `dist` output, set the launcher’s server folder to a stable location such as `kowloon-chaos`.

Before replacing `dist`, the build preserves an existing published `data/leaderboard.json` in `kowloon-chaos/data/leaderboard.json` when no source copy exists. If both copies exist and differ, the build stops before cleaning the output so neither copy is overwritten.

## Tests

Run the available checks from `kowloon-chaos/`:

```bat
node test/performance-harness.mjs
node test/renderer-smoke.mjs
node test/renderer-check.mjs
node test/assets-smoke.mjs
node test/registry-link.mjs
node test/browser-check.mjs
node test/leaderboard-api.test.mjs
node test/superboss-harness.mjs
```

Additional test and playtest utilities are stored in `test/` and `playtest/`.

## Project Layout

```text
.
├── README.md
├── build.bat                 # Create dist/kowloon-chaos
├── start-server.bat          # Start the local game server
└── kowloon-chaos/
    ├── index.html            # Game page
    ├── styles.css            # Interface and menu styles
    ├── server.mjs            # Static server and leaderboard API
    ├── Start-Server.hta      # Windows desktop server manager
    ├── Start-Server.log      # HTA launcher output log
    ├── src/                  # Game engine, weapons, enemies, UI, and assets
    ├── data/                 # Runtime leaderboard JSON
    ├── test/                 # Automated game and server checks
    └── *.md                  # Weapon, enemy, card, and performance docs
```

## Documentation

- [Weapon catalog](kowloon-chaos/WEAPONS.md)
- [Enemy catalog](kowloon-chaos/ENEMIES.md)
- [Upgrade card catalog](kowloon-chaos/CARDS.md)
- [Performance notes](kowloon-chaos/PERFORMANCE.md)
