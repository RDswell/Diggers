import { COLS, ROWS, CENTRE } from './config.js';
import { LEVELS } from './levels.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The ground is a lattice. A cell can be open, and so can the edge between two
// cells, so two tunnels side by side keep a wall of dirt between them.
export class World {
  constructor() {
    this.open = new Uint8Array(COLS * ROWS);
    this.right = new Uint8Array(COLS * ROWS);
    this.down = new Uint8Array(COLS * ROWS);
    this.version = 0;
    for (let x = 0; x < COLS; x++) this.openCell(x, 0);
    for (let x = 0; x < COLS - 1; x++) this.openEdge(x, 0, 1, 0);
  }
  inside(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
  isOpen(x, y) { return this.inside(x, y) && this.open[y * COLS + x] === 1; }
  openCell(x, y) {
    if (this.isOpen(x, y)) return false;
    this.open[y * COLS + x] = 1;
    this.version++;
    return true;
  }
  edge(x, y, dx, dy) {
    if (!this.inside(x, y) || !this.inside(x + dx, y + dy)) return false;
    if (dx < 0 || dy < 0) { x += dx; y += dy; }
    return (dx ? this.right : this.down)[y * COLS + x] === 1;
  }
  openEdge(x, y, dx, dy) {
    if (dx < 0 || dy < 0) { x += dx; y += dy; }
    const list = dx ? this.right : this.down;
    if (list[y * COLS + x]) return;
    list[y * COLS + x] = 1;
    this.version++;
  }
  // How many open steps lie ahead, up to max.
  reach(x, y, d, max) {
    let n = 0;
    while (n < max && this.edge(x + d.x * n, y + d.y * n, d.x, d.y)) n++;
    return n;
  }
  // Steps through tunnels from (x, y) to every cell; -1 where there is no way.
  distances(x, y) {
    const out = new Int16Array(COLS * ROWS).fill(-1);
    const queue = [[x, y]];
    out[y * COLS + x] = 0;
    for (let i = 0; i < queue.length; i++) {
      const [cx, cy] = queue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (cy + dy) * COLS + cx + dx;
        if (this.edge(cx, cy, dx, dy) && out[k] < 0) {
          out[k] = out[cy * COLS + cx] + 1;
          queue.push([cx + dx, cy + dy]);
        }
      }
    }
    return out;
  }
}

export function buildLevel(level, rng) {
  return level <= LEVELS.length ? readLevel(LEVELS[level - 1]) : randomLevel(level, rng);
}

function readLevel({ name, map }) {
  const world = new World(), enemies = [], boulders = [];
  map.trim().split('\n').forEach((row, i) => [...row].forEach((ch, x) => {
    const y = i + 1;
    if (ch === 'O') boulders.push({ x, y });
    if (ch === '.' || ch === 'O') return;
    world.openCell(x, y);
    if (world.isOpen(x - 1, y)) world.openEdge(x, y, -1, 0);
    if (y > 1 && world.isOpen(x, y - 1)) world.openEdge(x, y, 0, -1);
    if (ch !== '#') enemies.push({ type: ch === 'c' ? 'cinder' : 'wisp', x, y });
  }));
  return { name, world, enemies, boulders };
}

// Past the last designed level the dig goes on, a new one every time.
export function randomLevel(level, rng) {
  const world = new World();
  const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const wanted = Math.min(3 + Math.floor((level - 1) * 0.75), 10);
  const cinders = Math.min(1 + Math.floor(level / 2), Math.floor(wanted / 2));

  const shaft = { x: CENTRE.x, y: 0, w: 1, h: CENTRE.y + 1 };
  const chambers = [];
  for (let tries = 0; tries < 400 && chambers.length < Math.min(wanted, 6); tries++) {
    const wide = rng() < 0.6;
    const len = int(3, 4);
    const w = wide ? len : 1, h = wide ? 1 : len;
    const x = int(0, COLS - w), y = int(3, ROWS - 1 - h);
    const clash = [shaft, ...chambers].some((c) =>
      x <= c.x + c.w && c.x <= x + w && y <= c.y + c.h && c.y <= y + h);
    if (!clash) chambers.push({ x, y, w, h });
  }
  for (const c of chambers) {
    for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) {
      world.openCell(c.x + i, c.y + j);
      if (i) world.openEdge(c.x + i, c.y + j, -1, 0);
      if (j) world.openEdge(c.x + i, c.y + j, 0, -1);
    }
  }

  const enemies = [];
  for (let i = 0; i < wanted; i++) {
    const c = chambers[i % chambers.length];
    const end = i >= chambers.length;
    enemies.push({
      type: i < cinders ? 'cinder' : 'wisp',
      x: end ? c.x + c.w - 1 : c.x,
      y: end ? c.y + c.h - 1 : c.y,
    });
  }

  const boulders = [];
  const count = Math.min(3 + Math.floor(level / 3), 5);
  for (let tries = 0; tries < 400 && boulders.length < count; tries++) {
    const x = int(0, COLS - 1), y = int(2, ROWS - 4);
    if (Math.abs(x - CENTRE.x) < 1 && y <= CENTRE.y + 2) continue;
    if (world.isOpen(x, y) || world.isOpen(x, y + 1)) continue;
    if (boulders.some((b) => Math.abs(b.x - x) < 2 && Math.abs(b.y - y) < 3)) continue;
    boulders.push({ x, y });
  }
  return { name: 'Uncharted', world, enemies, boulders };
}
