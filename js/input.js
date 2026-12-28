const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const DEAD_ZONE = 10; // px of drag before steering starts
const LEASH = 30; // the drag origin trails the thumb, so reversing is quick

export class Input {
  constructor(surface, hornButton) {
    this.held = [];
    this.hornKey = false;
    this.hornTouch = null;
    this.hornTap = false; // a quick tap still counts if it ends between frames
    this.stick = null;

    addEventListener('keydown', (e) => {
      if (KEYS[e.code]) {
        e.preventDefault();
        if (!e.repeat) this.held = [KEYS[e.code], ...this.held.filter((d) => d !== KEYS[e.code])];
      } else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        this.hornKey = true;
        if (!e.repeat) this.hornTap = true;
      }
    });
    addEventListener('keyup', (e) => {
      if (KEYS[e.code]) this.held = this.held.filter((d) => d !== KEYS[e.code]);
      else if (e.code === 'Space') this.hornKey = false;
    });
    addEventListener('blur', () => this.reset());

    hornButton.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.hornTouch = e.pointerId;
      this.hornTap = true;
      hornButton.classList.add('down');
    });
    surface.addEventListener('pointerdown', (e) => {
      if (this.stick || e.target.closest('button')) return;
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: null };
    });
    addEventListener('pointermove', (e) => {
      const s = this.stick;
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y, far = Math.hypot(dx, dy);
      if (far < DEAD_ZONE) return;
      s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      if (far > LEASH) {
        s.x += dx * (1 - LEASH / far);
        s.y += dy * (1 - LEASH / far);
      }
    });
    const lift = (e) => {
      if (this.stick?.id === e.pointerId) this.stick = null;
      if (this.hornTouch === e.pointerId) { this.hornTouch = null; hornButton.classList.remove('down'); }
    };
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
    // iOS Safari: no scrolling, zooming or text selection during play.
    surface.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('gesturestart', (e) => e.preventDefault());
  }

  reset() { this.held = []; this.hornKey = false; this.hornTouch = null; this.hornTap = false; this.stick = null; }

  read() {
    const horn = this.hornKey || this.hornTouch !== null || this.hornTap;
    this.hornTap = false;
    return { dir: this.stick?.dir ?? this.held[0] ?? null, horn };
  }
}
