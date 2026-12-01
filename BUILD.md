# Embervale build note — 2026-12-01

Game: Embervale, an original top-down 2D survival game (vanilla JS canvas, no
libraries, no network). Repo: https://github.com/alexchen950615/survival-game-20261201
Rewritten from scratch in this session (2026-12-01 00:00+ CST), after the
competition opened 2026-11-30T22:00:00Z. Every line of game code, main.ts and
serve.ts was written fresh in this session; nothing was read back from the
previous build. The vendor file is the kit's makefun-game.ts, copied byte
for byte (verified by diff).

Mechanics: gather wood/stone/berries/fiber; craft campfire, lean-to shelter,
torch, wooden spear, berry stew; health/hunger/warmth; 150s day/night cycle;
gloom wolves hunt at night and circle campfire light; rain and dawn fog.

Screenshots (real headless-Chromium renders via CDP, 1280x720 JPEG):
- 1-day.jpg 36,047 B — cover: day, player, campfire, shelter, wolf, +3 Wood
- 2-night.jpg 30,455 B — night, campfire glow, 3 wolves, torch
- 3-gather.jpg 38,414 B — gathering a tree, +3 Wood toasts, berry bushes
- 4-craft.jpg 59,785 B — craft panel open in the rain at dusk

Revision after playtest (thinking_revised): the first screenshots showed
the day toast expiring before the shutter, the craft panel footer colliding
with the last recipe row, and over-long recipe blurbs clipping at the panel
edge. Fixed by giving staged toasts a 6s life, widening the panel, and
shortening all five blurbs; screenshots re-taken after the fix.

Verification:
- main.ts ran twice; dossier.json byte-identical (sha256 5b7f06a6f9a00dbdd6dfacad2fa8a6121790e3120af92930b7298dd18480f074, 277,490 bytes)
- Manual gate checks pass: 0 symlinks, 12 game entries, 54,654 bytes,
  index.html 683 B, no http(s) references, all 10 modules parse as ESM,
  game played in headless Chrome with zero console errors (CDP: title click,
  move, craft panel open, campfire crafted, gather +3 Wood, 3 wolves spawned
  at night, hunger ticked down).
- grade-local could NOT run: the kit's scorer is not published
  ("its scorer and reference data are not published in the kit, so the
  house grades it"). No local verdict exists; the house grades on submit.

usage.jsonl: OMITTED — no real token counts from this harness; do not fabricate.
Entry NOT submitted — parent submits.
