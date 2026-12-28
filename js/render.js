import { COLS, ROWS, TUNE } from './config.js';
import { makeRng } from './world.js';
import { makeSprites, drawNumber } from './sprites.js';

// The picture is drawn at arcade size, 16 pixels to a cell, then scaled up.
const S = 16;
const W = COLS * S, H = ROWS * S;
const BLACK = '#08060f';
const STRATA = [
  { top: 1, dirt: '#d79a3f', fleck: '#b87a26' },
  { top: 4.5, dirt: '#b8613a', fleck: '#944626' },
  { top: 8, dirt: '#853f55', fleck: '#672b40' },
  { top: 11.5, dirt: '#4f3767', fleck: '#3a264f' },
];
const px = (v) => Math.round(v * S);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = W; canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.dirt = document.createElement('canvas');
    this.dirt.width = W; this.dirt.height = H;
    this.art = makeSprites();
    this.fx = [];
    this.shake = 0;
    this.time = 0;
  }

  resize(cssWidth, cssHeight) {
    const dpr = devicePixelRatio || 1;
    let scale = Math.min(cssWidth / W, cssHeight / H) * dpr;
    if (scale >= 4) scale = Math.floor(scale); // whole pixels look crispest
    this.canvas.style.width = `${(W * scale) / dpr}px`;
    this.canvas.style.height = `${(H * scale) / dpr}px`;
  }

  // ---- ground -------------------------------------------------------------

  rebuild(world, seed) {
    this.world = world;
    this.version = -1;
    this.done = new Set();
    const d = this.dirt.getContext('2d'), rng = makeRng(seed);
    d.clearRect(0, 0, W, H);
    for (const s of STRATA) {
      const y = px(s.top);
      d.fillStyle = s.dirt;
      d.fillRect(0, y, W, H - y);
      // a dithered seam between layers
      if (s.top > 1) for (let x = 0; x < W; x++) { if (x % 2) d.fillRect(x, y - 1, 1, 1); if (x % 4 === 0) d.fillRect(x, y - 2, 1, 1); }
    }
    for (let y = S + 6; y < H; y += 4) for (let x = (y / 4) % 2 ? 1 : 4; x < W; x += 7) {
      const at = STRATA.findLast((s) => px(s.top) <= y);
      d.fillStyle = at.fleck;
      d.fillRect(x + Math.floor(rng() * 4), y + Math.floor(rng() * 3), rng() < 0.35 ? 2 : 1, 1);
    }
    d.fillStyle = '#4da64a';
    d.fillRect(0, S, W, 2);
    for (let x = 0; x < W; x += 3) d.fillRect(x, S + 2, 1, 1 + ((x * 7) % 3));
  }

  // Cuts a round-cornered 14-pixel hole along a line.
  carve(x1, y1, x2, y2) {
    const d = this.dirt.getContext('2d');
    const steps = Math.max(1, Math.abs(x2 - x1), Math.abs(y2 - y1));
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x1 + ((x2 - x1) * i) / steps) + 1, y = Math.round(y1 + ((y2 - y1) * i) / steps) + 1;
      d.clearRect(x + 2, y, 10, 14);
      d.clearRect(x, y + 2, 14, 10);
      d.clearRect(x + 1, y + 1, 12, 12);
    }
  }

  syncTunnels(game) {
    const w = game.world, p = game.player;
    if (w !== this.world) this.rebuild(w, game.level * 97 + 5);
    if (w.version !== this.version) {
      this.version = w.version;
      const cut = (key, ...line) => { if (!this.done.has(key)) { this.done.add(key); this.carve(...line.map(px)); } };
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (y && w.isOpen(x, y)) cut(`c${x},${y}`, x, y, x, y);
        if (y && w.edge(x, y, 1, 0)) cut(`r${x},${y}`, x, y, x + 1, y);
        if (w.edge(x, y, 0, 1)) cut(`d${x},${y}`, x, y, x, y + 1);
      }
    }
    if (p.t > 0 && p.py > 0) this.carve(px(p.px), px(p.py), px(p.px), px(p.py));
  }

  // ---- effects ------------------------------------------------------------

  consume(events) {
    for (const e of events) {
      const bits = (n, color, speed) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
          this.fx.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, color, life: 0.5, size: 1 + Math.floor(Math.random() * 2) });
        }
      };
      if (e.type === 'burst') { bits(20, e.kind === 'cinder' ? '#ff8a3c' : '#4fd6ba', 5); this.shake = 0.12; }
      if (e.type === 'land') { bits(14, '#a39db8', 4); this.shake = e.caught ? 0.3 : 0.14; }
      if (e.type === 'points') this.fx.push({ x: e.x, y: e.y, vx: 0, vy: -0.6, text: e.n, life: 1.2 });
    }
  }

  // ---- frame --------------------------------------------------------------

  draw(game, dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.syncTunnels(game);
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, W, H);
    if (this.shake && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ctx.translate(Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 3));
    }
    ctx.fillStyle = '#1d3a6b';
    ctx.fillRect(0, 0, W, S);
    ctx.fillStyle = '#c9d8ff';
    for (let i = 0; i < 16; i++) ctx.fillRect((i * 47) % W, (i * 29) % 11, 1, 1);
    // one flower per level cleared or in play, as many as fit
    for (let i = 0; i < Math.min(game.level, 12); i++) ctx.drawImage(this.art.flower, W - 13 - i * 7, 2);
    ctx.drawImage(this.dirt, 0, 0);

    for (const b of game.boulders) {
      if (b.state === 'broken' && b.timer < 0.25 && Math.floor(this.time * 20) % 2) continue;
      this.sprite('boulder', b.x, b.y, { nudge: b.state === 'wobble' ? Math.round(Math.sin(this.time * 40)) : 0 });
    }
    if (game.bonus && (game.bonus.time > 3 || Math.floor(this.time * 8) % 2)) this.sprite('gem', game.bonus.x, game.bonus.y);
    for (const e of game.enemies) if (e.mode !== 'ghost') this.enemy(e);
    if (game.state !== 'over') this.miner(game);
    for (const e of game.enemies) if (e.mode === 'ghost') this.sprite('eyes', e.px, e.py, { left: e.look < 0 });
    this.drawFx(dt);
  }

  sprite(name, x, y, { left = false, turn = 0, sx = 1, sy = 1, nudge = 0 } = {}) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(px(x) + S / 2 + nudge, px(y) + S / 2);
    if (turn) ctx.rotate((turn * Math.PI) / 2);
    ctx.scale(left ? -sx : sx, sy);
    ctx.drawImage(this.art[name], -7, -7);
    ctx.restore();
  }

  miner(game) {
    const p = game.player, f = p.facing, { ctx } = this;
    if (p.hose) {
      const x = px(p.px) + 8, y = px(p.py) + 9, len = Math.round(p.hose.len * S);
      for (let i = 5; i < len; i++) {
        ctx.fillStyle = i % 4 < 2 ? '#ffffff' : '#7ad7ff';
        ctx.fillRect(x + f.x * i, y + f.y * i, f.x ? 1 : 2, f.y ? 1 : 2);
      }
      ctx.fillStyle = '#ffc93c';
      ctx.fillRect(x + f.x * len - 1, y + f.y * len - 1, 4, 4);
    }
    const frame = p.moving && Math.floor(this.time * 10) % 2 ? 'miner2' : 'miner1';
    if (game.state === 'dying') {
      const k = Math.min(1, game.stateTime / 1.1);
      if (k < 1) this.sprite(frame, p.px, p.py, { turn: Math.floor(k * 9), sx: 1 - k * 0.8, sy: 1 - k * 0.8 });
    } else this.sprite(frame, p.px, p.py, { left: f.x < 0, turn: f.y });
  }

  enemy(e) {
    const base = e.type === 'wisp' ? 'wisp' : 'cinder';
    const name = base + (e.puff || Math.floor(this.time * 6 + e.home.x) % 2 ? 1 : 2);
    const look = { left: e.look < 0 };
    if (e.mode === 'crushed') Object.assign(look, { sx: 1.2, sy: 0.35 });
    else if (e.puff) Object.assign(look, { sx: 1 + e.puff * 0.22, sy: 1 + e.puff * 0.18 });
    if (e.mode === 'windup' && Math.floor(this.time * 14) % 2) {
      this.ctx.fillStyle = '#fff0a8';
      this.ctx.fillRect(px(e.px) + 1, px(e.py) + 1, 14, 14);
    }
    this.sprite(name, e.px, e.py, look);
    if (e.flame) this.flame(e);
  }

  flame(e) {
    const { ctx } = this;
    const len = Math.round(e.flame * S * Math.min(1, (TUNE.fireTime - e.timer) / 0.12));
    const x = px(e.px) + 8, y = px(e.py) + 8, tick = Math.floor(this.time * 20);
    for (let i = 7; i < len; i += 2) {
      const k = i / len, half = 2 + Math.round(k * 4) + ((i + tick) % 3);
      ctx.fillStyle = '#f2643a';
      ctx.fillRect(x + e.d.x * i, y - half, 2, half * 2);
      ctx.fillStyle = k < 0.55 ? '#fff0a8' : '#ffb13d';
      ctx.fillRect(x + e.d.x * i, y - Math.ceil(half / 2), 2, Math.ceil(half / 2) * 2);
    }
  }

  drawFx(dt) {
    const { ctx } = this;
    for (const f of this.fx) {
      f.life -= dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.text) { drawNumber(ctx, f.text, px(f.x) + 8, px(f.y) + 4, '#ffffff', W); continue; }
      f.vy += 12 * dt;
      ctx.fillStyle = f.color;
      ctx.fillRect(px(f.x) + 8, px(f.y) + 8, f.size, f.size);
    }
    this.fx = this.fx.filter((f) => f.life > 0);
  }
}
