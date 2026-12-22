// node tools/poker-test.mjs : checks hand ranking, side pots, hidden cards, and 200 random games.
import assert from 'node:assert';
import { best, newGame, newPlayer, act, options, advance, view, START } from '../poker/game.js';

const cards = s => s.split(' ').map(c => '23456789TJQKA'.indexOf(c[0]) + 13 * 'shdc'.indexOf(c[1]));
const cat = s => best(cards(s)).cat, beats = (a, b) => assert(best(cards(a)).score > best(cards(b)).score, `${a} > ${b}`);
assert.deepEqual(['As Kd 9h 7c 3s 2d 4h', 'As Ad 9h 7c 3s 2d 4h', 'As Ad 9h 9c 3s 3d 4h', 'As Ad Ah 9c 3s 2d 4h', 'As 2d 3h 4c 5s Kd Kh',
  'As Ks 9s 7s 3s 2d 4h', 'As Ad Ah 9c 9s 2d 2h', 'As Ad Ah Ac 3s 2d 4h', '5s 6s 7s 8s 9s 2d 4h'].map(cat), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
beats('2s 3d 4h 5c 6s Kd Kh', 'As 2d 3h 4c 5s Kd Kh');  // six-high straight over the wheel
beats('As Ad Kh 7c 3s 2d 4h', 'Ah Ac Qh 7c 3s 2d 4h');  // kicker
beats('Ks Kd Kh 2c 2s 3d 4h', 'Qs Qd Qh Ac As 3d 4h');
assert.equal(best(cards('As Kd Qh Jc Ts 2d 2h')).score, best(cards('Ah Kc Qh Jc Ts 3d 3h')).score);

const table = n => { const st = { players: Array.from({ length:n }, (_, i) => newPlayer('p' + i)) }; newGame(st); return st; };
const worth = st => st.players.reduce((s, p) => s + p.chips + p.total, 0);

// Side pots: a short stack with the best hand wins only what it matched.
{
  const st = table(3), [a, b, c] = [0, 1, 2].map(i => st.players[(st.dealer + i) % 3]);
  Object.assign(a, { chips:100, bet:0, total:0 }); Object.assign(b, { chips:500, bet:0, total:0 }); Object.assign(c, { chips:900, bet:0, total:0 });
  const deck = cards('9c 8d 7s 3h 2s'); st.deck = deck; // dealt from the end: 2 3 7 8 9
  a.hand = cards('As Ad'); b.hand = cards('Ks Kd'); c.hand = cards('Qs Qd');
  for (let i = 0; i < 3; i++) { const o = options(st, st.turn); assert(act(st, st.turn, o.raise ? 'raise' : 'call', o.max)); }
  assert.equal(st.wait, 'runout'); while (st.wait === 'runout') advance(st);
  assert.deepEqual([a.chips, b.chips, c.chips], [300, 800, 400]);
}
let hands = 0;
for (let g = 0; g < 200; g++) {
  const n = 2 + g % 5, st = table(n); let steps = 0;
  while (st.wait !== 'over') {
    assert(++steps < 20000, 'stuck'); assert.equal(worth(st), n * START); assert(st.players.every(p => p.chips >= 0));
    if (st.wait) { if (st.wait === 'result') hands++; advance(st); continue; }
    const s = st.turn, o = options(st, s), r = Math.random();
    const v = view(st, s); assert(!('deck' in v) && v.players.every((p, i) => i === s || !p.hand)); assert.deepEqual(options(v, s), o);
    assert.equal(act(st, (s + 1) % n, 'fold'), false);
    if (o.raise) assert.equal(act(st, s, 'raise', o.max + 1), false);
    assert(act(st, s, r < .15 && o.call ? 'fold' : r < .4 && o.raise ? 'raise' : 'call', r < .2 ? o.max : o.min));
  }
}
console.log(`ok, ${hands} hands played`);
