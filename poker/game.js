// No-limit Texas Hold'em rules. No page access here, so tools/poker-test.mjs can run it in Node.
// A card is 0-51: rank = c % 13 (0 is a two, 12 is an ace), suit = c / 13.
export const START = 1000, MAX = 6, LEVEL_HANDS = 8, BLINDS = [10, 20, 30, 50, 80, 120, 200, 300, 500]; // small blind; big is double
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
function shuffled() {
  const d = Array.from({ length:52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = rnd(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

/* ---------- comparing hands ---------- */
const CATS = { 41:7, 32:6, 311:3, 221:2, 2111:1, 11111:0 };
function score5(cs) {
  const n = {}; cs.forEach(c => { n[c % 13] = (n[c % 13] || 0) + 1; });
  let ks = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || b - a);
  let cat = CATS[ks.map(k => n[k]).join('')];
  const flush = cs.every(c => (c / 13 | 0) === (cs[0] / 13 | 0)), wheel = ks.join() === '12,3,2,1,0';
  const straight = ks.length === 5 && (ks[0] - ks[4] === 4 || wheel);
  if (straight) ks = [wheel ? 3 : ks[0]];
  if (straight && flush) cat = 8; else if (flush) cat = 5; else if (straight) cat = 4;
  return [0, 1, 2, 3, 4].reduce((v, i) => v * 13 + (ks[i] || 0), cat);
}
// Best five of 5-7 cards: { score, cat (0 high card ... 8 straight flush), cards }
export function best(cs) {
  let top = { score:-1 };
  const pick = (from, five) => {
    if (five.length === 5) { const score = score5(five); if (score > top.score) top = { score, cat: Math.floor(score / 13 ** 5), cards:five }; return; }
    for (let i = from; i < cs.length; i++) pick(i + 1, [...five, cs[i]]);
  };
  pick(0, []); return top;
}

/* ---------- a hand of poker ---------- */
const live = p => p.dealt && !p.folded, canAct = p => live(p) && p.chips > 0;
const after = (st, seat, ok) => { for (let i = 1; i <= st.players.length; i++) { const s = (seat + i) % st.players.length; if (ok(st.players[s])) return s; } return -1; };
const pay = (p, n) => { n = Math.min(n, p.chips); p.chips -= n; p.bet += n; p.total += n; };
export const newPlayer = name => ({ name, chips:START, bet:0, total:0, dealt:false, folded:false, acted:false, did:null, hand:null });

export function newGame(st) {
  st.players = st.players.map(p => newPlayer(p.name));
  Object.assign(st, { phase:'play', handNo:0, dealer:rnd(st.players.length), winner:-1 });
  startHand(st);
}
function startHand(st) {
  st.handNo++; st.sb = BLINDS[Math.min(BLINDS.length - 1, Math.floor((st.handNo - 1) / LEVEL_HANDS))];
  Object.assign(st, { deck:shuffled(), board:[], wait:null, result:null, reveal:false, cur:st.sb * 2, minRaise:st.sb * 2 });
  st.players.forEach(p => { const dealt = p.chips > 0; Object.assign(p, { bet:0, total:0, dealt, folded:false, acted:false, did:null, hand: dealt ? [st.deck.pop(), st.deck.pop()] : null }); });
  st.dealer = after(st, st.dealer, live);
  const two = st.players.filter(live).length === 2; // heads-up: the dealer is the small blind
  const sb = two ? st.dealer : after(st, st.dealer, live), bb = after(st, sb, live);
  pay(st.players[sb], st.sb); st.players[sb].did = 'sb'; pay(st.players[bb], st.sb * 2); st.players[bb].did = 'bb';
  proceed(st, bb);
}
// What the player may do now. Works on the public view too, so the buttons and the referee agree.
export function options(st, seat) {
  if (st.phase !== 'play' || st.wait || st.turn !== seat) return null;
  const p = st.players[seat], max = p.bet + p.chips;
  const raise = max > st.cur && !p.acted && st.players.some((q, i) => i !== seat && canAct(q));
  return { call: Math.min(p.chips, Math.max(0, st.cur - p.bet)), raise, min: Math.min(max, st.cur + st.minRaise), max };
}
export function act(st, seat, a, to) {
  const o = options(st, seat), p = st.players[seat]; if (!o) return false;
  if (a === 'fold') { p.folded = true; p.did = 'fold'; }
  else if (a === 'call') { pay(p, o.call); p.did = !o.call ? 'check' : p.chips ? 'call' : 'allin'; }
  else if (a === 'raise') {
    if (!o.raise || !Number.isInteger(to) || to < o.min || to > o.max) return false;
    const by = to - st.cur; p.did = to === o.max ? 'allin' : st.cur ? 'raise' : 'bet';
    // An all-in smaller than a full raise doesn't let players who already acted raise again.
    if (by >= st.minRaise) { st.minRaise = by; st.players.forEach(q => { q.acted = false; }); }
    pay(p, to - p.bet); st.cur = to;
  } else return false;
  p.acted = true; proceed(st, seat); return true;
}
function proceed(st, seat) {
  if (st.players.filter(live).length === 1) return finish(st);
  const alone = st.players.filter(canAct).length === 1;
  st.turn = after(st, seat, p => canAct(p) && (alone
    ? p.bet < Math.max(...st.players.filter(q => q !== p && live(q)).map(q => q.bet))
    : p.bet < st.cur || !p.acted));
  if (st.turn < 0) endStreet(st);
}
function refund(st) { // the part of a bet nobody matched goes back
  const [a, b] = [...st.players].sort((x, y) => y.bet - x.bet), extra = a.bet - b.bet;
  a.bet -= extra; a.total -= extra; a.chips += extra;
}
function endStreet(st) {
  refund(st);
  if (st.board.length === 5) return finish(st);
  if (st.players.filter(canAct).length < 2) { st.reveal = true; st.wait = 'runout'; st.players.forEach(p => { p.bet = 0; }); return; }
  deal(st); st.turn = after(st, st.dealer, canAct);
}
function deal(st) {
  for (let i = st.board.length ? 1 : 3; i--;) st.board.push(st.deck.pop());
  st.cur = 0; st.minRaise = st.sb * 2; st.players.forEach(p => { p.bet = 0; p.acted = false; if (canAct(p)) p.did = null; });
}
function finish(st) {
  refund(st);
  const alive = st.players.filter(live), won = new Map(), show = alive.length > 1;
  if (show) { st.reveal = true; alive.forEach(p => { p.best = best([...p.hand, ...st.board]); }); }
  const order = st.players.map((_, i) => st.players[(st.dealer + 1 + i) % st.players.length]); // odd chips go left of the dealer
  let prev = 0;
  for (const level of [...new Set(alive.map(p => p.total))].sort((a, b) => a - b)) { // one side pot per all-in size
    const pot = st.players.reduce((s, p) => s + Math.min(p.total, level) - Math.min(p.total, prev), 0), inIt = order.filter(p => live(p) && p.total >= level);
    const top = Math.max(...inIt.map(p => p.best?.score ?? 0)), wins = inIt.filter(p => (p.best?.score ?? 0) === top);
    wins.forEach((p, i) => won.set(p, (won.get(p) || 0) + Math.floor(pot / wins.length) + (i < pot % wins.length ? 1 : 0)));
    prev = level;
  }
  st.result = [...won].map(([p, amount]) => { p.chips += amount; return { seat:st.players.indexOf(p), amount, cat: show ? p.best.cat : -1, cards: show ? p.best.cards : [] }; });
  st.players.forEach(p => { p.bet = p.total = 0; delete p.best; });
  st.turn = -1; st.wait = 'result';
}
// The host calls this after a short pause: the next street of an all-in, or the next hand.
export function advance(st) {
  if (st.wait === 'runout') { deal(st); if (st.board.length === 5) finish(st); }
  else if (st.wait === 'result') {
    const left = st.players.filter(p => p.chips > 0);
    if (left.length === 1) { st.winner = st.players.indexOf(left[0]); st.wait = 'over'; } else startHand(st);
  }
}
// What one player is allowed to see: no deck, and other hands only at a showdown.
export function view(st, seat) {
  const { deck, ...pub } = structuredClone(st);
  pub.you = seat; pub.players.forEach((p, i) => { if (i !== seat && !(st.reveal && live(p))) p.hand = null; });
  return pub;
}
