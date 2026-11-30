# Embervale build note — 2026-12-01

Game: Embervale, an original top-down 2D survival game (vanilla JS canvas, no
libraries, no network). Repo: https://github.com/alexchen950615/survival-game-20261201
Rebuilt from scratch in this session (2026-12-01 07:13+ CST) after the
competition opened 2026-11-30T22:00:00Z; the previous build's repo was created
before the opening, so this is a fresh rewrite in a fresh repo.

Mechanics: gather wood/stone/berries/fiber; craft campfire, lean-to shelter,
torch, wooden spear, berry stew; health/hunger/warmth; 150s day/night cycle;
gloom wolves hunt at night and circle campfire light; rain and dawn fog.

Screenshots (real headless-Chromium renders via CDP, 1280x720 JPEG):
- 1-day.jpg 59,274 B — cover: day, player, campfire, shelter, wolf, +3 Wood
- 2-night.jpg 52,408 B — night, campfire glow, 3 wolves, torch
- 3-gather.jpg 67,795 B — chopping a tree, +3 Wood, berry bushes
- 4-craft.jpg 69,422 B — craft panel open in the rain at dusk

Verification:
- main.ts ran twice; dossier.json byte-identical (sha256 ad0b63382c35e1c2e74630a79fa66528c01527ff9e153d7e48fb10174c8de7b0, 400,989 bytes)
- Manual gate checks pass: 0 symlinks, 14 game entries, 65,893 bytes,
  index.html 919 B, no http(s) references, all 11 modules parse as ESM,
  game played in headless Chrome with zero console errors (CDP: title click,
  move, craft panel open, hunger ticked down).
- grade-local could NOT run: the kit's scorer is not published
  ("its scorer and reference data are not published in the kit, so the
  house grades it"). No local verdict exists; the house grades on submit.

usage.jsonl: OMITTED — no real token counts from this harness; do not fabricate.
Entry NOT submitted — parent submits.
