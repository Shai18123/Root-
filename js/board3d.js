// 3D tabletop board (Three.js). Draws the same game state as the SVG board in board.js,
// which stays as the fallback when WebGL or the 3D library is unavailable.
// Scenery models: Kenney Nature Kit (CC0). Figures and camps: our own Blender models (tools/models.py).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---------- Coordinates: the SVG map is 1000×700; the 3D board is 20×14 units ----------
const S = 1 / 50;
const toWorld = (x, y) => new THREE.Vector3((x - 500) * S, 0, (y - 350) * S);
const RIVER = 'M-30 445 C 120 400, 230 500, 360 455 S 560 370, 700 440 S 900 470, 1040 400';
const CLEAR_R = 1.3;

// Deterministic randomness so every player sees the same forest.
let seed = 12345;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const segDist = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
const nearNode = (x, y) => Math.min(...NODES.map(([nx, ny]) => Math.hypot(x - nx, y - ny)));
const nearPath = (x, y) => Math.min(...EDGES.map(([a, b]) => segDist(x, y, NODES[a], NODES[b])));

// ---------- Painted board texture (drawn once on a canvas) ----------
function paintBoard() {
  const PX = 2, M = 15, cw = (1000 + 2 * M) * PX, ch = (700 + 2 * M) * PX;
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d');
  g.setTransform(PX, 0, 0, PX, M * PX, M * PX); // draw in SVG units
  const grd = g.createRadialGradient(500, 330, 80, 500, 350, 700);
  grd.addColorStop(0, '#6f8f45'); grd.addColorStop(1, '#2f4a24');
  g.fillStyle = grd; g.fillRect(-M, -M, 1000 + 2 * M, 700 + 2 * M);
  // Brush dabs: lighter meadow near clearings, darker undergrowth deep in the forest.
  const meadow = ['#8aa65a', '#9cb562', '#7d9a4c', '#a8b86a', '#6f8c43'], wood = ['#2c4421', '#34502a', '#243a1c', '#3d5a2c', '#4a6631'];
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * 1030 - 15, y = rnd() * 730 - 15, d = nearNode(x, y), open = d < 120 || nearPath(x, y) < 30;
    const pal = open ? meadow : wood;
    g.globalAlpha = .08 + rnd() * .14; g.fillStyle = pal[Math.floor(rnd() * pal.length)];
    g.beginPath(); g.ellipse(x, y, 4 + rnd() * 16, 2 + rnd() * 7, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
  }
  // Dirt paths between clearings.
  g.globalAlpha = 1; g.lineCap = 'round';
  for (const [a, b] of EDGES) {
    const [ax, ay] = NODES[a], [bx, by] = NODES[b];
    for (const [w, c, al] of [[30, '#4a3720', .55], [22, '#8a6a3e', .9], [12, '#b8955e', .6]]) {
      g.globalAlpha = al; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    for (let k = 0; k < 18; k++) { const t = rnd(); g.globalAlpha = .5; g.fillStyle = rnd() < .5 ? '#6b5434' : '#d2b27a';
      g.beginPath(); g.arc(ax + (bx - ax) * t + (rnd() - .5) * 14, ay + (by - ay) * t + (rnd() - .5) * 14, 1 + rnd() * 2, 0, 7); g.fill(); }
  }
  // River banks (the water itself is a separate shiny mesh).
  const river = new Path2D(RIVER);
  for (const [w, c, al] of [[54, '#3b2f1d', .6], [42, '#6e6a4a', .9], [34, '#1f4a63', 1]]) { g.globalAlpha = al; g.strokeStyle = c; g.lineWidth = w; g.stroke(river); }
  // Clearings: sunlit meadow halos.
  g.globalAlpha = 1;
  for (const [x, y] of NODES) { const r = g.createRadialGradient(x, y, 40, x, y, 95); r.addColorStop(0, '#b9c77acc'); r.addColorStop(1, '#b9c77a00'); g.fillStyle = r; g.beginPath(); g.arc(x, y, 95, 0, 7); g.fill(); }
  // Fine grain.
  for (let i = 0; i < 25000; i++) { g.globalAlpha = .06; g.fillStyle = rnd() < .5 ? '#000' : '#fff'; g.fillRect(rnd() * 1030 - 15, rnd() * 730 - 15, 1, 1); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
function paintClearing() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  const r = g.createRadialGradient(128, 118, 10, 128, 128, 128); r.addColorStop(0, '#d9cf97'); r.addColorStop(.7, '#b9ab6c'); r.addColorStop(1, '#8a7a48');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { g.globalAlpha = .12 + rnd() * .15; g.fillStyle = ['#a6b56a', '#8c9d55', '#c9be82', '#e2d9a6'][i % 4];
    g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 2 + rnd() * 6, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.globalAlpha = .9; g.fillStyle = ['#f4f1e6', '#e9c74e', '#c98bd6'][i % 3]; g.beginPath(); g.arc(30 + rnd() * 196, 30 + rnd() * 196, 2, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function woodTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#3a2516'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { g.globalAlpha = .08 + rnd() * .12; g.strokeStyle = rnd() < .5 ? '#5a3a22' : '#1f130a'; g.lineWidth = 1 + rnd() * 4;
    const y = rnd() * 512; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (rnd() - .5) * 30, 340, y + (rnd() - .5) * 30, 512, y + (rnd() - .5) * 20); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; return tex;
}
function label(text, bg = '#16110b', fg = '#ffffff', ring = '#d6b25e') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = bg; g.strokeStyle = ring; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.stroke();
  g.fillStyle = fg; g.font = 'bold 64px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 70);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false })); sp.renderOrder = 10; return sp;
}

// ---------- Faction figures and camps: Blender models from tools/models.py ----------
const ANIMAL = { recruit2: 'badger', fly: 'heron', armor: 'hedgehog', trophies: 'moth', swift: 'otter', raid: 'fox', vigil: 'owl', spawn: 'frog' };
const TEAM_CAMPS = {};
// Parts made with the material "Team" take the faction's colour.
function recolor(obj, color) { obj.traverse(m => { if (m.isMesh && m.material.name === 'Team') { m.material = m.material.clone(); m.material.color.set(color); } }); return obj; }
const figure = fi => models['fig_' + ANIMAL[FACTIONS[fi].power]].clone();
const camp = fi => (TEAM_CAMPS[fi] ??= recolor(models.camp_tower.clone(), FACTIONS[fi].color)).clone();

// ---------- Scene ----------
let renderer, scene, camera, controls, host, world, dyn, waterTex;
const hits = [], models = {}, tickers = [], clock = new THREE.Clock();
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let hoverC = -1, downAt = null;

// Scales a model so its largest side is `h` units.
function fit(obj, h) { const v = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()), s = h / Math.max(.001, v.x, v.y, v.z); obj.scale.setScalar(s); return obj; }
function place(name, x, y, h, rot = rnd() * Math.PI * 2) {
  const o = fit(models[name].clone(), h), p = toWorld(x, y); o.position.copy(p); o.rotation.y = rot;
  world.add(o); return o;
}

function buildStatic() {
  // Table and board slab with a wooden frame.
  const wood = woodTexture(); wood.repeat.set(4, 4);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: wood, roughness: .8 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -.62; table.receiveShadow = true; scene.add(table);
  const top = new THREE.MeshStandardMaterial({ map: paintBoard(), roughness: .92 }), side = new THREE.MeshStandardMaterial({ color: '#2a1a0e', roughness: .7 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(20.6, .5, 14.6), [side, side, top, side, side, side]);
  slab.position.y = -.25; slab.receiveShadow = true; world.add(slab);
  const frameMat = new THREE.MeshStandardMaterial({ map: wood, color: '#8a5a32', roughness: .55 });
  for (const [w, d, x, z] of [[21.6, .5, 0, -7.55], [21.6, .5, 0, 7.55], [.5, 15.6, -10.55, 0], [.5, 15.6, 10.55, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, .75, d), frameMat); b.position.set(x, -.12, z); b.castShadow = b.receiveShadow = true; world.add(b);
  }
  // Water: a shiny ribbon along the river, with drifting ripples.
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', RIVER);
  const len = path.getTotalLength(), pos = [], uv = [], idx = [];
  for (let i = 0, n = Math.ceil(len / 8); i <= n; i++) {
    const L = Math.min(len, i * 8), p = path.getPointAtLength(L), q = path.getPointAtLength(Math.min(len, L + 1)), r0 = path.getPointAtLength(Math.max(0, L - 1));
    let nx = -(q.y - r0.y), ny = q.x - r0.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    for (const s of [-1, 1]) { const w = toWorld(p.x + nx * 16 * s, p.y + ny * 16 * s); pos.push(w.x, .015, w.z); uv.push(L / 60, s < 0 ? 0 : 1); }
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#2b6f94'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 60; i++) { g.globalAlpha = .25 + rnd() * .3; g.strokeStyle = '#bfe6f5'; g.lineWidth = 1 + rnd() * 1.5; const x = rnd() * 256, y = 6 + rnd() * 52; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 24, y); g.stroke(); }
  waterTex = new THREE.CanvasTexture(cv); waterTex.colorSpace = THREE.SRGBColorSpace; waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: waterTex, roughness: .08, metalness: .25, transparent: true, opacity: .92 }));
  water.receiveShadow = true; world.add(water);
  // Clearings: raised meadow discs with a stone rim, a number plaque, and an invisible hit area.
  const ctex = paintClearing(), stone = new THREE.MeshStandardMaterial({ color: '#8d877c', roughness: .85 });
  NODES.forEach(([x, y], c) => {
    const p = toWorld(x, y);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(CLEAR_R, CLEAR_R + .06, .16, 48), [new THREE.MeshStandardMaterial({ color: '#6d5a36', roughness: .9 }), new THREE.MeshStandardMaterial({ map: ctex, roughness: .95 }), stone]);
    disc.position.set(p.x, .08, p.z); disc.receiveShadow = true; disc.castShadow = true; disc.userData.c = c; world.add(disc); hits.push(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(CLEAR_R, .07, 8, 48), stone); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, .16, p.z); rim.castShadow = true; world.add(rim);
    const n = label(String(c + 1)); n.scale.setScalar(.55); n.position.set(p.x - 1.05, .55, p.z - .95); world.add(n);
  });
  // Forest, rocks and details, kept off the clearings and paths.
  const trees = ['tree_pineTallA_detailed', 'tree_pineTallB_detailed', 'tree_pineRoundB', 'tree_pineDefaultA', 'tree_oak', 'tree_default', 'tree_fat', 'tree_detailed', 'tree_oak_dark', 'tree_default_dark'];
  const spots = [];
  for (let k = 0; k < 4000 && spots.length < 170; k++) {
    const x = rnd() * 1000, y = rnd() * 700, r = 16 + rnd() * 14;
    if (nearNode(x, y) < 78 + r || nearPath(x, y) < 14 + r) continue;
    if (spots.some(s => Math.hypot(x - s[0], y - s[1]) < (r + s[2]) * .75)) continue;
    spots.push([x, y, r]);
  }
  const rv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); rv.innerHTML = `<path d="${RIVER}" stroke-width="40" stroke="#000" fill="none"/>`; document.body.appendChild(rv);
  const rpath = rv.firstChild;
  for (const [x, y, r] of spots) {
    if (rpath.isPointInStroke && rpath.isPointInStroke(Object.assign(rv.createSVGPoint(), { x, y }))) { if (rnd() < .5) place('lily_large', x, y, .12); continue; }
    const t = rnd();
    if (t < .82) place(trees[Math.floor(rnd() * trees.length)], x, y, r / 19 + rnd() * .35);
    else if (t < .9) place(['rock_largeA', 'rock_largeC', 'stone_tallB'][Math.floor(rnd() * 3)], x, y, .35 + rnd() * .3);
    else place(['plant_bushDetailed', 'plant_bushLarge', 'log', 'stump_roundDetailed'][Math.floor(rnd() * 4)], x, y, .35 + rnd() * .25);
  }
  rv.remove();
  // Small life around the clearing edges.
  NODES.forEach(([x, y]) => {
    for (let k = 0; k < 5; k++) { const a = rnd() * Math.PI * 2, d = 72 + rnd() * 14;
      place(['flower_purpleA', 'flower_yellowB', 'flower_redA', 'mushroom_redGroup', 'mushroom_tanGroup', 'grass_large', 'plant_bushSmall', 'rock_smallC'][Math.floor(rnd() * 8)], x + Math.cos(a) * d, y + Math.sin(a) * d, .22 + rnd() * .2); }
  });
}

