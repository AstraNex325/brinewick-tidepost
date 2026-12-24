// world.js — Brinewick itself: the salt-flat open world the tide-post courier
// crosses each day. Landmarks, the three priced routes to Fever Village, and
// the terrain table that makes foot and mud-sled genuinely different ways to
// travel (sled fast on mud and shallow water, barred from steps and narrow
// reed paths; foot slow in mud, able to climb anywhere).

export const WORLD = { width: 5200, height: 3400, name: 'Brinewick salt flats' };

// Every named place that pulls the courier forward. `kind` drives the tall
// oblique sprite in render.js; `blurb` is shown on the map and at arrival.
export const LANDMARKS = [
  { id: 'saltgate', name: 'Saltgate Apothecary', short: 'Saltgate', x: 520, y: 2680, kind: 'apothecary',
    blurb: 'Fever medicine is mixed here at dawn. Your day starts at this door.' },
  { id: 'lighthouse', name: 'the Leaning Lighthouse', short: 'Lighthouse', x: 820, y: 560, kind: 'lighthouse',
    blurb: 'It leans toward the sea and still keeps its lamp. The keeper waits for letters.' },
  { id: 'windmill', name: 'Windmill of Reeds', short: 'Windmill', x: 2050, y: 980, kind: 'windmill',
    blurb: 'Reed sails grind salt and pump the pans dry — while the tide allows.' },
  { id: 'shrine', name: 'Bell Shrine', short: 'Bell Shrine', x: 2620, y: 2050, kind: 'shrine',
    blurb: 'Ring for a fair tide. Rest here to recover stamina; the steps bar any sled.' },
  { id: 'eel', name: 'Eel Village', short: 'Eel Village', x: 3350, y: 820, kind: 'village',
    blurb: 'Eel baskets, noodle stalls and gossip. Food restores stamina.' },
  { id: 'fever', name: 'Fever Village', short: 'Fever Village', x: 4680, y: 1420, kind: 'fever',
    blurb: 'The fever village. Deliver the crate here before the tide seals it off.' },
  { id: 'sledwright', name: 'Sledwright of Saltgate', short: 'Sledwright', x: 1250, y: 2320, kind: 'workshop',
    blurb: 'Workshop: runners, sail and crate mended for shells and minutes.' },
  { id: 'reedwright', name: 'Reedwright Workshop', short: 'Reedwright', x: 3680, y: 2140, kind: 'workshop',
    blurb: 'Workshop east of the pans: last repairs before the fever causeway.' },
  { id: 'worker', name: 'Stranded Salt Worker', short: 'Salt Worker', x: 2380, y: 1560, kind: 'worker',
    blurb: 'Maren the salt-raker, caught on a flooding pan with her rake and her pride.' },
];

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || null;
}

// The three real routes. Each is priced in the open: distance, flood
// threshold (tide level 0..1 at which its causeway drowns), toll, and who
// may use it. routeChoice in main.js tracks which one the courier is on.
export const ROUTES = [
  {
    id: 'low', name: 'Low Causeway', mode: 'any', floodAt: 0.38, tollShells: 0,
    price: 'Shortest. Drowns first when the spring tide passes 38%.',
    points: [[520, 2680], [1150, 2380], [1750, 1980], [2380, 1700], [3150, 1560], [3950, 1480], [4680, 1420]],
  },
  {
    id: 'high', name: 'High Salt Road', mode: 'any', floodAt: 0.97, tollShells: 6,
    price: 'Long and safe. Toll gate takes 6 shells (or a good name: reputation 3+ rides free).',
    points: [[520, 2680], [900, 3050], [1900, 3100], [2850, 2850], [3800, 2450], [4350, 1900], [4680, 1420]],
  },
  {
    id: 'reed', name: 'Reed Cut', mode: 'sled', floodAt: 0.72, tollShells: 0,
    price: 'Sled only, fast through the reed beds, but the runners take a beating.',
    points: [[520, 2680], [1150, 2150], [1900, 1300], [2700, 1050], [3600, 1080], [4680, 1420]],
  },
];

export function routeById(id) {
  return ROUTES.find((r) => r.id === id) || null;
}

export function routeLength(route) {
  let total = 0;
  for (let i = 1; i < route.points.length; i++) {
    total += Math.hypot(route.points[i][0] - route.points[i - 1][0],
                        route.points[i][1] - route.points[i - 1][1]);
  }
  return total;
}

