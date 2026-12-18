// Balance check: plays 400 random games with every faction (legal moves only) and prints win rates.
// Run: node tools/sim.js .   (random play is not real strategy; use it to spot big outliers and rule bugs)
// Random-play simulation: every faction, legal moves only, specials favoured.
let fails = 0; console.assert = (c, m) => { if (!c) { console.log('FAIL', m); fails++; } };
const fs = require('fs'), dir = process.argv[2];
eval(['data', 'rules'].map(f => fs.readFileSync(dir + '/js/' + f + '.js', 'utf8')).join('\n').replace(/^(const|let) /gm, 'var '));
const wins = Array(FACTIONS.length).fill(0), plays = Array(FACTIONS.length).fill(0), specials = {};
let done = 0, turns = 0;
for (let g = 0; g < 400; g++) {
  const fs4 = shuffle(FACTIONS.map((_, i) => i)).slice(0, 2 + (g % 3));
  const st = newGame(fs4.map((f, i) => ({ name: 'p' + i, f })));
  fs4.forEach(f => plays[f]++);
  for (let step = 0; step < 6000 && st.winner < 0; step++) {
    const p = st.turn, opts = [];
    for (let c = 0; c < NODES.length; c++) {
      for (const t of ["recruit", "build", "battle", "special"]) if (legal(st, p, { t, c, def: Math.floor(Math.random() * st.players.length) })) opts.push({ t, c }, ...(t === 'special' ? [{ t, c }, { t, c }] : []));
      if (st.map[c].w[p]) for (let to = 0; to < NODES.length; to++) { const a = { t: 'move', c, to, n: 1 + Math.floor(Math.random() * st.map[c].w[p]) }; if (legal(st, p, a)) opts.push(a); }
    }
    const a = opts.length && Math.random() < .93 ? opts[Math.floor(Math.random() * opts.length)] : { t: 'end' };
    if (a.t === 'special') specials[FACTIONS[st.players[p].f].special.id] = (specials[FACTIONS[st.players[p].f].special.id] || 0) + 1;
    const err = apply(st, p, a); console.assert(err === null, 'legal action rejected: ' + err);
    // invariants: counts never negative, supply + board = SUPPLY
    st.players.forEach((pl, q) => { const onBoard = st.map.reduce((n, m) => n + m.w[q], 0); console.assert(onBoard + pl.supply === SUPPLY && st.map.every(m => m.w[q] >= 0), 'warrior count'); });
    if (a.t === 'end') turns++;
  }
  if (st.winner >= 0) { done++; wins[st.players[st.winner].f]++; }
  if (fails > 5) break;
}
console.log('games finished', done, '/ 400 · fails', fails);
console.log(FACTIONS.map((f, i) => `${f.emoji} ${f.special.name}: win ${Math.round(100 * wins[i] / plays[i])}% (${plays[i]} games)`).join('\n'));
console.log('specials used', JSON.stringify(specials));
