// Pure game rules. The host runs them; guests only send requests.
const season = st => SEASONS[st.season].id;
const actionsFor = st => season(st)==='long' ? 4 : season(st)==='frost' ? 2 : ACTIONS;
const shuffle = a => { for (let i=a.length-1; i>0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
function drawQuest(st) {
  if (!st.deck.length) st.deck = shuffle(QUESTS.map((_,i) => i).filter(i => !st.players.some(p => p.quests.includes(i))));
  return st.deck.pop();
}
const adj = c => EDGES.flatMap(([a,b]) => a===c ? [b] : b===c ? [a] : []);
function reach(c, steps) { let s = new Set([c]); for (let i=0;i<steps;i++) for (const x of [...s]) adj(x).forEach(y=>s.add(y)); s.delete(c); return s; }
const pieces = (st,c,p) => st.map[c].w[p] + (st.map[c].b[p] ? 1 : 0);
function ruler(st, c) {
  let best=-1, top=0, tie=false;
  st.players.forEach((_,p) => { const n = pieces(st,c,p); if (n>top) { top=n; best=p; tie=false; } else if (n===top && n>0) tie=true; });
  return tie ? -1 : best;
}
// seatsIn: [{name, f}] where f indexes FACTIONS
function newGame(seatsIn) {
  const n = seatsIn.length, names = seatsIn;
  const st = { players: seatsIn.map(({name,f})=>({ name, f, vp:0, supply:SUPPLY-3, gone:false, relics:0, quests:[] })), freeMove:false,
    deck: shuffle(QUESTS.map((_,i) => i)), relics: [...RELICS], season:0, round:1, turnKills:0,
    map: NODES.map(()=>({ w:Array(n).fill(0), b:Array(n).fill(false) })), turn:0, actions:ACTIONS, log:['The war for the woods begins.'], winner:-1 };
  names.forEach((_,i) => { st.map[HOMES[i]].w[i] = 3; st.map[HOMES[i]].b[i] = true; });
  st.players.forEach(p => p.quests = [drawQuest(st), drawQuest(st)]);
  return st;
}
const d4 = () => Math.floor(Math.random()*4); // 0..3 hits
function removeHits(st, c, p, hits) {
  let removed = 0;
  while (hits > 0 && st.map[c].w[p] > 0) { st.map[c].w[p]--; st.players[p].supply++; hits--; removed++; }
  if (hits > 0 && st.map[c].b[p]) { st.map[c].b[p] = false; removed++; }
  return removed;
}
// Returns an error string, or null after mutating st. Validates everything: guests are untrusted.
function apply(st, seat, a) {
  if (st.winner >= 0) return 'Game over.';
  if (seat !== st.turn) return 'Not your turn.';
  const me = st.players[seat], F = FACTIONS[me.f], name = me.name;
  const c = a.c|0, ok = i => Number.isInteger(i) && i>=0 && i<NODES.length;
  if (a.t !== 'end' && !ok(a.c)) return 'Bad clearing.';
  if (a.t === 'recruit') {
    if (!st.map[c].b[seat] && !(F.power==='spawn' && ruler(st,c)===seat)) return F.power==='spawn' ? 'Recruit where you have a camp or rule.' : 'You need a camp there to recruit.';
    const n = Math.min((F.power==='recruit2' ? 2 : 1) + (season(st)==='bloom' ? 1 : 0), me.supply);
    if (!n) return 'No warriors left in supply.';
    st.map[c].w[seat] += n; me.supply -= n; st.log.push(`${name} recruits ${n} in clearing ${c+1}.`);
  } else if (a.t === 'build') {
    if (ruler(st,c) !== seat) return 'You must rule a clearing to build there.';
    if (st.map[c].b[seat]) return 'You already have a camp there.';
    st.map[c].b[seat] = true; st.log.push(`${name} builds a camp in clearing ${c+1}.`);
  } else if (a.t === 'move') {
    const to = a.to, n = a.n;
    if (!ok(to) || !reach(c, F.power==='fly' ? 2 : 1).has(to)) return 'Too far to move there.';
    if (!Number.isInteger(n) || n < 1 || n > st.map[c].w[seat]) return 'Not enough warriors there.';
    st.map[c].w[seat] -= n; st.map[to].w[seat] += n; st.log.push(`${name} moves ${n} from ${c+1} to ${to+1}.`);
  } else if (a.t === 'battle') {
    const att = st.map[c].w[seat];
    if (!att) return 'You need warriors there to battle.';
    let def = -1;
    st.players.forEach((_,p) => { if (p!==seat && pieces(st,c,p) > 0 && (def<0 || pieces(st,c,p) > pieces(st,c,def))) def = p; });
    if (def < 0) return 'No enemy there.';
    const ra = d4(), rd = d4();
    let aHits = Math.min(ra, att);
    if (st.map[c].w[def] === 0) aHits++; // undefended camp is easy to burn
    if (F.power === 'raid') aHits++;
    if (season(st) === 'drums') aHits++;
    if (season(st) === 'fog') aHits = Math.max(0, aHits-1);
    if (FACTIONS[st.players[def].f].power === 'armor') aHits = Math.max(0, aHits-1);
    const dHits = Math.min(rd, st.map[c].w[def]);
    const killed = removeHits(st, c, def, aHits), lost = removeHits(st, c, seat, dHits);
    st.log.push(`${name} attacks ${st.players[def].name} in ${c+1} (rolled ${ra} vs ${rd}): removes ${killed}, loses ${lost}.`);
    st.turnKills += killed;
    if (F.power === 'trophies') me.vp += killed;
    if (FACTIONS[st.players[def].f].power === 'trophies') st.players[def].vp += lost;
  } else if (a.t !== 'end') return 'Unknown action.';
  if (a.t !== 'end') {
    if (a.t === 'move' && F.power === 'swift' && !st.freeMove) st.freeMove = true; else st.actions--;
    st.last = a.t === 'move' ? [c, a.to] : [c];
  }
  checkWin(st);
  if (st.winner < 0 && (a.t === 'end' || st.actions <= 0)) endTurn(st);
  return null;
}
function endTurn(st) {
  const p = st.turn, ruled = NODES.filter((_,c) => ruler(st,c) === p).length;
  const campBonus = (FACTIONS[st.players[p].f].power === 'vigil' ? 1 : 0) + (season(st) === 'harvest' ? 1 : 0);
  const camps = campBonus * st.map.filter(m => m.b[p]).length;
  st.players[p].vp += ruled + camps;
  st.log.push(`${st.players[p].name} rules ${ruled} clearings and scores ${ruled + camps}${camps ? ` (+${camps} for camps)` : ''}.`);
  const me = st.players[p];
  st.relics = st.relics.filter(c => { if (ruler(st,c) !== p) return true; me.relics++; me.vp += 2; st.log.push(`💎 ${me.name} claims the relic in clearing ${c+1} (+2).`); return false; });
  me.quests = me.quests.map(q => { if (!QUESTS[q].ok(st,p)) return q; me.vp += QUESTS[q].vp; st.log.push(`🎯 ${me.name} completes “${QUESTS[q].text}” (+${QUESTS[q].vp}).`); return drawQuest(st); });
  nextTurn(st);
}
function nextTurn(st) {
  checkWin(st); if (st.winner >= 0) return;
  if (st.players.every(x=>x.gone)) return;
  const prev = st.turn;
  do st.turn = (st.turn + 1) % st.players.length; while (st.players[st.turn].gone);
  if (st.turn <= prev) { // a new round: the season changes
    let n; do n = Math.floor(Math.random()*SEASONS.length); while (n === st.season);
    st.season = n; st.round++; st.log.push(`Round ${st.round}: ${SEASONS[n].name} — ${SEASONS[n].text}`);
  }
  st.actions = actionsFor(st); st.freeMove = false; st.turnKills = 0;
}
function checkWin(st) {
  const w = st.players.findIndex(p => p.vp >= WIN);
  if (w >= 0 && st.winner < 0) { st.winner = w; st.log.push(`🏆 ${st.players[w].name} wins the forest!`); }
}
// Self-check of the core rules (see console).
(function selfTest(){
  const s = newGame([{name:'a',f:0},{name:'b',f:1}]);
  console.assert(ruler(s,0)===0 && ruler(s,11)===1 && ruler(s,5)===-1, 'ruler');
  console.assert(reach(0,1).has(1) && !reach(0,1).has(2) && reach(0,2).has(2), 'reach');
  console.assert(apply(s,1,{t:'end'})==='Not your turn.', 'turn guard');
  console.assert(apply(s,0,{t:'move',c:0,to:1,n:2})===null && s.map[1].w[0]===2 && s.actions===2, 'move');
  console.assert(apply(s,0,{t:'recruit',c:1})!==null, 'recruit needs camp');
  const o = newGame([{name:'otter',f:4},{name:'frog',f:7}]);
  console.assert(apply(o,0,{t:'move',c:0,to:1,n:1})===null && o.actions===3 && apply(o,0,{t:'move',c:1,to:0,n:1})===null && o.actions===2, 'otter free move');
  console.assert(o.players.every(p => p.quests.length===2 && p.quests[0]!==p.quests[1]) && o.relics.length===4, 'quests & relics dealt');
  console.assert(apply(o,0,{t:'end'})===null && apply(o,1,{t:'move',c:11,to:10,n:2})===null && apply(o,1,{t:'recruit',c:10})===null, 'frog spawn');
})();

