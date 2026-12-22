// race.js — race state machine: countdown, laps, positions, finish, GP points,
// banner messages and spark particles.
'use strict';
window.NF = window.NF || {};

NF.LAPS = 3;

NF.newRace = function (trackIndex, mode, gp) {
  const def = NF.TRACK_DEFS[trackIndex];
  const track = NF.buildTrack(def);
  const race = {
    track, trackIndex, mode, // 'gp' | 'single' | 'timetrial'
    racers: NF.makeRacers(track, mode),
    phase: 'countdown', countdown: 3.4, time: 0, lastCountShown: 4,
    slicks: [], drones: [], pulses: [], particles: [],
    bannerText: '', bannerColor: '#fff', bannerUntil: 0,
    rand: NF.rng(1234567 + trackIndex * 99991),
    gp: gp || null, results: null, finishDelay: 0,
    stats: { pickups: 0, itemsUsed: 0, positionChanges: 0 },
    camera: { x: 0, y: 0 },
  };
  const p = race.racers[0];
  race.camera.x = p.x; race.camera.y = p.y;
  NF.updatePositions(race);
  return race;
};

NF.banner = function (race, text, color) {
  race.bannerText = text;
  race.bannerColor = color || '#ffffff';
  race.bannerUntil = race.time + 2.6;
};

NF.spawnSparks = function (race, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    if (race.particles.length > 420) return;
    const a = race.rand() * Math.PI * 2, v = speed * (0.3 + race.rand() * 0.9);
    race.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                          life: 0.35 + race.rand() * 0.45, age: 0, color, r: 2.6 + race.rand() * 4.2 });
  }
};

NF.updatePositions = function (race) {
  const sorted = [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((r, i) => {
    if (r.isPlayer && r.position !== i + 1 && race.phase === 'racing') race.stats.positionChanges++;
    r.position = i + 1;
  });
  race.standings = sorted;
  return sorted;
};

NF.fmtTime = function (t) {
  if (!t || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
NF.ordinal = n => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

// Advance the whole race one fixed step. playerInput drives racer 0 unless
// race.autoDrive is set (autotest / finished backdrop).
NF.updateRace = function (race, playerInput, dt) {
  const track = race.track;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown !== race.lastCountShown && shown >= 1 && shown <= 3) {
      race.lastCountShown = shown; NF.audio.count(false);
    }
    if (race.countdown <= 0) {
      race.phase = 'racing'; race.time = 0;
      for (const r of race.racers) r.lastLapStart = 0;
      NF.banner(race, 'GO!  ' + track.def.name + ' — ' + NF.LAPS + ' LAPS', '#7CFFB2');
      NF.audio.count(true);
    }
    return;
  }
  race.time += dt;

  for (const racer of race.racers) {
    let input;
    if (racer.isPlayer && !race.autoDrive && race.phase === 'racing') input = playerInput;
    else input = NF.aiInput(race, racer, dt);
    if (racer.finished) input = { throttle: racer.speed < 190, brake: false, steer: input.steer, drift: false };
    NF.stepKart(race, racer, input, dt);
  }
  NF.bumpKarts(race);
  const hadItem = race.racers.map(r => !!r.item);
  NF.updateItems(race, dt);
  race.racers.forEach((r, i) => { if (!hadItem[i] && r.item) race.stats.pickups++; });

  // Laps + finish line.
  for (const racer of race.racers) {
    const lapNow = Math.floor(racer.progress / track.count) + 1;
    if (lapNow > racer.lap && !racer.finished) {
      const lapTime = race.time - racer.lastLapStart;
      if (racer.lap >= 1 && lapTime > 5) {
        racer.lapTimes.push(lapTime);
        if (!racer.bestLap || lapTime < racer.bestLap) racer.bestLap = lapTime;
      }
      racer.lastLapStart = race.time;
      racer.lap = lapNow;
      if (racer.progress >= NF.LAPS * track.count) {
        racer.finished = true; racer.finishTime = race.time;
        if (racer.isPlayer) {
          NF.banner(race, 'FINISH! ' + NF.ordinal(racer.position) + ' PLACE', '#ffd23f');
          NF.audio.fanfare();
          race.finishDelay = 2.2;
        }
      } else if (racer.isPlayer) {
        NF.banner(race, racer.lap === NF.LAPS ? 'FINAL LAP!' : 'LAP ' + racer.lap + ' / ' + NF.LAPS,
                  racer.lap === NF.LAPS ? '#ff4dd2' : '#ffffff');
        NF.audio.lap(racer.lap === NF.LAPS);
      }
    }
    if (racer.progress >= NF.LAPS * track.count && !racer.finished) {
      racer.finished = true; racer.finishTime = race.time;
      if (racer.isPlayer) { race.finishDelay = 2.2; NF.audio.fanfare(); }
    }
  }
  NF.updatePositions(race);

  // Particles.
  for (const p of race.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-3 * dt); p.vy *= Math.exp(-3 * dt);
  }
  race.particles = race.particles.filter(p => p.age < p.life);

  // Player finished (or time trial done): settle results, award GP points once.
  if (race.phase === 'racing' && race.racers[0].finished) {
    race.finishDelay -= dt;
    if (race.finishDelay <= 0) {
      race.phase = 'finished';
      race.autoDrive = true;
      const order = NF.updatePositions(race);
      const lapSeconds = race.track.length / 330;
      race.results = order.map((r, i) => ({
        name: r.name, color: r.color, isPlayer: !!r.isPlayer,
        place: i + 1,
        time: r.finished ? r.finishTime
          : race.time + Math.max(0, (NF.LAPS * race.track.count - r.progress)) / race.track.count * lapSeconds,
        bestLap: r.bestLap, points: race.mode === 'gp' ? NF.GP_POINTS[i] : 0,
      }));
      if (race.mode === 'gp' && race.gp && !race.gp.awardedFor[race.trackIndex]) {
        race.gp.awardedFor[race.trackIndex] = true;
        for (const res of race.results) race.gp.points[res.name] = (race.gp.points[res.name] || 0) + res.points;
      }
    }
  }

  // Camera follows the player with velocity lookahead.
  const p = race.racers[0];
  const tx = p.x + p.vx * 0.32, ty = p.y + p.vy * 0.32;
  const k = 1 - Math.exp(-5.5 * dt);
  race.camera.x += (tx - race.camera.x) * k;
  race.camera.y += (ty - race.camera.y) * k;
  NF.audio.engine(Math.min(1, Math.abs(p.speed) / 560), race.phase === 'racing');
};
