import { COLS, ROWS, TUNE } from './config.js';
import { makeRng } from './world.js';

const TAU = Math.PI * 2;
const STRATA = [
  { top: 1, dirt: '#d79a3f', fleck: '#eab765' },
  { top: 4.5, dirt: '#b8613a', fleck: '#d5825a' },
  { top: 8, dirt: '#853f55', fleck: '#a65c72' },
  { top: 11.5, dirt: '#4f3767', fleck: '#6d5189' },
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dirt = document.createElement('canvas');
    this.back = document.createElement('canvas');
    this.fx = [];
    this.shake = 0;
    this.time = 0;
  }

  resize(cssWidth, cssHeight) {
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const cell = Math.max(8, Math.floor(Math.min(cssWidth / COLS, cssHeight / ROWS) * dpr));
    if (cell === this.cell) return;
    this.cell = cell;
    for (const c of [this.canvas, this.dirt, this.back]) { c.width = cell * COLS; c.height = cell * ROWS; }
    this.canvas.style.width = `${(cell * COLS) / dpr}px`;
    this.canvas.style.height = `${(cell * ROWS) / dpr}px`;
    this.world = null;
  }

  // ---- ground -------------------------------------------------------------

  paintGround(ctx, seed) {
    const c = this.cell, rng = makeRng(seed);
    ctx.save();
    ctx.setTransform(c, 0, 0, c, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, COLS, ROWS);
    for (const s of STRATA) {
      ctx.fillStyle = s.dirt;
      ctx.beginPath();
      ctx.moveTo(0, ROWS);
      const wave = s.top === 1 ? 0 : 0.16, phase = rng() * 9;
      for (let x = 0; x <= COLS; x += 0.25) ctx.lineTo(x, s.top + Math.sin(x * 1.1 + phase) * wave);
      ctx.lineTo(COLS, ROWS);
      ctx.fill();
    }
    for (let i = 0; i < 420; i++) {
      const x = rng() * COLS, y = 1.15 + rng() * (ROWS - 1.15);
      const s = STRATA.findLast((k) => k.top + 0.2 <= y) || STRATA[0];
      ctx.fillStyle = rng() < 0.6 ? s.fleck : 'rgba(20,8,30,.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, 0.03 + rng() * 0.06, 0.02 + rng() * 0.035, rng() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  rebuild(world, seed) {
    this.world = world;
    this.version = -1;
    const d = this.dirt.getContext('2d'), b = this.back.getContext('2d');
    this.paintGround(d, seed);
    this.paintGround(b, seed);
    b.fillStyle = 'rgba(18,8,28,.74)';
    b.fillRect(0, this.cell, this.back.width, this.back.height);
    // turf
    d.setTransform(this.cell, 0, 0, this.cell, 0, 0);
    d.fillStyle = '#5fae57';
    d.fillRect(0, 1, COLS, 0.14);
    d.beginPath();
    for (let x = 0; x < COLS; x += 0.22) { d.moveTo(x, 1.1); d.lineTo(x + 0.11, 1.27); d.lineTo(x + 0.22, 1.1); }
    d.fill();
    d.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Shade a rim first, then cut the hole, so every tunnel gets a soft lip.
  carve(paths, rim = true) {
    const d = this.dirt.getContext('2d'), c = this.cell;
    d.save();
    d.setTransform(c, 0, 0, c, c / 2, c / 2);
    d.lineCap = d.lineJoin = 'round';
    const passes = [['destination-out', 0.84, '#000']];
    if (rim) passes.unshift(['source-atop', 0.98, 'rgba(30,10,35,.3)']);
    for (const [mode, width, color] of passes) {
      d.globalCompositeOperation = mode;
      d.strokeStyle = color;
      d.lineWidth = width;
      d.beginPath();
      for (const [x1, y1, x2, y2] of paths) { d.moveTo(x1, y1); d.lineTo(x2 + 0.0001, y2); }
      d.stroke();
    }
    d.restore();
  }

  syncTunnels(game) {
    const w = game.world;
    if (w !== this.world) this.rebuild(w, game.level * 97 + 5);
    if (w.version !== this.version) {
      // The first pass paints all tunnels; afterwards only what is new.
      const paths = [], fresh = this.version === -1;
      if (fresh) this.done = new Set();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const add = (key, path) => { if (!this.done.has(key)) { this.done.add(key); paths.push(path); } };
        if (y > 0 && w.isOpen(x, y)) add(`c${x},${y}`, [x, y, x, y]);
        if (y > 0 && w.edge(x, y, 1, 0)) add(`r${x},${y}`, [x, y, x + 1, y]);
        if (w.edge(x, y, 0, 1)) add(`d${x},${y}`, [x, y, x, y + 1]);
      }
      if (paths.length) this.carve(paths);
      this.version = w.version;
    }
    const p = game.player;
    if (p.t > 0 && (p.py > 0)) this.carve([[p.px, p.py, p.px, p.py]], false);
  }

  // ---- effects ------------------------------------------------------------

  consume(events) {
    for (const e of events) {
      const burst = (n, color, speed) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.8);
          this.fx.push({ kind: 'bit', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, color, life: 0.5, max: 0.5, r: 0.05 + Math.random() * 0.07 });
        }
      };
      if (e.type === 'burst') { burst(18, e.kind === 'cinder' ? '#ff8a3c' : '#9ff0dd', 5); this.shake = 0.12; }
      if (e.type === 'hit') burst(4, '#fff3c4', 3);
      if (e.type === 'land') { burst(14, '#b9b3c6', 4); this.shake = e.caught ? 0.3 : 0.14; }
      if (e.type === 'die') { burst(16, '#ffd25e', 4); this.shake = 0.25; }
      if (e.type === 'points') this.fx.push({ kind: 'text', x: e.x, y: e.y, vx: 0, vy: -0.9, text: e.n, life: 1.1, max: 1.1 });
    }
  }

  // ---- frame --------------------------------------------------------------

  draw(game, dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.syncTunnels(game);
    const { ctx, cell: c } = this, p = game.player;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, c);
    sky.addColorStop(0, '#1f4a63');
    sky.addColorStop(1, '#f2a56b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.canvas.width, c + 1);
    const s = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : this.shake * c * 0.25;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    ctx.drawImage(this.back, 0, 0);

    // The helmet lamp warms the tunnel walls, never the dirt in front.
    ctx.save();
    ctx.beginPath(); ctx.rect(0, c, this.canvas.width, this.canvas.height); ctx.clip();
    const lx = (p.px + 0.5) * c, ly = (p.py + 0.5) * c;
    const glow = ctx.createRadialGradient(lx, ly, c * 0.2, lx, ly, c * 3.4);
    glow.addColorStop(0, 'rgba(255,205,120,.5)');
    glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();
    ctx.drawImage(this.dirt, 0, 0);

    for (const e of game.enemies) if (e.mode !== 'ghost') this.enemy(e);
    for (const b of game.boulders) this.boulder(b);
    for (const v of game.waves) this.wave(v);
    if (game.state !== 'over') this.miner(p, game);
    for (const e of game.enemies) if (e.mode === 'ghost') this.enemy(e);
    this.drawFx(dt);
  }

  at(x, y, draw) {
    const { ctx, cell: c } = this;
    ctx.save();
    ctx.translate((x + 0.5) * c, (y + 0.5) * c);
    ctx.scale(c, c);
    draw(ctx);
    ctx.restore();
  }

  oval(ctx, x, y, rx, ry, color, turn = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, TAU);
    ctx.fill();
  }

  miner(p, game) {
    const step = p.moving ? Math.sin(this.time * 22) : 0;
    this.at(p.px, p.py, (ctx) => {
      const f = p.facing;
      if (game.state === 'dying') {
        const k = Math.min(1, game.stateTime / 0.9);
        ctx.rotate(k * 7);
        ctx.scale(1 - k, 1 - k);
      } else if (f.x < 0) ctx.scale(-1, 1);
      else if (f.y) ctx.rotate((f.y * Math.PI) / 2);
      ctx.translate(0, Math.abs(step) * -0.025);
      this.oval(ctx, -0.13, 0.29 + step * 0.03, 0.1, 0.07, '#e88f9b');
      this.oval(ctx, 0.1, 0.29 - step * 0.03, 0.1, 0.07, '#e88f9b');
      this.oval(ctx, -0.04, 0.05, 0.31, 0.27, '#3b4a78');
      this.oval(ctx, 0.05, 0.13, 0.2, 0.16, '#8a9bd0');
      this.oval(ctx, 0.27, 0.05, 0.13, 0.09, '#f3a8b0');
      this.oval(ctx, 0.37, 0.03, 0.055, 0.055, '#e2566b');
      this.oval(ctx, 0.15, -0.03, 0.065, 0.075, '#fff');
      this.oval(ctx, 0.175, -0.025, 0.033, 0.042, '#1b1430');
      // digging claw
      ctx.strokeStyle = '#fbe3c0'; ctx.lineWidth = 0.05; ctx.lineCap = 'round';
      ctx.beginPath();
      const reach = p.digging ? step * 0.06 : 0;
      for (const y of [0.13, 0.2, 0.27]) { ctx.moveTo(0.22, y); ctx.lineTo(0.35 + reach, y + 0.01); }
      ctx.stroke();
      // helmet and lamp
      ctx.fillStyle = '#ffc93c';
      ctx.beginPath(); ctx.ellipse(-0.02, -0.12, 0.28, 0.23, -0.08, Math.PI, TAU); ctx.fill();
      ctx.fillRect(-0.32, -0.14, 0.64, 0.06);
      this.oval(ctx, 0.2, -0.23, 0.075, 0.075, '#fffbe0');
    });
  }

  enemy(e) {
    const t = this.time * 6 + e.home.x * 2;
    this.at(e.px, e.py, (ctx) => {
      if (e.mode === 'crushed') { ctx.translate(0, 0.05); ctx.scale(1.25, 0.3); }
      else if (e.puff) {
        const k = 1 + e.puff * 0.17, j = Math.sin(this.time * 60) * 0.02 * e.puff;
        ctx.translate(j, 0); ctx.scale(k, k);
      }
      if (e.look < 0) ctx.scale(-1, 1);
      const eyes = () => {
        for (const x of [0.02, 0.2]) {
          this.oval(ctx, x, -0.06, 0.085, e.puff ? 0.12 : 0.1, '#fff');
          this.oval(ctx, x + 0.025, -0.05, 0.04, 0.05, '#1b1430');
        }
      };
      if (e.type === 'wisp') {
        if (e.mode === 'ghost') ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#6fe0c8';
        ctx.beginPath();
        ctx.moveTo(-0.3, 0.3);
        ctx.bezierCurveTo(-0.38, -0.45, 0.38, -0.45, 0.32, 0.3);
        for (let i = 0; i < 4; i++) {
          const x = 0.32 - i * 0.155;
          ctx.quadraticCurveTo(x - 0.0775, 0.16 + Math.sin(t + i) * 0.05, x - 0.155, 0.31);
        }
        ctx.fill();
        this.oval(ctx, -0.12, -0.12, 0.06, 0.1, 'rgba(255,255,255,.45)', 0.5);
        ctx.globalAlpha = 1;
        eyes();
      } else {
        const hot = e.mode === 'windup' ? 0.5 + 0.5 * Math.sin(this.time * 40) : e.mode === 'fire' ? 1 : 0;
        if (hot) this.oval(ctx, 0, 0, 0.5, 0.5, `rgba(255,190,70,${0.25 + hot * 0.35})`);
        for (const x of [-0.18, 0.02, 0.2]) this.oval(ctx, x, 0.29 + Math.sin(t * 2 + x * 9) * 0.03, 0.07, 0.06, '#5a2130');
        ctx.fillStyle = hot > 0.5 ? '#ff7a2f' : '#8f2f3c';
        ctx.beginPath();
        ctx.moveTo(-0.36, 0.2);
        for (const [x, y] of [[-0.31, -0.08], [-0.2, -0.33], [-0.08, -0.17], [0.03, -0.37], [0.14, -0.19], [0.27, -0.24], [0.35, 0.05], [0.31, 0.27], [-0.22, 0.3]]) ctx.lineTo(x, y);
        ctx.fill();
        ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 0.035;
        ctx.beginPath();
        ctx.moveTo(-0.27, 0.02); ctx.lineTo(-0.17, 0.09); ctx.lineTo(-0.19, 0.2);
        ctx.moveTo(-0.02, 0.24); ctx.lineTo(0.06, 0.15); ctx.lineTo(0.2, 0.18);
        ctx.stroke();
        eyes();
      }
    });
    if (e.flame) this.flame(e);
  }

  flame(e) {
    const k = Math.min(1, (TUNE.fireTime - e.timer) / 0.12);
    this.at(e.px, e.py, (ctx) => {
      ctx.rotate(Math.atan2(e.d.y, e.d.x));
      for (let x = 0.4; x < e.flame * k; x += 0.2) {
        const f = x / e.flame, w = Math.sin(this.time * 30 + x * 7) * 0.05;
        this.oval(ctx, x, w, 0.2, 0.14 + f * 0.2, f < 0.35 ? '#fff0a8' : f < 0.7 ? '#ffb13d' : '#f2643a');
      }
    });
  }

  boulder(b) {
    const j = b.state === 'wobble' ? Math.sin(this.time * 45) * 0.045 : 0;
    this.at(b.x + j, b.y, (ctx) => {
      if (b.state === 'broken') ctx.globalAlpha = Math.min(1, b.timer / 0.3);
      const shape = (k, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        [[-0.42, 0.1], [-0.34, -0.26], [-0.06, -0.42], [0.28, -0.35], [0.43, -0.02], [0.36, 0.32], [0.02, 0.42], [-0.31, 0.36]]
          .forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * k, y * k));
        ctx.closePath(); ctx.fill();
      };
      shape(1.08, '#2c2540');
      shape(1, '#8d87a3');
      ctx.translate(-0.05, -0.06);
      shape(0.7, '#b9b3c6');
      ctx.strokeStyle = '#6b6482'; ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.moveTo(-0.08, -0.2); ctx.lineTo(0.06, -0.04); ctx.lineTo(0, 0.14); ctx.stroke();
    });
  }

  wave(v) {
    this.at(v.x + v.d.x * v.gone, v.y + v.d.y * v.gone, (ctx) => {
      ctx.rotate(Math.atan2(v.d.y, v.d.x));
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = `rgba(255,243,196,${1 - i * 0.3})`;
        ctx.lineWidth = 0.08 - i * 0.015;
        ctx.beginPath(); ctx.arc(-0.3 - i * 0.17, 0, 0.36 - i * 0.05, -0.85, 0.85); ctx.stroke();
      }
    });
  }

  drawFx(dt) {
    for (const f of this.fx) {
      f.life -= dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.kind === 'bit') f.vy += 12 * dt;
      this.at(f.x, f.y, (ctx) => {
        ctx.globalAlpha = Math.max(0, Math.min(1, (f.life / f.max) * 2));
        if (f.kind === 'bit') return this.oval(ctx, 0, 0, f.r, f.r, f.color);
        // Keep scores near the side walls on screen.
        ctx.translate(f.x < 1 ? 0.6 : f.x > COLS - 2 ? -0.6 : 0, 0);
        ctx.scale(0.01, 0.01);
        ctx.font = '800 52px ui-rounded, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 12; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1b1430';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = '#ffe08a';
        ctx.fillText(f.text, 0, 0);
      });
    }
    this.fx = this.fx.filter((f) => f.life > 0);
  }
}
