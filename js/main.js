// Wires the page's buttons and starts things up.
$('factionCards').innerHTML = FACTIONS.map(f => `<div class="fc" style="--c:${f.color}"><div class="ava">${f.emoji}</div><div><b>${f.name}</b><br><small>${f.desc}</small></div></div>`).join('');

function clickClearing(c) {
  if (!mode || !state) return;
  if (mode !== 'move') return act({ t:mode, c });
  if (moveFrom < 0) { moveFrom = c; $('amt').value = state.map[c].w[mySeat] || 1; return render(); }
  const from = moveFrom; moveFrom = -1; act({ t:'move', c:from, to:c, n: +$('amt').value }); render();
}
$('map').addEventListener('click', e => { const g = e.target.closest('.clearing'); if (g) clickClearing(+g.dataset.c); });
document.querySelectorAll('#acts button').forEach(b => b.onclick = () => { mode = mode === b.dataset.m ? null : b.dataset.m; moveFrom = -1; render(); });
$('endBtn').onclick = () => { mode = null; moveFrom = -1; act({ t:'end' }); };
$('hostBtn').onclick = host;
$('joinBtn').onclick = join;
addEventListener('resize', () => state && render());
showResume();
if (browserInfo().inApp) $('lobbyInfo').innerHTML += `<div class="panel" style="margin:10px 0;border-color:#a33;background:#fbe9e4">⚠️ <b>You opened this inside another app.</b> Connections often fail here: tap ⋯ and choose <b>Open in Chrome / Safari</b>.</div>`;
const qs = new URLSearchParams(location.search).get('room'); if (qs) $('code').value = qs;
