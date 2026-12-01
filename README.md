# Embervale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/alexchen950615/survival-game-20261201/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/alexchen950615/survival-game-20261201/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original top-down 2D survival game, written in vanilla JavaScript on
canvas — no libraries, no network requests. You wake in a pine valley with
nothing. Gather wood, stone, berries and fiber; build a campfire and a
lean-to; keep your health, hunger and warmth up; and when night falls, the
gloom wolves come out of the dark. A lit campfire makes them pace its glow
instead of closing in.

## How to play

- **WASD / arrows** — move
- **E** (hold, or click a nearby node) — gather wood, stone, berries, fiber
- **C** — open the crafting panel (**1–5** or click to craft)
- **Q** — eat a berry
- **F** — feed or relight a nearby campfire (costs 1 wood)
- **Space** — strike with a wooden spear
- **P** — pause · **R** — try again after the valley keeps you

## The day

One full cycle lasts 150 seconds: morning fog, a working day, dusk, then a
night of wolves. Rain comes and goes and chills you faster. Warmth drains
at night and returns near a lit campfire, under a lean-to roof, or with a
torch in hand. Hunger falls steadily; berries help, a berry stew cooked at
a campfire helps more. When hunger or warmth hits zero, health follows.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's `buildDossier`.

## Screenshots

The four images under `screenshots/` are real renders of this code in
headless Chromium (1280×720): a day cover, a night at the campfire, a
gathering moment, and the crafting panel open in the rain at dusk. They
were staged with the game's own `?shot=day|night|gather|craft` setups,
which arrange live game state — nothing is edited or composited.

## License

MIT. See `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=seh6ntm2&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
