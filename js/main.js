// Wires the page's buttons and starts things up.
$('factionCards').innerHTML = FACTIONS.map(f => `<div class="fc" style="--c:${f.color}"><div class="ava">${f.emoji}</div><div><b>${f.name}</b><br>${factionRules(f)}</div></div>`).join('');

// Enemies in a clearing as dialog options: emoji, name and what they have there.
const enemyOpts = (st, c, ok = q => pieces(st, c, q) > 0) => st.players.map((p, q) => ({ p, q })).filter(({ q }) => q !== mySeat && ok(q)).map(({ p, q }) => {
  const f = FACTIONS[p.f]; return { value:q, color:f.color, label:`${f.emoji} ${esc(p.name)}`, sub:`${st.map[c].w[q]} warriors${st.map[c].b[q] ? ' + camp' : ''}` }; });
async function pickEnemy(st, c, title, ok) {
  const opts = enemyOpts(st, c, ok); if (opts.length < 2) return opts[0]?.value;
  return ask(title, opts);
}
async function clickClearing(c) {
  if (!mode || !state) return;
  const st = state, F = FACTIONS[st.players[mySeat].f];
  if (mode === 'move') {
    if (moveFrom < 0) { moveFrom = c; return render(); }
    const from = moveFrom, have = st.map[from].w[mySeat];
    if (c === from) { moveFrom = -1; return render(); }
    let n = have;
    if (have > 1) n = await ask(`🐾 Move from ${from + 1} to ${c + 1}: how many?`,
      [{ label:`All ${have}`, value:have, main:true }, ...[...Array(have - 1).keys()].map(i => ({ label:String(i + 1), value:i + 1 }))]);
    moveFrom = -1; if (n) act({ t:'move', c:from, to:c, n }); return render();
  }
  let def;
  if (mode === 'battle') def = await pickEnemy(st, c, `⚔️ Who do you attack in ${c + 1}?`);
  if (mode === 'special' && ['dive', 'swarm'].includes(F.special.id)) def = await pickEnemy(st, c, `${F.special.icon} Who do you strike in ${c + 1}?`);
  if (mode === 'special' && F.special.id === 'plunder') def = await pickEnemy(st, c, `🔥 Whose camp do you burn in ${c + 1}?`, q => st.map[c].b[q] && st.map[c].w[mySeat] > st.map[c].w[q]);
  if (def === null) return; // cancelled
  act(def === undefined ? { t:mode, c } : { t:mode, c, def });
}
$('map').addEventListener('click', e => { const g = e.target.closest('.clearing'); if (g) clickClearing(+g.dataset.c); });
document.querySelectorAll('#acts button').forEach(b => b.onclick = () => { mode = mode === b.dataset.m ? null : b.dataset.m; moveFrom = -1; render(); });
$('endBtn').onclick = () => { mode = null; moveFrom = -1; act({ t:'end' }); };
$('rulesBtn').onclick = () => { $('help').innerHTML = `<div class="panel"><button id="helpClose" style="float:right">✕</button><h2 style="margin-top:0">📖 How Thicket works</h2>
  ${document.querySelector('#lobby h3 ~ p') ? [...document.querySelectorAll('#lobby h3 ~ p')].map(p => p.outerHTML).join('') : ''}
  <h3>Actions</h3>${Object.values(ACTION_HELP).map(t => `<p>${t}</p>`).join('')}
  <h3>Factions</h3><div class="factions">${FACTIONS.map(f => `<div class="fc" style="--c:${f.color}"><div class="ava">${f.emoji}</div><div><b>${f.name}</b><br>${factionRules(f)}</div></div>`).join('')}</div></div>`;
  $('help').hidden = false; $('helpClose').onclick = () => $('help').hidden = true; };
$('help').onclick = e => { if (e.target.id === 'help') $('help').hidden = true; };
$('players').onclick = e => { const p = e.target.closest('.p'); if (!p) return; const s = +p.dataset.s; openCards.has(s) ? openCards.delete(s) : openCards.add(s); render(); };
$('hostBtn').onclick = host;
$('joinBtn').onclick = join;
addEventListener('resize', () => state && render());
showResume();
if (browserInfo().inApp) $('lobbyInfo').innerHTML += `<div class="panel" style="margin:10px 0;border-color:#a33;background:#fbe9e4">⚠️ <b>You opened this inside another app.</b> Connections often fail here: tap ⋯ and choose <b>Open in Chrome / Safari</b>.</div>`;
const qs = new URLSearchParams(location.search).get('room'); if (qs) $('code').value = qs;
