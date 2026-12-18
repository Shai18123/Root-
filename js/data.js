// Game content: factions, map, quests and seasons. Add new content here.
const FACTIONS = [
  { name:'Badger Hold',   color:'#9a5f2c', emoji:'🦡', power:'recruit2', desc:'Recruits 2 warriors at a time.' },
  { name:'Heron Court',   color:'#2f6fc9', emoji:'🐦', power:'fly',      desc:'Flies up to 2 clearings per move.' },
  { name:'Hedgehog Guard',color:'#c99a17', emoji:'🦔', power:'armor',    desc:'Takes 1 less hit when defending.' },
  { name:'Moth Swarm',    color:'#8b3fc9', emoji:'🦋', power:'trophies', desc:'Scores 1 VP per enemy piece removed.' },
  { name:'Otter Traders', color:'#139c8c', emoji:'🦦', power:'swift',    desc:'First move each turn is free.' },
  { name:'Fox Raiders',   color:'#e0612b', emoji:'🦊', power:'raid',     desc:'Deals +1 hit when attacking.' },
  { name:'Owl Watch',     color:'#56677a', emoji:'🦉', power:'vigil',    desc:'Scores +1 VP per camp each turn.' },
  { name:'Frog Mire',     color:'#5fae2e', emoji:'🐸', power:'spawn',    desc:'Recruits in any clearing it rules.' },
];
const NODES = [[120,110],[380,80],[640,100],[880,120],[180,330],[430,300],[650,330],[870,360],[120,580],[370,590],[620,590],[880,590]];
const EDGES = [[0,1],[1,2],[2,3],[0,4],[1,4],[1,5],[2,5],[2,6],[3,6],[3,7],[4,5],[5,6],[6,7],[4,8],[4,9],[5,9],[5,10],[6,10],[7,10],[7,11],[8,9],[9,10],[10,11]];
const HOMES = [0, 11, 3, 8];
const WIN = 25, ACTIONS = 3, SUPPLY = 20;
const RELICS = [1, 5, 6, 10]; // clearings 2, 6, 7, 11 start with a relic
const QUESTS = [
  { text:'Rule 2 corner clearings (1, 4, 9, 12)', vp:3, ok:(st,p) => [0,3,8,11].filter(c => ruler(st,c)===p).length >= 2 },
  { text:'Rule both center clearings (6 and 7)', vp:3, ok:(st,p) => ruler(st,5)===p && ruler(st,6)===p },
  { text:'Have 3 camps', vp:3, ok:(st,p) => st.map.filter(m => m.b[p]).length >= 3 },
  { text:'Have warriors in 5 clearings', vp:3, ok:(st,p) => st.map.filter(m => m.w[p] > 0).length >= 5 },
  { text:'Have 6 warriors in one clearing', vp:2, ok:(st,p) => st.map.some(m => m.w[p] >= 6) },
  { text:'Hold 2 relics', vp:3, ok:(st,p) => st.players[p].relics >= 2 },
  { text:'Rule 4 clearings', vp:3, ok:(st,p) => NODES.filter((_,c) => ruler(st,c)===p).length >= 4 },
  { text:'Remove 3 enemy pieces in one turn', vp:3, ok:(st,p) => st.turnKills >= 3 },
  { text:'Have 10 warriors on the map', vp:2, ok:(st,p) => st.map.reduce((n,m) => n + m.w[p], 0) >= 10 },
  { text:'Rule a clearing with an enemy camp', vp:3, ok:(st,p) => NODES.some((_,c) => ruler(st,c)===p && st.map[c].b.some((b,q) => b && q!==p)) },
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
