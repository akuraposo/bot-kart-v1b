// tracks.js — the 3 Neon Foundry GP circuits: control points, spline sampling,
// shortcut alleys, boost pads, item-box rows and scrap lines.
'use strict';
window.NF = window.NF || {};

// Deterministic RNG so every load (and every screenshot) lays out identically.
NF.rng = function (seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};

// Each circuit: closed loop of control points in world units (y down).
// shortcut: a paved alley polyline that cuts a corner (on-road, no slowdown).
// pads / boxes / scrap are placed by spline-sample fraction (0..1 of a lap).
NF.TRACK_DEFS = [
  {
    id: 'foundry', name: 'FOUNDRY LOOP', sub: 'Blast-furnace yard · molten canals',
    sky: '#1d0e18', ground: '#331a26', ground2: '#40222f', road: '#3a2b33', edge: '#ff7a1a',
    edge2: '#ffd23f', accent: '#ff7a1a', water: '#ff5a00', building: ['#33202b', '#3d2430', '#2a1a26'],
    roof: ['#ff7a1a', '#ffb347', '#ff4d6d'], width: 168,
    pts: [[420, 900], [420, 420], [760, 250], [1250, 300], [1620, 180], [2050, 320],
          [2180, 700], [1900, 950], [2050, 1280], [1600, 1480], [1080, 1330], [700, 1500], [430, 1240]],
    shortcut: { name: 'SLAG ALLEY', pts: [[1900, 950], [1760, 1130], [1600, 1320]] },
    pads: [0.16, 0.44, 0.71, 0.9], boxes: [0.08, 0.3, 0.55, 0.8], scrap: [0.22, 0.62],
  },
  {
    id: 'canal', name: 'CANAL SPRINT', sub: 'Neon docks · container straights',
    sky: '#081826', ground: '#12293c', ground2: '#17344c', road: '#22303c', edge: '#19d3ff',
    edge2: '#7CFFB2', accent: '#19d3ff', water: '#0e5f86', building: ['#142c3d', '#183447', '#10222f'],
    roof: ['#19d3ff', '#7CFFB2', '#ff4dd2'], width: 156,
    pts: [[380, 760], [520, 330], [980, 240], [1400, 420], [1850, 260], [2200, 520],
          [2050, 900], [2280, 1240], [1800, 1500], [1300, 1280], [900, 1520], [480, 1330], [330, 1050]],
    shortcut: { name: 'DOCK RAMP', pts: [[2050, 900], [1900, 1080], [1800, 1300]] },
    pads: [0.12, 0.38, 0.66, 0.88], boxes: [0.05, 0.27, 0.52, 0.77], scrap: [0.2, 0.58],
  },
  {
    id: 'rooftop', name: 'ROOFTOP RING', sub: 'Skyline roofs · antenna hairpins',
    sky: '#170b33', ground: '#281650', ground2: '#331c64', road: '#322550', edge: '#ff4dd2',
    edge2: '#ffe74d', accent: '#ff4dd2', water: '#5b2ee5', building: ['#2a1a4d', '#33205c', '#221340'],
    roof: ['#ff4dd2', '#ffe74d', '#19d3ff'], width: 150,
    pts: [[460, 820], [600, 380], [1050, 300], [1380, 540], [1750, 330], [2150, 480],
          [2100, 920], [1750, 1120], [1950, 1420], [1450, 1520], [1050, 1300], [680, 1480], [400, 1180]],
    shortcut: { name: 'ANTENNA CUT', pts: [[1750, 1120], [1620, 1280], [1450, 1400]] },
    pads: [0.14, 0.42, 0.69, 0.92], boxes: [0.07, 0.32, 0.57, 0.82], scrap: [0.25, 0.64],
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build a sampled circuit: ~46 samples per control segment, with tangent/normal,
// cumulative length, curvature (for AI braking + racing-line offset).
NF.buildTrack = function (def) {
  const pts = def.pts, n = pts.length, per = 46, samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      samples.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, len: 0, curve: 0 });
    }
  }
  const m = samples.length;
  let total = 0;
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 1 + m) % m], b = samples[(i + 1) % m], s = samples[i];
    let dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    s.tx = dx; s.ty = dy; s.nx = -dy; s.ny = dx;
    const nxt = samples[(i + 1) % m];
    total += Math.hypot(nxt.x - s.x, nxt.y - s.y);
    s.len = total;
  }
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 14 + m) % m], b = samples[(i + 14) % m];
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.ty * b.ty));
    samples[i].curve = Math.acos(dot); // 0 straight .. ~1.2 hairpin
  }
  const at = (frac, lateral) => {
    const s = samples[Math.floor(frac * m) % m];
    return { x: s.x + s.nx * (lateral || 0), y: s.y + s.ny * (lateral || 0), s };
  };
  const track = {
    def, samples, count: m, length: total, width: def.width, half: def.width / 2,
    pads: def.pads.map(f => ({ ...at(f, 0), frac: f })),
    boxRows: def.boxes.map(f => [-0.55, 0, 0.55].map(k => ({ ...at(f, k * def.width * 0.62), frac: f, taken: 0 }))),
    scrapLines: def.scrap.map(f => {
      const out = [];
      for (let k = 0; k < 6; k++) out.push({ ...at(f + k * 0.006, Math.sin(k * 1.1) * def.width * 0.3), taken: false });
      return out;
    }),
    shortcut: def.shortcut,
    bounds: { w: 2560, h: 1760 },
  };
  track.boxes = track.boxRows.flat();
  track.scrap = track.scrapLines.flat();
  return track;
};

// Nearest sample near a hint index (window search, wraps). Returns index + lateral offset.
NF.nearestSample = function (track, x, y, hint) {
  const m = track.count;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 90; k++) {
    const i = ((hint + k) % m + m) % m, s = track.samples[i];
    const dx = x - s.x, dy = y - s.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = track.samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { idx: best, lateral, dist: Math.sqrt(bestD), sample: s };
};

// Is (x,y) on the shortcut alley pavement?
NF.onShortcut = function (track, x, y) {
  const pts = track.shortcut.pts, half = track.width * 0.34;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    let t = ((x - ax) * dx + (y - ay) * dy) / L2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, py = ay + dy * t;
    if (Math.hypot(x - px, y - py) < half) return true;
  }
  return false;
};
