// track.js — the Acorn Grand Prix circuit: road segments with curves and
// hills, roadside scenery, item-crate rows, boost pads and the dirt shortcut.
// Everything is plain data built once at load; rendering lives in main.js.

export const SEG_LEN = 200;          // world units per road segment
export const ROAD_HALF = 2000;       // half the road width in world units
export const RUMBLE = 3;             // segments per rumble-strip colour band
export const TOTAL_LAPS = 3;

// Scenery kinds the renderer knows how to draw as vector sprites.
export const SCENERY = {
  PINE: 'pine', OAK: 'oak', LAMP: 'lamp', SIGN: 'sign', CHEVRON: 'chevron',
  FLOWERS: 'flowers', ROCK: 'rock', BALLOON: 'balloon', STAND: 'stand',
  GANTRY: 'gantry', TENT: 'tent', FLAG: 'flag',
};

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

function addSegment(segs, curve, y) {
  const n = segs.length;
  segs.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segs), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],       // {kind, offset, scale, text?} offset in road-half units
    crates: null,      // array of x offsets for an item-crate row
    boostPad: false,
    shortcutSide: 0,   // -1/1: dirt chord on that side does not slow you
    fog: 0,
    clip: 0,
    looped: false,
    colorBand: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segs, enter, hold, leave, curve, y) {
  const startY = lastY(segs);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segs, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segs, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segs, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

const addStraight = (segs, n) => addRoad(segs, n, n, n, 0, 0);
const addHill = (segs, n, y) => addRoad(segs, n, n, n, 0, y);
const addCurve = (segs, n, curve, y = 0) => addRoad(segs, n, n, n, curve, y);
const addSCurves = (segs) => {
  addRoad(segs, 10, 10, 10, -3, 6);
  addRoad(segs, 9, 9, 9, 4, -4);
  addRoad(segs, 9, 9, 9, 2, 8);
  addRoad(segs, 9, 9, 9, -2, -6);
};

// Deterministic pseudo-random so the circuit is identical every load.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack() {
  const segs = [];
  // The lap: start straight, sweeping bends, hills, an S-section, a hairpin
  // with a dirt shortcut on its inside, a downhill run and the home straight.
  addStraight(segs, 8);             // start / finish straight   (0-23)
  addCurve(segs, 11, 2, 8);         // gentle right, climbing    (24-56)
  addHill(segs, 8, 14);             // crest with a view         (57-80)
  addCurve(segs, 11, -3, -10);      // left sweeper downhill     (81-113)
  addStraight(segs, 6);             //                           (114-131)
  addSCurves(segs);                 // wiggle through the pines  (132-242)
  addCurve(segs, 12, 4, 6);         // long right banked bend    (243-278)
  addHill(segs, 7, -16);            // steep drop                (279-299)
  addCurve(segs, 10, -5, 4);        // hairpin left + shortcut   (300-329)
  addStraight(segs, 7);             //                           (330-350)
  addCurve(segs, 11, 3, 10);        // uphill right              (351-383)
  addHill(segs, 6, 10);             //                           (384-401)
  addCurve(segs, 10, -2, -18);      // falling left              (402-431)
  addStraight(segs, 7);             // home straight approach    (432-452)

  // Close the loop vertically so the last segment meets the first smoothly.
  const totalY = lastY(segs);
  for (let n = 0; n < segs.length; n++) {
    segs[n].p1.world.y -= totalY * (n / segs.length);
    segs[n].p2.world.y -= totalY * ((n + 1) / segs.length);
  }

  const trackLength = segs.length * SEG_LEN;
  decorate(segs);
  return { segments: segs, trackLength, mapPoints: buildMapPoints(segs) };
}

