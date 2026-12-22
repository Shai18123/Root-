// node tools/snakes-test.mjs : checks the snakes and ladders rules and 300 random boards.
import assert from 'node:assert';
import { makeBoard, walk, newGame, roll } from '../snakes/game.js';

assert.deepEqual(walk(97, 5), [98, 99, 100, 99, 98]);
let rolls = 0, slow = 0;
for (let g = 0; g < 300; g++) {
  const t = performance.now(), { ladders, snakes } = makeBoard();
  slow = Math.max(slow, performance.now() - t);
  const ends = [...ladders, ...snakes].flat();
  assert.equal(new Set(ends).size, 28); assert(!ends.includes(1) && !ends.includes(100));
  assert(ladders.every(([a, b]) => b > a) && snakes.every(([a, b]) => b < a));
  const st = { seq: 0, players: [{}, {}] };
  newGame(st);
  assert.equal(roll(st, 1 - st.turn), false);
  while (st.winner < 0) {
    const seat = st.turn; assert(roll(st, seat)); rolls++;
    if (st.winner < 0) assert.equal(st.turn, st.last.die === 6 ? seat : 1 - seat);
  }
  assert.equal(st.players[st.winner].pos, 100); assert.equal(roll(st, st.turn), false);
}
console.log(`ok, average ${Math.round(rolls / 300)} rolls per 2-player game, slowest board ${Math.round(slow)} ms`);
