// Draws the painted hex board, the pieces, the score track and the HUD. Reads `state`; never changes the rules.

// ---------- Static art: terrain tiles, built once per orientation ----------
const TERRAIN_ART = { // [light centre, dark edge]
  forest:['#557a35','#263f1b'], deepwood:['#36502a','#141f10'], field:['#d2a94e','#7d5b22'], hills:['#9a9460','#55502f'],
  marsh:['#6d8d62','#2f4a3a'], water:['#4b7f9e','#1b3a52'], mountain:['#8b8680','#38342f'],
};
const DEFS = `<defs>
  ${Object.entries(TERRAIN_ART).map(([t,[a,b]]) => `<radialGradient id="t-${t}" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('')}
  <filter id="paint" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="4" seed="11"/>
    <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 -1.6 1.15"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/>
    <feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .05  0 0 0 .5 0"/></filter>
  <filter id="sh" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="2" dy="5" stdDeviation="3.5" flood-color="#000" flood-opacity=".6"/></filter>
  <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
  <linearGradient id="mini" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
  <radialGradient id="vign" cx="50%" cy="50%" r="72%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient>
</defs>`;
// Portrait (phones) swaps x and y, which turns the pointy-top hexes into flat-top ones.
const place = (x, y, tall) => tall ? [y, x] : [x, y];
const hexPts = (x, y, r, tall) => [0,1,2,3,4,5].map(k => { const a = (60 * k + (tall ? 0 : 30)) * Math.PI / 180;
  return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join(' ');

function tileArt(t, x, y, seedNo) {
  let seed = seedNo * 7919 + 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spot = (min, max) => { const a = rnd() * Math.PI * 2, d = HEX_R * (min + rnd() * (max - min)); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; };
  const ring = t.c >= 0 ? .42 : 0; // keep the middle of playable tiles clear for pieces
  let s = '';
  const pine = (px, py, h, dark, light) => `<ellipse cx="${px+3}" cy="${py+2}" rx="${h*.45}" ry="${h*.15}" fill="#0005"/>
    <path d="M${px} ${py-h} L${px+h*.42} ${py} L${px-h*.42} ${py}Z" fill="${dark}"/><path d="M${px} ${py-h} L${px+h*.12} ${py-h*.35} L${px-h*.4} ${py}Z" fill="${light}" opacity=".55"/>`;
  if (t.terrain === 'forest' || t.terrain === 'deepwood') {
    const dark = t.terrain === 'forest' ? '#1f3a17' : '#0f1d0b', light = t.terrain === 'forest' ? '#6f9a45' : '#3b5a2a';
    const pts = Array.from({ length: t.c >= 0 ? 11 : 16 }, () => spot(ring, .8)).sort((a, b) => a[1] - b[1]);
    pts.forEach(([px, py]) => s += rnd() < .7 ? pine(px, py, 22 + rnd() * 14, dark, light)
      : `<circle cx="${px}" cy="${py-10}" r="${10 + rnd()*5}" fill="${dark}"/><circle cx="${px-3}" cy="${py-13}" r="6" fill="${light}" opacity=".5"/>`);
  } else if (t.terrain === 'field') {
    for (let k = -6; k <= 6; k++) s += `<line x1="${x - 90}" y1="${y + k * 13 - 30}" x2="${x + 90}" y2="${y + k * 13 + 30}" stroke="#6b4a1a" stroke-opacity=".28" stroke-width="3"/>`;
    for (let k = 0; k < 3; k++) { const [px, py] = spot(.5, .75); s += `<ellipse cx="${px+3}" cy="${py+4}" rx="11" ry="4" fill="#0004"/><path d="M${px-10} ${py} Q${px} ${py-18} ${px+10} ${py}Z" fill="#e8c46a" stroke="#8a6526"/>`; }
  } else if (t.terrain === 'hills') {
    for (let k = 0; k < 5; k++) { const [px, py] = spot(ring, .75), w = 22 + rnd() * 14;
      s += `<path d="M${px-w} ${py} Q${px} ${py-w*.9} ${px+w} ${py}Z" fill="#6f6a42"/><path d="M${px-w} ${py} Q${px-w*.2} ${py-w*.8} ${px} ${py-w*.45} Q${px-w*.4} ${py-w*.1} ${px-w} ${py}Z" fill="#c8c08a" opacity=".35"/>`; }
    for (let k = 0; k < 4; k++) { const [px, py] = spot(ring, .8); s += `<path d="M${px-6} ${py} L${px-2} ${py-8} L${px+6} ${py-5} L${px+7} ${py}Z" fill="#8f8b84" stroke="#3f3b35"/>`; }
  } else if (t.terrain === 'marsh') {
    for (let k = 0; k < 5; k++) { const [px, py] = spot(ring, .72); s += `<ellipse cx="${px}" cy="${py}" rx="${12 + rnd()*12}" ry="${5 + rnd()*4}" fill="#355f6e" opacity=".75" stroke="#a9c9c0" stroke-opacity=".35"/>`; }
    for (let k = 0; k < 14; k++) { const [px, py] = spot(ring, .82); s += `<path d="M${px} ${py} l-2 -11 M${px} ${py} l3 -9 M${px} ${py} l0 -13" stroke="#2a3d22" stroke-width="1.6"/>`; }
  } else if (t.terrain === 'water') {
    for (let k = 0; k < 7; k++) { const [px, py] = spot(0, .75); s += `<path d="M${px-12} ${py} q6 -6 12 0 t12 0" fill="none" stroke="#cfe7f2" stroke-opacity=".4" stroke-width="2"/>`; }
  } else if (t.terrain === 'mountain') {
    const pts = Array.from({ length: 3 }, () => spot(0, .5)).sort((a, b) => a[1] - b[1]);
    pts.forEach(([px, py]) => { const h = 40 + rnd() * 25;
      s += `<path d="M${px-h*.8} ${py+h*.35} L${px} ${py-h*.65} L${px+h*.8} ${py+h*.35}Z" fill="#5d5852"/><path d="M${px} ${py-h*.65} L${px+h*.8} ${py+h*.35} L${px+h*.1} ${py+h*.35}Z" fill="#2f2b27" opacity=".6"/>
        <path d="M${px} ${py-h*.65} L${px+h*.22} ${py-h*.38} L${px+h*.05} ${py-h*.42} L${px-h*.08} ${py-h*.33} L${px-h*.22} ${py-h*.38}Z" fill="#eef0f2"/>`; });
  }
  return s;
}
const SCENERY = {};
function scenery(tall) {
  if (SCENERY[tall]) return SCENERY[tall];
  let s = `<rect x="-60" y="-60" width="1200" height="1200" fill="#15110c"/>`;
  TILES.forEach((t, i) => {
    const [x, y] = place(t.x, t.y, tall), pts = hexPts(x, y, HEX_R - 2.5, tall);
    s += `<clipPath id="cp${i}"><polygon points="${pts}"/></clipPath>
      <g clip-path="url(#cp${i})"><polygon points="${pts}" fill="url(#t-${t.terrain})"/>${tileArt(t, x, y, i + 1)}
      ${t.c < 0 ? `<polygon points="${pts}" fill="#0b0906" opacity=".38"/>` : ''}</g>
      <polygon points="${hexPts(x, y, HEX_R - 5, tall)}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="5"/>
      <polygon points="${hexPts(x, y, HEX_R - 8, tall)}" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="2"/>`;
  });
  s += `<rect x="-60" y="-60" width="1200" height="1200" filter="url(#paint)" style="mix-blend-mode:multiply" opacity=".55"/>
    <rect x="-60" y="-60" width="1200" height="1200" filter="url(#grain)" style="mix-blend-mode:multiply" opacity=".5"/>
    <rect x="0" y="0" width="${tall ? 700 : 1000}" height="${tall ? 1000 : 700}" fill="url(#vign)" pointer-events="none"/>`;
  return SCENERY[tall] = s;
}

// ---------- Pieces ----------
const MEEPLE = 'M0,-24 C6,-24 8,-19 7,-15 C6,-12 4,-11 3,-10 L13,-6 C17,-4 17,1 13,1 L8,0 L12,14 C13,17 10,18 8,17 L0,8 L-8,17 C-10,18 -13,17 -12,14 L-8,0 L-13,1 C-17,1 -17,-4 -13,-6 L-3,-10 C-4,-11 -6,-12 -7,-15 C-8,-19 -6,-24 0,-24 Z';
const meeple = (x, y, col) => `<g transform="translate(${x},${y})"><ellipse cy="17" rx="14" ry="4.5" fill="#0007"/>
  <path d="${MEEPLE}" fill="${col}" stroke="#0009" stroke-width="1.5"/><path d="${MEEPLE}" fill="url(#mini)"/></g>`;
const house = (x, y, col) => `<g transform="translate(${x},${y})" filter="url(#sh)">
  <path d="M-12,0 L-12,13 L4,13 L4,0Z" fill="${col}"/><path d="M-12,0 L-12,13 L4,13 L4,0Z" fill="url(#mini)"/>
  <path d="M4,0 L12,-4 L12,9 L4,13Z" fill="${col}"/><path d="M4,0 L12,-4 L12,9 L4,13Z" fill="#000" opacity=".4"/>
  <path d="M-15,1 L-4,-11 L7,1Z" fill="#5b3b22"/><path d="M-4,-11 L8,-15 L15,-3 L7,1Z" fill="#33210f"/>
  <rect x="-6.5" y="5" width="5" height="8" fill="#1d140b"/></g>`;
const label = (x, y, n, size = 22) => `<text class="num" x="${x}" y="${y}" font-size="${size}">${n}</text>`;
function drawPieces(st, c, x, y) {
  const here = st.players.map((_, s) => s).filter(s => st.map[c].w[s] || st.map[c].b[s]);
  const slots = here.length === 1 ? [[0, 8]] : [[-30, -6], [30, -6], [-30, 40], [30, 40]];
  return here.map((s, i) => {
    const col = FACTIONS[st.players[s].f].color, [dx, dy] = slots[i], px = x + dx, py = y + dy, w = st.map[c].w[s];
    let g = '';
    if (st.map[c].b[s]) g += house(px - (w ? 20 : 0), py - (w ? 4 : 0), col);
    if (w) { // show a small squad: up to 3 figures, plus the exact count
      g += `<g filter="url(#sh)">${[...Array(Math.min(w, 3)).keys()].reverse().map(k => meeple(px + 4 + k * 7, py - k * 3, col)).join('')}</g>`;
      g += label(px + 22, py + 18, w);
    }
    return g;
  }).join('');
}

// ---------- Board ----------
let lastLog = 0, toastTimer;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }

function drawBoard(st, myTurn) {
  const tall = innerWidth < 760;
  $('map').setAttribute('viewBox', tall ? '0 0 700 1000' : '0 0 1000 700');
  const targets = myTurn && mode === 'move' && moveFrom >= 0 ? reach(moveFrom, FACTIONS[st.players[mySeat].f].power === 'fly' ? 2 : 1) : new Set();
  let under = '', over = '';
  NODES.forEach(([nx, ny], c) => {
    const [x, y] = place(nx, ny, tall), pts = r => hexPts(x, y, r, tall), r = ruler(st, c);
    if (r >= 0) { const col = FACTIONS[st.players[r].f].color;
      under += `<polygon points="${pts(HEX_R - 6)}" fill="${col}" fill-opacity=".16"/>
        <polygon points="${pts(HEX_R - 6)}" fill="none" stroke="${col}" stroke-width="12" opacity=".7" filter="url(#glow)"/>
        <polygon points="${pts(HEX_R - 6)}" fill="none" stroke="${col}" stroke-width="5"/>`; }
    over += `<g class="clearing" data-c="${c}"><polygon points="${pts(HEX_R - 3)}" fill="transparent"/>
      <polygon class="hov" points="${pts(HEX_R - 6)}" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>`;
    if (st.last && st.last.includes(c)) over += `<polygon class="pulse" points="${pts(HEX_R - 6)}" fill="none" stroke="#fff" stroke-width="5"/>`;
    if (c === moveFrom) over += `<polygon class="sel" points="${pts(HEX_R - 6)}" fill="none" stroke="#fff" stroke-width="6"/>`;
    if (targets.has(c)) over += `<polygon class="target" points="${pts(HEX_R - 8)}" fill="#fff5c8" fill-opacity=".12" stroke="#fff5c8" stroke-width="5"/>`;
    over += `<circle cx="${x}" cy="${y - HEX_R * .62}" r="14" fill="#16110b" stroke="#c9a253" stroke-width="2"/>
      <text x="${x}" y="${y - HEX_R * .62 + 5.5}" font-size="15" font-family="Cinzel,serif" font-weight="800" text-anchor="middle" fill="#f0d78f">${c + 1}</text>`;
    if (st.relics.includes(c)) over += `<circle class="relic" cx="${x + HEX_R * .5}" cy="${y - HEX_R * .3}" r="16" fill="#7fd6ff" opacity=".55" filter="url(#glow)"/>
      <text x="${x + HEX_R * .5}" y="${y - HEX_R * .3 + 9}" font-size="26" text-anchor="middle" filter="url(#sh)">💎</text>`;
    over += drawPieces(st, c, x, y) + '</g>';
  });
  $('map').innerHTML = DEFS + scenery(tall) + under + over;
}

function drawTrack(st) {
  const cells = [];
  for (let n = WIN; n >= 0; n--) {
    const here = st.players.filter(p => Math.min(p.vp, WIN) === n);
    cells.push(`<div class="cell${n % 5 === 0 ? ' five' : ''}"><span>${n}</span>${here.map(p => `<i style="--c:${FACTIONS[p.f].color}" title="${esc(p.name)}">${FACTIONS[p.f].emoji}</i>`).join('')}</div>`);
  }
  $('vptrack').innerHTML = cells.join('');
}

function drawHud(st, myTurn) {
  $('players').innerHTML = st.players.map((p, s) => { const f = FACTIONS[p.f];
    return `<div class="p ${s === st.turn && st.winner < 0 ? 'turn' : ''}" style="--c:${f.color}">
      <div class="ava">${f.emoji}</div>
      <div class="pinfo"><b>${esc(p.name)}</b>${s === mySeat ? ' <small>(you)</small>' : ''}<br>
        <small>${f.name}</small><br><small>👥 ${p.supply} · 💎 ${p.relics}</small></div>
      <div class="vp">${p.vp}</div>
      <div class="pq">${p.quests.map(q => `<span class="quest">🎯 ${QUESTS[q].text} <b>+${QUESTS[q].vp}</b></span>`).join('')}</div></div>`; }).join('');
  const me = st.players[mySeat];
  $('quests').innerHTML = me ? `<div class="qh">Your quests</div>` + me.quests.map(q => `<div>🎯 ${QUESTS[q].text} <b>+${QUESTS[q].vp}</b></div>`).join('') : '';
  const S = SEASONS[st.season];
  $('season').innerHTML = `<div class="round">Round ${st.round}</div><div><b>${S.name}</b><br><small>${S.text}</small></div>`;
  const stuck = isHost && st.winner < 0 && st.turn !== 0 && !Object.values(seats).includes(st.turn);
  const max = actionsFor(st);
  $('status').innerHTML = (st.winner >= 0 ? `🏆 ${esc(st.players[st.winner].name)} wins!`
    : myTurn ? `Your turn <span class="pips">${[...Array(max).keys()].map(i => `<i class="${i < max - st.actions ? 'used' : ''}"></i>`).join('')}</span>`
    : `Waiting for ${esc(st.players[st.turn].name)} ${FACTIONS[st.players[st.turn].f].emoji}…`) + (stuck ? ` <button id="skipBtn">Skip turn ⏭</button>` : '');
  if (stuck) $('skipBtn').onclick = () => { st.log.push(`${st.players[st.turn].name} is away — turn skipped.`); nextTurn(st); broadcast(); };
  document.querySelectorAll('#acts button').forEach(b => { b.disabled = !myTurn; b.classList.toggle('on', b.dataset.m === mode); });
  $('endBtn').disabled = !myTurn;
  $('hint').textContent = !myTurn ? '' : mode === 'move' ? (moveFrom < 0 ? 'Tap the tile to move from.' : 'Tap a glowing tile to move there.')
    : mode ? 'Tap a tile.' : 'Pick an action, then tap a tile.';
  $('log').innerHTML = st.log.slice(-40).reverse().map(l => `<div>${esc(l)}</div>`).join('');
}

function drawWin(st) {
  $('win').hidden = st.winner < 0;
  if (st.winner < 0) return;
  const w = st.players[st.winner], f = FACTIONS[w.f];
  $('win').innerHTML = `<div class="panel"><div class="trophy">🏆</div><h2 style="margin:6px 0">${esc(w.name)} wins!</h2>
    <p>The ${f.emoji} ${f.name} rules the forest with ${w.vp} VP.</p>
    ${isHost ? '<button class="big" id="againBtn">Play again</button>' : '<p class="hint">Waiting for the host to start a new game…</p>'}
    <button id="closeWin">View board</button></div>`;
  if (isHost) $('againBtn').onclick = () => { state = newGame(state.players.map(p => ({ name: p.name, f: p.f }))); lastLog = 0; broadcast(); };
  $('closeWin').onclick = () => $('win').hidden = true;
}

function render() {
  $('lobby').hidden = true; $('game').hidden = false; $('bgmap')?.remove(); // the lobby backdrop shares gradient ids with the board, so it must go
  const st = state, myTurn = st.turn === mySeat && st.winner < 0;
  drawBoard(st, myTurn); drawTrack(st); drawHud(st, myTurn); drawWin(st);
  if (st.log.length > lastLog && lastLog) toast(st.log[st.log.length - 1]);
  lastLog = st.log.length;
}
