// Plays every designed level many times and reports how hard each one is.
// The bot tries a few moves about a second ahead and takes the best, five times
// a second. It cannot foresee the enemies' random choices.
// Usage: node tools/bot.mjs [games per level] [first level] [last level]
import { Game } from '../js/game.js';
import { World, makeRng } from '../js/world.js';
import { DIRS } from '../js/config.js';
import { LEVELS } from '../js/levels.js';

const [GAMES = 30, FIRST = 1, LAST = LEVELS.length] = process.argv.slice(2).map(Number);
const NAMES = Object.keys(DIRS), LOOK = 1 / 30;
const HORN = { dir: null, horn: true }, REST = { dir: null, horn: false };
const PLANS = [[HORN, HORN], [REST, HORN], ...NAMES.flatMap((dir) => [[{ dir, horn: false }, { dir, horn: false }], [{ dir, horn: false }, HORN]])];

const same = (d) => d && Object.values(DIRS).find((k) => k.x === d.x && k.y === d.y);
function copy(g, rng) {
  const { rng: _, dist: __, wayOut: ___, ...state } = g;
  const c = Object.setPrototypeOf(structuredClone({ ...state, world: { ...g.world }, events: [] }), Game.prototype);
  Object.setPrototypeOf(c.world, World.prototype);
  c.player.d = same(c.player.d); c.player.facing = same(c.player.facing);
  for (const e of c.enemies) e.d = same(e.d);
  c.rng = rng;
  return c;
}

function judge(g, plan, rng) {
  const c = copy(g, rng), start = c.score;
  for (let i = 0; i < 36; i++) {
    c.step(LOOK, plan[i < 8 ? 0 : 1]);
    if (c.state === 'dying') return -1000 + i;
    if (c.state === 'clear') return 1000 - i;
  }
  const p = c.player;
  let s = (c.score - start) * 0.05 + (p.hose?.target ? 4 + p.hose.target.puff : 0) + rng() * 0.8;
  const far = c.enemies.map((e) => Math.abs(e.px - p.px) + Math.abs(e.py - p.py));
  s -= Math.abs(Math.min(...far) - 2) * 1.2;
  return s - far.filter((d) => d < 1.6).length * 3;
}

for (let level = FIRST; level <= LAST; level++) {
  let clear = 0, time = 0, stuck = 0, lived = 0;
  const how = {};
  for (let i = 0; i < GAMES; i++) {
    const g = new Game(i + 1), rng = makeRng(i * 31 + level);
    g.newGame();
    g.level = level;
    g.loadLevel();
    let input = REST, t = 0;
    for (; t < 60 * 120 && !['clear', 'dying'].includes(g.state); t++) {
      if (t % 12 === 0 && g.state === 'playing') {
        let top = -Infinity;
        for (const plan of PLANS) {
          const s = judge(g, plan, rng);
          if (s > top) { top = s; input = plan[0]; }
        }
      }
      g.step(1 / 60, input);
    }
    lived += t / 60;
    if (g.state === 'clear') { clear++; time += t / 60; }
    else if (g.state === 'dying') { const e = g.events.find((k) => k.type === 'die'); how[e.how] = (how[e.how] || 0) + 1; }
    else stuck++;
  }
  console.log(`${String(level).padStart(2)} ${LEVELS[level - 1].name.padEnd(13)} cleared without dying ${String(Math.round((clear / GAMES) * 100)).padStart(3)}%  ` +
    `clear time ${Math.round(time / (clear || 1))}s  timed out ${stuck}  deaths ${JSON.stringify(how)}`);
}
