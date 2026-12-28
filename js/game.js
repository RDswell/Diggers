import { COLS, ROWS, CENTRE, DIRS, TUNE, SCORE } from './config.js';
import { makeRng, buildLevel } from './world.js';

const ALL = Object.values(DIRS);

// The whole simulation. It knows nothing about the screen: call step() with the
// current input, read the fields to draw, and drain `events` for effects.
export class Game {
  constructor(seed = Date.now()) {
    this.rng = makeRng(seed);
    this.events = [];
    this.newGame();
    this.state = 'title';
  }

  newGame() {
    this.score = 0;
    this.lives = TUNE.lives;
    this.nextLife = TUNE.extraLifeAt;
    this.level = 1;
    this.loadLevel();
  }

  loadLevel() {
    const made = buildLevel(this.level, this.rng);
    this.levelName = made.name;
    this.world = made.world;
    this.boulders = made.boulders.map((b) => ({ ...b, state: 'set', timer: 0, v: 0, caught: 0 }));
    this.enemies = made.enemies.map((e) => ({ type: e.type, home: { x: e.x, y: e.y } }));
    this.startCount = this.enemies.length;
    this.dropped = 0;
    this.bonus = null;
    this.placeActors();
    Object.assign(this.player, { x: COLS - 1, y: 0, px: COLS - 1, py: 0 });
    this.setState('intro');
  }

  placeActors() {
    this.player = {
      x: CENTRE.x, y: CENTRE.y, d: DIRS.right, t: 0, px: CENTRE.x, py: CENTRE.y,
      facing: DIRS.right, moving: false, digging: false, retreat: false, cooldown: 0, hose: null,
    };
    this.levelTime = 0;
    this.lastTime = 0;
    this.enemies.forEach((e, i) => Object.assign(e, {
      x: e.home.x, y: e.home.y, px: e.home.x, py: e.home.y, d: DIRS.right, t: 0,
      mode: 'walk', puff: 0, puffTimer: 0, look: 1, travelled: 0, flame: 0, flee: false,
      timer: 0,
      ghostIn: Math.max(2, 5 + i * 2.5 + this.rng() * 3 - this.level * 0.3),
      fireIn: 1.5 + this.rng() * 2,
    }));
    this.setState('ready');
  }

