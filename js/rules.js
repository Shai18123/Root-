// Pure game rules (RULES.md, revision 4). The host runs them; guests only send requests.
// Each accepted action records what happened in st.fx so every screen can animate it.
const season = st => SEASONS[st.season].id;
const actionsFor = st => season(st)==='long' ? 4 : season(st)==='frost' ? 2 : ACTIONS;
const shuffle = a => { for (let i=a.length-1; i>0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
function drawQuest(st) {
  if (!st.deck.length) st.deck = shuffle(QUESTS.map((_,i) => i).filter(i => !st.players.some(p => p.quests.includes(i))));
  return st.deck.pop();
}
const adj = c => EDGES.flatMap(([a,b]) => a===c ? [b] : b===c ? [a] : []);
function reach(c, steps) { let s = new Set([c]); for (let i=0;i<steps;i++) for (const x of [...s]) adj(x).forEach(y=>s.add(y)); s.delete(c); return s; }
const toks = (st,k,p) => st.tok.filter(t => t.k===k && t.p===p);
const hasTok = (st,k,c,p) => st.tok.some(t => t.k===k && t.c===c && t.p===p);
const pieces = (st,c,p) => st.map[c].w[p] + (st.map[c].b[p] ? 1 : 0);
const power = (st,p) => FACTIONS[st.players[p].f].power;
const camps = (st,p) => st.map.filter(m => m.b[p]).length;
const pickSeason = not => { let n; do n = Math.floor(Math.random()*SEASONS.length); while (n === not); return n; };
function ruler(st, c) {
  let best=-1, top=0, tie=false;
  st.players.forEach((_,p) => { const n = pieces(st,c,p); if (n>top) { top=n; best=p; tie=false; } else if (n===top && n>0) tie=true; });
  return tie ? -1 : best;
}
// seatsIn: [{name, f}] where f indexes FACTIONS. A random player goes first. win: points needed to win.
function newGame(seatsIn, win = WIN) {
  const n = seatsIn.length, first = Math.floor(Math.random()*n);
  const st = { players: seatsIn.map(({name,f})=>({ name, f, vp:0, supply:SUPPLY-3, gone:false, relics:0, quests:[] })), freeMove:false,
    deck: shuffle(QUESTS.map((_,i) => i)), relics: [...RELICS], season:0, next:pickSeason(0), round:1, turnKills:0, tok:[], usedSpecial:false,
    map: NODES.map(()=>({ w:Array(n).fill(0), b:Array(n).fill(false) })), turn:first, first, win: Math.min(60, Math.max(10, win|0)),
    actions:ACTIONS-1, // the first player gets one action fewer in round 1
    log:[`The war for the woods begins. ${seatsIn[first].name} goes first.`], winner:-1, fx:{ id:0, list:[] } };
  seatsIn.forEach((_,i) => { st.map[HOMES[i]].w[i] = 3; st.map[HOMES[i]].b[i] = true; });
  st.players.forEach(p => p.quests = [drawQuest(st), drawQuest(st)]);
  return st;
}
const fx = (st, e) => st.fx.list.push(e);
const d4 = () => Math.floor(Math.random()*4); // 0..3 hits
const d3 = () => 1 + Math.floor(Math.random()*3); // attackers roll 1..3
function removeHits(st, c, p, hits) {
  let removed = 0;
  while (hits > 0 && st.map[c].w[p] > 0) { st.map[c].w[p]--; st.players[p].supply++; hits--; removed++; }
  if (hits > 0 && st.map[c].b[p]) { st.map[c].b[p] = false; removed++; }
  return removed;
}
// Hits from `by` on `victim`: removes pieces, counts them for quests, and pays Moth trophies (1 a warrior, 2 a camp).
function hurt(st, c, victim, hits, by) {
  const hadCamp = st.map[c].b[victim], n = removeHits(st, c, victim, hits), camp = hadCamp && !st.map[c].b[victim] ? 1 : 0;
  if (by === st.turn) st.turnKills += n;
  if (power(st,by) === 'trophies' && n) { st.players[by].vp += n + camp; st.log.push(`🦋 ${st.players[by].name} takes ${n + camp} trophy VP.`); }
  return n;
}
// The enemy to fight in a clearing: the one asked for if valid, else the one with the most pieces. -1 if none.
function target(st, c, seat, want) {
  if (Number.isInteger(want) && want !== seat && st.players[want] && pieces(st,c,want) > 0) return want;
  let def = -1;
  st.players.forEach((_,p) => { if (p!==seat && pieces(st,c,p) > 0 && (def<0 || pieces(st,c,p) > pieces(st,c,def))) def = p; });
  return def;
}
// Seasons and walls change an attacker's hits. A Hedgehog wall cancels one hit, then breaks.
function attackHits(st, c, def, hits) {
  if (season(st) === 'drums') hits++;
  if (season(st) === 'fog') hits--;
  const w = st.tok.findIndex(t => t.k==='wall' && t.c===c && t.p===def);
  if (hits > 0 && w >= 0) { hits--; st.tok.splice(w, 1); st.log.push(`🧱 ${st.players[def].name}'s wall in ${c+1} blocks a hit and breaks.`); fx(st, { t:'wall', c, p:def }); }
  return Math.max(0, hits);
}
// A battle in clearing c (also Moth's free swarm battle). Returns an error or null.
function fight(st, seat, c, want) {
  const att = st.map[c].w[seat];
  if (!att) return 'You need warriors there to battle.';
  const def = target(st, c, seat, want);
  if (def < 0) return 'No enemy there.';
  const dw = st.map[c].w[def], ra = d3(), rd = d4();
  let aHits = Math.min(ra, att);
  if (!dw) aHits++; // an undefended camp is easy to burn
  if (power(st,seat) === 'raid') aHits++;
  aHits = attackHits(st, c, def, aHits);
  const dHits = Math.min(rd, dw) + (power(st,def) === 'armor' && dw ? 1 : 0); // Hedgehog spines
  const killed = hurt(st, c, def, aHits, seat), lost = hurt(st, c, seat, dHits, def);
  st.log.push(`⚔️ ${st.players[seat].name} attacks ${st.players[def].name} in ${c+1} (rolled ${ra} vs ${rd}): removes ${killed}, loses ${lost}.`);
  fx(st, { t:'battle', c, p:seat, def, ra, rd, killed, lost });
  return null;
}
// Warriors moving in spring every enemy Owl watch there: lose 1 warrior, and the Owl scores 1. Watches stay.
function enter(st, c, p) {
  st.tok.filter(t => t.k==='watch' && t.c===c && t.p!==p).forEach(t => {
    if (!st.map[c].w[p]) return;
    st.map[c].w[p]--; st.players[p].supply++; st.players[t.p].vp++;
    st.log.push(`👁️ ${st.players[t.p].name}'s watch in ${c+1} catches one of ${st.players[p].name}'s warriors (+1).`);
    fx(st, { t:'catch', c, p:t.p, victim:p });
  });
}
const place = (st, k, p, c, text) => { st.tok.push({ k, c, p }); st.log.push(text); fx(st, { t:'token', k, c, p }); };
// One function per faction special action: returns an error string, or null after changing st.
const SPECIALS = {
  dig(st, p, c) {
    if (!st.map[c].w[p]) return 'Dig where you have warriors.';
    if (hasTok(st,'tunnel',c,p)) return 'You already have a tunnel there.';
    if (toks(st,'tunnel',p).length >= 3) return 'All 3 tunnels are dug.';
    place(st, 'tunnel', p, c, `🕳️ ${st.players[p].name} digs a tunnel in clearing ${c+1}.`);
  },
  dive(st, p, c, want) {
    if (st.usedSpecial) return 'You can Dive once per turn.';
    const near = adj(c).reduce((n,x) => n + st.map[x].w[p], 0);
    if (!near) return 'Dive at a clearing next to your warriors.';
    const def = target(st, c, p, want); if (def < 0) return 'No enemy there.';
    const roll = d4(), killed = hurt(st, c, def, attackHits(st, c, def, Math.min(roll, 2, near)), p);
    st.log.push(`🪶 ${st.players[p].name} dives on ${st.players[def].name} in ${c+1} (rolled ${roll}): removes ${killed}.`);
    fx(st, { t:'dive', c, p, def, roll, killed, from: adj(c).find(x => st.map[x].w[p]) });
  },
  fortify(st, p, c) {
    if (ruler(st,c) !== p) return 'Fortify a clearing you rule.';
    if (hasTok(st,'wall',c,p)) return 'There is already a wall there.';
    if (toks(st,'wall',p).length >= 3) return 'All 3 walls are built.';
    place(st, 'wall', p, c, `🧱 ${st.players[p].name} raises a wall in clearing ${c+1}.`);
  },
  swarm(st, p, c, want) {
    const from = adj(c).filter(x => st.map[x].w[p] >= 2);
    if (!from.length) return 'Swarm into a clearing next to a group of 2+ of your warriors.';
    const n = from.reduce((s,x) => s + st.map[x].w[p] - 1, 0);
    from.forEach(x => st.map[x].w[p] = 1); st.map[c].w[p] += n;
    st.last = [c, ...from]; st.log.push(`🌀 ${st.players[p].name} swarms ${n} warriors into clearing ${c+1}.`);
    fx(st, { t:'swarm', c, p, from });
    enter(st, c, p);
    if (target(st, c, p) >= 0) fight(st, p, c, want); // a free battle
  },
  post(st, p, c) {
    if (!st.map[c].w[p]) return 'Open a post where you have warriors.';
    if (hasTok(st,'post',c,p)) return 'You already have a post there.';
    if (toks(st,'post',p).length >= 3) return 'All 3 posts are open.';
    place(st, 'post', p, c, `⚖️ ${st.players[p].name} opens a trading post in clearing ${c+1}.`);
  },
  plunder(st, p, c, want) {
    const ok = q => q !== p && st.map[c].b[q] && st.map[c].w[p] > st.map[c].w[q];
    const q = ok(want) ? want : st.players.findIndex((_,i) => ok(i));
    if (q < 0) return 'Plunder an enemy camp where you have more warriors than its owner.';
    st.map[c].b[q] = false; st.players[p].vp += 2; st.turnKills++;
    st.log.push(`🔥 ${st.players[p].name} burns ${st.players[q].name}'s camp in ${c+1} (+2).`);
    fx(st, { t:'plunder', c, p, def:q });
  },
  watch(st, p, c) {
    if (!pieces(st,c,p) && !adj(c).some(x => pieces(st,x,p))) return 'Watch a clearing where you are, or next to it.';
    if (hasTok(st,'watch',c,p)) return 'You already watch that clearing.';
    if (toks(st,'watch',p).length >= 3) st.tok.splice(st.tok.indexOf(toks(st,'watch',p)[0]), 1); // a 4th moves your oldest
    place(st, 'watch', p, c, `👁️ ${st.players[p].name} keeps watch over clearing ${c+1}.`);
  },
  eggs(st, p, c) {
    if (ruler(st,c) !== p) return 'Lay eggs in a clearing you rule.';
    if (hasTok(st,'egg',c,p)) return 'There is already a nest there.';
    if (toks(st,'egg',p).length >= 3) return 'You already have 3 nests.';
    place(st, 'egg', p, c, `🥚 ${st.players[p].name} lays eggs in clearing ${c+1}.`);
  },
};
// True if this action would be accepted right now (tried on a copy of the game).
const legal = (st, seat, a) => apply(structuredClone(st), seat, a) === null;
// Returns an error string, or null after mutating st. Validates everything: guests are untrusted.
function apply(st, seat, a) {
  if (st.winner >= 0) return 'Game over.';
  if (seat !== st.turn) return 'Not your turn.';
  const me = st.players[seat], F = FACTIONS[me.f], name = me.name;
  const c = a.c|0, ok = i => Number.isInteger(i) && i>=0 && i<NODES.length;
  if (a.t !== 'end' && !ok(a.c)) return 'Bad clearing.';
  st.fx = { id: (st.fx?.id || 0) + 1, list: [] };
  if (a.t === 'recruit') {
    if (!st.map[c].b[seat] && !(F.power==='spawn' && ruler(st,c)===seat)) return F.power==='spawn' ? 'Recruit where you have a camp or rule.' : 'You need a camp there to recruit.';
    const n = Math.min((F.power==='recruit2' ? 2 : 1) + (season(st)==='bloom' ? 1 : 0), me.supply);
    if (!n) return 'No warriors left in supply.';
    st.map[c].w[seat] += n; me.supply -= n; st.log.push(`${name} recruits ${n} in clearing ${c+1}.`);
    fx(st, { t:'recruit', c, p:seat, n });
  } else if (a.t === 'build') {
    if (ruler(st,c) !== seat) return 'You must rule a clearing to build there.';
    if (st.map[c].b[seat]) return 'You already have a camp there.';
    if (st.map[c].w[seat] < 2) return 'You need 2 of your warriors there to build.';
    if (camps(st,seat) >= MAX_CAMPS) return `You already have ${MAX_CAMPS} camps.`;
    st.map[c].b[seat] = true; st.log.push(`${name} builds a camp in clearing ${c+1}.`);
    fx(st, { t:'build', c, p:seat });
  } else if (a.t === 'move') {
    const to = a.to, n = a.n;
    const tunnel = hasTok(st,'tunnel',c,seat) && hasTok(st,'tunnel',to,seat) && c !== to;
    if (!ok(to) || !(tunnel || reach(c, F.power==='fly' ? 2 : 1).has(to))) return 'Too far to move there.';
    if (!Number.isInteger(n) || n < 1 || n > st.map[c].w[seat]) return 'Not enough warriors there.';
    st.map[c].w[seat] -= n; st.map[to].w[seat] += n; st.log.push(`${name} moves ${n} from ${c+1} to ${to+1}${tunnel ? ' through a tunnel' : ''}.`);
    fx(st, { t:'move', c, to, p:seat, n, tunnel });
    enter(st, to, seat);
  } else if (a.t === 'battle') {
    const err = fight(st, seat, c, a.def); if (err) return err;
  } else if (a.t === 'special') {
    const err = SPECIALS[F.special.id](st, seat, c, a.def); if (err) return err;
    st.usedSpecial = true;
  } else if (a.t !== 'end') return 'Unknown action.';
  if (a.t !== 'end') {
    if (a.t === 'move' && F.power === 'swift' && !st.freeMove) st.freeMove = true; else st.actions--;
    if (!(a.t === 'special' && F.special.id === 'swarm')) st.last = a.t === 'move' ? [c, a.to] : [c];
  }
  checkWin(st);
  if (st.winner < 0 && (a.t === 'end' || st.actions <= 0)) endTurn(st);
  return null;
}
function endTurn(st) {
  const p = st.turn, me = st.players[p], vp0 = me.vp;
  const ruled = NODES.filter((_,c) => ruler(st,c) === p).length;
  me.vp += ruled; st.log.push(`${me.name} rules ${ruled} clearings (+${ruled}).`);
  const trade = toks(st,'post',p).filter(t => st.map[t.c].w[p] && st.players.some((_,q) => q !== p && pieces(st,t.c,q))).length;
  if (trade) { me.vp += trade; st.log.push(`⚖️ ${me.name}'s trading posts earn ${trade}.`); }
  const walls = toks(st,'wall',p).filter(t => ruler(st,t.c) === p && st.map[t.c].w[p] >= 3).length;
  if (walls) { me.vp += walls; st.log.push(`🧱 ${me.name}'s garrisoned walls earn ${walls}.`); }
  if (season(st) === 'harvest' && camps(st,p)) { const h = Math.min(3, camps(st,p)); me.vp += h; st.log.push(`🍂 Harvest: ${me.name}'s camps earn ${h}.`); }
  if (st.round > 1) st.relics = st.relics.filter(c => { if (ruler(st,c) !== p) return true; me.relics++; me.vp += 2; st.log.push(`💎 ${me.name} claims the relic in clearing ${c+1} (+2).`); return false; });
  me.quests = me.quests.map(q => { if (!QUESTS[q].ok(st,p)) return q; me.vp += QUESTS[q].vp; st.log.push(`🎯 ${me.name} completes “${QUESTS[q].text}” (+${QUESTS[q].vp}).`); return drawQuest(st); });
  if (vp0 >= Math.round((st.win || WIN) * HEADWIND / WIN) && me.vp > vp0 + 5) { st.log.push(`🌬️ Headwind: ${me.name} is in the lead, so scores only 5 this turn.`); me.vp = vp0 + 5; }
  if (me.vp > vp0) fx(st, { t:'score', p, n: me.vp - vp0 });
  nextTurn(st);
}
function nextTurn(st) {
  checkWin(st); if (st.winner >= 0) return;
  if (st.players.every(x=>x.gone)) return;
  const n = st.players.length, rel = t => (t - (st.first || 0) + n) % n, prev = rel(st.turn);
  do st.turn = (st.turn + 1) % n; while (st.players[st.turn].gone);
  if (rel(st.turn) <= prev) { // a new round: the announced season arrives, and the next one is revealed
    st.season = st.next; st.next = pickSeason(st.season); st.round++;
    st.log.push(`Round ${st.round}: ${SEASONS[st.season].name} — ${SEASONS[st.season].text}`);
  }
  st.actions = actionsFor(st); st.freeMove = false; st.turnKills = 0; st.usedSpecial = false;
  hatch(st, st.turn);
}
// Frog nests hatch at the start of their owner's turn.
function hatch(st, p) {
  toks(st,'egg',p).forEach(t => {
    const n = ruler(st,t.c) === p ? Math.min(2, st.players[p].supply) : 0;
    st.map[t.c].w[p] += n; st.players[p].supply -= n;
    st.log.push(n ? `🐣 ${st.players[p].name}'s nest in ${t.c+1} hatches ${n} warriors.` : `🥚 ${st.players[p].name}'s nest in ${t.c+1} is lost.`);
    if (n) fx(st, { t:'recruit', c:t.c, p, n });
  });
  st.tok = st.tok.filter(t => !(t.k === 'egg' && t.p === p));
}
function checkWin(st) {
  const w = st.players.findIndex(p => p.vp >= (st.win || WIN));
  if (w >= 0 && st.winner < 0) { st.winner = w; st.log.push(`🏆 ${st.players[w].name} wins the forest!`); }
}
// Self-check of the rules (see console). Factions: 0 badger, 1 heron, 2 hedgehog, 3 moth, 4 otter, 5 fox, 6 owl, 7 frog.
(function selfTest(){
  const T = console.assert, G = seats => Object.assign(newGame(seats), { turn:0, first:0 }); // tests start with seat 0
  const firsts = new Set(Array.from({ length:40 }, () => newGame([{name:'a',f:0},{name:'b',f:1}]).turn));
  T(firsts.size === 2, 'random first player');
  const s = G([{name:'a',f:0},{name:'b',f:1}]);
  T(ruler(s,0)===0 && ruler(s,11)===1 && ruler(s,5)===-1, 'ruler');
  T(reach(0,1).has(1) && !reach(0,1).has(2) && reach(0,2).has(2), 'reach');
  T(s.actions===2 && SEASONS[s.season].id==='calm' && s.next!==s.season, 'round 1: 2 actions for the first player, calm, next season known');
  T(apply(s,1,{t:'end'})==='Not your turn.', 'turn guard');
  T(apply(s,0,{t:'move',c:0,to:1,n:1})===null && s.map[1].w[0]===1 && s.fx.list[0].t==='move', 'move + fx');
  T(apply(s,0,{t:'build',c:1})==='You need 2 of your warriors there to build.', 'build needs 2 warriors');
  T(apply(s,0,{t:'recruit',c:1})!==null, 'recruit needs camp');
  apply(s,0,{t:'end'});
  T(s.relics.length===4 && s.round===1, 'no relics in round 1');
  const r = G([{name:'a',f:0},{name:'b',f:1},{name:'c',f:2}]); r.turn = r.first = 2;
  apply(r,2,{t:'end'}); T(r.turn===0 && r.round===1, 'round continues after first player');
  apply(r,0,{t:'end'}); apply(r,1,{t:'end'}); T(r.turn===2 && r.round===2 && r.season!==0, 'new round when the first player is up again');
  const o = G([{name:'otter',f:4},{name:'frog',f:7}]); o.actions = 3;
  T(apply(o,0,{t:'move',c:0,to:1,n:1})===null && o.actions===3 && apply(o,0,{t:'move',c:1,to:0,n:1})===null && o.actions===2, 'otter free move');
  T(o.players.every(p => p.quests.length===2 && p.quests[0]!==p.quests[1]) && o.relics.length===4, 'quests & relics dealt');
  T(apply(o,0,{t:'end'})===null && apply(o,1,{t:'move',c:11,to:10,n:2})===null && apply(o,1,{t:'recruit',c:10})===null, 'frog spawn');
  const b = G([{name:'badger',f:0},{name:'owl',f:6}]); b.actions = 3; // tunnels, watch
  T(apply(b,0,{t:'special',c:0})===null && apply(b,0,{t:'move',c:0,to:4,n:1})===null, 'dig');
  T(legal(b,0,{t:'special',c:4}) && b.tok.length===1, 'legal() leaves state alone');
  T(apply(b,0,{t:'special',c:4})===null && b.turn===1, 'dig twice, turn passes');
  apply(b,1,{t:'special',c:10}); apply(b,1,{t:'end'});
  b.tok.push({ k:'tunnel', c:9, p:0 }); b.actions = 3;
  T(!reach(0,1).has(9) && apply(b,0,{t:'move',c:0,to:9,n:1})===null && b.map[9].w[0]===1, 'move through tunnels');
  b.map[9].w[0] = 2; const owl0 = b.players[1].vp;
  T(apply(b,0,{t:'move',c:9,to:10,n:2})===null && b.map[10].w[0]===1 && b.tok.some(t=>t.k==='watch') && b.players[1].vp===owl0+1, 'owl watch catches one, scores, stays');
  const f = G([{name:'frog',f:7},{name:'fox',f:5}]);
  T(apply(f,0,{t:'special',c:0})===null, 'lay eggs');
  apply(f,0,{t:'end'}); apply(f,1,{t:'end'});
  T(f.map[0].w[0]===5 && !f.tok.some(t=>t.k==='egg'), 'eggs hatch');
  f.turn = 1; f.actions = 3; f.map[0].w[1] = 6; // a big fox stack on the frog camp
  T(apply(f,1,{t:'special',c:0})===null && !f.map[0].b[0] && f.players[1].vp>=2, 'plunder');
  const h = G([{name:'hog',f:2},{name:'moth',f:3}]); h.actions = 3; h.map[0].w[0] = 3;
  T(apply(h,0,{t:'special',c:0})===null && hasTok(h,'wall',0,0), 'fortify');
  const v0 = h.players[0].vp; apply(h,0,{t:'end'});
  T(h.players[0].vp === v0 + 1 + 1, 'garrisoned wall scores');
  T(attackHits(h, 0, 0, 2)===1 && !hasTok(h,'wall',0,0), 'wall blocks a hit then breaks');
  h.map[6].w[1] = 3; h.map[5].w[0] = 1; h.actions = 3;
  T(apply(h,1,{t:'special',c:5})===null && h.map[6].w[1]===1 && h.fx.list.some(e=>e.t==='battle'), 'swarm leaves 1 + free battle');
  const m = G([{name:'a',f:5},{name:'b',f:0},{name:'c',f:1}]); m.actions = 3;
  m.map[4].w[0] = 3; m.map[4].w[1] = 5; m.map[4].w[2] = 1;
  T(apply(m,0,{t:'battle',c:4,def:2})===null && m.fx.list[0].def===2, 'battle target choice');
  const w = G([{name:'a',f:0},{name:'b',f:1}]); w.players[0].vp = 20; w.round = 2;
  NODES.forEach((_,c) => { w.map[c].w[0] = 1; w.map[c].w[1] = 0; w.map[c].b[1] = false; });
  apply(w,0,{t:'end'}); T(w.players[0].vp===25 && w.winner===0, 'headwind caps at +5');
})();
