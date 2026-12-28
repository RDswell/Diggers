import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { World, buildLevel, makeRng } from '../js/world.js';
import { DIRS, COLS, ROWS } from '../js/config.js';

const DT = 1 / 60;
const run = (g, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) g.step(DT, { dir: null, horn: false, ...input });
};
// An empty dig with one harmless, sealed-in cinder so the level does not end.
function arena() {
  const g = new Game(1);
  g.newGame();
  g.world = new World();
  g.world.openCell(0, 14);
  g.boulders = [];
  g.enemies = [enemy(g, 0, 14, 'cinder')];
  g.setState('playing');
  return g;
}
function enemy(g, x, y, type = 'cinder') {
  return { ...g.enemies[0], type, home: { x, y }, x, y, px: x, py: y, t: 0, mode: 'walk', puff: 0, flame: 0, ghostIn: 99, fireIn: 99 };
}
function tunnel(g, x, y, d, n) {
  g.world.openCell(x, y);
  for (let i = 0; i < n; i++) {
    g.world.openEdge(x, y, d.x, d.y);
    x += d.x; y += d.y;
    g.world.openCell(x, y);
  }
}
const put = (g, x, y, facing = DIRS.right) => Object.assign(g.player, { x, y, px: x, py: y, t: 0, facing });

test('digging down opens a tunnel and scores', () => {
  const g = arena();
  run(g, 1, { dir: 'down' });
  assert.ok(g.world.edge(5, 0, 0, 1) && g.world.isOpen(5, 3));
  assert.ok(g.score >= 30);
});

test('backing out of a half-cut step leaves the dirt closed', () => {
  const g = arena();
  run(g, 0.1, { dir: 'down' });
  run(g, 0.3, { dir: 'up' });
  assert.equal(g.player.py, 0);
  assert.equal(g.world.edge(5, 0, 0, 1), false);
  assert.equal(g.world.isOpen(5, 1), false);
});

test('parallel tunnels keep a wall between them', () => {
  const g = arena();
  tunnel(g, 2, 5, DIRS.right, 3);
  tunnel(g, 2, 6, DIRS.right, 3);
  assert.equal(g.world.distances(2, 5)[6 * COLS + 2], -1);
});

test('four blasts burst an enemy, one only stuns it', () => {
  const g = arena();
  tunnel(g, 3, 5, DIRS.right, 4);
  put(g, 3, 5);
  g.enemies.push(enemy(g, 5, 5));
  run(g, 0.2, { horn: true });
  assert.equal(g.enemies[1].puff, 1);
  run(g, 1.2, { horn: true });
  assert.equal(g.enemies.length, 1);
  assert.equal(g.state, 'playing');
});

test('the horn does not reach through dirt', () => {
  const g = arena();
  put(g, 3, 5); g.world.openCell(3, 5); g.world.openCell(4, 5);
  g.enemies.push(enemy(g, 4, 5));
  run(g, 1, { horn: true });
  assert.equal(g.enemies[1].puff, 0);
});

test('a boulder waits while held, then crushes two for 2500', () => {
  const g = arena();
  tunnel(g, 5, 4, DIRS.down, 4);
  g.boulders = [{ x: 5, y: 3, state: 'set', timer: 0, v: 0, caught: 0 }];
  put(g, 5, 4);
  run(g, 2);
  assert.equal(g.boulders[0].state, 'wobble');
  g.enemies.push(enemy(g, 5, 7), enemy(g, 5, 8));
  for (const e of g.enemies.slice(1)) { e.puff = 3; e.puffTimer = 9; }
  put(g, 0, 0);
  run(g, 3);
  assert.equal(g.score, 2500);
  assert.equal(g.enemies.length, 1);
  assert.equal(g.boulders.length, 0);
});

test('a boulder also crushes the miner', () => {
  const g = arena();
  tunnel(g, 5, 4, DIRS.down, 4);
  g.boulders = [{ x: 5, y: 3, state: 'set', timer: 0, v: 0, caught: 0 }];
  put(g, 5, 8);
  run(g, 1.6);
  assert.equal(g.state, 'dying');
  run(g, 1.5);
  assert.equal(g.lives, 2);
  assert.equal(g.state, 'ready');
});

test('a cinder warns before it burns, and dirt stops the flame', () => {
  const g = arena();
  tunnel(g, 2, 5, DIRS.right, 3);
  put(g, 5, 5);
  g.enemies.push({ ...enemy(g, 2, 5), fireIn: 0 });
  run(g, 0.3);
  assert.equal(g.enemies[1].mode, 'windup');
  assert.equal(g.state, 'playing');
  run(g, 0.5);
  assert.equal(g.state, 'dying');
});

test('a sealed-in wisp drifts to the miner', () => {
  const g = arena();
  g.world.openCell(5, 7);
  g.enemies.push({ ...enemy(g, 5, 7, 'wisp'), ghostIn: 0 });
  run(g, 0.5);
  assert.equal(g.enemies[1].mode, 'ghost');
  run(g, 6);
  assert.equal(g.state === 'dying' || g.lives < 3, true);
});

test('levels 1 to 30 are well formed', () => {
  for (let level = 1; level <= 30; level++) for (let seed = 0; seed < 20; seed++) {
    const m = buildLevel(level, makeRng(seed));
    assert.ok(m.enemies.length >= 3 && m.boulders.length >= 2);
    for (const e of m.enemies) assert.ok(m.world.isOpen(e.x, e.y));
    for (const b of m.boulders) assert.ok(!m.world.isOpen(b.x, b.y) && !m.world.isOpen(b.x, b.y + 1));
  }
});

test('random play never breaks the simulation', () => {
  const dirs = ['up', 'down', 'left', 'right', null];
  for (let seed = 1; seed <= 25; seed++) {
    const g = new Game(seed), rng = makeRng(seed * 7);
    g.newGame();
    let dir = null, horn = false;
    for (let i = 0; i < 60 * 180 && g.state !== 'over'; i++) {
      if (i % 20 === 0) { dir = dirs[Math.floor(rng() * 5)]; horn = rng() < 0.4; }
      g.step(DT, { dir, horn });
      g.events.length = 0;
      for (const o of [g.player, ...g.enemies]) {
        assert.ok(o.px >= 0 && o.px < COLS && o.py >= 0 && o.py < ROWS, `seed ${seed} step ${i}`);
      }
      const c = g.playerCell();
      assert.ok(g.world.isOpen(c.x, c.y), `seed ${seed} step ${i}`);
    }
  }
});
