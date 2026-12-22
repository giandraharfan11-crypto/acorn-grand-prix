# Acorn Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/giandraharfan11-crypto/acorn-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/giandraharfan11-crypto/acorn-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer that runs in a desktop browser from static
files — no build step, no network requests, no libraries. Nine karts, three
laps of a pine-forest circuit with hills, banked bends, a hairpin with a dirt
shortcut, item crates, drift boosts and a finish-line podium.

## Play

Serve the `game/` folder with any static file server and open `index.html`,
or open `game/index.html` directly in Chrome.

- **Drive:** Arrow keys or WASD (mouse: hold to accelerate, move to steer)
- **Drift:** hold Shift while steering, release for a mini-boost
- **Item:** Space — Acorn Shot, Soap Slick, Carrot Rocket, Leaf Shield or
  the Golden Acorn, rolled from floating acorn crates (better items when
  you are behind, so comebacks are always on)
- **Pause:** P or Esc · **Restart:** R · **Sound:** M

Blue chevron pads boost you. The dirt chord inside the hairpin does not slow
you down — find it and cut the corner. Music and sound effects are procedural
WebAudio; every sprite is drawn with canvas vector art.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/track.js` — circuit segments, scenery placement, minimap outline
- `game/src/karts.js` — racers, rival AI, vector kart sprite
- `game/src/items.js` — item roulette, crates, projectiles and hazards
- `game/src/scenery.js` — background layers and roadside art
- `game/src/hud.js` — lap/position plates, speed gauge, minimap, menus, podium
- `game/src/audio.js` — procedural music, engine and effects
- `game/src/main.js` — projection, physics, race flow, input
  (`?shot=grid|race|item|finish` arranges screenshot scenes, `?selftest=1`
  runs a full simulated race and reports PASS/FAIL)
- `main.ts` — Node 22 hand-in: copies `game/` + `screenshots/` to `/output`
  (`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json` via
  `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game: the lap-2 cover race, the
  starting grid under the gantry, items in flight, and the finish podium

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6neab42c&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
