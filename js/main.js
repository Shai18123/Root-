// Wires the page's buttons and starts things up.
$('factionCards').innerHTML = FACTIONS.map(f => `<div class="fc" style="--c:${f.color}"><div class="ava">${f.emoji}</div><div><b>${f.name}</b><br><small>${f.desc}</small></div></div>`).join('');

$('map').addEventListener('click', e => {
  const g = e.target.closest('.clearing'); if (!g || !mode || !state) return;
  const c = +g.dataset.c;
  if (mode !== 'move') return act({ t:mode, c });
  if (moveFrom < 0) { moveFrom = c; $('amt').value = state.map[c].w[mySeat] || 1; return render(); }
  const from = moveFrom; moveFrom = -1; act({ t:'move', c:from, to:c, n: +$('amt').value }); render();
});
document.querySelectorAll('#acts button').forEach(b => b.onclick = () => { mode = mode === b.dataset.m ? null : b.dataset.m; moveFrom = -1; render(); });
$('endBtn').onclick = () => { mode = null; moveFrom = -1; act({ t:'end' }); };
$('hostBtn').onclick = host;
$('joinBtn').onclick = join;
addEventListener('resize', () => state && render());
$('bgmap').innerHTML = DEFS + scenery(false); // lobby backdrop; removed when the game starts
showResume();
if (browserInfo().inApp) $('lobbyInfo').innerHTML += `<div class="panel err">⚠️ <b>You opened this inside another app.</b> Connections often fail here: tap ⋯ and choose <b>Open in Chrome / Safari</b>.</div>`;
const qs = new URLSearchParams(location.search).get('room'); if (qs) $('code').value = qs;