function decorate(segs) {
  const rnd = mulberry(20261222);
  const N = segs.length;
  const at = (i) => segs[((i % N) + N) % N];

  // Start gantry, grandstands, tents and flags around the grid.
  at(2).sprites.push({ kind: SCENERY.GANTRY, offset: 0, scale: 1 });
  for (const i of [4, 7, 10, 13]) {
    at(i).sprites.push({ kind: SCENERY.STAND, offset: -3.1, scale: 1.0 });
    at(i + 1).sprites.push({ kind: SCENERY.FLAG, offset: 1.7, scale: 1 });
  }
  at(6).sprites.push({ kind: SCENERY.TENT, offset: 3.0, scale: 0.95 });
  at(11).sprites.push({ kind: SCENERY.TENT, offset: 2.9, scale: 0.9 });

  // Billboards that name the place (original signage).
  const signs = [
    [30, 'ACORN GP', 1], [140, 'PINE WIGGLE', -1], [292, 'HAIRPIN', 1],
    [356, 'BOOST!', 1], [410, 'FINAL STRETCH', -1], [446, 'FINISH →', 1],
  ];
  for (const [i, text, side] of signs) {
    at(i).sprites.push({ kind: SCENERY.SIGN, offset: side * 2.1, scale: 1.15, text });
  }

  // Item-crate rows: four floating crates across the road.
  for (const i of [20, 44, 120, 210, 270, 368]) {
    at(i).crates = [-0.72, -0.24, 0.24, 0.72];
  }
  // Boost pads in pairs on straights and bend exits.
  for (const i of [70, 71, 190, 191, 340, 341, 420, 421]) {
    at(i).boostPad = true;
  }
  // Dirt shortcut: inside of the hairpin (left bend, so the chord is left).
  for (let i = 302; i <= 326; i++) at(i).shortcutSide = -1;
  at(304).sprites.push({ kind: SCENERY.SIGN, offset: -1.9, scale: 1, text: 'DIRT CUT' });

  // Chevron boards on the outside of strong bends.
  for (let i = 0; i < N; i += 2) {
    const c = segs[i].curve;
    if (Math.abs(c) >= 3.2) {
      segs[i].sprites.push({ kind: SCENERY.CHEVRON, offset: (c > 0 ? -1 : 1) * 1.55, scale: 0.8, dir: Math.sign(c) });
    }
  }

  // Trees, lamps, rocks, flowers and balloons scattered both sides.
  for (let i = 0; i < N; i++) {
    const seg = segs[i];
    if (i % 3 === 0) {
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: rnd() < 0.62 ? SCENERY.PINE : SCENERY.OAK,
        offset: side * (1.9 + rnd() * 2.6),
        scale: 0.9 + rnd() * 0.9,
      });
    }
    if (i % 7 === 3) {
      seg.sprites.push({ kind: SCENERY.LAMP, offset: (i % 14 === 3 ? -1 : 1) * 1.45, scale: 1 });
    }
    if (i % 5 === 2) {
      seg.sprites.push({ kind: SCENERY.FLOWERS, offset: (rnd() < 0.5 ? -1 : 1) * (1.45 + rnd() * 0.8), scale: 0.55 + rnd() * 0.4 });
    }
    if (i % 23 === 9) {
      seg.sprites.push({ kind: SCENERY.ROCK, offset: (rnd() < 0.5 ? -1 : 1) * (2.2 + rnd() * 1.6), scale: 0.8 + rnd() * 0.7 });
    }
    if (i % 61 === 20) {
      seg.sprites.push({ kind: SCENERY.BALLOON, offset: (rnd() < 0.5 ? -1 : 1) * (3.4 + rnd() * 2), scale: 1.4 });
    }
  }
}

// Integrate segment curves into a closed 2D outline for the minimap.
function buildMapPoints(segs) {
  const pts = [];
  let x = 0, y = 0, heading = -Math.PI / 2;
  for (const seg of segs) {
    pts.push({ x, y });
    heading += seg.curve * 0.0026;
    x += Math.cos(heading);
    y += Math.sin(heading);
  }
  // Pull the outline closed by spreading the drift error evenly.
  const ex = x - pts[0].x, ey = y - pts[0].y;
  for (let i = 0; i < pts.length; i++) {
    pts[i].x -= ex * (i / pts.length);
    pts[i].y -= ey * (i / pts.length);
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  return pts.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[idx < 0 ? idx + n : idx];
}

export function wrapZ(track, z) {
  const L = track.trackLength;
  return ((z % L) + L) % L;
}
