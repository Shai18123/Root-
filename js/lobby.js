// Hosting, joining, rejoining and the faction picker.
const TOKEN = localStorage.getItem('thicket-token') || (() => { const t = crypto.randomUUID(); localStorage.setItem('thicket-token', t); return t; })();
let tokens = {}; // host only: token -> seat
let goal = WIN; // points to win, set by the host in the lobby
const saveHost = () => { try { localStorage.setItem('thicket-host', JSON.stringify({ code: roomCode, lobby, tokens, state, goal })); } catch {} };
const freeFaction = () => FACTIONS.findIndex((_, i) => !lobby.some(p => p.f === i));

async function host(code, saved) {
  code = typeof code === 'string' ? code : Math.random().toString(36).slice(2,7).toUpperCase();
  isHost = true; mySeat = 0; roomCode = code; lastStart = () => host(code);
  if (saved) ({ lobby, tokens, state } = saved), goal = saved.goal || WIN;
  if (!lobby.length) lobby = [{ name: myName(), f: 0 }];
  if (!await openRoom(code, onHostMsg)) return;
  room.onUserJoin(({ userId }) => msg.send({ t:'host' }, { target:userId }), { replay:true });
  room.onUserLeave(({ userId }) => {
    const seat = seats[userId]; if (seat === undefined) return;
    delete seats[userId];
    if (Object.values(seats).includes(seat)) return; // they already reconnected from a new connection
    if (!state) { // still in the lobby: free the seat and renumber everyone after it
      lobby.splice(seat, 1);
      for (const t in tokens) { if (tokens[t] === seat) delete tokens[t]; else if (tokens[t] > seat) tokens[t]--; }
      for (const u in seats) if (seats[u] > seat) { seats[u]--; msg.send({ t:'seat', seat:seats[u] }, { target:u }); }
      return showLobby();
    }
    state.log.push(`${state.players[seat].name} lost connection — they can rejoin with the same link.`);
    broadcast();
  });
  state ? broadcast() : showLobby();
}
function onHostMsg(m, user) {
  if (m.t === 'join') {
    const tok = String(m.token || '').slice(0, 64), name = String(m.name || 'Player').slice(0, 16);
    let seat = tokens[tok];
    if (seat === undefined) {
      if (state || lobby.length >= 4) return msg.send({ t:'err', msg:'That game is full or already started.' }, { target:user });
      seat = lobby.length; lobby.push({ name, f: freeFaction() }); if (tok) tokens[tok] = seat;
    } else if (state) state.log.push(`🔁 ${state.players[seat].name} is back!`);
    seats[user] = seat;
    msg.send({ t:'seat', seat }, { target:user });
    state ? broadcast() : showLobby();
  } else if (m.t === 'pick' && !state && seats[user] !== undefined) pickFaction(seats[user], m.f);
  else if (m.t === 'act' && state && seats[user] !== undefined) {
    const err = apply(state, seats[user], m.a || {});
    if (err) msg.send({ t:'err', msg:err }, { target:user }); else broadcast();
  }
}
function pickFaction(seat, f) {
  if (!Number.isInteger(f) || f < 0 || f >= FACTIONS.length || lobby.some((p, i) => i !== seat && p.f === f)) return;
  lobby[seat].f = f; showLobby();
}
function broadcast() {
  if (room) msg.send(state ? { t:'state', state } : { t:'lobby', lobby, goal });
  if (state) { saveHost(); render(); }
}
async function join() {
  const code = $('code').value.trim().toUpperCase(); if (!code) return toast('Enter the room code first.', 'err');
  lastStart = join; mySeat = -1; hostUser = null; roomCode = code;
  localStorage.setItem('thicket-last-room', code);
  $('lobbyInfo').innerHTML = `Looking for room <b>${esc(code)}</b>…`;
  if (!await openRoom(code, onGuestMsg)) return;
  room.onUserLeave(({ userId }) => { if (userId === hostUser) showErr('E5'); });
  joinTimer = setTimeout(() => mySeat < 0 && showErr('E3'), 25000);
}
function onGuestMsg(m, user) {
  if (m.t === 'host') { // the host greets everyone who arrives; answer only them
    if (mySeat < 0) { hostUser = user; msg.send({ t:'join', name: myName(), token: TOKEN }, { target:user }); }
    return;
  }
  if (user !== hostUser) return; // ignore anyone else pretending to be the host
  if (m.t === 'seat') { clearTimeout(joinTimer); mySeat = m.seat; retries = 0; }
  else if (m.t === 'lobby') { lobby = m.lobby; goal = m.goal || WIN; state = null; lastLog = 0; showLobby(); }
  else if (m.t === 'state') { state = m.state; render(); }
  else if (m.t === 'err') toast(m.msg, 'err');
}
function showLobby() {
  $('game').hidden = $('win').hidden = true; $('lobby').hidden = false;
  const link = location.origin + location.pathname + '?room=' + roomCode;
  const taken = f => lobby.findIndex(p => p.f === f);
  $('lobbyInfo').innerHTML = `${isHost ? '' : '<p>✅ <b>Connected!</b> Waiting for the host to start…</p>'}
    <p>Room code: <code>${esc(roomCode)}</code></p><p class="hint">Invite link:<br><a href="${esc(link)}">${esc(link)}</a></p>
    <p><b>Players (${lobby.length}/4):</b> ${lobby.map(p => `${FACTIONS[p.f].emoji} ${esc(p.name)}`).join(' · ')}</p>
    <p><b>🏆 Points to win:</b> ${isHost ? `<input id="goal" type="number" min="10" max="60" step="5" value="${goal}" style="width:76px"> <span class="hint">(10–60; 25 is a normal game)</span>` : `<b>${goal}</b>`}</p>
    <p><b>Pick your faction:</b></p>
    <div class="factions">${FACTIONS.map((f, i) => { const t = taken(i);
      return `<div class="fc ${t < 0 ? 'pick' : t === mySeat ? 'mine' : 'taken'}" data-f="${i}" style="--c:${f.color}"><div class="ava">${f.emoji}</div>
        <div><b>${f.name}</b>${t >= 0 ? ` — <i>${esc(lobby[t].name)}</i>` : ''}<br>${factionRules(f)}</div></div>`; }).join('')}</div>
    ${isHost ? `<div class="row"><button id="startBtn" class="big" ${lobby.length < 2 ? 'disabled' : ''}>Start game</button> <span class="hint">needs 2+ players</span></div>` : ''}`;
  document.querySelectorAll('#lobbyInfo .fc.pick').forEach(el => el.onclick = () => {
    const f = +el.dataset.f;
    isHost ? pickFaction(0, f) : msg.send({ t:'pick', f }, { target:hostUser });
  });
  if (isHost) {
    $('goal').onchange = e => { goal = Math.min(60, Math.max(10, Math.round(+e.target.value / 5) * 5 || WIN)); showLobby(); };
    $('startBtn').onclick = () => { state = newGame(lobby, goal); broadcast(); };
    if (room) msg.send({ t:'lobby', lobby, goal });
  }
}
// After a game: everyone goes back to the faction picker, keeping their seats.
function backToLobby() { state = null; lastLog = 0; lobby = lobby.map(p => ({ ...p })); saveHost(); showLobby(); }
function showResume() {
  const saved = JSON.parse(localStorage.getItem('thicket-host') || 'null'), last = localStorage.getItem('thicket-last-room');
  let html = '';
  if (saved && saved.state && saved.state.winner < 0) html += `<button class="big" id="resumeBtn">🔁 Resume your game (${esc(saved.code)})</button> `;
  if (last) html += `<button id="rejoinBtn">🔁 Rejoin room ${esc(last)}</button>`;
  if (!html) return;
  $('lobbyInfo').innerHTML = `<div class="row">${html}</div>`;
  if ($('resumeBtn')) $('resumeBtn').onclick = () => host(saved.code, saved);
  if ($('rejoinBtn')) $('rejoinBtn').onclick = () => { $('code').value = last; join(); };
}

function act(a) {
  if (isHost) { const err = apply(state, 0, a); if (err) toast(err, 'err'); else broadcast(); }
  else msg.send({ t:'act', a }, { target:hostUser });
}