// ---------- Per-update layer: ownership glow, pieces, relics, highlights ----------
// Geometries are cached; per-render materials are marked tmp and freed when the layer is rebuilt.
const RINGS = {}, ringGeo = (a, b) => RINGS[a + ',' + b] ??= new THREE.RingGeometry(a, b, 64);
const GEM = new THREE.OctahedronGeometry(.22);
const tmp = m => (m.userData.tmp = true, m);
function glowRing(p, color, inner, outer, opacity, y = .18) {
  const m = new THREE.Mesh(ringGeo(inner, outer), tmp(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
  m.rotation.x = -Math.PI / 2; m.position.set(p.x, y, p.z); dyn.add(m); return m;
}
const LABELS = {}, TOKEN_SPRITES = {};
// A faction token (tunnel, wall, post, watch, egg) as a small badge in the owner's colour.
function tokenBadge(k, color) { const key = k + color; if (!TOKEN_SPRITES[key]) TOKEN_SPRITES[key] = label(TOKENS[k], color, '#fff', '#ffffff'); return TOKEN_SPRITES[key].clone(); }
function countLabel(n) { if (!LABELS[n]) LABELS[n] = label(String(n), '#111', '#fff', '#ffffff'); return LABELS[n].clone(); }

function update(st, targets) {
  if (dyn) { world.remove(dyn); tickers.length = 0; dyn.traverse(o => o.material?.userData.tmp && o.material.dispose()); }
  dyn = new THREE.Group(); world.add(dyn);
  if (st.fx && st.fx.id !== lastFx) { if (lastFx >= 0 && st.fx.id > lastFx) try { play(st); } catch (err) { console.warn('animation skipped', err); } lastFx = st.fx.id; }
  NODES.forEach(([x, y], c) => {
    const p = toWorld(x, y), r = ruler(st, c);
    if (r >= 0) { const col = FACTIONS[st.players[r].f].color; glowRing(p, col, CLEAR_R + .02, CLEAR_R + .2, 1); const halo = glowRing(p, col, CLEAR_R - .1, CLEAR_R + .55, .35, .17);
      tickers.push(t => halo.material.opacity = .25 + Math.sin(t * 2 + c) * .1); }
    if (c === hoverC) glowRing(p, '#ffffff', CLEAR_R - .05, CLEAR_R + .12, .35);
    if (targets.has(c)) { const m = glowRing(p, '#fff3c4', CLEAR_R + .1, CLEAR_R + .35, .8); tickers.push(t => m.material.opacity = .45 + Math.sin(t * 5) * .35); }
    if (c === moveFrom) { const m = glowRing(p, '#ffffff', CLEAR_R + .15, CLEAR_R + .3, 1); tickers.push(t => m.rotation.z = t); }
    if (st.last && st.last.includes(c)) { const m = glowRing(p, '#ffffff', CLEAR_R, CLEAR_R + .12, .9); const t0 = clock.elapsedTime;
      tickers.push(t => { const k = Math.min(1, (t - t0) / 1.4); m.scale.setScalar(1 + k * .5); m.material.opacity = .9 * (1 - k); }); }
    if (st.relics.includes(c)) {
      const gem = new THREE.Mesh(GEM, tmp(new THREE.MeshStandardMaterial({ color: '#7fe3ff', emissive: '#3fb7ff', emissiveIntensity: 1.6, roughness: .1, metalness: .3 })));
      gem.position.set(p.x + .8, .7, p.z - .6); gem.castShadow = true; dyn.add(gem); const halo = glowRing({ x: p.x + .8, z: p.z - .6 }, '#5fd0ff', .05, .45, .5, .2);
      tickers.push(t => { gem.rotation.y = t * 1.5; gem.position.y = .7 + Math.sin(t * 2 + c) * .08; halo.material.opacity = .35 + Math.sin(t * 2 + c) * .15; });
    }
    st.tok.filter(t => t.c === c).forEach((t, i) => { const b = tokenBadge(t.k, FACTIONS[st.players[t.p].f].color);
      b.scale.setScalar(.5); b.position.set(p.x - .9 + i * .45, .45, p.z + 1.05); dyn.add(b); });
    const here = st.players.map((_, s) => s).filter(s => st.map[c].w[s] || st.map[c].b[s]);
    const slots = here.length === 1 ? [[0, .1]] : [[-.55, -.35], [.55, -.35], [-.55, .5], [.55, .5]];
    here.forEach((s, i) => {
      const fi = st.players[s].f, [dx, dz] = slots[i], w = st.map[c].w[s], bx = p.x + dx, bz = p.z + dz;
      const face = -world.rotation.y; // figures always face the camera, also on the turned phone board
      if (st.map[c].b[s]) { const t = camp(fi); t.scale.setScalar(1.3); t.position.set(bx - (w ? .38 : 0), .16, bz - (w ? .3 : 0)); t.rotation.y = face; hideIfFlying(t, 'b', c, s); dyn.add(t); }
      if (w) {
        for (let k = Math.min(w, 3) - 1; k >= 0; k--) { const f = figure(fi); f.scale.setScalar(1.05); f.position.set(bx + .1 + k * .34, .16, bz + .2 - k * .2); f.rotation.y = face + (k - 1) * .25; hideIfFlying(f, 'f', c, s); dyn.add(f); }
        const n = countLabel(w); n.scale.setScalar(.5); n.position.set(bx + .75, 1.45, bz + .25); hideIfFlying(n, 'f', c, s); dyn.add(n);
      }
    });
  });
}

// ---------- Animations: every screen plays each action's st.fx list once ----------
const fxg = new THREE.Group(), anims = [], hideUntil = new Map();
let lastFx = -1;
const now = () => clock.elapsedTime;
const ease = k => 1 - Math.pow(1 - k, 3);
const centre = c => toWorld(...NODES[c]);
// Runs step(k) for k = 0..1 over `dur` seconds, starting after `delay`.
const anim = (delay, dur, step, done) => anims.push({ t0: now() + delay, dur, step, done });
function runAnims(t) {
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i], k = (t - a.t0) / a.dur; if (k < 0) continue;
    a.step(Math.min(1, k)); if (k >= 1) { anims.splice(i, 1); a.done?.(); } }
}
// Pieces that are still "in flight" stay hidden on the board until they land.
const hide = (kind, c, p, secs) => hideUntil.set(kind + c + ',' + p, Math.max(hideUntil.get(kind + c + ',' + p) || 0, now() + secs));
function hideIfFlying(obj, kind, c, p) {
  const until = hideUntil.get(kind + c + ',' + p) || 0; if (until <= now()) return;
  obj.visible = false; tickers.push(t => { if (t >= until) obj.visible = true; });
}
const drop = o => { fxg.remove(o); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } else if (o.material?.userData.tmp) o.material.dispose(); };
function pill(text, bg, fg = '#fff') {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 112; const g = cv.getContext('2d');
  g.fillStyle = bg; g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.roundRect(8, 8, 304, 96, 48); g.fill(); g.stroke();
  g.fillStyle = fg; g.font = 'bold 58px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 160, 62);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.renderOrder = 20; sp.scale.set(2.6, .92, 1); return sp;
}
// Text that pops up over a clearing, rises and fades.
function floatText(c, text, bg, delay = 0, dx = 0, dur = 1.6) {
  const p = centre(c), s = pill(text, bg); s.visible = false; s.position.set(p.x + dx, 1.4, p.z); fxg.add(s);
  anim(delay, dur, k => { s.visible = true; s.position.y = 1.4 + ease(k) * 1.1; s.material.opacity = k < .7 ? 1 : (1 - k) / .3;
    s.scale.set(2.6 * Math.min(1, k * 6), .92 * Math.min(1, k * 6), 1); }, () => drop(s));
}
const SPARK = new THREE.SphereGeometry(.1, 6, 4);
function burst(pos, color, n = 16, delay = 0, up = 1) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(SPARK, tmp(new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
    const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 1.8, vy = (1.5 + Math.random() * 2.5) * up;
    m.visible = false; fxg.add(m);
    anim(delay, .8 + Math.random() * .4, k => { const t = k; m.visible = true;
      m.position.set(pos.x + Math.cos(a) * sp * t, .4 + vy * t - 3 * t * t * (up > 1 ? .3 : 1), pos.z + Math.sin(a) * sp * t);
      m.material.opacity = 1 - k; m.scale.setScalar(1.4 - k); }, () => drop(m));
  }
}
function ringPulse(pos, color, delay = 0) {
  const m = new THREE.Mesh(ringGeo(CLEAR_R - .15, CLEAR_R), tmp(new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, .2, pos.z); m.visible = false; fxg.add(m);
  anim(delay, .7, k => { m.visible = true; m.scale.setScalar(.6 + ease(k) * .8); m.material.opacity = 1 - k; }, () => drop(m));
}
function shake(delay, amp = .12) { anim(delay, .35, k => world.position.x = Math.sin(k * 40) * amp * (1 - k), () => world.position.x = 0); }
// A figure jumping along an arc from a to b (or sinking and rising out of a tunnel).
function hop(fi, a, b, delay, tunnel, height = 1.2, dur = .7) {
  const f = figure(fi); f.scale.setScalar(1.05); f.visible = false; f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); fxg.add(f);
  anim(delay, dur, k => { f.visible = true;
    if (tunnel) { const half = k < .5; const q = half ? k * 2 : (k - .5) * 2; f.position.copy(half ? a : b); f.position.y = .16 + (half ? -q : q - 1) * 1.2; f.scale.setScalar(1.05 * (half ? 1 - q * .5 : .5 + q * .5)); }
    else { const e = ease(k); f.position.lerpVectors(a, b, e); f.position.y = .16 + Math.sin(Math.PI * k) * height; } }, () => drop(f));
}
// Figures popping out of the ground (recruits and hatchlings).
function rise(fi, p, n, delay) {
  for (let k = 0; k < Math.min(n, 3); k++) {
    const f = figure(fi); f.visible = false; f.rotation.y = -world.rotation.y; f.position.set(p.x + .1 + k * .34, .16, p.z + .2 - k * .2); fxg.add(f);
    anim(delay + k * .08, .45, q => { f.visible = true; f.scale.setScalar(1.05 * (q < .7 ? q / .7 * 1.2 : 1.2 - (q - .7) / .3 * .2)); }, () => drop(f));
  }
}
// A die in a faction's colour, thrown onto the front of a clearing. It tumbles, bounces and lands with `result` on top.
const DIE = new THREE.BoxGeometry(.9, .9, .9), DIE_MAT = {};
function dieMat(color, n) {
  return DIE_MAT[color + n] ??= (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.roundRect(8, 8, 112, 112, 18); g.stroke();
    g.font = 'bold 78px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#0009';
    g.strokeText(String(n), 64, 70); g.fillStyle = '#fff'; g.fillText(String(n), 64, 70);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: .45 });
  })();
}
function rollDie(c, color, result, faces, delay, side) {
  const rest = faces.filter(f => f !== result), mats = [0, 1, 2, 3, 4, 5].map(i => dieMat(color, i === 2 ? result : rest[i % rest.length]));
  const m = new THREE.Mesh(DIE, mats); m.castShadow = true; m.visible = false; fxg.add(m);
  const a = -world.rotation.y, front = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  const land = centre(c).add(front.clone().multiplyScalar(1.4)).add(right.clone().multiplyScalar(side * .6));
  const start = land.clone().add(right.clone().multiplyScalar(side * 1.6 || 1.2)).sub(front.clone().multiplyScalar(.6));
  const spin = new THREE.Vector3(9 + Math.random() * 6, 4 + Math.random() * 4, 9 + Math.random() * 6).multiplyScalar(Math.random() < .5 ? 1 : -1);
  anim(delay, 1.05, k => { m.visible = true;
    const e = ease(k); m.position.lerpVectors(start, land, e);
    const h = k < .55 ? 3 * (1 - (k / .55) ** 2) : k < .8 ? .55 * Math.sin(Math.PI * (k - .55) / .25) : .15 * Math.sin(Math.PI * (k - .8) / .2);
    m.position.y = .61 + h;
    const r = (1 - e) ** 2; m.rotation.set(spin.x * r, a + spin.y * r, spin.z * r); });
  anim(delay + 2.2, .35, k => m.scale.setScalar(1 - k), () => drop(m));
}
function play(st) {
  let d = 0;
  for (const e of st.fx.list) {
    const fi = st.players[e.p].f, col = FACTIONS[fi].color, P = e.c === undefined ? null : centre(e.c);
    if (e.t === 'move') {
      for (let k = 0; k < Math.min(e.n, 3); k++) hop(fi, centre(e.c), centre(e.to), d + k * .09, e.tunnel);
      hide('f', e.to, e.p, d + .9); ringPulse(centre(e.to), col, d + .7); d += .85;
    } else if (e.t === 'swarm') {
      e.from.forEach((x, i) => { hop(fi, centre(x), P, d + i * .1); hop(fi, centre(x), P, d + i * .1 + .08); });
      hide('f', e.c, e.p, d + 1); burst(P, col, 20, d + .75); d += 1;
    } else if (e.t === 'recruit') {
      hide('f', e.c, e.p, d + .55); rise(fi, P, e.n, d); burst(P, '#fff3b0', 12, d + .1); d += .5;
    } else if (e.t === 'build') {
      const t = camp(fi); t.scale.setScalar(1.3); t.rotation.y = -world.rotation.y; t.visible = false; fxg.add(t); hide('b', e.c, e.p, d + .7);
      anim(d, .6, k => { t.visible = true; t.position.set(P.x - .38, .16 + (1 - ease(k)) * 3, P.z - .3); }, () => drop(t));
      ringPulse(P, '#d8c89a', d + .55); shake(d + .55, .05); d += .7;
    } else if (e.t === 'token') {
      floatText(e.c, `${TOKENS[e.k]}`, col, d); ringPulse(P, col, d); burst(P, col, 12, d); d += .5;
    } else if (e.t === 'battle') {
      const dc = FACTIONS[st.players[e.def].f].color;
      rollDie(e.c, col, e.ra, [1, 2, 3], d, -1); rollDie(e.c, dc, e.rd, [0, 1, 2, 3], d + .08, 1); // attacker left, defender right
      const h = d + 1.05; // effects start when the dice land
      ringPulse(P, '#ff5a3c', h); burst(P, '#ffd27a', 26, h); burst(P, '#ff6a3c', 14, h + .05); shake(h);
      if (e.killed) floatText(e.c, `−${e.killed}`, dc, h + .2, .7);
      if (e.lost) floatText(e.c, `−${e.lost}`, col, h + .2, -.7);
      if (!e.killed && !e.lost) floatText(e.c, 'no hits', '#1d140b', h + .2);
      d += 2.3;
    } else if (e.t === 'dive') {
      const A = centre(e.from ?? e.c);
      rollDie(e.c, col, e.roll, [0, 1, 2, 3], d, 0);
      hop(fi, A, P, d + 1.05, false, 3, .55); hop(fi, P, A, d + 1.6, false, 3, .55);
      burst(P, '#bfe3ff', 20, d + 1.55); shake(d + 1.55, .08);
      floatText(e.c, e.killed ? `🪶 −${e.killed}` : '🪶 miss', col, d + 1.55); d += 2.4;
    } else if (e.t === 'plunder') {
      burst(P, '#ff7a1a', 30, d, 2); burst(P, '#ffd34d', 18, d + .1, 2); shake(d, .08);
      floatText(e.c, '🔥 +2', col, d + .2); d += 1;
    } else if (e.t === 'catch') {
      ringPulse(P, col, d); floatText(e.c, '👁️ −1', col, d); d += .6;
    } else if (e.t === 'wall') {
      burst(P, '#c9c2b2', 14, d); floatText(e.c, '🧱 block', col, d, 0, 1.2); d += .4;
    } else if (e.t === 'score') {
      floatText(HOMES[e.p], `+${e.n} VP`, col, d, 0, 2);
    }
  }
}