  setState(s) { this.state = s; this.stateTime = 0; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  addScore(n, x, y) {
    this.score += n;
    if (x !== undefined) this.emit('points', { n, x, y });
    if (this.score >= this.nextLife) {
      this.nextLife += TUNE.extraLifeAt;
      this.lives++;
      this.emit('extraLife');
    }
  }

  step(dt, input) {
    this.stateTime += dt;
    switch (this.state) {
      case 'intro':
        this.walkIn(dt);
        break;
      case 'ready':
        if (this.stateTime >= TUNE.readyTime) this.setState('playing');
        break;
      case 'playing':
        this.play(dt, input);
        break;
      case 'dying':
        this.stepBoulders(dt);
        if (this.stateTime >= TUNE.dyingTime) this.afterDeath();
        break;
      case 'clear':
        this.stepBoulders(dt);
        if (this.stateTime >= TUNE.clearTime) { this.level++; this.loadLevel(); }
        break;
    }
  }

  // Every level opens with the miner strolling in and digging down to the centre.
  walkIn(dt) {
    const p = this.player, score = this.score;
    this.stepPlayer(dt * TUNE.introSpeed, { dir: p.x > CENTRE.x ? 'left' : 'down', horn: false });
    this.score = score;
    if (p.y === CENTRE.y) { p.moving = p.digging = false; p.facing = DIRS.right; this.setState('ready'); }
  }

  play(dt, input) {
    this.levelTime += dt;
    this.stepPlayer(dt, input);
    const c = this.playerCell();
    this.dist = this.world.distances(c.x, c.y);
    this.stepLast(dt);
    this.stepBonus(dt);
    for (const e of this.enemies) this.stepEnemy(e, dt);
    this.enemies = this.enemies.filter((e) => e.mode !== 'gone');
    this.stepBoulders(dt);
    if (this.state !== 'playing') return;
    for (const e of this.enemies) {
      if (e.puff || e.mode === 'crushed') continue;
      if (Math.hypot(e.px - this.player.px, e.py - this.player.py) < 0.58) return this.die('caught');
    }
    if (!this.enemies.length) { this.setState('clear'); this.emit('clear'); }
  }

  die(how) {
    if (this.state !== 'playing') return;
    this.player.hose = null;
    this.setState('dying');
    this.emit('die', { how, x: this.player.px, y: this.player.py });
  }

  afterDeath() {
    this.lives--;
    this.enemies = this.enemies.filter((e) => e.mode !== 'crushed');
    this.boulders = this.boulders.filter((b) => b.state === 'set' || b.state === 'wobble');
    if (this.lives <= 0) { this.setState('over'); this.emit('over'); }
    else if (!this.enemies.length) { this.level++; this.loadLevel(); }
    else this.placeActors();
  }

  // ---- player -------------------------------------------------------------

  playerCell() {
    const p = this.player;
    return p.t >= 0.5 ? { x: p.x + p.d.x, y: p.y + p.d.y } : { x: p.x, y: p.y };
  }

  restingBoulder(x, y) {
    return this.boulders.some((b) =>
      b.x === x && Math.round(b.y) === y && (b.state === 'set' || b.state === 'wobble'));
  }

  stepPlayer(dt, input) {
    const p = this.player, w = this.world;
    p.cooldown -= dt;
    p.moving = p.digging = false;
    if (this.useHose(dt, input) || !input.dir) return;

    const want = DIRS[input.dir];
    const flip = () => {
      // Backing out of a half-cut step must not finish the cut.
      if (!w.edge(p.x, p.y, p.d.x, p.d.y)) p.retreat = !p.retreat;
      p.x += p.d.x; p.y += p.d.y; p.t = 1 - p.t;
      p.d = ALL.find((d) => d.x === -p.d.x && d.y === -p.d.y);
    };
    if (p.t === 0) {
      p.facing = want;
      const nx = p.x + want.x, ny = p.y + want.y;
      if (!w.inside(nx, ny) || this.restingBoulder(nx, ny)) return;
      p.d = want;
    } else if (want !== p.d) {
      const opposite = want.x === -p.d.x && want.y === -p.d.y;
      // Turning a corner mid-step: slide to the nearest crossing first.
      if (opposite || p.t < 0.5) flip();
      p.facing = p.d;
    }

    const cut = !p.retreat && !w.edge(p.x, p.y, p.d.x, p.d.y);
    p.moving = true;
    p.digging = cut;
    p.t += (cut ? TUNE.digSpeed : TUNE.walkSpeed) * dt;
    if (cut && p.t >= 0.5) {
      w.openEdge(p.x, p.y, p.d.x, p.d.y);
      if (w.openCell(p.x + p.d.x, p.y + p.d.y)) this.addScore(SCORE.dig);
    }
    if (p.t >= 1) { p.x += p.d.x; p.y += p.d.y; p.t = 0; p.retreat = false; }
    p.px = p.x + p.d.x * p.t;
    p.py = p.y + p.d.y * p.t;
  }

  // Returns true while the hose keeps the miner standing still.
  useHose(dt, input) {
    const p = this.player, w = this.world, f = p.facing;
    if (!p.hose) {
      if (!input.horn || p.cooldown > 0) return false;
      let range = 0.4;
      if (p.t === 0) range += w.reach(p.x, p.y, f, TUNE.hoseRange);
      else if (w.edge(p.x, p.y, p.d.x, p.d.y)) {
        range += 1 - p.t + w.reach(p.x + p.d.x, p.y + p.d.y, f, TUNE.hoseRange - 1);
      }
      p.hose = { len: 0, range, target: null };
      this.emit('hose');
    }
    const h = p.hose;
    if (h.target) {
      const e = h.target;
      // Walking away lets go; so does an enemy that has shrunk back or burst.
      if (!e.puff || e.mode === 'crushed' || e.mode === 'gone' || (input.dir && !input.horn)) {
        p.hose = null;
        return false;
      }
      if (input.horn && p.cooldown <= 0) this.pump(e);
      return true;
    }
    h.len = Math.min(h.range, h.len + TUNE.hoseSpeed * dt);
    const ahead = (e) => (e.px - p.px) * f.x + (e.py - p.py) * f.y;
    const hit = this.enemies
      .filter((e) => e.mode !== 'ghost' && e.mode !== 'crushed' && ahead(e) > 0 && ahead(e) <= h.len + 0.25 &&
        Math.abs((e.px - p.px) * f.y) + Math.abs((e.py - p.py) * f.x) < 0.45)
      .sort((a, b) => ahead(a) - ahead(b))[0];
    if (hit) {
      h.target = hit;
      h.len = ahead(hit);
      this.pump(hit);
    } else if (h.len >= h.range) {
      p.hose = null;
      p.cooldown = TUNE.hoseReload;
    }
    return true;
  }

  pump(e) {
    this.player.cooldown = TUNE.pumpEvery;
    e.puff++;
    e.puffTimer = TUNE.puffDecay;
    if (e.mode !== 'walk') { e.mode = 'walk'; e.flame = 0; e.fireIn = 2; }
    if (e.puff < TUNE.pumpsToBurst) return this.emit('pump', { x: e.px, y: e.py });
    e.mode = 'gone';
    this.player.hose = null;
    const layer = Math.min(4, 1 + Math.floor((e.py - 1) / 3.5));
    // A cinder is worth double from the side, where it can breathe fire back.
    const double = e.type === 'cinder' && this.player.facing.x !== 0;
    this.emit('burst', { x: e.px, y: e.py, kind: e.type });
    this.addScore((100 + layer * 100) * (double ? 2 : 1), e.px, e.py);
  }

  // The last enemy left makes a run for the surface and escapes to the left.
  stepLast(dt) {
    if (this.enemies.length !== 1 || this.startCount < 2) return;
    this.wayOut = this.world.distances(0, 0);
    this.lastTime += dt;
    const e = this.enemies[0];
    if (!e.flee && this.lastTime > TUNE.fleeAfter) { e.flee = true; this.emit('flee'); }
  }

  stepBonus(dt) {
    const b = this.bonus, p = this.player;
    if (!b) return;
    b.time -= dt;
    if (Math.hypot(p.px - b.x, p.py - b.y) < 0.6) {
      this.bonus = null;
      this.emit('bonus');
      this.addScore(SCORE.bonus[Math.min(this.level, SCORE.bonus.length) - 1], b.x, b.y);
    } else if (b.time <= 0) this.bonus = null;
  }

  // ---- enemies ------------------------------------------------------------

  stepEnemy(e, dt) {
    if (e.mode === 'crushed' || e.mode === 'gone') return;
    if (e.puff) {
      e.puffTimer -= dt;
      if (e.puffTimer <= 0) { e.puff--; e.puffTimer = TUNE.puffDecay; }
      return;
    }
    e.ghostIn -= dt;
    e.fireIn -= dt;
    if (e.mode === 'ghost') return this.drift(e, dt);
    if (e.mode === 'windup') {
      e.timer -= dt;
      if (e.timer <= 0) {
        e.mode = 'fire'; e.timer = TUNE.fireTime;
        e.flame = TUNE.fireRange + 0.4;
        this.emit('fire', { x: e.px, y: e.py });
      }
      return;
    }
    if (e.mode === 'fire') return this.burn(e, dt);
    this.walk(e, dt);
  }

  enemySpeed(base) {
    const hurry = this.levelTime > TUNE.hurryAfter ? TUNE.hurryFactor : 1;
    return Math.min(TUNE.maxEnemySpeed, (base + (this.level - 1) * TUNE.speedPerLevel) * hurry);
  }

  walk(e, dt) {
    if (e.t === 0) {
      const far = (e.flee ? this.wayOut : this.dist)[e.y * COLS + e.x];
      if (e.flee && far === 0) { e.mode = 'gone'; this.emit('escape'); return; }
      if (e.ghostIn <= 0 || (e.flee && far < 0)) {
        if (far < 0 || (far > 9 && !e.flee)) {
          e.mode = 'ghost'; e.travelled = 0;
          this.emit('ghost', { x: e.px, y: e.py });
          return;
        }
        e.ghostIn = 3;
      }
      if (e.type === 'cinder' && e.fireIn <= 0 && !e.flee && this.aim(e)) return;
      e.d = this.chooseWay(e, far);
      if (!e.d) return;
    }
    e.t += this.enemySpeed(e.type === 'wisp' ? TUNE.wispSpeed : TUNE.cinderSpeed) * (e.flee ? TUNE.fleeFactor : 1) * dt;
    if (e.d.x) e.look = e.d.x;
    if (e.t >= 1) { e.x += e.d.x; e.y += e.d.y; e.t = 0; }
    e.px = e.x + e.d.x * e.t;
    e.py = e.y + e.d.y * e.t;
  }

  chooseWay(e, far) {
    const ways = ALL.filter((d) => this.world.edge(e.x, e.y, d.x, d.y));
    if (!ways.length) return null;
    const table = e.flee ? this.wayOut : this.dist;
    const at = (d) => table[(e.y + d.y) * COLS + e.x + d.x];
    if (far > 0 && (e.flee || this.rng() < 0.85)) return ways.reduce((a, b) => (at(b) < at(a) ? b : a));
    const onward = ways.filter((d) => !e.d || d.x !== -e.d.x || d.y !== -e.d.y);
    const pick = onward.length ? onward : ways;
    return pick[Math.floor(this.rng() * pick.length)];
  }

  // Fire goes sideways only, and straight through dirt.
  aim(e) {
    const c = this.playerCell(), far = Math.abs(c.x - e.x);
    if (c.y !== e.y || far === 0 || far > TUNE.fireRange) return false;
    const d = c.x > e.x ? DIRS.right : DIRS.left;
    e.d = d;
    e.look = d.x;
    e.mode = 'windup';
    e.timer = TUNE.fireWindup;
    this.emit('windup', { x: e.px, y: e.py });
    return true;
  }

  burn(e, dt) {
    e.timer -= dt;
    const dx = this.player.px - e.px, dy = this.player.py - e.py;
    const along = dx * e.d.x + dy * e.d.y;
    const across = Math.abs(dx * e.d.y) + Math.abs(dy * e.d.x);
    if (along > 0 && along < e.flame && across < 0.42) this.die('burned');
    if (e.timer <= 0) { e.mode = 'walk'; e.flame = 0; e.fireIn = 2.5 + this.rng() * 2.5; }
  }

  // A drifting enemy passes through dirt until it reaches the player's tunnels.
  drift(e, dt) {
    const speed = Math.min(TUNE.maxGhostSpeed, TUNE.ghostSpeed + (this.level - 1) * 0.08);
    const cx = Math.round(e.px), cy = Math.round(e.py);
    const landing = e.travelled > 1.2 && this.world.isOpen(cx, cy) && (e.flee ? this.wayOut : this.dist)[cy * COLS + cx] >= 0;
    const tx = landing ? cx : e.flee ? e.px : this.player.px;
    const ty = landing ? cy : e.flee ? 0 : this.player.py;
    const dx = tx - e.px, dy = ty - e.py, far = Math.hypot(dx, dy), move = speed * dt;
    if (Math.abs(dx) > 0.1) e.look = Math.sign(dx);
    e.travelled += move;
    if (landing && far <= move) {
      Object.assign(e, { x: cx, y: cy, px: cx, py: cy, t: 0, mode: 'walk', ghostIn: 5 + this.rng() * 4 });
    } else if (far > 0) {
      e.px += (dx / far) * Math.min(move, far);
      e.py += (dy / far) * Math.min(move, far);
    }
  }

  // ---- boulders -----------------------------------------------------------

  canFallInto(b, y) {
    return y < ROWS && this.world.isOpen(b.x, y) &&
      !this.boulders.some((o) => o !== b && o.x === b.x && Math.round(o.y) === y && o.state !== 'fall');
  }

  stepBoulders(dt) {
    const p = this.player;
    for (const b of this.boulders) {
      if (b.state === 'set' && this.canFallInto(b, b.y + 1)) { b.state = 'wobble'; b.timer = TUNE.boulderWobble; }
      if (b.state === 'wobble') {
        const c = this.playerCell();
        // The miner holds it up while he stands right underneath.
        if (c.x === b.x && c.y === b.y + 1 && this.state === 'playing') continue;
        b.timer -= dt;
        if (b.timer <= 0) {
          this.world.openCell(b.x, b.y);
          this.world.openEdge(b.x, b.y, 0, 1);
          b.goal = b.y + 1;
          b.state = 'fall';
          this.emit('drop', { x: b.x, y: b.y });
        }
      } else if (b.state === 'fall') {
        b.v = Math.min(TUNE.boulderMaxSpeed, b.v + TUNE.boulderGravity * dt);
        b.y += b.v * dt;
        while (b.state === 'fall' && b.y >= b.goal) {
          if (this.canFallInto(b, b.goal + 1)) {
            this.world.openEdge(b.x, b.goal, 0, 1);
            b.goal++;
          } else this.land(b);
        }
        const under = (o) => Math.abs(o.px - b.x) < 0.62 && o.py - b.y > -0.3 && o.py - b.y < 0.8;
        for (const e of this.enemies) {
          if (e.mode !== 'ghost' && e.mode !== 'crushed' && under(e)) {
            e.mode = 'crushed'; e.under = b; e.puff = 0; e.flame = 0; b.caught++;
            if (b.state === 'broken') this.payCrush(b, 1);
          }
          if (e.under === b) e.py = Math.min(b.y + 0.4, b.goal + 0.2);
        }
        if (this.state === 'playing' && under(p)) this.die('crushed');
      } else if (b.state === 'broken') {
        b.timer -= dt;
        if (b.timer <= 0) b.state = 'gone';
      }
    }
    this.enemies = this.enemies.filter((e) => !(e.under && e.under.state === 'gone'));
    this.boulders = this.boulders.filter((b) => b.state !== 'gone');
  }

  land(b) {
    b.y = b.goal;
    b.state = 'broken';
    b.timer = 0.5;
    this.emit('land', { x: b.x, y: b.y, caught: b.caught });
    if (b.caught) this.payCrush(b, b.caught);
    if (++this.dropped === TUNE.bonusAfterBoulders && this.state === 'playing') {
      this.bonus = { ...CENTRE, time: TUNE.bonusTime };
      this.emit('bonusShown');
    }
  }

  // Pays the difference, so a last-moment catch still earns the multi-crush rate.
  payCrush(b, added) {
    const rate = (n) => SCORE.crush[Math.min(n, SCORE.crush.length - 1)];
    this.addScore(rate(b.caught) - rate(b.caught - added), b.x, b.y);
  }
}
