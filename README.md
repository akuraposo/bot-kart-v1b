# Neon Foundry GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/akuraposo/bot-kart-v1b/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/akuraposo/bot-kart-v1b/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A neon-industrial kart racer in one static page: **8 racers** (you + 7 named AI
rivals), **3 tracks** (Foundry Loop, Canal Sprint, Rooftop Ring), **3 laps** per
race, **6 items**, **3 modes** and a **3-tier drift boost**.

## What's in the game

- **3 circuits**, each with its own palette, a named shortcut alley
  (Slag Alley / Dock Ramp / Antenna Cut), 4 boost pads, 12 item crates and
  12 scrap coins per lap layout.
- **8 colour-coded karts** — Velvet, Piston, Molten, Juniper, Orbit, Brass and
  Static race their own lines, brake for hairpins, drift sweepers, fire items
  and rubber-band gently so no lead is safe.
- **6 pickup items** with comeback weighting: Nitro Can, Oil Slick, Homing
  Drone, Shield Plate, EMP Pulse and Magnet Scrap. Leaders roll defence;
  the back of the pack rolls artillery.
- **3-tier drift boost** — hold Shift through a corner: blue, orange, then
  magenta sparks; release to cash the charge in as boost.
- **3 modes**: Grand Prix (3 races, championship points 15-12-10-8-6-4-2-1),
  Single Race on any track, and solo Time Trial against your best lap.
- Live HUD: position, lap, race clock + best lap, scrap counter, minimap with
  all 8 karts, full leaderboard with gaps, held-item slot, speedometer and
  boost/drift gauges. Countdown grid card with race goals and cup standings,
  finish podium with full results.

## Controls

| Input | Action |
|---|---|
| Arrows / WASD | Drive, steer, brake/reverse |
| Shift (hold + steer) | Drift — charge spark tiers, release to boost |
| Space / Enter / click | Use held item |
| P | Pause |
| Esc | Back to menu |
| 1 / 2 / 3, G / R / T | Menu shortcuts: track, Grand Prix / Race / Time Trial |

## Run it

Open `game/index.html` in any modern browser — fully static and offline, no
build step, no network. Canvas is 1280×720.

Deterministic scenes for screenshots: `game/index.html?shot=cover|grid|item|finish`
(mapped in `shots.json`). Headless playtest: `game/index.html?autotest=1` runs a
full auto-driven race plus pickup/drift checks and prints the result.

## Source layout

- `game/src/tracks.js` — 3 circuit definitions, spline sampling, shortcuts
- `game/src/racers.js` — 8-driver roster, grid slots, GP points
- `game/src/items.js` — 6 items, comeback roulette, slicks/drones/EMP
- `game/src/physics-drift.js` — grip model, 3-tier drift, boost pads, bumps
- `game/src/ai-drivers.js` — racing lines, corner braking, item timing
- `game/src/race.js` — countdown/laps/positions/finish state machine
- `game/src/render-world.js` — pre-rendered neon circuit, karts, effects
- `game/src/render-hud.js` — HUD, minimap, leaderboard, menu, podium
- `game/src/audio.js` — tiny WebAudio synth (engine, countdown, hits)
- `game/src/shots.js` — deterministic screenshot scenes + autotest
- `game/src/main.js` — boot, input, screen flow, fixed-step loop

## License

MIT — see `LICENSE`.
