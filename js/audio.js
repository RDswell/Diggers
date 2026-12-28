// Chip sounds made on the fly, so there are no audio files to load.
// The tune only moves forward while the miner does.
const TUNE_NOTES = [
  67, 0, 71, 74, 0, 71, 76, 74, 72, 0, 69, 72, 0, 76, 74, 0,
  67, 0, 71, 74, 0, 79, 78, 76, 74, 72, 71, 69, 67, 0, 62, 0,
];
const BASS_NOTES = [43, 50, 43, 50, 45, 52, 45, 50, 43, 50, 43, 50, 38, 45, 43, 38];
const BEAT = 0.115;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

export class Sound {
  constructor() { this.on = true; this.beat = 0; this.next = 0; }

  // Browsers only allow sound after a tap or key press.
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.out = this.ctx.createGain();
        this.out.gain.value = 0.5;
        this.out.connect(this.ctx.destination);
      }
      this.ctx.resume();
    } catch { this.ctx = null; }
  }

  toggle() { this.on = !this.on; return this.on; }

  tone(from, to, length, { type = 'square', gain = 0.12, wait = 0 } = {}) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + wait;
    const osc = this.ctx.createOscillator(), vol = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    vol.gain.setValueAtTime(gain, t);
    vol.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(vol).connect(this.out);
    osc.start(t);
    osc.stop(t + length);
  }

  notes(list, each) { list.forEach((n, i) => n && this.tone(hz(n), hz(n), each * 1.4, { wait: i * each })); }

  music(moving) {
    if (!moving || !this.ctx || this.ctx.currentTime < this.next) return;
    this.next = this.ctx.currentTime + BEAT;
    const i = this.beat++ % TUNE_NOTES.length;
    if (TUNE_NOTES[i]) this.tone(hz(TUNE_NOTES[i]), hz(TUNE_NOTES[i]), BEAT * 1.2, { gain: 0.06 });
    if (i % 2 === 0) this.tone(hz(BASS_NOTES[i / 2]), hz(BASS_NOTES[i / 2]), BEAT * 1.6, { type: 'triangle', gain: 0.16 });
  }

  consume(events) {
    for (const e of events) switch (e.type) {
      case 'hose': this.tone(900, 300, 0.09, { gain: 0.07 }); break;
      case 'pump': this.tone(180, 520, 0.13); break;
      case 'burst': this.tone(700, 60, 0.3, { type: 'sawtooth' }); break;
      case 'ghost': this.tone(300, 420, 0.25, { type: 'triangle' }); break;
      case 'windup': this.tone(120, 480, 0.6, { gain: 0.05 }); break;
      case 'fire': this.tone(500, 70, 0.45, { type: 'sawtooth', gain: 0.1 }); break;
      case 'drop': this.tone(900, 180, 0.6, { type: 'triangle', gain: 0.2 }); break;
      case 'land': this.tone(140, 35, 0.28, { type: 'sawtooth', gain: 0.2 }); break;
      case 'flee': this.notes([76, 72, 76, 72], 0.08); break;
      case 'bonusShown': this.notes([79, 83, 86], 0.09); break;
      case 'bonus': case 'extraLife': this.notes([74, 79, 83, 86, 91], 0.07); break;
      case 'clear': this.notes([67, 71, 74, 79, 0, 74, 79, 83], 0.11); break;
      case 'die': this.notes([74, 71, 68, 65, 62, 59, 56, 50], 0.12); break;
      case 'over': this.notes([62, 0, 59, 0, 55, 0, 50], 0.16); break;
    }
  }
}