export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distanceToRoute(x, y, route) {
  let best = Infinity;
  for (let i = 1; i < route.points.length; i++) {
    const d = distanceToSegment(x, y, route.points[i - 1][0], route.points[i - 1][1],
                                route.points[i][0], route.points[i][1]);
    if (d < best) best = d;
  }
  return best;
}

// Which route is the courier effectively travelling? The nearest route whose
// corridor they are inside; null when wandering the open pans.
export function routeChoiceAt(x, y, corridor = 190) {
  let best = null, bestD = corridor;
  for (const route of ROUTES) {
    const d = distanceToRoute(x, y, route);
    if (d < bestD) { bestD = d; best = route; }
  }
  return best;
}

// Terrain table. foot/sled are speed multipliers; wet is how fast the crate
// soaks (potency loss); wear is sled damage per second at full speed.
export const TERRAIN = {
  saltpan:  { label: 'Salt pan',    foot: 1.0,  sled: 0.78, wet: 0,    wear: 0.10, color: '#fff3d6' },
  causeway: { label: 'Causeway',    foot: 1.12, sled: 1.05, wet: 0,    wear: 0.05, color: '#f0dcab' },
  mudflat:  { label: 'Mudflat',     foot: 0.52, sled: 1.25, wet: 0.25, wear: 0.30, color: '#d9a86c' },
  reedbed:  { label: 'Reed bed',    foot: 0.72, sled: 1.02, wet: 0.45, wear: 0.85, color: '#7fce7a' },
  shallow:  { label: 'Shallow tide',foot: 0.62, sled: 1.18, wet: 1.0,  wear: 0.20, color: '#a5e0ef' },
  deep:     { label: 'Deep water',  foot: 0.38, sled: 0.66, wet: 2.6,  wear: 0.45, color: '#3fb2d8' },
  lagoon:   { label: 'Lagoon',      foot: 0.34, sled: 0.72, wet: 2.2,  wear: 0.35, color: '#46bcd9' },
  steps:    { label: 'Shrine steps',foot: 0.85, sled: 0,    wet: 0,    wear: 0,    color: '#e8e2d2' },
  village:  { label: 'Village lane',foot: 1.08, sled: 0.9,  wet: 0,    wear: 0.04, color: '#f7e7bd' },
};

const LAGOON = { x: 3950, y: 620, rx: 950, ry: 470 };
const SEA_EDGE_Y = 330; // the open sea along the north shore

function inEllipse(x, y, e) {
  const dx = (x - e.x) / e.rx, dy = (y - e.y) / e.ry;
  return dx * dx + dy * dy < 1;
}

// Deterministic value noise so pans, mud and reed patches look hand-placed
// but never change between frames or seeds of the same day.
export function patchNoise(x, y, scale = 1) {
  const s = Math.sin(x * 0.0016 * scale + y * 0.0021 * scale) * 43758.5453;
  const t = Math.sin(x * 0.0042 * scale - y * 0.0031 * scale) * 12543.123;
  return ((s - Math.floor(s)) + (t - Math.floor(t))) / 2;
}

// terrainAt(x, y, tideLevel): what is under the courier right now. The tide
// turns low ground shallow, then deep; a flooded causeway is deep water.
export function terrainAt(x, y, tideLevel = 0) {
  const shrine = landmarkById('shrine');
  if (Math.hypot(x - shrine.x, y - shrine.y) < 150) return 'steps';
  for (const l of LANDMARKS) {
    if (l.kind !== 'worker' && Math.hypot(x - l.x, y - l.y) < 210) return 'village';
  }
  for (const route of ROUTES) {
    if (distanceToRoute(x, y, route) < 74) {
      if (tideLevel >= route.floodAt + 0.16) return 'deep';
      if (tideLevel >= route.floodAt) return 'shallow';
      return route.id === 'reed' ? 'reedbed' : 'causeway';
    }
  }
  if (y < SEA_EDGE_Y) return 'deep';
  if (inEllipse(x, y, LAGOON)) return tideLevel > 0.55 ? 'deep' : 'lagoon';
  const n = patchNoise(x, y);
  const reedBand = y > 700 && y < 1350 && x > 1500 && x < 3900;
  if (reedBand && n > 0.42) return tideLevel > 0.66 ? 'shallow' : 'reedbed';
  const mudBand = y > 1300 && y < 2300 && x > 1100 && x < 4300;
  if (mudBand && n > 0.36) {
    if (tideLevel > 0.62) return 'deep';
    if (tideLevel > 0.4) return 'shallow';
    return 'mudflat';
  }
  if (tideLevel > 0.8 && y < 1500) return 'shallow';
  return 'saltpan';
}

