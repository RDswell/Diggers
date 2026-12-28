// Pixel art, one letter per pixel, all facing right. '.' is clear.
const INK = {
  y: '#ffc93c', o: '#e08a1e', W: '#fffbe0', b: '#4a5fa8', l: '#a9b8ea', p: '#f3a8b0', r: '#e2566b',
  w: '#ffffff', k: '#160d26', c: '#fbe3c0', t: '#4fd6ba', T: '#c4fff0', d: '#2a8f80', m: '#12544c',
  R: '#a8323f', f: '#ff8a3c', g: '#a39db8', G: '#dcd8e8', s: '#645d7a', v: '#7ad7ff', V: '#e6f9ff', u: '#2f8fd0',
  n: '#4da64a', a: '#ff7fa8',
};
const MINER_TOP = `
....yyyyy
...yyyyyyyW
..yyyyyyyyWW
..yyyyyyyyyW
.oooooooooooo
..bbbbbbwkb
.bbbbbbbwkbpp
.bbbbbbbbbpppr
.bbblllbbbpppr
.bbllllllcccc
.bblllllbbc
..bblllllcccc`;
export const ART = {
  miner1: `${MINER_TOP}
..bbb..bbb
..pppp.pppp`,
  miner2: `${MINER_TOP}
....bbbbb
....pppppp`,
  wisp1: `
.....t
....ttt
....tttt..t
...ttttttt
..tttttttttt
.ttTTtttttttt
.tTTttwwwtwww
.tTtttwkktwkk
.tttttwkktwkk
.tttttttttttt
.ttttttmmmttt
..tttttttttt
..dttttttttd
...dd...dd`,
  wisp2: `
.......t
.....ttt
.t..tttt
...tttttt
..tttttttttt
.ttTTtttttttt
.tTTttwwwtwww
.tTtttwkktwkk
.tttttwkktwkk
.tttttttttttt
.ttttttmmmttt
..tttttttttt
..dttttttttd
....dd.dd`,
  cinder1: `
...f..f...f
..ff.fff.ff
..fyfffyffyf
.fRRRRRRRRRf
.RRRRRRRRRRRR
RRRRRRwwwRwwwR
RRyRRRwkkRwkkR
RyRRRRwkkRwkkR
RRyyRRRRRRRRRR
RRRyRRRRyyyyyR
RRRRRyRRRyyyRR
.RRRyyRRRRRRR
..RRRRRRRRRR
..ff..ff..ff`,
  cinder2: `
....f...f..f
..f.ff.fff.f
..ffyfffyfyf
.fRRRRRRRRRf
.RRRRRRRRRRRR
RRRRRRwwwRwwwR
RRyRRRwkkRwkkR
RyRRRRwkkRwkkR
RRyyRRRRRRRRRR
RRRyRRRRyyyyyR
RRRRRyRRRyyyRR
.RRRyyRRRRRRR
..RRRRRRRRRR
...ff..ff.ff`,
  eyes: `






......www.www
......wkk.wkk
......wkk.wkk`,
  boulder: `
....gggggg
..ggGGGGGggg
.gGGGGGGgggss
.gGGGGggggggs
gGGGGggggsgggs
gGGggggssggggs
gGgggggsgggggs
ggggggssgggggs
gggggsgggggggs
gggggggggggsss
.ggggggggggss
.ssggggggssss
..ssssssssss
....sssss`,
  gem: `


...vvvvvvvv
..vVVvvvvvuu
.vVVvvvvvvvuu
.vvvvvvvvvvuu
..vvvvvvvvuu
...vvvvvvuu
....vvvvuu
.....vvuu
......uu`,
  flower: `





.....a.a
....aayaa
.....yyy
....aayaa
.....ana
......n
....n.n.n
.....nnn
......n`,
};

const DIGIT_ROWS = {
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717',
};

export function makeSprites() {
  const out = {};
  for (const [name, art] of Object.entries(ART)) {
    const c = document.createElement('canvas');
    c.width = c.height = 14;
    const ctx = c.getContext('2d');
    art.slice(1).split('\n').forEach((row, y) => [...row].forEach((ch, x) => {
      if (!INK[ch]) return;
      ctx.fillStyle = INK[ch];
      ctx.fillRect(x, y, 1, 1);
    }));
    out[name] = c;
  }
  return out;
}

// Tiny 3x5 numbers for the score pop-ups.
export function drawNumber(ctx, n, cx, y, color, limit) {
  const text = String(n), width = text.length * 4 - 1;
  const left = Math.max(1, Math.min(limit - width - 1, Math.round(cx - width / 2)));
  const plot = (dx, dy, ink) => {
    ctx.fillStyle = ink;
    [...text].forEach((ch, i) => [...DIGIT_ROWS[ch]].forEach((bits, row) => {
      for (let b = 0; b < 3; b++) if (bits & (4 >> b)) ctx.fillRect(left + i * 4 + b + dx, y + row + dy, 1, 1);
    }));
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) plot(dx, dy, '#08060f');
  plot(0, 0, color);
}
