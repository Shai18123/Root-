// Rules and random board. No page access here, so tools/snakes-test.js can run it in Node.
export const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;

// Square 1 is bottom-left and rows zigzag upwards. Units are squares.
export function cell(n) {
  const r = Math.floor((n - 1) / 10), c = (n - 1) % 10;
  return { x: (r % 2 ? 9 - c : c) + .5, y: 9 - r + .5 };
}
const line = (a, b) => { const p = cell(a), q = cell(b);
  return Array.from({ length: 13 }, (_, i) => ({ x: p.x + (q.x - p.x) * i / 12, y: p.y + (q.y - p.y) * i / 12 })); };
const gap = (l, m) => Math.min(...l.flatMap(p => m.map(q => Math.hypot(p.x - q.x, p.y - q.y))));

// Returns pairs of [from, to]. Pieces keep their distance from each other so the board stays readable.
export function makeBoard() {
  const ladders = [], snakes = [], used = new Set([1, 100]), lines = [];
  const add = (list, pickLow, pickHigh, maxRows) => {
    for (let room = 1.05, i = 0; ; i++, room = Math.max(0, 1.05 - i / 2500)) {
      const lo = pickLow(), hi = pickHigh(), a = cell(lo), b = cell(hi), dy = a.y - b.y, dx = Math.abs(a.x - b.x);
      if (hi - lo < 8 || dy < 1 || dy > maxRows || dx > dy + .5 || used.has(lo) || used.has(hi)) continue;
      if (list === snakes && snakes.some(([h]) => Math.abs(h - hi) < 2)) continue; // never a wall of snake heads
      const l = line(lo, hi);
      if (lines.some(m => gap(l, m) < room)) continue;
      used.add(lo).add(hi); lines.push(l);
      return list.push(list === snakes ? [hi, lo] : [lo, hi]);
    }
  };
  const any = (from, to) => () => from + rnd(to - from + 1);
  add(snakes, any(40, 80), any(93, 99), 6);  // always one nasty snake near the end
  add(ladders, any(2, 10), any(25, 60), 6);  // and one good ladder near the start
  for (let i = 0; i < 6; i++) { add(ladders, any(2, 85), any(12, 99), 4); add(snakes, any(2, 85), any(14, 98), 5); }
  return { ladders, snakes };
}

// Squares walked through, one by one. Rolling past 100 bounces back.
export function walk(from, die) {
  const path = [];
  for (let i = 1, p = from, d = 1; i <= die; i++) { if (p === 100) d = -1; path.push(p += d); }
  return path;
}

export function newGame(st) {
  st.phase = 'play'; st.game = rnd(1e9); st.board = makeBoard(); st.winner = -1; st.last = null;
  st.players.forEach(p => { p.pos = 1; }); st.turn = rnd(st.players.length); st.seq++;
}

export function roll(st, seat, die = 1 + rnd(6)) {
  if (st.phase !== 'play' || st.winner >= 0 || seat !== st.turn) return false;
  const p = st.players[seat], from = p.pos, land = walk(from, die).at(-1);
  const hit = [...st.board.ladders, ...st.board.snakes].find(([a]) => a === land);
  p.pos = hit ? hit[1] : land; st.seq++;
  st.last = { seq: st.seq, p: seat, from, die, land, to: p.pos };
  if (p.pos === 100) st.winner = seat;
  else if (die !== 6) st.turn = (seat + 1) % st.players.length; // a six rolls again
  return true;
}
