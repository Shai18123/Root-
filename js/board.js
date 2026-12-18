// ---------- Rendering ----------
// Scenery is drawn in landscape coordinates; on phones it is mirrored across the diagonal to match the portrait map.
const DEFS = `<defs>
  <radialGradient id="gBg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#6f9a45"/><stop offset=".6" stop-color="#4d7535"/><stop offset="1" stop-color="#253f1c"/></radialGradient>
  <radialGradient id="gClear" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#fbf3d9"/><stop offset=".7" stop-color="#e6d6a8"/><stop offset="1" stop-color="#c4a96e"/></radialGradient>
  <linearGradient id="gWater" x1="0" x2="1"><stop offset="0" stop-color="#3f7fa3"/><stop offset="1" stop-color="#5aa0c0"/></linearGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .15  0 0 0 0 .05  0 0 0 .55 0"/></filter>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000" flood-opacity=".45"/></filter>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>`;
const segDist = (px,py,[ax,ay],[bx,by]) => { const dx=bx-ax, dy=by-ay, t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy))); return Math.hypot(px-ax-t*dx, py-ay-t*dy); };
const SCENERY = (() => {
  let seed = 7, rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647, trees = [];
  for (let k=0; k<2500 && trees.length<140; k++) {
    const x = rnd()*1040-20, y = rnd()*740-20, r = 14 + rnd()*16;
    if (NODES.some(([nx,ny]) => Math.hypot(x-nx,y-ny) < 82+r)) continue;
    if (EDGES.some(([a,b]) => segDist(x,y,NODES[a],NODES[b]) < 16+r)) continue;
    if (trees.some(t => Math.hypot(x-t.x,y-t.y) < (r+t.r)*.8)) continue;
    trees.push({ x, y, r, pine: rnd() < .4, hue: rnd() });
  }
  trees.sort((a,b) => a.y-b.y);
  const river = 'M-30 445 C 120 400, 230 500, 360 455 S 560 370, 700 440 S 900 470, 1040 400';
  let s = `<rect x="-50" y="-50" width="1100" height="800" fill="url(#gBg)"/>
    <path d="${river}" fill="none" stroke="#2c5a73" stroke-width="34" stroke-linecap="round" opacity=".6"/>
    <path d="${river}" fill="none" stroke="url(#gWater)" stroke-width="24" stroke-linecap="round"/>
    <path d="${river}" fill="none" stroke="#bfe4f2" stroke-width="3" stroke-dasharray="18 26" opacity=".7"/>`;
  s += EDGES.map(([a,b]) => { const d = `M${NODES[a]} L${NODES[b]}`;
    return `<path d="${d}" stroke="#3b2a16" stroke-width="22" stroke-linecap="round" opacity=".5"/><path d="${d}" stroke="#c9ab72" stroke-width="13" stroke-linecap="round"/>
      <path d="${d}" stroke="#8d6d3e" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round"/>`; }).join('');
  for (const t of trees) {
    const g = ['#24451c','#2c5522','#335f27'][Math.floor(t.hue*3)], l = ['#3f7a30','#4a8a37','#5a9a40'][Math.floor(t.hue*3)];
    s += `<ellipse cx="${t.x+5}" cy="${t.y+t.r*.75}" rx="${t.r}" ry="${t.r*.45}" fill="#0004"/>`;
    s += t.pine
      ? `<path d="M${t.x} ${t.y-t.r*1.5} L${t.x+t.r} ${t.y+t.r*.6} L${t.x-t.r} ${t.y+t.r*.6}Z" fill="${g}"/><path d="M${t.x} ${t.y-t.r*1.5} L${t.x+t.r*.35} ${t.y} L${t.x-t.r*.6} ${t.y+t.r*.2}Z" fill="${l}" opacity=".7"/>`
      : `<circle cx="${t.x}" cy="${t.y}" r="${t.r}" fill="${g}"/><circle cx="${t.x-t.r*.3}" cy="${t.y-t.r*.3}" r="${t.r*.55}" fill="${l}" opacity=".8"/>`;
  }
  return s + `<rect x="-50" y="-50" width="1100" height="800" filter="url(#grain)" opacity=".5" style="mix-blend-mode:multiply"/>`;
})();
const house = (x,y,col) => `<path d="M${x-11} ${y} L${x} ${y-11} L${x+11} ${y} L${x+8} ${y} L${x+8} ${y+10} L${x-8} ${y+10} L${x-8} ${y}Z" fill="${col}" stroke="#1d140b" stroke-width="2.5" stroke-linejoin="round"/><rect x="${x-3}" y="${y+3}" width="6" height="7" fill="#1d140b"/>`;
let lastLog = 0, toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }

