// Connection layer (Trystero): players find each other through public relays, then talk browser-to-browser.
const APP_ID = 'shai18123/thicket';
const HELP = `<ul style="margin:6px 0 0 18px;padding:0">
  <li>Open the link in <b>Chrome or Safari</b>, not inside WhatsApp / Instagram / Discord.</li>
  <li>Turn off <b>ad blockers, VPN</b> or browser “shields” for this page.</li>
  <li>Switch network: <b>Wi-Fi ↔ mobile data</b>.</li>
  <li>Make sure the host still has the game open and the code is right.</li></ul>`;
// Messages travel through public MQTT relay servers (several at once, so one going down doesn't matter).
// No direct browser-to-browser link is needed, so strict home, school or mobile networks work too.
const MQTT = 'https://esm.run/mqtt@5.10.4';
// shiftr.io runs on port 443 like normal websites, so even strict networks reach it.
const BROKERS = [
  { tag:'S', url:'wss://public.cloud.shiftr.io', username:'public', password:'public' },
  { tag:'E', url:'wss://broker.emqx.io:8084/mqtt' },
  { tag:'H', url:'wss://broker.hivemq.com:8884/mqtt' },
];
// Bump when the message format changes, so mismatched copies tell the player to reload.
const NET_VERSION = 3;
const selfId = Math.random().toString(36).slice(2, 12);
let clients = [];
// Error codes players can read out when reporting a problem:
// E1 connection code didn't load · E2 no relay reachable · E3 nobody answered in the room
// E5 lost the host (E4, a blocked direct link, no longer happens: messages go through relays)
const ERRS = { E1:'The game could not load its connection code.', E2:'Your browser could not reach any matchmaking relay.',
  E3:'Nobody answered in this room.', E5:'Lost connection to the host.' };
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
  total = clients.length; open = clients.filter(c => c.connected).length;
  const tags = BROKERS.filter((_, i) => clients[i]?.connected).map(b => b.tag).join('') || '-';
  const b = browserInfo();
  return `v${NET_VERSION} · relays ${open}/${total} ${tags} · ${b.os} ${b.br}${b.inApp ? ' · IN-APP' : ''}${navigator.onLine ? '' : ' · OFFLINE'}`;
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
// A small room over MQTT with the same shape the lobby code uses:
// onUserJoin / onUserLeave / onError / leave, and an action with send(data, {target}) / onMessage.
function relayRoom(mqtt, code) {
  const base = `${APP_ID}/v2/${code}`, seen = new Set(), last = new Map(), on = { join:[], leave:[], err:[], msg:null };
  const gone = id => { if (last.delete(id)) on.leave.forEach(f => f({ userId:id })); };
  const pub = (to, body) => { const pkt = JSON.stringify({ id: Math.random().toString(36).slice(2), from: selfId, v: NET_VERSION, ...body });
    clients.forEach(c => c.connected && c.publish(to ? `${base}/to/${to}` : `${base}/all`, pkt)); };
  clients = BROKERS.map(({ url, username, password }) => mqtt.connect(url, { keepalive:20, reconnectPeriod:3000, connectTimeout:8000, clean:true, username, password }));
  clients.forEach(c => {
    c.on('connect', () => c.subscribe([`${base}/all`, `${base}/to/${selfId}`], () => pub(null, { hello:true })));
    c.on('error', () => {});
    c.on('message', (_, buf) => {
      let m; try { m = JSON.parse(buf); } catch { return; }
      if (!m || typeof m !== 'object' || m.from === selfId || typeof m.from !== 'string' || seen.has(m.id)) return;
      seen.add(m.id);
      if (m.v !== NET_VERSION) { if (!state) $('lobbyInfo').innerHTML = `<div class="panel" style="margin:10px 0;border-color:#a33;background:#fbe9e4">⚠️ <b>You and the other player have different versions of the game.</b> Both of you: reload the page (pull down / Ctrl+F5) and try again.</div>`; return; }
      if (m.bye) return gone(m.from);
      const fresh = !last.has(m.from); last.set(m.from, Date.now());
      if (fresh) { on.join.forEach(f => f({ userId:m.from })); if (m.hello) pub(m.from, { here:true }); }
      if ('d' in m) on.msg?.(m.d, { userId:m.from });
    });
  });
  // Presence: everyone pings every 5 s; a player silent for 20 s has left.
  const beat = setInterval(() => { pub(null, { ping:true }); for (const [id, t] of last) if (Date.now() - t > 20000) gone(id); }, 5000);
  const check = setTimeout(() => { if (!clients.some(c => c.connected)) on.err.forEach(f => f({ code:'relay-failed' })); }, 10000);
  return {
    onUserJoin(f, o) { on.join.push(f); if (o?.replay) for (const id of last.keys()) f({ userId:id }); },
    onUserLeave(f) { on.leave.push(f); },
    onError(f) { on.err.push(f); },
    makeAction() { return { send: (d, o) => pub(o?.target, { d }), onMessage: f => { on.msg = f; } }; },
    async leave() { pub(null, { bye:true }); clearInterval(beat); clearTimeout(check); const cs = clients; clients = []; setTimeout(() => cs.forEach(c => c.end(true)), 300); },
  };
}
async function openRoom(code, onMsg) {
  let mqtt;
  try { mqtt = (await import(MQTT)).default; }
  catch { showErr('E1'); return false; }
  room = relayRoom(mqtt, code);
  msg = room.makeAction('msg');
  msg.onMessage((data, ctx) => data && typeof data === 'object' && onMsg(data, ctx.userId));
  room.onError(async e => {
    // Every relay failed: retry a few times on our own before asking the player to change something.
    if (retries++ < 3) { $('lobbyInfo').innerHTML = `Connection trouble, retrying (${retries}/3)…`; await leaveRoom(); setTimeout(lastStart, 2000); }
    else showErr('E2');
  });
  return true;
}

// Each browser keeps a secret token, so a player who reloads or loses signal gets their old seat back.
