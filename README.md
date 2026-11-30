# Emberwild

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/bayusapta22/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/bayusapta22/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberwild** is a complete, original 2D top-down survival game, built for the
[make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200).
No libraries, no network requests, no audio files — just canvas, keyboard and
mouse.

## Play

You are a hooded wanderer in a forest clearing. Gather by day, keep the fire
lit, and survive the wolves until dawn.

- **Move** — WASD / arrow keys. **Gather** — E next to a tree, rock or berry bush.
- **Attack** — Space swings the hatchet and drives wolves off.
- **Eat** — Q eats a berry (+18 food). **Cook** — F at a lit campfire turns a
  berry into a hearty meal (+38 food).
- **Craft** — C opens the craft menu: Torch (1 wood + 1 fiber), Campfire kit
  (3 wood + 2 stone), Wooden Wall (2 wood, raised at once in front of you).
- **Build** — select a Torch or Campfire kit in the hotbar (keys 1–6) and click
  the ground to place it. Campfire light is the one thing wolves will not enter.
- **Pause** — P or Esc. **Restart** — R on the game-over screen.

Health drains when hunger hits zero, and hunger drains faster at night. Wolves
slip in from the treeline at dusk. Survive until dawn and the day counter
climbs — each dawn sprouts fresh trees, rocks and bushes, and the next night
brings more wolves.

## Run it

```sh
# Serve the game folder (any static server works) and open it in desktop Chrome:
npx serve game
# or
python3 -m http.server 8080 --directory game
```

Staged screenshot scenes live at `?shot=start|day|night|dawn&seed=1`
(see `shots.json`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts` (the kit's copy, unchanged).

## Layout

```
main.ts            hand-in program
vendor/            makefun-game.ts (kit copy, unchanged)
game/
  index.html       page that loads the game
  src/
    config.js      tuning + shared constants
    world.js       seeded terrain + nodes
    input.js       keyboard + mouse
    player.js      movement, hunger, health, sprite
    gather.js      chop / mine / pick
    craft.js       recipes + campfires, torches, walls
    enemies.js     wolves
    daynight.js    day/night cycle + sky
    audio.js       WebAudio synth effects
    render.js      canvas drawing, HUD, overlays
    shots.js       deterministic ?shot= scenes
    main.js        game loop + state machine
screenshots/      4 real renders of the game's own code (960×540)
shots.json         screenshot scene map
```

## License

MIT — see `LICENSE`.
