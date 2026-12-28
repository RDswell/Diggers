# Diggers

An arcade digging game for the browser and iPhone. Carve tunnels, stun creatures
with your horn, and drop boulders on the rest. Plain JavaScript on a canvas, with
no build step and no dependencies.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Move and dig | Drag anywhere | Arrow keys or WASD |
| Horn (hold to repeat) | Horn button | Space |
| Pause | Pause button | P or Esc |

## Scoring

| Action | Points |
|---|---|
| Dig a cell | 10 |
| Burst a wisp | 200 to 500, more when deeper |
| Burst a cinder | 400 to 1,000, more when deeper |
| Boulder crush | 1,000 for one, 2,500 for two, 4,000 for three, 6,000 for four |

You get an extra life every 10,000 points.

## Run and test

    npm start        # then open http://localhost:8000
    npm test         # needs Node 20 or later
    npm run bundle   # optional single-file copy in dist/

## Code

- `js/config.js`: speeds, timings and scores. Tune the feel here.
- `js/world.js`: the ground, tunnels and level generator
- `js/game.js`: the rules, with no drawing code, so tests can run it
- `js/render.js`: all drawing
- `js/input.js`: touch and keyboard
- `docs/PLAN.md`: what is done and what comes next
