// Game content: factions, map, quests and seasons. Add new content here.
// Each faction: a passive trait (desc) and its own special action (special.id names a function in SPECIALS, rules.js).
const FACTIONS = [
  { name:'Badger Hold',   color:'#9a5f2c', emoji:'🦡', power:'recruit2', desc:'Recruits 2 warriors at a time.',
    special:{ id:'dig',     icon:'🕳️', name:'Dig',          text:'Dig a tunnel where you have warriors (max 3). Your warriors can move between any two of your tunnels as if they were next to each other.' } },
  { name:'Heron Court',   color:'#2f6fc9', emoji:'🐦', power:'fly',      desc:'Flies up to 2 clearings per move.',
    special:{ id:'dive',    icon:'🪶', name:'Dive',          text:'Once per turn, strike a clearing next to your warriors. Roll 0–3 hits, but no more than 2 and no more than your warriors next to it. No hits back.' } },
  { name:'Hedgehog Guard',color:'#c99a17', emoji:'🦔', power:'armor',    desc:'Spines: deals +1 hit when defending with warriors.',
    special:{ id:'fortify', icon:'🧱', name:'Fortify',       text:'Raise a wall in a clearing you rule (max 3). +1 VP each turn per walled clearing you rule with 3+ warriors. A wall blocks the first hit of the next attack there, then breaks.' } },
  { name:'Moth Swarm',    color:'#8b3fc9', emoji:'🦋', power:'trophies', desc:'Scores 1 VP per enemy warrior removed, 2 per camp.',
    special:{ id:'swarm',   icon:'🌀', name:'Swarm',         text:'Pull your warriors from every neighbouring clearing into the one you tap, leaving 1 behind in each. Then battle there for free.' } },
  { name:'Otter Traders', color:'#139c8c', emoji:'🦦', power:'swift',    desc:'First move each turn is free.',
    special:{ id:'post',    icon:'⚖️', name:'Trading Post',  text:'Open a post where you have warriors (max 3). At the end of your turn, +1 VP for each post where you have warriors and an enemy also has pieces.' } },
  { name:'Fox Raiders',   color:'#e0612b', emoji:'🦊', power:'raid',     desc:'Deals +1 hit when attacking.',
    special:{ id:'plunder', icon:'🔥', name:'Plunder',       text:'Burn an enemy camp where you have more warriors than its owner has there, and score 2 VP. No battle needed.' } },
  { name:'Owl Watch',     color:'#56677a', emoji:'🦉', power:'vigil',    desc:'Night Watch: +1 VP for each enemy warrior your watches catch.',
    special:{ id:'watch',   icon:'👁️', name:'Watch',         text:'Set a watch where you are or next to it (max 3; a 4th moves your oldest). Every time an enemy moves in, they lose 1 warrior. Watches stay.' } },
  { name:'Frog Mire',     color:'#5fae2e', emoji:'🐸', power:'spawn',    desc:'Recruits in any clearing it rules.',
    special:{ id:'eggs',    icon:'🥚', name:'Lay Eggs',      text:'Lay a nest in a clearing you rule (max 3). At the start of your next turn it hatches 2 warriors, if you still rule it.' } },
];
// Plain-language help for the shared actions, shown when an action is picked.
const ACTION_HELP = {
  recruit:'Recruit: add warriors from your supply to a clearing where you have a camp.',
  build:'Build: place a camp in a clearing you rule where you have 2+ warriors (max 5 camps). Camps let you recruit there and count as a piece for ruling.',
  move:'Move: send warriors along a path to the next clearing. Tap where they leave from, then where they go, then pick how many.',
  battle:'Battle: attack an enemy (you choose) in a clearing where you have warriors. You roll 1–3 hits, they roll 0–3 (never more than their warriors there). Hits remove warriors first, then the camp.',
};
// Board tokens that factions place with their special actions.
const TOKENS = { tunnel:'🕳️', wall:'🧱', post:'⚖️', watch:'👁️', egg:'🥚' };
const NODES = [[120,110],[380,80],[640,100],[880,120],[180,330],[430,300],[650,330],[870,360],[120,580],[370,590],[620,590],[880,590]];
const EDGES = [[0,1],[1,2],[2,3],[0,4],[1,4],[1,5],[2,5],[2,6],[3,6],[3,7],[4,5],[5,6],[6,7],[4,8],[4,9],[5,9],[5,10],[6,10],[7,10],[7,11],[8,9],[9,10],[10,11]];
const HOMES = [0, 11, 3, 8];
const WIN = 25, ACTIONS = 3, SUPPLY = 20, MAX_CAMPS = 5, HEADWIND = 18;
const RELICS = [1, 6, 9, 10]; // clearings 2, 7, 10, 11: one next to every home
const QUESTS = [
  { text:'Rule 2 corner clearings (1, 4, 9, 12)', vp:3, ok:(st,p) => [0,3,8,11].filter(c => ruler(st,c)===p).length >= 2 },
  { text:'Rule both center clearings (6 and 7)', vp:3, ok:(st,p) => ruler(st,5)===p && ruler(st,6)===p },
  { text:'Have 3 camps', vp:3, ok:(st,p) => st.map.filter(m => m.b[p]).length >= 3 },
  { text:'Have warriors in 5 clearings', vp:3, ok:(st,p) => st.map.filter(m => m.w[p] > 0).length >= 5 },
  { text:'Have 7 warriors in one clearing', vp:2, ok:(st,p) => st.map.some(m => m.w[p] >= 7) },
  { text:'Hold 2 relics', vp:3, ok:(st,p) => st.players[p].relics >= 2 },
  { text:'Rule 4 clearings', vp:3, ok:(st,p) => NODES.filter((_,c) => ruler(st,c)===p).length >= 4 },
  { text:'Remove 3 enemy pieces in one turn', vp:3, ok:(st,p) => st.turnKills >= 3 },
  { text:'Have 12 warriors on the map', vp:2, ok:(st,p) => st.map.reduce((n,m) => n + m.w[p], 0) >= 12 },
  { text:'Rule a clearing with an enemy camp', vp:3, ok:(st,p) => NODES.some((_,c) => ruler(st,c)===p && st.map[c].b.some((b,q) => b && q!==p)) },
];
const SEASONS = [
  { id:'calm',    name:'🌤️ Calm Days',    text:'No special rule.' },
  { id:'bloom',   name:'🌸 Spring Bloom', text:'Recruit adds 1 extra warrior.' },
  { id:'drums',   name:'🥁 War Drums',    text:'Attackers deal +1 hit.' },
  { id:'fog',     name:'🌫️ Thick Fog',    text:'Attackers deal 1 less hit.' },
  { id:'long',    name:'☀️ Long Days',    text:'4 actions per turn.' },
  { id:'frost',   name:'❄️ Frost',        text:'Only 2 actions per turn.' },
  { id:'harvest', name:'🍂 Harvest',      text:'+1 VP per camp at the end of your turn (max 3).' },
];
