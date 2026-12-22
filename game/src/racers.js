// racers.js — the 8-driver roster (player + 7 named AI) and kart state factory.
'use strict';
window.NF = window.NF || {};

NF.ROSTER = [
  { name: 'YOU',     color: '#ffd23f', dark: '#8a5a00', skill: 1.00, aggro: 0.5, isPlayer: true },
  { name: 'VELVET',  color: '#ff4d6d', dark: '#7a1028', skill: 0.985, aggro: 0.8 },
  { name: 'PISTON',  color: '#19d3ff', dark: '#075a75', skill: 0.972, aggro: 0.6 },
  { name: 'MOLTEN',  color: '#ff7a1a', dark: '#7a3400', skill: 0.965, aggro: 0.9 },
  { name: 'JUNIPER', color: '#7CFFB2', dark: '#0d6b38', skill: 0.955, aggro: 0.4 },
  { name: 'ORBIT',   color: '#b388ff', dark: '#4a1d8f', skill: 0.948, aggro: 0.7 },
  { name: 'BRASS',   color: '#ffe74d', dark: '#7a6a00', skill: 0.938, aggro: 0.5 },
  { name: 'STATIC',  color: '#e8f4ff', dark: '#4a5a6b', skill: 0.928, aggro: 0.85 },
];

// Grid slots: two columns behind the start line (sample 0), staggered.
NF.makeRacers = function (track, mode) {
  const roster = mode === 'timetrial' ? [NF.ROSTER[0]] : NF.ROSTER;
  return roster.map((r, i) => {
    const back = 26 + Math.floor(i / 2) * 30;              // samples behind line
    const idx = ((track.count - back) % track.count + track.count) % track.count;
    const s = track.samples[idx];
    const lat = (i % 2 === 0 ? -1 : 1) * track.width * 0.24;
    return {
      ...r, grid: i,
      x: s.x + s.nx * lat, y: s.y + s.ny * lat,
      angle: Math.atan2(s.ty, s.tx), vx: 0, vy: 0, speed: 0,
      sampleIdx: idx, lateral: lat, progress: -back, lap: 1, finished: false, finishTime: 0,
      position: i + 1, item: null, shield: 0, spin: 0, boost: 0, slow: 0,
      drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
      scrap: 0, bestLap: 0, lastLapStart: 0, lapTimes: [],
      aiOffset: (i % 2 === 0 ? -1 : 1) * track.width * 0.18, aiWander: i * 1.7,
      itemCooldown: 2 + i, stuck: 0, wheelSpin: 0, flash: 0,
    };
  });
};

// Championship points for places 1..8 (Grand Prix, 3 races).
NF.GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
