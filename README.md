# Diggers

An arcade digging game for the browser and iPhone. Carve tunnels, inflate creatures
with your pump until they pop, and drop boulders on the rest. Plain JavaScript on a canvas, with
no build step and no dependencies.

## Controls

| | Phone | Keyboard |
|---|---|---|
| Move and dig | Drag anywhere | Arrow keys or WASD |
| Pump (hold to repeat) | Pump button | Space |
| Pause | Pause button | P or Esc |

## Scoring

| Action | Points |
|---|---|
| Dig a cell | 10 |
| Pop a creature | 200 to 500, more when deeper |
| Pop a cinder from the side | Double |
| Boulder crush | 1,000 for one, 2,500 for two, 4,000 for three, 6,000 for four |
| Bonus gem | 400 on level 1, rising to 5,000 |

## Rules worth knowing

- There are ten designed levels. After that the dig goes on with random ones.
- Walking away lets go of a hooked creature, and it shrinks back if you stop pumping.
- Creatures drift through dirt as a pair of eyes. You cannot pump them until they land.
- Cinders breathe fire sideways, straight through dirt.
- Dropping two boulders brings out a bonus gem at the centre for ten seconds.
- The last creature runs for the surface. If it escapes you clear the level but miss its points.

You get an extra life every 10,000 points.

## Run and test

    npm start        # then open http://localhost:8000
    npm test         # needs Node 20 or later
    npm run bot      # optional, measures level difficulty (takes a few minutes)
    npm run bundle   # optional single-file copy in dist/

## Code

- `js/config.js`: speeds, timings and scores. Tune the feel here.
- `js/levels.js`: the ten designed levels, drawn as text maps you can edit
- `js/world.js`: the ground, tunnels and level loading
- `js/game.js`: the rules, with no drawing code, so tests can run it
- `js/render.js`: all drawing
- `js/sprites.js`: the pixel art, as text
- `js/audio.js`: the tune and sound effects
- `js/input.js`: touch and keyboard
- `tools/bot.mjs`: plays each level many times to measure its difficulty
- `docs/PLAN.md`: what is done and what comes next

## Credits

The font is Press Start 2P by CodeMan38, under the SIL Open Font License (`assets/FONT-LICENSE.txt`).