function render() {
  $('lobby').hidden = true; $('game').hidden = false;
  const st = state, myTurn = st.turn === mySeat && st.winner < 0;
  // Phones get the map turned to portrait so pieces stay big enough to read and tap.
  const tall = innerWidth < 760, P = tall ? NODES.map(([x,y]) => [y, x]) : NODES;
  $('map').setAttribute('viewBox', tall ? '0 0 700 1000' : '0 0 1000 700');
  const targets = myTurn && mode === 'move' && moveFrom >= 0 ? reach(moveFrom, FACTIONS[st.players[mySeat].f].power === 'fly' ? 2 : 1) : new Set();
  let svg = DEFS + (tall ? `<g transform="matrix(0 1 1 0 0 0)">${SCENERY}</g>` : SCENERY);
  P.forEach(([x,y], c) => {
    const r = ruler(st,c), rc = r >= 0 ? FACTIONS[st.players[r].f].color : null;
    svg += `<g class="clearing" data-c="${c}">`;
    if (rc) svg += `<circle cx="${x}" cy="${y}" r="66" fill="${rc}" opacity=".75" filter="url(#glow)"/>`;
    svg += `<circle cx="${x}" cy="${y}" r="62" fill="url(#gClear)" stroke="${rc || '#6b5434'}" stroke-width="${rc ? 7 : 4}" filter="url(#sh)"/>
      <circle class="hov" cx="${x}" cy="${y}" r="62" fill="#fff3" stroke="#fff" stroke-width="3"/>`;
    if (st.last && st.last.includes(c)) svg += `<circle class="pulse" cx="${x}" cy="${y}" r="62" fill="none" stroke="#fff" stroke-width="5"/>`;
    if (c === moveFrom) svg += `<circle class="sel" cx="${x}" cy="${y}" r="72" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="14 10"/>`;
    if (targets.has(c)) svg += `<circle class="target" cx="${x}" cy="${y}" r="70" fill="none" stroke="#fffbe0" stroke-width="6"/>`;
    svg += `<circle cx="${x-46}" cy="${y-44}" r="15" fill="#3a2618" stroke="#c9a56a" stroke-width="2"/><text x="${x-46}" y="${y-38}" font-size="16" font-family="Cinzel,serif" font-weight="800" text-anchor="middle" fill="#f3e6c0">${c+1}</text>`;
    if (st.relics.includes(c)) svg += `<text x="${x+40}" y="${y-30}" font-size="30" text-anchor="middle" filter="url(#sh)">💎</text>`;
    const here = st.players.map((p,s) => s).filter(s => st.map[c].w[s] || st.map[c].b[s]);
    const slots = here.length === 1 ? [[0,6]] : [[-24,-12],[24,-12],[-24,30],[24,30]];
    here.forEach((s, i) => {
      const f = FACTIONS[st.players[s].f], [dx,dy] = slots[i], px = x+dx, py = y+dy, w = st.map[c].w[s];
      if (w) svg += `<g filter="url(#sh)"><circle cx="${px}" cy="${py}" r="20" fill="${f.color}" stroke="#fff" stroke-width="3"/>
        <text x="${px}" y="${py+7}" font-size="20" text-anchor="middle">${f.emoji}</text>
        <circle cx="${px+15}" cy="${py+14}" r="11" fill="#1d140b" stroke="#fff" stroke-width="2"/><text x="${px+15}" y="${py+19}" font-size="14" font-weight="bold" text-anchor="middle" fill="#fff">${w}</text></g>`;
      if (st.map[c].b[s]) svg += house(px-17, py-15, f.color);
    });
    svg += '</g>';
  });
  $('map').innerHTML = svg;
  window.Board3D?.update(st, targets);
  $('players').innerHTML = '<h3 style="margin:0 0 4px">Factions</h3>' + st.players.map((p,s) => { const f = FACTIONS[p.f];
    return `<div class="p ${s===st.turn && st.winner<0 ?'turn':''} ${p.gone?'gone':''}" style="--c:${f.color}; background:${f.color}1c">
      <div class="ava">${f.emoji}</div>
      <div><b>${esc(p.name)}</b>${s===mySeat?' <small>(you)</small>':''}${p.gone?' <small>— left</small>':''}<br><small>${f.name} · ${p.supply} in supply</small>
        <div class="bar"><i style="width:${Math.min(100, p.vp/WIN*100)}%"></i></div>
        ${p.relics ? `<small>💎 × ${p.relics}</small>` : ''}
        ${p.quests.map(q => `<div class="quest">🎯 ${QUESTS[q].text} <b>+${QUESTS[q].vp}</b></div>`).join('')}</div>
      <div class="vp">${p.vp}<small style="font-size:12px"> VP</small></div></div>`; }).join('');
  const S = SEASONS[st.season];
  $('season').innerHTML = `<b>Round ${st.round}: ${S.name}</b><br><small>${S.text}</small>`;
  const stuck = isHost && st.winner < 0 && st.turn !== 0 && !Object.values(seats).includes(st.turn);
  $('status').innerHTML = (stuck ? `<button id="skipBtn" style="float:right">Skip turn ⏭</button>` : '') + (st.winner >= 0 ? `🏆 ${esc(st.players[st.winner].name)} wins!`
    : myTurn ? `Your turn <span class="pips">${[...Array(actionsFor(st)).keys()].map(i => `<i class="${i < actionsFor(st) - st.actions ? 'used' : ''}"></i>`).join('')}</span>`
    : `Waiting for ${esc(st.players[st.turn].name)} ${FACTIONS[st.players[st.turn].f].emoji}…`);
  if (stuck) $('skipBtn').onclick = () => { st.log.push(`${st.players[st.turn].name} is away — turn skipped.`); nextTurn(st); broadcast(); };
  document.querySelectorAll('#acts button').forEach(b => { b.disabled = !myTurn; b.classList.toggle('on', b.dataset.m === mode); });
  $('endBtn').disabled = !myTurn;
  $('hint').textContent = !myTurn ? '' : mode === 'move' ? (moveFrom < 0 ? 'Tap the clearing to move from.' : 'Tap a glowing clearing to move there.')
    : mode ? 'Tap a clearing.' : 'Pick an action, then tap a clearing.';
  $('log').innerHTML = st.log.slice(-40).reverse().map(l => `<div>${esc(l)}</div>`).join('');
  if (st.log.length > lastLog && lastLog) toast(st.log[st.log.length-1]);
  lastLog = st.log.length;
  $('win').hidden = st.winner < 0;
  if (st.winner >= 0) { const w = st.players[st.winner], f = FACTIONS[w.f];
    $('win').innerHTML = `<div class="panel"><div class="trophy">🏆</div><h2 style="margin:6px 0">${esc(w.name)} wins!</h2>
      <p>The ${f.emoji} ${f.name} rules the forest with ${w.vp} VP.</p>
      ${isHost ? '<button class="big" id="againBtn">Play again</button>' : '<p class="hint">Waiting for the host to start a new game…</p>'}
      <button id="closeWin">View board</button></div>`;
    if (isHost) $('againBtn').onclick = () => { state = newGame(state.players.map(p => ({ name:p.name, f:p.f }))); lastLog = 0; broadcast(); };
    $('closeWin').onclick = () => $('win').hidden = true;
  }
}