// ---------- Camera, input, loop ----------
function layout() {
  const tall = innerWidth < 760, w = host.clientWidth, h = tall ? Math.round(w * 1.3) : Math.round(Math.min(w * .62, innerHeight - 150));
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  world.rotation.y = tall ? Math.PI / 2 : 0; // long side runs top-to-bottom on phones
  // On phones a swipe must scroll the page, so the camera stays fixed there.
  controls.enableRotate = controls.enableZoom = !tall; renderer.domElement.style.touchAction = tall ? 'pan-y' : 'none';
  camera.position.set(0, tall ? 25 : 16, tall ? 10 : 14); controls.target.set(0, 0, tall ? .3 : .6); controls.update();
}
function pick(e) {
  const b = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(hits, false)[0];
  return hit ? hit.object.userData.c : -1;
}
async function init() {
  host = $('board');
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#120f0b'); scene.fog = new THREE.Fog('#120f0b', 28, 55);
  camera = new THREE.PerspectiveCamera(38, 1.6, .1, 200);
  scene.add(new THREE.HemisphereLight('#d8e6ff', '#3a2c1a', .9));
  const sun = new THREE.DirectionalLight('#ffe0b0', 2.6); sun.position.set(-9, 16, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
  scene.add(sun); const fill = new THREE.DirectionalLight('#9ab8ff', .5); fill.position.set(8, 6, -8); scene.add(fill);
  world = new THREE.Group(); scene.add(world); world.add(fxg);
  const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/')), names = ['tree_pineTallA_detailed', 'tree_pineTallB_detailed', 'tree_pineRoundB', 'tree_pineDefaultA', 'tree_oak', 'tree_default', 'tree_fat', 'tree_detailed', 'tree_oak_dark', 'tree_default_dark',
    'rock_largeA', 'rock_largeC', 'rock_smallC', 'stone_tallB', 'plant_bushDetailed', 'plant_bushLarge', 'plant_bushSmall', 'mushroom_redGroup', 'mushroom_tanGroup', 'flower_purpleA', 'flower_yellowB', 'flower_redA', 'log', 'stump_roundDetailed', 'lily_large', 'grass_large', 'camp_tower', ...Object.values(ANIMAL).map(a => 'fig_' + a)];
  await Promise.all(names.map(n => loader.loadAsync(`assets/models/${n}.glb`).then(g => { g.scene.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); models[n] = g.scene; })));
  for (const f of FACTIONS) recolor(models['fig_' + ANIMAL[f.power]], f.color);
  buildStatic();
  controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 9, maxDistance: 30, minPolarAngle: .25, maxPolarAngle: 1.15, minAzimuthAngle: -.7, maxAzimuthAngle: .7 });
  host.prepend(renderer.domElement); renderer.domElement.id = 'scene';
  $('map').style.display = 'none';
  new ResizeObserver(layout).observe(host); addEventListener('resize', layout); layout();
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY]);
  el.addEventListener('pointerup', e => { // a tap, not a camera drag
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return;
    const c = pick(e); if (c >= 0) clickClearing(c);
  });
  el.addEventListener('pointermove', e => { const c = pick(e); el.style.cursor = c >= 0 ? 'pointer' : 'grab';
    if (c !== hoverC) { hoverC = c; if (state) render(); } });
  renderer.setAnimationLoop(() => { const t = clock.getElapsedTime(); waterTex.offset.x = -t * .05; tickers.forEach(f => f(t)); runAnims(t); controls.update(); renderer.render(scene, camera); });
  window.Board3D = { update };
  if (state) render();
}
init().catch(err => console.warn('3D board unavailable, using the flat board:', err));
