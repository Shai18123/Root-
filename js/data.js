// Game content: factions, map, quests and seasons. Add new content here.
const FACTIONS = [
  { name:'Badger Hold',   color:'#9a5f2c', emoji:'🦡', power:'recruit2', desc:'Recruits 2 warriors at a time.' },
  { name:'Heron Court',   color:'#2f6fc9', emoji:'🐦', power:'fly',      desc:'Flies up to 2 tiles per move.' },
  { name:'Hedgehog Guard',color:'#c99a17', emoji:'🦔', power:'armor',    desc:'Takes 1 less hit when defending.' },
  { name:'Moth Swarm',    color:'#8b3fc9', emoji:'🦋', power:'trophies', desc:'Scores 1 VP per enemy piece removed.' },
  { name:'Otter Traders', color:'#139c8c', emoji:'🦦', power:'swift',    desc:'First move each turn is free.' },
  { name:'Fox Raiders',   color:'#e0612b', emoji:'🦊', power:'raid',     desc:'Deals +1 hit when attacking.' },
  { name:'Owl Watch',     color:'#56677a', emoji:'🦉', power:'vigil',    desc:'Scores +1 VP per camp each turn.' },
  { name:'Frog Mire',     color:'#5fae2e', emoji:'🐸', power:'spawn',    desc:'Recruits on any tile it rules.' },
];
// Hex board: 12 playable tiles (numbered 1–12 row by row, 4 per row) inside a ring of wild, unplayable tiles.
// Rules only use NODES (tile count) and EDGES (neighbours); the board also draws TILES.
const HEX_R = 86, HEX_W = Math.sqrt(3) * HEX_R;
const TERRAIN = ['forest','field','hills','deepwood', 'marsh','field','forest','hills', 'field','hills','marsh','forest'];
const WILD = ['water','mountain','water','deepwood','mountain','water','deepwood','water'];
const NODES = [], TILES = [];
for (let row = -1; row <= 3; row++) for (let col = -1; col <= 4; col++) {
  const x = 239.4 + HEX_W * (col + (row & 1 ? 0.5 : 0)), y = 221 + 1.5 * HEX_R * row;
  const play = row >= 0 && row <= 2 && col >= 0 && col <= 3, c = play ? row * 4 + col : -1;
  if (play) NODES[c] = [x, y];
  TILES.push({ x, y, c, terrain: play ? TERRAIN[c] : WILD[(row * 5 + col * 3 + 9) % WILD.length] });
}
const EDGES = [];
for (let a = 0; a < NODES.length; a++) for (let b = a + 1; b < NODES.length; b++)
  if (Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]) < HEX_W * 1.1) EDGES.push([a, b]);
const HOMES = [0, 11, 3, 8];
const WIN = 25, ACTIONS = 3, SUPPLY = 20;
const RELICS = [1, 5, 6, 10]; // tiles 2, 6, 7, 11 start with a relic
const QUESTS = [
  { text:'Rule 2 corner tiles (1, 4, 9, 12)', vp:3, ok:(st,p) => [0,3,8,11].filter(c => ruler(st,c)===p).length >= 2 },
  { text:'Rule both center tiles (6 and 7)', vp:3, ok:(st,p) => ruler(st,5)===p && ruler(st,6)===p },
  { text:'Have 3 camps', vp:3, ok:(st,p) => st.map.filter(m => m.b[p]).length >= 3 },
  { text:'Have warriors on 5 tiles', vp:3, ok:(st,p) => st.map.filter(m => m.w[p] > 0).length >= 5 },
  { text:'Have 6 warriors on one tile', vp:2, ok:(st,p) => st.map.some(m => m.w[p] >= 6) },
  { text:'Hold 2 relics', vp:3, ok:(st,p) => st.players[p].relics >= 2 },
  { text:'Rule 4 tiles', vp:3, ok:(st,p) => NODES.filter((_,c) => ruler(st,c)===p).length >= 4 },
  { text:'Remove 3 enemy pieces in one turn', vp:3, ok:(st,p) => st.turnKills >= 3 },
  { text:'Have 10 warriors on the map', vp:2, ok:(st,p) => st.map.reduce((n,m) => n + m.w[p], 0) >= 10 },
  { text:'Rule a tile with an enemy camp', vp:3, ok:(st,p) => NODES.some((_,c) => ruler(st,c)===p && st.map[c].b.some((b,q) => b && q!==p)) },
];
const SEASONS = [
  { id:'calm',    name:'🌤️ Calm Days',    text:'No special rule.' },
  { id:'bloom',   name:'🌸 Spring Bloom', text:'Recruit adds 1 extra warrior.' },
  { id:'drums',   name:'🥁 War Drums',    text:'Attackers deal +1 hit.' },
  { id:'fog',     name:'🌫️ Thick Fog',    text:'Attackers deal 1 less hit.' },
  { id:'long',    name:'☀️ Long Days',    text:'4 actions per turn.' },
  { id:'frost',   name:'❄️ Frost',        text:'Only 2 actions per turn.' },
  { id:'harvest', name:'🍂 Harvest',      text:'+1 VP per camp at the end of your turn.' },
];
