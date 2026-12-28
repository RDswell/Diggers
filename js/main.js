import { Game } from './game.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { LEVELS } from './levels.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const BEST_KEY = 'diggers.best';

const game = new Game();
const renderer = new Renderer($('view'));
const sound = new Sound();
const input = new Input($('app'), $('horn'));
let paused = false, last = 0, bank = 0, best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* storage blocked */ }

const text = (id, value) => { const el = $(id); if (el.textContent !== String(value)) el.textContent = value; };

function showPanel(kind) {
  $('panel').hidden = !kind;
  if (!kind) return;
  $('how').hidden = kind !== 'title';
  const copy = {
    title: ['Diggers', 'Clear every creature from the dig.', 'Start digging'],
    paused: ['Paused', `Level ${game.level}`, 'Resume'],
    over: ['Dig over', `You scored ${game.score} and reached level ${game.level}.`, 'Dig again'],
  }[kind];
  text('panel-title', copy[0]); text('panel-text', copy[1]); text('go', copy[2]);
}

function go() {
  sound.unlock();
  input.reset();
  if (paused) paused = false;
  else game.newGame();
  showPanel(null);
}

function pause() {
  if (paused || game.state === 'title' || game.state === 'over') return;
  paused = true;
  showPanel('paused');
}

function layout() {
  const box = $('stage').getBoundingClientRect();
  renderer.resize(box.width, box.height);
}

function hud() {
  best = Math.max(best, game.score);
  text('score', game.score);
  text('best', best);
  text('level', game.level);
  text('lives', Math.max(0, game.lives));
  const banner = paused ? ''
    : game.state === 'intro' || game.state === 'ready' ? `Level ${game.level}\n${game.levelName}`
    : game.state === 'clear' ? (game.level === LEVELS.length ? `All ${LEVELS.length} levels\ncleared!` : 'Clear!') : '';
  text('banner', banner);
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    bank += dt;
    while (bank >= STEP) {
      bank -= STEP;
      if (game.state !== 'title') game.step(STEP, input.read());
    }
    for (const e of game.events) {
      if (e.type !== 'over') continue;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* storage blocked */ }
      showPanel('over');
    }
    renderer.consume(game.events);
    sound.consume(game.events);
  }
  game.events.length = 0;
  sound.music(!paused && game.player.moving && (game.state === 'playing' || game.state === 'intro'));
  renderer.draw(game, paused ? 0 : dt);
  hud();
  requestAnimationFrame(frame);
}

$('go').addEventListener('click', go);
$('sound').addEventListener('click', () => {
  sound.unlock();
  $('sound').setAttribute('aria-pressed', String(!sound.toggle()));
});
$('pause').addEventListener('click', pause);
addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') { if (paused) go(); else pause(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
new ResizeObserver(layout).observe($('stage'));

layout();
showPanel('title');
window.diggers = { game, input, sound }; // handy in the console and for browser tests
requestAnimationFrame((t) => { last = t; frame(t); });
