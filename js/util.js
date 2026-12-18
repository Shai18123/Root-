// Shared page state and small helpers.
let room, msg, isHost=false, seats={}, hostUser=null, mySeat=-1, lobby=[], state=null, mode=null, moveFrom=-1;
let roomCode, lastStart, retries=0, joinTimer;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const myName = () => ($('name').value.trim() || 'Player').slice(0,16);
