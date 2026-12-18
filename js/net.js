// Connection layer (Trystero): players find each other through public relays, then talk browser-to-browser.
const APP_ID = 'shai18123/thicket';
const HELP = `<ul style="margin:6px 0 0 18px;padding:0">
  <li>Open the link in <b>Chrome or Safari</b>, not inside WhatsApp / Instagram / Discord.</li>
  <li>Turn off <b>ad blockers, VPN</b> or browser “shields” for this page.</li>
  <li>Switch network: <b>Wi-Fi ↔ mobile data</b>.</li>
  <li>Make sure the host still has the game open and the code is right.</li></ul>`;
const TRYSTERO = 'https://esm.run/trystero@0.27.0';
// Error codes players can read out when reporting a problem:
// E1 connection code didn't load · E2 no relay reachable · E3 nobody answered in the room
// E4 found the player but direct link blocked · E5 lost the host
const ERRS = { E1:'The game could not load its connection code.', E2:'Your browser could not reach any matchmaking relay.',
  E3:'Nobody answered in this room.', E4:'Found the other player, but your networks blocked a direct link.', E5:'Lost connection to the host.' };
function browserInfo() {
  const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Other';
  const br = /SamsungBrowser/.test(ua) ? 'Samsung' : /OPR|Opera/.test(ua) ? 'Opera' : /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other';
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Discord|Snapchat|TikTok|musical_ly|Line\/|; wv\)/i.test(ua);
  return { os, br, inApp };
}
async function diag() {
  let open = 0, total = 0;
  try { const { getRelaySockets } = await import(TRYSTERO); const ws = Object.values(getRelaySockets()); total = ws.length; open = ws.filter(w => w.readyState === 1).length; } catch {}
  const b = browserInfo();
  return `relays ${open}/${total} · ${b.os} ${b.br}${b.inApp ? ' · IN-APP' : ''}${navigator.onLine ? '' : ' · OFFLINE'}`;
}
async function showErr(code) {
  const d = await diag(), full = `${code} · ${d}`;
  console.warn('Thicket connection error', full);
  if (state) {
    toast(`⚠️ ${ERRS[code]} (${full})${isHost ? '' : ' — reconnecting…'}`);
    // Mid-game guests keep knocking until the host is back.
    if (!isHost) setTimeout(() => { $('code').value = roomCode; leaveRoom().then(join); }, 5000);
    return;
  }
  $('lobbyInfo').innerHTML = `<div class="panel" style="margin:10px 0;border-color:#a33;background:#fbe9e4">
    <b>⚠️ Can't connect.</b> ${esc(ERRS[code])}
    <p style="margin:8px 0">Send this to whoever is helping you:<br><code style="font:600 15px ui-monospace,Consolas,monospace;letter-spacing:0;user-select:all">${esc(full)}</code></p>${HELP}
    <div class="row"><button class="big" id="retryBtn">Try again</button></div></div>`;
  $('retryBtn').onclick = () => { retries = 0; leaveRoom().then(lastStart); };
}
async function leaveRoom() { clearTimeout(joinTimer); if (room) { const r = room; room = null; try { await r.leave(); } catch {} } }
async function openRoom(code, onMsg) {
  let joinRoom;
  try { ({ joinRoom } = await import(TRYSTERO)); }
  catch { showErr('E1'); return false; }
  room = joinRoom({ appId: APP_ID, identity: 'none' }, code);
  msg = room.makeAction('msg');
  msg.onMessage((data, ctx) => data && typeof data === 'object' && onMsg(data, ctx.userId));
  room.onError(async e => {
    if (e.code === 'relay-failed') {
      // Every relay failed: retry a few times on our own before asking the player to change something.
      if (retries++ < 3) { $('lobbyInfo').innerHTML = `Connection trouble, retrying (${retries}/3)…`; await leaveRoom(); setTimeout(lastStart, 2000); }
      else showErr('E2');
    } else if (e.code === 'peer-connect-failed') showErr('E4');
  });
  return true;
}

// Each browser keeps a secret token, so a player who reloads or loses signal gets their old seat back.
