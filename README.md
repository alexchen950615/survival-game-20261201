# Embervale — Survive the Long Night

An original top-down 2D survival game in plain vanilla JavaScript on canvas.
No libraries, no network requests, no build step: open `game/index.html` in a
desktop browser and play.

## How to play

- **WASD / arrows** — move. **Mouse** — aim. **Click** — chop a tree, mine a
  rock, pick berries, gather fiber; with a spear, thrust at a wolf.
- **E** — eat berries. **C** — open the craft panel (keys 1–5 or click).
  **F** — light / douse your torch. **P** — pause. **M** — mute. **R** —
  restart after the vale claims you.

## The rules

- Gather **wood, stone, berries and fiber** from the vale.
- Craft a **campfire** (5 wood + 3 stone), a **lean-to shelter** (8 wood +
  4 fiber), a **torch** (1 wood + 1 fiber), a **wooden spear** (3 wood +
  1 stone) and **berry stew** (3 berries, cooked at a campfire).
- Watch **health, hunger and warmth**. A full day is 150 seconds; at night
  the cold bites and **gloom wolves** hunt — they circle your campfire's
  light and bolt at dawn. Rain makes you colder; a shelter slowly heals you.

## Screenshots

`1-day.jpg` (cover) — midday at camp; `2-night.jpg` — night by the fire;
`3-gather.jpg` — chopping a tree; `4-craft.jpg` — the craft panel in the
rain at dusk. All four are real renders of this game's own code, taken in
headless Chromium with `?shot=day|night|gather|craft`.

## Layout

- `game/` — the playable game: `index.html` + `src/*.js` (one job per file:
  `config`, `random`, `world`, `player`, `crafting`, `wolves`, `input`,
  `audio`, `render`, `shots`, `main`).
- `screenshots/` — the four screenshots above.
- `main.ts` — the make.fun hand-in program: copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `serve.ts` — `node serve.ts` serves the game at http://localhost:8080.

## License

MIT. An original game — no borrowed art, names, characters or music.
