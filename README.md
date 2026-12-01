# Sunnybrook Garden

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Rizkiakbar00010/gardening-game-makefun/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Rizkiakbar00010/gardening-game-makefun/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

A cozy gardening game: plant seeds, water them, harvest at the right moment and
sell your crops at the market stall to reach 250 coins and win the Harvest
Festival.

## How to play

- **Click a bed** to use your current tool on it.
- **1 Plant · 2 Water · 3 Harvest** — Q cycles the seed, or click a seed in the
  pouch on the left.
- Watered crops grow overnight. Dry crops barely grow. Crops grow fastest in
  their favourite season, and rain waters every bed for free.
- Weeds block planting — click them to pull. Snails slow a crop down — click
  to shoo them away.
- Refill the watering can at the pond (**R**). Sell the basket at the market
  stall (**S**). End the day (**N**) to grow everything overnight.
- Reach **250 coins** to win the Harvest Festival.

Mouse and keyboard: arrows/WASD walk the gardener, Space uses the tool,
B opens the seed shop, H shows help, P pauses, M mutes.

## Play it

Serve `game/` with any static server and open `game/index.html` in a desktop
browser — the game loads nothing from the network. For local play:

```
node serve.ts
```

then open http://localhost:8080.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code, staged by `game/src/shots.js` with `?shot=start|play|harvest|season`
(see `shots.json`).

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored
`vendor/makefun-game.ts` library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see LICENSE.