export function terrainInfoAt(x, y, tideLevel = 0) {
  const key = terrainAt(x, y, tideLevel);
  return { key, ...TERRAIN[key] };
}

// Narrow reed paths a sled cannot thread; foot only. Drawn as pale threads
// through the reed beds, and they are real: sled speed there is zero.
export const NARROW_REED_PATHS = [
  [[2050, 980], [2380, 1560]],
  [[2620, 2050], [3350, 820]],
  [[820, 560], [2050, 980]],
];

export function onNarrowReedPath(x, y) {
  return NARROW_REED_PATHS.some(([a, b]) => distanceToSegment(x, y, a[0], a[1], b[0], b[1]) < 46);
}

// The toll gate on the High Salt Road.
export const TOLL_GATE = { x: 2850, y: 2850, radius: 150, shells: 6 };

// The shortcut gate Maren opens if rescued: a reed gate between Bell Shrine
// and Fever Village that is otherwise a wall of woven reed.
export const MAREN_GATE = { x: 3600, y: 1750, radius: 130 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Scattered dressing: salt crystals, reed tufts, rocks, eel baskets, houses.
// Generated once per seed; render.js culls to the camera.
export function generateDecor(seed = 7) {
  const rand = mulberry32(seed * 7919 + 13);
  const decor = [];
  const kinds = ['crystal', 'reed', 'rock', 'basket', 'tuft', 'crystal', 'reed'];
  for (let i = 0; i < 900; i++) {
    const x = 120 + rand() * (WORLD.width - 240);
    const y = 380 + rand() * (WORLD.height - 520);
    const kind = kinds[Math.floor(rand() * kinds.length)];
    decor.push({ kind, x, y, s: 0.7 + rand() * 0.9, flip: rand() < 0.5 ? -1 : 1 });
  }
  for (const l of LANDMARKS) {
    if (l.kind === 'village' || l.kind === 'fever' || l.kind === 'apothecary') {
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + rand() * 0.5;
        decor.push({
          kind: 'house', x: l.x + Math.cos(ang) * (230 + rand() * 130),
          y: l.y + Math.sin(ang) * (170 + rand() * 100),
          s: 0.8 + rand() * 0.5, flip: rand() < 0.5 ? -1 : 1,
          roof: ['#e4572e', '#2a9d8f', '#e9c46a', '#457b9d'][Math.floor(rand() * 4)],
        });
      }
    }
  }
  return decor;
}

// Villagers who wander between landmarks on their own errands, so the world
// is inhabited whether or not the courier stops to talk.
export function generateVillagers(seed = 7) {
  const rand = mulberry32(seed * 104729 + 5);
  const names = ['Pell', 'Sanna', 'Odo', 'Mira', 'Tomas', 'Ilsa', 'Ren', 'Bette', 'Corin', 'Aya'];
  const stops = LANDMARKS.filter((l) => l.kind !== 'worker');
  return names.map((name, i) => {
    const from = stops[Math.floor(rand() * stops.length)];
    let to = stops[Math.floor(rand() * stops.length)];
    if (to.id === from.id) to = stops[(stops.indexOf(from) + 3) % stops.length];
    return {
      name, x: from.x + (rand() - 0.5) * 160, y: from.y + (rand() - 0.5) * 120,
      fromId: from.id, toId: to.id, speed: 24 + rand() * 16,
      coat: ['#e4572e', '#2a9d8f', '#e9c46a', '#457b9d', '#9b5de5', '#f15bb5'][i % 6],
      phase: rand() * Math.PI * 2, wait: 0,
    };
  });
}

export function stepVillager(v, dt, rand) {
  if (v.wait > 0) { v.wait -= dt; return v; }
  const target = landmarkById(v.toId);
  const dx = target.x - v.x, dy = target.y - v.y;
  const d = Math.hypot(dx, dy);
  if (d < 60) {
    v.fromId = v.toId;
    const stops = LANDMARKS.filter((l) => l.kind !== 'worker' && l.id !== v.fromId);
    v.toId = stops[Math.floor(rand() * stops.length)].id;
    v.wait = 2 + rand() * 5;
    return v;
  }
  v.x += (dx / d) * v.speed * dt;
  v.y += (dy / d) * v.speed * dt;
  v.phase += dt * 6;
  return v;
}
